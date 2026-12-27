import tls from "tls";
import {
    decodeModifiedUtf7,
    parseImapListLine,
    quoteImapString,
    unquoteImapString,
} from "./util.js";

const CRLF = "\r\n";
const TAG_PREFIX = "A";

export class ImapError extends Error {
    constructor(message, options = {}) {
        super(message);
        this.name = "ImapError";
        this.code = options.code || "IMAP_ERROR";
        this.status = options.status || "";
        this.detail = options.detail || "";
    }
}

const statusOf = (line) => {
    const match = line.match(/^\S+ (OK|NO|BAD)\b([\s\S]*)$/i);
    if (!match) {
        return null;
    }
    return {
        status: match[1].toUpperCase(),
        rest: match[2].trim(),
        code: (match[2].match(/\[([^\]]+)\]/) || [])[1] || "",
    };
};

export class ImapClient {
    constructor(options = {}) {
        this.host = options.host || "imap.qq.com";
        this.port = Number(options.port) || 993;
        this.user = options.user || "";
        this.pass = options.pass || "";
        this.timeout = Number(options.timeout) || 60000;
        this.logger = typeof options.logger === "function" ? options.logger : () => {};
        this.socket = null;
        this.buffer = Buffer.alloc(0);
        this.chunks = [];
        this.pending = [];
        this.tagCounter = 0;
        this.literalState = null;
        this.tailState = null;
        this.greeted = false;
        this.preAuth = false;
        this.closed = false;
        this.greeting = null;
        this.capabilities = [];
    }

    log(message) {
        try {
            this.logger(message);
        } catch (error) {
            // 日志失败不影响协议流程。
        }
    }

    async connect() {
        if (this.socket && !this.closed) {
            return this;
        }
        this.closed = false;
        this.buffer = Buffer.alloc(0);
        this.chunks = [];
        this.pending = [];
        this.literalState = null;
        this.tailState = null;
        this.greeted = false;
        this.preAuth = false;
        this.log(`连接 ${this.host}:${this.port}`);

        await new Promise((resolve, reject) => {
            const socket = tls.connect({
                host: this.host,
                port: this.port,
                servername: this.host,
                rejectUnauthorized: true,
                minVersion: "TLSv1.2",
            });
            this.socket = socket;
            let settled = false;
            const timer = setTimeout(() => {
                if (settled) {
                    return;
                }
                settled = true;
                socket.destroy();
                reject(new ImapError("连接超时", { code: "TIMEOUT" }));
            }, this.timeout);

            socket.once("secureConnect", () => {
                if (settled) {
                    return;
                }
                settled = true;
                clearTimeout(timer);
                this.log("TLS 握手完成");
                resolve();
            });
            socket.on("data", (chunk) => this.onData(chunk));
            socket.on("error", (error) => {
                if (!settled) {
                    settled = true;
                    clearTimeout(timer);
                    reject(new ImapError(`TLS 连接失败：${error.message}`, { code: "NETWORK" }));
                    return;
                }
                this.failAll(new ImapError(`连接错误：${error.message}`, { code: "NETWORK" }));
            });
            socket.on("close", () => {
                this.closed = true;
                this.failAll(new ImapError("连接已关闭", { code: "CLOSED" }));
            });
        });

        await this.waitGreeting();
        this.capabilities = await this.capability();
        if (this.capabilities.includes("ID")) {
            await this.sendId();
        }
        if (!this.preAuth) {
            await this.login();
        }
        this.capabilities = await this.capability();
        this.log("登录完成");
        return this;
    }

