import { ImapClient } from "./imap.js";
import { buildMarkdown, parseMessage } from "./mime.js";
import { normalizeRecipients } from "./mailer.js";
import { sendSmtp } from "./smtp.js";
import {
    createMailDoc,
    ensureNotebook,
    loadMailIndex,
    removeDoc,
    setBlockAttrs,
    updateBlockMarkdown,
    uploadAsset,
} from "./api.js";
import {
    findTrashFolder,
    formatBytes,
    formatDate,
    sanitizeFilename,
    shortHash,
    sleep,
    toErrorText,
} from "./util.js";
import { clampNumber, isSafeAccount, isSafeFolderName } from "./validate.js";

export const DEFAULT_SETTINGS = {
    account: "",
    secretName: "QQ_MAIL_AUTH_CODE",
    host: "imap.qq.com",
    port: 993,
    smtpHost: "smtp.qq.com",
    smtpPort: 465,
    intervalMinutes: 2,
    initialLimit: 200,
    notebookId: "",
    notebookName: "邮件收件箱",
    folders: ["INBOX"],
    maxAttachmentMB: 20,
    loadRemoteImages: false,
};

const emptyState = () => ({
    version: 1,
    account: "",
    folders: {},
    lastSyncAt: 0,
    failed: {},
});

const parseJson = (text, fallback) => {
    try {
        return JSON.parse(text);
    } catch (error) {
        return fallback;
    }
};

const folderAlias = (name) => {
    const value = String(name || "").toUpperCase();
    if (value === "INBOX") {
        return "收件箱";
    }
    if (value === "SENT MAIL" || value === "SENT" || value === "SENT MESSAGES") {
        return "已发送";
    }
    if (value === "DRAFTS") {
        return "草稿";
    }
    if (value === "TRASH" || value === "DELETED MESSAGES") {
        return "已删除";
    }
    if (value === "JUNK" || value === "SPAM") {
        return "垃圾邮件";
    }
    return name;
};

const attrDate = (attrs) => {
    const timestamp = Number(attrs["custom-mail-timestamp"]);
    if (Number.isFinite(timestamp) && timestamp > 0) {
        return timestamp;
    }
    const parsed = Date.parse(attrs["custom-mail-date"] || "");
    return Number.isFinite(parsed) ? parsed : 0;
};

const recordFromDoc = (doc, attrs) => {
    const attachments = parseJson(attrs["custom-mail-attachments"] || "[]", []);
    return {
        id: doc.id,
        messageId: attrs["custom-mail-message-id"] || doc.id,
        subject: attrs["custom-mail-subject"] || doc.content || "（无主题）",
        from: attrs["custom-mail-from"] || "",
        to: attrs["custom-mail-to"] || "",
        cc: attrs["custom-mail-cc"] || "",
        folder: attrs["custom-mail-folder"] || "INBOX",
        folderName: attrs["custom-mail-folder-name"] || folderAlias(attrs["custom-mail-folder"] || "INBOX"),
        date: attrDate(attrs),
        unread: attrs["custom-mail-unread"] === "1",
        starred: attrs["custom-mail-starred"] === "1",
        hasAttachment: attrs["custom-mail-has-attachment"] === "1",
        attachments: Array.isArray(attachments) ? attachments : [],
        size: Number(attrs["custom-mail-size"]) || 0,
        uid: Number(attrs["custom-mail-uid"]) || 0,
        uidValidity: Number(attrs["custom-mail-uidvalidity"]) || 0,
        auth: parseJson(attrs["custom-mail-auth"] || "{}", {}),
    };
};

