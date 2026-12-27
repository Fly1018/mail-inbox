import net from "net";
import tls from "tls";
import { buildMessage, isValidEmail, normalizeRecipients } from "./mailer.js";

const CRLF = "\r\n";

export class SmtpError extends Error {
    constructor(message, options = {}) {
        super(message);
        this.name = "SmtpError";
        this.code = options.code || "SMTP_ERROR";
        this.status = options.status || 0;
    }
}

class SmtpConnection {
    constructor(options) {
        this.host = options.host || "smtp.qq.com";
        this.port = Number(options.port) || 465;
        this.secure = options.secure !== false && this.port === 465;
        this.user = options.user || "";
        this.pass = options.pass || "";
        this.timeout = Number(options.timeout) || 30000;
        this.socket = null;
        this.buffer = "";
        this.waiter = null;
        this.closed = false;
    }

    onData(chunk) {
        this.buffer += chunk.toString("utf8");
        if (this.waiter) {
            const waiter = this.waiter;
            this.waiter = null;
            waiter.resolve();
        }
    }

    attach(socket) {
        this.socket = socket;
        socket.setTimeout(this.timeout);
        socket.on("data", (chunk) => this.onData(chunk));
        socket.on("timeout", () => this.fail(new SmtpError("SMTP 连接超时", { code: "TIMEOUT" })));
        socket.on("error", (error) => this.fail(new SmtpError(`SMTP 连接错误：${error.message}`, { code: "NETWORK" })));
        socket.on("close", () => {
            if (!this.closed) {
                this.fail(new SmtpError("SMTP 连接已关闭", { code: "CLOSED" }));
            }
        });
    }

    detach() {
        if (!this.socket) {
            return;
        }
        this.socket.removeAllListeners("data");
        this.socket.removeAllListeners("error");
        this.socket.removeAllListeners("close");
        this.socket.removeAllListeners("timeout");
    }

    fail(error) {
        this.closed = true;
        if (this.waiter) {
            const waiter = this.waiter;
            this.waiter = null;
            waiter.reject(error);
        }
        if (this.socket) {
            this.socket.destroy();
        }
    }

    waitForData() {
        if (this.closed) {
            return Promise.reject(new SmtpError("SMTP 连接不可用", { code: "CLOSED" }));
        }
        return new Promise((resolve, reject) => {
            this.waiter = { resolve, reject };
        });
    }

    parseResponse() {
        const lines = this.buffer.split(CRLF);
        const endIndex = lines.findIndex((line) => /^\d{3} /.test(line));
        if (endIndex < 0) {
            return null;
        }
        const responseLines = lines.slice(0, endIndex + 1);
        this.buffer = lines.slice(endIndex + 1).join(CRLF);
        return {
            code: Number(responseLines[endIndex].slice(0, 3)),
            lines: responseLines,
            text: responseLines.join(" | "),
        };
    }

    async readResponse() {
        for (;;) {
            const response = this.parseResponse();
            if (response) {
                return response;
            }
            await this.waitForData();
        }
    }

    write(text) {
        if (!this.socket || this.closed) {
            throw new SmtpError("SMTP 连接不可用", { code: "CLOSED" });
        }
        if (/[\r\n]/.test(text)) {
            throw new SmtpError("SMTP 命令包含非法换行", { code: "INVALID" });
        }
        this.socket.write(text + CRLF, "utf8");
    }

    async command(text, expected) {
        this.write(text);
        const response = await this.readResponse();
        if (!expected.includes(response.code)) {
            const authFailed = response.code === 535 || response.code === 534;
            throw new SmtpError(
                authFailed ? "SMTP 登录失败，请检查 QQ 邮箱授权码" : `SMTP 命令失败：${response.text}`,
                { code: authFailed ? "AUTH" : "REFUSED", status: response.code },
            );
        }
        return response;
    }

    async openSecure() {
        await new Promise((resolve, reject) => {
            const socket = tls.connect({
                host: this.host,
                port: this.port,
                servername: this.host,
                rejectUnauthorized: true,
                minVersion: "TLSv1.2",
            });
            this.attach(socket);
            socket.once("secureConnect", resolve);
            socket.once("error", (error) => reject(new SmtpError(`SMTP TLS 连接失败：${error.message}`, { code: "NETWORK" })));
        });
    }

    async openPlain() {
        await new Promise((resolve, reject) => {
            const socket = net.connect({ host: this.host, port: this.port });
            this.attach(socket);
            socket.once("connect", resolve);
            socket.once("error", (error) => reject(new SmtpError(`SMTP 连接失败：${error.message}`, { code: "NETWORK" })));
        });
    }

    async upgradeTls() {
        this.detach();
        this.buffer = "";
        await new Promise((resolve, reject) => {
            const socket = tls.connect({
                socket: this.socket,
                servername: this.host,
                rejectUnauthorized: true,
                minVersion: "TLSv1.2",
            });
            this.attach(socket);
            socket.once("secureConnect", resolve);
            socket.once("error", (error) => reject(new SmtpError(`SMTP STARTTLS 失败：${error.message}`, { code: "NETWORK" })));
        });
    }

    async ehlo() {
        await this.command(`EHLO ${this.host}`, [250]);
    }

    async auth() {
        if (!this.user || !this.pass) {
            throw new SmtpError("缺少 SMTP 账号或授权码", { code: "AUTH" });
        }
        await this.command("AUTH LOGIN", [334]);
        await this.command(Buffer.from(this.user, "utf8").toString("base64"), [334]);
        await this.command(Buffer.from(this.pass, "utf8").toString("base64"), [235]);
    }

    async connect() {
        if (this.secure) {
            await this.openSecure();
        } else {
            await this.openPlain();
        }
        const greeting = await this.readResponse();
        if (greeting.code !== 220) {
            throw new SmtpError(`SMTP 服务器问候异常：${greeting.text}`, { code: "GREETING" });
        }
        await this.ehlo();
        if (!this.secure) {
            await this.command("STARTTLS", [220]);
            await this.upgradeTls();
            await this.ehlo();
        }
        await this.auth();
    }

    async send(draft) {
        const from = String(draft.from || "").trim();
        const recipients = normalizeRecipients([...(draft.to || []), ...(draft.cc || [])]);
        if (!isValidEmail(from) || !recipients.length) {
            throw new SmtpError("发件人或收件人地址无效", { code: "INVALID" });
        }
        const { message, messageId } = buildMessage({ ...draft, from, to: draft.to, cc: draft.cc });
        await this.command(`MAIL FROM:<${from}>`, [250]);
        for (const recipient of recipients) {
            await this.command(`RCPT TO:<${recipient}>`, [250, 251]);
        }
        await this.command("DATA", [354]);
        const stuffed = message.replace(/^\./gm, "..");
        this.socket.write(stuffed + CRLF + "." + CRLF, "utf8");
        const response = await this.readResponse();
        if (response.code !== 250) {
            throw new SmtpError(`SMTP 发送失败：${response.text}`, { code: "REFUSED", status: response.code });
        }
        return { messageId };
    }

    async quit() {
        if (this.closed) {
            return;
        }
        try {
            await this.command("QUIT", [221]);
        } catch (error) {
            // 发送成功后服务器直接断开不算失败。
        }
        this.closed = true;
        if (this.socket) {
            this.socket.destroy();
        }
    }
}

export const sendSmtp = async (options) => {
    const connection = new SmtpConnection(options);
    try {
        await connection.connect();
        const result = await connection.send(options);
        await connection.quit();
        return result;
    } finally {
        if (!connection.closed) {
            connection.closed = true;
            if (connection.socket) {
                connection.socket.destroy();
            }
        }
    }
};
