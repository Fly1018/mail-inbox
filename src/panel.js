import { openTab, showMessage } from "siyuan";
import DOMPurify from "dompurify";
import { getKramdown, removeDoc, setBlockAttrs, batchSetBlockAttrs } from "./api.js";
import { stripKramdownIal } from "./mime.js";
import { escapeHtml, formatBytes, formatDate, shortDate, stripEmptyTableBlocks, toErrorText } from "./util.js";

const PAGE_SIZE = 80;
const extractEmails = (value) => (String(value || "").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []);
const uniqueEmails = (list, exclude) => {
    const blocked = String(exclude || "").toLowerCase();
    const seen = new Set();
    const result = [];
    for (const email of list) {
        const key = String(email || "").toLowerCase();
        if (!key || key === blocked || seen.has(key)) {
            continue;
        }
        seen.add(key);
        result.push(email);
    }
    return result;
};
const replySubject = (subject) => {
    const text = String(subject || "").trim() || "（无主题）";
    return /^re:/i.test(text) ? text : `Re: ${text}`;
};
const DANGEROUS_ATTACHMENT = /\.(?:html?|xhtml|svg|xml|js|mjs|cjs|exe|msi|bat|cmd|ps1|psm1|vbs|vbe|scr|jar|lnk|reg|hta|apk|dmg|pkg|docm|xlsm|pptm|url|website)$/i;
const SAFE_DATA_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp|bmp);/i;

const isSafeLink = (value) => {
    const text = String(value || "").trim();
    if (!text) {
        return true;
    }
    if (text.startsWith("assets/")) {
        return isSafeAssetPath(text);
    }
    if (text.startsWith("#") || text.startsWith("/")) {
        return true;
    }
    return /^(?:https?:|mailto:|tel:)/i.test(text);
};

const isSafeAssetPath = (value) => {
    const text = String(value || "");
    return text.startsWith("assets/") && !text.includes("..") && !text.includes("\\");
};

const sanitizeRenderedBody = (root, allowRemoteImages) => {
    root.querySelectorAll("script,iframe,object,embed,form,base,link,meta").forEach((element) => element.remove());
    root.querySelectorAll("*").forEach((element) => {
        for (const attr of Array.from(element.attributes)) {
            const name = attr.name.toLowerCase();
            const value = String(attr.value || "").trim();
            if (name.startsWith("on") || name === "srcdoc") {
                element.removeAttribute(attr.name);
                continue;
            }
            if (name === "style" && /url\s*\(/i.test(value)) {
                element.removeAttribute(attr.name);
                continue;
            }
            if (name === "href" || name === "xlink:href") {
                if (value && !isSafeLink(value)) {
                    element.removeAttribute(attr.name);
                }
                continue;
            }
            if (name === "src" || name === "poster" || name === "background") {
                const allowed = value.startsWith("assets/") || SAFE_DATA_IMAGE.test(value)
                    || (allowRemoteImages && /^https?:/i.test(value));
                if (value && !allowed) {
                    element.removeAttribute(attr.name);
                }
                continue;
            }
            if (name === "srcset") {
                element.removeAttribute(attr.name);
            }
        }
        if (element.tagName === "A") {
            element.setAttribute("rel", "noopener noreferrer");
        }
        // 远程图片未开启时 src 会被移除，留一个破图占位不如直接去掉。
        if (element.tagName === "IMG" && !element.getAttribute("src")) {
            element.remove();
        }
    });
};

const buildFrameDocument = (bodyHtml, allowRemoteImages) => {
    const rootStyle = getComputedStyle(document.documentElement);
    const bodyStyle = getComputedStyle(document.body);
    const color = bodyStyle.color || "#1f2329";
    const background = bodyStyle.backgroundColor && bodyStyle.backgroundColor !== "rgba(0, 0, 0, 0)"
        ? bodyStyle.backgroundColor
        : "transparent";
    const linkColor = rootStyle.getPropertyValue("--b3-theme-primary").trim() || "#2563eb";
    const borderColor = rootStyle.getPropertyValue("--b3-border-color").trim() || "#e5e7eb";
    const imageSources = allowRemoteImages ? "'self' data: https: http:" : "'self' data:";
    const csp = `default-src 'none'; img-src ${imageSources}; media-src 'self'; style-src 'unsafe-inline'; font-src 'self' data:; form-action 'none'; base-uri 'none'; frame-src 'none'`;
    return `<!doctype html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<style>
html, body { margin: 0; padding: 0; }
body {
    padding: 14px 16px 24px;
    color: ${color};
    background: ${background};
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
    font-size: 14px;
    line-height: 1.7;
    word-break: break-word;
}
a { color: ${linkColor}; }
img { max-width: 100%; height: auto; }
table { border-collapse: collapse; max-width: 100%; }
th, td { border: 1px solid ${borderColor}; padding: 4px 8px; }
pre, code { font-family: Consolas, "Courier New", monospace; }
pre { overflow: auto; padding: 8px; border-radius: 4px; background: rgba(127, 127, 127, 0.08); }
blockquote { margin: 0 0 0 2px; padding-left: 12px; border-left: 3px solid ${borderColor}; opacity: 0.9; }
hr { border: 0; border-top: 1px solid ${borderColor}; }
h1, h2, h3, h4, h5, h6 { margin: 0.8em 0 0.4em; line-height: 1.35; }
ul, ol { padding-left: 1.6em; }
</style></head>
<body>${bodyHtml}</body></html>`;
};

const folderLabel = (folder) => {
    const value = String(folder || "").toUpperCase();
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
    return folder;
};

const senderName = (from) => {
    const text = String(from || "").trim();
    if (!text) {
        return "";
    }
    const match = text.match(/^"?([^"<]+?)"?\s*<[^>]+>$/);
    return (match ? match[1] : text).trim();
};