const attrsFromRow = (row) => ({
    "custom-mail-message-id": row.mail_message_id || "",
    "custom-mail-account": row.mail_account || "",
    "custom-mail-folder": row.mail_folder || "",
    "custom-mail-folder-name": row.mail_folder_name || "",
    "custom-mail-uid": row.mail_uid || "",
    "custom-mail-uidvalidity": row.mail_uidvalidity || "",
    "custom-mail-from": row.mail_from || "",
    "custom-mail-to": row.mail_to || "",
    "custom-mail-cc": row.mail_cc || "",
    "custom-mail-subject": row.mail_subject || "",
    "custom-mail-date": row.mail_date || "",
    "custom-mail-timestamp": row.mail_timestamp || "",
    "custom-mail-size": row.mail_size || "",
    "custom-mail-unread": row.mail_unread || "0",
    "custom-mail-starred": row.mail_starred || "0",
    "custom-mail-has-attachment": row.mail_has_attachment || "0",
    "custom-mail-attachments": row.mail_attachments || "[]",
    "custom-mail-auth": row.mail_auth || "{}",
});

export class SyncEngine {
    constructor(plugin) {
        this.plugin = plugin;
        this.client = null;
        this.timer = null;
        this.running = false;
        this.aborted = false;
        this.records = [];
        this.known = new Set();
        this.folders = [];
        this.state = emptyState();
        this.progress = {
            phase: "idle",
            folder: "",
            current: 0,
            total: 0,
            message: "",
        };
        this.lastError = "";
        this.failureCount = 0;
        this.syncedAt = 0;
        this.listeners = new Set();
    }

    log(message) {
        try {
            this.plugin.log(message);
        } catch (error) {
            // 忽略日志错误。
        }
    }

    getSettings() {
        return this.plugin.settings || DEFAULT_SETTINGS;
    }

    normalizeSettings(raw) {
        const settings = Object.assign({}, DEFAULT_SETTINGS, raw || {});
        settings.account = String(settings.account || "").trim();
        settings.secretName = String(settings.secretName || DEFAULT_SETTINGS.secretName).trim();
        settings.host = String(settings.host || "imap.qq.com").trim() || "imap.qq.com";
        settings.port = clampNumber(settings.port, 1, 65535, 993);
        settings.smtpHost = String(settings.smtpHost || "smtp.qq.com").trim() || "smtp.qq.com";
        settings.smtpPort = clampNumber(settings.smtpPort, 1, 65535, 465);
        settings.intervalMinutes = clampNumber(settings.intervalMinutes, 1, 120, 2);
        settings.initialLimit = clampNumber(settings.initialLimit, 10, 2000, 200);
        settings.notebookName = String(settings.notebookName || "邮件收件箱").trim() || "邮件收件箱";
        settings.notebookId = String(settings.notebookId || "").trim();
        settings.maxAttachmentMB = clampNumber(settings.maxAttachmentMB, 1, 200, 20);
        settings.loadRemoteImages = Boolean(settings.loadRemoteImages);
        settings.folders = Array.isArray(settings.folders)
            ? settings.folders.filter((item) => isSafeFolderName(item))
            : [];
        if (!settings.folders.length) {
            settings.folders = ["INBOX"];
        }
        settings.configured = isSafeAccount(settings.account);
        return settings;
    }

    loadState(raw) {
        const state = Object.assign(emptyState(), raw || {});
        state.folders = state.folders && typeof state.folders === "object" ? state.folders : {};
        state.failed = state.failed && typeof state.failed === "object" ? state.failed : {};
        this.state = state;
        this.syncedAt = Number(state.lastSyncAt) || 0;
    }

    getStateSnapshot() {
        return JSON.parse(JSON.stringify(this.state));
    }

    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    notify(event) {
        for (const listener of this.listeners) {
            try {
                listener(event);
            } catch (error) {
                // 监听器异常不影响同步。
            }
        }
    }

    setProgress(patch) {
        this.progress = Object.assign({}, this.progress, patch);
        this.notify({ type: "progress", progress: this.progress });
    }

    getStatus() {
        return {
            running: this.running,
            configured: Boolean(this.getSettings().account && this.getSecret()),
            progress: this.progress,
            lastError: this.lastError,
            syncedAt: this.syncedAt,
            count: this.records.length,
            unread: this.records.filter((item) => item.unread).length,
            folders: this.folders.slice(),
        };
    }

