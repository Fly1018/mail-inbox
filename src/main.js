import { Plugin, showMessage, openTab, getActiveEditor } from "siyuan";
import { DEFAULT_SETTINGS, SyncEngine } from "./sync.js";
import { LeaderLock } from "./leader.js";
import { InboxPanel } from "./panel.js";
import { ComposeWindow } from "./compose.js";
import { buildSettings } from "./settings.js";
import { listNotebooks, getBlockAttrs, getDocTitle, getKramdown, getLocalStorageVal, setLocalStorageVal } from "./api.js";
import { matchContacts, mergeRecipients, normalizeContacts, toggleFavorite, upsertContact } from "./contacts.js";
import { stripEmptyTableBlocks, toErrorText } from "./util.js";

const TAB_TYPE = "inbox";
const UI_VERSION = "2026-12-13.3";
const ICON_ID = "iconMailInbox";
const SEND_ICON_ID = "iconMailSend";
const TOPBAR_ID = "mail-inbox-topbar";
const SEND_TOPBAR_ID = "mail-inbox-send-topbar";
const SETTINGS_FILE = "settings.json";
const STATE_FILE = "sync-state.json";
const FOLDER_FILE = "folders.json";
const CONTACTS_FILE = "contacts.json";

const emailsFrom = (value) => (String(value || "").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []);
const replySubject = (subject) => {
    const text = String(subject || "").trim() || "（无主题）";
    return /^re:/i.test(text) ? text : `Re: ${text}`;
};

class MailInbox extends Plugin {
    constructor(options) {
        super(options);
        this.settings = Object.assign({}, DEFAULT_SETTINGS);
        this.engine = new SyncEngine(this);
        this.panels = new Set();
        this.folderCache = [];
        this.notebooks = [];
        this.contacts = [];
        this.compose = new ComposeWindow(this);
        this.logLines = [];
        this.setting = undefined;
        this.channel = null;
        this.storeTimers = new Map();
        this.storePending = new Map();
        this.storeSnapshots = new Map();
        this.leader = new LeaderLock(this.name);
        this.leader.onChange = (isLeader) => {
            if (isLeader) {
                this.engine.start();
            }
        };
    }

    t(key, fallback) {
        const value = this.i18n ? this.i18n[key] : "";
        return typeof value === "string" && value ? value : fallback;
    }

    log(message) {
        const line = `[mail-inbox] ${message}`;
        console.log(line);
        this.logLines.push(line);
        if (this.logLines.length > 400) {
            this.logLines.splice(0, this.logLines.length - 400);
        }
    }

