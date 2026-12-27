const CRLF = "\r\n";
const encoder = new TextEncoder();

const headerSafe = (value) => String(value || "").replace(/[\r\n]+/g, " ").trim();

const bytesOf = (value) => {
    if (value instanceof Uint8Array) {
        return value;
    }
    if (value instanceof ArrayBuffer) {
        return new Uint8Array(value);
    }
    if (ArrayBuffer.isView(value)) {
        return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    }
    return new TextEncoder().encode(String(value || ""));
};

const base64Lines = (bytes, width = 76) => {
    const encoded = Buffer.from(bytesOf(bytes)).toString("base64");
    const lines = [];
    for (let index = 0; index < encoded.length; index += width) {
        lines.push(encoded.slice(index, index + width));
    }
    return lines.length ? lines : [""];
};

export const encodeHeaderWord = (value) => {
    const text = String(value || "");
    if (!text) {
        return "";
    }
    if (/^[\x20-\x7e]*$/.test(text)) {
        return text;
    }
    const chunks = [];
    let chunk = "";
    for (const char of Array.from(text)) {
        if (chunk && encoder.encode(chunk + char).length > 45) {
            chunks.push(chunk);
            chunk = char;
        } else {
            chunk += char;
        }
    }
    if (chunk) {
        chunks.push(chunk);
    }
    return chunks
        .map((item) => `=?UTF-8?B?${Buffer.from(item, "utf8").toString("base64")}?=`)
        .join(" ");
};

export const isValidEmail = (value) => {
    const text = String(value || "").trim();
    if (!text || /[\r\n<>(),;:"]/.test(text)) {
        return false;
    }
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
};

export const normalizeRecipients = (value) => {
    const list = Array.isArray(value) ? value : String(value || "").split(/[,;]/);
    const seen = new Set();
    const result = [];
    for (const item of list) {
        const email = String(item || "").trim().replace(/^<|>$/g, "");
        if (!isValidEmail(email)) {
            continue;
        }
        const key = email.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            result.push(email);
        }
    }
    return result;
};

const sanitizeMessageId = (value) => {
    const text = String(value || "").replace(/[\r\n<>]/g, "").trim();
    return text ? `<${text}>` : "";
};

const encodeFilename = (name) => encodeURIComponent(String(name || "attachment").replace(/[\r\n"]/g, "_")).replace(/'/g, "%27");

export const buildMessage = (draft) => {
    const from = String(draft.from || "").trim();
    const to = normalizeRecipients(draft.to);
    const cc = normalizeRecipients(draft.cc);
    const subject = headerSafe(draft.subject || "(无主题)");
    const text = String(draft.text || "").replace(/\r?\n/g, CRLF);
    const attachments = Array.isArray(draft.attachments) ? draft.attachments : [];
    const domain = (from.split("@")[1] || "localhost").trim() || "localhost";
    const messageId = String(draft.messageId || "").startsWith("<")
        ? sanitizeMessageId(draft.messageId)
        : `<${globalThis.crypto.randomUUID()}@${domain}>`;

    const headers = [
        `From: <${from}>`,
        `To: ${to.map((item) => `<${item}>`).join(", ")}`,
        cc.length ? `Cc: ${cc.map((item) => `<${item}>`).join(", ")}` : "",
        `Subject: ${encodeHeaderWord(subject)}`,
        `Date: ${new Date().toUTCString()}`,
        `Message-ID: ${messageId}`,
        draft.inReplyTo ? `In-Reply-To: ${sanitizeMessageId(draft.inReplyTo)}` : "",
        draft.references ? `References: ${sanitizeMessageId(draft.references)}` : "",
        "MIME-Version: 1.0",
    ].filter(Boolean);

    if (!attachments.length) {
        headers.push("Content-Type: text/plain; charset=UTF-8");
        headers.push("Content-Transfer-Encoding: base64");
        return {
            messageId,
            message: headers.join(CRLF) + CRLF + CRLF + base64Lines(Buffer.from(text, "utf8")).join(CRLF),
        };
    }

    const boundary = `----siyuan-mail-${globalThis.crypto.randomUUID()}`;
    headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
    const parts = [
        `--${boundary}${CRLF}Content-Type: text/plain; charset=UTF-8${CRLF}Content-Transfer-Encoding: base64${CRLF}${CRLF}${base64Lines(Buffer.from(text, "utf8")).join(CRLF)}`,
    ];
    for (const attachment of attachments) {
        const name = encodeFilename(attachment.name || "attachment");
        const type = headerSafe(attachment.type || "application/octet-stream").replace(/[^\w./+-]/g, "") || "application/octet-stream";
        parts.push(
            `--${boundary}${CRLF}Content-Type: ${type}; name*=UTF-8''${name}${CRLF}` +
            `Content-Transfer-Encoding: base64${CRLF}` +
            `Content-Disposition: attachment; filename*=UTF-8''${name}${CRLF}${CRLF}` +
            base64Lines(attachment.bytes).join(CRLF),
        );
    }
    parts.push(`--${boundary}--`);
    return {
        messageId,
        message: headers.join(CRLF) + CRLF + CRLF + parts.join(CRLF),
    };
};