    getSecret() {
        try {
            return this.plugin.getAuthSecret();
        } catch (error) {
            return "";
        }
    }

    async loadIndex(notebookId, options = {}) {
        const box = notebookId || this.getSettings().notebookId;
        if (!box) {
            this.records = [];
            this.known = new Set();
            return this.records;
        }
        const rows = await loadMailIndex(box);
        let records = [];
        for (const row of rows) {
            records.push(recordFromDoc({ id: row.id, content: row.content }, attrsFromRow(row)));
        }
        if (options.merge && this.records.length) {
            const merged = new Map(records.map((item) => [item.id, item]));
            for (const old of this.records) {
                if (!merged.has(old.id)) {
                    merged.set(old.id, old);
                }
            }
            records = Array.from(merged.values());
        }
        this.records = records;
        this.records.sort((left, right) => right.date - left.date);
        this.known = new Set(this.records.map((item) => item.messageId));
        this.notify({ type: "index", records: this.records });
        return this.records;
    }

    getRecords() {
        return this.records;
    }

    hasCursor() {
        return Object.values(this.state.folders || {}).some((folder) => Number(folder && folder.lastUid) > 0);
    }

    findRecord(id) {
        return this.records.find((item) => item.id === id);
    }

    setRecordFlags(id, patch) {
        const record = this.findRecord(id);
        if (!record) {
            return;
        }
        Object.assign(record, patch);
        this.notify({ type: "index", records: this.records });
    }

    // 本地文档删除后同步移除索引；保留 Message-ID 去重记录，避免从「已删除」文件夹再次导入。
    removeRecord(id) {
        const index = this.records.findIndex((item) => item.id === id);
        if (index < 0) {
            return;
        }
        this.records.splice(index, 1);
        this.notify({ type: "index", records: this.records });
    }

    setRecordsRead(ids) {
        const wanted = new Set(ids);
        let changed = false;
        for (const record of this.records) {
            if (wanted.has(record.id) && record.unread) {
                record.unread = false;
                changed = true;
            }
        }
        if (changed) {
            this.notify({ type: "index", records: this.records });
        }
    }

    start() {
        this.stopTimer();
        this.scheduleNext(0);
    }