    async onload() {
        this.addIcons(`<symbol id="${ICON_ID}" viewBox="0 0 32 32">
<rect x="4" y="7" width="24" height="18" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/>
<path d="M5 9l11 8 11-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</symbol>`);
        this.addIcons(`<symbol id="${SEND_ICON_ID}" viewBox="0 0 32 32">
<path d="M27 5L5 13.5l9.5 4L18.5 27z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
<path d="M14.5 17.5L27 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
</symbol>`);

        await this.loadSettings();
        try {
            const stored = await this.readStore("sync-state", null);
            if (stored && typeof stored === "object") {
                this.engine.loadState(stored);
            } else {
                const legacy = await this.loadData(STATE_FILE).catch(() => null);
                this.engine.loadState(legacy || {});
                if (legacy && typeof legacy === "object" && Object.keys(legacy).length) {
                    await this.writeStore("sync-state", this.engine.state, { immediate: true });
                }
            }
        } catch (error) {
            this.engine.loadState({});
        }
        try {
            const stored = await this.readStore("folders", null);
            if (Array.isArray(stored)) {
                this.folderCache = stored;
            } else {
                const legacy = await this.loadData(FOLDER_FILE).catch(() => null);
                this.folderCache = Array.isArray(legacy) ? legacy : [];
                if (this.folderCache.length) {
                    await this.writeStore("folders", this.folderCache, { immediate: true });
                }
            }
            this.engine.folders = this.folderCache;
        } catch (error) {
            this.folderCache = [];
        }
        try {
            const stored = await this.readStore("contacts", null);
            if (Array.isArray(stored)) {
                this.contacts = normalizeContacts(stored);
            } else {
                const legacy = await this.loadData(CONTACTS_FILE).catch(() => null);
                this.contacts = normalizeContacts(legacy);
                if (this.contacts.length) {
                    await this.writeStore("contacts", this.contacts, { immediate: true });
                }
            }
        } catch (error) {
            this.contacts = [];
        }
        try {
            this.notebooks = await listNotebooks();
        } catch (error) {
            this.notebooks = [];
        }

        if (typeof BroadcastChannel === "function") {
            this.channel = new BroadcastChannel("mail-inbox");
            this.channel.onmessage = (event) => {
                const data = event.data || {};
                if (data.type === "synced") {
                    void this.engine.loadIndex(this.settings.notebookId).then(() => this.refreshPanels());
                } else if (data.type === "settings") {
                    void this.reloadSettings();
                }
            };
        }

        this.engine.subscribe((event) => {
            if (event.type === "synced" && this.leader.isLeader() && this.channel) {
                this.channel.postMessage({ type: "synced" });
            }
        });

        this.leader.start();

        this.addTab({
            type: TAB_TYPE,
            init: (custom) => {
                this.mountPanel(custom);
            },
            destroy: (custom) => {
                if (custom && custom.__mailInboxPanel) {
                    custom.__mailInboxPanel.destroy();
                    this.panels.delete(custom.__mailInboxPanel);
                    custom.__mailInboxPanel = null;
                }
            },
            update: (custom) => {
                if (!custom || !custom.element) {
                    return;
                }
                if (custom.element.dataset.miUiVersion !== UI_VERSION || !custom.__mailInboxPanel) {
                    this.mountPanel(custom);
                    return;
                }
                custom.__mailInboxPanel.refresh();
            },
        });

        // 插件重载后，已打开的自定义页签不会重新走 init，DOM 仍是上一版插件的。
        // 立即重建一次，并在稍后再补一次（页签可能晚于 onload 才被恢复）。
        this.remountOpenedPanels();
        setTimeout(() => this.remountOpenedPanels(), 700);
        setTimeout(() => this.remountOpenedPanels(), 2000);

        this.addTopBar({
            id: TOPBAR_ID,
            icon: ICON_ID,
            title: this.t("openInbox", "邮件收件箱"),
            position: "right",
            callback: () => this.openInboxTab(),
        });

        // 顶栏常驻按钮：发送当前打开的文档（面包屑在部分布局下会被隐藏，这里保证有可见入口）。
        this.addTopBar({
            id: SEND_TOPBAR_ID,
            icon: SEND_ICON_ID,
            title: this.t("sendDocAsMail", "发送为邮件…"),
            position: "right",
            callback: () => {
                void this.sendCurrentDocAsMail();
            },
        });

        this.addCommand({
            langKey: "openInbox",
            execute: () => this.openInboxTab(),
        });

        this.addCommand({
            langKey: "sendDocAsMail",
            execute: () => {
                void this.sendCurrentDocAsMail();
            },
        });

        // 面包屑右侧的常驻按钮：任何文档里都能一键「发送为邮件」。
        try {
            this.addBreadcrumbButton({
                id: "send-doc-as-mail",
                icon: SEND_ICON_ID,
                title: this.t("sendDocAsMail", "发送为邮件…"),
                callback: (event, protyle) => {
                    const docId = protyle && protyle.block ? protyle.block.rootID : "";
                    if (!docId) {
                        showMessage("请先打开一个文档", 4000, "info");
                        return;
                    }
                    void this.sendDocumentAsMail(docId);
                },
            });
        } catch (error) {
            this.log(`添加面包屑按钮失败：${toErrorText(error)}`);
        }

        this.onEditorTitleMenu = ({ detail }) => {
            const docId = detail && detail.protyle && detail.protyle.block && detail.protyle.block.rootID;
            if (!docId) {
                return;
            }
            if (!this.appendTopLevelMenuItem(() => this.sendDocumentAsMail(docId)) && detail.menu) {
                detail.menu.addSeparator();
                detail.menu.addItem({
                    id: `${this.name}-send-as-mail`,
                    icon: SEND_ICON_ID,
                    label: this.t("sendDocAsMail", "发送为邮件…"),
                    click: () => {
                        void this.sendDocumentAsMail(docId);
                    },
                });
            }
        };
        this.eventBus.on("click-editortitleicon", this.onEditorTitleMenu);

        this.onBreadcrumbMoreMenu = ({ detail }) => {
            const docId = detail && detail.protyle && detail.protyle.block ? detail.protyle.block.rootID : "";
            if (!docId) {
                return;
            }
            if (!this.appendTopLevelMenuItem(() => this.sendDocumentAsMail(docId)) && detail.menu) {
                detail.menu.addSeparator();
                detail.menu.addItem({
                    id: `${this.name}-send-as-mail-more`,
                    icon: SEND_ICON_ID,
                    label: this.t("sendDocAsMail", "发送为邮件…"),
                    click: () => {
                        void this.sendDocumentAsMail(docId);
                    },
                });
            }
        };
        this.eventBus.on("open-menu-breadcrumbmore", this.onBreadcrumbMoreMenu);

        try {
            await this.engine.loadIndex(this.settings.notebookId);
        } catch (error) {
            this.log(`加载邮件索引失败：${toErrorText(error)}`);
        }
        this.engine.start();
        this.log("插件已加载");
    }

