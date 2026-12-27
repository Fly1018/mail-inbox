import { fetchSyncPost } from "siyuan";
import { isSafeSiyuanId } from "./validate.js";
import { sleep } from "./util.js";

const MAIL_INDEX_QUERY = `SELECT b.id AS id, b.content AS content, b.box AS box, b.created AS created, b.updated AS updated,
MAX(CASE WHEN a.name = 'custom-mail-message-id' THEN a.value END) AS mail_message_id,
MAX(CASE WHEN a.name = 'custom-mail-account' THEN a.value END) AS mail_account,
MAX(CASE WHEN a.name = 'custom-mail-folder' THEN a.value END) AS mail_folder,
MAX(CASE WHEN a.name = 'custom-mail-folder-name' THEN a.value END) AS mail_folder_name,
MAX(CASE WHEN a.name = 'custom-mail-uid' THEN a.value END) AS mail_uid,
MAX(CASE WHEN a.name = 'custom-mail-uidvalidity' THEN a.value END) AS mail_uidvalidity,
MAX(CASE WHEN a.name = 'custom-mail-from' THEN a.value END) AS mail_from,
MAX(CASE WHEN a.name = 'custom-mail-to' THEN a.value END) AS mail_to,
MAX(CASE WHEN a.name = 'custom-mail-cc' THEN a.value END) AS mail_cc,
MAX(CASE WHEN a.name = 'custom-mail-subject' THEN a.value END) AS mail_subject,
MAX(CASE WHEN a.name = 'custom-mail-date' THEN a.value END) AS mail_date,
MAX(CASE WHEN a.name = 'custom-mail-timestamp' THEN a.value END) AS mail_timestamp,
MAX(CASE WHEN a.name = 'custom-mail-size' THEN a.value END) AS mail_size,
MAX(CASE WHEN a.name = 'custom-mail-unread' THEN a.value END) AS mail_unread,
MAX(CASE WHEN a.name = 'custom-mail-starred' THEN a.value END) AS mail_starred,
MAX(CASE WHEN a.name = 'custom-mail-has-attachment' THEN a.value END) AS mail_has_attachment,
MAX(CASE WHEN a.name = 'custom-mail-attachments' THEN a.value END) AS mail_attachments,
MAX(CASE WHEN a.name = 'custom-mail-auth' THEN a.value END) AS mail_auth
FROM blocks b
JOIN attributes a ON a.block_id = b.id
WHERE b.type = 'd' AND a.name LIKE 'custom-mail-%'
GROUP BY b.id`;

export const callApi = async (path, payload = {}) => {
    const response = await fetchSyncPost(path, payload);
    if (!response || response.code !== 0) {
        throw new Error((response && response.msg) || `${path} 调用失败`);
    }
    return response.data;
};

export const listNotebooks = async () => {
    const data = await callApi("/api/notebook/lsNotebooks", {});
    return (data && data.notebooks) || [];
};

export const ensureNotebook = async (desiredName, preferredId) => {
    const notebooks = await listNotebooks();
    if (preferredId) {
        const byId = notebooks.find((item) => item.id === preferredId);
        if (byId) {
            return byId;
        }
    }
    const name = String(desiredName || "").trim() || "邮件收件箱";
    const byName = notebooks.find((item) => item.name === name && !item.closed);
    if (byName) {
        return byName;
    }
    const data = await callApi("/api/notebook/createNotebook", { name });
    if (!data || !data.notebook || !data.notebook.id) {
        throw new Error("创建笔记本失败");
    }
    return data.notebook;
};

export const loadMailIndex = async (box) => {
    if (!isSafeSiyuanId(box)) {
        throw new Error("笔记本 ID 不合法");
    }
    const pageSize = 500;
    const rows = [];
    for (let offset = 0; offset < 100000; offset += pageSize) {
        const page = await callApi("/api/query/sql", {
            stmt: `${MAIL_INDEX_QUERY} LIMIT ${pageSize} OFFSET ${offset}`,
        });
        if (!Array.isArray(page) || !page.length) {
            break;
        }
        rows.push(...page);
        if (page.length < pageSize) {
            break;
        }
    }
    return rows.filter((row) => row.box === box && row.mail_message_id);
};

