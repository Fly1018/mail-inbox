import PostalMime from "postal-mime";

export const normalizeContentId = (value) => String(value || "")
    .trim()
    .replace(/^<+/, "")
    .replace(/>+$/, "")
    .trim();

const toBytes = (content) => {
    if (content instanceof Uint8Array) {
        return content;
    }
    if (content instanceof ArrayBuffer) {
        return new Uint8Array(content);
    }
    if (ArrayBuffer.isView(content)) {
        return new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
    }
    if (typeof content === "string") {
        return new TextEncoder().encode(content);
    }
    return new Uint8Array(0);
};

export const formatAddress = (address) => {
    if (!address) {
        return "";
    }
    const name = String(address.name || "").trim();
    const mail = String(address.address || "").trim();
    if (name && mail) {
        return `${name} <${mail}>`;
    }
    return mail || name;
};

export const formatAddressList = (list) => (Array.isArray(list) ? list : [])
    .map((item) => formatAddress(item))
    .filter(Boolean)
    .join(", ");

export const summarizeAuth = (headers) => {
    const list = Array.isArray(headers) ? headers : [];
    const results = list
        .filter((header) => header && header.key === "authentication-results")
        .map((header) => String(header.value || ""))
        .join(" ");
    const receivedSpf = list.find((header) => header && header.key === "received-spf");
    const pickResult = (name, source) => {
        if (!source) {
            return "";
        }
        const match = source.match(new RegExp(`(?:^|[;\\s])${name}=([a-z]+)`, "i"));
        return match ? match[1].toLowerCase() : "";
    };
    let spf = pickResult("spf", results);
    if (!spf && receivedSpf) {
        const match = String(receivedSpf.value || "").match(/^\s*(pass|fail|softfail|neutral|none|temperror|permerror)\b/i);
        spf = match ? match[1].toLowerCase() : "";
    }
    return {
        spf,
        dkim: pickResult("dkim", results),
        dmarc: pickResult("dmarc", results),
    };
};

export const parseMessage = async (raw) => {
    const email = await PostalMime.parse(raw);
    const attachments = (email.attachments || []).map((item, index) => ({
        index,
        filename: String(item.filename || "").trim(),
        mimeType: String(item.mimeType || "application/octet-stream").toLowerCase(),
        disposition: String(item.disposition || ""),
        related: Boolean(item.related),
        contentId: normalizeContentId(item.contentId),
        content: toBytes(item.content),
    }));

    let date = null;
    if (email.date) {
        const parsed = new Date(email.date);
        if (!Number.isNaN(parsed.getTime())) {
            date = parsed;
        }
    }

    return {
        messageId: String(email.messageId || "").trim(),
        subject: String(email.subject || "").trim(),
        from: formatAddress(email.from),
        fromAddress: email.from ? String(email.from.address || "") : "",
        to: formatAddressList(email.to),
        cc: formatAddressList(email.cc),
        bcc: formatAddressList(email.bcc),
        replyTo: formatAddressList(email.replyTo),
        date,
        text: String(email.text || ""),
        html: String(email.html || ""),
        attachments,
        headers: email.headers || [],
        auth: summarizeAuth(email.headers),
    };
};