    onunload() {
        if (this.onEditorTitleMenu) {
            this.eventBus.off("click-editortitleicon", this.onEditorTitleMenu);
            this.onEditorTitleMenu = null;
        }
        if (this.onBreadcrumbMoreMenu) {
            this.eventBus.off("open-menu-breadcrumbmore", this.onBreadcrumbMoreMenu);
            this.onBreadcrumbMoreMenu = null;
        }
        try {
            this.removeBreadcrumbButton("send-doc-as-mail");
        } catch (error) {
            // 忽略卸载时的清理错误。
        }
        this.engine.stop();
        this.leader.stop();
        if (this.channel) {
            this.channel.close();
            this.channel = null;
        }
        for (const panel of this.panels) {
            panel.destroy();
        }
        this.panels.clear();
        this.setting?.close();
        this.compose?.close();
        this.removeTopBar(TOPBAR_ID);
        this.removeTopBar(SEND_TOPBAR_ID);
        for (const timer of this.storeTimers.values()) {
            clearTimeout(timer);
        }
        this.storeTimers.clear();
        for (const key of Array.from(this.storePending.keys())) {
            void this.flushStore(key);
        }
    }

    async loadSettings() {
        let raw = null;
        try {
            raw = await this.loadData(SETTINGS_FILE);
        } catch (error) {
            raw = null;
        }
        this.settings = this.engine.normalizeSettings(raw || {});
    }

    async reloadSettings() {
        await this.loadSettings();
        await this.engine.loadIndex(this.settings.notebookId);
        this.refreshPanels();
    }

    async saveSettings() {
        this.settings = this.engine.normalizeSettings(this.settings);
        await this.saveData(SETTINGS_FILE, this.settings);
    }

    async saveSyncState(state) {
        this.engine.state = state;
        await this.writeStore("sync-state", state);
    }

    async resetSyncState() {
        this.engine.loadState({});
        await this.writeStore("sync-state", this.engine.state, { immediate: true });
        try {
            await this.engine.loadIndex(this.settings.notebookId);
        } catch (error) {
            this.log(`重置游标后重建索引失败：${toErrorText(error)}`);
        }
    }

    async saveFolderCache(folders) {
        this.folderCache = Array.isArray(folders) ? folders : [];
        this.engine.folders = this.folderCache;
        try {
            await this.writeStore("folders", this.folderCache);
        } catch (error) {
            this.log(`保存文件夹缓存失败：${toErrorText(error)}`);
        }
    }

    async saveContacts() {
        try {
            await this.writeStore("contacts", this.contacts);
        } catch (error) {
            this.log(`保存联系人失败：${toErrorText(error)}`);
        }
    }

    storageKey(name) {
        return `${this.name}:${name}`;
    }

    async readStore(name, fallback) {
        const key = this.storageKey(name);
        try {
            const value = await getLocalStorageVal(key);
            if (value !== null && value !== undefined) {
                this.storeSnapshots.set(key, JSON.stringify(value));
                return value;
            }
        } catch (error) {
            this.log(`读取本地状态 ${name} 失败：${toErrorText(error)}`);
        }
        return fallback;
    }

    // 写工作空间本地存储而不是插件目录：插件目录下任何写入都会让内核重载整个插件。
    writeStore(name, value, { immediate = false } = {}) {
        const key = this.storageKey(name);
        this.storePending.set(key, value);
        if (immediate) {
            return this.flushStore(key);
        }
        if (this.storeTimers.has(key)) {
            return Promise.resolve();
        }
        const timer = setTimeout(() => {
            this.storeTimers.delete(key);
            void this.flushStore(key);
        }, 1500);
        this.storeTimers.set(key, timer);
        return Promise.resolve();
    }