const senderChar = (from) => {
    const name = senderName(from) || String(from || "").trim();
    const chars = Array.from(name.replace(/^["']|["']$/g, "").trim());
    return (chars[0] || "?").toUpperCase();
};

export class InboxPanel {
    constructor(plugin, element) {
        this.plugin = plugin;
        this.el = element;
        this.engine = plugin.engine;
        this.query = "";
        this.folder = "INBOX";
        this.unreadOnly = false;
        this.selectedId = "";
        this.visible = PAGE_SIZE;
        this.records = [];
        this.folders = [];
        this.statusText = "";
        this.previewToken = 0;
        this.lastRenderedSelection = "";
    }

    mount() {
        this.el.classList.add("mail-inbox");
        this.el.replaceChildren();
        this.el.innerHTML = `
<div class="mi-sidebar">
  <div class="mi-sidebar-head">
    <div class="mi-brand">
      <span class="mi-brand-mark"><svg><use xlink:href="#iconMailInbox"></use></svg></span>
      <span>邮件</span>
    </div>
    <div class="mi-head-actions">
      <button class="mi-icon-btn mi-sync" title="立即同步"><svg><use xlink:href="#iconRefresh"></use></svg></button>
      <button class="mi-icon-btn mi-settings" title="插件设置"><svg><use xlink:href="#iconSettings"></use></svg></button>
    </div>
  </div>
  <div class="mi-folders"></div>
  <div class="mi-account"></div>
</div>
<div class="mi-main">
  <div class="mi-toolbar">
    <div class="mi-search-wrap">
      <svg class="mi-search-icon"><use xlink:href="#iconSearch"></use></svg>
      <input class="mi-search" type="text" placeholder="搜索发件人、主题…" />
    </div>
    <label class="mi-chip" title="只看未读"><input type="checkbox" class="mi-unread-only" /><span>未读</span></label>
    <div class="mi-toolbar-actions">
      <button class="b3-button b3-button--text mi-read-all" title="把当前列表中的未读邮件标记为已读">全部已读</button>
      <button class="mi-compose" title="写新邮件"><svg><use xlink:href="#iconSend"></use></svg><span>写信</span></button>
      <button class="mi-icon-btn mi-contacts" title="管理联系人和常用联系人"><svg><use xlink:href="#iconUsers"></use></svg></button>
    </div>
    <span class="mi-status"></span>
  </div>
  <div class="mi-list" tabindex="0"></div>
</div>
<div class="mi-preview">
  <div class="mi-preview-empty">
    <span class="mi-preview-empty-icon"><svg><use xlink:href="#iconMailInbox"></use></svg></span>
    <span>选择一封邮件查看内容</span>
  </div>
  <div class="mi-preview-content" hidden>
    <div class="mi-preview-head">
      <div class="mi-preview-title-row">
        <h2 class="mi-preview-subject"></h2>
        <button class="mi-star" title="星标">☆</button>
      </div>
      <div class="mi-preview-sender">
        <div class="mi-avatar mi-avatar--lg mi-preview-avatar"></div>
        <div class="mi-preview-sender-main">
          <div class="mi-preview-from"></div>
          <div class="mi-preview-to"></div>
        </div>
        <div class="mi-preview-date"></div>
      </div>
      <div class="mi-preview-auth"></div>
      <div class="mi-preview-actions">
        <button class="b3-button b3-button--outline mi-reply"><svg><use xlink:href="#iconSend"></use></svg><span>回复</span></button>
        <button class="b3-button b3-button--outline mi-reply-all"><svg><use xlink:href="#iconUsers"></use></svg><span>回复全部</span></button>
        <button class="b3-button b3-button--outline mi-open"><svg><use xlink:href="#iconOpen"></use></svg><span>在思源中打开</span></button>
        <button class="b3-button b3-button--outline mi-refetch" title="按最新规则重新解析这封邮件的正文"><svg><use xlink:href="#iconRefresh"></use></svg><span>重新解析</span></button>
        <button class="b3-button b3-button--outline mi-delete" title="删除这封邮件（同时删除 QQ 邮箱里的邮件）"><svg><use xlink:href="#iconTrashcan"></use></svg><span>删除</span></button>
      </div>
    </div>
    <div class="mi-preview-body b3-typography"></div>
    <div class="mi-preview-attachments"></div>
  </div>
</div>`;

        this.foldersEl = this.el.querySelector(".mi-folders");
        this.accountEl = this.el.querySelector(".mi-account");
        this.listEl = this.el.querySelector(".mi-list");
        this.searchEl = this.el.querySelector(".mi-search");
        this.unreadEl = this.el.querySelector(".mi-unread-only");
        this.readAllEl = this.el.querySelector(".mi-read-all");
        this.statusEl = this.el.querySelector(".mi-status");
        this.emptyEl = this.el.querySelector(".mi-preview-empty");
        this.contentEl = this.el.querySelector(".mi-preview-content");
        this.subjectEl = this.el.querySelector(".mi-preview-subject");
        this.previewFromEl = this.el.querySelector(".mi-preview-from");
        this.previewToEl = this.el.querySelector(".mi-preview-to");
        this.previewDateEl = this.el.querySelector(".mi-preview-date");
        this.previewAvatarEl = this.el.querySelector(".mi-preview-avatar");
        this.authEl = this.el.querySelector(".mi-preview-auth");
        this.bodyEl = this.el.querySelector(".mi-preview-body");
        this.attachEl = this.el.querySelector(".mi-preview-attachments");
        this.starEl = this.el.querySelector(".mi-star");
        this.openEl = this.el.querySelector(".mi-open");
        this.replyEl = this.el.querySelector(".mi-reply");
        this.replyAllEl = this.el.querySelector(".mi-reply-all");
        this.refetchEl = this.el.querySelector(".mi-refetch");
        this.deleteEl = this.el.querySelector(".mi-delete");
        this.composeEl = this.el.querySelector(".mi-compose");
        this.contactsEl = this.el.querySelector(".mi-contacts");

        this.el.querySelector(".mi-sync").addEventListener("click", () => this.syncNow());
        this.el.querySelector(".mi-settings").addEventListener("click", () => {
            try {
                const result = this.plugin.openSetting();
                if (result && typeof result.catch === "function") {
                    result.catch((error) => showMessage(`打开设置失败：${toErrorText(error)}`, 6000, "error"));
                }
            } catch (error) {
                showMessage(`打开设置失败：${toErrorText(error)}`, 6000, "error");
            }
        });
        this.accountEl.addEventListener("click", () => this.plugin.openSetting());
        this.searchEl.addEventListener("input", () => {
            this.query = this.searchEl.value.trim().toLowerCase();
            this.visible = PAGE_SIZE;
            this.renderList();
        });
        this.unreadEl.addEventListener("change", () => {
            this.unreadOnly = this.unreadEl.checked;
            this.visible = PAGE_SIZE;
            this.renderList();
        });
        this.readAllEl.addEventListener("click", () => this.markAllRead());
        this.composeEl.addEventListener("click", () => {
            try {
                this.openCompose("new");
            } catch (error) {
                showMessage(`打开写信窗口失败：${toErrorText(error)}`, 6000, "error");
            }
        });
        this.contactsEl.addEventListener("click", () => this.openContactsManager(null));
        this.keyHandler = (event) => {
            if (!this.el.isConnected) {
                return;
            }
            if (event.ctrlKey && event.altKey && event.key.toLowerCase() === "m") {
                event.preventDefault();
                try {
                    this.openCompose("new");
                } catch (error) {
                    showMessage(`打开写信窗口失败：${toErrorText(error)}`, 6000, "error");
                }
            } else if (event.ctrlKey && event.altKey && event.key.toLowerCase() === "r") {
                event.preventDefault();
                try {
                    this.openCompose("reply");
                } catch (error) {
                    showMessage(`打开回复窗口失败：${toErrorText(error)}`, 6000, "error");
                }
            } else if (event.ctrlKey && event.altKey && event.key.toLowerCase() === "c") {
                event.preventDefault();
                this.openContactsManager(null);
            }
        };
        document.addEventListener("keydown", this.keyHandler);
        this.listEl.addEventListener("scroll", () => {
            if (this.listEl.scrollTop + this.listEl.clientHeight >= this.listEl.scrollHeight - 120) {
                if (this.visible < this.filtered.length) {
                    this.visible += PAGE_SIZE;
                    this.renderList();
                }
            }
        });
        this.listEl.addEventListener("click", (event) => {
            const star = event.target.closest(".mi-star-row");
            const row = event.target.closest(".mi-item");
            if (!row) {
                return;
            }
            const record = this.records.find((item) => item.id === row.dataset.id);
            if (!record) {
                return;
            }
            if (star) {
                event.stopPropagation();
                void this.toggleStar(record);
                return;
            }
            this.select(record.id);
        });
        this.listEl.addEventListener("dblclick", (event) => {
            const row = event.target.closest(".mi-item");
            if (row) {
                this.openDocument(row.dataset.id);
            }
        });
        this.starEl.addEventListener("click", () => {
            const record = this.records.find((item) => item.id === this.selectedId);
            if (record) {
                void this.toggleStar(record);
            }
        });
        this.openEl.addEventListener("click", () => this.openDocument(this.selectedId));
        this.replyEl.addEventListener("click", () => {
            try {
                this.openCompose("reply");
            } catch (error) {
                showMessage(`打开回复窗口失败：${toErrorText(error)}`, 6000, "error");
            }
        });
        this.replyAllEl.addEventListener("click", () => {
            try {
                this.openCompose("replyAll");
            } catch (error) {
                showMessage(`打开回复全部失败：${toErrorText(error)}`, 6000, "error");
            }
        });
        this.refetchEl.addEventListener("click", () => {
            void this.refetchSelected();
        });
        this.deleteEl.addEventListener("click", () => {
            this.openDeleteDialog();
        });

        this.unsubscribe = this.engine.subscribe((event) => this.onEngineEvent(event));
        this.refresh();
    }

    destroy() {
        if (this.keyHandler) {
            document.removeEventListener("keydown", this.keyHandler);
            this.keyHandler = null;
        }
        this.closeContactsManager();
        this.closeCompose();
        this.closeDeleteDialog();
        if (this.unsubscribe) {
            this.unsubscribe();
            this.unsubscribe = null;
        }
    }

    onEngineEvent(event) {
        if (event.type === "progress") {
            this.renderStatus();
            return;
        }
        if (event.type === "error") {
            this.statusText = `同步失败：${event.message}`;
            this.renderStatus(true);
            return;
        }
        if (event.type === "synced") {
            this.statusText = "";
            this.renderStatus();
            this.refresh();
            return;
        }
        if (event.type === "folders") {
            this.folders = event.folders;
            this.renderFolders();
            return;
        }
        if (event.type === "index" || event.type === "added") {
            this.refresh();
        }
    }

    get filtered() {
        const query = this.query;
        return this.records.filter((record) => {
            if (this.folder !== "__all__" && record.folder !== this.folder) {
                return false;
            }
            if (this.unreadOnly && !record.unread) {
                return false;
            }
            if (!query) {
                return true;
            }
            const haystack = `${record.subject} ${record.from} ${record.to} ${record.folderName}`.toLowerCase();
            return haystack.includes(query);
        });
    }

    refresh() {
        this.records = this.engine.getRecords();
        this.folders = this.engine.folders.length ? this.engine.folders : this.folders;
        if (this.folder !== "__all__" && !this.folders.some((item) => item.rawName === this.folder)) {
            const hasMail = this.records.some((item) => item.folder === this.folder);
            if (!hasMail && this.folders.length) {
                const inbox = this.folders.find((item) => item.rawName.toUpperCase() === "INBOX");
                this.folder = inbox ? inbox.rawName : this.folders[0].rawName;
            }
        }
        this.renderFolders();
        this.renderList();
        this.renderStatus();
        this.renderAccount();
        if (this.selectedId && this.records.some((item) => item.id === this.selectedId)) {
            this.renderPreview();
        } else if (this.selectedId) {
            this.selectedId = "";
            this.showEmptyPreview();
        }
    }

    renderAccount() {
        const settings = this.plugin.settings;
        const configured = settings.account && this.plugin.getAuthSecret();
        this.accountEl.textContent = configured
            ? `${settings.account} · 每 ${settings.intervalMinutes} 分钟 · ${this.records.length} 封`
            : "未配置邮箱";
        this.accountEl.title = configured ? `同步文件夹：${settings.folders.join(", ")}` : "请在插件设置中配置";
    }

    renderStatus(isError = false) {
        const status = this.engine.getStatus();
        let text = "";
        if (status.running) {
            const progress = status.progress || {};
            const total = progress.total ? ` ${progress.current}/${progress.total}` : "";
            text = `${progress.folder || ""}${total} ${progress.message || "同步中"}`.trim();
        } else if (this.statusText) {
            text = this.statusText;
        } else if (status.syncedAt) {
            text = `上次同步 ${formatDate(new Date(status.syncedAt))}`;
        } else if (!status.configured) {
            text = "未配置";
        }
        this.statusEl.textContent = text;
        this.statusEl.classList.toggle("mi-status--error", Boolean(isError || status.lastError));
        if (status.lastError && !status.running) {
            this.statusEl.title = status.lastError;
        } else {
            this.statusEl.removeAttribute("title");
        }
    }

    renderFolders() {
        const folders = this.folders.length
            ? this.folders
            : this.plugin.settings.folders.map((raw) => ({ rawName: raw, name: folderLabel(raw) }));
        const counts = new Map();
        let totalUnread = 0;
        for (const record of this.records) {
            if (record.unread) {
                totalUnread += 1;
                counts.set(record.folder, (counts.get(record.folder) || 0) + 1);
            }
        }
        const items = [
            { rawName: "__all__", name: "全部邮件", count: totalUnread },
            ...folders
                .filter((item) => item.selectable !== false)
                .map((item) => ({
                    rawName: item.rawName,
                    name: item.rawName.toUpperCase() === "INBOX" ? "收件箱" : folderLabel(item.name),
                    count: counts.get(item.rawName) || 0,
                })),
        ];
        this.foldersEl.innerHTML = items.map((item) => `
<div class="mi-folder${this.folder === item.rawName ? " mi-folder--active" : ""}" data-folder="${escapeHtml(item.rawName)}">
  <span class="mi-folder-name">${escapeHtml(item.name)}</span>
  ${item.count ? `<span class="mi-badge">${item.count}</span>` : ""}
</div>`).join("");
        this.foldersEl.querySelectorAll(".mi-folder").forEach((element) => {
            element.addEventListener("click", () => {
                this.folder = element.dataset.folder;
                this.visible = PAGE_SIZE;
                this.renderFolders();
                this.renderList();
            });
        });
    }

    renderList() {
        const items = this.filtered;
        const unreadCount = items.filter((record) => record.unread).length;
        if (this.readAllEl) {
            this.readAllEl.disabled = unreadCount === 0;
            this.readAllEl.textContent = unreadCount ? `全部已读 (${unreadCount})` : "全部已读";
        }
        if (!items.length) {
            const configured = this.plugin.settings.account && this.plugin.getAuthSecret();
            if (configured && !this.records.length && this.engine.hasCursor && this.engine.hasCursor()) {
                this.listEl.innerHTML = `<div class="mi-empty">当前目标笔记本没有邮件，但同步游标仍指向旧进度。<br>可能更换或删除了原来的目标笔记本。<br><button class="b3-button b3-button--outline mi-reset-sync">重置游标并重新同步</button></div>`;
                const button = this.listEl.querySelector(".mi-reset-sync");
                if (button) {
                    button.addEventListener("click", async () => {
                        if (!window.confirm("将清空同步游标并重新拉取邮件到当前目标笔记本。\n\n已有文档不会删除，旧笔记本里的邮件也不会自动移动。继续？")) {
                            return;
                        }
                        await this.plugin.resetSyncState();
                        const result = await this.engine.requestSync("manual-reset");
                        if (!result.ok) {
                            showMessage(`同步失败：${result.message}`, 6000, "error");
                        }
                        this.refresh();
                    });
                }
                return;
            }
            this.listEl.innerHTML = `<div class="mi-empty">${
                configured ? "没有符合条件的邮件" : "请先在设置中配置 QQ 邮箱和授权码"
            }</div>`;
            return;
        }
        const visible = items.slice(0, this.visible);
        this.listEl.innerHTML = visible.map((record) => `
<div class="mi-item${record.unread ? " mi-item--unread" : ""}${record.id === this.selectedId ? " mi-item--active" : ""}" data-id="${record.id}">
  <div class="mi-avatar">${escapeHtml(senderChar(record.from))}</div>
  <div class="mi-item-main">
    <div class="mi-item-top">
      <span class="mi-from">${escapeHtml(senderName(record.from) || record.from || "（未知发件人）")}</span>
      <span class="mi-date">${escapeHtml(shortDate(record.date))}</span>
    </div>
    <div class="mi-item-bottom">
      <span class="mi-subject">${escapeHtml(record.subject || "（无主题）")}</span>
      ${record.hasAttachment ? "<span class=\"mi-clip\" title=\"含附件\">📎</span>" : ""}
    </div>
  </div>
  <button class="mi-star-row${record.starred ? " mi-star-row--on" : ""}" title="星标">${record.starred ? "★" : "☆"}</button>
</div>`).join("");
    }

    select(id) {
        this.selectedId = id;
        const record = this.records.find((item) => item.id === id);
        if (!record) {
            return;
        }
        this.renderList();
        this.renderPreview();
        if (record.unread) {
            void this.markRead(record);
        }
    }

    async markRead(record) {
        try {
            await setBlockAttrs(record.id, { "custom-mail-unread": "0" });
            this.engine.setRecordFlags(record.id, { unread: false });
        } catch (error) {
            this.plugin.log(`标记已读失败：${toErrorText(error)}`);
        }
    }

    async markAllRead() {
        const targets = this.filtered.filter((record) => record.unread);
        if (!targets.length) {
            showMessage("当前列表没有未读邮件", 4000, "info");
            return;
        }
        if (targets.length > 20 && !window.confirm(`确定把当前列表中的 ${targets.length} 封未读邮件标记为已读吗？`)) {
            return;
        }
        const chunkSize = 100;
        let done = 0;
        try {
            for (let index = 0; index < targets.length; index += chunkSize) {
                const chunk = targets.slice(index, index + chunkSize);
                await batchSetBlockAttrs(chunk.map((record) => ({
                    id: record.id,
                    attrs: { "custom-mail-unread": "0" },
                })));
                done += chunk.length;
            }
            this.engine.setRecordsRead(targets.slice(0, done).map((record) => record.id));
            showMessage(`已标记 ${done} 封为已读`, 4000, "info");
        } catch (error) {
            if (done) {
                this.engine.setRecordsRead(targets.slice(0, done).map((record) => record.id));
            }
            showMessage(`标记已读失败：${toErrorText(error)}${done ? `（已完成 ${done} 封）` : ""}`, 6000, "error");
        }
        this.refresh();
    }

    async toggleStar(record) {
        const next = !record.starred;
        try {
            await setBlockAttrs(record.id, { "custom-mail-starred": next ? "1" : "0" });
            this.engine.setRecordFlags(record.id, { starred: next });
            if (this.selectedId === record.id) {
                this.renderPreviewHeader(record);
            }
        } catch (error) {
            this.plugin.log(`星标失败：${toErrorText(error)}`);
        }
    }

    showEmptyPreview() {
        this.emptyEl.hidden = false;
        this.contentEl.hidden = true;
        this.bodyEl.innerHTML = "";
        this.attachEl.innerHTML = "";
    }

    renderPreviewHeader(record) {
        this.subjectEl.textContent = record.subject || "（无主题）";
        this.previewAvatarEl.textContent = senderChar(record.from);
        this.previewFromEl.textContent = record.from || "（未知发件人）";
        const extras = [
            record.to ? `收件人：${record.to}` : "",
            record.cc ? `抄送：${record.cc}` : "",
            `文件夹：${record.folderName || folderLabel(record.folder)}`,
        ].filter(Boolean);
        this.previewToEl.textContent = extras.join("  ·  ");
        this.previewDateEl.textContent = record.date ? formatDate(record.date) : "";
        this.renderAuth(record.auth);
        this.starEl.textContent = record.starred ? "★" : "☆";
        this.starEl.classList.toggle("mi-star--on", record.starred);
        this.openEl.disabled = !record.id;
        this.openEl.dataset.id = record.id;
        this.replyEl.disabled = !record.id;
        this.replyAllEl.disabled = !record.id;
        this.refetchEl.disabled = !record.id;
        this.deleteEl.disabled = !record.id;
    }

    async refetchSelected() {
        const record = this.records.find((item) => item.id === this.selectedId);
        if (!record) {
            return;
        }
        const confirmed = window.confirm(
            "将重新从邮箱拉取这封邮件，并按最新规则重写文档正文。\n\n"
            + "你在该文档里做的修改会被覆盖；内嵌图片可能重新上传一份。\n\n继续？",
        );
        if (!confirmed) {
            return;
        }
        const button = this.refetchEl;
        button.disabled = true;
        showMessage("正在重新解析…", 3000, "info");
        try {
            await this.engine.refetchMessage(record);
            showMessage("正文已重新解析", 4000, "info");
            await this.renderPreview();
        } catch (error) {
            showMessage(`重新解析失败：${toErrorText(error)}`, 6000, "error");
        } finally {
            button.disabled = !this.selectedId;
        }
    }

    openDeleteDialog() {
        const record = this.records.find((item) => item.id === this.selectedId);
        if (!record) {
            return;
        }
        this.closeDeleteDialog();
        const overlay = document.createElement("div");
        overlay.className = "mi-delete-overlay";
        overlay.innerHTML = `
<div class="mi-delete-dialog" role="dialog" aria-modal="true">
  <div class="mi-delete-head">删除邮件</div>
  <div class="mi-delete-body">
    <div class="mi-delete-subject">${escapeHtml(record.subject || "（无主题）")}</div>
    <label class="mi-delete-option">
      <input type="radio" name="mi-delete-mode" value="trash" checked />
      <span class="mi-delete-option-text"><b>移到「已删除」</b><small>可以在 QQ 邮箱里恢复</small></span>
    </label>
    <label class="mi-delete-option">
      <input type="radio" name="mi-delete-mode" value="permanent" />
      <span class="mi-delete-option-text"><b>彻底删除</b><small>直接从 QQ 服务器删除，不可恢复</small></span>
    </label>
    <label class="mi-delete-local">
      <input type="checkbox" class="mi-delete-local-check" checked />
      <span>同时删除思源里的这封邮件文档</span>
    </label>
    <div class="mi-delete-status"></div>
  </div>
  <div class="mi-delete-actions">
    <button class="b3-button b3-button--cancel mi-delete-cancel">取消</button>
    <button class="b3-button mi-delete-confirm">移到已删除</button>
  </div>
</div>`;
        document.body.append(overlay);
        this.deleteOverlay = overlay;

        const statusEl = overlay.querySelector(".mi-delete-status");
        const confirmButton = overlay.querySelector(".mi-delete-confirm");
        const cancelButton = overlay.querySelector(".mi-delete-cancel");
        const localCheck = overlay.querySelector(".mi-delete-local-check");
        const modeInputs = Array.from(overlay.querySelectorAll('input[name="mi-delete-mode"]'));
        const setStatus = (text, isError = false) => {
            statusEl.textContent = text;
            statusEl.classList.toggle("mi-delete-status--error", Boolean(isError));
        };
        const close = () => {
            document.removeEventListener("keydown", onKey);
            overlay.remove();
            if (this.deleteOverlay === overlay) {
                this.deleteOverlay = null;
            }
        };
        const onKey = (event) => {
            if (event.key === "Escape") {
                close();
            }
        };
        const isPermanent = () => modeInputs.some((input) => input.checked && input.value === "permanent");
        const syncMode = () => {
            const permanent = isPermanent();
            confirmButton.textContent = permanent ? "彻底删除" : "移到已删除";
            confirmButton.classList.toggle("mi-delete-confirm--danger", permanent);
            setStatus("");
        };

        document.addEventListener("keydown", onKey);
        cancelButton.addEventListener("click", close);
        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) {
                close();
            }
        });
        modeInputs.forEach((input) => input.addEventListener("change", syncMode));
        syncMode();

        confirmButton.addEventListener("click", async () => {
            const permanent = isPermanent();
            const deleteLocal = localCheck.checked;
            confirmButton.disabled = true;
            cancelButton.disabled = true;
            setStatus(permanent ? "正在彻底删除…" : "正在移到已删除…");
            let result = null;
            try {
                result = await this.engine.deleteMessage(record, { permanent });
            } catch (error) {
                setStatus(`删除失败：${toErrorText(error)}`, true);
                confirmButton.disabled = false;
                cancelButton.disabled = false;
                return;
            }
            if (deleteLocal) {
                try {
                    await removeDoc(record.id);
                    this.engine.removeRecord(record.id);
                    if (this.selectedId === record.id) {
                        this.selectedId = "";
                        this.showEmptyPreview();
                    }
                    this.refresh();
                } catch (error) {
                    close();
                    showMessage(`服务器邮件已删除，但本地文档删除失败：${toErrorText(error)}`, 6000, "error");
                    return;
                }
            }
            close();
            showMessage(
                result.mode === "permanent"
                    ? "邮件已彻底删除"
                    : `邮件已移到「${result.trash || "已删除"}」`,
                4000,
                "info",
            );
        });
    }

    closeDeleteDialog() {
        if (this.deleteOverlay) {
            this.deleteOverlay.remove();
            this.deleteOverlay = null;
        }
    }

    renderAuth(auth) {
        if (!this.authEl) {
            return;
        }
        const values = auth && typeof auth === "object" ? auth : {};
        const spf = String(values.spf || "");
        const dkim = String(values.dkim || "");
        const dmarc = String(values.dmarc || "");
        if (!spf && !dkim && !dmarc) {
            this.authEl.textContent = "邮件认证：未提供 SPF/DKIM/DMARC 结果";
            this.authEl.className = "mi-preview-auth mi-auth--unknown";
            return;
        }
        const label = (value) => {
            const text = String(value || "").toLowerCase();
            if (!text) {
                return "未提供";
            }
            if (text === "pass") {
                return "通过";
            }
            if (["fail", "softfail", "permerror"].includes(text)) {
                return "未通过";
            }
            return text;
        };
        const failed = [spf, dkim, dmarc].some((value) => ["fail", "softfail", "permerror"].includes(String(value).toLowerCase()));
        const passed = [spf, dkim, dmarc].filter((value) => String(value).toLowerCase() === "pass").length;
        this.authEl.textContent = `邮件认证：SPF ${label(spf)} · DKIM ${label(dkim)} · DMARC ${label(dmarc)}`;
        this.authEl.className = `mi-preview-auth ${failed ? "mi-auth--fail" : passed ? "mi-auth--pass" : "mi-auth--unknown"}`;
    }

    renderAttachments(record) {
        const attachments = Array.isArray(record.attachments) ? record.attachments : [];
        if (!attachments.length) {
            this.attachEl.innerHTML = "";
            return;
        }
        this.attachEl.innerHTML = `
<div class="mi-attach-title">附件（${attachments.length}）</div>
${attachments.map((item) => {
            const size = formatBytes(item.size || 0);
            if (!item.path) {
                return `<div class="mi-attach mi-attach--missing">${escapeHtml(item.name)} <span>${size}，未保存</span></div>`;
            }
            return `<a class="mi-attach" data-asset="${escapeHtml(item.path)}" data-name="${escapeHtml(item.name)}" href="javascript:void(0)">${escapeHtml(item.name)} <span>${size}</span></a>`;
        }).join("")}`;
        this.attachEl.querySelectorAll(".mi-attach[data-asset]").forEach((element) => {
            element.addEventListener("click", () => {
                this.openAttachment(element.dataset.asset || "", element.dataset.name || "");
            });
        });
    }

    openAttachment(path, name) {
        if (!isSafeAssetPath(path)) {
            showMessage("附件路径不合法，已阻止打开。", 6000, "error");
            return;
        }
        if (DANGEROUS_ATTACHMENT.test(path) || DANGEROUS_ATTACHMENT.test(name)) {
            showMessage("出于安全考虑，不在思源内直接打开该类型的附件。", 6000, "error");
            return;
        }
        openTab({ app: this.plugin.app, asset: { path } });
    }

    renderSafeHtml(bodyHtml) {
        const frame = document.createElement("iframe");
        frame.className = "mi-preview-frame";
        frame.setAttribute("sandbox", "allow-same-origin");
        frame.setAttribute("referrerpolicy", "no-referrer");
        frame.srcdoc = buildFrameDocument(bodyHtml, Boolean(this.plugin.settings.loadRemoteImages));
        frame.addEventListener("load", () => this.bindFrameLinks(frame));
        this.bodyEl.replaceChildren(frame);
        this.previewFrame = frame;
    }

    bindFrameLinks(frame) {
        let doc = null;
        try {
            doc = frame.contentDocument;
        } catch (error) {
            return;
        }
        if (!doc || frame.dataset.linksBound === "1") {
            return;
        }
        frame.dataset.linksBound = "1";
        doc.addEventListener("click", (event) => {
            const anchor = event.target.closest("a");
            if (!anchor) {
                return;
            }
            const href = String(anchor.getAttribute("href") || "").trim();
            if (!href) {
                event.preventDefault();
                return;
            }
            if (href.startsWith("#")) {
                return;
            }
            event.preventDefault();
            if (href.startsWith("assets/")) {
                this.openAttachment(href, anchor.textContent || href);
                return;
            }
            if (/^https?:/i.test(href)) {
                let host = href;
                try {
                    host = new URL(href).host || href;
                } catch (error) {
                    host = href;
                }
                if (!window.confirm(`即将打开外部链接：\n${host}\n\n${href}\n\n确定继续？`)) {
                    return;
                }
                window.open(href, "_blank", "noopener,noreferrer");
                return;
            }
            if (/^mailto:/i.test(href)) {
                if (!window.confirm(`即将打开邮件链接：\n${href}\n\n确定继续？`)) {
                    return;
                }
                window.open(href, "_blank", "noopener,noreferrer");
            }
        });
    }

    async renderPreview() {
        const record = this.records.find((item) => item.id === this.selectedId);
        if (!record) {
            this.showEmptyPreview();
            return;
        }
        this.emptyEl.hidden = true;
        this.contentEl.hidden = false;
        this.renderPreviewHeader(record);
        this.renderAttachments(record);
        const token = ++this.previewToken;
        this.bodyEl.innerHTML = "<div class=\"mi-loading\">加载正文…</div>";
        try {
            const kramdown = stripEmptyTableBlocks(stripKramdownIal(await getKramdown(record.id)));
            if (token !== this.previewToken) {
                return;
            }
            const lute = window.Lute && typeof window.Lute.New === "function" ? window.Lute.New() : null;
            let html = "";
            if (lute && typeof lute.Md2HTML === "function") {
                if (typeof lute.SetSanitize === "function") {
                    lute.SetSanitize(true);
                }
                html = lute.Md2HTML(kramdown || "（正文为空）");
            } else {
                html = `<pre>${escapeHtml(kramdown)}</pre>`;
            }
            try {
                const purifier = typeof DOMPurify === "function" ? DOMPurify(window) : DOMPurify;
                if (purifier && typeof purifier.sanitize === "function") {
                    html = purifier.sanitize(html, {
                        FORBID_TAGS: ["style", "form", "iframe", "object", "embed", "base", "link", "meta"],
                        FORBID_ATTR: ["srcdoc", "srcset"],
                        ALLOW_DATA_ATTR: false,
                    });
                }
            } catch (error) {
                this.plugin.log(`DOMPurify 清洗失败：${toErrorText(error)}`);
            }
            const parsed = new DOMParser().parseFromString(html, "text/html");
            sanitizeRenderedBody(parsed.body, Boolean(this.plugin.settings.loadRemoteImages));
            this.renderSafeHtml(parsed.body.innerHTML);
        } catch (error) {
            if (token === this.previewToken) {
                this.bodyEl.innerHTML = `<div class="mi-error">正文加载失败：${escapeHtml(toErrorText(error))}</div>`;
            }
        }
    }

    openContactsManager(targetInput) {
        this.plugin.compose.openContacts(targetInput);
    }

    closeContactsManager() {
        this.plugin.compose.closeContacts();
    }

    openComposeDraft(draft) {
        this.plugin.compose.openDraft(draft, { owner: this, onSent: () => this.refresh() });
    }

    openCompose(mode, sourceRecord, preset = null) {
        const record = preset ? null : (mode === "new" ? null : (sourceRecord || this.records.find((item) => item.id === this.selectedId)));
        if (!preset && mode !== "new" && !record) {
            showMessage("请先选择一封邮件", 4000, "info");
            return;
        }
        this.plugin.compose.open(mode, record, preset, { owner: this, onSent: () => this.refresh() });
    }

    closeCompose() {
        if (this.plugin.compose.owner === this) {
            this.plugin.compose.close();
        }
    }

    openDocument(id) {
        if (!id) {
            return;
        }
        try {
            openTab({ app: this.plugin.app, doc: { id } });
        } catch (error) {
            this.plugin.log(`打开文档失败：${toErrorText(error)}`);
        }
    }

    async syncNow() {
        if (this.engine.running) {
            return;
        }
        this.statusText = "";
        this.renderStatus();
        const result = await this.engine.requestSync("manual");
        if (!result.ok) {
            this.statusText = `同步失败：${result.message}`;
            this.renderStatus(true);
        }
        this.refresh();
    }
}