    waitGreeting() {
        if (this.greeted) {
            return Promise.resolve();
        }
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                this.greeting = null;
                reject(new ImapError("等待服务器问候超时", { code: "TIMEOUT" }));
            }, this.timeout);
            this.greeting = {
                resolve: () => {
                    clearTimeout(timer);
                    this.greeting = null;
                    resolve();
                },
                reject: (error) => {
                    clearTimeout(timer);
                    this.greeting = null;
                    reject(error);
                },
            };
        });
    }

    logResponse(entry, line, literals) {
        if (!entry) {
            return;
        }
        entry.lines.push(line);
        if (literals && literals.length) {
            for (const literal of literals) {
                entry.literals.push(literal);
            }
        }
    }

    onData(chunk) {
        this.chunks.push(chunk);
        this.pump();
    }

    mergeChunks() {
        if (!this.chunks.length) {
            return;
        }
        const parts = this.buffer.length ? [this.buffer, ...this.chunks] : this.chunks;
        this.buffer = Buffer.concat(parts);
        this.chunks = [];
    }

    takeLine() {
        this.mergeChunks();
        const index = this.buffer.indexOf(CRLF);
        if (index < 0) {
            return null;
        }
        const line = this.buffer.subarray(0, index).toString("utf8");
        this.buffer = this.buffer.subarray(index + CRLF.length);
        return line;
    }

    pump() {
        for (;;) {
            if (this.literalState) {
                const state = this.literalState;
                this.mergeChunks();
                if (this.buffer.length < state.need) {
                    return;
                }
                const literal = this.buffer.subarray(0, state.need);
                this.buffer = this.buffer.subarray(state.need);
                state.literals.push(literal);
                this.literalState = null;
                this.tailState = state;
                continue;
            }

            if (this.tailState) {
                const line = this.takeLine();
                if (line === null) {
                    return;
                }
                const state = this.tailState;
                this.tailState = null;
                const combined = state.header + line;
                const nextLiteral = combined.match(/\{(\d+)\+?\}$/);
                if (nextLiteral) {
                    this.literalState = {
                        header: combined,
                        need: Number(nextLiteral[1]),
                        literals: state.literals,
                    };
                    continue;
                }
                this.dispatch(combined, state.literals);
                continue;
            }

            const line = this.takeLine();
            if (line === null) {
                return;
            }
            const literalMatch = line.match(/\{(\d+)\+?\}$/);
            if (literalMatch) {
                this.literalState = {
                    header: line,
                    need: Number(literalMatch[1]),
                    literals: [],
                };
                continue;
            }
            this.dispatch(line, []);
        }
    }

    dispatch(line, literals) {
        if (line.startsWith("* ") || line === "*") {
            this.handleUntagged(line, literals);
            return;
        }
        if (line.startsWith("+ ")) {
            this.log(`服务器继续请求：${line}`);
            return;
        }
        const tag = line.split(" ")[0];
        const entry = this.pending.find((item) => item.tag === tag);
        if (!entry) {
            this.log(`未匹配的响应：${line.slice(0, 200)}`);
            return;
        }
        const parsed = statusOf(line);
        if (!parsed) {
            this.logResponse(entry, line, literals);
            return;
        }
        this.settle(entry, {
            status: parsed.status,
            code: parsed.code,
            text: parsed.rest,
            lines: entry.lines,
            literals: entry.literals,
        });
    }

    handleUntagged(line, literals) {
        if (!this.greeted && /^\* (OK|PREAUTH)\b/i.test(line)) {
            this.greeted = true;
            this.preAuth = /^\* PREAUTH\b/i.test(line);
            if (this.greeting) {
                this.greeting.resolve();
            }
        }
        if (/^\* BYE\b/i.test(line)) {
            const error = new ImapError(`服务器断开连接：${line}`, { code: "BYE" });
            this.failAll(error);
            if (this.greeting) {
                this.greeting.reject(error);
            }
            return;
        }
        const entry = this.pending.length ? this.pending[this.pending.length - 1] : null;
        this.logResponse(entry, line, literals);
    }

    settle(entry, result) {
        if (entry.timer) {
            clearTimeout(entry.timer);
            entry.timer = null;
        }
        const index = this.pending.indexOf(entry);
        if (index >= 0) {
            this.pending.splice(index, 1);
        }
        entry.resolve(result);
    }

    failAll(error) {
        const entries = this.pending.slice();
        this.pending = [];
        for (const entry of entries) {
            if (entry.timer) {
                clearTimeout(entry.timer);
                entry.timer = null;
            }
            entry.reject(error);
        }
    }

    write(text) {
        if (!this.socket || this.closed) {
            throw new ImapError("连接不可用", { code: "CLOSED" });
        }
        this.socket.write(text, "utf8");
    }

    request(text, timeout) {
        const tag = TAG_PREFIX + (++this.tagCounter);
        const entry = {
            tag,
            lines: [],
            literals: [],
            timer: null,
            resolve: null,
            reject: null,
        };
        const promise = new Promise((resolve, reject) => {
            entry.resolve = resolve;
            entry.reject = reject;
        });
        entry.timer = setTimeout(() => {
            const result = {
                status: "TIMEOUT",
                code: "TIMEOUT",
                text: "请求超时",
                lines: entry.lines,
                literals: entry.literals,
            };
            this.settle(entry, result);
            this.destroy(new ImapError("IMAP 请求超时", { code: "TIMEOUT" }));
        }, timeout || this.timeout);
        this.pending.push(entry);
        try {
            this.write(tag + " " + text + CRLF);
        } catch (error) {
            this.settle(entry, { status: "ERROR", code: "CLOSED", text: error.message, lines: [], literals: [] });
        }
        return promise;
    }

    expectOk(result, action) {
        if (result.status === "OK") {
            return result;
        }
        const detail = result.text || (result.lines || []).join(" | ");
        const code = result.status === "NO" ? "REFUSED" : result.status;
        throw new ImapError(`${action}失败：${detail || result.status}`, {
            code: result.code && /AUTH/i.test(result.code) ? "AUTH" : code,
            status: result.status,
            detail,
        });
    }

    async capability() {
        const result = this.expectOk(await this.request("CAPABILITY"), "获取能力");
        const lines = (result.lines || []).filter((line) => /^\* CAPABILITY\b/i.test(line));
        if (!lines.length) {
            return [];
        }
        return lines[0].replace(/^\* CAPABILITY\b/i, "").trim().split(/\s+/).filter(Boolean);
    }

    async sendId() {
        const payload = "(\"name\" \"siyuan-mail-inbox\" \"version\" \"0.1.0\" \"vendor\" \"siyuan\")";
        try {
            await this.request("ID " + payload);
        } catch (error) {
            this.log(`ID 失败：${error.message}`);
        }
    }

    async login() {
        const result = await this.request("LOGIN " + quoteImapString(this.user) + " " + quoteImapString(this.pass));
        if (result.status !== "OK") {
            const detail = result.text || (result.lines || []).join(" | ");
            const authFailed = /auth|login|password|credential/i.test(detail) || /AUTH/i.test(result.code);
            throw new ImapError(
                authFailed ? "登录失败，请检查邮箱地址和授权码" : `登录失败：${detail}`,
                { code: authFailed ? "AUTH" : "LOGIN", status: result.status, detail },
            );
        }
    }

    async list() {
        const result = this.expectOk(await this.request("LIST \"\" \"*\""), "读取文件夹");
        const folders = [];
        const lines = result.lines || [];
        let literalIndex = 0;
        for (const line of lines) {
            const parsed = parseImapListLine(line);
            if (!parsed) {
                continue;
            }
            let mailbox = "";
            if (parsed.mailboxToken.includes("{")) {
                const literal = result.literals[literalIndex];
                literalIndex += 1;
                mailbox = literal ? literal.toString("utf8") : "";
            } else {
                let token = parsed.mailboxToken;
                if (token.endsWith(")")) {
                    token = token.slice(0, -1).trim();
                }
                mailbox = unquoteImapString(token);
            }
            if (!mailbox) {
                continue;
            }
            const delimiter = parsed.delimiterToken === "NIL" ? "" : unquoteImapString(parsed.delimiterToken);
            folders.push({
                rawName: mailbox,
                name: decodeModifiedUtf7(mailbox),
                delimiter,
                flags: parsed.flags,
                selectable: !/\\Noselect/i.test(parsed.flags),
            });
        }
        return folders;
    }

    parseSelectResult(result) {
        let exists = 0;
        let uidValidity = 0;
        let uidNext = 0;
        for (const line of result.lines || []) {
            const existsMatch = line.match(/^\* (\d+) EXISTS\b/i);
            if (existsMatch) {
                exists = Number(existsMatch[1]);
            }
            const validityMatch = line.match(/\[UIDVALIDITY (\d+)\]/i);
            if (validityMatch) {
                uidValidity = Number(validityMatch[1]);
            }
            const nextMatch = line.match(/\[UIDNEXT (\d+)\]/i);
            if (nextMatch) {
                uidNext = Number(nextMatch[1]);
            }
        }
        return { exists, uidValidity, uidNext };
    }

    async examine(mailbox) {
        const result = await this.request("EXAMINE " + quoteImapString(mailbox));
        this.expectOk(result, "打开文件夹");
        return this.parseSelectResult(result);
    }

    // 读写方式打开文件夹，STORE / MOVE 前必须用它。
    async select(mailbox) {
        const result = await this.request("SELECT " + quoteImapString(mailbox));
        this.expectOk(result, "打开文件夹");
        return this.parseSelectResult(result);
    }

    supports(capability) {
        const target = String(capability || "").toUpperCase();
        return (this.capabilities || []).some((item) => String(item).toUpperCase() === target);
    }

    async markDeleted(uid) {
        const result = await this.request(`UID STORE ${uid} +FLAGS.SILENT (\\Deleted)`);
        this.expectOk(result, "标记删除");
    }

    async expungeUid(uid) {
        if (this.supports("UIDPLUS")) {
            const result = await this.request(`UID EXPUNGE ${uid}`);
            this.expectOk(result, "清理已删除邮件");
            return "uid";
        }
        // 没有 UIDPLUS 时只能整文件夹 EXPUNGE，会把该文件夹里所有已标记删除的邮件一并清理。
        const result = await this.request("EXPUNGE");
        this.expectOk(result, "清理已删除邮件");
        return "all";
    }

    async deleteMessage(uid) {
        await this.markDeleted(uid);
        return this.expungeUid(uid);
    }

    async moveMessage(uid, destination) {
        if (this.supports("MOVE")) {
            const result = await this.request(`UID MOVE ${uid} ${quoteImapString(destination)}`);
            this.expectOk(result, "移动邮件");
            return "move";
        }
        const copy = await this.request(`UID COPY ${uid} ${quoteImapString(destination)}`);
        this.expectOk(copy, "复制邮件");
        await this.markDeleted(uid);
        await this.expungeUid(uid);
        return "copy";
    }

    async searchUids(expression) {
        const result = this.expectOk(await this.request("UID SEARCH " + expression), "检索邮件");
        const uids = [];
        for (const line of result.lines || []) {
            if (!/^\* SEARCH\b/i.test(line)) {
                continue;
            }
            const rest = line.replace(/^\* SEARCH\b/i, "").trim();
            if (!rest) {
                continue;
            }
            for (const token of rest.split(/\s+/)) {
                const uid = Number(token);
                if (Number.isInteger(uid) && uid > 0) {
                    uids.push(uid);
                }
            }
        }
        return uids;
    }

    async fetchMessage(uid) {
        const result = await this.request(
            `UID FETCH ${uid} (UID FLAGS INTERNALDATE RFC822.SIZE BODY.PEEK[])`,
            Math.max(this.timeout, 120000),
        );
        this.expectOk(result, "读取邮件");
        let raw = null;
        let flags = "";
        let size = 0;
        let internalDate = "";
        for (let index = 0; index < (result.lines || []).length; index += 1) {
            const line = result.lines[index];
            if (!/FETCH\b/i.test(line)) {
                continue;
            }
            const uidMatch = line.match(/\bUID (\d+)\b/i);
            if (uidMatch && Number(uidMatch[1]) !== Number(uid)) {
                continue;
            }
            const flagMatch = line.match(/\bFLAGS \(([^)]*)\)/i);
            if (flagMatch) {
                flags = flagMatch[1];
            }
            const sizeMatch = line.match(/\bRFC822\.SIZE (\d+)/i);
            if (sizeMatch) {
                size = Number(sizeMatch[1]);
            }
            const dateMatch = line.match(/\bINTERNALDATE "([^"]*)"/i);
            if (dateMatch) {
                internalDate = dateMatch[1];
            }
        }
        if (result.literals.length) {
            raw = Buffer.from(result.literals[result.literals.length - 1]);
        }
        if (!raw) {
            throw new ImapError(`邮件 ${uid} 没有返回正文`, { code: "EMPTY" });
        }
        return { uid: Number(uid), raw, flags, size, internalDate };
    }

    destroy(error) {
        this.closed = true;
        if (this.socket) {
            this.socket.destroy();
        }
        this.failAll(error || new ImapError("连接已关闭", { code: "CLOSED" }));
    }

    async logout() {
        if (!this.socket || this.closed) {
            return;
        }
        try {
            await this.request("LOGOUT", 5000);
        } catch (error) {
            // 服务器可能直接断开，忽略。
        }
        this.destroy();
    }
}