    async flushStore(key) {
        if (!this.storePending.has(key)) {
            return;
        }
        const value = this.storePending.get(key);
        this.storePending.delete(key);
        let serialized;
        try {
            serialized = JSON.stringify(value);
        } catch (error) {
            return;
        }
        if (this.storeSnapshots.get(key) === serialized) {
            return;
        }
        this.storeSnapshots.set(key, serialized);
        try {
            await setLocalStorageVal(key, JSON.parse(serialized));
        } catch (error) {
            this.log(`保存本地状态 ${key} 失败：${toErrorText(error)}`);
        }
    }

    getContacts() {
        return this.contacts;
    }

    getContactSuggestions(query, limit = 8) {
        return matchContacts(this.contacts, query, limit);
    }

    async rememberContacts(emails) {
        this.contacts = mergeRecipients(this.contacts, emails);
        await this.saveContacts();
        return this.contacts;
    }

    async addContact(input) {
        this.contacts = upsertContact(this.contacts, input);
        await this.saveContacts();
        return this.contacts;
    }

    async toggleContactFavorite(email) {
        this.contacts = toggleFavorite(this.contacts, email);
        await this.saveContacts();
        return this.contacts;
    }

    async removeContact(email) {
        const key = String(email || "").toLowerCase();
        this.contacts = this.contacts.filter((contact) => contact.email !== key);
        await this.saveContacts();
        return this.contacts;
    }

    isLeader() {
        return this.leader.isLeader();
    }

    getAuthSecret() {
        return this.getSecretByName(this.settings.secretName);
    }

    getSecretByName(name) {
        const key = String(name || "").trim();
        if (!key) {
            return "";
        }
        try {
            const value = this.getSecret(key);
            return typeof value === "string" ? value : "";
        } catch (error) {
            return "";
        }
    }

    refreshPanels() {
        for (const panel of this.panels) {
            panel.refresh();
        }
    }

    mountPanel(custom) {
        if (!custom || !custom.element) {
            return;
        }
        if (custom.__mailInboxPanel && typeof custom.__mailInboxPanel.destroy === "function") {
            try {
                custom.__mailInboxPanel.destroy();
            } catch (error) {
                // 旧面板可能已随插件卸载销毁。
            }
            this.panels.delete(custom.__mailInboxPanel);
        }
        const panel = new InboxPanel(this, custom.element);
        panel.mount();
        custom.element.dataset.miUiVersion = UI_VERSION;
        custom.__mailInboxPanel = panel;
        this.panels.add(panel);
    }

    remountOpenedPanels() {
        try {
            const opened = this.getOpenedTab();
            const tabs = opened && Array.isArray(opened[TAB_TYPE]) ? opened[TAB_TYPE] : [];
            for (const custom of tabs) {
                if (!custom || !custom.element) {
                    continue;
                }
                if (custom.element.dataset.miUiVersion === UI_VERSION && custom.__mailInboxPanel) {
                    continue;
                }
                this.mountPanel(custom);
            }
        } catch (error) {
            this.log(`重建已打开页签失败：${toErrorText(error)}`);
        }
    }

    openInboxTab() {
        try {
            const opened = this.getOpenedTab();
            const existing = opened && opened[TAB_TYPE] ? opened[TAB_TYPE][0] : undefined;
            if (existing && existing.tab && existing.tab.parent && existing.tab.headElement) {
                existing.tab.parent.switchTab(existing.tab.headElement);
                return;
            }
            openTab({
                app: this.app,
                custom: {
                    id: this.name + TAB_TYPE,
                    title: this.t("openInbox", "邮件收件箱"),
                    icon: ICON_ID,
                },
                openNewTab: false,
            });
        } catch (error) {
            showMessage(`打开收件箱失败：${toErrorText(error)}`, 6000, "error");
        }
    }

    getActivePanel() {
        for (const panel of this.panels) {
            if (panel.el && panel.el.isConnected) {
                return panel;
            }
        }
        return null;
    }

    async sendCurrentDocAsMail() {
        const editor = getActiveEditor();
        const docId = editor && editor.protyle && editor.protyle.block
            ? editor.protyle.block.rootID
            : "";
        if (!docId) {
            showMessage("请先打开一个文档", 4000, "info");
            return;
        }
        await this.sendDocumentAsMail(docId);
    }