    stopTimer() {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    stop() {
        this.aborted = true;
        this.stopTimer();
        if (this.client) {
            this.client.destroy();
            this.client = null;
        }
        this.running = false;
    }

    scheduleNext(delayMs) {
        this.stopTimer();
        if (this.aborted) {
            return;
        }
        const settings = this.getSettings();
        const base = delayMs !== undefined ? delayMs : settings.intervalMinutes * 60 * 1000;
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.tick();
        }, Math.max(1000, base));
    }

    async tick() {
        if (this.aborted) {
            return;
        }
        if (!this.plugin.isLeader || !this.plugin.isLeader()) {
            this.scheduleNext(60000);
            return;
        }
        const settings = this.getSettings();
        const secret = this.getSecret();
        if (!settings.account || !secret) {
            this.setProgress({ phase: "idle", message: "" });
            this.scheduleNext(60000);
            return;
        }
        try {
            await this.syncNow("auto");
            this.failureCount = 0;
            this.scheduleNext(settings.intervalMinutes * 60 * 1000);
        } catch (error) {
            this.failureCount += 1;
            const waitMinutes = Math.min(30, Math.pow(2, Math.min(5, this.failureCount)));
            this.scheduleNext(waitMinutes * 60 * 1000);
        }
    }

    async requestSync(reason = "manual") {
        if (this.running) {
            return { ok: false, message: "正在同步中" };
        }
        try {
            await this.syncNow(reason);
            this.failureCount = 0;
            this.scheduleNext(this.getSettings().intervalMinutes * 60 * 1000);
            return { ok: true };
        } catch (error) {
            return { ok: false, message: toErrorText(error) };
        }
    }

    async sendMail(draft) {
        const settings = this.getSettings();
        const secret = this.getSecret();
        if (!settings.account || !secret) {
            throw new Error("请先在设置中配置 QQ 邮箱和授权码");
        }
        const to = normalizeRecipients(draft.to);
        const cc = normalizeRecipients(draft.cc);
        if (!to.length) {
            throw new Error("请填写至少一个有效收件人");
        }
        const attachments = Array.isArray(draft.attachments) ? draft.attachments : [];
        const totalBytes = attachments.reduce((sum, item) => sum + (item.bytes ? item.bytes.byteLength : 0), 0);
        const maxBytes = settings.maxAttachmentMB * 1024 * 1024;
        if (totalBytes > maxBytes) {
            throw new Error(`附件总大小超过 ${settings.maxAttachmentMB} MB 上限`);
        }
        const result = await sendSmtp({
            host: settings.smtpHost,
            port: settings.smtpPort,
            secure: settings.smtpPort === 465,
            user: settings.account,
            pass: secret,
            from: settings.account,
            to,
            cc,
            subject: draft.subject,
            text: draft.text,
            attachments,
            inReplyTo: draft.inReplyTo,
            references: draft.references,
        });
        let record = null;
        try {
            record = await this.saveSentCopy({ ...draft, to, cc }, result.messageId);
        } catch (error) {
            this.log(`保存已发送副本失败：${toErrorText(error)}`);
        }
        return { messageId: result.messageId, record };
    }

    async saveSentCopy(draft, messageId) {
        const settings = this.getSettings();
        if (!settings.notebookId) {
            return null;
        }
        const attachmentList = [];
        for (const attachment of draft.attachments || []) {
            try {
                const filename = sanitizeFilename(attachment.name, "attachment", 96);
                const assetPath = await uploadAsset(filename, attachment.bytes, attachment.type);
                attachmentList.push({
                    name: attachment.name || filename,
                    path: assetPath,
                    size: attachment.bytes ? attachment.bytes.byteLength : 0,
                    skipped: false,
                });
            } catch (error) {
                attachmentList.push({
                    name: attachment.name || "attachment",
                    path: "",
                    size: attachment.bytes ? attachment.bytes.byteLength : 0,
                    skipped: true,
                    reason: toErrorText(error),
                });
            }
        }
        let markdown = String(draft.text || "").trim() || "（无正文）";
        if (attachmentList.length) {
            const lines = ["", "---", "", "**附件**", ""];
            for (const attachment of attachmentList) {
                if (attachment.path) {
                    lines.push(`- [${String(attachment.name).replace(/[\[\]]/g, "")}](${attachment.path}) (${formatBytes(attachment.size)})`);
                } else {
                    lines.push(`- ${attachment.name}（${formatBytes(attachment.size)}，未保存）`);
                }
            }
            markdown += "\n" + lines.join("\n");
        }
        const date = new Date();
        const year = String(date.getFullYear());
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        const subjectText = String(draft.subject || "无主题");
        const toText = draft.to.join(", ");
        const title = `${sanitizeFilename(subjectText, "无主题", 64)} - 发件给 ${sanitizeFilename(draft.to[0] || "收件人", "收件人", 36)} (${shortHash(messageId)})`;
        const path = `/${year}/${month}/${day}/${title}`;
        const docId = await createMailDoc(settings.notebookId, path, markdown);
        const attrs = {
            "custom-mail-message-id": messageId,
            "custom-mail-account": settings.account,
            "custom-mail-folder": "Sent Messages",
            "custom-mail-folder-name": "已发送",
            "custom-mail-uid": "0",
            "custom-mail-uidvalidity": "0",
            "custom-mail-from": settings.account,
            "custom-mail-to": toText,
            "custom-mail-cc": (draft.cc || []).join(", "),
            "custom-mail-subject": subjectText,
            "custom-mail-date": date.toISOString(),
            "custom-mail-timestamp": String(date.getTime()),
            "custom-mail-size": String(Buffer.byteLength(markdown, "utf8")),
            "custom-mail-unread": "0",
            "custom-mail-starred": "0",
            "custom-mail-has-attachment": attachmentList.length ? "1" : "0",
            "custom-mail-attachments": JSON.stringify(attachmentList).slice(0, 60000),
            "custom-mail-auth": "{}",
        };
        await setBlockAttrs(docId, attrs);
        const record = recordFromDoc({ id: docId, content: subjectText }, attrs);
        if (!this.records.some((item) => item.id === docId)) {
            this.records.unshift(record);
            this.records.sort((left, right) => right.date - left.date);
            this.known.add(record.messageId);
            this.notify({ type: "index", records: this.records });
        }
        return record;
    }

    async testConnection(settings, secret) {        const client = new ImapClient({
            host: settings.host,
            port: settings.port,
            user: settings.account,
            pass: secret,
            timeout: 30000,
            logger: (message) => this.log(`[test] ${message}`),
        });
        try {
            await client.connect();
            const folders = await client.list();
            const inbox = folders.find((item) => item.rawName.toUpperCase() === "INBOX") || folders[0];
            let info = null;
            if (inbox) {
                info = await client.examine(inbox.rawName);
            }
            return { folders, inbox, info };
        } finally {
            await client.logout();
        }
    }

    async syncNow(reason = "manual") {
        if (this.running) {
            return;
        }
        if (this.aborted) {
            return;
        }
        if (!this.plugin.isLeader || !this.plugin.isLeader()) {
            this.log("非主窗口，跳过同步");
            return;
        }
        const settings = this.getSettings();
        const secret = this.getSecret();
        if (!settings.account || !secret) {
            this.setProgress({ phase: "idle", message: "未配置邮箱或授权码" });
            return;
        }

        this.running = true;
        this.aborted = false;
        this.lastError = "";
        this.setProgress({ phase: "connecting", folder: "", current: 0, total: 0, message: "连接邮箱" });

        try {
            const notebook = await ensureNotebook(settings.notebookName, settings.notebookId);
            if (notebook.id !== settings.notebookId) {
                settings.notebookId = notebook.id;
                await this.plugin.saveSettings();
            }
            if (!this.records.length) {
                await this.loadIndex(notebook.id);
            }

            const client = new ImapClient({
                host: settings.host,
                port: settings.port,
                user: settings.account,
                pass: secret,
                timeout: 60000,
                logger: (message) => this.log(message),
            });
            this.client = client;
            await client.connect();

            const folders = await client.list();
            this.folders = folders;
            this.plugin.saveFolderCache(folders);
            this.notify({ type: "folders", folders });

            const selected = settings.folders.filter((raw) => folders.some(
                (folder) => folder.rawName === raw && folder.selectable,
            ));
            if (!selected.length) {
                const inbox = folders.find((folder) => folder.rawName.toUpperCase() === "INBOX" && folder.selectable);
                if (inbox) {
                    selected.push(inbox.rawName);
                }
            }
            if (!selected.length) {
                throw new Error("没有可同步的文件夹");
            }

            for (const rawName of selected) {
                if (this.aborted) {
                    break;
                }
                const folder = folders.find((item) => item.rawName === rawName);
                if (!folder) {
                    continue;
                }
                await this.syncFolder(client, folder, settings, notebook.id);
            }

            this.state.lastSyncAt = Date.now();
            this.state.account = settings.account;
            this.syncedAt = this.state.lastSyncAt;
            await this.plugin.saveSyncState(this.state);
            await this.loadIndex(notebook.id, { merge: true });
            this.setProgress({ phase: "idle", message: "", current: 0, total: 0 });
            this.notify({ type: "synced", at: this.syncedAt });
            this.log(`同步完成，共 ${this.records.length} 封`);
        } catch (error) {
            this.lastError = toErrorText(error);
            this.setProgress({ phase: "error", message: this.lastError });
            this.notify({ type: "error", message: this.lastError });
            this.log(`同步失败：${this.lastError}`);
            throw error;
        } finally {
            if (this.client) {
                await this.client.logout();
                this.client = null;
            }
            this.running = false;
        }
    }

    async syncFolder(client, folder, settings, notebookId) {
        this.setProgress({
            phase: "folder",
            folder: folder.name,
            current: 0,
            total: 0,
            message: `打开 ${folder.name}`,
        });
        const info = await client.examine(folder.rawName);
        const previous = this.state.folders[folder.rawName];
        let uids = [];
        let truncated = false;

        if (!previous || Number(previous.uidValidity) !== info.uidValidity || !Number(previous.lastUid)) {
            const all = await client.searchUids("ALL");
            all.sort((left, right) => left - right);
            truncated = all.length > settings.initialLimit;
            uids = truncated ? all.slice(-settings.initialLimit) : all;
            this.state.folders[folder.rawName] = {
                uidValidity: info.uidValidity,
                lastUid: 0,
            };
            this.log(`${folder.name}：首次同步 ${uids.length} 封（共 ${all.length} 封）`);
        } else {
            const minUid = Number(previous.lastUid) + 1;
            uids = await client.searchUids(`UID ${minUid}:*`);
            uids = uids.filter((uid) => uid > Number(previous.lastUid)).sort((left, right) => left - right);
            this.log(`${folder.name}：增量 ${uids.length} 封`);
        }

        const folderState = this.state.folders[folder.rawName];
        this.setProgress({
            phase: "fetch",
            folder: folder.name,
            current: 0,
            total: uids.length,
            message: uids.length ? `准备收取 ${uids.length} 封` : "没有新邮件",
        });

        let processed = 0;
        for (const uid of uids) {
            if (this.aborted) {
                break;
            }
            processed += 1;
            this.setProgress({
                phase: "fetch",
                folder: folder.name,
                current: processed,
                total: uids.length,
                message: `收取第 ${processed}/${uids.length} 封`,
            });
            try {
                const fetched = await client.fetchMessage(uid);
                const email = await parseMessage(fetched.raw);
                const messageKey = email.messageId || `uid:${info.uidValidity}:${uid}`;
                if (!this.known.has(messageKey)) {
                    const record = await this.storeMessage(email, fetched, folder, settings, notebookId, info.uidValidity);
                    this.known.add(messageKey);
                    this.records.unshift(record);
                    this.records.sort((left, right) => right.date - left.date);
                    this.notify({ type: "added", record });
                }
                folderState.lastUid = uid;
                delete this.state.failed[`${folder.rawName}:${uid}`];
                if (processed % 5 === 0) {
                    await this.plugin.saveSyncState(this.state);
                }
                await sleep(120);
            } catch (error) {
                const key = `${folder.rawName}:${uid}`;
                const previousFailure = this.state.failed[key] || { count: 0 };
                this.state.failed[key] = {
                    count: previousFailure.count + 1,
                    reason: toErrorText(error),
                    at: Date.now(),
                };
                this.log(`邮件 ${uid} 处理失败：${toErrorText(error)}`);
                if (this.state.failed[key].count >= 3) {
                    folderState.lastUid = uid;
                } else {
                    throw error;
                }
            }
        }

        if (truncated) {
            this.log(`${folder.name}：只收取最近 ${uids.length} 封，较早邮件已跳过`);
        }
        await this.plugin.saveSyncState(this.state);
    }

    async storeMessage(email, fetched, folder, settings, notebookId, uidValidity) {
        const messageKey = email.messageId || `uid:${uidValidity}:${fetched.uid}`;
        const subject = email.subject || "（无主题）";
        const from = email.from || "（未知发件人）";
        const date = email.date || new Date();
        const maxBytes = settings.maxAttachmentMB * 1024 * 1024;

        const cidMap = new Map();
        const attachmentList = [];
        for (const attachment of email.attachments) {
            if (attachment.content.byteLength > maxBytes) {
                attachmentList.push({
                    name: attachment.filename || `附件-${attachment.index + 1}`,
                    path: "",
                    size: attachment.content.byteLength,
                    skipped: true,
                });
                continue;
            }
            const fallbackName = attachment.related ? `inline-${attachment.index + 1}` : `附件-${attachment.index + 1}`;
            const filename = sanitizeFilename(attachment.filename, fallbackName, 96);
            try {
                const assetPath = await uploadAsset(filename, attachment.content, attachment.mimeType);
                if (attachment.related && attachment.contentId) {
                    cidMap.set(attachment.contentId, assetPath);
                    cidMap.set(attachment.contentId.toLowerCase(), assetPath);
                } else {
                    attachmentList.push({
                        name: attachment.filename || filename,
                        path: assetPath,
                        size: attachment.content.byteLength,
                        skipped: false,
                    });
                }
            } catch (error) {
                attachmentList.push({
                    name: attachment.filename || filename,
                    path: "",
                    size: attachment.content.byteLength,
                    skipped: true,
                    reason: toErrorText(error),
                });
            }
        }

        let markdown = buildMarkdown(email, {
            cidMap,
            loadRemoteImages: settings.loadRemoteImages,
        });
        if (attachmentList.length) {
            const lines = ["", "---", "", "**附件**", ""];
            for (const attachment of attachmentList) {
                const sizeText = formatBytes(attachment.size);
                if (attachment.path) {
                    const label = String(attachment.name).replace(/[\[\]]/g, "");
                    lines.push(`- [${label}](${attachment.path}) (${sizeText})`);
                } else {
                    lines.push(`- ${attachment.name}（${sizeText}，未保存${attachment.reason ? `：${attachment.reason}` : ""}）`);
                }
            }
            markdown += "\n" + lines.join("\n");
        }

        const year = String(date.getFullYear());
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        const fromLabel = sanitizeFilename(email.fromAddress || from, "未知发件人", 36);
        const title = `${sanitizeFilename(subject, "无主题", 64)} - ${fromLabel} (${shortHash(messageKey)})`;
        const path = `/${year}/${month}/${day}/${title}`;

        const docId = await createMailDoc(notebookId, path, markdown);
        const attrs = {
            "custom-mail-message-id": messageKey,
            "custom-mail-account": settings.account,
            "custom-mail-folder": folder.rawName,
            "custom-mail-folder-name": folder.name,
            "custom-mail-uid": String(fetched.uid),
            "custom-mail-uidvalidity": String(uidValidity),
            "custom-mail-from": email.from,
            "custom-mail-to": email.to,
            "custom-mail-cc": email.cc,
            "custom-mail-subject": subject,
            "custom-mail-date": date.toISOString(),
            "custom-mail-timestamp": String(date.getTime()),
            "custom-mail-size": String(fetched.size || 0),
            "custom-mail-unread": String(fetched.flags || "").includes("\\Seen") ? "0" : "1",
            "custom-mail-starred": String(fetched.flags || "").includes("\\Flagged") ? "1" : "0",
            "custom-mail-has-attachment": attachmentList.length ? "1" : "0",
            "custom-mail-attachments": JSON.stringify(attachmentList).slice(0, 60000),
            "custom-mail-auth": JSON.stringify(email.auth || {}),
        };
        try {
            await setBlockAttrs(docId, attrs);
        } catch (error) {
            try {
                await removeDoc(docId);
            } catch (removeError) {
                this.log(`回滚邮件文档失败：${toErrorText(removeError)}`);
            }
            throw error;
        }

        return recordFromDoc(
            { id: docId, content: subject },
            attrs,
        );
    }

    // 重新从服务器拉取单封邮件，按最新转换逻辑重写文档正文（保留标题与已有附件资源）。
    async refetchMessage(record) {
        const settings = this.plugin.settings;
        const secret = this.plugin.getAuthSecret();
        if (!settings.account || !secret) {
            throw new Error("请先在设置中配置邮箱和授权码");
        }
        if (!record || !record.id || !record.uid) {
            throw new Error("这封邮件没有 UID 记录，无法重新解析");
        }
        const client = new ImapClient({
            host: settings.host,
            port: settings.port,
            user: settings.account,
            pass: secret,
            timeout: 60000,
            logger: (message) => this.log(message),
        });
        try {
            await client.connect();
            const info = await client.examine(record.folder || "INBOX");
            if (record.uidValidity && Number(info.uidValidity) !== Number(record.uidValidity)) {
                throw new Error("邮箱的 UIDVALIDITY 已变化，无法定位原邮件，请重新同步");
            }
            const fetched = await client.fetchMessage(record.uid);
            const email = await parseMessage(fetched.raw);
            if (record.messageId && email.messageId && email.messageId !== record.messageId) {
                throw new Error("服务器上的邮件与本地记录不一致（Message-ID 不匹配），已取消");
            }
            const maxBytes = settings.maxAttachmentMB * 1024 * 1024;
            const cidMap = new Map();
            for (const attachment of email.attachments) {
                if (!attachment.related || !attachment.contentId || attachment.content.byteLength > maxBytes) {
                    continue;
                }
                try {
                    const filename = sanitizeFilename(attachment.filename, `inline-${attachment.index + 1}`, 96);
                    const assetPath = await uploadAsset(filename, attachment.content, attachment.mimeType);
                    cidMap.set(attachment.contentId, assetPath);
                    cidMap.set(attachment.contentId.toLowerCase(), assetPath);
                } catch (error) {
                    this.log(`重新解析时上传内嵌图片失败：${toErrorText(error)}`);
                }
            }
            let markdown = buildMarkdown(email, {
                cidMap,
                loadRemoteImages: settings.loadRemoteImages,
            });
            const attachments = Array.isArray(record.attachments) ? record.attachments : [];
            if (attachments.length) {
                const lines = ["", "---", "", "**附件**", ""];
                for (const attachment of attachments) {
                    const sizeText = formatBytes(attachment.size || 0);
                    if (attachment.path) {
                        const label = String(attachment.name).replace(/[\[\]]/g, "");
                        lines.push(`- [${label}](${attachment.path}) (${sizeText})`);
                    } else {
                        lines.push(`- ${attachment.name}（${sizeText}，未保存）`);
                    }
                }
                markdown += "\n" + lines.join("\n");
            }
            await updateBlockMarkdown(record.id, markdown);
            return markdown;
        } finally {
            try {
                await client.logout();
            } catch (error) {
                // 连接可能未建立，忽略。
            }
        }
    }

    // 删除服务器上的邮件：默认移到「已删除」，permanent=true 时彻底删除。
    async deleteMessage(record, { permanent = false } = {}) {
        const settings = this.plugin.settings;
        const secret = this.plugin.getAuthSecret();
        if (!settings.account || !secret) {
            throw new Error("请先在设置中配置邮箱和授权码");
        }
        if (!record || !record.uid) {
            throw new Error("这封邮件没有 UID 记录，无法删除");
        }
        const folder = record.folder || "INBOX";
        const client = new ImapClient({
            host: settings.host,
            port: settings.port,
            user: settings.account,
            pass: secret,
            timeout: 60000,
            logger: (message) => this.log(message),
        });
        try {
            await client.connect();
            const info = await client.select(folder);
            if (record.uidValidity && Number(info.uidValidity) !== Number(record.uidValidity)) {
                throw new Error("邮箱的 UIDVALIDITY 已变化，无法定位原邮件，请先重新同步");
            }
            if (permanent) {
                const mode = await client.deleteMessage(record.uid);
                return { mode: "permanent", expunge: mode };
            }
            const folders = await client.list();
            const trash = findTrashFolder(folders, folder);
            if (!trash) {
                throw new Error("没有找到「已删除」文件夹，无法移动；可以改用彻底删除");
            }
            const mode = await client.moveMessage(record.uid, trash.rawName);
            return { mode: "trash", trash: trash.name || trash.rawName, transport: mode };
        } finally {
            try {
                await client.logout();
            } catch (error) {
                // 连接可能未建立，忽略。
            }
        }
    }
}
