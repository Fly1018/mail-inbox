import { Setting, showMessage } from "siyuan";
import { ensureNotebook, listNotebooks } from "./api.js";
import { clampNumber } from "./validate.js";
import { toErrorText } from "./util.js";

const folderLabel = (folder) => {
    const value = String(folder || "").toUpperCase();
    if (value === "INBOX") {
        return "收件箱 (INBOX)";
    }
    return folder;
};

export const buildSettings = (plugin) => {
    const settings = plugin.settings;
    const notebooks = plugin.notebooks || [];

    const accountInput = document.createElement("input");
    accountInput.className = "b3-text-field fn__size200";
    accountInput.type = "text";
    accountInput.placeholder = "123456@qq.com";
    accountInput.value = settings.account || "";

    const hostInput = document.createElement("input");
    hostInput.className = "b3-text-field fn__size200";
    hostInput.type = "text";
    hostInput.placeholder = "imap.qq.com";
    hostInput.value = settings.host || "imap.qq.com";

    const portInput = document.createElement("input");
    portInput.className = "b3-text-field fn__size200";
    portInput.type = "number";
    portInput.min = "1";
    portInput.max = "65535";
    portInput.value = String(settings.port || 993);

    const smtpHostInput = document.createElement("input");
    smtpHostInput.className = "b3-text-field fn__size200";
    smtpHostInput.type = "text";
    smtpHostInput.placeholder = "smtp.qq.com";
    smtpHostInput.value = settings.smtpHost || "smtp.qq.com";

    const smtpPortInput = document.createElement("input");
    smtpPortInput.className = "b3-text-field fn__size200";
    smtpPortInput.type = "number";
    smtpPortInput.min = "1";
    smtpPortInput.max = "65535";
    smtpPortInput.value = String(settings.smtpPort || 465);

    const secretInput = document.createElement("input");
    secretInput.className = "b3-text-field fn__size200";
    secretInput.type = "text";
    secretInput.placeholder = "QQ_MAIL_AUTH_CODE";
    secretInput.value = settings.secretName || "QQ_MAIL_AUTH_CODE";

    const intervalInput = document.createElement("input");
    intervalInput.className = "b3-text-field fn__size200";
    intervalInput.type = "number";
    intervalInput.min = "1";
    intervalInput.max = "120";
    intervalInput.value = String(settings.intervalMinutes || 2);

    const limitInput = document.createElement("input");
    limitInput.className = "b3-text-field fn__size200";
    limitInput.type = "number";
    limitInput.min = "10";
    limitInput.max = "2000";
    limitInput.value = String(settings.initialLimit || 200);

    const attachInput = document.createElement("input");
    attachInput.className = "b3-text-field fn__size200";
    attachInput.type = "number";
    attachInput.min = "1";
    attachInput.max = "200";
    attachInput.value = String(settings.maxAttachmentMB || 20);

    const notebookSelect = document.createElement("select");
    notebookSelect.className = "b3-select fn__size200";
    if (!notebooks.length) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = `${settings.notebookName || "邮件收件箱"}（自动创建）`;
        notebookSelect.append(option);
    } else {
        let currentFound = false;
        for (const notebook of notebooks) {
            const option = document.createElement("option");
            option.value = notebook.id;
            option.textContent = notebook.name || notebook.id;
            option.selected = notebook.id === settings.notebookId;
            currentFound = currentFound || option.selected;
            notebookSelect.append(option);
        }
        if (!currentFound && settings.notebookId) {
            const option = document.createElement("option");
            option.value = settings.notebookId;
            option.textContent = `${settings.notebookName || "邮件收件箱"}（当前）`;
            option.selected = true;
            notebookSelect.append(option);
        }
    }

    const remoteInput = document.createElement("input");
    remoteInput.className = "b3-switch fn__flex-center";
    remoteInput.type = "checkbox";
    remoteInput.checked = Boolean(settings.loadRemoteImages);

    const folderBox = document.createElement("div");
    folderBox.className = "mi-setting-folders";
    const testButton = document.createElement("button");
    testButton.className = "b3-button b3-button--outline";
    testButton.textContent = "测试连接 / 读取文件夹";
    const testStatus = document.createElement("div");
    testStatus.className = "mi-setting-status";

    const resetButton = document.createElement("button");
    resetButton.className = "b3-button b3-button--outline";
    resetButton.textContent = "重置同步游标并重新拉取";
    resetButton.addEventListener("click", async () => {
        if (!window.confirm("将清空同步游标，并重新拉取最近若干封邮件到当前目标笔记本。\n\n已经存在的邮件文档不会删除；旧笔记本里的邮件也不会自动移动。\n\n继续？")) {
            return;
        }
        await plugin.resetSyncState();
        const result = await plugin.engine.requestSync("manual-reset");
        showMessage(result.ok ? "已开始重新同步" : `同步失败：${result.message}`, 6000, result.ok ? "info" : "error");
    });

    const renderFolders = (folders) => {
        folderBox.replaceChildren();
        if (!folders.length) {
            folderBox.textContent = "尚未读取文件夹";
            return;
        }
        const selected = new Set(settings.folders.length ? settings.folders : ["INBOX"]);
        for (const folder of folders.filter((item) => item.selectable !== false)) {
            const label = document.createElement("label");
            label.className = "mi-setting-folder";
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.value = folder.rawName;
            checkbox.checked = selected.has(folder.rawName);
            const text = document.createElement("span");
            text.textContent = folderLabel(folder.name || folder.rawName);
            label.append(checkbox, text);
            folderBox.append(label);
        }
    };

    renderFolders(plugin.folderCache || []);

    testButton.addEventListener("click", async () => {
        testStatus.textContent = "连接中…";
        testStatus.classList.remove("mi-setting-status--error");
        const account = accountInput.value.trim();
        const secretName = secretInput.value.trim() || "QQ_MAIL_AUTH_CODE";
        if (!account) {
            testStatus.textContent = "请先填写 QQ 邮箱地址";
            testStatus.classList.add("mi-setting-status--error");
            return;
        }
        const secret = plugin.getSecretByName(secretName);
        if (!secret) {
            testStatus.textContent = `未找到密钥 ${secretName}，请先在 设置 → 密钥和变量 中添加`;
            testStatus.classList.add("mi-setting-status--error");
            return;
        }
        try {
            const result = await plugin.engine.testConnection({
                host: hostInput.value.trim() || "imap.qq.com",
                port: clampNumber(portInput.value, 1, 65535, 993),
                account,
            }, secret);
            plugin.folderCache = result.folders;
            await plugin.saveFolderCache(result.folders);
            renderFolders(result.folders);
            const inbox = result.info ? `，INBOX 共 ${result.info.exists} 封` : "";
            testStatus.textContent = `连接成功：${result.folders.length} 个文件夹${inbox}`;
        } catch (error) {
            testStatus.textContent = `连接失败：${toErrorText(error)}`;
            testStatus.classList.add("mi-setting-status--error");
        }
    });

    plugin.setting?.close();
    plugin.setting = new Setting({
        confirmCallback: async () => {
            const account = accountInput.value.trim();
            const secretName = secretInput.value.trim() || "QQ_MAIL_AUTH_CODE";
            const folders = Array.from(folderBox.querySelectorAll("input[type=checkbox]"))
                .filter((item) => item.checked)
                .map((item) => item.value);
            const changedAccount = account !== settings.account;
            const previousNotebookId = settings.notebookId;

            plugin.settings = plugin.engine.normalizeSettings(Object.assign({}, settings, {
                account,
                secretName,
                host: hostInput.value.trim() || "imap.qq.com",
                port: clampNumber(portInput.value, 1, 65535, 993),
                smtpHost: smtpHostInput.value.trim() || "smtp.qq.com",
                smtpPort: clampNumber(smtpPortInput.value, 1, 65535, 465),
                intervalMinutes: clampNumber(intervalInput.value, 1, 120, 2),
                initialLimit: clampNumber(limitInput.value, 10, 2000, 200),
                maxAttachmentMB: clampNumber(attachInput.value, 1, 200, 20),
                loadRemoteImages: remoteInput.checked,
                notebookId: notebookSelect.value || "",
                folders: folders.length ? folders : ["INBOX"],
            }));

            if (!plugin.settings.notebookId) {
                try {
                    const notebook = await ensureNotebook(plugin.settings.notebookName, "");
                    plugin.settings.notebookId = notebook.id;
                } catch (error) {
                    showMessage(`创建笔记本失败：${toErrorText(error)}`, 6000, "error");
                    return false;
                }
            }
            try {
                plugin.notebooks = await listNotebooks();
            } catch (error) {
                plugin.notebooks = notebooks;
            }
            if (changedAccount) {
                await plugin.resetSyncState();
            } else if (plugin.settings.notebookId !== previousNotebookId && plugin.engine.hasCursor()) {
                const reset = window.confirm("目标笔记本已更改。\n\n新笔记本里可能没有已有邮件，因为同步游标仍指向旧进度。\n是否重置同步游标并重新拉取邮件到新笔记本？\n\n（旧笔记本中的邮件不会自动删除或移动）");
                if (reset) {
                    await plugin.resetSyncState();
                }
            }
            try {
                await plugin.saveSettings();
            } catch (error) {
                showMessage(`保存设置失败：${toErrorText(error)}`, 6000, "error");
                return false;
            }
            await plugin.engine.loadIndex(plugin.settings.notebookId);
            plugin.engine.start();
            plugin.refreshPanels();
            return true;
        },
    });

    plugin.setting.addItem({
        title: "QQ 邮箱地址",
        description: "完整邮箱地址，例如 123456@qq.com。留空表示停用收信。",
        actionElement: accountInput,
    });
    plugin.setting.addItem({
        title: "IMAP 服务器",
        description: "QQ 邮箱为 imap.qq.com；企业邮箱或测试账号可改。",
        actionElement: hostInput,
    });
    plugin.setting.addItem({
        title: "IMAP 端口",
        description: "默认 993（SSL/TLS）。",
        actionElement: portInput,
    });
    plugin.setting.addItem({
        title: "SMTP 服务器",
        description: "QQ 邮箱为 smtp.qq.com；用于回复和发送邮件。",
        actionElement: smtpHostInput,
    });
    plugin.setting.addItem({
        title: "SMTP 端口",
        description: "默认 465（SSL）；587 会自动使用 STARTTLS。",
        actionElement: smtpPortInput,
    });
    plugin.setting.addItem({
        title: "授权码密钥名",
        description: "在 设置 → 密钥和变量 中新建密钥并填入 QQ 邮箱授权码。QQ 邮箱需先在网页版开启 IMAP/SMTP 服务。",
        actionElement: secretInput,
    });
    plugin.setting.addItem({
        title: "同步间隔（分钟）",
        description: "仅在思源运行时轮询。默认 2 分钟。",
        actionElement: intervalInput,
    });
    plugin.setting.addItem({
        title: "首次同步数量",
        description: "新账号或 UIDVALIDITY 变化时，最多收取最近多少封。",
        actionElement: limitInput,
    });
    plugin.setting.addItem({
        title: "目标笔记本",
        description: "邮件文档存放的笔记本；留空时会自动创建“邮件收件箱”。",
        actionElement: notebookSelect,
    });
    plugin.setting.addItem({
        title: "同步文件夹",
        description: "默认只同步收件箱。点击测试连接读取服务器文件夹后再勾选。",
        actionElement: folderBox,
    });
    plugin.setting.addItem({
        title: "",
        actionElement: testButton,
    });
    plugin.setting.addItem({
        title: "",
        actionElement: testStatus,
    });
    plugin.setting.addItem({
        title: "附件大小上限（MB）",
        description: "超过上限的附件只记录文件名，不写入工作空间。",
        actionElement: attachInput,
    });
    plugin.setting.addItem({
        title: "加载远程图片",
        description: "关闭时移除邮件中的远程图片，避免追踪像素和向发件人泄露 IP；开启后可能访问内网地址，仅在信任发件人时开启。",
        actionElement: remoteInput,
    });
    plugin.setting.addItem({
        title: "同步游标",
        description: "更换或删除了目标笔记本后，列表可能为空；可在这里重置游标并重新拉取。重置不会删除已有文档。",
        actionElement: resetButton,
    });
};