    async sendDocumentAsMail(docId) {
        try {
            const [title, kramdown, attrs] = await Promise.all([
                getDocTitle(docId).catch(() => ""),
                getKramdown(docId),
                getBlockAttrs(docId).catch(() => ({})),
            ]);
            const text = this.kramdownToText(kramdown);
            const isMail = Boolean(attrs["custom-mail-message-id"] && attrs["custom-mail-from"]);
            let to = [];
            let cc = [];
            let subject = title || attrs["custom-mail-subject"] || "（无主题）";
            let inReplyTo = "";
            if (isMail) {
                const self = String(this.settings.account || "").toLowerCase();
                const fromEmails = emailsFrom(attrs["custom-mail-from"]);
                const toEmails = emailsFrom(attrs["custom-mail-to"]);
                to = fromEmails.filter((email) => email.toLowerCase() !== self);
                if (!to.length) {
                    to = toEmails.filter((email) => email.toLowerCase() !== self);
                }
                subject = replySubject(attrs["custom-mail-subject"] || subject);
                inReplyTo = attrs["custom-mail-message-id"] || "";
            }
            this.openComposeDraft({
                to,
                cc,
                subject,
                text,
                inReplyTo,
                references: inReplyTo,
            });
        } catch (error) {
            showMessage(`准备邮件失败：${toErrorText(error)}`, 6000, "error");
        }
    }

    // SiYuan 会把插件菜单项统一收进「插件」二级菜单，这里直接把一项挂到当前菜单顶层，
    // 让「文档标题图标 → 发送为邮件…」一眼可见。失败时返回 false，调用方回退到二级菜单。
    appendTopLevelMenuItem(onClick) {
        const menus = window.siyuan && window.siyuan.menus;
        const menu = menus && menus.menu;
        const items = menu && menu.element && menu.element.lastElementChild;
        if (!menu || typeof menu.append !== "function" || !items ||
            !items.classList || !items.classList.contains("b3-menu__items")) {
            return false;
        }
        const item = document.createElement("button");
        item.className = "b3-menu__item";
        item.setAttribute("data-id", `${this.name}-send-as-mail`);
        item.innerHTML = `<svg class="b3-menu__icon"><use xlink:href="#${SEND_ICON_ID}"></use></svg><span class="b3-menu__label"></span>`;
        item.querySelector(".b3-menu__label").textContent = this.t("sendDocAsMail", "发送为邮件…");
        item.addEventListener("click", () => {
            try {
                menu.remove();
            } catch (error) {
                // 菜单已被关闭时忽略。
            }
            void onClick();
        });
        menu.append(item);
        return true;
    }

    kramdownToText(kramdown) {
        // 先去掉块级/行内 IAL（如 {: id="..." updated="..."}）和旧版遗留的空表格，否则会混进正文。
        const source = stripEmptyTableBlocks(String(kramdown || "")
            .replace(/^[ \t]*\{:[^}]*\}[ \t]*$/gm, "")
            .replace(/\{: [^}]*\}/g, ""))
            .trim();
        if (!source) {
            return "";
        }
        try {
            const lute = window.Lute && typeof window.Lute.New === "function" ? window.Lute.New() : null;
            if (lute && typeof lute.Md2HTML === "function") {
                if (typeof lute.SetSanitize === "function") {
                    lute.SetSanitize(true);
                }
                const doc = new DOMParser().parseFromString(lute.Md2HTML(source), "text/html");
                doc.querySelectorAll("br").forEach((element) => element.replaceWith("\n"));
                doc.querySelectorAll("p,div,li,tr,h1,h2,h3,h4,h5,h6,blockquote,pre").forEach((element) => element.append("\n"));
                return (doc.body.textContent || "")
                    .replace(/\u200b/g, "")
                    .replace(/\n{3,}/g, "\n\n")
                    .trim();
            }
        } catch (error) {
            // 转换失败时退回原始文本。
        }
        return source.replace(/\{: [^}]*\}/g, "").trim();
    }

    // 写信窗口是独立浮层，直接打开，不再先切到收件箱页签。
    openComposeDraft(draft) {
        this.compose.openDraft(draft);
    }

    async openSetting() {
        try {
            this.notebooks = await listNotebooks();
        } catch (error) {
            this.log(`刷新笔记本列表失败：${toErrorText(error)}`);
        }
        buildSettings(this);
        super.openSetting();
    }
}

export default MailInbox;
