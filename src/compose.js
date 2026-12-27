import { showMessage } from "siyuan";
import { getKramdown } from "./api.js";
import { normalizeRecipients, isValidEmail } from "./mailer.js";
import { stripKramdownIal } from "./mime.js";
import { escapeHtml, formatBytes, formatDate, shortDate, toErrorText } from "./util.js";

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

// 写信窗口与收件箱面板解耦：浮层直接挂在 document.body 上，
// 所以从任意文档「发送为邮件」都不需要先打开收件箱页签。
export class ComposeWindow {
    constructor(plugin) {
        this.plugin = plugin;
        this.overlay = null;
        this.closeFn = null;
        this.contactsOverlay = null;
        this.contactsClose = null;
        this.owner = null;
        this.onSent = null;
    }

    openDraft(draft, options = {}) {
        this.open(draft && draft.inReplyTo ? "reply" : "draft", null, draft || {}, options);
    }

    open(mode, record, preset = null, options = {}) {
        this.close();
        this.owner = options.owner || null;
        this.onSent = typeof options.onSent === "function" ? options.onSent : null;

        const self = String(this.plugin.settings.account || "");
        let to = [];
        let cc = [];
        let subject = "";
        let inReplyTo = "";
        let references = "";
        if (record) {
            const fromEmails = extractEmails(record.from);
            const toEmails = extractEmails(record.to);
            const ccEmails = extractEmails(record.cc);
            if (mode === "replyAll") {
                to = uniqueEmails([...fromEmails, ...toEmails], self);
                cc = uniqueEmails(ccEmails, self);
            } else {
                const target = fromEmails.find((email) => email.toLowerCase() !== self.toLowerCase())
                    || toEmails.find((email) => email.toLowerCase() !== self.toLowerCase())
                    || fromEmails[0]
                    || "";
                to = target ? [target] : [];
            }
            subject = replySubject(record.subject);
            inReplyTo = record.messageId && record.messageId.startsWith("<") ? record.messageId : "";
            references = inReplyTo;
        }
        if (preset) {
            to = Array.isArray(preset.to) ? preset.to : [];
            cc = Array.isArray(preset.cc) ? preset.cc : [];
            subject = String(preset.subject || "");
            inReplyTo = String(preset.inReplyTo || "");
            references = String(preset.references || inReplyTo);
        }
        const initialText = preset && typeof preset.text === "string" ? preset.text : "";
        const maxBytes = (Number(this.plugin.settings.maxAttachmentMB) || 20) * 1024 * 1024;
        const modeTitle = mode === "draft" ? "发送文档" : mode === "new" ? "写邮件" : mode === "replyAll" ? "回复全部" : "回复";

        const overlay = document.createElement("div");
        overlay.className = "mi-compose-overlay";
        overlay.innerHTML = `
<div class="mi-compose-dialog" role="dialog" aria-modal="true">
  <header class="mi-compose-head">
    <div class="mi-compose-heading">
      <span class="mi-compose-kicker">邮件</span>
      <h3 class="mi-compose-title">${modeTitle}</h3>
    </div>
    <button type="button" class="mi-icon-btn mi-c-close" title="关闭"><svg><use xlink:href="#iconClose"></use></svg></button>
  </header>
  <div class="mi-compose-body">
    <div class="mi-compose-field">
      <span class="mi-compose-label">收件人</span>
      <div class="mi-compose-input-wrap">
        <input class="mi-c-to" type="text" placeholder="a@example.com, b@example.com" />
        <div class="mi-c-suggest mi-c-suggest-to" hidden></div>
      </div>
    </div>
    <div class="mi-compose-field">
      <span class="mi-compose-label">抄送</span>
      <div class="mi-compose-input-wrap">
        <input class="mi-c-cc" type="text" placeholder="可选" />
        <div class="mi-c-suggest mi-c-suggest-cc" hidden></div>
      </div>
    </div>
    <div class="mi-compose-field">
      <span class="mi-compose-label">主题</span>
      <div class="mi-compose-input-wrap">
        <input class="mi-c-subject" type="text" placeholder="邮件主题" />
      </div>
    </div>
    <div class="mi-compose-field mi-compose-field--text">
      <span class="mi-compose-label">正文</span>
      <div class="mi-compose-input-wrap">
        <textarea class="mi-c-text" spellcheck="false" placeholder="写点什么…"></textarea>
      </div>
    </div>
    <div class="mi-compose-attach">
      <label class="mi-compose-attach-btn">
        <svg><use xlink:href="#iconPaperclip"></use></svg><span>添加附件</span>
        <input class="mi-c-file-input" type="file" multiple />
      </label>
      <button type="button" class="mi-compose-attach-btn mi-c-contacts">
        <svg><use xlink:href="#iconUsers"></use></svg><span>联系人</span>
      </button>
      <span class="mi-compose-attach-hint">最多 10 个，总大小 ${this.plugin.settings.maxAttachmentMB || 20} MB 以内</span>
    </div>
    <div class="mi-c-files"></div>
    <div class="mi-compose-status"></div>
  </div>
  <footer class="mi-compose-actions">
    <button type="button" class="b3-button b3-button--cancel mi-c-cancel">取消</button>
    <button type="button" class="mi-c-send">发送</button>
  </footer>
</div>`;
        document.body.append(overlay);
        this.overlay = overlay;

        const toInput = overlay.querySelector(".mi-c-to");
        const ccInput = overlay.querySelector(".mi-c-cc");
        const subjectInput = overlay.querySelector(".mi-c-subject");
        const textInput = overlay.querySelector(".mi-c-text");
        const fileInput = overlay.querySelector(".mi-c-file-input");
        const filesBox = overlay.querySelector(".mi-c-files");
        const statusEl = overlay.querySelector(".mi-compose-status");
        const sendButton = overlay.querySelector(".mi-c-send");
        const cancelButton = overlay.querySelector(".mi-c-cancel");
        const closeButton = overlay.querySelector(".mi-c-close");
        const toSuggest = overlay.querySelector(".mi-c-suggest-to");
        const ccSuggest = overlay.querySelector(".mi-c-suggest-cc");
        const contactsButton = overlay.querySelector(".mi-c-contacts");
        const files = [];

        toInput.value = to.join(", ");
        ccInput.value = cc.join(", ");
        subjectInput.value = subject;
        textInput.value = initialText;

        const setStatus = (text, isError = false) => {
            statusEl.textContent = text;
            statusEl.classList.toggle("mi-compose-status--error", Boolean(isError));
        };

        const renderFiles = () => {
            filesBox.innerHTML = files.map((file, index) => `
<span class="mi-file-chip">
  <span class="mi-file-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
  <span class="mi-file-size">${formatBytes(file.bytes.byteLength)}</span>
  <button type="button" class="mi-file-remove" data-index="${index}" title="移除">×</button>
</span>`).join("");
            filesBox.querySelectorAll("button[data-index]").forEach((button) => {
                button.addEventListener("click", () => {
                    files.splice(Number(button.dataset.index), 1);
                    renderFiles();
                });
            });
        };

        const close = () => {
            this.closeContacts();
            document.removeEventListener("keydown", onKey);
            overlay.remove();
            if (this.overlay === overlay) {
                this.overlay = null;
                this.owner = null;
                this.onSent = null;
            }
            this.closeFn = null;
        };
        const onKey = (event) => {
            if (event.key === "Escape") {
                close();
            }
        };
        this.closeFn = close;
        document.addEventListener("keydown", onKey);
        cancelButton.addEventListener("click", close);
        closeButton.addEventListener("click", close);
        contactsButton.addEventListener("click", () => this.openContacts(toInput));
        this.setupSuggestions(toInput, toSuggest);
        this.setupSuggestions(ccInput, ccSuggest);
        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) {
                close();
            }
        });

        fileInput.addEventListener("change", async () => {
            const selected = Array.from(fileInput.files || []);
            fileInput.value = "";
            for (const file of selected) {
                const currentTotal = files.reduce((sum, item) => sum + item.bytes.byteLength, 0);
                if (currentTotal + file.size > maxBytes) {
                    setStatus(`附件总大小超过 ${this.plugin.settings.maxAttachmentMB} MB 上限`, true);
                    continue;
                }
                if (files.length >= 10) {
                    setStatus("最多添加 10 个附件", true);
                    break;
                }
                try {
                    files.push({
                        name: file.name,
                        type: file.type || "application/octet-stream",
                        bytes: new Uint8Array(await file.arrayBuffer()),
                    });
                } catch (error) {
                    setStatus(`读取附件失败：${toErrorText(error)}`, true);
                }
            }
            renderFiles();
        });

        if (record) {
            setStatus("加载原文…");
            void (async () => {
                try {
                    const kramdown = stripKramdownIal(await getKramdown(record.id));
                    if (!overlay.isConnected) {
                        return;
                    }
                    const quoted = await this.quoteKramdown(kramdown);
                    const header = `-------- 原始邮件 --------\n发件人：${record.from}\n时间：${formatDate(record.date)}\n`;
                    textInput.value = `\n\n\n${header}${quoted}`;
                    textInput.selectionStart = textInput.selectionEnd = 0;
                } catch (error) {
                    if (overlay.isConnected) {
                        setStatus("");
                    }
                }
            })();
        }

        sendButton.addEventListener("click", async () => {
            const toAddresses = normalizeRecipients(extractEmails(toInput.value));
            const ccAddresses = normalizeRecipients(extractEmails(ccInput.value));
            if (!toAddresses.length) {
                setStatus("请填写至少一个有效收件人", true);
                toInput.focus();
                return;
            }
            if (ccInput.value.trim() && !ccAddresses.length) {
                setStatus("抄送地址格式不正确", true);
                ccInput.focus();
                return;
            }
            const totalBytes = files.reduce((sum, item) => sum + item.bytes.byteLength, 0);
            if (totalBytes > maxBytes) {
                setStatus(`附件总大小超过 ${this.plugin.settings.maxAttachmentMB} MB 上限`, true);
                return;
            }
            sendButton.disabled = true;
            setStatus("发送中…");
            const onSent = this.onSent;
            try {
                await this.plugin.engine.sendMail({
                    to: toAddresses,
                    cc: ccAddresses,
                    subject: subjectInput.value.trim(),
                    text: textInput.value,
                    attachments: files.slice(),
                    inReplyTo,
                    references,
                });
                await this.plugin.rememberContacts([...toAddresses, ...ccAddresses]);
                setStatus("已发送");
                showMessage("邮件已发送", 4000, "info");
                close();
                if (typeof onSent === "function") {
                    onSent();
                }
            } catch (error) {
                setStatus(`发送失败：${toErrorText(error)}`, true);
                sendButton.disabled = false;
            }
        });

        subjectInput.focus();
    }

    close() {
        if (this.closeFn) {
            this.closeFn();
            return;
        }
        this.closeContacts();
        if (this.overlay) {
            this.overlay.remove();
            this.overlay = null;
        }
        this.owner = null;
        this.onSent = null;
    }

    setupSuggestions(input, dropdown) {
        if (!input || !dropdown) {
            return;
        }
        const show = () => {
            const token = input.value.split(/[,;]/).pop().trim();
            const list = this.plugin.getContactSuggestions(token, 8);
            if (!list.length) {
                dropdown.hidden = true;
                dropdown.innerHTML = "";
                return;
            }
            dropdown.innerHTML = list.map((contact) => `
<button type="button" class="mi-c-suggest-item" data-email="${escapeHtml(contact.email)}">
  <span class="mi-c-suggest-star">${contact.favorite ? "★" : ""}</span>
  <span class="mi-c-suggest-name">${escapeHtml(contact.name || contact.email)}</span>
  ${contact.name ? `<span class="mi-c-suggest-mail">${escapeHtml(contact.email)}</span>` : ""}
  <span class="mi-c-suggest-meta">${contact.count ? `${contact.count} 次` : ""}</span>
</button>`).join("");
            dropdown.hidden = false;
        };
        input.addEventListener("focus", show);
        input.addEventListener("input", show);
        input.addEventListener("blur", () => {
            setTimeout(() => {
                dropdown.hidden = true;
            }, 150);
        });
        dropdown.addEventListener("mousedown", (event) => event.preventDefault());
        dropdown.addEventListener("click", (event) => {
            const item = event.target.closest("[data-email]");
            if (!item) {
                return;
            }
            this.appendRecipientsToInput(input, item.dataset.email);
            dropdown.hidden = true;
            input.focus();
        });
    }

    appendRecipientsToInput(input, email) {
        if (!input) {
            return;
        }
        const existing = extractEmails(input.value);
        const next = uniqueEmails([...existing, email], "");
        input.value = next.join(", ");
        input.dispatchEvent(new Event("input"));
    }

    openContacts(targetInput) {
        this.closeContacts();
        const overlay = document.createElement("div");
        overlay.className = "mi-contacts-overlay";
        overlay.innerHTML = `
<div class="mi-contacts-dialog">
  <div class="mi-contacts-title">联系人<button class="b3-button b3-button--text mi-contacts-close" title="关闭">×</button></div>
  <div class="mi-contacts-body">
    <input class="b3-text-field mi-contacts-search" type="text" placeholder="搜索姓名或邮箱…" />
    <div class="mi-contacts-list"></div>
    <div class="mi-contacts-add">
      <input class="b3-text-field mi-contact-email" type="text" placeholder="邮箱地址" />
      <input class="b3-text-field mi-contact-name" type="text" placeholder="名称（可选）" />
      <label class="mi-check"><input type="checkbox" class="mi-contact-fav" /> 常用</label>
      <button class="b3-button b3-button--outline mi-contact-create">添加联系人</button>
    </div>
    <div class="mi-contacts-status"></div>
  </div>
</div>`;
        document.body.append(overlay);
        this.contactsOverlay = overlay;

        const searchInput = overlay.querySelector(".mi-contacts-search");
        const listEl = overlay.querySelector(".mi-contacts-list");
        const emailInput = overlay.querySelector(".mi-contact-email");
        const nameInput = overlay.querySelector(".mi-contact-name");
        const favInput = overlay.querySelector(".mi-contact-fav");
        const statusEl = overlay.querySelector(".mi-contacts-status");
        const setStatus = (text, isError = false) => {
            statusEl.textContent = text;
            statusEl.classList.toggle("mi-contacts-status--error", Boolean(isError));
        };

        const render = () => {
            const query = searchInput.value.trim();
            const contacts = this.plugin.getContactSuggestions(query, 500);
            if (!contacts.length) {
                listEl.innerHTML = `<div class="mi-contacts-empty">${query ? "没有匹配的联系人" : "还没有联系人。发送邮件后会自动记住收件人，也可以手动添加。"}</div>`;
                return;
            }
            listEl.innerHTML = contacts.map((contact) => `
<div class="mi-contact-row">
  <button class="mi-contact-star${contact.favorite ? " mi-contact-star--on" : ""}" data-email="${escapeHtml(contact.email)}" title="${contact.favorite ? "取消常用" : "设为常用"}">${contact.favorite ? "★" : "☆"}</button>
  <div class="mi-contact-main">
    <div class="mi-contact-name">${escapeHtml(contact.name || contact.email)}</div>
    ${contact.name ? `<div class="mi-contact-mail">${escapeHtml(contact.email)}</div>` : ""}
    <div class="mi-contact-meta">使用 ${contact.count} 次${contact.lastUsed ? ` · 最近 ${shortDate(contact.lastUsed)}` : ""}</div>
  </div>
  ${targetInput ? `<button class="b3-button b3-button--text mi-contact-add" data-email="${escapeHtml(contact.email)}">添加到收件人</button>` : ""}
  <button class="b3-button b3-button--text mi-contact-delete" data-email="${escapeHtml(contact.email)}">删除</button>
</div>`).join("");
            listEl.querySelectorAll(".mi-contact-star").forEach((button) => {
                button.addEventListener("click", async () => {
                    await this.plugin.toggleContactFavorite(button.dataset.email);
                    render();
                });
            });
            listEl.querySelectorAll(".mi-contact-delete").forEach((button) => {
                button.addEventListener("click", async () => {
                    if (!window.confirm(`确定删除联系人 ${button.dataset.email} 吗？`)) {
                        return;
                    }
                    await this.plugin.removeContact(button.dataset.email);
                    render();
                });
            });
            listEl.querySelectorAll(".mi-contact-add").forEach((button) => {
                button.addEventListener("click", () => {
                    this.appendRecipientsToInput(targetInput, button.dataset.email);
                    this.closeContacts();
                });
            });
        };

        const close = () => {
            document.removeEventListener("keydown", onKey);
            overlay.remove();
            if (this.contactsOverlay === overlay) {
                this.contactsOverlay = null;
            }
            this.contactsClose = null;
        };
        const onKey = (event) => {
            if (event.key === "Escape") {
                close();
            }
        };
        this.contactsClose = close;
        document.addEventListener("keydown", onKey);
        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) {
                close();
            }
        });
        overlay.querySelector(".mi-contacts-close").addEventListener("click", close);
        searchInput.addEventListener("input", render);
        overlay.querySelector(".mi-contact-create").addEventListener("click", async () => {
            const email = emailInput.value.trim();
            if (!isValidEmail(email)) {
                setStatus("邮箱地址格式不正确", true);
                emailInput.focus();
                return;
            }
            await this.plugin.addContact({
                email,
                name: nameInput.value.trim(),
                favorite: favInput.checked,
            });
            setStatus(`已添加 ${email}`);
            emailInput.value = "";
            nameInput.value = "";
            favInput.checked = false;
            render();
        });
        render();
        searchInput.focus();
    }

    closeContacts() {
        if (this.contactsClose) {
            const close = this.contactsClose;
            this.contactsClose = null;
            close();
            return;
        }
        if (this.contactsOverlay) {
            this.contactsOverlay.remove();
            this.contactsOverlay = null;
        }
    }

    async quoteKramdown(kramdown) {
        const source = String(kramdown || "").trim();
        if (!source) {
            return "";
        }
        let plain = source;
        try {
            const lute = window.Lute && typeof window.Lute.New === "function" ? window.Lute.New() : null;
            if (lute && typeof lute.Md2HTML === "function") {
                if (typeof lute.SetSanitize === "function") {
                    lute.SetSanitize(true);
                }
                const doc = new DOMParser().parseFromString(lute.Md2HTML(source), "text/html");
                plain = doc.body.textContent || source;
            }
        } catch (error) {
            plain = source;
        }
        plain = plain.replace(/\n{3,}/g, "\n\n").trim().slice(0, 20000);
        return plain.split(/\r?\n/).map((line) => `> ${line}`).join("\n");
    }
}