export const stripDangerousHtml = (html) => {
    let result = String(html || "");
    result = result.replace(/<script\b[\s\S]*?<\/script>/gi, "");
    result = result.replace(/<style\b[\s\S]*?<\/style>/gi, "");
    result = result.replace(/<(iframe|object|embed|form|base)\b[\s\S]*?<\/\1>/gi, "");
    result = result.replace(/<(iframe|object|embed|form|base)\b[^>]*\/?>/gi, "");
    result = result.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    result = result.replace(/href\s*=\s*("|')\s*(javascript|vbscript|data):[^"']*\1/gi, "href=\"#\"");
    result = result.replace(/src\s*=\s*("|')\s*(javascript|vbscript):[^"']*\1/gi, "src=\"\"");
    return result;
};

export const blockRemoteImages = (html) => String(html || "").replace(/<img\b[^>]*>/gi, (tag) => {
    if (!/\bsrc\s*=\s*("|')\s*https?:/i.test(tag)) {
        return tag;
    }
    // 直接去掉远程图片，避免转成 Markdown 后留下 ![]() 破图。
    return "";
});

export const rewriteCidImages = (html, cidMap) => String(html || "").replace(
    /\bsrc\s*=\s*("|')\s*cid:([^"']+)\1/gi,
    (match, quote, cid) => {
        let decoded = cid;
        try {
            decoded = decodeURIComponent(cid);
        } catch (error) {
            decoded = cid;
        }
        const key = normalizeContentId(decoded);
        const asset = cidMap.get(key) || cidMap.get(key.toLowerCase());
        return asset ? `src="${asset}"` : match;
    },
);

const htmlToText = (html) => String(html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const TABLE_BLOCK_RE = /<table\b([^>]*)>((?:(?!<table\b)[\s\S])*?)<\/table>/gi;

const stripTableMarkup = (inner) => inner
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<\/tr>/gi, "<br>")
    .replace(/<\/?(?:tbody|thead|tfoot|colgroup|col)\b[^>]*>/gi, "")
    .replace(/<\/?t[dh]\b[^>]*>/gi, "")
    .replace(/<\/?tr\b[^>]*>/gi, "")
    .replace(/(?:<br\s*\/?>\s*){3,}/gi, "<br><br>");

// 邮件大量使用 <table> 做排版（GitHub 通知、营销邮件等）。
// 没有表头、单行/单列的表格基本是布局表格，转成 Markdown 只会得到一堆空表格，
// 这里先拍平成普通内容，只保留有 <th> 的数据表格。
export const flattenLayoutTables = (html) => {
    let output = String(html || "");
    for (let round = 0; round < 8; round += 1) {
        let changed = false;
        output = output.replace(TABLE_BLOCK_RE, (match, attrs, inner) => {
            const presentation = /role\s*=\s*["']?presentation/i.test(attrs);
            const hasHeader = /<th\b/i.test(inner);
            const rows = (inner.match(/<tr\b/gi) || []).length;
            const cells = (inner.match(/<t[dh]\b/gi) || []).length;
            if (presentation || !hasHeader || rows <= 1 || cells <= 1) {
                changed = true;
                return stripTableMarkup(inner);
            }
            return match;
        });
        if (!changed) {
            break;
        }
    }
    return output;
};

export const htmlToMarkdown = (html) => {    const source = String(html || "");
    if (!source.trim()) {
        return "";
    }
    try {
        const lute = globalThis.Lute && typeof globalThis.Lute.New === "function"
            ? globalThis.Lute.New()
            : null;
        if (lute && typeof lute.HTML2Md === "function") {
            if (typeof lute.SetSanitize === "function") {
                lute.SetSanitize(true);
            }
            const markdown = lute.HTML2Md(source);
            if (markdown && markdown.trim()) {
                return markdown;
            }
        }
    } catch (error) {
        // 转换失败时退回纯文本。
    }
    return htmlToText(source);
};

export const buildMarkdown = (email, options = {}) => {
    const cidMap = options.cidMap || new Map();
    const maxChars = 6 * 1024 * 1024;
    let html = stripDangerousHtml(email.html);
    let truncated = false;
    if (html.length > maxChars) {
        html = html.slice(0, maxChars);
        truncated = true;
    }
    html = flattenLayoutTables(html);
    if (!options.loadRemoteImages) {
        html = blockRemoteImages(html);
    }
    html = rewriteCidImages(html, cidMap);
    let markdown = html ? htmlToMarkdown(html) : "";
    if (!markdown.trim() && email.text) {
        markdown = email.text.slice(0, maxChars).trim();
    }
    if (!markdown.trim()) {
        markdown = "（邮件正文为空）";
    }
    if (truncated) {
        markdown += "\n\n> 邮件正文过大，已截断显示。";
    }
    return markdown.replace(/\n{4,}/g, "\n\n\n").trim();
};

export const stripKramdownIal = (kramdown) => String(kramdown || "")
    .replace(/\{: [^}]*\}/g, "")
    .replace(/^\s*\{:[^}]*\}\s*$/gm, "")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
