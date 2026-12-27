const pad2 = (value) => String(value).padStart(2, "0");

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
}[char]));

export const formatDate = (input, withTime = true) => {
    if (!input) {
        return "";
    }
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime())) {
        return "";
    }
    const base = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
    return withTime ? `${base} ${pad2(date.getHours())}:${pad2(date.getMinutes())}` : base;
};

export const shortDate = (input) => {
    if (!input) {
        return "";
    }
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime())) {
        return "";
    }
    const now = new Date();
    const sameDay = date.getFullYear() === now.getFullYear()
        && date.getMonth() === now.getMonth()
        && date.getDate() === now.getDate();
    if (sameDay) {
        return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
    }
    if (date.getFullYear() === now.getFullYear()) {
        return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
    }
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};

export const sanitizeFilename = (value, fallback = "未命名", maxLength = 72) => {
    let name = String(value || "")
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .replace(/[\\/:*?"<>|#^[\]]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^\.+/, "")
        .trim();
    if (!name) {
        name = fallback;
    }
    if (name.length > maxLength) {
        name = name.slice(0, maxLength).trim();
    }
    return name || fallback;
};

export const shortHash = (value) => {
    let hash = 0x811c9dc5;
    const text = String(value || "");
    for (let index = 0; index < text.length; index += 1) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
};

export const decodeModifiedUtf7 = (value) => {
    const text = String(value || "");
    return text.replace(/&([^-]*)-/g, (_match, chunk) => {
        if (chunk === "") {
            return "&";
        }
        try {
            const base64 = chunk.replace(/,/g, "/");
            const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
            const binary = atob(padded);
            let decoded = "";
            for (let index = 0; index + 1 < binary.length; index += 2) {
                decoded += String.fromCharCode((binary.charCodeAt(index) << 8) | binary.charCodeAt(index + 1));
            }
            return decoded;
        } catch (error) {
            return `&${chunk}-`;
        }
    });
};

export const quoteImapString = (value) => {
    const text = String(value);
    if (/[\r\n\u0000]/.test(text)) {
        throw new Error("IMAP 字符串不能包含换行或 NUL");
    }
    return JSON.stringify(text);
};

export const unquoteImapString = (value) => {
    const text = String(value || "").trim();
    if (text.startsWith("\"") && text.endsWith("\"")) {
        try {
            return JSON.parse(text);
        } catch (error) {
            return text.slice(1, -1);
        }
    }
    return text;
};

export const parseImapListLine = (raw) => {
    const match = raw.match(/^\* LIST \(([^)]*)\) (NIL|"(?:[^"\\]|\\.)*") (.+)$/i);
    if (!match) {
        return null;
    }
    return {
        flags: match[1].trim(),
        delimiterToken: match[2],
        mailboxToken: match[3].trim(),
    };
};

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const TRASH_NAME = /^(已删除|已删除邮件|deleted|deleted messages|deleted items|trash)$/i;

// 从 IMAP LIST 结果里找「已删除」文件夹，优先精确匹配名称，其次模糊匹配。
export const findTrashFolder = (folders, currentFolder) => {
    const candidates = (folders || []).filter(
        (folder) => folder.selectable !== false && folder.rawName !== currentFolder,
    );
    return candidates.find(
        (folder) => TRASH_NAME.test(String(folder.name || "").trim())
            || TRASH_NAME.test(String(folder.rawName || "").trim()),
    ) || candidates.find(
        (folder) => /deleted|trash|已删除/i.test(`${folder.name || ""} ${folder.rawName || ""}`),
    ) || null;
};

// 旧版本把布局表格转成了 Markdown 表格，正文里会留下整块只有空格/分隔线的空表格，
// 或者「一行一个单元格」的伪表格。渲染时把这类布局表格拍平成普通文本，
// 有真实多列内容的表格保持原样。
export const stripEmptyTableBlocks = (kramdown) => {
    const lines = String(kramdown || "").split(/\r?\n/);
    const isTableLine = (line) => /^\s*\|/.test(line);
    const isBlankTableLine = (line) => /^[\s|:\-]+$/.test(line);
    const parseCells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
    const isBlankCell = (cell) => !String(cell || "")
        .replace(/<br\s*\/?>/gi, "")
        .replace(/\u200b/g, "")
        .trim();
    const out = [];
    let block = [];
    const flush = () => {
        if (!block.length) {
            return;
        }
        const rows = block.filter((line) => !isBlankTableLine(line)).map(parseCells);
        if (!rows.length) {
            block = [];
            return;
        }
        const maxNonEmpty = rows.reduce(
            (max, row) => Math.max(max, row.filter((cell) => !isBlankCell(cell)).length),
            0,
        );
        if (maxNonEmpty <= 1) {
            for (const row of rows) {
                const content = row
                    .filter((cell) => !isBlankCell(cell))
                    .join(" ")
                    .replace(/!\[[^\]]*\]\(\s*\)/g, "")
                    .trim();
                if (content) {
                    out.push(content);
                }
            }
        } else {
            out.push(...block);
        }
        block = [];
    };
    for (const line of lines) {
        if (isTableLine(line)) {
            block.push(line);
        } else {
            flush();
            out.push(line);
        }
    }
    flush();
    return out.join("\n");
};

export const toErrorText = (error) => {
    if (!error) {
        return "未知错误";
    }
    if (typeof error === "string") {
        return error;
    }
    return String(error.message || error.msg || error);
};

export const formatBytes = (bytes) => {
    const size = Number(bytes) || 0;
    if (size < 1024) {
        return `${size} B`;
    }
    if (size < 1024 * 1024) {
        return `${(size / 1024).toFixed(1)} KB`;
    }
    if (size < 1024 * 1024 * 1024) {
        return `${(size / 1024 / 1024).toFixed(1)} MB`;
    }
    return `${(size / 1024 / 1024 / 1024).toFixed(2)} GB`;
};