export const createMailDoc = async (notebookId, path, markdown) => {
    if (!isSafeSiyuanId(notebookId)) {
        throw new Error("笔记本 ID 不合法");
    }
    let data = null;
    let lastError = null;
    for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
            data = await callApi("/api/filetree/createDocWithMd", {
                notebook: notebookId,
                path,
                markdown,
            });
            break;
        } catch (error) {
            lastError = error;
            if (!/metadata is not ready|index.*not ready|indexUnavailable/i.test(error.message || "")) {
                throw error;
            }
            await sleep(500);
        }
    }
    if (!data) {
        throw lastError || new Error("创建邮件文档失败");
    }
    const id = typeof data === "string" ? data : data && data.id;
    if (!id) {
        throw new Error("创建邮件文档失败");
    }
    return id;
};

export const setBlockAttrs = async (id, attrs) => {
    if (!isSafeSiyuanId(id)) {
        throw new Error("文档 ID 不合法");
    }
    await callApi("/api/attr/setBlockAttrs", { id, attrs });
};

export const removeDoc = async (id) => {
    if (!isSafeSiyuanId(id)) {
        throw new Error("文档 ID 不合法");
    }
    await callApi("/api/filetree/removeDocByID", { id });
};

export const batchSetBlockAttrs = async (blockAttrs) => {
    if (!Array.isArray(blockAttrs) || !blockAttrs.length) {
        return;
    }
    await callApi("/api/attr/batchSetBlockAttrs", { blockAttrs });
};

export const uploadAsset = async (filename, bytes, mimeType) => {
    const form = new FormData();
    form.append("assetsDirPath", "/assets/");
    const blob = new Blob([bytes], { type: mimeType || "application/octet-stream" });
    form.append("file[]", blob, filename);
    const data = await callApi("/api/asset/upload", form);
    const map = (data && data.succMap) || {};
    const paths = Object.values(map).filter((value) => typeof value === "string" && value);
    if (!paths.length) {
        const failed = (data && data.failedFiles) || [];
        throw new Error(`附件上传失败${failed.length ? `：${failed[0]}` : ""}`);
    }
    return paths[0].startsWith("assets/") ? paths[0] : `assets/${paths[0]}`;
};

export const getKramdown = async (id) => {
    if (!isSafeSiyuanId(id)) {
        throw new Error("文档 ID 不合法");
    }
    const data = await callApi("/api/block/getBlockKramdown", { id });
    return (data && data.kramdown) || "";
};

export const getDocTitle = async (id) => {
    if (!isSafeSiyuanId(id)) {
        throw new Error("文档 ID 不合法");
    }
    const data = await callApi("/api/block/getDocTitle", { id });
    return (data && data.text) || "";
};

export const getBlockAttrs = async (id) => {
    if (!isSafeSiyuanId(id)) {
        throw new Error("文档 ID 不合法");
    }
    const data = await callApi("/api/attr/getBlockAttrs", { id });
    return data && typeof data === "object" ? data : {};
};

// 覆盖文档正文（保留标题），用于「重新解析邮件正文」。
export const updateBlockMarkdown = async (id, markdown) => {
    if (!isSafeSiyuanId(id)) {
        throw new Error("文档 ID 不合法");
    }
    await callApi("/api/block/updateBlock", {
        id,
        dataType: "markdown",
        data: String(markdown || ""),
    });
};

// 工作空间级本地存储（data/storage/local.json）：持久、随工作空间隔离，
// 且写入不会触发内核的插件重载（data/storage/petal/ 下的写入才会）。
export const getLocalStorageVal = async (key) => {
    const data = await callApi("/api/storage/getLocalStorageVal", { key });
    return data === undefined ? null : data;
};

export const setLocalStorageVal = async (key, val) => {
    await callApi("/api/storage/setLocalStorageVal", { key, val });
};
