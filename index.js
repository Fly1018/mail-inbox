var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.js
var main_exports = {};
__export(main_exports, {
  default: () => main_default
});
module.exports = __toCommonJS(main_exports);
var import_siyuan5 = require("siyuan");

// src/imap.js
var import_tls = __toESM(require("tls"), 1);

// src/util.js
var pad2 = (value) => String(value).padStart(2, "0");
var escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[char]);
var formatDate = (input, withTime = true) => {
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
var shortDate = (input) => {
  if (!input) {
    return "";
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const now = /* @__PURE__ */ new Date();
  const sameDay = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  if (sameDay) {
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }
  if (date.getFullYear() === now.getFullYear()) {
    return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};
var sanitizeFilename = (value, fallback = "\u672A\u547D\u540D", maxLength = 72) => {
  let name = String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+/, "").trim();
  if (!name) {
    name = fallback;
  }
  if (name.length > maxLength) {
    name = name.slice(0, maxLength).trim();
  }
  return name || fallback;
};
var shortHash = (value) => {
  let hash = 2166136261;
  const text2 = String(value || "");
  for (let index = 0; index < text2.length; index += 1) {
    hash ^= text2.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
};
var decodeModifiedUtf7 = (value) => {
  const text2 = String(value || "");
  return text2.replace(/&([^-]*)-/g, (_match, chunk) => {
    if (chunk === "") {
      return "&";
    }
    try {
      const base64 = chunk.replace(/,/g, "/");
      const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
      const binary = atob(padded);
      let decoded = "";
      for (let index = 0; index + 1 < binary.length; index += 2) {
        decoded += String.fromCharCode(binary.charCodeAt(index) << 8 | binary.charCodeAt(index + 1));
      }
      return decoded;
    } catch (error) {
      return `&${chunk}-`;
    }
  });
};
var quoteImapString = (value) => {
  const text2 = String(value);
  if (/[\r\n\u0000]/.test(text2)) {
    throw new Error("IMAP \u5B57\u7B26\u4E32\u4E0D\u80FD\u5305\u542B\u6362\u884C\u6216 NUL");
  }
  return JSON.stringify(text2);
};
var unquoteImapString = (value) => {
  const text2 = String(value || "").trim();
  if (text2.startsWith('"') && text2.endsWith('"')) {
    try {
      return JSON.parse(text2);
    } catch (error) {
      return text2.slice(1, -1);
    }
  }
  return text2;
};
var parseImapListLine = (raw) => {
  const match2 = raw.match(/^\* LIST \(([^)]*)\) (NIL|"(?:[^"\\]|\\.)*") (.+)$/i);
  if (!match2) {
    return null;
  }
  return {
    flags: match2[1].trim(),
    delimiterToken: match2[2],
    mailboxToken: match2[3].trim()
  };
};
var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
var TRASH_NAME = /^(已删除|已删除邮件|deleted|deleted messages|deleted items|trash)$/i;
var findTrashFolder = (folders, currentFolder) => {
  const candidates = (folders || []).filter(
    (folder) => folder.selectable !== false && folder.rawName !== currentFolder
  );
  return candidates.find(
    (folder) => TRASH_NAME.test(String(folder.name || "").trim()) || TRASH_NAME.test(String(folder.rawName || "").trim())
  ) || candidates.find(
    (folder) => /deleted|trash|已删除/i.test(`${folder.name || ""} ${folder.rawName || ""}`)
  ) || null;
};
var stripEmptyTableBlocks = (kramdown) => {
  const lines = String(kramdown || "").split(/\r?\n/);
  const isTableLine = (line) => /^\s*\|/.test(line);
  const isBlankTableLine = (line) => /^[\s|:\-]+$/.test(line);
  const parseCells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
  const isBlankCell = (cell) => !String(cell || "").replace(/<br\s*\/?>/gi, "").replace(/\u200b/g, "").trim();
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
      0
    );
    if (maxNonEmpty <= 1) {
      for (const row of rows) {
        const content = row.filter((cell) => !isBlankCell(cell)).join(" ").replace(/!\[[^\]]*\]\(\s*\)/g, "").trim();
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
var toErrorText = (error) => {
  if (!error) {
    return "\u672A\u77E5\u9519\u8BEF";
  }
  if (typeof error === "string") {
    return error;
  }
  return String(error.message || error.msg || error);
};
var formatBytes = (bytes) => {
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

// src/imap.js
var CRLF = "\r\n";
var TAG_PREFIX = "A";
var ImapError = class extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "ImapError";
    this.code = options.code || "IMAP_ERROR";
    this.status = options.status || "";
    this.detail = options.detail || "";
  }
};
var statusOf = (line) => {
  const match2 = line.match(/^\S+ (OK|NO|BAD)\b([\s\S]*)$/i);
  if (!match2) {
    return null;
  }
  return {
    status: match2[1].toUpperCase(),
    rest: match2[2].trim(),
    code: (match2[2].match(/\[([^\]]+)\]/) || [])[1] || ""
  };
};
var ImapClient = class {
  constructor(options = {}) {
    this.host = options.host || "imap.qq.com";
    this.port = Number(options.port) || 993;
    this.user = options.user || "";
    this.pass = options.pass || "";
    this.timeout = Number(options.timeout) || 6e4;
    this.logger = typeof options.logger === "function" ? options.logger : () => {
    };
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
    this.log(`\u8FDE\u63A5 ${this.host}:${this.port}`);
    await new Promise((resolve, reject) => {
      const socket = import_tls.default.connect({
        host: this.host,
        port: this.port,
        servername: this.host,
        rejectUnauthorized: true,
        minVersion: "TLSv1.2"
      });
      this.socket = socket;
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) {
          return;
        }
        settled = true;
        socket.destroy();
        reject(new ImapError("\u8FDE\u63A5\u8D85\u65F6", { code: "TIMEOUT" }));
      }, this.timeout);
      socket.once("secureConnect", () => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        this.log("TLS \u63E1\u624B\u5B8C\u6210");
        resolve();
      });
      socket.on("data", (chunk) => this.onData(chunk));
      socket.on("error", (error) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new ImapError(`TLS \u8FDE\u63A5\u5931\u8D25\uFF1A${error.message}`, { code: "NETWORK" }));
          return;
        }
        this.failAll(new ImapError(`\u8FDE\u63A5\u9519\u8BEF\uFF1A${error.message}`, { code: "NETWORK" }));
      });
      socket.on("close", () => {
        this.closed = true;
        this.failAll(new ImapError("\u8FDE\u63A5\u5DF2\u5173\u95ED", { code: "CLOSED" }));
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
    this.log("\u767B\u5F55\u5B8C\u6210");
    return this;
  }
  waitGreeting() {
    if (this.greeted) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.greeting = null;
        reject(new ImapError("\u7B49\u5F85\u670D\u52A1\u5668\u95EE\u5019\u8D85\u65F6", { code: "TIMEOUT" }));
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
        }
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
    for (; ; ) {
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
        const line2 = this.takeLine();
        if (line2 === null) {
          return;
        }
        const state = this.tailState;
        this.tailState = null;
        const combined = state.header + line2;
        const nextLiteral = combined.match(/\{(\d+)\+?\}$/);
        if (nextLiteral) {
          this.literalState = {
            header: combined,
            need: Number(nextLiteral[1]),
            literals: state.literals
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
          literals: []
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
      this.log(`\u670D\u52A1\u5668\u7EE7\u7EED\u8BF7\u6C42\uFF1A${line}`);
      return;
    }
    const tag = line.split(" ")[0];
    const entry = this.pending.find((item) => item.tag === tag);
    if (!entry) {
      this.log(`\u672A\u5339\u914D\u7684\u54CD\u5E94\uFF1A${line.slice(0, 200)}`);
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
      literals: entry.literals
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
      const error = new ImapError(`\u670D\u52A1\u5668\u65AD\u5F00\u8FDE\u63A5\uFF1A${line}`, { code: "BYE" });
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
    const entries2 = this.pending.slice();
    this.pending = [];
    for (const entry of entries2) {
      if (entry.timer) {
        clearTimeout(entry.timer);
        entry.timer = null;
      }
      entry.reject(error);
    }
  }
  write(text2) {
    if (!this.socket || this.closed) {
      throw new ImapError("\u8FDE\u63A5\u4E0D\u53EF\u7528", { code: "CLOSED" });
    }
    this.socket.write(text2, "utf8");
  }
  request(text2, timeout) {
    const tag = TAG_PREFIX + ++this.tagCounter;
    const entry = {
      tag,
      lines: [],
      literals: [],
      timer: null,
      resolve: null,
      reject: null
    };
    const promise = new Promise((resolve, reject) => {
      entry.resolve = resolve;
      entry.reject = reject;
    });
    entry.timer = setTimeout(() => {
      const result = {
        status: "TIMEOUT",
        code: "TIMEOUT",
        text: "\u8BF7\u6C42\u8D85\u65F6",
        lines: entry.lines,
        literals: entry.literals
      };
      this.settle(entry, result);
      this.destroy(new ImapError("IMAP \u8BF7\u6C42\u8D85\u65F6", { code: "TIMEOUT" }));
    }, timeout || this.timeout);
    this.pending.push(entry);
    try {
      this.write(tag + " " + text2 + CRLF);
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
    throw new ImapError(`${action}\u5931\u8D25\uFF1A${detail || result.status}`, {
      code: result.code && /AUTH/i.test(result.code) ? "AUTH" : code,
      status: result.status,
      detail
    });
  }
  async capability() {
    const result = this.expectOk(await this.request("CAPABILITY"), "\u83B7\u53D6\u80FD\u529B");
    const lines = (result.lines || []).filter((line) => /^\* CAPABILITY\b/i.test(line));
    if (!lines.length) {
      return [];
    }
    return lines[0].replace(/^\* CAPABILITY\b/i, "").trim().split(/\s+/).filter(Boolean);
  }
  async sendId() {
    const payload = '("name" "siyuan-mail-inbox" "version" "0.1.0" "vendor" "siyuan")';
    try {
      await this.request("ID " + payload);
    } catch (error) {
      this.log(`ID \u5931\u8D25\uFF1A${error.message}`);
    }
  }
  async login() {
    const result = await this.request("LOGIN " + quoteImapString(this.user) + " " + quoteImapString(this.pass));
    if (result.status !== "OK") {
      const detail = result.text || (result.lines || []).join(" | ");
      const authFailed = /auth|login|password|credential/i.test(detail) || /AUTH/i.test(result.code);
      throw new ImapError(
        authFailed ? "\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u90AE\u7BB1\u5730\u5740\u548C\u6388\u6743\u7801" : `\u767B\u5F55\u5931\u8D25\uFF1A${detail}`,
        { code: authFailed ? "AUTH" : "LOGIN", status: result.status, detail }
      );
    }
  }
  async list() {
    const result = this.expectOk(await this.request('LIST "" "*"'), "\u8BFB\u53D6\u6587\u4EF6\u5939");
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
        selectable: !/\\Noselect/i.test(parsed.flags)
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
    this.expectOk(result, "\u6253\u5F00\u6587\u4EF6\u5939");
    return this.parseSelectResult(result);
  }
  // 读写方式打开文件夹，STORE / MOVE 前必须用它。
  async select(mailbox) {
    const result = await this.request("SELECT " + quoteImapString(mailbox));
    this.expectOk(result, "\u6253\u5F00\u6587\u4EF6\u5939");
    return this.parseSelectResult(result);
  }
  supports(capability) {
    const target = String(capability || "").toUpperCase();
    return (this.capabilities || []).some((item) => String(item).toUpperCase() === target);
  }
  async markDeleted(uid) {
    const result = await this.request(`UID STORE ${uid} +FLAGS.SILENT (\\Deleted)`);
    this.expectOk(result, "\u6807\u8BB0\u5220\u9664");
  }
  async expungeUid(uid) {
    if (this.supports("UIDPLUS")) {
      const result2 = await this.request(`UID EXPUNGE ${uid}`);
      this.expectOk(result2, "\u6E05\u7406\u5DF2\u5220\u9664\u90AE\u4EF6");
      return "uid";
    }
    const result = await this.request("EXPUNGE");
    this.expectOk(result, "\u6E05\u7406\u5DF2\u5220\u9664\u90AE\u4EF6");
    return "all";
  }
  async deleteMessage(uid) {
    await this.markDeleted(uid);
    return this.expungeUid(uid);
  }
  async moveMessage(uid, destination) {
    if (this.supports("MOVE")) {
      const result = await this.request(`UID MOVE ${uid} ${quoteImapString(destination)}`);
      this.expectOk(result, "\u79FB\u52A8\u90AE\u4EF6");
      return "move";
    }
    const copy = await this.request(`UID COPY ${uid} ${quoteImapString(destination)}`);
    this.expectOk(copy, "\u590D\u5236\u90AE\u4EF6");
    await this.markDeleted(uid);
    await this.expungeUid(uid);
    return "copy";
  }
  async searchUids(expression) {
    const result = this.expectOk(await this.request("UID SEARCH " + expression), "\u68C0\u7D22\u90AE\u4EF6");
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
      Math.max(this.timeout, 12e4)
    );
    this.expectOk(result, "\u8BFB\u53D6\u90AE\u4EF6");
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
      throw new ImapError(`\u90AE\u4EF6 ${uid} \u6CA1\u6709\u8FD4\u56DE\u6B63\u6587`, { code: "EMPTY" });
    }
    return { uid: Number(uid), raw, flags, size, internalDate };
  }
  destroy(error) {
    this.closed = true;
    if (this.socket) {
      this.socket.destroy();
    }
    this.failAll(error || new ImapError("\u8FDE\u63A5\u5DF2\u5173\u95ED", { code: "CLOSED" }));
  }
  async logout() {
    if (!this.socket || this.closed) {
      return;
    }
    try {
      await this.request("LOGOUT", 5e3);
    } catch (error) {
    }
    this.destroy();
  }
};

// node_modules/postal-mime/dist/esm/decode-strings.js
var textEncoder = new TextEncoder();
var isWsp = (c) => c === 32 || c === 9;
var base64Chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var base64Lookup = new Uint8Array(256);
for (let i = 0; i < base64Chars.length; i++) {
  base64Lookup[base64Chars.charCodeAt(i)] = i;
}
function decodeBase64(base64) {
  let len = base64.length;
  while (len > 0 && base64.charAt(len - 1) === "=") {
    len--;
  }
  if (len % 4 === 1) {
    len--;
  }
  const remainder = len % 4;
  const bufferLength = Math.floor(len / 4) * 3 + (remainder ? remainder - 1 : 0);
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const bytes = new Uint8Array(arrayBuffer);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    let encoded1 = base64Lookup[base64.charCodeAt(i)];
    let encoded2 = base64Lookup[base64.charCodeAt(i + 1)];
    let encoded3 = base64Lookup[base64.charCodeAt(i + 2)];
    let encoded4 = base64Lookup[base64.charCodeAt(i + 3)];
    bytes[p++] = encoded1 << 2 | encoded2 >> 4;
    if (p < bufferLength) {
      bytes[p++] = (encoded2 & 15) << 4 | encoded3 >> 2;
    }
    if (p < bufferLength) {
      bytes[p++] = (encoded3 & 3) << 6 | encoded4 & 63;
    }
  }
  return arrayBuffer;
}
var charsetAliases = /* @__PURE__ */ new Map([
  // Hebrew. The logical and explicit ordering variants share the iso-8859-8 index.
  ["iso88598i", "iso-8859-8"],
  ["iso88598e", "iso-8859-8"],
  // Japanese. WHATWG shift_jis is the Windows-31J index, so cp932 text decodes
  // identically, including the NEC and IBM extension rows.
  ["shiftjis", "shift_jis"],
  ["windows31j", "shift_jis"],
  ["mskanji", "shift_jis"],
  ["eucjp", "euc-jp"],
  // ISO-2022-JP, including the -1 / -2 supersets. Escape sequences outside plain
  // ISO-2022-JP (JIS X 0212, the non-Japanese G2 sets, and the SO/SI katakana shifts
  // cp50222 uses) decode to replacement characters, but the Japanese text around them
  // still comes out right.
  ["iso2022jp", "iso-2022-jp"],
  ["iso2022jp1", "iso-2022-jp"],
  ["iso2022jp2", "iso-2022-jp"],
  ["junet", "iso-2022-jp"],
  // Korean. The WHATWG euc-kr index is the extended cp949 / UHC index.
  ["euckr", "euc-kr"],
  ["uhc", "euc-kr"],
  // Thai.
  ["tis620", "windows-874"]
]);
var codePageAliases = /* @__PURE__ */ new Map([
  ["932", "shift_jis"],
  ["936", "gbk"],
  ["949", "euc-kr"],
  ["950", "big5"],
  ["874", "windows-874"],
  // Microsoft's EUC-JP and ISO-2022-JP variants. euc-jp and iso-2022-jp cover
  // everything they can express.
  ["51932", "euc-jp"],
  ["50220", "iso-2022-jp"],
  ["50221", "iso-2022-jp"],
  ["50222", "iso-2022-jp"]
]);
var codePagePattern = /^(?:cp|windows|ms|ibm)(\d+)$/;
function normalizeCharset(charset) {
  return charset.replace(/^(?:x-ms-|x-|cs)/, "").replace(/[\s._-]+/g, "");
}
var ENCODING_LABELS = new Set([
  // UTF-8
  "unicode-1-1-utf-8 unicode11utf8 unicode20utf8 utf-8 utf8 x-unicode20utf8",
  // IBM866
  "866 cp866 csibm866 ibm866",
  // ISO-8859-2
  "csisolatin2 iso-8859-2 iso-ir-101 iso8859-2 iso88592 iso_8859-2 iso_8859-2:1987 l2 latin2",
  // ISO-8859-3
  "csisolatin3 iso-8859-3 iso-ir-109 iso8859-3 iso88593 iso_8859-3 iso_8859-3:1988 l3 latin3",
  // ISO-8859-4
  "csisolatin4 iso-8859-4 iso-ir-110 iso8859-4 iso88594 iso_8859-4 iso_8859-4:1988 l4 latin4",
  // ISO-8859-5
  "csisolatincyrillic cyrillic iso-8859-5 iso-ir-144 iso8859-5 iso88595 iso_8859-5 iso_8859-5:1988",
  // ISO-8859-6
  "arabic asmo-708 csiso88596e csiso88596i csisolatinarabic ecma-114 iso-8859-6 iso-8859-6-e",
  "iso-8859-6-i iso-ir-127 iso8859-6 iso88596 iso_8859-6 iso_8859-6:1987",
  // ISO-8859-7
  "csisolatingreek ecma-118 elot_928 greek greek8 iso-8859-7 iso-ir-126 iso8859-7 iso88597 iso_8859-7",
  "iso_8859-7:1987 sun_eu_greek",
  // ISO-8859-8
  "csiso88598e csisolatinhebrew hebrew iso-8859-8 iso-8859-8-e iso-ir-138 iso8859-8 iso88598 iso_8859-8",
  "iso_8859-8:1988 visual",
  // ISO-8859-8-I
  "csiso88598i iso-8859-8-i logical",
  // ISO-8859-10
  "csisolatin6 iso-8859-10 iso-ir-157 iso8859-10 iso885910 l6 latin6",
  // ISO-8859-13
  "iso-8859-13 iso8859-13 iso885913",
  // ISO-8859-14
  "iso-8859-14 iso8859-14 iso885914",
  // ISO-8859-15
  "csisolatin9 iso-8859-15 iso8859-15 iso885915 iso_8859-15 l9",
  // ISO-8859-16
  "iso-8859-16",
  // KOI8-R
  "cskoi8r koi koi8 koi8-r koi8_r",
  // KOI8-U
  "koi8-ru koi8-u",
  // macintosh
  "csmacintosh mac macintosh x-mac-roman",
  // windows-874
  "dos-874 iso-8859-11 iso8859-11 iso885911 tis-620 windows-874",
  // windows-1250
  "cp1250 windows-1250 x-cp1250",
  // windows-1251
  "cp1251 windows-1251 x-cp1251",
  // windows-1252
  "ansi_x3.4-1968 ascii cp1252 cp819 csisolatin1 ibm819 iso-8859-1 iso-ir-100 iso8859-1 iso88591",
  "iso_8859-1 iso_8859-1:1987 l1 latin1 us-ascii windows-1252 x-cp1252",
  // windows-1253
  "cp1253 windows-1253 x-cp1253",
  // windows-1254
  "cp1254 csisolatin5 iso-8859-9 iso-ir-148 iso8859-9 iso88599 iso_8859-9 iso_8859-9:1989 l5 latin5",
  "windows-1254 x-cp1254",
  // windows-1255
  "cp1255 windows-1255 x-cp1255",
  // windows-1256
  "cp1256 windows-1256 x-cp1256",
  // windows-1257
  "cp1257 windows-1257 x-cp1257",
  // windows-1258
  "cp1258 windows-1258 x-cp1258",
  // x-mac-cyrillic
  "x-mac-cyrillic x-mac-ukrainian",
  // GBK
  "chinese csgb2312 csiso58gb231280 gb2312 gb_2312 gb_2312-80 gbk iso-ir-58 x-gbk",
  // gb18030
  "gb18030",
  // Big5
  "big5 big5-hkscs cn-big5 csbig5 x-x-big5",
  // EUC-JP
  "cseucpkdfmtjapanese euc-jp x-euc-jp",
  // ISO-2022-JP
  "csiso2022jp iso-2022-jp",
  // Shift_JIS
  "csshiftjis ms932 ms_kanji shift-jis shift_jis sjis windows-31j x-sjis",
  // EUC-KR
  "cseuckr csksc56011987 euc-kr iso-ir-149 korean ks_c_5601-1987 ks_c_5601-1989 ksc5601 ksc_5601",
  "windows-949",
  // replacement
  "csiso2022kr hz-gb-2312 iso-2022-cn iso-2022-cn-ext iso-2022-kr replacement",
  // x-user-defined
  "x-user-defined"
].join(" ").split(" "));
var REPLACEMENT_LABELS = /* @__PURE__ */ new Set([
  "csiso2022kr",
  "hz-gb-2312",
  "iso-2022-cn",
  "iso-2022-cn-ext",
  "iso-2022-kr",
  "replacement"
]);
var replacementDecoder = {
  encoding: "replacement",
  decode: (input) => input && input.byteLength ? "\uFFFD" : ""
};
var UTF16_LABELS = /* @__PURE__ */ new Map([
  ["utf-16", "utf-16"],
  ["utf16", "utf-16"],
  ["utf_16", "utf-16"],
  ["utf-16le", "utf-16le"],
  ["utf-16be", "utf-16be"]
]);
function resolveLabel(charset) {
  charset = (charset || "utf8").trim().toLowerCase();
  if (ENCODING_LABELS.has(charset)) {
    return charset;
  }
  const utf16 = UTF16_LABELS.get(charset);
  if (utf16) {
    return utf16;
  }
  const normalized = normalizeCharset(charset);
  const codePage = normalized.match(codePagePattern);
  const alias = codePage && codePageAliases.get(codePage[1]) || charsetAliases.get(normalized) || normalized;
  return ENCODING_LABELS.has(alias) ? alias : null;
}
var decoders = /* @__PURE__ */ new Map();
function tryDecoder(label) {
  if (REPLACEMENT_LABELS.has(label)) {
    return replacementDecoder;
  }
  let decoder = decoders.get(label);
  if (decoder === void 0) {
    decoder = null;
    try {
      decoder = new TextDecoder(label);
    } catch {
    }
    decoders.set(label, decoder);
  }
  return decoder;
}
var utf8Decoder = new TextDecoder();
function findDecoder(charset) {
  const label = resolveLabel(charset);
  return label ? tryDecoder(label) : null;
}
function getDecoder(charset) {
  return findDecoder(charset) || tryDecoder("windows-1252") || utf8Decoder;
}
var UTF16_ENCODINGS = /* @__PURE__ */ new Set(["utf-16le", "utf-16be"]);
var UTF16_UNORDERED_LABELS = /* @__PURE__ */ new Set(["utf-16"]);
function bomByteOrder(bytes) {
  if (bytes[0] === 254 && bytes[1] === 255) {
    return "utf-16be";
  }
  if (bytes[0] === 255 && bytes[1] === 254) {
    return "utf-16le";
  }
  return null;
}
function isUtf8(bytes) {
  for (let i = 0; i < bytes.length; ) {
    const lead = bytes[i];
    if (lead < 128) {
      i++;
      continue;
    }
    let count;
    if (lead >= 194 && lead <= 223) {
      count = 1;
    } else if (lead >= 224 && lead <= 239) {
      count = 2;
    } else if (lead >= 240 && lead <= 244) {
      count = 3;
    } else {
      return false;
    }
    if (i + count >= bytes.length) {
      return false;
    }
    const second = bytes[i + 1];
    const min = lead === 224 ? 160 : lead === 240 ? 144 : 128;
    const max = lead === 237 ? 159 : lead === 244 ? 143 : 191;
    if (second < min || second > max) {
      return false;
    }
    for (let k = 2; k <= count; k++) {
      if ((bytes[i + k] & 192) !== 128) {
        return false;
      }
    }
    i += count + 1;
  }
  return true;
}
function decodeUtf8OrWindows1252(bytes, utf8 = utf8Decoder) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return isUtf8(view) ? utf8.decode(view) : getDecoder("windows-1252").decode(view);
}
function decodeCharset(bytes, charset) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const label = resolveLabel(charset);
  let decoder = label ? tryDecoder(label) : null;
  if (label && UTF16_UNORDERED_LABELS.has(label)) {
    const order = bomByteOrder(view);
    decoder = order && tryDecoder(order) || decoder;
  }
  return decoder ? decoder.decode(view) : decodeUtf8OrWindows1252(view);
}
var META_PRESCAN_BYTES = 1024;
var CHARSET_ATTRIBUTE = /charset\s*=\s*["']?\s*([^\s"';>]+)/;
function sniffHtmlCharset(bytes) {
  const head = utf8Decoder.decode(bytes.subarray(0, META_PRESCAN_BYTES)).toLowerCase();
  let pos = 0;
  while ((pos = head.indexOf("<meta", pos)) >= 0) {
    let end = head.indexOf(">", pos);
    if (end < 0) {
      end = head.length;
    }
    const match2 = CHARSET_ATTRIBUTE.exec(head.slice(pos, end));
    if (match2) {
      return match2[1];
    }
    pos = end;
  }
  return null;
}
function decodeText(bytes, charset, html2) {
  const view = new Uint8Array(bytes);
  if (charset) {
    return decodeCharset(view, charset);
  }
  const sniffed = html2 ? sniffHtmlCharset(view) : null;
  const decoder = sniffed ? findDecoder(sniffed) : null;
  if (!decoder || UTF16_ENCODINGS.has(decoder.encoding)) {
    return decodeUtf8OrWindows1252(view);
  }
  return (decoder.encoding === "x-user-defined" ? getDecoder("windows-1252") : decoder).decode(view);
}
async function blobToArrayBuffer(blob) {
  if ("arrayBuffer" in blob) {
    return await blob.arrayBuffer();
  }
  const fr = new FileReader();
  return new Promise((resolve, reject) => {
    fr.onload = () => {
      resolve(fr.result);
    };
    fr.onerror = () => {
      reject(fr.error);
    };
    fr.readAsArrayBuffer(blob);
  });
}
function hexNibble(c) {
  if (c >= 48 && c <= 57) {
    return c - 48;
  }
  if (c >= 97 && c <= 102) {
    return c - 97 + 10;
  }
  if (c >= 65 && c <= 70) {
    return c - 65 + 10;
  }
  return -1;
}
function foldLineBreaks(str) {
  return str.replace(/[\r\n]+/g, " ");
}
function decodeWord(charset, encoding, str) {
  let splitPos = charset.indexOf("*");
  if (splitPos >= 0) {
    charset = charset.slice(0, splitPos);
  }
  encoding = encoding.toUpperCase();
  let byteStr;
  if (encoding === "Q") {
    str = str.replace(/=\s+([0-9a-fA-F])/g, "=$1").replace(/[_\s]/g, " ");
    let buf = textEncoder.encode(str);
    let encodedBytes = [];
    for (let i = 0, len = buf.length; i < len; i++) {
      let c = buf[i];
      if (i <= len - 2 && c === 61) {
        let high = hexNibble(buf[i + 1]);
        let low = hexNibble(buf[i + 2]);
        if (high >= 0 && low >= 0) {
          encodedBytes.push(high << 4 | low);
          i += 2;
          continue;
        }
      }
      encodedBytes.push(c);
    }
    byteStr = new ArrayBuffer(encodedBytes.length);
    let dataView = new DataView(byteStr);
    for (let i = 0, len = encodedBytes.length; i < len; i++) {
      dataView.setUint8(i, encodedBytes[i]);
    }
  } else if (encoding === "B") {
    byteStr = decodeBase64(str.replace(/[^a-zA-Z0-9\+\/=]+/g, ""));
  } else {
    byteStr = textEncoder.encode(str);
  }
  return foldLineBreaks(decodeCharset(byteStr, charset));
}
var ENCODED_WORD_PATTERN = "=\\?([^?\\s]+)\\?([QqBb])\\?([^?]*)\\?=";
var ENCODED_WORD_REGEX = new RegExp(ENCODED_WORD_PATTERN, "g");
var WORD_SEPARATOR_REGEX = /^[ \t\r\n]+$/;
var ENCODED_WORDS_ONLY_REGEX = new RegExp(`^(?:${ENCODED_WORD_PATTERN}\\s*)+$`);
function isEncodedWordsOnly(str) {
  return ENCODED_WORDS_ONLY_REGEX.test(str);
}
function splitEncodedWords(str) {
  const tokens = [];
  ENCODED_WORD_REGEX.lastIndex = 0;
  let pos = 0;
  let match2;
  while (match2 = ENCODED_WORD_REGEX.exec(str)) {
    if (match2.index > pos) {
      tokens.push({ text: str.substring(pos, match2.index) });
    }
    tokens.push({ charset: match2[1], encoding: match2[2], encodedText: match2[3] });
    pos = match2.index + match2[0].length;
  }
  if (pos < str.length) {
    tokens.push({ text: str.substring(pos) });
  }
  return tokens;
}
function canJoinWords(left, right) {
  const encoding = left.encoding.toUpperCase();
  if (left.charset !== right.charset || encoding !== right.encoding.toUpperCase()) {
    return false;
  }
  if (encoding === "B") {
    return left.encodedText.length % 4 === 0 && !left.padded;
  }
  return true;
}
function renderTokens(tokens, joinWords) {
  let result = "";
  let pending = null;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.text !== void 0) {
      const nextToken = tokens[i + 1];
      if (pending && nextToken && nextToken.text === void 0 && WORD_SEPARATOR_REGEX.test(token.text)) {
        continue;
      }
      if (pending) {
        result += decodeWord(pending.charset, pending.encoding, pending.encodedText);
        pending = null;
      }
      result += token.text;
      continue;
    }
    if (pending && joinWords && canJoinWords(pending, token)) {
      pending.encodedText += token.encodedText;
      pending.padded = token.encodedText.endsWith("=");
      continue;
    }
    if (pending) {
      result += decodeWord(pending.charset, pending.encoding, pending.encodedText);
    }
    pending = {
      charset: token.charset,
      encoding: token.encoding,
      encodedText: token.encodedText,
      padded: token.encodedText.endsWith("=")
    };
  }
  if (pending) {
    result += decodeWord(pending.charset, pending.encoding, pending.encodedText);
  }
  return result;
}
function decodeWords(str) {
  const tokens = splitEncodedWords((str || "").toString());
  const result = renderTokens(tokens, true);
  return result.indexOf("\uFFFD") < 0 ? result : renderTokens(tokens, false);
}
function decodeURIComponentWithCharset(encodedStr, charset) {
  charset = charset || "utf-8";
  let encodedBytes = [];
  for (let i = 0; i < encodedStr.length; i++) {
    let c = encodedStr.charAt(i);
    const high = c === "%" ? hexNibble(encodedStr.charCodeAt(i + 1)) : -1;
    const low = high >= 0 ? hexNibble(encodedStr.charCodeAt(i + 2)) : -1;
    if (low >= 0) {
      encodedBytes.push(high << 4 | low);
      i += 2;
    } else if (c.charCodeAt(0) > 126) {
      const bytes = textEncoder.encode(c);
      for (let j = 0; j < bytes.length; j++) {
        encodedBytes.push(bytes[j]);
      }
    } else {
      encodedBytes.push(c.charCodeAt(0));
    }
  }
  const byteStr = new ArrayBuffer(encodedBytes.length);
  const dataView = new DataView(byteStr);
  for (let i = 0, len = encodedBytes.length; i < len; i++) {
    dataView.setUint8(i, encodedBytes[i]);
  }
  return decodeCharset(byteStr, charset);
}
function decodeParameterValueContinuations(header) {
  let paramKeys = /* @__PURE__ */ new Map();
  Object.keys(header.params).forEach((key) => {
    let match2 = key.match(/\*((\d+)\*?)?$/);
    if (!match2) {
      return;
    }
    let actualKey = key.slice(0, match2.index).toLowerCase();
    let nr = Number(match2[2]) || 0;
    let paramVal = paramKeys.get(actualKey);
    if (!paramVal) {
      paramVal = {
        charset: null,
        values: []
      };
      paramKeys.set(actualKey, paramVal);
    }
    let value = header.params[key];
    let encoded = match2[0].charAt(match2[0].length - 1) === "*";
    if (nr === 0 && encoded && (match2 = value.match(/^([^']*)'[^']*'(.*)$/))) {
      paramVal.charset = match2[1] || "utf-8";
      value = match2[2];
    }
    paramVal.values.push({ nr, value, encoded });
    delete header.params[key];
  });
  paramKeys.forEach((paramVal, key) => {
    if (Object.prototype.hasOwnProperty.call(header.params, key)) {
      return;
    }
    let result = "";
    let pending = "";
    for (let part of paramVal.values.sort((a, b) => a.nr - b.nr)) {
      if (part.encoded) {
        pending += part.value;
        continue;
      }
      if (pending) {
        result += decodeURIComponentWithCharset(pending, paramVal.charset);
        pending = "";
      }
      result += part.value;
    }
    if (pending) {
      result += decodeURIComponentWithCharset(pending, paramVal.charset);
    }
    header.params[key] = result;
  });
}

// node_modules/postal-mime/dist/esm/pass-through-decoder.js
var PassThroughDecoder = class {
  constructor() {
    this.chunks = [];
    this.runBuffer = null;
    this.runStart = 0;
    this.runEnd = 0;
    this.pendingLineBreak = null;
  }
  // Whether the bytes sit in the run's buffer right at the end of the run
  continuesRun(bytes) {
    return bytes.buffer === this.runBuffer && bytes.byteOffset === this.runEnd;
  }
  flushRun() {
    if (this.runBuffer && this.runEnd > this.runStart) {
      this.chunks.push(new Uint8Array(this.runBuffer, this.runStart, this.runEnd - this.runStart));
    }
    this.runBuffer = null;
  }
  update(line, lineBreak) {
    const pending = this.pendingLineBreak;
    if (pending && this.continuesRun(pending) && line.buffer === this.runBuffer && line.byteOffset === this.runEnd + pending.byteLength) {
      this.runEnd = line.byteOffset + line.byteLength;
    } else {
      this.flushRun();
      if (pending) {
        this.chunks.push(pending);
      }
      this.runBuffer = line.buffer;
      this.runStart = line.byteOffset;
      this.runEnd = line.byteOffset + line.byteLength;
    }
    this.pendingLineBreak = lineBreak;
  }
  // A part ended by the end of the message has no boundary to own its final line
  // break, so there it stays content
  finalize(boundaryEnded = false) {
    const pending = this.pendingLineBreak;
    if (!boundaryEnded && pending) {
      if (this.continuesRun(pending)) {
        this.runEnd += pending.byteLength;
      } else {
        this.flushRun();
        this.chunks.push(pending);
      }
    }
    this.flushRun();
    return blobToArrayBuffer(new Blob(this.chunks, { type: "application/octet-stream" }));
  }
};

// node_modules/postal-mime/dist/esm/chunk-writer.js
var ChunkWriter = class {
  constructor(maxChunkSize = 100 * 1024) {
    this.maxChunkSize = maxChunkSize;
    this.buffer = null;
    this.bufferPos = 0;
    this.chunks = [];
  }
  writeByte(byte) {
    if (!this.buffer || this.bufferPos >= this.buffer.length) {
      this.flush();
      this.buffer ??= new Uint8Array(this.maxChunkSize);
    }
    this.buffer[this.bufferPos++] = byte;
  }
  // Copied in runs rather than a byte at a time
  writeBytes(bytes, start = 0, end = bytes.length) {
    while (start < end) {
      if (!this.buffer || this.bufferPos >= this.buffer.length) {
        this.flush();
        this.buffer ??= new Uint8Array(this.maxChunkSize);
      }
      const count = Math.min(end - start, this.buffer.length - this.bufferPos);
      this.buffer.set(bytes.subarray(start, start + count), this.bufferPos);
      this.bufferPos += count;
      start += count;
    }
  }
  /**
   * Keeps a buffer the caller hands over and will not touch again. A large one is kept as
   * a chunk of its own instead of being copied, a small one is copied like any other write.
   */
  append(bytes) {
    if (bytes.length >= this.maxChunkSize / 2) {
      this.flush();
      this.chunks.push(bytes);
    } else {
      this.writeBytes(bytes);
    }
  }
  flush() {
    if (this.buffer && this.bufferPos) {
      this.chunks.push(this.buffer.slice(0, this.bufferPos));
      this.bufferPos = 0;
    }
  }
  finalize() {
    this.flush();
    return blobToArrayBuffer(new Blob(this.chunks, { type: "application/octet-stream" }));
  }
};

// node_modules/postal-mime/dist/esm/base64-decoder.js
var Base64Decoder = class {
  constructor(opts) {
    opts = opts || {};
    this.decoder = opts.decoder || new TextDecoder();
    this.maxChunkSize = 100 * 1024;
    this.output = new ChunkWriter();
    this.remainder = "";
  }
  pushChunk(base64Str) {
    if (base64Str.length) {
      this.output.append(new Uint8Array(decodeBase64(base64Str)));
    }
  }
  flushRemainder() {
    this.pushChunk(this.remainder);
    this.remainder = "";
  }
  update(buffer) {
    let str = this.decoder.decode(buffer).replace(/[^a-zA-Z0-9+/=]+/g, "");
    let start = 0;
    let end;
    while ((end = str.indexOf("=", start)) >= 0) {
      this.remainder += str.substring(start, end);
      this.flushRemainder();
      start = end + 1;
    }
    this.remainder += str.substring(start);
    if (this.remainder.length >= this.maxChunkSize) {
      const alignedLength = Math.floor(this.remainder.length / 4) * 4;
      this.pushChunk(this.remainder.substring(0, alignedLength));
      this.remainder = this.remainder.substring(alignedLength);
    }
  }
  finalize() {
    this.flushRemainder();
    return this.output.finalize();
  }
};

// node_modules/postal-mime/dist/esm/qp-decoder.js
var CHR_EQUALS = 61;
var QPDecoder = class {
  constructor() {
    this.output = new ChunkWriter();
    this.pendingLineBreak = null;
  }
  writeLineBreak() {
    if (this.pendingLineBreak) {
      this.output.writeBytes(this.pendingLineBreak);
    }
  }
  // Quoted-printable source is 7 bit by definition, so it is decoded byte by byte and
  // the result is handed on as bytes. Running the body charset over the encoded source
  // instead corrupted every part whose charset was not ASCII compatible: the same
  // content that decoded correctly in base64 came out as mojibake in quoted-printable.
  //
  // As in PassThroughDecoder, a hard line break is only written once the next line
  // arrives, so the CRLF that belongs to a following boundary is not decoded as content,
  // and the break written is the one the line came with.
  update(line, lineBreak) {
    this.writeLineBreak();
    let len = line.length;
    while (len > 0 && isWsp(line[len - 1])) {
      len--;
    }
    const softBreak = len > 0 && line[len - 1] === CHR_EQUALS;
    if (softBreak) {
      len--;
    }
    let literalStart = 0;
    for (let i = 0; i < len; i++) {
      if (line[i] !== CHR_EQUALS || i + 2 >= len) {
        continue;
      }
      const high = hexNibble(line[i + 1]);
      const low = hexNibble(line[i + 2]);
      if (high < 0 || low < 0) {
        continue;
      }
      this.output.writeBytes(line, literalStart, i);
      this.output.writeByte(high << 4 | low);
      i += 2;
      literalStart = i + 1;
    }
    this.output.writeBytes(line, literalStart, len);
    this.pendingLineBreak = softBreak ? null : lineBreak;
  }
  // see PassThroughDecoder.finalize
  finalize(boundaryEnded = false) {
    if (!boundaryEnded) {
      this.writeLineBreak();
    }
    return this.output.finalize();
  }
};

// node_modules/postal-mime/dist/esm/errors.js
var ERROR_TYPES = {
  EINVALIDOPTION: TypeError,
  EINVALIDINPUT: TypeError,
  EPARSERREUSED: Error,
  EMAXNESTINGDEPTH: Error,
  EMAXHEADERSIZE: Error,
  EMAXPARTCOUNT: Error,
  EMAXFORWARDEDADDRESSES: Error
};
function createError(code, message) {
  const error = new ERROR_TYPES[code](message);
  error.code = code;
  return error;
}

// node_modules/postal-mime/dist/esm/mime-node.js
var headerDecoder = new TextDecoder("utf-8", { ignoreBOM: true });
var FLOWED_JOIN_INTERVAL = 4096;
var HEADER_LINE_MIN_COST = 64;
var trimWsp = (str) => {
  let start = 0;
  let end = str.length;
  while (start < end && isWsp(str.charCodeAt(start))) {
    start++;
  }
  while (end > start && isWsp(str.charCodeAt(end - 1))) {
    end--;
  }
  return str.slice(start, end);
};
var FIELD_START = /^(?:From |[!-9;-~]*[ \t]*:)/;
var CONTENT_HEADERS = /* @__PURE__ */ new Set([
  "content-type",
  "content-transfer-encoding",
  "content-disposition",
  "content-id",
  "content-description"
]);
var MimeNode = class {
  constructor(options) {
    this.options = options;
    this.postalMime = options.postalMime;
    const limits = this.postalMime.limits;
    this.postalMime.counters.partCount++;
    if (this.postalMime.counters.partCount > limits.maxPartCount) {
      throw createError("EMAXPARTCOUNT", `Maximum MIME part count of ${limits.maxPartCount} parts exceeded`);
    }
    this.childNodes = [];
    this.finalizedChildCount = 0;
    if (options.parentNode) {
      this.parentNode = options.parentNode;
      this.depth = this.parentNode.depth + 1;
      if (this.depth > limits.maxNestingDepth) {
        throw createError("EMAXNESTINGDEPTH", `Maximum MIME nesting depth of ${limits.maxNestingDepth} levels exceeded`);
      }
      options.parentNode.childNodes.push(this);
    } else {
      this.depth = 0;
    }
    this.state = "header";
    this.headerLines = [];
    const parentMultipartType = options.parentMultipartType || null;
    const defaultContentType = parentMultipartType === "digest" ? "message/rfc822" : "text/plain";
    this.contentType = {
      value: defaultContentType,
      parsed: { value: defaultContentType, params: {} },
      multipart: false
    };
    this.contentTransferEncoding = {
      value: "8bit",
      encoding: ""
    };
    this.contentDisposition = {
      value: "",
      parsed: { value: "", params: {} }
    };
    this.headers = [];
    this.rawHeaderLines = [];
    this.contentDecoder = null;
    this.content = null;
  }
  // `transferEncoding` is the lowercased token of the header, see processHeaders. It is
  // matched whole: `x-base64` or `7bit-base64` is no encoding Python or mailparser
  // decode, and decoding it here rendered as markup a body every other reader keeps as
  // inert base64
  setupContentDecoder(transferEncoding) {
    if (transferEncoding === "base64") {
      this.contentDecoder = new Base64Decoder();
    } else if (transferEncoding === "quoted-printable") {
      this.contentDecoder = new QPDecoder();
    } else {
      this.contentDecoder = new PassThroughDecoder();
    }
  }
  // `boundaryEnded` tells that the part was ended by a multipart boundary, which owns
  // the line break after the last line of the part (RFC 2046 5.1.1)
  async finalize(boundaryEnded = false) {
    if (this.state === "finished") {
      return;
    }
    if (this.state === "header") {
      this.endHeaders();
    }
    this.postalMime.boundaries.remove(this);
    await this.finalizeChildNodes(boundaryEnded);
    this.content = this.contentDecoder ? await this.contentDecoder.finalize(boundaryEnded) : null;
    this.contentDecoder = null;
    this.state = "finished";
  }
  async finalizeChildNodes(boundaryEnded = false) {
    while (this.finalizedChildCount < this.childNodes.length) {
      await this.childNodes[this.finalizedChildCount++].finalize(boundaryEnded);
    }
  }
  // Strip RFC 822 comments (parenthesized text) from structured header values.
  //
  // Inside an unquoted parameter value a parenthesis that continues the current token is
  // content, because `filename=Invoice(1).pdf` is a filename and not a token followed by
  // a comment, and deleting the parens silently renames the attachment.
  stripComments(str) {
    let result = "";
    let depth = 0;
    let escaped = false;
    let inQuote = false;
    let commentStart = -1;
    let inParameterValue = false;
    let runStart = 0;
    const drop = (i) => {
      result += str.slice(runStart, i);
      runStart = i + 1;
    };
    let keptAny = false;
    let endsWithWsp = false;
    const keep = (i) => {
      keptAny = true;
      endsWithWsp = isWsp(str.charCodeAt(i));
    };
    const opensComment = () => !inParameterValue || !keptAny || endsWithWsp;
    for (let i = 0; i < str.length; i++) {
      const chr = str.charAt(i);
      if (escaped) {
        escaped = false;
      } else if (chr === "\\") {
        escaped = true;
      } else if (chr === '"' && depth === 0) {
        inQuote = !inQuote;
      } else if (!inQuote) {
        if (chr === "(" && opensComment()) {
          if (depth === 0) {
            commentStart = i;
          }
          depth++;
          drop(i);
          continue;
        }
        if (chr === ")" && depth > 0) {
          depth--;
          drop(i);
          continue;
        }
        if (depth === 0) {
          if (chr === "=") {
            inParameterValue = true;
          } else if (chr === ";") {
            inParameterValue = false;
          }
        }
      }
      if (depth === 0) {
        keep(i);
      } else {
        drop(i);
      }
    }
    if (depth === 0) {
      return result + str.slice(runStart);
    }
    return str.indexOf(";", commentStart) < 0 ? result + str.slice(runStart) : str;
  }
  parseStructuredHeader(str) {
    str = this.stripComments(str);
    let response = {
      value: "",
      params: {}
    };
    let key = false;
    let value = "";
    let stage = "value";
    let pendingSpace = "";
    let quoteClosed = false;
    let quote = false;
    let escaped = false;
    let chr;
    const flushSpace = () => {
      if (value.length) {
        value += pendingSpace;
      }
      pendingSpace = "";
    };
    let runStart = -1;
    const closeRun = (end) => {
      if (runStart >= 0) {
        value += str.slice(runStart, end);
        runStart = -1;
      }
    };
    const addChr = (i) => {
      if (runStart < 0) {
        flushSpace();
        runStart = i;
      }
    };
    const takeValue = () => {
      const result = value;
      value = "";
      pendingSpace = "";
      quoteClosed = false;
      return result;
    };
    const storeParam = (name, result) => {
      if (name && !Object.prototype.hasOwnProperty.call(response.params, name)) {
        response.params[name] = result;
      }
    };
    const storeValue = () => {
      const result = takeValue();
      if (key === false) {
        response.value = result;
      } else {
        storeParam(key, result);
      }
    };
    const storeEmptyKey = () => {
      storeParam(takeValue().trim().toLowerCase(), "");
    };
    for (let i = 0, len = str.length; i < len; i++) {
      chr = str.charAt(i);
      switch (stage) {
        case "key":
          if (chr === "=") {
            closeRun(i);
            key = takeValue().trim().toLowerCase();
            stage = "value";
            break;
          }
          if (chr === ";") {
            closeRun(i);
            storeEmptyKey();
            break;
          }
          if (runStart < 0) {
            runStart = i;
          }
          break;
        case "value":
          if (quoteClosed && chr !== ";") {
            escaped = false;
            break;
          }
          if (escaped) {
            addChr(i);
          } else if (quote && chr === "\\") {
            closeRun(i);
            escaped = true;
            continue;
          } else if (quote && chr === quote) {
            closeRun(i);
            quote = false;
            quoteClosed = true;
          } else if (!quote && chr === '"') {
            closeRun(i);
            quote = chr;
            flushSpace();
          } else if (!quote && chr === ";") {
            closeRun(i);
            storeValue();
            stage = "key";
          } else if (!quote && (chr === " " || chr === "	")) {
            closeRun(i);
            pendingSpace += chr;
          } else {
            addChr(i);
          }
          escaped = false;
          break;
      }
    }
    closeRun(str.length);
    if (stage === "value") {
      storeValue();
    } else {
      storeEmptyKey();
    }
    if (response.value) {
      response.value = response.value.toLowerCase();
    }
    decodeParameterValueContinuations(response);
    return response;
  }
  // Unfolds format=flowed text (RFC 3676 4.1). A line is read as its quote marks, one
  // space of stuffing and its content, in that order, and a line whose content ends in a
  // space is flowed: the next line of the same quote depth continues its paragraph. The
  // paragraph ends at a fixed line, at a change of quote depth and at the signature
  // separator, which is neither flowed nor fixed. Joining a quoted paragraph used to
  // leave the quote marks of the continuation lines inside the text, so a quoted reply
  // read `> one > two` instead of `> one two`.
  //
  // The quote marks and stuffing of the first line of a paragraph are kept as they were
  // written, so a fixed quoted line comes out exactly as it went in. An unquoted stuffed
  // line loses its stuffing, which is all the stuffing is for.
  decodeFlowedText(str, delSp) {
    const chunks = [];
    let parts = [];
    let flowed = false;
    let depth = 0;
    for (let lineStart = 0; lineStart <= str.length; ) {
      let lineEnd = str.indexOf("\n", lineStart);
      if (lineEnd < 0) {
        lineEnd = str.length;
      }
      const line = str.slice(lineStart, lineEnd);
      let quoteDepth = 0;
      while (line.charCodeAt(quoteDepth) === 62) {
        quoteDepth++;
      }
      const contentStart = line.charCodeAt(quoteDepth) === 32 ? quoteDepth + 1 : quoteDepth;
      const content = line.slice(contentStart);
      const isSignature = content === "-- ";
      if (flowed && quoteDepth === depth && !isSignature) {
        if (delSp) {
          const last = parts[parts.length - 1];
          parts[parts.length - 1] = last.slice(0, -1);
        }
        parts.push(content);
      } else {
        if (lineStart) {
          parts.push("\n");
        }
        parts.push(quoteDepth ? line : content);
      }
      flowed = !isSignature && content.endsWith(" ");
      depth = quoteDepth;
      if (parts.length >= FLOWED_JOIN_INTERVAL) {
        const last = parts.pop();
        chunks.push(parts.join(""));
        parts = [last];
      }
      lineStart = lineEnd + 1;
    }
    chunks.push(parts.join(""));
    return chunks.join("");
  }
  getTextContent() {
    if (!this.content) {
      return "";
    }
    let str = decodeText(this.content, this.contentType.parsed.params.charset, this.contentType.parsed.value === "text/html").replace(/\r\n/g, "\n");
    if (this.contentType.parsed.value === "text/plain" && /^flowed$/i.test(this.contentType.parsed.params.format)) {
      str = this.decodeFlowedText(str, /^yes$/i.test(this.contentType.parsed.params.delsp));
    }
    return str;
  }
  processHeaders() {
    let foldedLines = [];
    for (let line of this.headerLines) {
      if (foldedLines.length && /^[ \t]/.test(line)) {
        foldedLines[foldedLines.length - 1].push(line);
      } else {
        foldedLines.push([line]);
      }
    }
    let seenContentHeaders = /* @__PURE__ */ new Set();
    for (let parts of foldedLines) {
      let rawLine = parts.join("\n");
      let sep = rawLine.indexOf(":");
      let rawKey = sep < 0 ? rawLine : rawLine.slice(0, sep);
      this.rawHeaderLines.push({
        key: rawKey.toLowerCase(),
        line: rawLine
      });
      let unfoldedLine = parts.join("");
      sep = unfoldedLine.indexOf(":");
      let key = sep < 0 ? unfoldedLine : unfoldedLine.slice(0, sep);
      let value = sep < 0 ? "" : trimWsp(foldLineBreaks(unfoldedLine.slice(sep + 1)));
      this.headers.push({ key: key.toLowerCase(), originalKey: key, value });
      const lowerKey = key.toLowerCase();
      if (CONTENT_HEADERS.has(lowerKey) && !seenContentHeaders.has(lowerKey)) {
        seenContentHeaders.add(lowerKey);
        switch (lowerKey) {
          case "content-type":
            this.contentType.value = value;
            break;
          case "content-transfer-encoding":
            this.contentTransferEncoding.value = value;
            break;
          case "content-disposition":
            this.contentDisposition.value = value;
            break;
          case "content-id":
            this.contentId = value;
            break;
          case "content-description":
            this.contentDescription = value;
            break;
        }
      }
    }
    this.contentType.parsed = this.parseStructuredHeader(this.contentType.value);
    this.contentType.multipart = /^multipart\//i.test(this.contentType.parsed.value) ? this.contentType.parsed.value.slice(this.contentType.parsed.value.indexOf("/") + 1) : false;
    let boundary = this.contentType.multipart ? (this.contentType.parsed.params.boundary || "").trimEnd() : "";
    if (/[^\x00-\x7f]/.test(boundary)) {
      boundary = "";
    }
    if (this.contentType.multipart && !boundary) {
      this.contentType.parsed.value = "text/plain";
      this.contentType.multipart = false;
    }
    if (this.contentType.multipart) {
      this.postalMime.boundaries.push(boundary, this);
    }
    this.contentDisposition.parsed = this.parseStructuredHeader(this.contentDisposition.value);
    const disposition = this.contentDisposition.parsed.value;
    const dispositionEnd = disposition.search(/[ \t]/);
    if (dispositionEnd >= 0) {
      this.contentDisposition.parsed.value = disposition.slice(0, dispositionEnd);
    }
    this.contentTransferEncoding.encoding = (this.stripComments(this.contentTransferEncoding.value).toLowerCase().match(/^[ \t]*([\w-]+)/) || ["", ""])[1];
    this.setupContentDecoder(this.contentTransferEncoding.encoding);
    this.headerLines = [];
  }
  // Ends the header section and sets up the body
  endHeaders() {
    this.state = "body";
    this.processHeaders();
  }
  // Returns true when the line was not consumed: the headers ended with the line before
  // it, and the parser has to read it again, since the boundary this part declares was
  // not known yet when the line was checked for one
  feed(line, lineBreak) {
    switch (this.state) {
      case "header": {
        if (!line.length) {
          this.endHeaders();
          return false;
        }
        this.postalMime.counters.headerSize += Math.max(line.length, HEADER_LINE_MIN_COST);
        const maxHeadersSize = this.postalMime.limits.maxHeadersSize;
        if (this.postalMime.counters.headerSize > maxHeadersSize) {
          throw createError("EMAXHEADERSIZE", `Maximum header size of ${maxHeadersSize} bytes exceeded`);
        }
        const text2 = decodeUtf8OrWindows1252(line, headerDecoder);
        if (!isWsp(line[0]) && !FIELD_START.test(text2)) {
          this.endHeaders();
          return true;
        }
        this.headerLines.push(text2);
        break;
      }
      case "body":
        if (this.contentDecoder) {
          this.contentDecoder.update(line, lineBreak);
        }
        break;
    }
    return false;
  }
};

// node_modules/postal-mime/dist/esm/boundary-stack.js
var keyDecoder = new TextDecoder("utf-8", { ignoreBOM: true });
var BoundaryStack = class {
  constructor() {
    this.byValue = /* @__PURE__ */ new Map();
    this.byNode = /* @__PURE__ */ new Map();
    this.lengths = /* @__PURE__ */ new Map();
    this.nextOrder = 0;
  }
  get size() {
    return this.byNode.size;
  }
  /** Registers the boundary of a multipart node, which must be ASCII and not end in whitespace */
  push(value, node) {
    const boundary = { value, node, order: this.nextOrder++ };
    const list = this.byValue.get(value);
    if (list) {
      list.push(boundary);
    } else {
      this.byValue.set(value, [boundary]);
    }
    this.byNode.set(node, boundary);
    this.lengths.set(value.length, (this.lengths.get(value.length) || 0) + 1);
  }
  /** Removes the boundary of a node, if it registered one */
  remove(node) {
    const boundary = this.byNode.get(node);
    if (!boundary) {
      return;
    }
    this.byNode.delete(node);
    const list = this.byValue.get(boundary.value);
    if (list.length === 1) {
      this.byValue.delete(boundary.value);
    } else {
      list.splice(list.indexOf(boundary), 1);
    }
    const count = this.lengths.get(boundary.value.length) - 1;
    if (count) {
      this.lengths.set(boundary.value.length, count);
    } else {
      this.lengths.delete(boundary.value.length);
    }
  }
  /**
   * Finds the boundary a line delimits or terminates: `--` and the boundary, optionally
   * `--`, then optional whitespace (RFC 2046 5.1.1). When the line matches more than one
   * open boundary, the outermost wins: a boundary may not appear inside the parts it
   * delimits, and when a nested multipart declares the boundary of an ancestor anyway, or
   * one that the ancestor's terminator matches, the ancestor's delimiter is the one every
   * other parser reads the line as. Reading it as the nested one instead gave the nested
   * multipart parts, and an attachment after the ancestor's terminator, that Python and
   * Go leave in the epilogue.
   */
  match(line) {
    if (!this.byNode.size || line.length <= 2 || line[0] !== 45 || line[1] !== 45) {
      return null;
    }
    let end = line.length;
    while (end > 2 && isWsp(line[end - 1])) {
      end--;
    }
    const delimiter = this.find(line, end);
    const terminator = end - 2 >= 2 && line[end - 1] === 45 && line[end - 2] === 45 ? this.find(line, end - 2) : null;
    if (terminator && (!delimiter || terminator.order < delimiter.order)) {
      return { node: terminator.node, isTerminator: true };
    }
    return delimiter ? { node: delimiter.node, isTerminator: false } : null;
  }
  // the outermost open boundary equal to line[2..end]
  find(line, end) {
    if (!this.lengths.has(end - 2)) {
      return null;
    }
    const list = this.byValue.get(keyDecoder.decode(line.subarray(2, end)));
    return list ? list[0] : null;
  }
};

// node_modules/postal-mime/dist/esm/html-entities.js
var htmlEntities = {
  "&AElig": "\xC6",
  "&AElig;": "\xC6",
  "&AMP": "&",
  "&AMP;": "&",
  "&Aacute": "\xC1",
  "&Aacute;": "\xC1",
  "&Abreve;": "\u0102",
  "&Acirc": "\xC2",
  "&Acirc;": "\xC2",
  "&Acy;": "\u0410",
  "&Afr;": "\u{1D504}",
  "&Agrave": "\xC0",
  "&Agrave;": "\xC0",
  "&Alpha;": "\u0391",
  "&Amacr;": "\u0100",
  "&And;": "\u2A53",
  "&Aogon;": "\u0104",
  "&Aopf;": "\u{1D538}",
  "&ApplyFunction;": "\u2061",
  "&Aring": "\xC5",
  "&Aring;": "\xC5",
  "&Ascr;": "\u{1D49C}",
  "&Assign;": "\u2254",
  "&Atilde": "\xC3",
  "&Atilde;": "\xC3",
  "&Auml": "\xC4",
  "&Auml;": "\xC4",
  "&Backslash;": "\u2216",
  "&Barv;": "\u2AE7",
  "&Barwed;": "\u2306",
  "&Bcy;": "\u0411",
  "&Because;": "\u2235",
  "&Bernoullis;": "\u212C",
  "&Beta;": "\u0392",
  "&Bfr;": "\u{1D505}",
  "&Bopf;": "\u{1D539}",
  "&Breve;": "\u02D8",
  "&Bscr;": "\u212C",
  "&Bumpeq;": "\u224E",
  "&CHcy;": "\u0427",
  "&COPY": "\xA9",
  "&COPY;": "\xA9",
  "&Cacute;": "\u0106",
  "&Cap;": "\u22D2",
  "&CapitalDifferentialD;": "\u2145",
  "&Cayleys;": "\u212D",
  "&Ccaron;": "\u010C",
  "&Ccedil": "\xC7",
  "&Ccedil;": "\xC7",
  "&Ccirc;": "\u0108",
  "&Cconint;": "\u2230",
  "&Cdot;": "\u010A",
  "&Cedilla;": "\xB8",
  "&CenterDot;": "\xB7",
  "&Cfr;": "\u212D",
  "&Chi;": "\u03A7",
  "&CircleDot;": "\u2299",
  "&CircleMinus;": "\u2296",
  "&CirclePlus;": "\u2295",
  "&CircleTimes;": "\u2297",
  "&ClockwiseContourIntegral;": "\u2232",
  "&CloseCurlyDoubleQuote;": "\u201D",
  "&CloseCurlyQuote;": "\u2019",
  "&Colon;": "\u2237",
  "&Colone;": "\u2A74",
  "&Congruent;": "\u2261",
  "&Conint;": "\u222F",
  "&ContourIntegral;": "\u222E",
  "&Copf;": "\u2102",
  "&Coproduct;": "\u2210",
  "&CounterClockwiseContourIntegral;": "\u2233",
  "&Cross;": "\u2A2F",
  "&Cscr;": "\u{1D49E}",
  "&Cup;": "\u22D3",
  "&CupCap;": "\u224D",
  "&DD;": "\u2145",
  "&DDotrahd;": "\u2911",
  "&DJcy;": "\u0402",
  "&DScy;": "\u0405",
  "&DZcy;": "\u040F",
  "&Dagger;": "\u2021",
  "&Darr;": "\u21A1",
  "&Dashv;": "\u2AE4",
  "&Dcaron;": "\u010E",
  "&Dcy;": "\u0414",
  "&Del;": "\u2207",
  "&Delta;": "\u0394",
  "&Dfr;": "\u{1D507}",
  "&DiacriticalAcute;": "\xB4",
  "&DiacriticalDot;": "\u02D9",
  "&DiacriticalDoubleAcute;": "\u02DD",
  "&DiacriticalGrave;": "`",
  "&DiacriticalTilde;": "\u02DC",
  "&Diamond;": "\u22C4",
  "&DifferentialD;": "\u2146",
  "&Dopf;": "\u{1D53B}",
  "&Dot;": "\xA8",
  "&DotDot;": "\u20DC",
  "&DotEqual;": "\u2250",
  "&DoubleContourIntegral;": "\u222F",
  "&DoubleDot;": "\xA8",
  "&DoubleDownArrow;": "\u21D3",
  "&DoubleLeftArrow;": "\u21D0",
  "&DoubleLeftRightArrow;": "\u21D4",
  "&DoubleLeftTee;": "\u2AE4",
  "&DoubleLongLeftArrow;": "\u27F8",
  "&DoubleLongLeftRightArrow;": "\u27FA",
  "&DoubleLongRightArrow;": "\u27F9",
  "&DoubleRightArrow;": "\u21D2",
  "&DoubleRightTee;": "\u22A8",
  "&DoubleUpArrow;": "\u21D1",
  "&DoubleUpDownArrow;": "\u21D5",
  "&DoubleVerticalBar;": "\u2225",
  "&DownArrow;": "\u2193",
  "&DownArrowBar;": "\u2913",
  "&DownArrowUpArrow;": "\u21F5",
  "&DownBreve;": "\u0311",
  "&DownLeftRightVector;": "\u2950",
  "&DownLeftTeeVector;": "\u295E",
  "&DownLeftVector;": "\u21BD",
  "&DownLeftVectorBar;": "\u2956",
  "&DownRightTeeVector;": "\u295F",
  "&DownRightVector;": "\u21C1",
  "&DownRightVectorBar;": "\u2957",
  "&DownTee;": "\u22A4",
  "&DownTeeArrow;": "\u21A7",
  "&Downarrow;": "\u21D3",
  "&Dscr;": "\u{1D49F}",
  "&Dstrok;": "\u0110",
  "&ENG;": "\u014A",
  "&ETH": "\xD0",
  "&ETH;": "\xD0",
  "&Eacute": "\xC9",
  "&Eacute;": "\xC9",
  "&Ecaron;": "\u011A",
  "&Ecirc": "\xCA",
  "&Ecirc;": "\xCA",
  "&Ecy;": "\u042D",
  "&Edot;": "\u0116",
  "&Efr;": "\u{1D508}",
  "&Egrave": "\xC8",
  "&Egrave;": "\xC8",
  "&Element;": "\u2208",
  "&Emacr;": "\u0112",
  "&EmptySmallSquare;": "\u25FB",
  "&EmptyVerySmallSquare;": "\u25AB",
  "&Eogon;": "\u0118",
  "&Eopf;": "\u{1D53C}",
  "&Epsilon;": "\u0395",
  "&Equal;": "\u2A75",
  "&EqualTilde;": "\u2242",
  "&Equilibrium;": "\u21CC",
  "&Escr;": "\u2130",
  "&Esim;": "\u2A73",
  "&Eta;": "\u0397",
  "&Euml": "\xCB",
  "&Euml;": "\xCB",
  "&Exists;": "\u2203",
  "&ExponentialE;": "\u2147",
  "&Fcy;": "\u0424",
  "&Ffr;": "\u{1D509}",
  "&FilledSmallSquare;": "\u25FC",
  "&FilledVerySmallSquare;": "\u25AA",
  "&Fopf;": "\u{1D53D}",
  "&ForAll;": "\u2200",
  "&Fouriertrf;": "\u2131",
  "&Fscr;": "\u2131",
  "&GJcy;": "\u0403",
  "&GT": ">",
  "&GT;": ">",
  "&Gamma;": "\u0393",
  "&Gammad;": "\u03DC",
  "&Gbreve;": "\u011E",
  "&Gcedil;": "\u0122",
  "&Gcirc;": "\u011C",
  "&Gcy;": "\u0413",
  "&Gdot;": "\u0120",
  "&Gfr;": "\u{1D50A}",
  "&Gg;": "\u22D9",
  "&Gopf;": "\u{1D53E}",
  "&GreaterEqual;": "\u2265",
  "&GreaterEqualLess;": "\u22DB",
  "&GreaterFullEqual;": "\u2267",
  "&GreaterGreater;": "\u2AA2",
  "&GreaterLess;": "\u2277",
  "&GreaterSlantEqual;": "\u2A7E",
  "&GreaterTilde;": "\u2273",
  "&Gscr;": "\u{1D4A2}",
  "&Gt;": "\u226B",
  "&HARDcy;": "\u042A",
  "&Hacek;": "\u02C7",
  "&Hat;": "^",
  "&Hcirc;": "\u0124",
  "&Hfr;": "\u210C",
  "&HilbertSpace;": "\u210B",
  "&Hopf;": "\u210D",
  "&HorizontalLine;": "\u2500",
  "&Hscr;": "\u210B",
  "&Hstrok;": "\u0126",
  "&HumpDownHump;": "\u224E",
  "&HumpEqual;": "\u224F",
  "&IEcy;": "\u0415",
  "&IJlig;": "\u0132",
  "&IOcy;": "\u0401",
  "&Iacute": "\xCD",
  "&Iacute;": "\xCD",
  "&Icirc": "\xCE",
  "&Icirc;": "\xCE",
  "&Icy;": "\u0418",
  "&Idot;": "\u0130",
  "&Ifr;": "\u2111",
  "&Igrave": "\xCC",
  "&Igrave;": "\xCC",
  "&Im;": "\u2111",
  "&Imacr;": "\u012A",
  "&ImaginaryI;": "\u2148",
  "&Implies;": "\u21D2",
  "&Int;": "\u222C",
  "&Integral;": "\u222B",
  "&Intersection;": "\u22C2",
  "&InvisibleComma;": "\u2063",
  "&InvisibleTimes;": "\u2062",
  "&Iogon;": "\u012E",
  "&Iopf;": "\u{1D540}",
  "&Iota;": "\u0399",
  "&Iscr;": "\u2110",
  "&Itilde;": "\u0128",
  "&Iukcy;": "\u0406",
  "&Iuml": "\xCF",
  "&Iuml;": "\xCF",
  "&Jcirc;": "\u0134",
  "&Jcy;": "\u0419",
  "&Jfr;": "\u{1D50D}",
  "&Jopf;": "\u{1D541}",
  "&Jscr;": "\u{1D4A5}",
  "&Jsercy;": "\u0408",
  "&Jukcy;": "\u0404",
  "&KHcy;": "\u0425",
  "&KJcy;": "\u040C",
  "&Kappa;": "\u039A",
  "&Kcedil;": "\u0136",
  "&Kcy;": "\u041A",
  "&Kfr;": "\u{1D50E}",
  "&Kopf;": "\u{1D542}",
  "&Kscr;": "\u{1D4A6}",
  "&LJcy;": "\u0409",
  "&LT": "<",
  "&LT;": "<",
  "&Lacute;": "\u0139",
  "&Lambda;": "\u039B",
  "&Lang;": "\u27EA",
  "&Laplacetrf;": "\u2112",
  "&Larr;": "\u219E",
  "&Lcaron;": "\u013D",
  "&Lcedil;": "\u013B",
  "&Lcy;": "\u041B",
  "&LeftAngleBracket;": "\u27E8",
  "&LeftArrow;": "\u2190",
  "&LeftArrowBar;": "\u21E4",
  "&LeftArrowRightArrow;": "\u21C6",
  "&LeftCeiling;": "\u2308",
  "&LeftDoubleBracket;": "\u27E6",
  "&LeftDownTeeVector;": "\u2961",
  "&LeftDownVector;": "\u21C3",
  "&LeftDownVectorBar;": "\u2959",
  "&LeftFloor;": "\u230A",
  "&LeftRightArrow;": "\u2194",
  "&LeftRightVector;": "\u294E",
  "&LeftTee;": "\u22A3",
  "&LeftTeeArrow;": "\u21A4",
  "&LeftTeeVector;": "\u295A",
  "&LeftTriangle;": "\u22B2",
  "&LeftTriangleBar;": "\u29CF",
  "&LeftTriangleEqual;": "\u22B4",
  "&LeftUpDownVector;": "\u2951",
  "&LeftUpTeeVector;": "\u2960",
  "&LeftUpVector;": "\u21BF",
  "&LeftUpVectorBar;": "\u2958",
  "&LeftVector;": "\u21BC",
  "&LeftVectorBar;": "\u2952",
  "&Leftarrow;": "\u21D0",
  "&Leftrightarrow;": "\u21D4",
  "&LessEqualGreater;": "\u22DA",
  "&LessFullEqual;": "\u2266",
  "&LessGreater;": "\u2276",
  "&LessLess;": "\u2AA1",
  "&LessSlantEqual;": "\u2A7D",
  "&LessTilde;": "\u2272",
  "&Lfr;": "\u{1D50F}",
  "&Ll;": "\u22D8",
  "&Lleftarrow;": "\u21DA",
  "&Lmidot;": "\u013F",
  "&LongLeftArrow;": "\u27F5",
  "&LongLeftRightArrow;": "\u27F7",
  "&LongRightArrow;": "\u27F6",
  "&Longleftarrow;": "\u27F8",
  "&Longleftrightarrow;": "\u27FA",
  "&Longrightarrow;": "\u27F9",
  "&Lopf;": "\u{1D543}",
  "&LowerLeftArrow;": "\u2199",
  "&LowerRightArrow;": "\u2198",
  "&Lscr;": "\u2112",
  "&Lsh;": "\u21B0",
  "&Lstrok;": "\u0141",
  "&Lt;": "\u226A",
  "&Map;": "\u2905",
  "&Mcy;": "\u041C",
  "&MediumSpace;": "\u205F",
  "&Mellintrf;": "\u2133",
  "&Mfr;": "\u{1D510}",
  "&MinusPlus;": "\u2213",
  "&Mopf;": "\u{1D544}",
  "&Mscr;": "\u2133",
  "&Mu;": "\u039C",
  "&NJcy;": "\u040A",
  "&Nacute;": "\u0143",
  "&Ncaron;": "\u0147",
  "&Ncedil;": "\u0145",
  "&Ncy;": "\u041D",
  "&NegativeMediumSpace;": "\u200B",
  "&NegativeThickSpace;": "\u200B",
  "&NegativeThinSpace;": "\u200B",
  "&NegativeVeryThinSpace;": "\u200B",
  "&NestedGreaterGreater;": "\u226B",
  "&NestedLessLess;": "\u226A",
  "&NewLine;": "\n",
  "&Nfr;": "\u{1D511}",
  "&NoBreak;": "\u2060",
  "&NonBreakingSpace;": "\xA0",
  "&Nopf;": "\u2115",
  "&Not;": "\u2AEC",
  "&NotCongruent;": "\u2262",
  "&NotCupCap;": "\u226D",
  "&NotDoubleVerticalBar;": "\u2226",
  "&NotElement;": "\u2209",
  "&NotEqual;": "\u2260",
  "&NotEqualTilde;": "\u2242\u0338",
  "&NotExists;": "\u2204",
  "&NotGreater;": "\u226F",
  "&NotGreaterEqual;": "\u2271",
  "&NotGreaterFullEqual;": "\u2267\u0338",
  "&NotGreaterGreater;": "\u226B\u0338",
  "&NotGreaterLess;": "\u2279",
  "&NotGreaterSlantEqual;": "\u2A7E\u0338",
  "&NotGreaterTilde;": "\u2275",
  "&NotHumpDownHump;": "\u224E\u0338",
  "&NotHumpEqual;": "\u224F\u0338",
  "&NotLeftTriangle;": "\u22EA",
  "&NotLeftTriangleBar;": "\u29CF\u0338",
  "&NotLeftTriangleEqual;": "\u22EC",
  "&NotLess;": "\u226E",
  "&NotLessEqual;": "\u2270",
  "&NotLessGreater;": "\u2278",
  "&NotLessLess;": "\u226A\u0338",
  "&NotLessSlantEqual;": "\u2A7D\u0338",
  "&NotLessTilde;": "\u2274",
  "&NotNestedGreaterGreater;": "\u2AA2\u0338",
  "&NotNestedLessLess;": "\u2AA1\u0338",
  "&NotPrecedes;": "\u2280",
  "&NotPrecedesEqual;": "\u2AAF\u0338",
  "&NotPrecedesSlantEqual;": "\u22E0",
  "&NotReverseElement;": "\u220C",
  "&NotRightTriangle;": "\u22EB",
  "&NotRightTriangleBar;": "\u29D0\u0338",
  "&NotRightTriangleEqual;": "\u22ED",
  "&NotSquareSubset;": "\u228F\u0338",
  "&NotSquareSubsetEqual;": "\u22E2",
  "&NotSquareSuperset;": "\u2290\u0338",
  "&NotSquareSupersetEqual;": "\u22E3",
  "&NotSubset;": "\u2282\u20D2",
  "&NotSubsetEqual;": "\u2288",
  "&NotSucceeds;": "\u2281",
  "&NotSucceedsEqual;": "\u2AB0\u0338",
  "&NotSucceedsSlantEqual;": "\u22E1",
  "&NotSucceedsTilde;": "\u227F\u0338",
  "&NotSuperset;": "\u2283\u20D2",
  "&NotSupersetEqual;": "\u2289",
  "&NotTilde;": "\u2241",
  "&NotTildeEqual;": "\u2244",
  "&NotTildeFullEqual;": "\u2247",
  "&NotTildeTilde;": "\u2249",
  "&NotVerticalBar;": "\u2224",
  "&Nscr;": "\u{1D4A9}",
  "&Ntilde": "\xD1",
  "&Ntilde;": "\xD1",
  "&Nu;": "\u039D",
  "&OElig;": "\u0152",
  "&Oacute": "\xD3",
  "&Oacute;": "\xD3",
  "&Ocirc": "\xD4",
  "&Ocirc;": "\xD4",
  "&Ocy;": "\u041E",
  "&Odblac;": "\u0150",
  "&Ofr;": "\u{1D512}",
  "&Ograve": "\xD2",
  "&Ograve;": "\xD2",
  "&Omacr;": "\u014C",
  "&Omega;": "\u03A9",
  "&Omicron;": "\u039F",
  "&Oopf;": "\u{1D546}",
  "&OpenCurlyDoubleQuote;": "\u201C",
  "&OpenCurlyQuote;": "\u2018",
  "&Or;": "\u2A54",
  "&Oscr;": "\u{1D4AA}",
  "&Oslash": "\xD8",
  "&Oslash;": "\xD8",
  "&Otilde": "\xD5",
  "&Otilde;": "\xD5",
  "&Otimes;": "\u2A37",
  "&Ouml": "\xD6",
  "&Ouml;": "\xD6",
  "&OverBar;": "\u203E",
  "&OverBrace;": "\u23DE",
  "&OverBracket;": "\u23B4",
  "&OverParenthesis;": "\u23DC",
  "&PartialD;": "\u2202",
  "&Pcy;": "\u041F",
  "&Pfr;": "\u{1D513}",
  "&Phi;": "\u03A6",
  "&Pi;": "\u03A0",
  "&PlusMinus;": "\xB1",
  "&Poincareplane;": "\u210C",
  "&Popf;": "\u2119",
  "&Pr;": "\u2ABB",
  "&Precedes;": "\u227A",
  "&PrecedesEqual;": "\u2AAF",
  "&PrecedesSlantEqual;": "\u227C",
  "&PrecedesTilde;": "\u227E",
  "&Prime;": "\u2033",
  "&Product;": "\u220F",
  "&Proportion;": "\u2237",
  "&Proportional;": "\u221D",
  "&Pscr;": "\u{1D4AB}",
  "&Psi;": "\u03A8",
  "&QUOT": '"',
  "&QUOT;": '"',
  "&Qfr;": "\u{1D514}",
  "&Qopf;": "\u211A",
  "&Qscr;": "\u{1D4AC}",
  "&RBarr;": "\u2910",
  "&REG": "\xAE",
  "&REG;": "\xAE",
  "&Racute;": "\u0154",
  "&Rang;": "\u27EB",
  "&Rarr;": "\u21A0",
  "&Rarrtl;": "\u2916",
  "&Rcaron;": "\u0158",
  "&Rcedil;": "\u0156",
  "&Rcy;": "\u0420",
  "&Re;": "\u211C",
  "&ReverseElement;": "\u220B",
  "&ReverseEquilibrium;": "\u21CB",
  "&ReverseUpEquilibrium;": "\u296F",
  "&Rfr;": "\u211C",
  "&Rho;": "\u03A1",
  "&RightAngleBracket;": "\u27E9",
  "&RightArrow;": "\u2192",
  "&RightArrowBar;": "\u21E5",
  "&RightArrowLeftArrow;": "\u21C4",
  "&RightCeiling;": "\u2309",
  "&RightDoubleBracket;": "\u27E7",
  "&RightDownTeeVector;": "\u295D",
  "&RightDownVector;": "\u21C2",
  "&RightDownVectorBar;": "\u2955",
  "&RightFloor;": "\u230B",
  "&RightTee;": "\u22A2",
  "&RightTeeArrow;": "\u21A6",
  "&RightTeeVector;": "\u295B",
  "&RightTriangle;": "\u22B3",
  "&RightTriangleBar;": "\u29D0",
  "&RightTriangleEqual;": "\u22B5",
  "&RightUpDownVector;": "\u294F",
  "&RightUpTeeVector;": "\u295C",
  "&RightUpVector;": "\u21BE",
  "&RightUpVectorBar;": "\u2954",
  "&RightVector;": "\u21C0",
  "&RightVectorBar;": "\u2953",
  "&Rightarrow;": "\u21D2",
  "&Ropf;": "\u211D",
  "&RoundImplies;": "\u2970",
  "&Rrightarrow;": "\u21DB",
  "&Rscr;": "\u211B",
  "&Rsh;": "\u21B1",
  "&RuleDelayed;": "\u29F4",
  "&SHCHcy;": "\u0429",
  "&SHcy;": "\u0428",
  "&SOFTcy;": "\u042C",
  "&Sacute;": "\u015A",
  "&Sc;": "\u2ABC",
  "&Scaron;": "\u0160",
  "&Scedil;": "\u015E",
  "&Scirc;": "\u015C",
  "&Scy;": "\u0421",
  "&Sfr;": "\u{1D516}",
  "&ShortDownArrow;": "\u2193",
  "&ShortLeftArrow;": "\u2190",
  "&ShortRightArrow;": "\u2192",
  "&ShortUpArrow;": "\u2191",
  "&Sigma;": "\u03A3",
  "&SmallCircle;": "\u2218",
  "&Sopf;": "\u{1D54A}",
  "&Sqrt;": "\u221A",
  "&Square;": "\u25A1",
  "&SquareIntersection;": "\u2293",
  "&SquareSubset;": "\u228F",
  "&SquareSubsetEqual;": "\u2291",
  "&SquareSuperset;": "\u2290",
  "&SquareSupersetEqual;": "\u2292",
  "&SquareUnion;": "\u2294",
  "&Sscr;": "\u{1D4AE}",
  "&Star;": "\u22C6",
  "&Sub;": "\u22D0",
  "&Subset;": "\u22D0",
  "&SubsetEqual;": "\u2286",
  "&Succeeds;": "\u227B",
  "&SucceedsEqual;": "\u2AB0",
  "&SucceedsSlantEqual;": "\u227D",
  "&SucceedsTilde;": "\u227F",
  "&SuchThat;": "\u220B",
  "&Sum;": "\u2211",
  "&Sup;": "\u22D1",
  "&Superset;": "\u2283",
  "&SupersetEqual;": "\u2287",
  "&Supset;": "\u22D1",
  "&THORN": "\xDE",
  "&THORN;": "\xDE",
  "&TRADE;": "\u2122",
  "&TSHcy;": "\u040B",
  "&TScy;": "\u0426",
  "&Tab;": "	",
  "&Tau;": "\u03A4",
  "&Tcaron;": "\u0164",
  "&Tcedil;": "\u0162",
  "&Tcy;": "\u0422",
  "&Tfr;": "\u{1D517}",
  "&Therefore;": "\u2234",
  "&Theta;": "\u0398",
  "&ThickSpace;": "\u205F\u200A",
  "&ThinSpace;": "\u2009",
  "&Tilde;": "\u223C",
  "&TildeEqual;": "\u2243",
  "&TildeFullEqual;": "\u2245",
  "&TildeTilde;": "\u2248",
  "&Topf;": "\u{1D54B}",
  "&TripleDot;": "\u20DB",
  "&Tscr;": "\u{1D4AF}",
  "&Tstrok;": "\u0166",
  "&Uacute": "\xDA",
  "&Uacute;": "\xDA",
  "&Uarr;": "\u219F",
  "&Uarrocir;": "\u2949",
  "&Ubrcy;": "\u040E",
  "&Ubreve;": "\u016C",
  "&Ucirc": "\xDB",
  "&Ucirc;": "\xDB",
  "&Ucy;": "\u0423",
  "&Udblac;": "\u0170",
  "&Ufr;": "\u{1D518}",
  "&Ugrave": "\xD9",
  "&Ugrave;": "\xD9",
  "&Umacr;": "\u016A",
  "&UnderBar;": "_",
  "&UnderBrace;": "\u23DF",
  "&UnderBracket;": "\u23B5",
  "&UnderParenthesis;": "\u23DD",
  "&Union;": "\u22C3",
  "&UnionPlus;": "\u228E",
  "&Uogon;": "\u0172",
  "&Uopf;": "\u{1D54C}",
  "&UpArrow;": "\u2191",
  "&UpArrowBar;": "\u2912",
  "&UpArrowDownArrow;": "\u21C5",
  "&UpDownArrow;": "\u2195",
  "&UpEquilibrium;": "\u296E",
  "&UpTee;": "\u22A5",
  "&UpTeeArrow;": "\u21A5",
  "&Uparrow;": "\u21D1",
  "&Updownarrow;": "\u21D5",
  "&UpperLeftArrow;": "\u2196",
  "&UpperRightArrow;": "\u2197",
  "&Upsi;": "\u03D2",
  "&Upsilon;": "\u03A5",
  "&Uring;": "\u016E",
  "&Uscr;": "\u{1D4B0}",
  "&Utilde;": "\u0168",
  "&Uuml": "\xDC",
  "&Uuml;": "\xDC",
  "&VDash;": "\u22AB",
  "&Vbar;": "\u2AEB",
  "&Vcy;": "\u0412",
  "&Vdash;": "\u22A9",
  "&Vdashl;": "\u2AE6",
  "&Vee;": "\u22C1",
  "&Verbar;": "\u2016",
  "&Vert;": "\u2016",
  "&VerticalBar;": "\u2223",
  "&VerticalLine;": "|",
  "&VerticalSeparator;": "\u2758",
  "&VerticalTilde;": "\u2240",
  "&VeryThinSpace;": "\u200A",
  "&Vfr;": "\u{1D519}",
  "&Vopf;": "\u{1D54D}",
  "&Vscr;": "\u{1D4B1}",
  "&Vvdash;": "\u22AA",
  "&Wcirc;": "\u0174",
  "&Wedge;": "\u22C0",
  "&Wfr;": "\u{1D51A}",
  "&Wopf;": "\u{1D54E}",
  "&Wscr;": "\u{1D4B2}",
  "&Xfr;": "\u{1D51B}",
  "&Xi;": "\u039E",
  "&Xopf;": "\u{1D54F}",
  "&Xscr;": "\u{1D4B3}",
  "&YAcy;": "\u042F",
  "&YIcy;": "\u0407",
  "&YUcy;": "\u042E",
  "&Yacute": "\xDD",
  "&Yacute;": "\xDD",
  "&Ycirc;": "\u0176",
  "&Ycy;": "\u042B",
  "&Yfr;": "\u{1D51C}",
  "&Yopf;": "\u{1D550}",
  "&Yscr;": "\u{1D4B4}",
  "&Yuml;": "\u0178",
  "&ZHcy;": "\u0416",
  "&Zacute;": "\u0179",
  "&Zcaron;": "\u017D",
  "&Zcy;": "\u0417",
  "&Zdot;": "\u017B",
  "&ZeroWidthSpace;": "\u200B",
  "&Zeta;": "\u0396",
  "&Zfr;": "\u2128",
  "&Zopf;": "\u2124",
  "&Zscr;": "\u{1D4B5}",
  "&aacute": "\xE1",
  "&aacute;": "\xE1",
  "&abreve;": "\u0103",
  "&ac;": "\u223E",
  "&acE;": "\u223E\u0333",
  "&acd;": "\u223F",
  "&acirc": "\xE2",
  "&acirc;": "\xE2",
  "&acute": "\xB4",
  "&acute;": "\xB4",
  "&acy;": "\u0430",
  "&aelig": "\xE6",
  "&aelig;": "\xE6",
  "&af;": "\u2061",
  "&afr;": "\u{1D51E}",
  "&agrave": "\xE0",
  "&agrave;": "\xE0",
  "&alefsym;": "\u2135",
  "&aleph;": "\u2135",
  "&alpha;": "\u03B1",
  "&amacr;": "\u0101",
  "&amalg;": "\u2A3F",
  "&amp": "&",
  "&amp;": "&",
  "&and;": "\u2227",
  "&andand;": "\u2A55",
  "&andd;": "\u2A5C",
  "&andslope;": "\u2A58",
  "&andv;": "\u2A5A",
  "&ang;": "\u2220",
  "&ange;": "\u29A4",
  "&angle;": "\u2220",
  "&angmsd;": "\u2221",
  "&angmsdaa;": "\u29A8",
  "&angmsdab;": "\u29A9",
  "&angmsdac;": "\u29AA",
  "&angmsdad;": "\u29AB",
  "&angmsdae;": "\u29AC",
  "&angmsdaf;": "\u29AD",
  "&angmsdag;": "\u29AE",
  "&angmsdah;": "\u29AF",
  "&angrt;": "\u221F",
  "&angrtvb;": "\u22BE",
  "&angrtvbd;": "\u299D",
  "&angsph;": "\u2222",
  "&angst;": "\xC5",
  "&angzarr;": "\u237C",
  "&aogon;": "\u0105",
  "&aopf;": "\u{1D552}",
  "&ap;": "\u2248",
  "&apE;": "\u2A70",
  "&apacir;": "\u2A6F",
  "&ape;": "\u224A",
  "&apid;": "\u224B",
  "&apos;": "'",
  "&approx;": "\u2248",
  "&approxeq;": "\u224A",
  "&aring": "\xE5",
  "&aring;": "\xE5",
  "&ascr;": "\u{1D4B6}",
  "&ast;": "*",
  "&asymp;": "\u2248",
  "&asympeq;": "\u224D",
  "&atilde": "\xE3",
  "&atilde;": "\xE3",
  "&auml": "\xE4",
  "&auml;": "\xE4",
  "&awconint;": "\u2233",
  "&awint;": "\u2A11",
  "&bNot;": "\u2AED",
  "&backcong;": "\u224C",
  "&backepsilon;": "\u03F6",
  "&backprime;": "\u2035",
  "&backsim;": "\u223D",
  "&backsimeq;": "\u22CD",
  "&barvee;": "\u22BD",
  "&barwed;": "\u2305",
  "&barwedge;": "\u2305",
  "&bbrk;": "\u23B5",
  "&bbrktbrk;": "\u23B6",
  "&bcong;": "\u224C",
  "&bcy;": "\u0431",
  "&bdquo;": "\u201E",
  "&becaus;": "\u2235",
  "&because;": "\u2235",
  "&bemptyv;": "\u29B0",
  "&bepsi;": "\u03F6",
  "&bernou;": "\u212C",
  "&beta;": "\u03B2",
  "&beth;": "\u2136",
  "&between;": "\u226C",
  "&bfr;": "\u{1D51F}",
  "&bigcap;": "\u22C2",
  "&bigcirc;": "\u25EF",
  "&bigcup;": "\u22C3",
  "&bigodot;": "\u2A00",
  "&bigoplus;": "\u2A01",
  "&bigotimes;": "\u2A02",
  "&bigsqcup;": "\u2A06",
  "&bigstar;": "\u2605",
  "&bigtriangledown;": "\u25BD",
  "&bigtriangleup;": "\u25B3",
  "&biguplus;": "\u2A04",
  "&bigvee;": "\u22C1",
  "&bigwedge;": "\u22C0",
  "&bkarow;": "\u290D",
  "&blacklozenge;": "\u29EB",
  "&blacksquare;": "\u25AA",
  "&blacktriangle;": "\u25B4",
  "&blacktriangledown;": "\u25BE",
  "&blacktriangleleft;": "\u25C2",
  "&blacktriangleright;": "\u25B8",
  "&blank;": "\u2423",
  "&blk12;": "\u2592",
  "&blk14;": "\u2591",
  "&blk34;": "\u2593",
  "&block;": "\u2588",
  "&bne;": "=\u20E5",
  "&bnequiv;": "\u2261\u20E5",
  "&bnot;": "\u2310",
  "&bopf;": "\u{1D553}",
  "&bot;": "\u22A5",
  "&bottom;": "\u22A5",
  "&bowtie;": "\u22C8",
  "&boxDL;": "\u2557",
  "&boxDR;": "\u2554",
  "&boxDl;": "\u2556",
  "&boxDr;": "\u2553",
  "&boxH;": "\u2550",
  "&boxHD;": "\u2566",
  "&boxHU;": "\u2569",
  "&boxHd;": "\u2564",
  "&boxHu;": "\u2567",
  "&boxUL;": "\u255D",
  "&boxUR;": "\u255A",
  "&boxUl;": "\u255C",
  "&boxUr;": "\u2559",
  "&boxV;": "\u2551",
  "&boxVH;": "\u256C",
  "&boxVL;": "\u2563",
  "&boxVR;": "\u2560",
  "&boxVh;": "\u256B",
  "&boxVl;": "\u2562",
  "&boxVr;": "\u255F",
  "&boxbox;": "\u29C9",
  "&boxdL;": "\u2555",
  "&boxdR;": "\u2552",
  "&boxdl;": "\u2510",
  "&boxdr;": "\u250C",
  "&boxh;": "\u2500",
  "&boxhD;": "\u2565",
  "&boxhU;": "\u2568",
  "&boxhd;": "\u252C",
  "&boxhu;": "\u2534",
  "&boxminus;": "\u229F",
  "&boxplus;": "\u229E",
  "&boxtimes;": "\u22A0",
  "&boxuL;": "\u255B",
  "&boxuR;": "\u2558",
  "&boxul;": "\u2518",
  "&boxur;": "\u2514",
  "&boxv;": "\u2502",
  "&boxvH;": "\u256A",
  "&boxvL;": "\u2561",
  "&boxvR;": "\u255E",
  "&boxvh;": "\u253C",
  "&boxvl;": "\u2524",
  "&boxvr;": "\u251C",
  "&bprime;": "\u2035",
  "&breve;": "\u02D8",
  "&brvbar": "\xA6",
  "&brvbar;": "\xA6",
  "&bscr;": "\u{1D4B7}",
  "&bsemi;": "\u204F",
  "&bsim;": "\u223D",
  "&bsime;": "\u22CD",
  "&bsol;": "\\",
  "&bsolb;": "\u29C5",
  "&bsolhsub;": "\u27C8",
  "&bull;": "\u2022",
  "&bullet;": "\u2022",
  "&bump;": "\u224E",
  "&bumpE;": "\u2AAE",
  "&bumpe;": "\u224F",
  "&bumpeq;": "\u224F",
  "&cacute;": "\u0107",
  "&cap;": "\u2229",
  "&capand;": "\u2A44",
  "&capbrcup;": "\u2A49",
  "&capcap;": "\u2A4B",
  "&capcup;": "\u2A47",
  "&capdot;": "\u2A40",
  "&caps;": "\u2229\uFE00",
  "&caret;": "\u2041",
  "&caron;": "\u02C7",
  "&ccaps;": "\u2A4D",
  "&ccaron;": "\u010D",
  "&ccedil": "\xE7",
  "&ccedil;": "\xE7",
  "&ccirc;": "\u0109",
  "&ccups;": "\u2A4C",
  "&ccupssm;": "\u2A50",
  "&cdot;": "\u010B",
  "&cedil": "\xB8",
  "&cedil;": "\xB8",
  "&cemptyv;": "\u29B2",
  "&cent": "\xA2",
  "&cent;": "\xA2",
  "&centerdot;": "\xB7",
  "&cfr;": "\u{1D520}",
  "&chcy;": "\u0447",
  "&check;": "\u2713",
  "&checkmark;": "\u2713",
  "&chi;": "\u03C7",
  "&cir;": "\u25CB",
  "&cirE;": "\u29C3",
  "&circ;": "\u02C6",
  "&circeq;": "\u2257",
  "&circlearrowleft;": "\u21BA",
  "&circlearrowright;": "\u21BB",
  "&circledR;": "\xAE",
  "&circledS;": "\u24C8",
  "&circledast;": "\u229B",
  "&circledcirc;": "\u229A",
  "&circleddash;": "\u229D",
  "&cire;": "\u2257",
  "&cirfnint;": "\u2A10",
  "&cirmid;": "\u2AEF",
  "&cirscir;": "\u29C2",
  "&clubs;": "\u2663",
  "&clubsuit;": "\u2663",
  "&colon;": ":",
  "&colone;": "\u2254",
  "&coloneq;": "\u2254",
  "&comma;": ",",
  "&commat;": "@",
  "&comp;": "\u2201",
  "&compfn;": "\u2218",
  "&complement;": "\u2201",
  "&complexes;": "\u2102",
  "&cong;": "\u2245",
  "&congdot;": "\u2A6D",
  "&conint;": "\u222E",
  "&copf;": "\u{1D554}",
  "&coprod;": "\u2210",
  "&copy": "\xA9",
  "&copy;": "\xA9",
  "&copysr;": "\u2117",
  "&crarr;": "\u21B5",
  "&cross;": "\u2717",
  "&cscr;": "\u{1D4B8}",
  "&csub;": "\u2ACF",
  "&csube;": "\u2AD1",
  "&csup;": "\u2AD0",
  "&csupe;": "\u2AD2",
  "&ctdot;": "\u22EF",
  "&cudarrl;": "\u2938",
  "&cudarrr;": "\u2935",
  "&cuepr;": "\u22DE",
  "&cuesc;": "\u22DF",
  "&cularr;": "\u21B6",
  "&cularrp;": "\u293D",
  "&cup;": "\u222A",
  "&cupbrcap;": "\u2A48",
  "&cupcap;": "\u2A46",
  "&cupcup;": "\u2A4A",
  "&cupdot;": "\u228D",
  "&cupor;": "\u2A45",
  "&cups;": "\u222A\uFE00",
  "&curarr;": "\u21B7",
  "&curarrm;": "\u293C",
  "&curlyeqprec;": "\u22DE",
  "&curlyeqsucc;": "\u22DF",
  "&curlyvee;": "\u22CE",
  "&curlywedge;": "\u22CF",
  "&curren": "\xA4",
  "&curren;": "\xA4",
  "&curvearrowleft;": "\u21B6",
  "&curvearrowright;": "\u21B7",
  "&cuvee;": "\u22CE",
  "&cuwed;": "\u22CF",
  "&cwconint;": "\u2232",
  "&cwint;": "\u2231",
  "&cylcty;": "\u232D",
  "&dArr;": "\u21D3",
  "&dHar;": "\u2965",
  "&dagger;": "\u2020",
  "&daleth;": "\u2138",
  "&darr;": "\u2193",
  "&dash;": "\u2010",
  "&dashv;": "\u22A3",
  "&dbkarow;": "\u290F",
  "&dblac;": "\u02DD",
  "&dcaron;": "\u010F",
  "&dcy;": "\u0434",
  "&dd;": "\u2146",
  "&ddagger;": "\u2021",
  "&ddarr;": "\u21CA",
  "&ddotseq;": "\u2A77",
  "&deg": "\xB0",
  "&deg;": "\xB0",
  "&delta;": "\u03B4",
  "&demptyv;": "\u29B1",
  "&dfisht;": "\u297F",
  "&dfr;": "\u{1D521}",
  "&dharl;": "\u21C3",
  "&dharr;": "\u21C2",
  "&diam;": "\u22C4",
  "&diamond;": "\u22C4",
  "&diamondsuit;": "\u2666",
  "&diams;": "\u2666",
  "&die;": "\xA8",
  "&digamma;": "\u03DD",
  "&disin;": "\u22F2",
  "&div;": "\xF7",
  "&divide": "\xF7",
  "&divide;": "\xF7",
  "&divideontimes;": "\u22C7",
  "&divonx;": "\u22C7",
  "&djcy;": "\u0452",
  "&dlcorn;": "\u231E",
  "&dlcrop;": "\u230D",
  "&dollar;": "$",
  "&dopf;": "\u{1D555}",
  "&dot;": "\u02D9",
  "&doteq;": "\u2250",
  "&doteqdot;": "\u2251",
  "&dotminus;": "\u2238",
  "&dotplus;": "\u2214",
  "&dotsquare;": "\u22A1",
  "&doublebarwedge;": "\u2306",
  "&downarrow;": "\u2193",
  "&downdownarrows;": "\u21CA",
  "&downharpoonleft;": "\u21C3",
  "&downharpoonright;": "\u21C2",
  "&drbkarow;": "\u2910",
  "&drcorn;": "\u231F",
  "&drcrop;": "\u230C",
  "&dscr;": "\u{1D4B9}",
  "&dscy;": "\u0455",
  "&dsol;": "\u29F6",
  "&dstrok;": "\u0111",
  "&dtdot;": "\u22F1",
  "&dtri;": "\u25BF",
  "&dtrif;": "\u25BE",
  "&duarr;": "\u21F5",
  "&duhar;": "\u296F",
  "&dwangle;": "\u29A6",
  "&dzcy;": "\u045F",
  "&dzigrarr;": "\u27FF",
  "&eDDot;": "\u2A77",
  "&eDot;": "\u2251",
  "&eacute": "\xE9",
  "&eacute;": "\xE9",
  "&easter;": "\u2A6E",
  "&ecaron;": "\u011B",
  "&ecir;": "\u2256",
  "&ecirc": "\xEA",
  "&ecirc;": "\xEA",
  "&ecolon;": "\u2255",
  "&ecy;": "\u044D",
  "&edot;": "\u0117",
  "&ee;": "\u2147",
  "&efDot;": "\u2252",
  "&efr;": "\u{1D522}",
  "&eg;": "\u2A9A",
  "&egrave": "\xE8",
  "&egrave;": "\xE8",
  "&egs;": "\u2A96",
  "&egsdot;": "\u2A98",
  "&el;": "\u2A99",
  "&elinters;": "\u23E7",
  "&ell;": "\u2113",
  "&els;": "\u2A95",
  "&elsdot;": "\u2A97",
  "&emacr;": "\u0113",
  "&empty;": "\u2205",
  "&emptyset;": "\u2205",
  "&emptyv;": "\u2205",
  "&emsp13;": "\u2004",
  "&emsp14;": "\u2005",
  "&emsp;": "\u2003",
  "&eng;": "\u014B",
  "&ensp;": "\u2002",
  "&eogon;": "\u0119",
  "&eopf;": "\u{1D556}",
  "&epar;": "\u22D5",
  "&eparsl;": "\u29E3",
  "&eplus;": "\u2A71",
  "&epsi;": "\u03B5",
  "&epsilon;": "\u03B5",
  "&epsiv;": "\u03F5",
  "&eqcirc;": "\u2256",
  "&eqcolon;": "\u2255",
  "&eqsim;": "\u2242",
  "&eqslantgtr;": "\u2A96",
  "&eqslantless;": "\u2A95",
  "&equals;": "=",
  "&equest;": "\u225F",
  "&equiv;": "\u2261",
  "&equivDD;": "\u2A78",
  "&eqvparsl;": "\u29E5",
  "&erDot;": "\u2253",
  "&erarr;": "\u2971",
  "&escr;": "\u212F",
  "&esdot;": "\u2250",
  "&esim;": "\u2242",
  "&eta;": "\u03B7",
  "&eth": "\xF0",
  "&eth;": "\xF0",
  "&euml": "\xEB",
  "&euml;": "\xEB",
  "&euro;": "\u20AC",
  "&excl;": "!",
  "&exist;": "\u2203",
  "&expectation;": "\u2130",
  "&exponentiale;": "\u2147",
  "&fallingdotseq;": "\u2252",
  "&fcy;": "\u0444",
  "&female;": "\u2640",
  "&ffilig;": "\uFB03",
  "&fflig;": "\uFB00",
  "&ffllig;": "\uFB04",
  "&ffr;": "\u{1D523}",
  "&filig;": "\uFB01",
  "&fjlig;": "fj",
  "&flat;": "\u266D",
  "&fllig;": "\uFB02",
  "&fltns;": "\u25B1",
  "&fnof;": "\u0192",
  "&fopf;": "\u{1D557}",
  "&forall;": "\u2200",
  "&fork;": "\u22D4",
  "&forkv;": "\u2AD9",
  "&fpartint;": "\u2A0D",
  "&frac12": "\xBD",
  "&frac12;": "\xBD",
  "&frac13;": "\u2153",
  "&frac14": "\xBC",
  "&frac14;": "\xBC",
  "&frac15;": "\u2155",
  "&frac16;": "\u2159",
  "&frac18;": "\u215B",
  "&frac23;": "\u2154",
  "&frac25;": "\u2156",
  "&frac34": "\xBE",
  "&frac34;": "\xBE",
  "&frac35;": "\u2157",
  "&frac38;": "\u215C",
  "&frac45;": "\u2158",
  "&frac56;": "\u215A",
  "&frac58;": "\u215D",
  "&frac78;": "\u215E",
  "&frasl;": "\u2044",
  "&frown;": "\u2322",
  "&fscr;": "\u{1D4BB}",
  "&gE;": "\u2267",
  "&gEl;": "\u2A8C",
  "&gacute;": "\u01F5",
  "&gamma;": "\u03B3",
  "&gammad;": "\u03DD",
  "&gap;": "\u2A86",
  "&gbreve;": "\u011F",
  "&gcirc;": "\u011D",
  "&gcy;": "\u0433",
  "&gdot;": "\u0121",
  "&ge;": "\u2265",
  "&gel;": "\u22DB",
  "&geq;": "\u2265",
  "&geqq;": "\u2267",
  "&geqslant;": "\u2A7E",
  "&ges;": "\u2A7E",
  "&gescc;": "\u2AA9",
  "&gesdot;": "\u2A80",
  "&gesdoto;": "\u2A82",
  "&gesdotol;": "\u2A84",
  "&gesl;": "\u22DB\uFE00",
  "&gesles;": "\u2A94",
  "&gfr;": "\u{1D524}",
  "&gg;": "\u226B",
  "&ggg;": "\u22D9",
  "&gimel;": "\u2137",
  "&gjcy;": "\u0453",
  "&gl;": "\u2277",
  "&glE;": "\u2A92",
  "&gla;": "\u2AA5",
  "&glj;": "\u2AA4",
  "&gnE;": "\u2269",
  "&gnap;": "\u2A8A",
  "&gnapprox;": "\u2A8A",
  "&gne;": "\u2A88",
  "&gneq;": "\u2A88",
  "&gneqq;": "\u2269",
  "&gnsim;": "\u22E7",
  "&gopf;": "\u{1D558}",
  "&grave;": "`",
  "&gscr;": "\u210A",
  "&gsim;": "\u2273",
  "&gsime;": "\u2A8E",
  "&gsiml;": "\u2A90",
  "&gt": ">",
  "&gt;": ">",
  "&gtcc;": "\u2AA7",
  "&gtcir;": "\u2A7A",
  "&gtdot;": "\u22D7",
  "&gtlPar;": "\u2995",
  "&gtquest;": "\u2A7C",
  "&gtrapprox;": "\u2A86",
  "&gtrarr;": "\u2978",
  "&gtrdot;": "\u22D7",
  "&gtreqless;": "\u22DB",
  "&gtreqqless;": "\u2A8C",
  "&gtrless;": "\u2277",
  "&gtrsim;": "\u2273",
  "&gvertneqq;": "\u2269\uFE00",
  "&gvnE;": "\u2269\uFE00",
  "&hArr;": "\u21D4",
  "&hairsp;": "\u200A",
  "&half;": "\xBD",
  "&hamilt;": "\u210B",
  "&hardcy;": "\u044A",
  "&harr;": "\u2194",
  "&harrcir;": "\u2948",
  "&harrw;": "\u21AD",
  "&hbar;": "\u210F",
  "&hcirc;": "\u0125",
  "&hearts;": "\u2665",
  "&heartsuit;": "\u2665",
  "&hellip;": "\u2026",
  "&hercon;": "\u22B9",
  "&hfr;": "\u{1D525}",
  "&hksearow;": "\u2925",
  "&hkswarow;": "\u2926",
  "&hoarr;": "\u21FF",
  "&homtht;": "\u223B",
  "&hookleftarrow;": "\u21A9",
  "&hookrightarrow;": "\u21AA",
  "&hopf;": "\u{1D559}",
  "&horbar;": "\u2015",
  "&hscr;": "\u{1D4BD}",
  "&hslash;": "\u210F",
  "&hstrok;": "\u0127",
  "&hybull;": "\u2043",
  "&hyphen;": "\u2010",
  "&iacute": "\xED",
  "&iacute;": "\xED",
  "&ic;": "\u2063",
  "&icirc": "\xEE",
  "&icirc;": "\xEE",
  "&icy;": "\u0438",
  "&iecy;": "\u0435",
  "&iexcl": "\xA1",
  "&iexcl;": "\xA1",
  "&iff;": "\u21D4",
  "&ifr;": "\u{1D526}",
  "&igrave": "\xEC",
  "&igrave;": "\xEC",
  "&ii;": "\u2148",
  "&iiiint;": "\u2A0C",
  "&iiint;": "\u222D",
  "&iinfin;": "\u29DC",
  "&iiota;": "\u2129",
  "&ijlig;": "\u0133",
  "&imacr;": "\u012B",
  "&image;": "\u2111",
  "&imagline;": "\u2110",
  "&imagpart;": "\u2111",
  "&imath;": "\u0131",
  "&imof;": "\u22B7",
  "&imped;": "\u01B5",
  "&in;": "\u2208",
  "&incare;": "\u2105",
  "&infin;": "\u221E",
  "&infintie;": "\u29DD",
  "&inodot;": "\u0131",
  "&int;": "\u222B",
  "&intcal;": "\u22BA",
  "&integers;": "\u2124",
  "&intercal;": "\u22BA",
  "&intlarhk;": "\u2A17",
  "&intprod;": "\u2A3C",
  "&iocy;": "\u0451",
  "&iogon;": "\u012F",
  "&iopf;": "\u{1D55A}",
  "&iota;": "\u03B9",
  "&iprod;": "\u2A3C",
  "&iquest": "\xBF",
  "&iquest;": "\xBF",
  "&iscr;": "\u{1D4BE}",
  "&isin;": "\u2208",
  "&isinE;": "\u22F9",
  "&isindot;": "\u22F5",
  "&isins;": "\u22F4",
  "&isinsv;": "\u22F3",
  "&isinv;": "\u2208",
  "&it;": "\u2062",
  "&itilde;": "\u0129",
  "&iukcy;": "\u0456",
  "&iuml": "\xEF",
  "&iuml;": "\xEF",
  "&jcirc;": "\u0135",
  "&jcy;": "\u0439",
  "&jfr;": "\u{1D527}",
  "&jmath;": "\u0237",
  "&jopf;": "\u{1D55B}",
  "&jscr;": "\u{1D4BF}",
  "&jsercy;": "\u0458",
  "&jukcy;": "\u0454",
  "&kappa;": "\u03BA",
  "&kappav;": "\u03F0",
  "&kcedil;": "\u0137",
  "&kcy;": "\u043A",
  "&kfr;": "\u{1D528}",
  "&kgreen;": "\u0138",
  "&khcy;": "\u0445",
  "&kjcy;": "\u045C",
  "&kopf;": "\u{1D55C}",
  "&kscr;": "\u{1D4C0}",
  "&lAarr;": "\u21DA",
  "&lArr;": "\u21D0",
  "&lAtail;": "\u291B",
  "&lBarr;": "\u290E",
  "&lE;": "\u2266",
  "&lEg;": "\u2A8B",
  "&lHar;": "\u2962",
  "&lacute;": "\u013A",
  "&laemptyv;": "\u29B4",
  "&lagran;": "\u2112",
  "&lambda;": "\u03BB",
  "&lang;": "\u27E8",
  "&langd;": "\u2991",
  "&langle;": "\u27E8",
  "&lap;": "\u2A85",
  "&laquo": "\xAB",
  "&laquo;": "\xAB",
  "&larr;": "\u2190",
  "&larrb;": "\u21E4",
  "&larrbfs;": "\u291F",
  "&larrfs;": "\u291D",
  "&larrhk;": "\u21A9",
  "&larrlp;": "\u21AB",
  "&larrpl;": "\u2939",
  "&larrsim;": "\u2973",
  "&larrtl;": "\u21A2",
  "&lat;": "\u2AAB",
  "&latail;": "\u2919",
  "&late;": "\u2AAD",
  "&lates;": "\u2AAD\uFE00",
  "&lbarr;": "\u290C",
  "&lbbrk;": "\u2772",
  "&lbrace;": "{",
  "&lbrack;": "[",
  "&lbrke;": "\u298B",
  "&lbrksld;": "\u298F",
  "&lbrkslu;": "\u298D",
  "&lcaron;": "\u013E",
  "&lcedil;": "\u013C",
  "&lceil;": "\u2308",
  "&lcub;": "{",
  "&lcy;": "\u043B",
  "&ldca;": "\u2936",
  "&ldquo;": "\u201C",
  "&ldquor;": "\u201E",
  "&ldrdhar;": "\u2967",
  "&ldrushar;": "\u294B",
  "&ldsh;": "\u21B2",
  "&le;": "\u2264",
  "&leftarrow;": "\u2190",
  "&leftarrowtail;": "\u21A2",
  "&leftharpoondown;": "\u21BD",
  "&leftharpoonup;": "\u21BC",
  "&leftleftarrows;": "\u21C7",
  "&leftrightarrow;": "\u2194",
  "&leftrightarrows;": "\u21C6",
  "&leftrightharpoons;": "\u21CB",
  "&leftrightsquigarrow;": "\u21AD",
  "&leftthreetimes;": "\u22CB",
  "&leg;": "\u22DA",
  "&leq;": "\u2264",
  "&leqq;": "\u2266",
  "&leqslant;": "\u2A7D",
  "&les;": "\u2A7D",
  "&lescc;": "\u2AA8",
  "&lesdot;": "\u2A7F",
  "&lesdoto;": "\u2A81",
  "&lesdotor;": "\u2A83",
  "&lesg;": "\u22DA\uFE00",
  "&lesges;": "\u2A93",
  "&lessapprox;": "\u2A85",
  "&lessdot;": "\u22D6",
  "&lesseqgtr;": "\u22DA",
  "&lesseqqgtr;": "\u2A8B",
  "&lessgtr;": "\u2276",
  "&lesssim;": "\u2272",
  "&lfisht;": "\u297C",
  "&lfloor;": "\u230A",
  "&lfr;": "\u{1D529}",
  "&lg;": "\u2276",
  "&lgE;": "\u2A91",
  "&lhard;": "\u21BD",
  "&lharu;": "\u21BC",
  "&lharul;": "\u296A",
  "&lhblk;": "\u2584",
  "&ljcy;": "\u0459",
  "&ll;": "\u226A",
  "&llarr;": "\u21C7",
  "&llcorner;": "\u231E",
  "&llhard;": "\u296B",
  "&lltri;": "\u25FA",
  "&lmidot;": "\u0140",
  "&lmoust;": "\u23B0",
  "&lmoustache;": "\u23B0",
  "&lnE;": "\u2268",
  "&lnap;": "\u2A89",
  "&lnapprox;": "\u2A89",
  "&lne;": "\u2A87",
  "&lneq;": "\u2A87",
  "&lneqq;": "\u2268",
  "&lnsim;": "\u22E6",
  "&loang;": "\u27EC",
  "&loarr;": "\u21FD",
  "&lobrk;": "\u27E6",
  "&longleftarrow;": "\u27F5",
  "&longleftrightarrow;": "\u27F7",
  "&longmapsto;": "\u27FC",
  "&longrightarrow;": "\u27F6",
  "&looparrowleft;": "\u21AB",
  "&looparrowright;": "\u21AC",
  "&lopar;": "\u2985",
  "&lopf;": "\u{1D55D}",
  "&loplus;": "\u2A2D",
  "&lotimes;": "\u2A34",
  "&lowast;": "\u2217",
  "&lowbar;": "_",
  "&loz;": "\u25CA",
  "&lozenge;": "\u25CA",
  "&lozf;": "\u29EB",
  "&lpar;": "(",
  "&lparlt;": "\u2993",
  "&lrarr;": "\u21C6",
  "&lrcorner;": "\u231F",
  "&lrhar;": "\u21CB",
  "&lrhard;": "\u296D",
  "&lrm;": "\u200E",
  "&lrtri;": "\u22BF",
  "&lsaquo;": "\u2039",
  "&lscr;": "\u{1D4C1}",
  "&lsh;": "\u21B0",
  "&lsim;": "\u2272",
  "&lsime;": "\u2A8D",
  "&lsimg;": "\u2A8F",
  "&lsqb;": "[",
  "&lsquo;": "\u2018",
  "&lsquor;": "\u201A",
  "&lstrok;": "\u0142",
  "&lt": "<",
  "&lt;": "<",
  "&ltcc;": "\u2AA6",
  "&ltcir;": "\u2A79",
  "&ltdot;": "\u22D6",
  "&lthree;": "\u22CB",
  "&ltimes;": "\u22C9",
  "&ltlarr;": "\u2976",
  "&ltquest;": "\u2A7B",
  "&ltrPar;": "\u2996",
  "&ltri;": "\u25C3",
  "&ltrie;": "\u22B4",
  "&ltrif;": "\u25C2",
  "&lurdshar;": "\u294A",
  "&luruhar;": "\u2966",
  "&lvertneqq;": "\u2268\uFE00",
  "&lvnE;": "\u2268\uFE00",
  "&mDDot;": "\u223A",
  "&macr": "\xAF",
  "&macr;": "\xAF",
  "&male;": "\u2642",
  "&malt;": "\u2720",
  "&maltese;": "\u2720",
  "&map;": "\u21A6",
  "&mapsto;": "\u21A6",
  "&mapstodown;": "\u21A7",
  "&mapstoleft;": "\u21A4",
  "&mapstoup;": "\u21A5",
  "&marker;": "\u25AE",
  "&mcomma;": "\u2A29",
  "&mcy;": "\u043C",
  "&mdash;": "\u2014",
  "&measuredangle;": "\u2221",
  "&mfr;": "\u{1D52A}",
  "&mho;": "\u2127",
  "&micro": "\xB5",
  "&micro;": "\xB5",
  "&mid;": "\u2223",
  "&midast;": "*",
  "&midcir;": "\u2AF0",
  "&middot": "\xB7",
  "&middot;": "\xB7",
  "&minus;": "\u2212",
  "&minusb;": "\u229F",
  "&minusd;": "\u2238",
  "&minusdu;": "\u2A2A",
  "&mlcp;": "\u2ADB",
  "&mldr;": "\u2026",
  "&mnplus;": "\u2213",
  "&models;": "\u22A7",
  "&mopf;": "\u{1D55E}",
  "&mp;": "\u2213",
  "&mscr;": "\u{1D4C2}",
  "&mstpos;": "\u223E",
  "&mu;": "\u03BC",
  "&multimap;": "\u22B8",
  "&mumap;": "\u22B8",
  "&nGg;": "\u22D9\u0338",
  "&nGt;": "\u226B\u20D2",
  "&nGtv;": "\u226B\u0338",
  "&nLeftarrow;": "\u21CD",
  "&nLeftrightarrow;": "\u21CE",
  "&nLl;": "\u22D8\u0338",
  "&nLt;": "\u226A\u20D2",
  "&nLtv;": "\u226A\u0338",
  "&nRightarrow;": "\u21CF",
  "&nVDash;": "\u22AF",
  "&nVdash;": "\u22AE",
  "&nabla;": "\u2207",
  "&nacute;": "\u0144",
  "&nang;": "\u2220\u20D2",
  "&nap;": "\u2249",
  "&napE;": "\u2A70\u0338",
  "&napid;": "\u224B\u0338",
  "&napos;": "\u0149",
  "&napprox;": "\u2249",
  "&natur;": "\u266E",
  "&natural;": "\u266E",
  "&naturals;": "\u2115",
  "&nbsp": "\xA0",
  "&nbsp;": "\xA0",
  "&nbump;": "\u224E\u0338",
  "&nbumpe;": "\u224F\u0338",
  "&ncap;": "\u2A43",
  "&ncaron;": "\u0148",
  "&ncedil;": "\u0146",
  "&ncong;": "\u2247",
  "&ncongdot;": "\u2A6D\u0338",
  "&ncup;": "\u2A42",
  "&ncy;": "\u043D",
  "&ndash;": "\u2013",
  "&ne;": "\u2260",
  "&neArr;": "\u21D7",
  "&nearhk;": "\u2924",
  "&nearr;": "\u2197",
  "&nearrow;": "\u2197",
  "&nedot;": "\u2250\u0338",
  "&nequiv;": "\u2262",
  "&nesear;": "\u2928",
  "&nesim;": "\u2242\u0338",
  "&nexist;": "\u2204",
  "&nexists;": "\u2204",
  "&nfr;": "\u{1D52B}",
  "&ngE;": "\u2267\u0338",
  "&nge;": "\u2271",
  "&ngeq;": "\u2271",
  "&ngeqq;": "\u2267\u0338",
  "&ngeqslant;": "\u2A7E\u0338",
  "&nges;": "\u2A7E\u0338",
  "&ngsim;": "\u2275",
  "&ngt;": "\u226F",
  "&ngtr;": "\u226F",
  "&nhArr;": "\u21CE",
  "&nharr;": "\u21AE",
  "&nhpar;": "\u2AF2",
  "&ni;": "\u220B",
  "&nis;": "\u22FC",
  "&nisd;": "\u22FA",
  "&niv;": "\u220B",
  "&njcy;": "\u045A",
  "&nlArr;": "\u21CD",
  "&nlE;": "\u2266\u0338",
  "&nlarr;": "\u219A",
  "&nldr;": "\u2025",
  "&nle;": "\u2270",
  "&nleftarrow;": "\u219A",
  "&nleftrightarrow;": "\u21AE",
  "&nleq;": "\u2270",
  "&nleqq;": "\u2266\u0338",
  "&nleqslant;": "\u2A7D\u0338",
  "&nles;": "\u2A7D\u0338",
  "&nless;": "\u226E",
  "&nlsim;": "\u2274",
  "&nlt;": "\u226E",
  "&nltri;": "\u22EA",
  "&nltrie;": "\u22EC",
  "&nmid;": "\u2224",
  "&nopf;": "\u{1D55F}",
  "&not": "\xAC",
  "&not;": "\xAC",
  "&notin;": "\u2209",
  "&notinE;": "\u22F9\u0338",
  "&notindot;": "\u22F5\u0338",
  "&notinva;": "\u2209",
  "&notinvb;": "\u22F7",
  "&notinvc;": "\u22F6",
  "&notni;": "\u220C",
  "&notniva;": "\u220C",
  "&notnivb;": "\u22FE",
  "&notnivc;": "\u22FD",
  "&npar;": "\u2226",
  "&nparallel;": "\u2226",
  "&nparsl;": "\u2AFD\u20E5",
  "&npart;": "\u2202\u0338",
  "&npolint;": "\u2A14",
  "&npr;": "\u2280",
  "&nprcue;": "\u22E0",
  "&npre;": "\u2AAF\u0338",
  "&nprec;": "\u2280",
  "&npreceq;": "\u2AAF\u0338",
  "&nrArr;": "\u21CF",
  "&nrarr;": "\u219B",
  "&nrarrc;": "\u2933\u0338",
  "&nrarrw;": "\u219D\u0338",
  "&nrightarrow;": "\u219B",
  "&nrtri;": "\u22EB",
  "&nrtrie;": "\u22ED",
  "&nsc;": "\u2281",
  "&nsccue;": "\u22E1",
  "&nsce;": "\u2AB0\u0338",
  "&nscr;": "\u{1D4C3}",
  "&nshortmid;": "\u2224",
  "&nshortparallel;": "\u2226",
  "&nsim;": "\u2241",
  "&nsime;": "\u2244",
  "&nsimeq;": "\u2244",
  "&nsmid;": "\u2224",
  "&nspar;": "\u2226",
  "&nsqsube;": "\u22E2",
  "&nsqsupe;": "\u22E3",
  "&nsub;": "\u2284",
  "&nsubE;": "\u2AC5\u0338",
  "&nsube;": "\u2288",
  "&nsubset;": "\u2282\u20D2",
  "&nsubseteq;": "\u2288",
  "&nsubseteqq;": "\u2AC5\u0338",
  "&nsucc;": "\u2281",
  "&nsucceq;": "\u2AB0\u0338",
  "&nsup;": "\u2285",
  "&nsupE;": "\u2AC6\u0338",
  "&nsupe;": "\u2289",
  "&nsupset;": "\u2283\u20D2",
  "&nsupseteq;": "\u2289",
  "&nsupseteqq;": "\u2AC6\u0338",
  "&ntgl;": "\u2279",
  "&ntilde": "\xF1",
  "&ntilde;": "\xF1",
  "&ntlg;": "\u2278",
  "&ntriangleleft;": "\u22EA",
  "&ntrianglelefteq;": "\u22EC",
  "&ntriangleright;": "\u22EB",
  "&ntrianglerighteq;": "\u22ED",
  "&nu;": "\u03BD",
  "&num;": "#",
  "&numero;": "\u2116",
  "&numsp;": "\u2007",
  "&nvDash;": "\u22AD",
  "&nvHarr;": "\u2904",
  "&nvap;": "\u224D\u20D2",
  "&nvdash;": "\u22AC",
  "&nvge;": "\u2265\u20D2",
  "&nvgt;": ">\u20D2",
  "&nvinfin;": "\u29DE",
  "&nvlArr;": "\u2902",
  "&nvle;": "\u2264\u20D2",
  "&nvlt;": "<\u20D2",
  "&nvltrie;": "\u22B4\u20D2",
  "&nvrArr;": "\u2903",
  "&nvrtrie;": "\u22B5\u20D2",
  "&nvsim;": "\u223C\u20D2",
  "&nwArr;": "\u21D6",
  "&nwarhk;": "\u2923",
  "&nwarr;": "\u2196",
  "&nwarrow;": "\u2196",
  "&nwnear;": "\u2927",
  "&oS;": "\u24C8",
  "&oacute": "\xF3",
  "&oacute;": "\xF3",
  "&oast;": "\u229B",
  "&ocir;": "\u229A",
  "&ocirc": "\xF4",
  "&ocirc;": "\xF4",
  "&ocy;": "\u043E",
  "&odash;": "\u229D",
  "&odblac;": "\u0151",
  "&odiv;": "\u2A38",
  "&odot;": "\u2299",
  "&odsold;": "\u29BC",
  "&oelig;": "\u0153",
  "&ofcir;": "\u29BF",
  "&ofr;": "\u{1D52C}",
  "&ogon;": "\u02DB",
  "&ograve": "\xF2",
  "&ograve;": "\xF2",
  "&ogt;": "\u29C1",
  "&ohbar;": "\u29B5",
  "&ohm;": "\u03A9",
  "&oint;": "\u222E",
  "&olarr;": "\u21BA",
  "&olcir;": "\u29BE",
  "&olcross;": "\u29BB",
  "&oline;": "\u203E",
  "&olt;": "\u29C0",
  "&omacr;": "\u014D",
  "&omega;": "\u03C9",
  "&omicron;": "\u03BF",
  "&omid;": "\u29B6",
  "&ominus;": "\u2296",
  "&oopf;": "\u{1D560}",
  "&opar;": "\u29B7",
  "&operp;": "\u29B9",
  "&oplus;": "\u2295",
  "&or;": "\u2228",
  "&orarr;": "\u21BB",
  "&ord;": "\u2A5D",
  "&order;": "\u2134",
  "&orderof;": "\u2134",
  "&ordf": "\xAA",
  "&ordf;": "\xAA",
  "&ordm": "\xBA",
  "&ordm;": "\xBA",
  "&origof;": "\u22B6",
  "&oror;": "\u2A56",
  "&orslope;": "\u2A57",
  "&orv;": "\u2A5B",
  "&oscr;": "\u2134",
  "&oslash": "\xF8",
  "&oslash;": "\xF8",
  "&osol;": "\u2298",
  "&otilde": "\xF5",
  "&otilde;": "\xF5",
  "&otimes;": "\u2297",
  "&otimesas;": "\u2A36",
  "&ouml": "\xF6",
  "&ouml;": "\xF6",
  "&ovbar;": "\u233D",
  "&par;": "\u2225",
  "&para": "\xB6",
  "&para;": "\xB6",
  "&parallel;": "\u2225",
  "&parsim;": "\u2AF3",
  "&parsl;": "\u2AFD",
  "&part;": "\u2202",
  "&pcy;": "\u043F",
  "&percnt;": "%",
  "&period;": ".",
  "&permil;": "\u2030",
  "&perp;": "\u22A5",
  "&pertenk;": "\u2031",
  "&pfr;": "\u{1D52D}",
  "&phi;": "\u03C6",
  "&phiv;": "\u03D5",
  "&phmmat;": "\u2133",
  "&phone;": "\u260E",
  "&pi;": "\u03C0",
  "&pitchfork;": "\u22D4",
  "&piv;": "\u03D6",
  "&planck;": "\u210F",
  "&planckh;": "\u210E",
  "&plankv;": "\u210F",
  "&plus;": "+",
  "&plusacir;": "\u2A23",
  "&plusb;": "\u229E",
  "&pluscir;": "\u2A22",
  "&plusdo;": "\u2214",
  "&plusdu;": "\u2A25",
  "&pluse;": "\u2A72",
  "&plusmn": "\xB1",
  "&plusmn;": "\xB1",
  "&plussim;": "\u2A26",
  "&plustwo;": "\u2A27",
  "&pm;": "\xB1",
  "&pointint;": "\u2A15",
  "&popf;": "\u{1D561}",
  "&pound": "\xA3",
  "&pound;": "\xA3",
  "&pr;": "\u227A",
  "&prE;": "\u2AB3",
  "&prap;": "\u2AB7",
  "&prcue;": "\u227C",
  "&pre;": "\u2AAF",
  "&prec;": "\u227A",
  "&precapprox;": "\u2AB7",
  "&preccurlyeq;": "\u227C",
  "&preceq;": "\u2AAF",
  "&precnapprox;": "\u2AB9",
  "&precneqq;": "\u2AB5",
  "&precnsim;": "\u22E8",
  "&precsim;": "\u227E",
  "&prime;": "\u2032",
  "&primes;": "\u2119",
  "&prnE;": "\u2AB5",
  "&prnap;": "\u2AB9",
  "&prnsim;": "\u22E8",
  "&prod;": "\u220F",
  "&profalar;": "\u232E",
  "&profline;": "\u2312",
  "&profsurf;": "\u2313",
  "&prop;": "\u221D",
  "&propto;": "\u221D",
  "&prsim;": "\u227E",
  "&prurel;": "\u22B0",
  "&pscr;": "\u{1D4C5}",
  "&psi;": "\u03C8",
  "&puncsp;": "\u2008",
  "&qfr;": "\u{1D52E}",
  "&qint;": "\u2A0C",
  "&qopf;": "\u{1D562}",
  "&qprime;": "\u2057",
  "&qscr;": "\u{1D4C6}",
  "&quaternions;": "\u210D",
  "&quatint;": "\u2A16",
  "&quest;": "?",
  "&questeq;": "\u225F",
  "&quot": '"',
  "&quot;": '"',
  "&rAarr;": "\u21DB",
  "&rArr;": "\u21D2",
  "&rAtail;": "\u291C",
  "&rBarr;": "\u290F",
  "&rHar;": "\u2964",
  "&race;": "\u223D\u0331",
  "&racute;": "\u0155",
  "&radic;": "\u221A",
  "&raemptyv;": "\u29B3",
  "&rang;": "\u27E9",
  "&rangd;": "\u2992",
  "&range;": "\u29A5",
  "&rangle;": "\u27E9",
  "&raquo": "\xBB",
  "&raquo;": "\xBB",
  "&rarr;": "\u2192",
  "&rarrap;": "\u2975",
  "&rarrb;": "\u21E5",
  "&rarrbfs;": "\u2920",
  "&rarrc;": "\u2933",
  "&rarrfs;": "\u291E",
  "&rarrhk;": "\u21AA",
  "&rarrlp;": "\u21AC",
  "&rarrpl;": "\u2945",
  "&rarrsim;": "\u2974",
  "&rarrtl;": "\u21A3",
  "&rarrw;": "\u219D",
  "&ratail;": "\u291A",
  "&ratio;": "\u2236",
  "&rationals;": "\u211A",
  "&rbarr;": "\u290D",
  "&rbbrk;": "\u2773",
  "&rbrace;": "}",
  "&rbrack;": "]",
  "&rbrke;": "\u298C",
  "&rbrksld;": "\u298E",
  "&rbrkslu;": "\u2990",
  "&rcaron;": "\u0159",
  "&rcedil;": "\u0157",
  "&rceil;": "\u2309",
  "&rcub;": "}",
  "&rcy;": "\u0440",
  "&rdca;": "\u2937",
  "&rdldhar;": "\u2969",
  "&rdquo;": "\u201D",
  "&rdquor;": "\u201D",
  "&rdsh;": "\u21B3",
  "&real;": "\u211C",
  "&realine;": "\u211B",
  "&realpart;": "\u211C",
  "&reals;": "\u211D",
  "&rect;": "\u25AD",
  "&reg": "\xAE",
  "&reg;": "\xAE",
  "&rfisht;": "\u297D",
  "&rfloor;": "\u230B",
  "&rfr;": "\u{1D52F}",
  "&rhard;": "\u21C1",
  "&rharu;": "\u21C0",
  "&rharul;": "\u296C",
  "&rho;": "\u03C1",
  "&rhov;": "\u03F1",
  "&rightarrow;": "\u2192",
  "&rightarrowtail;": "\u21A3",
  "&rightharpoondown;": "\u21C1",
  "&rightharpoonup;": "\u21C0",
  "&rightleftarrows;": "\u21C4",
  "&rightleftharpoons;": "\u21CC",
  "&rightrightarrows;": "\u21C9",
  "&rightsquigarrow;": "\u219D",
  "&rightthreetimes;": "\u22CC",
  "&ring;": "\u02DA",
  "&risingdotseq;": "\u2253",
  "&rlarr;": "\u21C4",
  "&rlhar;": "\u21CC",
  "&rlm;": "\u200F",
  "&rmoust;": "\u23B1",
  "&rmoustache;": "\u23B1",
  "&rnmid;": "\u2AEE",
  "&roang;": "\u27ED",
  "&roarr;": "\u21FE",
  "&robrk;": "\u27E7",
  "&ropar;": "\u2986",
  "&ropf;": "\u{1D563}",
  "&roplus;": "\u2A2E",
  "&rotimes;": "\u2A35",
  "&rpar;": ")",
  "&rpargt;": "\u2994",
  "&rppolint;": "\u2A12",
  "&rrarr;": "\u21C9",
  "&rsaquo;": "\u203A",
  "&rscr;": "\u{1D4C7}",
  "&rsh;": "\u21B1",
  "&rsqb;": "]",
  "&rsquo;": "\u2019",
  "&rsquor;": "\u2019",
  "&rthree;": "\u22CC",
  "&rtimes;": "\u22CA",
  "&rtri;": "\u25B9",
  "&rtrie;": "\u22B5",
  "&rtrif;": "\u25B8",
  "&rtriltri;": "\u29CE",
  "&ruluhar;": "\u2968",
  "&rx;": "\u211E",
  "&sacute;": "\u015B",
  "&sbquo;": "\u201A",
  "&sc;": "\u227B",
  "&scE;": "\u2AB4",
  "&scap;": "\u2AB8",
  "&scaron;": "\u0161",
  "&sccue;": "\u227D",
  "&sce;": "\u2AB0",
  "&scedil;": "\u015F",
  "&scirc;": "\u015D",
  "&scnE;": "\u2AB6",
  "&scnap;": "\u2ABA",
  "&scnsim;": "\u22E9",
  "&scpolint;": "\u2A13",
  "&scsim;": "\u227F",
  "&scy;": "\u0441",
  "&sdot;": "\u22C5",
  "&sdotb;": "\u22A1",
  "&sdote;": "\u2A66",
  "&seArr;": "\u21D8",
  "&searhk;": "\u2925",
  "&searr;": "\u2198",
  "&searrow;": "\u2198",
  "&sect": "\xA7",
  "&sect;": "\xA7",
  "&semi;": ";",
  "&seswar;": "\u2929",
  "&setminus;": "\u2216",
  "&setmn;": "\u2216",
  "&sext;": "\u2736",
  "&sfr;": "\u{1D530}",
  "&sfrown;": "\u2322",
  "&sharp;": "\u266F",
  "&shchcy;": "\u0449",
  "&shcy;": "\u0448",
  "&shortmid;": "\u2223",
  "&shortparallel;": "\u2225",
  "&shy": "\xAD",
  "&shy;": "\xAD",
  "&sigma;": "\u03C3",
  "&sigmaf;": "\u03C2",
  "&sigmav;": "\u03C2",
  "&sim;": "\u223C",
  "&simdot;": "\u2A6A",
  "&sime;": "\u2243",
  "&simeq;": "\u2243",
  "&simg;": "\u2A9E",
  "&simgE;": "\u2AA0",
  "&siml;": "\u2A9D",
  "&simlE;": "\u2A9F",
  "&simne;": "\u2246",
  "&simplus;": "\u2A24",
  "&simrarr;": "\u2972",
  "&slarr;": "\u2190",
  "&smallsetminus;": "\u2216",
  "&smashp;": "\u2A33",
  "&smeparsl;": "\u29E4",
  "&smid;": "\u2223",
  "&smile;": "\u2323",
  "&smt;": "\u2AAA",
  "&smte;": "\u2AAC",
  "&smtes;": "\u2AAC\uFE00",
  "&softcy;": "\u044C",
  "&sol;": "/",
  "&solb;": "\u29C4",
  "&solbar;": "\u233F",
  "&sopf;": "\u{1D564}",
  "&spades;": "\u2660",
  "&spadesuit;": "\u2660",
  "&spar;": "\u2225",
  "&sqcap;": "\u2293",
  "&sqcaps;": "\u2293\uFE00",
  "&sqcup;": "\u2294",
  "&sqcups;": "\u2294\uFE00",
  "&sqsub;": "\u228F",
  "&sqsube;": "\u2291",
  "&sqsubset;": "\u228F",
  "&sqsubseteq;": "\u2291",
  "&sqsup;": "\u2290",
  "&sqsupe;": "\u2292",
  "&sqsupset;": "\u2290",
  "&sqsupseteq;": "\u2292",
  "&squ;": "\u25A1",
  "&square;": "\u25A1",
  "&squarf;": "\u25AA",
  "&squf;": "\u25AA",
  "&srarr;": "\u2192",
  "&sscr;": "\u{1D4C8}",
  "&ssetmn;": "\u2216",
  "&ssmile;": "\u2323",
  "&sstarf;": "\u22C6",
  "&star;": "\u2606",
  "&starf;": "\u2605",
  "&straightepsilon;": "\u03F5",
  "&straightphi;": "\u03D5",
  "&strns;": "\xAF",
  "&sub;": "\u2282",
  "&subE;": "\u2AC5",
  "&subdot;": "\u2ABD",
  "&sube;": "\u2286",
  "&subedot;": "\u2AC3",
  "&submult;": "\u2AC1",
  "&subnE;": "\u2ACB",
  "&subne;": "\u228A",
  "&subplus;": "\u2ABF",
  "&subrarr;": "\u2979",
  "&subset;": "\u2282",
  "&subseteq;": "\u2286",
  "&subseteqq;": "\u2AC5",
  "&subsetneq;": "\u228A",
  "&subsetneqq;": "\u2ACB",
  "&subsim;": "\u2AC7",
  "&subsub;": "\u2AD5",
  "&subsup;": "\u2AD3",
  "&succ;": "\u227B",
  "&succapprox;": "\u2AB8",
  "&succcurlyeq;": "\u227D",
  "&succeq;": "\u2AB0",
  "&succnapprox;": "\u2ABA",
  "&succneqq;": "\u2AB6",
  "&succnsim;": "\u22E9",
  "&succsim;": "\u227F",
  "&sum;": "\u2211",
  "&sung;": "\u266A",
  "&sup1": "\xB9",
  "&sup1;": "\xB9",
  "&sup2": "\xB2",
  "&sup2;": "\xB2",
  "&sup3": "\xB3",
  "&sup3;": "\xB3",
  "&sup;": "\u2283",
  "&supE;": "\u2AC6",
  "&supdot;": "\u2ABE",
  "&supdsub;": "\u2AD8",
  "&supe;": "\u2287",
  "&supedot;": "\u2AC4",
  "&suphsol;": "\u27C9",
  "&suphsub;": "\u2AD7",
  "&suplarr;": "\u297B",
  "&supmult;": "\u2AC2",
  "&supnE;": "\u2ACC",
  "&supne;": "\u228B",
  "&supplus;": "\u2AC0",
  "&supset;": "\u2283",
  "&supseteq;": "\u2287",
  "&supseteqq;": "\u2AC6",
  "&supsetneq;": "\u228B",
  "&supsetneqq;": "\u2ACC",
  "&supsim;": "\u2AC8",
  "&supsub;": "\u2AD4",
  "&supsup;": "\u2AD6",
  "&swArr;": "\u21D9",
  "&swarhk;": "\u2926",
  "&swarr;": "\u2199",
  "&swarrow;": "\u2199",
  "&swnwar;": "\u292A",
  "&szlig": "\xDF",
  "&szlig;": "\xDF",
  "&target;": "\u2316",
  "&tau;": "\u03C4",
  "&tbrk;": "\u23B4",
  "&tcaron;": "\u0165",
  "&tcedil;": "\u0163",
  "&tcy;": "\u0442",
  "&tdot;": "\u20DB",
  "&telrec;": "\u2315",
  "&tfr;": "\u{1D531}",
  "&there4;": "\u2234",
  "&therefore;": "\u2234",
  "&theta;": "\u03B8",
  "&thetasym;": "\u03D1",
  "&thetav;": "\u03D1",
  "&thickapprox;": "\u2248",
  "&thicksim;": "\u223C",
  "&thinsp;": "\u2009",
  "&thkap;": "\u2248",
  "&thksim;": "\u223C",
  "&thorn": "\xFE",
  "&thorn;": "\xFE",
  "&tilde;": "\u02DC",
  "&times": "\xD7",
  "&times;": "\xD7",
  "&timesb;": "\u22A0",
  "&timesbar;": "\u2A31",
  "&timesd;": "\u2A30",
  "&tint;": "\u222D",
  "&toea;": "\u2928",
  "&top;": "\u22A4",
  "&topbot;": "\u2336",
  "&topcir;": "\u2AF1",
  "&topf;": "\u{1D565}",
  "&topfork;": "\u2ADA",
  "&tosa;": "\u2929",
  "&tprime;": "\u2034",
  "&trade;": "\u2122",
  "&triangle;": "\u25B5",
  "&triangledown;": "\u25BF",
  "&triangleleft;": "\u25C3",
  "&trianglelefteq;": "\u22B4",
  "&triangleq;": "\u225C",
  "&triangleright;": "\u25B9",
  "&trianglerighteq;": "\u22B5",
  "&tridot;": "\u25EC",
  "&trie;": "\u225C",
  "&triminus;": "\u2A3A",
  "&triplus;": "\u2A39",
  "&trisb;": "\u29CD",
  "&tritime;": "\u2A3B",
  "&trpezium;": "\u23E2",
  "&tscr;": "\u{1D4C9}",
  "&tscy;": "\u0446",
  "&tshcy;": "\u045B",
  "&tstrok;": "\u0167",
  "&twixt;": "\u226C",
  "&twoheadleftarrow;": "\u219E",
  "&twoheadrightarrow;": "\u21A0",
  "&uArr;": "\u21D1",
  "&uHar;": "\u2963",
  "&uacute": "\xFA",
  "&uacute;": "\xFA",
  "&uarr;": "\u2191",
  "&ubrcy;": "\u045E",
  "&ubreve;": "\u016D",
  "&ucirc": "\xFB",
  "&ucirc;": "\xFB",
  "&ucy;": "\u0443",
  "&udarr;": "\u21C5",
  "&udblac;": "\u0171",
  "&udhar;": "\u296E",
  "&ufisht;": "\u297E",
  "&ufr;": "\u{1D532}",
  "&ugrave": "\xF9",
  "&ugrave;": "\xF9",
  "&uharl;": "\u21BF",
  "&uharr;": "\u21BE",
  "&uhblk;": "\u2580",
  "&ulcorn;": "\u231C",
  "&ulcorner;": "\u231C",
  "&ulcrop;": "\u230F",
  "&ultri;": "\u25F8",
  "&umacr;": "\u016B",
  "&uml": "\xA8",
  "&uml;": "\xA8",
  "&uogon;": "\u0173",
  "&uopf;": "\u{1D566}",
  "&uparrow;": "\u2191",
  "&updownarrow;": "\u2195",
  "&upharpoonleft;": "\u21BF",
  "&upharpoonright;": "\u21BE",
  "&uplus;": "\u228E",
  "&upsi;": "\u03C5",
  "&upsih;": "\u03D2",
  "&upsilon;": "\u03C5",
  "&upuparrows;": "\u21C8",
  "&urcorn;": "\u231D",
  "&urcorner;": "\u231D",
  "&urcrop;": "\u230E",
  "&uring;": "\u016F",
  "&urtri;": "\u25F9",
  "&uscr;": "\u{1D4CA}",
  "&utdot;": "\u22F0",
  "&utilde;": "\u0169",
  "&utri;": "\u25B5",
  "&utrif;": "\u25B4",
  "&uuarr;": "\u21C8",
  "&uuml": "\xFC",
  "&uuml;": "\xFC",
  "&uwangle;": "\u29A7",
  "&vArr;": "\u21D5",
  "&vBar;": "\u2AE8",
  "&vBarv;": "\u2AE9",
  "&vDash;": "\u22A8",
  "&vangrt;": "\u299C",
  "&varepsilon;": "\u03F5",
  "&varkappa;": "\u03F0",
  "&varnothing;": "\u2205",
  "&varphi;": "\u03D5",
  "&varpi;": "\u03D6",
  "&varpropto;": "\u221D",
  "&varr;": "\u2195",
  "&varrho;": "\u03F1",
  "&varsigma;": "\u03C2",
  "&varsubsetneq;": "\u228A\uFE00",
  "&varsubsetneqq;": "\u2ACB\uFE00",
  "&varsupsetneq;": "\u228B\uFE00",
  "&varsupsetneqq;": "\u2ACC\uFE00",
  "&vartheta;": "\u03D1",
  "&vartriangleleft;": "\u22B2",
  "&vartriangleright;": "\u22B3",
  "&vcy;": "\u0432",
  "&vdash;": "\u22A2",
  "&vee;": "\u2228",
  "&veebar;": "\u22BB",
  "&veeeq;": "\u225A",
  "&vellip;": "\u22EE",
  "&verbar;": "|",
  "&vert;": "|",
  "&vfr;": "\u{1D533}",
  "&vltri;": "\u22B2",
  "&vnsub;": "\u2282\u20D2",
  "&vnsup;": "\u2283\u20D2",
  "&vopf;": "\u{1D567}",
  "&vprop;": "\u221D",
  "&vrtri;": "\u22B3",
  "&vscr;": "\u{1D4CB}",
  "&vsubnE;": "\u2ACB\uFE00",
  "&vsubne;": "\u228A\uFE00",
  "&vsupnE;": "\u2ACC\uFE00",
  "&vsupne;": "\u228B\uFE00",
  "&vzigzag;": "\u299A",
  "&wcirc;": "\u0175",
  "&wedbar;": "\u2A5F",
  "&wedge;": "\u2227",
  "&wedgeq;": "\u2259",
  "&weierp;": "\u2118",
  "&wfr;": "\u{1D534}",
  "&wopf;": "\u{1D568}",
  "&wp;": "\u2118",
  "&wr;": "\u2240",
  "&wreath;": "\u2240",
  "&wscr;": "\u{1D4CC}",
  "&xcap;": "\u22C2",
  "&xcirc;": "\u25EF",
  "&xcup;": "\u22C3",
  "&xdtri;": "\u25BD",
  "&xfr;": "\u{1D535}",
  "&xhArr;": "\u27FA",
  "&xharr;": "\u27F7",
  "&xi;": "\u03BE",
  "&xlArr;": "\u27F8",
  "&xlarr;": "\u27F5",
  "&xmap;": "\u27FC",
  "&xnis;": "\u22FB",
  "&xodot;": "\u2A00",
  "&xopf;": "\u{1D569}",
  "&xoplus;": "\u2A01",
  "&xotime;": "\u2A02",
  "&xrArr;": "\u27F9",
  "&xrarr;": "\u27F6",
  "&xscr;": "\u{1D4CD}",
  "&xsqcup;": "\u2A06",
  "&xuplus;": "\u2A04",
  "&xutri;": "\u25B3",
  "&xvee;": "\u22C1",
  "&xwedge;": "\u22C0",
  "&yacute": "\xFD",
  "&yacute;": "\xFD",
  "&yacy;": "\u044F",
  "&ycirc;": "\u0177",
  "&ycy;": "\u044B",
  "&yen": "\xA5",
  "&yen;": "\xA5",
  "&yfr;": "\u{1D536}",
  "&yicy;": "\u0457",
  "&yopf;": "\u{1D56A}",
  "&yscr;": "\u{1D4CE}",
  "&yucy;": "\u044E",
  "&yuml": "\xFF",
  "&yuml;": "\xFF",
  "&zacute;": "\u017A",
  "&zcaron;": "\u017E",
  "&zcy;": "\u0437",
  "&zdot;": "\u017C",
  "&zeetrf;": "\u2128",
  "&zeta;": "\u03B6",
  "&zfr;": "\u{1D537}",
  "&zhcy;": "\u0436",
  "&zigrarr;": "\u21DD",
  "&zopf;": "\u{1D56B}",
  "&zscr;": "\u{1D4CF}",
  "&zwj;": "\u200D",
  "&zwnj;": "\u200C"
};

// node_modules/postal-mime/dist/esm/text-format.js
var C1_ENTITY_REPLACEMENTS = /* @__PURE__ */ new Map([
  [128, 8364],
  [130, 8218],
  [131, 402],
  [132, 8222],
  [133, 8230],
  [134, 8224],
  [135, 8225],
  [136, 710],
  [137, 8240],
  [138, 352],
  [139, 8249],
  [140, 338],
  [142, 381],
  [145, 8216],
  [146, 8217],
  [147, 8220],
  [148, 8221],
  [149, 8226],
  [150, 8211],
  [151, 8212],
  [152, 732],
  [153, 8482],
  [154, 353],
  [155, 8250],
  [156, 339],
  [158, 382],
  [159, 376]
]);
function decodeHTMLEntities(str) {
  return str.replace(/&(#\d+|#x[a-f0-9]+|[a-z]+\d*);?/gi, (match2, entity) => {
    if (typeof htmlEntities[match2] === "string") {
      return htmlEntities[match2];
    }
    if (entity.charAt(0) !== "#" || match2.charAt(match2.length - 1) !== ";") {
      return match2;
    }
    let codePoint;
    if (entity.charAt(1).toLowerCase() === "x") {
      codePoint = parseInt(entity.slice(2), 16);
    } else {
      codePoint = parseInt(entity.slice(1), 10);
    }
    let output = "";
    if (codePoint === 0 || codePoint >= 55296 && codePoint <= 57343 || codePoint > 1114111) {
      return "\uFFFD";
    }
    codePoint = C1_ENTITY_REPLACEMENTS.get(codePoint) ?? codePoint;
    if (codePoint > 65535) {
      codePoint -= 65536;
      output += String.fromCharCode(codePoint >>> 10 & 1023 | 55296);
      codePoint = 56320 | codePoint & 1023;
    }
    output += String.fromCharCode(codePoint);
    return output;
  });
}
var hexByte = (value) => value.toString(16).toUpperCase().padStart(2, "0");
function escapeHtml2(str) {
  return str.trim().replace(/[<>"'?&]/g, (c) => "&#x" + hexByte(c.charCodeAt(0)) + ";");
}
var MAILTO_UNSAFE = /[^A-Za-z0-9\-._~!$'()*+,;:@]+/g;
var PERCENT_ENCODED = Array.from({ length: 256 }, (_, byte) => "%" + hexByte(byte));
function encodeMailto(address) {
  return address.replace(MAILTO_UNSAFE, (run) => Array.from(textEncoder.encode(run), (byte) => PERCENT_ENCODED[byte]).join(""));
}
function textToHtml(str) {
  let html2 = escapeHtml2(str).replace(/\n/g, "<br />");
  return "<div>" + html2 + "</div>";
}
function createFinder(str, regex) {
  let searchedFrom = Infinity;
  let found = null;
  return (pos) => {
    if (pos < searchedFrom || found && pos > found.index) {
      regex.lastIndex = pos;
      found = regex.exec(str);
      searchedFrom = pos;
    }
    return found;
  };
}
function throughLastTag(str, process) {
  const end = str.lastIndexOf(">") + 1;
  return process(str.slice(0, end)) + str.slice(end);
}
function replaceClosedTags(str, pattern, replacement) {
  return throughLastTag(str, (head) => head.replace(pattern, replacement));
}
function replaceTags(str, prefix, pattern, replacement) {
  const parts = [];
  let copied = 0;
  let searchFrom = 0;
  while (true) {
    prefix.lastIndex = searchFrom;
    const candidate = prefix.exec(str);
    if (!candidate) {
      break;
    }
    const start = candidate.index;
    const gt = str.indexOf(">", start);
    if (gt < 0) {
      break;
    }
    pattern.lastIndex = start;
    const match2 = pattern.exec(str);
    if (!match2) {
      searchFrom = gt + 1;
      continue;
    }
    parts.push(str.slice(copied, start), replacement(...match2));
    copied = searchFrom = start + match2[0].length;
  }
  parts.push(str.slice(copied));
  return parts.join("");
}
function replaceBlocks(str, open, openToGt, close, closeToGt, replacement) {
  const nextGt = createFinder(str, />/g);
  const nextClose = createFinder(str, close);
  const parts = [];
  let copied = 0;
  let searchFrom = 0;
  while (true) {
    open.lastIndex = searchFrom;
    const opener = open.exec(str);
    if (!opener) {
      break;
    }
    const start = opener.index;
    searchFrom = start + 1;
    let from = start + opener[0].length;
    if (openToGt) {
      const gt = nextGt(from);
      if (!gt) {
        break;
      }
      from = gt.index + 1;
    }
    const closer = nextClose(from);
    if (!closer) {
      break;
    }
    let end = closer.index + closer[0].length;
    if (closeToGt) {
      const gt = nextGt(end);
      if (!gt) {
        break;
      }
      end = gt.index + 1;
    }
    parts.push(str.slice(copied, start), replacement);
    copied = searchFrom = end;
  }
  parts.push(str.slice(copied));
  return parts.join("");
}
function stripThroughLastTag(str, prefix) {
  const limit = str.lastIndexOf(">");
  let last = -1;
  prefix.lastIndex = 0;
  let match2;
  while ((match2 = prefix.exec(str)) && match2.index < limit) {
    last = match2.index;
  }
  return last < 0 ? str : str.slice(str.indexOf(">", last) + 1);
}
function stripFromFirstTag(str, prefix) {
  prefix.lastIndex = 0;
  const match2 = prefix.exec(str);
  return match2 && match2.index < str.lastIndexOf(">") ? str.slice(0, match2.index) : str;
}
function htmlToText(str) {
  str = str.replace(/\r\n|[\n\r\u2028\u2029]/g, "");
  str = replaceBlocks(str, /<!--/g, false, /-->/g, false, " ");
  str = replaceClosedTags(str, /<br\b[^>]*>/gi, "\n");
  str = replaceClosedTags(str, /<\/?(p|div|table|tr|td|th)\b[^>]*>/gi, "\n\n");
  str = replaceBlocks(str, /<script\b/gi, true, /<\/script\b/gi, true, " ");
  str = replaceBlocks(str, /<style\b/gi, true, /<\/style\b/gi, true, " ");
  str = stripThroughLastTag(str, /<body\b/gi);
  str = stripThroughLastTag(str, /<\/head\b/gi);
  str = stripThroughLastTag(str, /<!doctype\b/gi);
  str = stripFromFirstTag(str, /<\/body\b/gi);
  str = stripFromFirstTag(str, /<\/html\b/gi);
  str = throughLastTag(str, (head) => replaceTags(head, /<a\b/gi, /<a\b[^>]*href\s*=\s*["']?([^\s"']+)[^>]*>/iy, (match2, href) => ` (${href}) `));
  str = replaceClosedTags(str, /<\/?(span|em|i|strong|b|u|a)\b[^>]*>/gi, "");
  str = replaceTags(str, /<li\b/gi, /<li\b[^>]*>[\n\u0001\s]*/iy, () => "* ");
  str = replaceClosedTags(str, /<hr\b[^>]*>/g, "\n-------------\n");
  str = replaceClosedTags(str, /<[^>]*>/g, " ");
  str = str.replace(/\u0001/g, "\n").replace(/[ \t]+/g, " ").replace(/^\s+$/gm, "").replace(/\n\n+/g, "\n\n").replace(/^\n+/, "\n").replace(/\n+$/, "\n");
  str = decodeHTMLEntities(str);
  return str;
}
var dateFormatter = null;
function formatDate2(date) {
  if (typeof Intl === "undefined") {
    return date;
  }
  const parsed = new Date(date);
  if (isNaN(parsed.getTime())) {
    return date;
  }
  dateFormatter ??= new Intl.DateTimeFormat("default", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hour12: false
  });
  return dateFormatter.format(parsed);
}
function formatTextAddress(address) {
  return (address.name ? [address.name, `<${address.address}>`] : [address.address]).join(" ");
}
function formatTextAddresses(addresses) {
  let parts = [];
  let processAddress = (address, partCounter) => {
    if (partCounter) {
      parts.push(", ");
    }
    if (address.group) {
      let groupStart = `${address.name}:`;
      let groupEnd = `;`;
      parts.push(groupStart);
      address.group.forEach(processAddress);
      parts.push(groupEnd);
    } else {
      parts.push(formatTextAddress(address));
    }
  };
  addresses.forEach(processAddress);
  return parts.join("");
}
function formatHtmlAddress(address) {
  return `<a href="mailto:${escapeHtml2(encodeMailto(address.address))}" class="postal-email-address">${escapeHtml2(address.name || `<${address.address}>`)}</a>`;
}
function formatHtmlAddresses(addresses) {
  let parts = [];
  let processAddress = (address, partCounter) => {
    if (partCounter) {
      parts.push('<span class="postal-email-address-separator">, </span>');
    }
    if (address.group) {
      let groupStart = `<span class="postal-email-address-group">${escapeHtml2(address.name)}:</span>`;
      let groupEnd = `<span class="postal-email-address-group">;</span>`;
      parts.push(groupStart);
      address.group.forEach(processAddress);
      parts.push(groupEnd);
    } else {
      parts.push(formatHtmlAddress(address));
    }
  };
  addresses.forEach(processAddress);
  return parts.join(" ");
}
function foldLines(str, lineLength, afterSpace) {
  str = (str || "").toString();
  lineLength = lineLength || 76;
  let pos = 0, len = str.length, result = "", line, match2;
  while (pos < len) {
    line = str.slice(pos, pos + lineLength);
    if (line.length < lineLength) {
      result += line;
      break;
    }
    if (match2 = line.match(/^[^\n\r]*(\r?\n|\r)/)) {
      line = match2[0];
      result += line;
      pos += line.length;
      continue;
    } else if ((match2 = line.match(/(\s+)[^\s]*$/)) && match2[0].length - (afterSpace ? (match2[1] || "").length : 0) < line.length) {
      line = line.slice(0, line.length - (match2[0].length - (afterSpace ? (match2[1] || "").length : 0)));
    } else if (match2 = str.slice(pos + line.length).match(/^[^\s]+(\s*)/)) {
      line = line + match2[0].slice(0, match2[0].length - (!afterSpace ? (match2[1] || "").length : 0));
    }
    result += line;
    pos += line.length;
    if (pos < len) {
      result += "\r\n";
    }
  }
  return result;
}
function formatTextHeader(message) {
  let rows = [];
  if (message.from) {
    rows.push({ key: "From", val: formatTextAddresses([message.from]) });
  }
  if (message.subject) {
    rows.push({ key: "Subject", val: message.subject });
  }
  if (message.date) {
    rows.push({ key: "Date", val: formatDate2(message.date) });
  }
  if (message.to && message.to.length) {
    rows.push({ key: "To", val: formatTextAddresses(message.to) });
  }
  if (message.cc && message.cc.length) {
    rows.push({ key: "Cc", val: formatTextAddresses(message.cc) });
  }
  if (message.bcc && message.bcc.length) {
    rows.push({ key: "Bcc", val: formatTextAddresses(message.bcc) });
  }
  let maxKeyLength = rows.map((r) => r.key.length).reduce((acc, cur) => {
    return cur > acc ? cur : acc;
  }, 0);
  const lines = rows.flatMap((row) => {
    let sepLen = maxKeyLength - row.key.length;
    let prefix = `${row.key}: ${" ".repeat(sepLen)}`;
    let emptyPrefix = `${" ".repeat(row.key.length + 1)} ${" ".repeat(sepLen)}`;
    let foldedLines = foldLines(row.val, 80, true).split(/\r?\n/).map((line) => line.trim());
    return foldedLines.map((line, i) => `${i ? emptyPrefix : prefix}${line}`);
  });
  let maxLineLength = lines.map((r) => r.length).reduce((acc, cur) => {
    return cur > acc ? cur : acc;
  }, 0);
  let lineMarker = "-".repeat(maxLineLength);
  let template = `
${lineMarker}
${lines.join("\n")}
${lineMarker}
`;
  return template;
}
function formatHtmlHeader(message) {
  let rows = [];
  if (message.from) {
    rows.push(
      // through the plural formatter, because `From:` may hold RFC 5322 group syntax
      // and a group has no address of its own
      `<div class="postal-email-header-key">From</div><div class="postal-email-header-value">${formatHtmlAddresses([message.from])}</div>`
    );
  }
  if (message.subject) {
    rows.push(`<div class="postal-email-header-key">Subject</div><div class="postal-email-header-value postal-email-header-subject">${escapeHtml2(message.subject)}</div>`);
  }
  if (message.date) {
    rows.push(`<div class="postal-email-header-key">Date</div><div class="postal-email-header-value postal-email-header-date" data-date="${escapeHtml2(message.date)}">${escapeHtml2(formatDate2(message.date))}</div>`);
  }
  if (message.to && message.to.length) {
    rows.push(`<div class="postal-email-header-key">To</div><div class="postal-email-header-value">${formatHtmlAddresses(message.to)}</div>`);
  }
  if (message.cc && message.cc.length) {
    rows.push(`<div class="postal-email-header-key">Cc</div><div class="postal-email-header-value">${formatHtmlAddresses(message.cc)}</div>`);
  }
  if (message.bcc && message.bcc.length) {
    rows.push(`<div class="postal-email-header-key">Bcc</div><div class="postal-email-header-value">${formatHtmlAddresses(message.bcc)}</div>`);
  }
  let template = `<div class="postal-email-header">${rows.length ? '<div class="postal-email-header-row">' : ""}${rows.join('</div>\n<div class="postal-email-header-row">')}${rows.length ? "</div>" : ""}</div>`;
  return template;
}

// node_modules/postal-mime/dist/esm/address-parser.js
var TOKEN_OPERATOR = 1;
var TOKEN_NO_BREAK = 2;
var TOKEN_DIRTY = 4;
var TOKEN_ESCAPES = 8;
var TOKEN_STARTS_ESCAPED = 16;
var TOKEN_CONTROL = 32;
var TokenList = class {
  constructor(str) {
    this.str = str;
    this.slots = new Int32Array(48);
    this.length = 0;
    this.cleaned = /* @__PURE__ */ new Map();
  }
  /**
   * Appends a token
   *
   * @param kind Kind and flags of the token
   * @param start Offset of its first character
   * @param end Offset just past its last character
   * @return Index of the token
   */
  push(kind, start, end) {
    if ((this.length + 1) * 3 > this.slots.length) {
      const grown = new Int32Array(this.slots.length * 2);
      grown.set(this.slots);
      this.slots = grown;
    }
    const at = this.length * 3;
    this.slots[at] = kind;
    this.slots[at + 1] = start;
    this.slots[at + 2] = end;
    return this.length++;
  }
  /**
   * Offset of the first character of a token that is part of its value. A text run that is
   * no plain slice of the field still spans the whitespace and control characters its value
   * is trimmed of.
   */
  contentStart(index) {
    let start = this.slots[index * 3 + 1];
    const end = this.slots[index * 3 + 2];
    while (start < end && isDroppedCode(this.str.charCodeAt(start))) {
      start++;
    }
    return start;
  }
  /**
   * Offset just past the last character of a token that is part of its value
   */
  contentEnd(index) {
    const start = this.slots[index * 3 + 1];
    let end = this.slots[index * 3 + 2];
    while (end > start && isDroppedCode(this.str.charCodeAt(end - 1))) {
      end--;
    }
    return end;
  }
  /**
   * The character of an operator token, an empty string for a text run
   */
  operatorAt(index) {
    const at = index * 3;
    return this.slots[at] & TOKEN_OPERATOR ? this.str.charAt(this.slots[at + 1]) : "";
  }
  /**
   * Whether a token is an operator
   */
  isOperator(index) {
    return (this.slots[index * 3] & TOKEN_OPERATOR) !== 0;
  }
  /**
   * Whether the next character continues the run of a token without whitespace in between
   */
  noBreak(index) {
    return (this.slots[index * 3] & TOKEN_NO_BREAK) !== 0;
  }
  /**
   * Whether a control character was left out of the value of a token
   */
  hasControl(index) {
    return (this.slots[index * 3] & TOKEN_CONTROL) !== 0;
  }
  /**
   * Value of a token
   */
  value(index) {
    const cleaned = this.cleaned.get(index);
    if (cleaned !== void 0) {
      return cleaned;
    }
    return this.str.slice(this.slots[index * 3 + 1], this.slots[index * 3 + 2]);
  }
};
var HAS_WHITESPACE = /\s/;
var QUOTED_LOCAL_ADDR = /^("(?:[^"\\]|\\[\s\S])*"@\S+)(?:\s+([\s\S]+))?$/;
var ADDR_SPEC = /^[^@\s]+@[^@\s]+$/;
var LITERAL_ADDR_SPEC = /^[^@\s]+@\[[^[\]\\\s]*\]$/;
var QUOTED_LOCAL_DOMAIN = /^@(?:[^@\s"]+|\[[^[\]\\\s]*\])$/;
function isAddrSpec(value) {
  return ADDR_SPEC.test(value) || LITERAL_ADDR_SPEC.test(value);
}
var LOOSE_ADDR_SPEC = /^[^@\s]+@\S+$/;
var LOOSE_TEXT_ADDR = /\s*\b[^@\s]+@[^\s]+\b\s*/y;
var DOMAIN_LITERAL_TAIL = /@(\[[^[\]\\]*\])$/;
function domainAt(address) {
  const literal = address.charAt(address.length - 1) === "]" ? DOMAIN_LITERAL_TAIL.exec(address) : null;
  return literal ? address.length - literal[1].length - 1 : address.lastIndexOf("@");
}
function quoteLocalPart(address) {
  const lastAt = domainAt(address);
  if (lastAt < 0) {
    return address;
  }
  const user = address.substring(0, lastAt);
  if (/^[^\s"(),:;<>@[\\\]]+$/.test(user) || /^"(?:[^"\\]|\\[\s\S])*"$/.test(user)) {
    return address;
  }
  return '"' + user.replace(/["\\]/g, "\\$&") + '"@' + address.substring(lastAt + 1);
}
function isSpaceCode(code) {
  return code === 32 || code >= 9 && code <= 13 || code === 160 || code === 5760 || code >= 8192 && code <= 8202 || code === 8232 || code === 8233 || code === 8239 || code === 8287 || code === 12288 || code === 65279;
}
function isFoldingSpaceCode(code) {
  return code === 32 || code === 9 || code === 13 || code === 10;
}
function isFoldingGap(str, from, to) {
  for (let i = from; i < to; i++) {
    if (!isFoldingSpaceCode(str.charCodeAt(i))) {
      return false;
    }
  }
  return true;
}
function isDroppedCode(code) {
  return code < 32 || code === 127 || isSpaceCode(code);
}
function isWordCode(code) {
  return code >= 48 && code <= 57 || code >= 65 && code <= 90 || code >= 97 && code <= 122 || code === 95;
}
function isBoundary(text2, at) {
  return isWordCode(text2.charCodeAt(at - 1)) !== isWordCode(text2.charCodeAt(at));
}
function indexOfAt(text2, from, to) {
  for (let i = from; i < to; i++) {
    if (text2.charCodeAt(i) === 64) {
      return i;
    }
  }
  return -1;
}
var LEADING_QUOTED_STRING = /^"(?:[^"\\]|\\[\s\S])*"/;
function joinAtSpacing(value, at) {
  if (at < 0) {
    return value;
  }
  let start = at;
  while (start > 0 && isSpaceCode(value.charCodeAt(start - 1))) {
    start--;
  }
  let end = at + 1;
  while (end < value.length && isSpaceCode(value.charCodeAt(end))) {
    end++;
  }
  const joined = start === at && end === at + 1 ? value : value.slice(0, start) + "@" + value.slice(end);
  return joinDomainDotSpacing(joined, start);
}
var ASCII_ATEXT = new Uint8Array(128);
for (let code = 33; code < 127; code++) {
  ASCII_ATEXT[code] = '()<>[]:;@\\,."'.indexOf(String.fromCharCode(code)) < 0 ? 1 : 0;
}
function isAtextCode(code) {
  return code < 128 ? ASCII_ATEXT[code] === 1 : !isSpaceCode(code);
}
function joinDomainDotSpacing(value, at) {
  const len = value.length;
  let pos = at + 1;
  let spaced = false;
  for (; ; ) {
    const labelStart = pos;
    while (pos < len && isAtextCode(value.charCodeAt(pos))) {
      pos++;
    }
    if (pos === labelStart) {
      break;
    }
    let next = pos;
    while (next < len && isFoldingSpaceCode(value.charCodeAt(next))) {
      next++;
    }
    if (value.charCodeAt(next) !== 46) {
      break;
    }
    next++;
    while (next < len && isFoldingSpaceCode(value.charCodeAt(next))) {
      next++;
    }
    if (next >= len || !isAtextCode(value.charCodeAt(next))) {
      break;
    }
    spaced = spaced || next !== pos + 1;
    pos = next;
  }
  if (!spaced) {
    return value;
  }
  let domain = "";
  for (let k = at + 1; k < pos; k++) {
    if (!isFoldingSpaceCode(value.charCodeAt(k))) {
      domain += value.charAt(k);
    }
  }
  return value.slice(0, at + 1) + domain + value.slice(pos);
}
function collapseAtSpacing(value) {
  const quoted = LEADING_QUOTED_STRING.exec(value);
  if (quoted) {
    let at2 = quoted[0].length;
    while (at2 < value.length && isSpaceCode(value.charCodeAt(at2))) {
      at2++;
    }
    if (value.charAt(at2) === "@" && value.indexOf("@", at2 + 1) < 0) {
      return joinAtSpacing(value, at2);
    }
  }
  const at = value.indexOf("@");
  if (at < 0 || value.indexOf("@", at + 1) >= 0 || value.lastIndexOf('"') > at) {
    return value;
  }
  return joinAtSpacing(value, at);
}
function looseAddressStart(text2) {
  const len = text2.length;
  let pos = 0;
  while (pos < len) {
    while (pos < len && isSpaceCode(text2.charCodeAt(pos))) {
      pos++;
    }
    if (pos >= len) {
      break;
    }
    const runStart = pos;
    let runEnd = pos;
    while (runEnd < len && !isSpaceCode(text2.charCodeAt(runEnd))) {
      runEnd++;
    }
    let at = indexOfAt(text2, runStart, runEnd);
    if (at >= 0) {
      let lastBoundary = -1;
      for (let k = runEnd; k > runStart; k--) {
        if (isBoundary(text2, k)) {
          lastBoundary = k;
          break;
        }
      }
      let atomStart = runStart;
      while (lastBoundary >= 0 && at >= 0) {
        if (at > atomStart && runEnd > at + 1 && lastBoundary > at + 1) {
          for (let start = atomStart; start < at; start++) {
            if (isBoundary(text2, start)) {
              if (start > runStart) {
                return start;
              }
              let padded = runStart;
              while (padded > 0 && isSpaceCode(text2.charCodeAt(padded - 1))) {
                padded--;
              }
              return padded;
            }
          }
        }
        atomStart = at + 1;
        at = indexOfAt(text2, atomStart, runEnd);
      }
    }
    pos = runEnd;
  }
  return -1;
}
function recoverAddrSpec(address, text2) {
  address = collapseAtSpacing(address);
  if (!HAS_WHITESPACE.test(address)) {
    return { address, text: text2 };
  }
  let rest;
  const quoted = address.match(QUOTED_LOCAL_ADDR);
  if (quoted) {
    if (!quoted[2]) {
      return { address, text: text2 };
    }
    address = quoted[1];
    rest = [quoted[2]];
  } else {
    if (address.indexOf('"') >= 0) {
      return { address, text: text2 };
    }
    const parts = address.split(/\s+/);
    let addrIndex = parts.findIndex(isAddrSpec);
    if (addrIndex < 0) {
      addrIndex = parts.findIndex((part) => LOOSE_ADDR_SPEC.test(part));
    }
    if (addrIndex < 0) {
      return { address, text: text2 };
    }
    address = parts.splice(addrIndex, 1)[0];
    rest = parts;
  }
  return {
    address,
    text: [text2, ...rest].filter((part) => part).join(" ")
  };
}
function stripAddressComments(address) {
  const comments = [];
  let result = "";
  let comment = "";
  let depth = 0;
  let closer = "";
  let lastChar = "";
  let pendingSpace = false;
  let firstChar = "";
  let quoteSeen = false;
  let routeEnd = -1;
  for (let i = 0, len = address.length; i < len; i++) {
    const chr = address.charAt(i);
    if (depth) {
      if (chr === "\\" && i < len - 1) {
        comment += address.charAt(++i);
      } else if (chr === "(") {
        depth++;
        comment += chr;
      } else if (chr === ")" && !--depth) {
        comments.push(comment.trim());
        comment = "";
        pendingSpace = lastChar !== "@";
      } else {
        comment += chr;
      }
      continue;
    }
    if (pendingSpace && chr !== "(") {
      pendingSpace = false;
      if (chr !== "@" && chr !== "<" && !isSpaceCode(address.charCodeAt(i))) {
        result += " ";
        lastChar = " ";
      }
    }
    if (closer) {
      if (chr === "\\" && closer === '"' && i < len - 1) {
        result += chr + address.charAt(++i);
        lastChar = address.charAt(i);
        continue;
      }
      if (chr === closer) {
        closer = "";
      }
    } else if (chr === '"') {
      closer = '"';
      quoteSeen = true;
    } else if (chr === ":" && routeEnd < 0 && firstChar === "@" && !quoteSeen) {
      routeEnd = result.length + 1;
    } else if (chr === "[") {
      closer = "]";
    } else if (chr === "(") {
      depth = 1;
      continue;
    } else if (chr === "<") {
      result = "";
      lastChar = "";
      comments.length = 0;
      firstChar = "";
      quoteSeen = false;
      routeEnd = -1;
      continue;
    }
    result += chr;
    lastChar = chr;
    if (!firstChar && !isSpaceCode(address.charCodeAt(i))) {
      firstChar = chr;
    }
  }
  if (routeEnd >= 0 && result.indexOf("@", routeEnd) >= 0) {
    result = result.slice(routeEnd);
  }
  if (depth) {
    comments.push(comment.trim());
  }
  return { address: result.trim(), comments: comments.filter((text2) => text2) };
}
function collectAddressParts(tokens, from, to) {
  let state = "text";
  let data = {
    address: [],
    comment: [],
    text: [],
    addressControl: [],
    textControl: [],
    textWasQuoted: [],
    // Track which text tokens came from inside quotes
    // For a text run that is a quoted local part followed by the unquoted '@' and domain
    // of an addr-spec, '"user"@example.com', the length of the local part, -1 otherwise
    quotedLocalAt: []
  };
  let lastTextPureQuoted = false;
  let lastTextHasAt = false;
  let lastTextOpen = false;
  let gapFrom = 0;
  let gapsFolding = true;
  let i;
  let insideQuotes = false;
  const lastChars = { address: "", comment: "", text: "" };
  for (i = from; i < to; i++) {
    const value = tokens.value(i);
    const prevOperator = i > from ? tokens.operatorAt(i - 1) : "";
    const prevNoBreak = i > from && tokens.noBreak(i - 1);
    if (tokens.isOperator(i)) {
      switch (value) {
        case "<":
          state = "address";
          insideQuotes = false;
          lastTextOpen = false;
          break;
        case "(":
          state = "comment";
          insideQuotes = false;
          gapsFolding = gapsFolding && isFoldingGap(tokens.str, gapFrom, tokens.contentStart(i));
          break;
        case '"':
          insideQuotes = !insideQuotes;
          state = "text";
          lastTextOpen = false;
          break;
        default:
          state = "text";
          insideQuotes = false;
          if (value !== ")") {
            lastTextOpen = false;
          } else {
            gapFrom = tokens.contentEnd(i);
          }
          break;
      }
    } else {
      const opensAfterEmptyQuotedString = prevOperator === '"' && prevNoBreak && i > from + 1 && tokens.operatorAt(i - 2) === '"';
      const secondAt = lastTextHasAt && prevOperator === ")" && value.indexOf("@") >= 0;
      const joinsDomain = !secondAt && lastTextOpen && lastTextHasAt && prevOperator === ")" && (lastChars.text === "." || value.charAt(0) === ".") && gapsFolding && isFoldingGap(tokens.str, gapFrom, tokens.contentStart(i));
      const joins = joinsDomain || !secondAt && prevNoBreak && data[state].length > 0 && (prevOperator !== ")" || lastChars[state] === "@" || value.charAt(0) === "@");
      if (joins) {
        const last = data[state].length - 1;
        if (state === "text" && !insideQuotes) {
          if (lastTextPureQuoted && value.charAt(0) === "@") {
            data.quotedLocalAt[last] = data.text[last].length;
          }
          lastTextPureQuoted = false;
        }
        data[state][last] += value;
        if (state === "text" && insideQuotes) {
          data.textWasQuoted[last] = true;
        }
        if (tokens.hasControl(i) && state !== "comment") {
          data[state === "text" ? "textControl" : "addressControl"][last] = true;
        }
      } else {
        data[state].push(value);
        if (state !== "comment") {
          data[state === "text" ? "textControl" : "addressControl"].push(tokens.hasControl(i));
        }
        if (state === "text") {
          data.textWasQuoted.push(insideQuotes || opensAfterEmptyQuotedString);
          data.quotedLocalAt.push(opensAfterEmptyQuotedString && value.charAt(0) === "@" ? 0 : -1);
          lastTextPureQuoted = insideQuotes;
        }
      }
      lastChars[state] = value.charAt(value.length - 1);
      if (state === "text") {
        lastTextHasAt = joins && lastTextHasAt || !insideQuotes && value.indexOf("@") >= 0;
        lastTextOpen = true;
        gapFrom = tokens.contentEnd(i);
        gapsFolding = true;
      }
    }
  }
  let textFromComment = false;
  if (!data.text.length && data.comment.length) {
    data.text = data.comment;
    data.textControl = data.comment.map(() => false);
    data.comment = [];
    textFromComment = true;
  }
  return { data, textFromComment };
}
function groupName(tokens, from, to) {
  return decodeWords(collectAddressParts(tokens, from, to).data.text.join(" "));
}
function _handleAddress(tokens, from, to) {
  const collected = collectAddressParts(tokens, from, to);
  const data = collected.data;
  let textFromComment = collected.textFromComment;
  let i;
  const addressComments = [];
  const addressParts = [];
  let addressControlled = false;
  data.address.forEach((part, index) => {
    const stripped = stripAddressComments(part);
    for (const comment of stripped.comments) {
      addressComments.push(comment);
    }
    if (stripped.address) {
      if (!addressParts.length) {
        addressControlled = data.addressControl[index];
      }
      addressParts.push(stripped.address);
    }
  });
  data.address = addressParts;
  if (!data.address.length && data.text.length && !textFromComment) {
    const candidates = data.text.map((part) => collapseAtSpacing(part));
    for (i = 0; i < data.text.length; i++) {
      const local = data.quotedLocalAt[i];
      const quotedLocal = data.textWasQuoted[i] && local >= 0 && QUOTED_LOCAL_DOMAIN.test(data.text[i].slice(local)) ? quoteLocalPart(data.text[i]) : "";
      if (quotedLocal || !data.textWasQuoted[i] && isAddrSpec(candidates[i])) {
        data.address = [quotedLocal || candidates[i]];
        addressControlled = data.textControl[i];
        data.text.splice(i, 1);
        data.textWasQuoted.splice(i, 1);
        data.quotedLocalAt.splice(i, 1);
        data.textControl.splice(i, 1);
        break;
      }
    }
    if (!data.address.length) {
      for (i = 0; i < data.text.length; i++) {
        if (!data.textWasQuoted[i]) {
          const part = candidates[i];
          const start = looseAddressStart(part);
          if (start >= 0) {
            LOOSE_TEXT_ADDR.lastIndex = start;
            const match2 = LOOSE_TEXT_ADDR.exec(part);
            if (match2) {
              data.address = [match2[0].trim()];
              addressControlled = data.textControl[i];
              data.text[i] = (part.slice(0, start) + " " + part.slice(start + match2[0].length)).trim();
              break;
            }
          }
          data.text[i] = data.text[i].trim();
        }
      }
    }
  }
  if (!data.text.length && data.comment.length) {
    data.text = data.comment;
    data.comment = [];
  }
  if (data.address.length > 1) {
    data.text = data.text.concat(data.address.splice(1));
  }
  const addressFromQuotedText = !data.address.length && data.textWasQuoted.some((wasQuoted) => wasQuoted);
  let text2 = data.text.join(" ");
  let addressValue = data.address.join(" ");
  if (!addressValue && isEncodedWordsOnly(text2.trim())) {
    return { address: "", name: decodeWords(text2) };
  }
  if (addressFromQuotedText && text2.indexOf("@") >= 0) {
    addressValue = quoteLocalPart(joinAtSpacing(text2, domainAt(text2)));
    addressControlled = data.textControl.some(Boolean);
    text2 = "";
  }
  ({ address: addressValue, text: text2 } = recoverAddrSpec(addressValue, text2));
  if (!text2 && addressComments.length) {
    text2 = addressComments.join(" ");
    textFromComment = true;
  }
  let mailbox = addressValue || (textFromComment ? "" : text2) || "";
  let rawName = text2 || addressValue || "";
  if (mailbox && (addressControlled || !addressValue && data.textControl.some(Boolean))) {
    if (rawName === mailbox) {
      rawName = "";
    }
    mailbox = "";
  }
  const address = {
    address: mailbox,
    name: decodeWords(rawName)
  };
  if (address.address === rawName || address.address === address.name) {
    if (address.address.match(/@/)) {
      address.name = "";
    } else {
      address.address = "";
    }
  }
  return address;
}
var Tokenizer = class {
  /**
   * @param str Address field string
   */
  constructor(str) {
    this.str = (str || "").toString();
    this.operatorCurrent = "";
    this.operatorExpecting = "";
    this.node = -1;
    this.escaped = false;
    this.inDomainLiteral = false;
    this.afterAt = false;
    this.inGroup = false;
    this.innerQuoted = false;
    this.innerComment = 0;
    this.innerLiteral = false;
    this.innerEscaped = false;
    this.list = new TokenList(this.str);
    this.operators = {
      '"': '"',
      "(": ")",
      "<": ">",
      ",": "",
      // A group is read in the same pass as the rest of the list, so its ':' only marks
      // where the name ends and its members are tokenized like any other address
      ":": "",
      // Semicolons are not a legal delimiter per the RFC2822 grammar other
      // than for terminating a group, but they are also not valid for any
      // other use in this context.  Given that some mail clients have
      // historically allowed the semicolon as a delimiter equivalent to the
      // comma in their UI, it makes sense to treat them the same as a comma
      // when used outside of a group.
      ";": ""
    };
  }
  /**
   * Tokenizes the original input string
   *
   * @return An array of operator|text tokens
   */
  tokenize() {
    const str = this.str;
    const len = str.length;
    for (let i = 0; i < len; i++) {
      this.checkChar(str.charAt(i), i);
    }
    this.closeText(len);
    const list = this.list;
    const slots = list.slots;
    let kept = 0;
    for (let i = 0, count = list.length; i < count; i++) {
      const kind = slots[i * 3];
      let start = slots[i * 3 + 1];
      let end = slots[i * 3 + 2];
      if (kind & TOKEN_DIRTY) {
        const value = this.cleanValue(start, end, kind).trim();
        if (!value) {
          continue;
        }
        list.cleaned.set(kept, value);
      } else if (!(kind & TOKEN_OPERATOR)) {
        while (start < end && isSpaceCode(str.charCodeAt(start))) {
          start++;
        }
        while (end > start && isSpaceCode(str.charCodeAt(end - 1))) {
          end--;
        }
        if (start === end) {
          continue;
        }
      }
      slots[kept * 3] = kind;
      slots[kept * 3 + 1] = start;
      slots[kept * 3 + 2] = end;
      kept++;
    }
    list.length = kept;
    return list;
  }
  /**
   * Ends the text run being collected, if there is one
   *
   * @param end Offset just past its last character
   */
  closeText(end) {
    if (this.node >= 0) {
      this.list.slots[this.node * 3 + 2] = end;
      this.node = -1;
    }
  }
  /**
   * Rebuilds the value of a text run that is no plain slice of the field, applying the
   * rules checkChar collects characters by: an escaping backslash is dropped, a line break
   * reads as a space and any other control character is left out
   *
   * @param start Offset of the first character of the run
   * @param end Offset just past its last character
   * @param kind Kind and flags of the run
   * @return Value of the run
   */
  cleanValue(start, end, kind) {
    const str = this.str;
    const escapes = (kind & TOKEN_ESCAPES) !== 0;
    let escaped = (kind & TOKEN_STARTS_ESCAPED) !== 0;
    let value = "";
    for (let i = start; i < end; i++) {
      const chr = str.charAt(i);
      if (escapes && !escaped && chr === "\\") {
        escaped = true;
        continue;
      }
      escaped = false;
      if (chr === "\n") {
        value += " ";
      } else if (chr.charCodeAt(0) >= 33 || chr === " " || chr === "	") {
        value += chr;
      }
    }
    return value;
  }
  /**
   * Checks if a character is an operator or text and acts accordingly
   *
   * @param chr Character from the address field
   * @param i Offset of the character in the field
   */
  checkChar(chr, i) {
    if (!this.escaped && !this.operatorExpecting) {
      if (!this.inDomainLiteral && chr === "[" && this.afterAt) {
        this.inDomainLiteral = true;
      } else if (this.inDomainLiteral && (chr === "]" || chr === "," || chr === ";")) {
        this.inDomainLiteral = false;
      }
    }
    let nested = false;
    if (this.operatorExpecting === ">") {
      nested = this.trackInner(chr);
      if (!nested && chr === ";" && this.inGroup) {
        this.closeText(i);
        this.operatorExpecting = "";
        this.resetInner();
      }
    } else if (this.operatorExpecting === ")" && !this.escaped) {
      if (chr === "(") {
        this.innerComment++;
      } else if (chr === ")" && this.innerComment) {
        this.innerComment--;
        nested = true;
      }
    }
    if (this.escaped) {
    } else if (chr === this.operatorExpecting && !nested) {
      const nextChr = this.str.charAt(i + 1);
      this.closeText(i);
      this.list.push(nextChr && ![" ", "	", "\r", "\n", ",", ";"].includes(nextChr) ? TOKEN_OPERATOR | TOKEN_NO_BREAK : TOKEN_OPERATOR, i, i + 1);
      if (chr !== ")") {
        this.afterAt = false;
      }
      this.operatorExpecting = "";
      this.escaped = false;
      this.resetInner();
      return;
    } else if (!this.operatorExpecting && !(this.inDomainLiteral && chr === ":") && chr in this.operators) {
      this.closeText(i);
      this.list.push(TOKEN_OPERATOR, i, i + 1);
      if (chr === ":") {
        this.inGroup = true;
      } else if (chr === ";") {
        this.inGroup = false;
      }
      if (chr !== "(") {
        this.afterAt = false;
      }
      this.operatorExpecting = this.operators[chr];
      this.escaped = false;
      this.resetInner();
      return;
    } else if ((this.operatorExpecting === '"' || this.operatorExpecting === ")") && chr === "\\") {
      this.escaped = true;
      if (this.node >= 0) {
        this.list.slots[this.node * 3] |= TOKEN_DIRTY;
      }
      return;
    }
    if (this.node < 0) {
      this.node = this.list.push((this.operatorExpecting === '"' || this.operatorExpecting === ")" ? TOKEN_ESCAPES : 0) | (this.escaped ? TOKEN_STARTS_ESCAPED : 0), i, i);
    }
    if (chr === "\n") {
      chr = " ";
      this.list.slots[this.node * 3] |= TOKEN_DIRTY;
    }
    if (chr.charCodeAt(0) >= 33 || chr === " " || chr === "	") {
      if (!this.operatorExpecting && chr !== " " && chr !== "	") {
        this.afterAt = chr === "@";
      }
    } else {
      this.list.slots[this.node * 3] |= chr === "\r" ? TOKEN_DIRTY : TOKEN_DIRTY | TOKEN_CONTROL;
    }
    this.escaped = false;
  }
  /**
   * Tracks the quoted strings, comments and domain literals inside an angle-addr, which its
   * closer must not be read from. A backslash escapes the next character inside a quoted
   * string and a comment. A domain literal opens right after an "@" and ends at the "]".
   * dtext holds the list separators as well, and inside the brackets they never split the
   * list anyway.
   *
   * @param chr Character from the address field
   * @return true while the character sits inside one of them, the one that closes it included
   */
  trackInner(chr) {
    if (this.innerEscaped) {
      this.innerEscaped = false;
      return true;
    }
    if (this.innerQuoted) {
      if (chr === "\\") {
        this.innerEscaped = true;
      } else if (chr === '"') {
        this.innerQuoted = false;
      }
      return true;
    }
    if (this.innerComment) {
      if (chr === "\\") {
        this.innerEscaped = true;
      } else if (chr === "(") {
        this.innerComment++;
      } else if (chr === ")") {
        this.innerComment--;
      }
      return true;
    }
    if (this.innerLiteral) {
      if (chr === "]") {
        this.innerLiteral = false;
      }
      return true;
    }
    if (chr === '"') {
      this.innerQuoted = true;
      return true;
    }
    if (chr === "(") {
      this.innerComment = 1;
      return true;
    }
    if (chr === "[" && this.afterAt) {
      this.innerLiteral = true;
      return true;
    }
    if (!isSpaceCode(chr.charCodeAt(0))) {
      this.afterAt = chr === "@";
    }
    return false;
  }
  /**
   * Forgets the nesting collected for the operator that just opened or ended
   */
  resetInner() {
    this.innerQuoted = false;
    this.innerComment = 0;
    this.innerLiteral = false;
    this.innerEscaped = false;
  }
};
function mergeNameFragments(list) {
  const merged = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const current = list[i];
    const next = merged.length ? merged[merged.length - 1] : null;
    if (next && current.address === "" && current.name && !current.group && next.address && next.name) {
      next.name = current.name + ", " + next.name;
    } else {
      merged.push(current);
    }
  }
  return merged.reverse();
}
function parseAddressList(str) {
  const tokens = new Tokenizer(str).tokenize();
  const parsedAddresses = [];
  let group = null;
  let members = [];
  let from = 0;
  for (let i = 0, len = tokens.length; i <= len; i++) {
    const operator = i < len ? tokens.operatorAt(i) : "";
    if (i < len && operator !== "," && operator !== ";" && operator !== ":") {
      continue;
    }
    if (operator === ":") {
      if (!group) {
        group = { name: groupName(tokens, from, i), group: [] };
        members = [];
      }
      from = i + 1;
      continue;
    }
    if (i > from) {
      (group ? members : parsedAddresses).push(_handleAddress(tokens, from, i));
    }
    from = i + 1;
    if (group && (operator === ";" || i === len)) {
      group.group = mergeNameFragments(members);
      parsedAddresses.push(group);
      group = null;
    }
  }
  return mergeNameFragments(parsedAddresses);
}
function addressParser(str, options) {
  const parsedAddresses = parseAddressList(str);
  if (options && options.flatten) {
    let addresses = [];
    let walkAddressList = (list) => {
      list.forEach((address) => {
        if (address.group) {
          return walkAddressList(address.group);
        } else {
          addresses.push(address);
        }
      });
    };
    walkAddressList(parsedAddresses);
    return addresses;
  }
  return parsedAddresses;
}
var address_parser_default = addressParser;

// node_modules/postal-mime/dist/esm/base64-encoder.js
function base64ArrayBuffer(arrayBuffer) {
  let base64 = "";
  const encodings = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = new Uint8Array(arrayBuffer);
  const byteLength = bytes.byteLength;
  const byteRemainder = byteLength % 3;
  const mainLength = byteLength - byteRemainder;
  let a, b, c, d;
  let chunk;
  for (let i = 0; i < mainLength; i = i + 3) {
    chunk = bytes[i] << 16 | bytes[i + 1] << 8 | bytes[i + 2];
    a = (chunk & 16515072) >> 18;
    b = (chunk & 258048) >> 12;
    c = (chunk & 4032) >> 6;
    d = chunk & 63;
    base64 += encodings[a] + encodings[b] + encodings[c] + encodings[d];
  }
  if (byteRemainder === 1) {
    chunk = bytes[mainLength];
    a = (chunk & 252) >> 2;
    b = (chunk & 3) << 4;
    base64 += encodings[a] + encodings[b] + "==";
  } else if (byteRemainder === 2) {
    chunk = bytes[mainLength] << 8 | bytes[mainLength + 1];
    a = (chunk & 64512) >> 10;
    b = (chunk & 1008) >> 4;
    c = (chunk & 15) << 2;
    base64 += encodings[a] + encodings[b] + encodings[c] + "=";
  }
  return base64;
}

// node_modules/postal-mime/dist/esm/otp-token.js
var MAX_FIELD_LENGTH = 8192;
var NUMBER = /-?(?:\d{1,12}\.\d{1,3}|\d{1,15})/y;
var STRING = /"((?:[\x20\x21\x23-\x5b\x5d-\x7e]|\\["\\])*)"/y;
var TOKEN = /[A-Za-z*][!#$%&'*+\-.^_`|~0-9A-Za-z:/]*/y;
var BYTE_SEQUENCE = /:[A-Za-z0-9+/=]*:/y;
var BOOLEAN = /\?[01]/y;
var DATE = /@-?\d{1,15}/y;
var DISPLAY_STRING = /%"((?:[\x20\x21\x23\x24\x26-\x7e]|%[0-9a-f]{2})*)"/y;
var KEY = /[a-z*][a-z0-9_\-.*]*/y;
var SPACES = / */y;
function match(cursor, re) {
  re.lastIndex = cursor.pos;
  const result = re.exec(cursor.input);
  if (result) {
    cursor.pos = re.lastIndex;
  }
  return result;
}
function parseString(cursor) {
  const result = match(cursor, STRING);
  return result && result[1].replace(/\\(["\\])/g, "$1");
}
function isDisplayString(cursor) {
  const result = match(cursor, DISPLAY_STRING);
  if (!result) {
    return false;
  }
  try {
    decodeURIComponent(result[1]);
    return true;
  } catch {
    return false;
  }
}
function parseBareItem(cursor) {
  const c = cursor.input.charAt(cursor.pos);
  switch (c) {
    case '"':
      return parseString(cursor) ?? false;
    case ":":
      return !!match(cursor, BYTE_SEQUENCE);
    case "?":
      return !!match(cursor, BOOLEAN);
    case "@":
      return !!match(cursor, DATE);
    case "%":
      return isDisplayString(cursor);
  }
  return !!match(cursor, c === "-" || c >= "0" && c <= "9" ? NUMBER : TOKEN);
}
function parseStringItem(value) {
  const cursor = { input: value, pos: 0 };
  match(cursor, SPACES);
  const item = parseString(cursor);
  if (item === null) {
    return null;
  }
  const params = /* @__PURE__ */ new Map();
  while (cursor.input[cursor.pos] === ";") {
    cursor.pos++;
    match(cursor, SPACES);
    const key = match(cursor, KEY);
    if (!key) {
      return null;
    }
    let paramValue = true;
    if (cursor.input[cursor.pos] === "=") {
      cursor.pos++;
      paramValue = parseBareItem(cursor);
      if (paramValue === false) {
        return null;
      }
    }
    params.set(key[0], paramValue);
  }
  match(cursor, SPACES);
  return cursor.pos === cursor.input.length ? { value: item, params } : null;
}
function isOtpOrigin(origin) {
  let url;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.origin !== origin || !/^([a-z0-9_-]+\.)*[a-z0-9_-]+$|^\[[0-9a-f:.]+\]$/.test(url.hostname)) {
    return false;
  }
  const isLoopback = /^(localhost|.+\.localhost|127(\.\d+){3}|\[::1\])$/.test(url.hostname);
  return url.protocol === "https:" || url.protocol === "http:" && isLoopback;
}
function getOtp(headers) {
  let otpHeader;
  for (const header of headers) {
    if (header.key === "otp-token") {
      if (otpHeader) {
        return void 0;
      }
      otpHeader = header;
    }
  }
  if (!otpHeader || otpHeader.value.length > MAX_FIELD_LENGTH) {
    return void 0;
  }
  const parsed = parseStringItem(otpHeader.value);
  const origin = parsed?.params.get("origin");
  if (!parsed?.value || typeof origin !== "string" || !isOtpOrigin(origin)) {
    return void 0;
  }
  return { code: parsed.value, origin };
}

// node_modules/postal-mime/dist/esm/postal-mime.js
function isReadableStream(value) {
  return !!value && typeof value.getReader === "function";
}
function isBlob(value) {
  return value instanceof Blob || Object.prototype.toString.call(value) === "[object Blob]";
}
function isArrayBuffer(value) {
  const tag = Object.prototype.toString.call(value);
  return tag === "[object ArrayBuffer]" || tag === "[object SharedArrayBuffer]";
}
var ATTACHMENT_ENCODINGS = /* @__PURE__ */ new Set(["arraybuffer", "base64", "utf8"]);
function parseAttachmentEncoding(value) {
  const encoding = String(value || "").replace(/[-_\s]/g, "").toLowerCase() || "arraybuffer";
  if (!ATTACHMENT_ENCODINGS.has(encoding)) {
    throw createError("EINVALIDOPTION", `Unknown attachment encoding ${encoding}`);
  }
  return encoding;
}
function renderEntry(textEntry, textType, convert) {
  if (textEntry.type === "subMessage") {
    return textType === "html" ? formatHtmlHeader(textEntry.value) : formatTextHeader(textEntry.value);
  }
  if (!convert) {
    return textEntry.value;
  }
  return textType === "html" ? textToHtml(textEntry.value) : htmlToText(textEntry.value);
}
var LINE_FEED = new Uint8Array([10]);
var MAX_NESTING_DEPTH = 256;
var MAX_HEADERS_SIZE = 2 * 1024 * 1024;
var MAX_PART_COUNT = 1e4;
var MAX_RFC822_NESTING_DEPTH = 10;
var MAX_FORWARDED_ADDRESSES = 1e4;
function countAddresses(addresses) {
  if (!addresses) {
    return 0;
  }
  let count = 0;
  for (const address of Array.isArray(addresses) ? addresses : [addresses]) {
    count += 1 + (address.group ? address.group.length : 0);
  }
  return count;
}
function parseLimitOption(value, defaultValue, name, min = 0) {
  if (value === void 0 || value === null) {
    return defaultValue;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < min) {
    throw createError("EINVALIDOPTION", `${name} must be a ${min ? "positive" : "non-negative"} integer`);
  }
  return value;
}
function parseLimits(options) {
  return {
    maxNestingDepth: parseLimitOption(options.maxNestingDepth, MAX_NESTING_DEPTH, "maxNestingDepth"),
    maxHeadersSize: parseLimitOption(options.maxHeadersSize, MAX_HEADERS_SIZE, "maxHeadersSize"),
    // The root part is always counted, so a limit of zero can parse nothing, not even
    // an empty message, and it threw EMAXPARTCOUNT from the constructor, where only
    // EINVALIDOPTION is thrown
    maxPartCount: parseLimitOption(options.maxPartCount, MAX_PART_COUNT, "maxPartCount", 1),
    // A limit of 0 disables inline parsing entirely, so every message/rfc822 part
    // becomes an attachment.
    maxRfc822NestingDepth: parseLimitOption(options.maxRfc822NestingDepth, MAX_RFC822_NESTING_DEPTH, "maxRfc822NestingDepth"),
    maxForwardedAddresses: parseLimitOption(options.maxForwardedAddresses, MAX_FORWARDED_ADDRESSES, "maxForwardedAddresses")
  };
}
var PostalMime = class _PostalMime {
  /**
   * Parses a raw email message
   *
   * @param buf Raw email message
   * @param options Parser options
   * @returns The parsed email
   */
  // async so that an invalid option rejects the returned promise instead of throwing
  // synchronously, which would escape a `.catch()` chain
  static async parse(buf, options) {
    const parser = new _PostalMime(options);
    return parser.parse(buf);
  }
  constructor(options, parent) {
    this.options = options || {};
    this.rfc822NestingDepth = parent ? parent.rfc822NestingDepth + 1 : 0;
    this.limits = parent ? parent.limits : parseLimits(this.options);
    this.counters = parent ? parent.counters : { headerSize: 0, partCount: 0, forwardedAddresses: 0 };
    this.root = this.currentNode = new MimeNode({ postalMime: this });
    this.boundaries = new BoundaryStack();
    this.textContent = {};
    this.textMap = /* @__PURE__ */ new Map();
    this.textTypes = /* @__PURE__ */ new Set();
    this.attachments = [];
    this.forceRfc822Attachments = false;
    this.attachmentEncoding = parseAttachmentEncoding(this.options.attachmentEncoding);
    this.started = false;
  }
  /** @internal */
  async finalize() {
    await this.root.finalize();
  }
  /** @internal */
  async processLine(line, lineBreak, isFinal) {
    const match2 = this.boundaries.match(line);
    if (match2) {
      if (match2.isTerminator) {
        await match2.node.finalize(true);
        this.currentNode = match2.node.parentNode || this.root;
      } else {
        await match2.node.finalizeChildNodes(true);
        this.currentNode = new MimeNode({
          postalMime: this,
          parentNode: match2.node,
          parentMultipartType: match2.node.contentType.multipart
        });
      }
      if (isFinal) {
        return this.finalize();
      }
      return;
    }
    if (this.currentNode.feed(line, lineBreak)) {
      return this.processLine(line, lineBreak, isFinal);
    }
    if (isFinal) {
      return this.finalize();
    }
  }
  // Reads the next line without its line break. The break itself, the exact bytes between
  // the line and the next one, is returned alongside, because the body decoders write it
  // back out: a part has to keep the line endings it was sent with, see PassThroughDecoder.
  /** @internal */
  readLine() {
    let startPos = this.readPos;
    let endPos = this.readPos;
    while (this.readPos < this.av.length) {
      const c = this.av[this.readPos++];
      if (c !== 13 && c !== 10) {
        endPos = this.readPos;
      }
      if (c === 10) {
        return {
          bytes: new Uint8Array(this.buf, startPos, endPos - startPos),
          lineBreak: this.av.subarray(endPos, this.readPos),
          done: this.readPos >= this.av.length
        };
      }
    }
    return {
      bytes: new Uint8Array(this.buf, startPos, endPos - startPos),
      lineBreak: LINE_FEED,
      done: this.readPos >= this.av.length
    };
  }
  // Records a text part or a nested message under the node that selects it
  /** @internal */
  addTextEntry(selector, textType, item) {
    let textEntry = this.textMap.get(selector);
    if (!textEntry) {
      textEntry = {};
      this.textMap.set(selector, textEntry);
    }
    const entries2 = textEntry[textType] || [];
    textEntry[textType] = entries2;
    entries2.push(item);
    this.textTypes.add(textType);
  }
  // Sorts every leaf of the tree into text content, nested messages and attachments.
  // `alternative` is the closest enclosing multipart/alternative, if any: its text parts
  // are collected under the alternative itself, so that the body is assembled from one
  // representation of it rather than from every one. `related` tells whether the part
  // sits inside a multipart/related, where a Content-ID makes it an inline resource
  /** @internal */
  async collectNode(node, alternative, related) {
    if (!node.contentType.multipart) {
      const inlineRfc822 = this.isInlineMessageRfc822(node);
      const rfc822DepthExceeded = inlineRfc822 && this.rfc822NestingDepth >= this.limits.maxRfc822NestingDepth;
      if (inlineRfc822 && !rfc822DepthExceeded) {
        await this.collectSubMessage(node);
      } else if (this.isInlineTextNode(node)) {
        const textType = node.contentType.parsed.value === "text/html" ? "html" : "plain";
        this.addTextEntry(alternative || node, textType, { type: "text", value: node.getTextContent() });
      } else if (node.content) {
        this.collectAttachment(node, node.content, related, rfc822DepthExceeded);
      }
    } else if (node.contentType.multipart === "alternative") {
      alternative = node;
    } else if (node.contentType.multipart === "related") {
      related = true;
    }
    for (let childNode of node.childNodes) {
      await this.collectNode(childNode, alternative, related);
    }
  }
  // Parses an inline message/rfc822 part with a nested parser and takes over its text
  // parts and attachments
  /** @internal */
  async collectSubMessage(node) {
    const subParser = new _PostalMime({
      // Options that decide how a part is classified stay with the parser that
      // was configured, the limits and their counters come from this parser.
      // Attachments are encoded by the parent parser, so raw buffers are kept here.
      attachmentEncoding: "arraybuffer"
    }, this);
    const subMessage = await subParser.parse(node.content || new ArrayBuffer(0));
    this.counters.forwardedAddresses += countAddresses(subMessage.from) + countAddresses(subMessage.to) + countAddresses(subMessage.cc) + countAddresses(subMessage.bcc);
    if (this.counters.forwardedAddresses > this.limits.maxForwardedAddresses) {
      throw createError("EMAXFORWARDEDADDRESSES", `Maximum forwarded address count of ${this.limits.maxForwardedAddresses} addresses exceeded`);
    }
    const hasPlain = subParser.textTypes.has("plain");
    const hasHtml = subParser.textTypes.has("html");
    if (hasPlain || !hasHtml) {
      this.addTextEntry(node, "plain", { type: "subMessage", value: subMessage });
    }
    if (hasHtml) {
      this.addTextEntry(node, "html", { type: "subMessage", value: subMessage });
    }
    subParser.textMap.forEach((subTextEntry, subTextNode) => {
      this.textMap.set(subTextNode, subTextEntry);
    });
    for (let attachment of subMessage.attachments) {
      this.attachments.push(attachment);
    }
  }
  /** @internal */
  collectAttachment(node, content, related, rfc822DepthExceeded) {
    const filename = node.contentDisposition.parsed.params.filename || node.contentType.parsed.params.name || null;
    const attachment = {
      // An RFC 2231 filename is percent decoded without folding, since the same decoder
      // produces the boundary, so the fold happens here, see foldLineBreaks
      filename: filename ? decodeWords(foldLineBreaks(filename)) : null,
      mimeType: node.contentType.parsed.value,
      disposition: node.contentDisposition.parsed.value || null
    };
    if (related && node.contentId && !rfc822DepthExceeded) {
      attachment.related = true;
    }
    if (rfc822DepthExceeded) {
      attachment.rfc822DepthExceeded = true;
    }
    if (node.contentDescription) {
      attachment.description = decodeWords(node.contentDescription);
    }
    if (node.contentId) {
      attachment.contentId = node.contentId;
    }
    switch (node.contentType.parsed.value) {
      // Special handling for calendar events
      case "text/calendar":
      case "application/ics": {
        if (node.contentType.parsed.params.method) {
          attachment.method = node.contentType.parsed.params.method.toString().toUpperCase().trim();
        }
        const decodedText = node.getTextContent();
        let end = decodedText.length;
        while (end > 0 && decodedText.charCodeAt(end - 1) === 10) {
          end--;
        }
        attachment.content = textEncoder.encode(decodedText.slice(0, end) + "\n");
        break;
      }
      // Regular attachments
      default:
        attachment.content = content;
    }
    this.attachments.push(attachment);
  }
  // Joins the collected text parts into the plain and html bodies
  /** @internal */
  renderTextContent() {
    const textContent = {};
    this.textMap.forEach((mapEntry) => {
      this.textTypes.forEach((textType) => {
        const output = textContent[textType] || [];
        textContent[textType] = output;
        const ownEntries = mapEntry[textType];
        const entries2 = ownEntries || mapEntry[textType === "html" ? "plain" : "html"] || [];
        for (const textEntry of entries2) {
          output.push(renderEntry(textEntry, textType, !ownEntries));
        }
      });
    });
    Object.keys(textContent).forEach((textType) => {
      this.textContent[textType] = textContent[textType].join("\n");
    });
  }
  /** @internal */
  isInlineTextNode(node) {
    if (node.contentDisposition.parsed.value === "attachment") {
      return false;
    }
    switch (node.contentType.parsed.value) {
      case "text/html":
      case "text/plain":
        return true;
      case "text/calendar":
      case "text/csv":
      default:
        return false;
    }
  }
  /** @internal */
  isInlineMessageRfc822(node) {
    if (this.forceRfc822Attachments || node.contentType.parsed.value !== "message/rfc822") {
      return false;
    }
    const encoding = node.contentTransferEncoding.encoding;
    if (encoding === "base64" || encoding === "quoted-printable") {
      return false;
    }
    let disposition = node.contentDisposition.parsed.value || (this.options.rfc822Attachments ? "attachment" : "inline");
    return disposition === "inline";
  }
  // A delivery status or feedback report carries the offending message as a part. It is
  // evidence rather than content, so it is not inlined into the body of the report
  /** @internal */
  hasReportParts() {
    let found = false;
    let walk = (node) => {
      if (!node.contentType.multipart) {
        if (["message/delivery-status", "message/feedback-report"].includes(node.contentType.parsed.value)) {
          found = true;
        }
      }
      for (let childNode of node.childNodes) {
        walk(childNode);
      }
    };
    walk(this.root);
    return found;
  }
  /** @internal */
  async resolveStream(stream) {
    let chunkLen = 0;
    let chunks = [];
    const reader = stream.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (!ArrayBuffer.isView(value)) {
        const error = createError("EINVALIDINPUT", "Stream chunks must be Uint8Array values");
        reader.cancel(error).catch(() => {
        });
        throw error;
      }
      chunks.push(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      chunkLen += value.byteLength;
    }
    const result = new Uint8Array(chunkLen);
    let chunkPointer = 0;
    for (let chunk of chunks) {
      result.set(chunk, chunkPointer);
      chunkPointer += chunk.length;
    }
    return result;
  }
  /** @internal */
  async resolveInput(buf) {
    let input = buf;
    if (isReadableStream(input)) {
      input = await this.resolveStream(input);
    }
    input = input || new ArrayBuffer(0);
    if (typeof input === "string") {
      input = textEncoder.encode(input);
    }
    if (isBlob(input)) {
      input = await blobToArrayBuffer(input);
    }
    if (ArrayBuffer.isView(input)) {
      return input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
    }
    if (!isArrayBuffer(input)) {
      throw createError("EINVALIDINPUT", "Unsupported email input type");
    }
    return input;
  }
  // Properties are added in the order the output has always had them, so the required
  // ones are filled in below rather than in the literal
  /** @internal */
  buildMessage() {
    const headers = this.root.headers;
    const message = {
      headers: headers.map((entry) => ({
        key: entry.key,
        originalKey: entry.originalKey,
        value: entry.value
      }))
    };
    for (const key of ["from", "sender"]) {
      const addressHeader = headers.find((line) => line.key === key);
      if (addressHeader && addressHeader.value) {
        const addresses = address_parser_default(addressHeader.value);
        if (addresses && addresses.length) {
          message[key] = addresses[0];
        }
      }
    }
    for (const [key, camelKey] of [
      ["delivered-to", "deliveredTo"],
      ["return-path", "returnPath"]
    ]) {
      const addressHeader = headers.find((line) => line.key === key);
      if (addressHeader && addressHeader.value) {
        const addresses = address_parser_default(addressHeader.value);
        if (addresses && addresses.length && addresses[0].address) {
          message[camelKey] = addresses[0].address;
        }
      }
    }
    for (const [key, camelKey] of [
      ["to", "to"],
      ["cc", "cc"],
      ["bcc", "bcc"],
      ["reply-to", "replyTo"]
    ]) {
      const addresses = [];
      for (const entry of headers) {
        if (entry.key === key && entry.value) {
          for (const address of address_parser_default(entry.value)) {
            addresses.push(address);
          }
        }
      }
      if (addresses.length) {
        message[camelKey] = addresses;
      }
    }
    for (const [key, camelKey] of [
      ["subject", "subject"],
      ["message-id", "messageId"],
      ["in-reply-to", "inReplyTo"],
      ["references", "references"]
    ]) {
      const header = headers.find((line) => line.key === key);
      if (header && header.value) {
        message[camelKey] = decodeWords(header.value);
      }
    }
    let dateHeader = headers.find((line) => line.key === "date");
    if (dateHeader) {
      let date = new Date(dateHeader.value);
      message.date = date.toString() === "Invalid Date" ? dateHeader.value : date.toISOString();
    }
    const otp = getOtp(headers);
    if (otp) {
      message.otp = otp;
    }
    if (this.textContent.html) {
      message.html = this.textContent.html;
    }
    if (this.textContent.plain) {
      message.text = this.textContent.plain;
    }
    message.attachments = this.attachments;
    message.headerLines = this.root.rawHeaderLines.slice();
    return message;
  }
  // Every attachment holds binary content at this point, since nested parsers are
  // created with the arraybuffer encoding. The string check narrows the public content
  // type rather than handling a reachable case
  /** @internal */
  encodeAttachments() {
    switch (this.attachmentEncoding) {
      case "arraybuffer":
        break;
      case "base64":
        for (let attachment of this.attachments) {
          if (attachment.content && typeof attachment.content !== "string") {
            attachment.content = base64ArrayBuffer(attachment.content);
            attachment.encoding = "base64";
          }
        }
        break;
      case "utf8": {
        let attachmentDecoder = new TextDecoder("utf8");
        for (let attachment of this.attachments) {
          if (attachment.content && typeof attachment.content !== "string") {
            attachment.content = attachmentDecoder.decode(attachment.content);
            attachment.encoding = "utf8";
          }
        }
        break;
      }
    }
  }
  /**
   * Parses a raw email message. A parser instance can be used once
   *
   * @param buf Raw email message
   * @returns The parsed email
   */
  async parse(buf) {
    if (this.started) {
      throw createError("EPARSERREUSED", "Can not reuse parser, create a new PostalMime object");
    }
    this.started = true;
    this.buf = await this.resolveInput(buf);
    this.av = new Uint8Array(this.buf);
    this.readPos = 0;
    while (this.readPos < this.av.length) {
      const line = this.readLine();
      await this.processLine(line.bytes, line.lineBreak, line.done);
    }
    this.forceRfc822Attachments = Boolean(this.options.forceRfc822Attachments) || this.hasReportParts();
    await this.collectNode(this.root, false, false);
    if (this.rfc822NestingDepth === 0) {
      this.renderTextContent();
    }
    const message = this.buildMessage();
    this.encodeAttachments();
    return message;
  }
};

// src/mime.js
var normalizeContentId = (value) => String(value || "").trim().replace(/^<+/, "").replace(/>+$/, "").trim();
var toBytes = (content) => {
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
var formatAddress = (address) => {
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
var formatAddressList = (list) => (Array.isArray(list) ? list : []).map((item) => formatAddress(item)).filter(Boolean).join(", ");
var summarizeAuth = (headers) => {
  const list = Array.isArray(headers) ? headers : [];
  const results = list.filter((header) => header && header.key === "authentication-results").map((header) => String(header.value || "")).join(" ");
  const receivedSpf = list.find((header) => header && header.key === "received-spf");
  const pickResult = (name, source) => {
    if (!source) {
      return "";
    }
    const match2 = source.match(new RegExp(`(?:^|[;\\s])${name}=([a-z]+)`, "i"));
    return match2 ? match2[1].toLowerCase() : "";
  };
  let spf = pickResult("spf", results);
  if (!spf && receivedSpf) {
    const match2 = String(receivedSpf.value || "").match(/^\s*(pass|fail|softfail|neutral|none|temperror|permerror)\b/i);
    spf = match2 ? match2[1].toLowerCase() : "";
  }
  return {
    spf,
    dkim: pickResult("dkim", results),
    dmarc: pickResult("dmarc", results)
  };
};
var parseMessage = async (raw) => {
  const email = await PostalMime.parse(raw);
  const attachments = (email.attachments || []).map((item, index) => ({
    index,
    filename: String(item.filename || "").trim(),
    mimeType: String(item.mimeType || "application/octet-stream").toLowerCase(),
    disposition: String(item.disposition || ""),
    related: Boolean(item.related),
    contentId: normalizeContentId(item.contentId),
    content: toBytes(item.content)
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
    auth: summarizeAuth(email.headers)
  };
};
var stripDangerousHtml = (html2) => {
  let result = String(html2 || "");
  result = result.replace(/<script\b[\s\S]*?<\/script>/gi, "");
  result = result.replace(/<style\b[\s\S]*?<\/style>/gi, "");
  result = result.replace(/<(iframe|object|embed|form|base)\b[\s\S]*?<\/\1>/gi, "");
  result = result.replace(/<(iframe|object|embed|form|base)\b[^>]*\/?>/gi, "");
  result = result.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  result = result.replace(/href\s*=\s*("|')\s*(javascript|vbscript|data):[^"']*\1/gi, 'href="#"');
  result = result.replace(/src\s*=\s*("|')\s*(javascript|vbscript):[^"']*\1/gi, 'src=""');
  return result;
};
var blockRemoteImages = (html2) => String(html2 || "").replace(/<img\b[^>]*>/gi, (tag) => {
  if (!/\bsrc\s*=\s*("|')\s*https?:/i.test(tag)) {
    return tag;
  }
  return "";
});
var rewriteCidImages = (html2, cidMap) => String(html2 || "").replace(
  /\bsrc\s*=\s*("|')\s*cid:([^"']+)\1/gi,
  (match2, quote, cid) => {
    let decoded = cid;
    try {
      decoded = decodeURIComponent(cid);
    } catch (error) {
      decoded = cid;
    }
    const key = normalizeContentId(decoded);
    const asset = cidMap.get(key) || cidMap.get(key.toLowerCase());
    return asset ? `src="${asset}"` : match2;
  }
);
var htmlToText2 = (html2) => String(html2 || "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/\n{3,}/g, "\n\n").trim();
var TABLE_BLOCK_RE = /<table\b([^>]*)>((?:(?!<table\b)[\s\S])*?)<\/table>/gi;
var stripTableMarkup = (inner) => inner.replace(/<\/t[dh]>/gi, " ").replace(/<\/tr>/gi, "<br>").replace(/<\/?(?:tbody|thead|tfoot|colgroup|col)\b[^>]*>/gi, "").replace(/<\/?t[dh]\b[^>]*>/gi, "").replace(/<\/?tr\b[^>]*>/gi, "").replace(/(?:<br\s*\/?>\s*){3,}/gi, "<br><br>");
var flattenLayoutTables = (html2) => {
  let output = String(html2 || "");
  for (let round = 0; round < 8; round += 1) {
    let changed = false;
    output = output.replace(TABLE_BLOCK_RE, (match2, attrs, inner) => {
      const presentation = /role\s*=\s*["']?presentation/i.test(attrs);
      const hasHeader = /<th\b/i.test(inner);
      const rows = (inner.match(/<tr\b/gi) || []).length;
      const cells = (inner.match(/<t[dh]\b/gi) || []).length;
      if (presentation || !hasHeader || rows <= 1 || cells <= 1) {
        changed = true;
        return stripTableMarkup(inner);
      }
      return match2;
    });
    if (!changed) {
      break;
    }
  }
  return output;
};
var htmlToMarkdown = (html2) => {
  const source = String(html2 || "");
  if (!source.trim()) {
    return "";
  }
  try {
    const lute = globalThis.Lute && typeof globalThis.Lute.New === "function" ? globalThis.Lute.New() : null;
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
  }
  return htmlToText2(source);
};
var buildMarkdown = (email, options = {}) => {
  const cidMap = options.cidMap || /* @__PURE__ */ new Map();
  const maxChars = 6 * 1024 * 1024;
  let html2 = stripDangerousHtml(email.html);
  let truncated = false;
  if (html2.length > maxChars) {
    html2 = html2.slice(0, maxChars);
    truncated = true;
  }
  html2 = flattenLayoutTables(html2);
  if (!options.loadRemoteImages) {
    html2 = blockRemoteImages(html2);
  }
  html2 = rewriteCidImages(html2, cidMap);
  let markdown = html2 ? htmlToMarkdown(html2) : "";
  if (!markdown.trim() && email.text) {
    markdown = email.text.slice(0, maxChars).trim();
  }
  if (!markdown.trim()) {
    markdown = "\uFF08\u90AE\u4EF6\u6B63\u6587\u4E3A\u7A7A\uFF09";
  }
  if (truncated) {
    markdown += "\n\n> \u90AE\u4EF6\u6B63\u6587\u8FC7\u5927\uFF0C\u5DF2\u622A\u65AD\u663E\u793A\u3002";
  }
  return markdown.replace(/\n{4,}/g, "\n\n\n").trim();
};
var stripKramdownIal = (kramdown) => String(kramdown || "").replace(/\{: [^}]*\}/g, "").replace(/^\s*\{:[^}]*\}\s*$/gm, "").replace(/\n{4,}/g, "\n\n\n").trim();

// src/mailer.js
var CRLF2 = "\r\n";
var encoder = new TextEncoder();
var headerSafe = (value) => String(value || "").replace(/[\r\n]+/g, " ").trim();
var bytesOf = (value) => {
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
var base64Lines = (bytes, width = 76) => {
  const encoded = Buffer.from(bytesOf(bytes)).toString("base64");
  const lines = [];
  for (let index = 0; index < encoded.length; index += width) {
    lines.push(encoded.slice(index, index + width));
  }
  return lines.length ? lines : [""];
};
var encodeHeaderWord = (value) => {
  const text2 = String(value || "");
  if (!text2) {
    return "";
  }
  if (/^[\x20-\x7e]*$/.test(text2)) {
    return text2;
  }
  const chunks = [];
  let chunk = "";
  for (const char of Array.from(text2)) {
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
  return chunks.map((item) => `=?UTF-8?B?${Buffer.from(item, "utf8").toString("base64")}?=`).join(" ");
};
var isValidEmail = (value) => {
  const text2 = String(value || "").trim();
  if (!text2 || /[\r\n<>(),;:"]/.test(text2)) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text2);
};
var normalizeRecipients = (value) => {
  const list = Array.isArray(value) ? value : String(value || "").split(/[,;]/);
  const seen = /* @__PURE__ */ new Set();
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
var sanitizeMessageId = (value) => {
  const text2 = String(value || "").replace(/[\r\n<>]/g, "").trim();
  return text2 ? `<${text2}>` : "";
};
var encodeFilename = (name) => encodeURIComponent(String(name || "attachment").replace(/[\r\n"]/g, "_")).replace(/'/g, "%27");
var buildMessage = (draft) => {
  const from = String(draft.from || "").trim();
  const to = normalizeRecipients(draft.to);
  const cc = normalizeRecipients(draft.cc);
  const subject = headerSafe(draft.subject || "(\u65E0\u4E3B\u9898)");
  const text2 = String(draft.text || "").replace(/\r?\n/g, CRLF2);
  const attachments = Array.isArray(draft.attachments) ? draft.attachments : [];
  const domain = (from.split("@")[1] || "localhost").trim() || "localhost";
  const messageId = String(draft.messageId || "").startsWith("<") ? sanitizeMessageId(draft.messageId) : `<${globalThis.crypto.randomUUID()}@${domain}>`;
  const headers = [
    `From: <${from}>`,
    `To: ${to.map((item) => `<${item}>`).join(", ")}`,
    cc.length ? `Cc: ${cc.map((item) => `<${item}>`).join(", ")}` : "",
    `Subject: ${encodeHeaderWord(subject)}`,
    `Date: ${(/* @__PURE__ */ new Date()).toUTCString()}`,
    `Message-ID: ${messageId}`,
    draft.inReplyTo ? `In-Reply-To: ${sanitizeMessageId(draft.inReplyTo)}` : "",
    draft.references ? `References: ${sanitizeMessageId(draft.references)}` : "",
    "MIME-Version: 1.0"
  ].filter(Boolean);
  if (!attachments.length) {
    headers.push("Content-Type: text/plain; charset=UTF-8");
    headers.push("Content-Transfer-Encoding: base64");
    return {
      messageId,
      message: headers.join(CRLF2) + CRLF2 + CRLF2 + base64Lines(Buffer.from(text2, "utf8")).join(CRLF2)
    };
  }
  const boundary = `----siyuan-mail-${globalThis.crypto.randomUUID()}`;
  headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
  const parts = [
    `--${boundary}${CRLF2}Content-Type: text/plain; charset=UTF-8${CRLF2}Content-Transfer-Encoding: base64${CRLF2}${CRLF2}${base64Lines(Buffer.from(text2, "utf8")).join(CRLF2)}`
  ];
  for (const attachment of attachments) {
    const name = encodeFilename(attachment.name || "attachment");
    const type = headerSafe(attachment.type || "application/octet-stream").replace(/[^\w./+-]/g, "") || "application/octet-stream";
    parts.push(
      `--${boundary}${CRLF2}Content-Type: ${type}; name*=UTF-8''${name}${CRLF2}Content-Transfer-Encoding: base64${CRLF2}Content-Disposition: attachment; filename*=UTF-8''${name}${CRLF2}${CRLF2}` + base64Lines(attachment.bytes).join(CRLF2)
    );
  }
  parts.push(`--${boundary}--`);
  return {
    messageId,
    message: headers.join(CRLF2) + CRLF2 + CRLF2 + parts.join(CRLF2)
  };
};

// src/smtp.js
var import_net = __toESM(require("net"), 1);
var import_tls2 = __toESM(require("tls"), 1);
var CRLF3 = "\r\n";
var SmtpError = class extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "SmtpError";
    this.code = options.code || "SMTP_ERROR";
    this.status = options.status || 0;
  }
};
var SmtpConnection = class {
  constructor(options) {
    this.host = options.host || "smtp.qq.com";
    this.port = Number(options.port) || 465;
    this.secure = options.secure !== false && this.port === 465;
    this.user = options.user || "";
    this.pass = options.pass || "";
    this.timeout = Number(options.timeout) || 3e4;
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
    socket.on("timeout", () => this.fail(new SmtpError("SMTP \u8FDE\u63A5\u8D85\u65F6", { code: "TIMEOUT" })));
    socket.on("error", (error) => this.fail(new SmtpError(`SMTP \u8FDE\u63A5\u9519\u8BEF\uFF1A${error.message}`, { code: "NETWORK" })));
    socket.on("close", () => {
      if (!this.closed) {
        this.fail(new SmtpError("SMTP \u8FDE\u63A5\u5DF2\u5173\u95ED", { code: "CLOSED" }));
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
      return Promise.reject(new SmtpError("SMTP \u8FDE\u63A5\u4E0D\u53EF\u7528", { code: "CLOSED" }));
    }
    return new Promise((resolve, reject) => {
      this.waiter = { resolve, reject };
    });
  }
  parseResponse() {
    const lines = this.buffer.split(CRLF3);
    const endIndex = lines.findIndex((line) => /^\d{3} /.test(line));
    if (endIndex < 0) {
      return null;
    }
    const responseLines = lines.slice(0, endIndex + 1);
    this.buffer = lines.slice(endIndex + 1).join(CRLF3);
    return {
      code: Number(responseLines[endIndex].slice(0, 3)),
      lines: responseLines,
      text: responseLines.join(" | ")
    };
  }
  async readResponse() {
    for (; ; ) {
      const response = this.parseResponse();
      if (response) {
        return response;
      }
      await this.waitForData();
    }
  }
  write(text2) {
    if (!this.socket || this.closed) {
      throw new SmtpError("SMTP \u8FDE\u63A5\u4E0D\u53EF\u7528", { code: "CLOSED" });
    }
    if (/[\r\n]/.test(text2)) {
      throw new SmtpError("SMTP \u547D\u4EE4\u5305\u542B\u975E\u6CD5\u6362\u884C", { code: "INVALID" });
    }
    this.socket.write(text2 + CRLF3, "utf8");
  }
  async command(text2, expected) {
    this.write(text2);
    const response = await this.readResponse();
    if (!expected.includes(response.code)) {
      const authFailed = response.code === 535 || response.code === 534;
      throw new SmtpError(
        authFailed ? "SMTP \u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5 QQ \u90AE\u7BB1\u6388\u6743\u7801" : `SMTP \u547D\u4EE4\u5931\u8D25\uFF1A${response.text}`,
        { code: authFailed ? "AUTH" : "REFUSED", status: response.code }
      );
    }
    return response;
  }
  async openSecure() {
    await new Promise((resolve, reject) => {
      const socket = import_tls2.default.connect({
        host: this.host,
        port: this.port,
        servername: this.host,
        rejectUnauthorized: true,
        minVersion: "TLSv1.2"
      });
      this.attach(socket);
      socket.once("secureConnect", resolve);
      socket.once("error", (error) => reject(new SmtpError(`SMTP TLS \u8FDE\u63A5\u5931\u8D25\uFF1A${error.message}`, { code: "NETWORK" })));
    });
  }
  async openPlain() {
    await new Promise((resolve, reject) => {
      const socket = import_net.default.connect({ host: this.host, port: this.port });
      this.attach(socket);
      socket.once("connect", resolve);
      socket.once("error", (error) => reject(new SmtpError(`SMTP \u8FDE\u63A5\u5931\u8D25\uFF1A${error.message}`, { code: "NETWORK" })));
    });
  }
  async upgradeTls() {
    this.detach();
    this.buffer = "";
    await new Promise((resolve, reject) => {
      const socket = import_tls2.default.connect({
        socket: this.socket,
        servername: this.host,
        rejectUnauthorized: true,
        minVersion: "TLSv1.2"
      });
      this.attach(socket);
      socket.once("secureConnect", resolve);
      socket.once("error", (error) => reject(new SmtpError(`SMTP STARTTLS \u5931\u8D25\uFF1A${error.message}`, { code: "NETWORK" })));
    });
  }
  async ehlo() {
    await this.command(`EHLO ${this.host}`, [250]);
  }
  async auth() {
    if (!this.user || !this.pass) {
      throw new SmtpError("\u7F3A\u5C11 SMTP \u8D26\u53F7\u6216\u6388\u6743\u7801", { code: "AUTH" });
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
      throw new SmtpError(`SMTP \u670D\u52A1\u5668\u95EE\u5019\u5F02\u5E38\uFF1A${greeting.text}`, { code: "GREETING" });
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
    const recipients = normalizeRecipients([...draft.to || [], ...draft.cc || []]);
    if (!isValidEmail(from) || !recipients.length) {
      throw new SmtpError("\u53D1\u4EF6\u4EBA\u6216\u6536\u4EF6\u4EBA\u5730\u5740\u65E0\u6548", { code: "INVALID" });
    }
    const { message, messageId } = buildMessage({ ...draft, from, to: draft.to, cc: draft.cc });
    await this.command(`MAIL FROM:<${from}>`, [250]);
    for (const recipient of recipients) {
      await this.command(`RCPT TO:<${recipient}>`, [250, 251]);
    }
    await this.command("DATA", [354]);
    const stuffed = message.replace(/^\./gm, "..");
    this.socket.write(stuffed + CRLF3 + "." + CRLF3, "utf8");
    const response = await this.readResponse();
    if (response.code !== 250) {
      throw new SmtpError(`SMTP \u53D1\u9001\u5931\u8D25\uFF1A${response.text}`, { code: "REFUSED", status: response.code });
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
    }
    this.closed = true;
    if (this.socket) {
      this.socket.destroy();
    }
  }
};
var sendSmtp = async (options) => {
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

// src/api.js
var import_siyuan = require("siyuan");

// src/validate.js
var isSafeSiyuanId = (value) => /^[0-9]{14}-[0-9a-z]{7}$/.test(String(value || ""));
var isSafeFolderName = (value) => {
  const text2 = String(value || "");
  return text2.length > 0 && text2.length <= 1024 && !/[\r\n\u0000]/.test(text2);
};
var isSafeAccount = (value) => {
  const text2 = String(value || "").trim();
  return text2.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text2);
};
var clampNumber = (value, min, max, fallback) => {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(number)));
};

// src/api.js
var MAIL_INDEX_QUERY = `SELECT b.id AS id, b.content AS content, b.box AS box, b.created AS created, b.updated AS updated,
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
var callApi = async (path, payload = {}) => {
  const response = await (0, import_siyuan.fetchSyncPost)(path, payload);
  if (!response || response.code !== 0) {
    throw new Error(response && response.msg || `${path} \u8C03\u7528\u5931\u8D25`);
  }
  return response.data;
};
var listNotebooks = async () => {
  const data = await callApi("/api/notebook/lsNotebooks", {});
  return data && data.notebooks || [];
};
var ensureNotebook = async (desiredName, preferredId) => {
  const notebooks = await listNotebooks();
  if (preferredId) {
    const byId = notebooks.find((item) => item.id === preferredId);
    if (byId) {
      return byId;
    }
  }
  const name = String(desiredName || "").trim() || "\u90AE\u4EF6\u6536\u4EF6\u7BB1";
  const byName = notebooks.find((item) => item.name === name && !item.closed);
  if (byName) {
    return byName;
  }
  const data = await callApi("/api/notebook/createNotebook", { name });
  if (!data || !data.notebook || !data.notebook.id) {
    throw new Error("\u521B\u5EFA\u7B14\u8BB0\u672C\u5931\u8D25");
  }
  return data.notebook;
};
var loadMailIndex = async (box) => {
  if (!isSafeSiyuanId(box)) {
    throw new Error("\u7B14\u8BB0\u672C ID \u4E0D\u5408\u6CD5");
  }
  const pageSize = 500;
  const rows = [];
  for (let offset = 0; offset < 1e5; offset += pageSize) {
    const page = await callApi("/api/query/sql", {
      stmt: `${MAIL_INDEX_QUERY} LIMIT ${pageSize} OFFSET ${offset}`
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
var createMailDoc = async (notebookId, path, markdown) => {
  if (!isSafeSiyuanId(notebookId)) {
    throw new Error("\u7B14\u8BB0\u672C ID \u4E0D\u5408\u6CD5");
  }
  let data = null;
  let lastError = null;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      data = await callApi("/api/filetree/createDocWithMd", {
        notebook: notebookId,
        path,
        markdown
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
    throw lastError || new Error("\u521B\u5EFA\u90AE\u4EF6\u6587\u6863\u5931\u8D25");
  }
  const id = typeof data === "string" ? data : data && data.id;
  if (!id) {
    throw new Error("\u521B\u5EFA\u90AE\u4EF6\u6587\u6863\u5931\u8D25");
  }
  return id;
};
var setBlockAttrs = async (id, attrs) => {
  if (!isSafeSiyuanId(id)) {
    throw new Error("\u6587\u6863 ID \u4E0D\u5408\u6CD5");
  }
  await callApi("/api/attr/setBlockAttrs", { id, attrs });
};
var removeDoc = async (id) => {
  if (!isSafeSiyuanId(id)) {
    throw new Error("\u6587\u6863 ID \u4E0D\u5408\u6CD5");
  }
  await callApi("/api/filetree/removeDocByID", { id });
};
var batchSetBlockAttrs = async (blockAttrs) => {
  if (!Array.isArray(blockAttrs) || !blockAttrs.length) {
    return;
  }
  await callApi("/api/attr/batchSetBlockAttrs", { blockAttrs });
};
var uploadAsset = async (filename, bytes, mimeType) => {
  const form = new FormData();
  form.append("assetsDirPath", "/assets/");
  const blob = new Blob([bytes], { type: mimeType || "application/octet-stream" });
  form.append("file[]", blob, filename);
  const data = await callApi("/api/asset/upload", form);
  const map = data && data.succMap || {};
  const paths = Object.values(map).filter((value) => typeof value === "string" && value);
  if (!paths.length) {
    const failed = data && data.failedFiles || [];
    throw new Error(`\u9644\u4EF6\u4E0A\u4F20\u5931\u8D25${failed.length ? `\uFF1A${failed[0]}` : ""}`);
  }
  return paths[0].startsWith("assets/") ? paths[0] : `assets/${paths[0]}`;
};
var getKramdown = async (id) => {
  if (!isSafeSiyuanId(id)) {
    throw new Error("\u6587\u6863 ID \u4E0D\u5408\u6CD5");
  }
  const data = await callApi("/api/block/getBlockKramdown", { id });
  return data && data.kramdown || "";
};
var getDocTitle = async (id) => {
  if (!isSafeSiyuanId(id)) {
    throw new Error("\u6587\u6863 ID \u4E0D\u5408\u6CD5");
  }
  const data = await callApi("/api/block/getDocTitle", { id });
  return data && data.text || "";
};
var getBlockAttrs = async (id) => {
  if (!isSafeSiyuanId(id)) {
    throw new Error("\u6587\u6863 ID \u4E0D\u5408\u6CD5");
  }
  const data = await callApi("/api/attr/getBlockAttrs", { id });
  return data && typeof data === "object" ? data : {};
};
var updateBlockMarkdown = async (id, markdown) => {
  if (!isSafeSiyuanId(id)) {
    throw new Error("\u6587\u6863 ID \u4E0D\u5408\u6CD5");
  }
  await callApi("/api/block/updateBlock", {
    id,
    dataType: "markdown",
    data: String(markdown || "")
  });
};
var getLocalStorageVal = async (key) => {
  const data = await callApi("/api/storage/getLocalStorageVal", { key });
  return data === void 0 ? null : data;
};
var setLocalStorageVal = async (key, val) => {
  await callApi("/api/storage/setLocalStorageVal", { key, val });
};

// src/sync.js
var DEFAULT_SETTINGS = {
  account: "",
  secretName: "QQ_MAIL_AUTH_CODE",
  host: "imap.qq.com",
  port: 993,
  smtpHost: "smtp.qq.com",
  smtpPort: 465,
  intervalMinutes: 2,
  initialLimit: 200,
  notebookId: "",
  notebookName: "\u90AE\u4EF6\u6536\u4EF6\u7BB1",
  folders: ["INBOX"],
  maxAttachmentMB: 20,
  loadRemoteImages: false
};
var emptyState = () => ({
  version: 1,
  account: "",
  folders: {},
  lastSyncAt: 0,
  failed: {}
});
var parseJson = (text2, fallback) => {
  try {
    return JSON.parse(text2);
  } catch (error) {
    return fallback;
  }
};
var folderAlias = (name) => {
  const value = String(name || "").toUpperCase();
  if (value === "INBOX") {
    return "\u6536\u4EF6\u7BB1";
  }
  if (value === "SENT MAIL" || value === "SENT" || value === "SENT MESSAGES") {
    return "\u5DF2\u53D1\u9001";
  }
  if (value === "DRAFTS") {
    return "\u8349\u7A3F";
  }
  if (value === "TRASH" || value === "DELETED MESSAGES") {
    return "\u5DF2\u5220\u9664";
  }
  if (value === "JUNK" || value === "SPAM") {
    return "\u5783\u573E\u90AE\u4EF6";
  }
  return name;
};
var attrDate = (attrs) => {
  const timestamp = Number(attrs["custom-mail-timestamp"]);
  if (Number.isFinite(timestamp) && timestamp > 0) {
    return timestamp;
  }
  const parsed = Date.parse(attrs["custom-mail-date"] || "");
  return Number.isFinite(parsed) ? parsed : 0;
};
var recordFromDoc = (doc, attrs) => {
  const attachments = parseJson(attrs["custom-mail-attachments"] || "[]", []);
  return {
    id: doc.id,
    messageId: attrs["custom-mail-message-id"] || doc.id,
    subject: attrs["custom-mail-subject"] || doc.content || "\uFF08\u65E0\u4E3B\u9898\uFF09",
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
    auth: parseJson(attrs["custom-mail-auth"] || "{}", {})
  };
};
var attrsFromRow = (row) => ({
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
  "custom-mail-auth": row.mail_auth || "{}"
});
var SyncEngine = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.client = null;
    this.timer = null;
    this.running = false;
    this.aborted = false;
    this.records = [];
    this.known = /* @__PURE__ */ new Set();
    this.folders = [];
    this.state = emptyState();
    this.progress = {
      phase: "idle",
      folder: "",
      current: 0,
      total: 0,
      message: ""
    };
    this.lastError = "";
    this.failureCount = 0;
    this.syncedAt = 0;
    this.listeners = /* @__PURE__ */ new Set();
  }
  log(message) {
    try {
      this.plugin.log(message);
    } catch (error) {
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
    settings.initialLimit = clampNumber(settings.initialLimit, 10, 2e3, 200);
    settings.notebookName = String(settings.notebookName || "\u90AE\u4EF6\u6536\u4EF6\u7BB1").trim() || "\u90AE\u4EF6\u6536\u4EF6\u7BB1";
    settings.notebookId = String(settings.notebookId || "").trim();
    settings.maxAttachmentMB = clampNumber(settings.maxAttachmentMB, 1, 200, 20);
    settings.loadRemoteImages = Boolean(settings.loadRemoteImages);
    settings.folders = Array.isArray(settings.folders) ? settings.folders.filter((item) => isSafeFolderName(item)) : [];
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
      folders: this.folders.slice()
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
      this.known = /* @__PURE__ */ new Set();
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
    const base = delayMs !== void 0 ? delayMs : settings.intervalMinutes * 60 * 1e3;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.tick();
    }, Math.max(1e3, base));
  }
  async tick() {
    if (this.aborted) {
      return;
    }
    if (!this.plugin.isLeader || !this.plugin.isLeader()) {
      this.scheduleNext(6e4);
      return;
    }
    const settings = this.getSettings();
    const secret = this.getSecret();
    if (!settings.account || !secret) {
      this.setProgress({ phase: "idle", message: "" });
      this.scheduleNext(6e4);
      return;
    }
    try {
      await this.syncNow("auto");
      this.failureCount = 0;
      this.scheduleNext(settings.intervalMinutes * 60 * 1e3);
    } catch (error) {
      this.failureCount += 1;
      const waitMinutes = Math.min(30, Math.pow(2, Math.min(5, this.failureCount)));
      this.scheduleNext(waitMinutes * 60 * 1e3);
    }
  }
  async requestSync(reason = "manual") {
    if (this.running) {
      return { ok: false, message: "\u6B63\u5728\u540C\u6B65\u4E2D" };
    }
    try {
      await this.syncNow(reason);
      this.failureCount = 0;
      this.scheduleNext(this.getSettings().intervalMinutes * 60 * 1e3);
      return { ok: true };
    } catch (error) {
      return { ok: false, message: toErrorText(error) };
    }
  }
  async sendMail(draft) {
    const settings = this.getSettings();
    const secret = this.getSecret();
    if (!settings.account || !secret) {
      throw new Error("\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u914D\u7F6E QQ \u90AE\u7BB1\u548C\u6388\u6743\u7801");
    }
    const to = normalizeRecipients(draft.to);
    const cc = normalizeRecipients(draft.cc);
    if (!to.length) {
      throw new Error("\u8BF7\u586B\u5199\u81F3\u5C11\u4E00\u4E2A\u6709\u6548\u6536\u4EF6\u4EBA");
    }
    const attachments = Array.isArray(draft.attachments) ? draft.attachments : [];
    const totalBytes = attachments.reduce((sum, item) => sum + (item.bytes ? item.bytes.byteLength : 0), 0);
    const maxBytes = settings.maxAttachmentMB * 1024 * 1024;
    if (totalBytes > maxBytes) {
      throw new Error(`\u9644\u4EF6\u603B\u5927\u5C0F\u8D85\u8FC7 ${settings.maxAttachmentMB} MB \u4E0A\u9650`);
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
      references: draft.references
    });
    let record = null;
    try {
      record = await this.saveSentCopy({ ...draft, to, cc }, result.messageId);
    } catch (error) {
      this.log(`\u4FDD\u5B58\u5DF2\u53D1\u9001\u526F\u672C\u5931\u8D25\uFF1A${toErrorText(error)}`);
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
          skipped: false
        });
      } catch (error) {
        attachmentList.push({
          name: attachment.name || "attachment",
          path: "",
          size: attachment.bytes ? attachment.bytes.byteLength : 0,
          skipped: true,
          reason: toErrorText(error)
        });
      }
    }
    let markdown = String(draft.text || "").trim() || "\uFF08\u65E0\u6B63\u6587\uFF09";
    if (attachmentList.length) {
      const lines = ["", "---", "", "**\u9644\u4EF6**", ""];
      for (const attachment of attachmentList) {
        if (attachment.path) {
          lines.push(`- [${String(attachment.name).replace(/[\[\]]/g, "")}](${attachment.path}) (${formatBytes(attachment.size)})`);
        } else {
          lines.push(`- ${attachment.name}\uFF08${formatBytes(attachment.size)}\uFF0C\u672A\u4FDD\u5B58\uFF09`);
        }
      }
      markdown += "\n" + lines.join("\n");
    }
    const date = /* @__PURE__ */ new Date();
    const year = String(date.getFullYear());
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const subjectText = String(draft.subject || "\u65E0\u4E3B\u9898");
    const toText = draft.to.join(", ");
    const title = `${sanitizeFilename(subjectText, "\u65E0\u4E3B\u9898", 64)} - \u53D1\u4EF6\u7ED9 ${sanitizeFilename(draft.to[0] || "\u6536\u4EF6\u4EBA", "\u6536\u4EF6\u4EBA", 36)} (${shortHash(messageId)})`;
    const path = `/${year}/${month}/${day}/${title}`;
    const docId = await createMailDoc(settings.notebookId, path, markdown);
    const attrs = {
      "custom-mail-message-id": messageId,
      "custom-mail-account": settings.account,
      "custom-mail-folder": "Sent Messages",
      "custom-mail-folder-name": "\u5DF2\u53D1\u9001",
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
      "custom-mail-attachments": JSON.stringify(attachmentList).slice(0, 6e4),
      "custom-mail-auth": "{}"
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
  async testConnection(settings, secret) {
    const client = new ImapClient({
      host: settings.host,
      port: settings.port,
      user: settings.account,
      pass: secret,
      timeout: 3e4,
      logger: (message) => this.log(`[test] ${message}`)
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
      this.log("\u975E\u4E3B\u7A97\u53E3\uFF0C\u8DF3\u8FC7\u540C\u6B65");
      return;
    }
    const settings = this.getSettings();
    const secret = this.getSecret();
    if (!settings.account || !secret) {
      this.setProgress({ phase: "idle", message: "\u672A\u914D\u7F6E\u90AE\u7BB1\u6216\u6388\u6743\u7801" });
      return;
    }
    this.running = true;
    this.aborted = false;
    this.lastError = "";
    this.setProgress({ phase: "connecting", folder: "", current: 0, total: 0, message: "\u8FDE\u63A5\u90AE\u7BB1" });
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
        timeout: 6e4,
        logger: (message) => this.log(message)
      });
      this.client = client;
      await client.connect();
      const folders = await client.list();
      this.folders = folders;
      this.plugin.saveFolderCache(folders);
      this.notify({ type: "folders", folders });
      const selected = settings.folders.filter((raw) => folders.some(
        (folder) => folder.rawName === raw && folder.selectable
      ));
      if (!selected.length) {
        const inbox = folders.find((folder) => folder.rawName.toUpperCase() === "INBOX" && folder.selectable);
        if (inbox) {
          selected.push(inbox.rawName);
        }
      }
      if (!selected.length) {
        throw new Error("\u6CA1\u6709\u53EF\u540C\u6B65\u7684\u6587\u4EF6\u5939");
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
      this.log(`\u540C\u6B65\u5B8C\u6210\uFF0C\u5171 ${this.records.length} \u5C01`);
    } catch (error) {
      this.lastError = toErrorText(error);
      this.setProgress({ phase: "error", message: this.lastError });
      this.notify({ type: "error", message: this.lastError });
      this.log(`\u540C\u6B65\u5931\u8D25\uFF1A${this.lastError}`);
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
      message: `\u6253\u5F00 ${folder.name}`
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
        lastUid: 0
      };
      this.log(`${folder.name}\uFF1A\u9996\u6B21\u540C\u6B65 ${uids.length} \u5C01\uFF08\u5171 ${all.length} \u5C01\uFF09`);
    } else {
      const minUid = Number(previous.lastUid) + 1;
      uids = await client.searchUids(`UID ${minUid}:*`);
      uids = uids.filter((uid) => uid > Number(previous.lastUid)).sort((left, right) => left - right);
      this.log(`${folder.name}\uFF1A\u589E\u91CF ${uids.length} \u5C01`);
    }
    const folderState = this.state.folders[folder.rawName];
    this.setProgress({
      phase: "fetch",
      folder: folder.name,
      current: 0,
      total: uids.length,
      message: uids.length ? `\u51C6\u5907\u6536\u53D6 ${uids.length} \u5C01` : "\u6CA1\u6709\u65B0\u90AE\u4EF6"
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
        message: `\u6536\u53D6\u7B2C ${processed}/${uids.length} \u5C01`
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
          at: Date.now()
        };
        this.log(`\u90AE\u4EF6 ${uid} \u5904\u7406\u5931\u8D25\uFF1A${toErrorText(error)}`);
        if (this.state.failed[key].count >= 3) {
          folderState.lastUid = uid;
        } else {
          throw error;
        }
      }
    }
    if (truncated) {
      this.log(`${folder.name}\uFF1A\u53EA\u6536\u53D6\u6700\u8FD1 ${uids.length} \u5C01\uFF0C\u8F83\u65E9\u90AE\u4EF6\u5DF2\u8DF3\u8FC7`);
    }
    await this.plugin.saveSyncState(this.state);
  }
  async storeMessage(email, fetched, folder, settings, notebookId, uidValidity) {
    const messageKey = email.messageId || `uid:${uidValidity}:${fetched.uid}`;
    const subject = email.subject || "\uFF08\u65E0\u4E3B\u9898\uFF09";
    const from = email.from || "\uFF08\u672A\u77E5\u53D1\u4EF6\u4EBA\uFF09";
    const date = email.date || /* @__PURE__ */ new Date();
    const maxBytes = settings.maxAttachmentMB * 1024 * 1024;
    const cidMap = /* @__PURE__ */ new Map();
    const attachmentList = [];
    for (const attachment of email.attachments) {
      if (attachment.content.byteLength > maxBytes) {
        attachmentList.push({
          name: attachment.filename || `\u9644\u4EF6-${attachment.index + 1}`,
          path: "",
          size: attachment.content.byteLength,
          skipped: true
        });
        continue;
      }
      const fallbackName = attachment.related ? `inline-${attachment.index + 1}` : `\u9644\u4EF6-${attachment.index + 1}`;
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
            skipped: false
          });
        }
      } catch (error) {
        attachmentList.push({
          name: attachment.filename || filename,
          path: "",
          size: attachment.content.byteLength,
          skipped: true,
          reason: toErrorText(error)
        });
      }
    }
    let markdown = buildMarkdown(email, {
      cidMap,
      loadRemoteImages: settings.loadRemoteImages
    });
    if (attachmentList.length) {
      const lines = ["", "---", "", "**\u9644\u4EF6**", ""];
      for (const attachment of attachmentList) {
        const sizeText = formatBytes(attachment.size);
        if (attachment.path) {
          const label = String(attachment.name).replace(/[\[\]]/g, "");
          lines.push(`- [${label}](${attachment.path}) (${sizeText})`);
        } else {
          lines.push(`- ${attachment.name}\uFF08${sizeText}\uFF0C\u672A\u4FDD\u5B58${attachment.reason ? `\uFF1A${attachment.reason}` : ""}\uFF09`);
        }
      }
      markdown += "\n" + lines.join("\n");
    }
    const year = String(date.getFullYear());
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const fromLabel = sanitizeFilename(email.fromAddress || from, "\u672A\u77E5\u53D1\u4EF6\u4EBA", 36);
    const title = `${sanitizeFilename(subject, "\u65E0\u4E3B\u9898", 64)} - ${fromLabel} (${shortHash(messageKey)})`;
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
      "custom-mail-attachments": JSON.stringify(attachmentList).slice(0, 6e4),
      "custom-mail-auth": JSON.stringify(email.auth || {})
    };
    try {
      await setBlockAttrs(docId, attrs);
    } catch (error) {
      try {
        await removeDoc(docId);
      } catch (removeError) {
        this.log(`\u56DE\u6EDA\u90AE\u4EF6\u6587\u6863\u5931\u8D25\uFF1A${toErrorText(removeError)}`);
      }
      throw error;
    }
    return recordFromDoc(
      { id: docId, content: subject },
      attrs
    );
  }
  // 重新从服务器拉取单封邮件，按最新转换逻辑重写文档正文（保留标题与已有附件资源）。
  async refetchMessage(record) {
    const settings = this.plugin.settings;
    const secret = this.plugin.getAuthSecret();
    if (!settings.account || !secret) {
      throw new Error("\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u914D\u7F6E\u90AE\u7BB1\u548C\u6388\u6743\u7801");
    }
    if (!record || !record.id || !record.uid) {
      throw new Error("\u8FD9\u5C01\u90AE\u4EF6\u6CA1\u6709 UID \u8BB0\u5F55\uFF0C\u65E0\u6CD5\u91CD\u65B0\u89E3\u6790");
    }
    const client = new ImapClient({
      host: settings.host,
      port: settings.port,
      user: settings.account,
      pass: secret,
      timeout: 6e4,
      logger: (message) => this.log(message)
    });
    try {
      await client.connect();
      const info = await client.examine(record.folder || "INBOX");
      if (record.uidValidity && Number(info.uidValidity) !== Number(record.uidValidity)) {
        throw new Error("\u90AE\u7BB1\u7684 UIDVALIDITY \u5DF2\u53D8\u5316\uFF0C\u65E0\u6CD5\u5B9A\u4F4D\u539F\u90AE\u4EF6\uFF0C\u8BF7\u91CD\u65B0\u540C\u6B65");
      }
      const fetched = await client.fetchMessage(record.uid);
      const email = await parseMessage(fetched.raw);
      if (record.messageId && email.messageId && email.messageId !== record.messageId) {
        throw new Error("\u670D\u52A1\u5668\u4E0A\u7684\u90AE\u4EF6\u4E0E\u672C\u5730\u8BB0\u5F55\u4E0D\u4E00\u81F4\uFF08Message-ID \u4E0D\u5339\u914D\uFF09\uFF0C\u5DF2\u53D6\u6D88");
      }
      const maxBytes = settings.maxAttachmentMB * 1024 * 1024;
      const cidMap = /* @__PURE__ */ new Map();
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
          this.log(`\u91CD\u65B0\u89E3\u6790\u65F6\u4E0A\u4F20\u5185\u5D4C\u56FE\u7247\u5931\u8D25\uFF1A${toErrorText(error)}`);
        }
      }
      let markdown = buildMarkdown(email, {
        cidMap,
        loadRemoteImages: settings.loadRemoteImages
      });
      const attachments = Array.isArray(record.attachments) ? record.attachments : [];
      if (attachments.length) {
        const lines = ["", "---", "", "**\u9644\u4EF6**", ""];
        for (const attachment of attachments) {
          const sizeText = formatBytes(attachment.size || 0);
          if (attachment.path) {
            const label = String(attachment.name).replace(/[\[\]]/g, "");
            lines.push(`- [${label}](${attachment.path}) (${sizeText})`);
          } else {
            lines.push(`- ${attachment.name}\uFF08${sizeText}\uFF0C\u672A\u4FDD\u5B58\uFF09`);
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
      }
    }
  }
  // 删除服务器上的邮件：默认移到「已删除」，permanent=true 时彻底删除。
  async deleteMessage(record, { permanent = false } = {}) {
    const settings = this.plugin.settings;
    const secret = this.plugin.getAuthSecret();
    if (!settings.account || !secret) {
      throw new Error("\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u914D\u7F6E\u90AE\u7BB1\u548C\u6388\u6743\u7801");
    }
    if (!record || !record.uid) {
      throw new Error("\u8FD9\u5C01\u90AE\u4EF6\u6CA1\u6709 UID \u8BB0\u5F55\uFF0C\u65E0\u6CD5\u5220\u9664");
    }
    const folder = record.folder || "INBOX";
    const client = new ImapClient({
      host: settings.host,
      port: settings.port,
      user: settings.account,
      pass: secret,
      timeout: 6e4,
      logger: (message) => this.log(message)
    });
    try {
      await client.connect();
      const info = await client.select(folder);
      if (record.uidValidity && Number(info.uidValidity) !== Number(record.uidValidity)) {
        throw new Error("\u90AE\u7BB1\u7684 UIDVALIDITY \u5DF2\u53D8\u5316\uFF0C\u65E0\u6CD5\u5B9A\u4F4D\u539F\u90AE\u4EF6\uFF0C\u8BF7\u5148\u91CD\u65B0\u540C\u6B65");
      }
      if (permanent) {
        const mode2 = await client.deleteMessage(record.uid);
        return { mode: "permanent", expunge: mode2 };
      }
      const folders = await client.list();
      const trash = findTrashFolder(folders, folder);
      if (!trash) {
        throw new Error("\u6CA1\u6709\u627E\u5230\u300C\u5DF2\u5220\u9664\u300D\u6587\u4EF6\u5939\uFF0C\u65E0\u6CD5\u79FB\u52A8\uFF1B\u53EF\u4EE5\u6539\u7528\u5F7B\u5E95\u5220\u9664");
      }
      const mode = await client.moveMessage(record.uid, trash.rawName);
      return { mode: "trash", trash: trash.name || trash.rawName, transport: mode };
    } finally {
      try {
        await client.logout();
      } catch (error) {
      }
    }
  }
};

// src/leader.js
var LOCK_TTL = 2e4;
var LeaderLock = class {
  constructor(scope) {
    this.key = `mail-inbox:leader:${scope || "default"}`;
    this.id = globalThis.crypto && typeof globalThis.crypto.randomUUID === "function" ? globalThis.crypto.randomUUID() : `leader-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    this.leader = false;
    this.heartbeatTimer = null;
    this.onChange = null;
  }
  read() {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return null;
      }
      return parsed;
    } catch (error) {
      return null;
    }
  }
  write() {
    try {
      localStorage.setItem(this.key, JSON.stringify({ id: this.id, ts: Date.now() }));
    } catch (error) {
    }
  }
  acquire() {
    const current = this.read();
    const now = Date.now();
    if (!current || current.id === this.id || now - Number(current.ts || 0) > LOCK_TTL) {
      this.leader = true;
      this.write();
      return true;
    }
    this.leader = false;
    return false;
  }
  isLeader() {
    if (!this.leader) {
      return false;
    }
    const current = this.read();
    if (current && current.id !== this.id) {
      this.leader = false;
      return false;
    }
    return true;
  }
  start() {
    this.acquire();
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }
    this.heartbeatTimer = setInterval(() => {
      if (this.leader && this.isLeader()) {
        this.write();
      } else if (this.acquire()) {
        if (typeof this.onChange === "function") {
          this.onChange(true);
        }
      }
    }, 5e3);
  }
  stop() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.leader) {
      const current = this.read();
      if (current && current.id === this.id) {
        try {
          localStorage.removeItem(this.key);
        } catch (error) {
        }
      }
    }
    this.leader = false;
  }
};

// src/panel.js
var import_siyuan2 = require("siyuan");

// node_modules/dompurify/dist/purify.es.mjs
function _OverloadYield(e, d) {
  this.v = e, this.k = d;
}
function _arrayLikeToArray(r, a) {
  (null == a || a > r.length) && (a = r.length);
  for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];
  return n;
}
function _iterableToArrayLimit(r, t) {
  var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
  if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r;
  if (null != e) {
    var l, n, i, a, u = [], o = true, f = false;
    try {
      if (i = (e = e.call(r)).next, 0 === t) {
        if (Object(e) !== e) return;
        o = false;
      } else for (; !(o = (l = i.call(e)).done) && (u.push(l.value), u.length !== t); o = true) ;
    } catch (r2) {
      f = true, n = r2;
    } finally {
      try {
        if (!o && null != e.return && (a = e.return(), Object(a) !== a)) return;
      } finally {
        if (f) throw n;
      }
    }
    return u;
  }
}
function _nonIterableRest() {
  throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function _slicedToArray(r, e) {
  return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();
}
function _unsupportedIterableToArray(r, a) {
  if (r) {
    if ("string" == typeof r) return _arrayLikeToArray(r, a);
    var t = {}.toString.call(r).slice(8, -1);
    return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;
  }
}
function AsyncGenerator(e) {
  var t, n;
  function resume(t2, n2) {
    try {
      var r = e[t2](n2), o = r.value, u = o instanceof _OverloadYield;
      Promise.resolve(u ? o.v : o).then(function(n3) {
        if (u) {
          var i = "return" === t2 && o.k ? t2 : "next";
          if (!o.k || n3.done) return resume(i, n3);
          n3 = e[i](n3).value;
        }
        settle(!!r.done, n3);
      }, function(e2) {
        resume("throw", e2);
      });
    } catch (e2) {
      settle(2, e2);
    }
  }
  function settle(e2, r) {
    2 === e2 ? t.reject(r) : t.resolve({
      value: r,
      done: e2
    }), (t = t.next) ? resume(t.key, t.arg) : n = null;
  }
  this._invoke = function(e2, r) {
    return new Promise(function(o, u) {
      var i = {
        key: e2,
        arg: r,
        resolve: o,
        reject: u,
        next: null
      };
      n ? n = n.next = i : (t = n = i, resume(e2, r));
    });
  }, "function" != typeof e.return && (this.return = void 0);
}
AsyncGenerator.prototype["function" == typeof Symbol && Symbol.asyncIterator || "@@asyncIterator"] = function() {
  return this;
}, AsyncGenerator.prototype.next = function(e) {
  return this._invoke("next", e);
}, AsyncGenerator.prototype.throw = function(e) {
  return this._invoke("throw", e);
}, AsyncGenerator.prototype.return = function(e) {
  return this._invoke("return", e);
};
var entries = Object.entries;
var objectKeys = Object.keys;
var setPrototypeOf = Object.setPrototypeOf;
var isFrozen = Object.isFrozen;
var getPrototypeOf = Object.getPrototypeOf;
var getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
var freeze = Object.freeze;
var seal = Object.seal;
var create = Object.create;
var _ref = typeof Reflect !== "undefined" && Reflect;
var apply = _ref.apply;
var construct = _ref.construct;
if (!freeze) freeze = function freeze2(x) {
  return x;
};
if (!seal) seal = function seal2(x) {
  return x;
};
if (!apply) apply = function apply2(func, thisArg) {
  for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
  return func.apply(thisArg, args);
};
if (!construct) construct = function construct2(Func) {
  for (var _len2 = arguments.length, args = new Array(_len2 > 1 ? _len2 - 1 : 0), _key2 = 1; _key2 < _len2; _key2++) args[_key2 - 1] = arguments[_key2];
  return new Func(...args);
};
var arrayForEach = unapply(Array.prototype.forEach);
var arrayLastIndexOf = unapply(Array.prototype.lastIndexOf);
var arrayPop = unapply(Array.prototype.pop);
var arrayPush = unapply(Array.prototype.push);
var arraySlice = unapply(Array.prototype.slice);
var arraySplice = unapply(Array.prototype.splice);
var arrayIsArray = Array.isArray;
var setCreate = unconstruct(Set);
var setAdd = unapply(Set.prototype.add);
var setHas = unapply(Set.prototype.has);
var setDelete = unapply(Set.prototype.delete);
var mapCreate = unconstruct(Map);
var mapGet = unapply(Map.prototype.get);
var mapSet = unapply(Map.prototype.set);
var stringToLowerCase = unapply(String.prototype.toLowerCase);
var stringToString = unapply(String.prototype.toString);
var stringMatch = unapply(String.prototype.match);
var stringReplace = unapply(String.prototype.replace);
var stringIndexOf = unapply(String.prototype.indexOf);
var stringTrim = unapply(String.prototype.trim);
var numberToString = unapply(Number.prototype.toString);
var booleanToString = unapply(Boolean.prototype.toString);
var bigintToString = typeof BigInt === "undefined" ? null : unapply(BigInt.prototype.toString);
var symbolToString = typeof Symbol === "undefined" ? null : unapply(Symbol.prototype.toString);
var objectHasOwnProperty = unapply(Object.prototype.hasOwnProperty);
var objectToString = unapply(Object.prototype.toString);
var regExpTestRaw = RegExp.prototype.test;
var regExpTest = function regExpTest2(regExp, value) {
  if (regExp instanceof RegExp) regExp.lastIndex = 0;
  return apply(regExpTestRaw, regExp, [value]);
};
var typeErrorCreate = unconstruct(TypeError);
function unapply(func) {
  return function(thisArg) {
    for (var _len3 = arguments.length, args = new Array(_len3 > 1 ? _len3 - 1 : 0), _key3 = 1; _key3 < _len3; _key3++) args[_key3 - 1] = arguments[_key3];
    return apply(func, thisArg, args);
  };
}
function unconstruct(Func) {
  return function() {
    for (var _len4 = arguments.length, args = new Array(_len4), _key4 = 0; _key4 < _len4; _key4++) args[_key4] = arguments[_key4];
    return construct(Func, args);
  };
}
function addToSet(set, array) {
  let transformCaseFunc = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : stringToLowerCase;
  if (setPrototypeOf) setPrototypeOf(set, null);
  if (!arrayIsArray(array)) return set;
  let l = array.length;
  while (l--) {
    let element = array[l];
    if (typeof element === "string") {
      const lcElement = transformCaseFunc(element);
      if (lcElement !== element) {
        if (!isFrozen(array)) array[l] = lcElement;
        element = lcElement;
      }
    }
    set[element] = true;
  }
  return set;
}
function cleanArray(array) {
  for (let index = 0; index < array.length; index++) if (!objectHasOwnProperty(array, index)) array[index] = null;
  return array;
}
function clone(object) {
  const newObject = create(null);
  for (const _ref2 of entries(object)) {
    var _ref3 = _slicedToArray(_ref2, 2);
    const property = _ref3[0];
    const value = _ref3[1];
    if (objectHasOwnProperty(object, property)) {
      if (arrayIsArray(value)) newObject[property] = cleanArray(value);
      else if (value && typeof value === "object" && value.constructor === Object) newObject[property] = clone(value);
      else newObject[property] = value;
    }
  }
  return newObject;
}
function cloneSet(set) {
  const newSet = create(null);
  const keys = objectKeys(set);
  let l = keys.length;
  while (l--) newSet[keys[l]] = set[keys[l]];
  return newSet;
}
function stringifyValue(value) {
  switch (typeof value) {
    case "string":
      return value;
    case "number":
      return numberToString(value);
    case "boolean":
      return booleanToString(value);
    case "bigint":
      return bigintToString ? bigintToString(value) : "0";
    case "symbol":
      return symbolToString ? symbolToString(value) : "Symbol()";
    case "undefined":
      return objectToString(value);
    case "function":
    case "object": {
      if (value === null) return objectToString(value);
      const valueAsRecord = value;
      const valueToString = lookupGetter(valueAsRecord, "toString");
      if (typeof valueToString === "function") {
        const stringified = valueToString(valueAsRecord);
        return typeof stringified === "string" ? stringified : objectToString(stringified);
      }
      return objectToString(value);
    }
    default:
      return objectToString(value);
  }
}
function lookupGetter(object, prop) {
  while (object !== null) {
    const desc = getOwnPropertyDescriptor(object, prop);
    if (desc) {
      if (desc.get) return unapply(desc.get);
      if (typeof desc.value === "function") return unapply(desc.value);
    }
    object = getPrototypeOf(object);
  }
  function fallbackValue() {
    return null;
  }
  return fallbackValue;
}
function lookupAccessor(object, prop) {
  while (object !== null) {
    const desc = getOwnPropertyDescriptor(object, prop);
    if (desc) return desc.get ? unapply(desc.get) : null;
    object = getPrototypeOf(object);
  }
  return null;
}
function isRegex(value) {
  if (!value) return false;
  try {
    regExpTest(value, "");
    return true;
  } catch (_unused) {
    return false;
  }
}
var html$1 = freeze([
  "a",
  "abbr",
  "acronym",
  "address",
  "area",
  "article",
  "aside",
  "audio",
  "b",
  "bdi",
  "bdo",
  "big",
  "blink",
  "blockquote",
  "body",
  "br",
  "button",
  "canvas",
  "caption",
  "center",
  "cite",
  "code",
  "col",
  "colgroup",
  "content",
  "data",
  "datalist",
  "dd",
  "decorator",
  "del",
  "details",
  "dfn",
  "dialog",
  "dir",
  "div",
  "dl",
  "dt",
  "element",
  "em",
  "fieldset",
  "figcaption",
  "figure",
  "font",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "head",
  "header",
  "hgroup",
  "hr",
  "html",
  "i",
  "img",
  "input",
  "ins",
  "kbd",
  "label",
  "legend",
  "li",
  "main",
  "map",
  "mark",
  "marquee",
  "menu",
  "menuitem",
  "meter",
  "nav",
  "nobr",
  "ol",
  "optgroup",
  "option",
  "output",
  "p",
  "picture",
  "pre",
  "progress",
  "q",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "search",
  "section",
  "select",
  "shadow",
  "slot",
  "small",
  "source",
  "spacer",
  "span",
  "strike",
  "strong",
  "style",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "template",
  "textarea",
  "tfoot",
  "th",
  "thead",
  "time",
  "tr",
  "track",
  "tt",
  "u",
  "ul",
  "var",
  "video",
  "wbr"
]);
var svg$1 = freeze([
  "svg",
  "a",
  "altglyph",
  "altglyphdef",
  "altglyphitem",
  "animatecolor",
  "animatemotion",
  "animatetransform",
  "circle",
  "clippath",
  "defs",
  "desc",
  "ellipse",
  "filter",
  "font",
  "g",
  "glyph",
  "glyphref",
  "hkern",
  "image",
  "line",
  "lineargradient",
  "marker",
  "mask",
  "metadata",
  "mpath",
  "path",
  "pattern",
  "polygon",
  "polyline",
  "radialgradient",
  "rect",
  "stop",
  "style",
  "switch",
  "symbol",
  "text",
  "textpath",
  "title",
  "tref",
  "tspan",
  "view",
  "vkern"
]);
var svgFilters = freeze([
  "feBlend",
  "feColorMatrix",
  "feComponentTransfer",
  "feComposite",
  "feConvolveMatrix",
  "feDiffuseLighting",
  "feDisplacementMap",
  "feDistantLight",
  "feDropShadow",
  "feFlood",
  "feFuncA",
  "feFuncB",
  "feFuncG",
  "feFuncR",
  "feGaussianBlur",
  "feImage",
  "feMerge",
  "feMergeNode",
  "feMorphology",
  "feOffset",
  "fePointLight",
  "feSpecularLighting",
  "feSpotLight",
  "feTile",
  "feTurbulence"
]);
var svgDisallowed = freeze([
  "animate",
  "color-profile",
  "cursor",
  "discard",
  "font-face",
  "font-face-format",
  "font-face-name",
  "font-face-src",
  "font-face-uri",
  "foreignobject",
  "hatch",
  "hatchpath",
  "mesh",
  "meshgradient",
  "meshpatch",
  "meshrow",
  "missing-glyph",
  "script",
  "set",
  "solidcolor",
  "unknown",
  "use"
]);
var mathMl$1 = freeze([
  "math",
  "menclose",
  "merror",
  "mfenced",
  "mfrac",
  "mglyph",
  "mi",
  "mlabeledtr",
  "mmultiscripts",
  "mn",
  "mo",
  "mover",
  "mpadded",
  "mphantom",
  "mroot",
  "mrow",
  "ms",
  "mspace",
  "msqrt",
  "mstyle",
  "msub",
  "msup",
  "msubsup",
  "mtable",
  "mtd",
  "mtext",
  "mtr",
  "munder",
  "munderover",
  "mprescripts"
]);
var mathMlDisallowed = freeze([
  "maction",
  "maligngroup",
  "malignmark",
  "mlongdiv",
  "mscarries",
  "mscarry",
  "msgroup",
  "mstack",
  "msline",
  "msrow",
  "semantics",
  "annotation",
  "annotation-xml",
  "mprescripts",
  "none"
]);
var text = freeze(["#text"]);
var html = freeze([
  "accept",
  "action",
  "align",
  "alt",
  "autocapitalize",
  "autocomplete",
  "autopictureinpicture",
  "autoplay",
  "background",
  "bgcolor",
  "border",
  "capture",
  "cellpadding",
  "cellspacing",
  "checked",
  "cite",
  "class",
  "clear",
  "color",
  "cols",
  "colspan",
  "command",
  "commandfor",
  "controls",
  "controlslist",
  "coords",
  "crossorigin",
  "datetime",
  "decoding",
  "default",
  "dir",
  "disabled",
  "disablepictureinpicture",
  "disableremoteplayback",
  "download",
  "draggable",
  "enctype",
  "enterkeyhint",
  "exportparts",
  "face",
  "for",
  "headers",
  "height",
  "hidden",
  "high",
  "href",
  "hreflang",
  "id",
  "inert",
  "inputmode",
  "integrity",
  "ismap",
  "kind",
  "label",
  "lang",
  "list",
  "loading",
  "loop",
  "low",
  "max",
  "maxlength",
  "media",
  "method",
  "min",
  "minlength",
  "multiple",
  "muted",
  "name",
  "nonce",
  "noshade",
  "novalidate",
  "nowrap",
  "open",
  "optimum",
  "part",
  "pattern",
  "placeholder",
  "playsinline",
  "popover",
  "popovertarget",
  "popovertargetaction",
  "poster",
  "preload",
  "pubdate",
  "radiogroup",
  "readonly",
  "rel",
  "required",
  "rev",
  "reversed",
  "role",
  "rows",
  "rowspan",
  "spellcheck",
  "scope",
  "selected",
  "shape",
  "size",
  "sizes",
  "slot",
  "span",
  "srclang",
  "start",
  "src",
  "srcset",
  "step",
  "style",
  "summary",
  "tabindex",
  "title",
  "translate",
  "type",
  "usemap",
  "valign",
  "value",
  "width",
  "wrap",
  "xmlns"
]);
var svg = freeze([
  "accent-height",
  "accumulate",
  "additive",
  "alignment-baseline",
  "amplitude",
  "ascent",
  "attributename",
  "attributetype",
  "azimuth",
  "basefrequency",
  "baseline-shift",
  "begin",
  "bias",
  "by",
  "class",
  "clip",
  "clippathunits",
  "clip-path",
  "clip-rule",
  "color",
  "color-interpolation",
  "color-interpolation-filters",
  "color-profile",
  "color-rendering",
  "cx",
  "cy",
  "d",
  "dx",
  "dy",
  "diffuseconstant",
  "direction",
  "display",
  "divisor",
  "dominant-baseline",
  "dur",
  "edgemode",
  "elevation",
  "end",
  "exponent",
  "fill",
  "fill-opacity",
  "fill-rule",
  "filter",
  "filterunits",
  "flood-color",
  "flood-opacity",
  "font-family",
  "font-size",
  "font-size-adjust",
  "font-stretch",
  "font-style",
  "font-variant",
  "font-weight",
  "fx",
  "fy",
  "g1",
  "g2",
  "glyph-name",
  "glyphref",
  "gradientunits",
  "gradienttransform",
  "height",
  "href",
  "id",
  "image-rendering",
  "in",
  "in2",
  "intercept",
  "k",
  "k1",
  "k2",
  "k3",
  "k4",
  "kerning",
  "keypoints",
  "keysplines",
  "keytimes",
  "lang",
  "lengthadjust",
  "letter-spacing",
  "kernelmatrix",
  "kernelunitlength",
  "lighting-color",
  "local",
  "marker-end",
  "marker-mid",
  "marker-start",
  "markerheight",
  "markerunits",
  "markerwidth",
  "maskcontentunits",
  "maskunits",
  "max",
  "mask",
  "mask-type",
  "media",
  "method",
  "mode",
  "min",
  "name",
  "numoctaves",
  "offset",
  "operator",
  "opacity",
  "order",
  "orient",
  "orientation",
  "origin",
  "overflow",
  "paint-order",
  "path",
  "pathlength",
  "patterncontentunits",
  "patterntransform",
  "patternunits",
  "pointer-events",
  "points",
  "preservealpha",
  "preserveaspectratio",
  "primitiveunits",
  "r",
  "rx",
  "ry",
  "radius",
  "refx",
  "refy",
  "repeatcount",
  "repeatdur",
  "restart",
  "result",
  "rotate",
  "scale",
  "seed",
  "shape-rendering",
  "slope",
  "specularconstant",
  "specularexponent",
  "spreadmethod",
  "startoffset",
  "stddeviation",
  "stitchtiles",
  "stop-color",
  "stop-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke",
  "stroke-width",
  "style",
  "surfacescale",
  "systemlanguage",
  "tabindex",
  "tablevalues",
  "targetx",
  "targety",
  "transform",
  "transform-origin",
  "text-anchor",
  "text-decoration",
  "text-orientation",
  "text-rendering",
  "textlength",
  "type",
  "u1",
  "u2",
  "unicode",
  "values",
  "vector-effect",
  "viewbox",
  "visibility",
  "version",
  "vert-adv-y",
  "vert-origin-x",
  "vert-origin-y",
  "width",
  "word-spacing",
  "wrap",
  "writing-mode",
  "xchannelselector",
  "ychannelselector",
  "x",
  "x1",
  "x2",
  "xmlns",
  "y",
  "y1",
  "y2",
  "z",
  "zoomandpan"
]);
var mathMl = freeze([
  "accent",
  "accentunder",
  "align",
  "bevelled",
  "close",
  "columnalign",
  "columnlines",
  "columnspacing",
  "columnspan",
  "denomalign",
  "depth",
  "dir",
  "display",
  "displaystyle",
  "encoding",
  "fence",
  "frame",
  "height",
  "href",
  "id",
  "largeop",
  "length",
  "linethickness",
  "lquote",
  "lspace",
  "mathbackground",
  "mathcolor",
  "mathsize",
  "mathvariant",
  "maxsize",
  "minsize",
  "movablelimits",
  "notation",
  "numalign",
  "open",
  "rowalign",
  "rowlines",
  "rowspacing",
  "rowspan",
  "rspace",
  "rquote",
  "scriptlevel",
  "scriptminsize",
  "scriptsizemultiplier",
  "selection",
  "separator",
  "separators",
  "stretchy",
  "subscriptshift",
  "supscriptshift",
  "symmetric",
  "voffset",
  "width",
  "xmlns"
]);
var xml = freeze([
  "xlink:href",
  "xml:id",
  "xlink:title",
  "xml:space",
  "xmlns:xlink"
]);
var MUSTACHE_EXPR = seal(/{{[\w\W]*|^[\w\W]*}}/g);
var ERB_EXPR = seal(/<%[\w\W]*|^[\w\W]*%>/g);
var TMPLIT_EXPR = seal(/\${[\w\W]*/g);
var TMPL_MARKER = seal(/{{|}}|\${|<%|%>/);
var NON_WHITESPACE = seal(/[^\t\n\f\r ]/);
var NUL = seal(/\u0000/g);
var DATA_ATTR = seal(/^data-[\-\w.\u00B7-\uFFFF]+$/);
var ARIA_ATTR = seal(/^aria-[\-\w]+$/);
var IS_ALLOWED_URI = seal(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i);
var IS_SCRIPT_OR_DATA = seal(/^(?:\w+script|data):/i);
var ATTR_WHITESPACE = seal(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g);
var DOCTYPE_NAME = seal(/^html$/i);
var CUSTOM_ELEMENT = seal(/^[a-z][.\w]*(-[.\w]+)+$/i);
var ELEMENT_MARKUP_PROBE = seal(/<[/\w!]/g);
var COMMENT_MARKUP_PROBE = seal(/<[/\w]/g);
var COMMENT_UNSAFE = seal(/<[/\w]|^-?>|--!?>|<!-$/g);
var FALLBACK_TAG_CLOSE = seal(/<\/no(script|embed|frames)/i);
var SELF_CLOSING_TAG = seal(/\/>/i);
var ATTR_VALUE_BREAKOUT = seal(/((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i);
var LEADING_WHITESPACE = seal(/^[\r\n\t ]+/);
var NODE_TYPE = {
  element: 1,
  text: 3,
  processingInstruction: 7,
  comment: 8,
  document: 9,
  documentFragment: 11
};
var LITERAL_TEXT_ELEMENTS = freeze(addToSet({}, [
  "style",
  "script",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
  "plaintext",
  "noscript"
]));
var ESCAPABLE_TEXT_ELEMENTS = freeze(addToSet({}, ["textarea", "title"]));
var VOID_ELEMENTS = freeze(addToSet({}, [
  "area",
  "base",
  "basefont",
  "bgsound",
  "br",
  "col",
  "embed",
  "frame",
  "hr",
  "img",
  "input",
  "keygen",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr"
]));
var getGlobal = function getGlobal2() {
  return typeof window === "undefined" ? null : window;
};
var _createTrustedTypesPolicy = function _createTrustedTypesPolicy2(trustedTypes, purifyHostElement) {
  if (typeof trustedTypes !== "object" || typeof trustedTypes.createPolicy !== "function") return null;
  let suffix = null;
  const ATTR_NAME = "data-tt-policy-suffix";
  if (purifyHostElement && purifyHostElement.hasAttribute(ATTR_NAME)) suffix = purifyHostElement.getAttribute(ATTR_NAME);
  const policyName = "dompurify" + (suffix ? "#" + suffix : "");
  try {
    return trustedTypes.createPolicy(policyName, {
      createHTML(html2) {
        return html2;
      },
      createScriptURL(scriptUrl) {
        return scriptUrl;
      }
    });
  } catch (_) {
    console.warn("TrustedTypes policy " + policyName + " could not be created.");
    return null;
  }
};
var _createHooksMap = function _createHooksMap2() {
  return {
    afterSanitizeAttributes: [],
    afterSanitizeElements: [],
    afterSanitizeShadowDOM: [],
    beforeSanitizeAttributes: [],
    beforeSanitizeElements: [],
    beforeSanitizeShadowDOM: [],
    uponSanitizeAttribute: [],
    uponSanitizeElement: [],
    uponSanitizeShadowNode: []
  };
};
var _resolveSetOption = function _resolveSetOption2(cfg, key, fallback, options) {
  return objectHasOwnProperty(cfg, key) && arrayIsArray(cfg[key]) ? addToSet(options.base ? cloneSet(options.base) : {}, cfg[key], options.transform) : fallback;
};
var _resolveObjectOption = function _resolveObjectOption2(cfg, key, fallback) {
  const value = objectHasOwnProperty(cfg, key) ? cfg[key] : void 0;
  return value && typeof value === "object" ? clone(value) : fallback;
};
function createDOMPurify() {
  let window2 = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : getGlobal();
  const DOMPurify = (root) => createDOMPurify(root);
  DOMPurify.version = "3.5.1";
  DOMPurify.removed = [];
  if (!window2 || !window2.document || window2.document.nodeType !== NODE_TYPE.document || !window2.Element) {
    DOMPurify.isSupported = false;
    return DOMPurify;
  }
  let document2 = window2.document;
  const originalDocument = document2;
  const currentScript = originalDocument.currentScript;
  const HTMLTemplateElement = window2.HTMLTemplateElement, Node = window2.Node, Element = window2.Element, NodeFilter = window2.NodeFilter, DOMParser2 = window2.DOMParser, MutationObserver = window2.MutationObserver, trustedTypes = window2.trustedTypes;
  const ElementPrototype = Element.prototype;
  const remove = lookupGetter(ElementPrototype, "remove");
  const removeChild = lookupGetter(ElementPrototype, "removeChild");
  const removeAttributeNode = lookupGetter(ElementPrototype, "removeAttributeNode");
  const getNextSibling = lookupGetter(ElementPrototype, "nextSibling");
  const getChildNodes = lookupGetter(ElementPrototype, "childNodes");
  const getParentNode = lookupGetter(ElementPrototype, "parentNode");
  const getShadowRoot = lookupGetter(ElementPrototype, "shadowRoot");
  const getAttributes = lookupGetter(ElementPrototype, "attributes");
  const getNodeType = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeType") : null;
  const getNodeName = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeName") : null;
  const getOwnerDocument = Node && Node.prototype ? lookupGetter(Node.prototype, "ownerDocument") : null;
  const _readNodeType = function _readNodeType2(node) {
    return getNodeType ? getNodeType(node) : node.nodeType;
  };
  const _readNodeName = function _readNodeName2(node) {
    return getNodeName ? getNodeName(node) : node.nodeName;
  };
  const getNamespaceURI = lookupAccessor(ElementPrototype, "namespaceURI");
  const _readNamespaceURI = function _readNamespaceURI2(element) {
    return getNamespaceURI ? getNamespaceURI(element) : element.namespaceURI;
  };
  const _readAttributes = function _readAttributes2(node) {
    return _readNodeType(node) === NODE_TYPE.element ? getAttributes(node) : null;
  };
  if (typeof HTMLTemplateElement === "function") {
    const template = document2.createElement("template");
    if (template.content && template.content.ownerDocument) document2 = template.content.ownerDocument;
  }
  let trustedTypesPolicy;
  let emptyHTML = "";
  let defaultTrustedTypesPolicy;
  let defaultTrustedTypesPolicyResolved = false;
  let IN_TRUSTED_TYPES_POLICY = 0;
  const _assertNotInTrustedTypesPolicy = function _assertNotInTrustedTypesPolicy2() {
    if (IN_TRUSTED_TYPES_POLICY > 0) throw typeErrorCreate('A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the "DOMPurify and Trusted Types" section of the README.');
  };
  const _createTrustedHTML = function _createTrustedHTML2(html2) {
    _assertNotInTrustedTypesPolicy();
    IN_TRUSTED_TYPES_POLICY++;
    try {
      return trustedTypesPolicy.createHTML(html2);
    } finally {
      IN_TRUSTED_TYPES_POLICY--;
    }
  };
  const _signOutput = function _signOutput2(html2) {
    return trustedTypesPolicy && RETURN_TRUSTED_TYPE ? _createTrustedHTML(html2) : html2;
  };
  const _createTrustedScriptURL = function _createTrustedScriptURL2(scriptUrl) {
    _assertNotInTrustedTypesPolicy();
    IN_TRUSTED_TYPES_POLICY++;
    try {
      return trustedTypesPolicy.createScriptURL(scriptUrl);
    } finally {
      IN_TRUSTED_TYPES_POLICY--;
    }
  };
  const _getDefaultTrustedTypesPolicy = function _getDefaultTrustedTypesPolicy2() {
    if (!defaultTrustedTypesPolicyResolved) {
      defaultTrustedTypesPolicy = _createTrustedTypesPolicy(trustedTypes, currentScript);
      defaultTrustedTypesPolicyResolved = true;
    }
    return defaultTrustedTypesPolicy;
  };
  const _document = document2, implementation = _document.implementation, createNodeIterator = _document.createNodeIterator, createDocumentFragment = _document.createDocumentFragment, getElementsByTagName = _document.getElementsByTagName;
  const importNode = originalDocument.importNode;
  let hooks = _createHooksMap();
  DOMPurify.isSupported = typeof entries === "function" && typeof getParentNode === "function" && implementation && implementation.createHTMLDocument !== void 0;
  const MUSTACHE_EXPR$1 = MUSTACHE_EXPR, ERB_EXPR$1 = ERB_EXPR, TMPLIT_EXPR$1 = TMPLIT_EXPR, DATA_ATTR$1 = DATA_ATTR, ARIA_ATTR$1 = ARIA_ATTR, IS_SCRIPT_OR_DATA$1 = IS_SCRIPT_OR_DATA, ATTR_WHITESPACE$1 = ATTR_WHITESPACE, CUSTOM_ELEMENT$1 = CUSTOM_ELEMENT;
  let IS_ALLOWED_URI$1 = IS_ALLOWED_URI;
  let ALLOWED_TAGS = null;
  const DEFAULT_ALLOWED_TAGS = addToSet({}, [
    ...html$1,
    ...svg$1,
    ...svgFilters,
    ...mathMl$1,
    ...text
  ]);
  let ALLOWED_ATTR = null;
  const DEFAULT_ALLOWED_ATTR = addToSet({}, [
    ...html,
    ...svg,
    ...mathMl,
    ...xml
  ]);
  let CUSTOM_ELEMENT_HANDLING = null;
  let FORBID_TAGS = null;
  let FORBID_ATTR = null;
  const EXTRA_ELEMENT_HANDLING = Object.seal(create(null, {
    tagCheck: {
      writable: true,
      configurable: false,
      enumerable: true,
      value: null
    },
    attributeCheck: {
      writable: true,
      configurable: false,
      enumerable: true,
      value: null
    }
  }));
  let ALLOW_ARIA_ATTR = true;
  let ALLOW_DATA_ATTR = true;
  let ALLOW_UNKNOWN_PROTOCOLS = false;
  let ALLOW_SELF_CLOSE_IN_ATTR = true;
  let SAFE_FOR_TEMPLATES = false;
  let SAFE_FOR_XML = true;
  let WHOLE_DOCUMENT = false;
  let SET_CONFIG = false;
  let SET_CONFIG_ALLOWED_TAGS = null;
  let SET_CONFIG_ALLOWED_ATTR = null;
  let FORCE_BODY = false;
  let RETURN_DOM = false;
  let RETURN_DOM_FRAGMENT = false;
  let RETURN_TRUSTED_TYPE = false;
  let SANITIZE_DOM = true;
  let SANITIZE_NAMED_PROPS = false;
  const SANITIZE_NAMED_PROPS_PREFIX = "user-content-";
  let KEEP_CONTENT = true;
  let IN_PLACE = false;
  let IN_PLACE_VISITED = null;
  let IN_PLACE_RETURNS = null;
  let USE_PROFILES = false;
  let FORBID_CONTENTS = null;
  const DEFAULT_FORBID_CONTENTS = addToSet({}, [
    "annotation-xml",
    "audio",
    "colgroup",
    "desc",
    "foreignobject",
    "head",
    "iframe",
    "math",
    "mi",
    "mn",
    "mo",
    "ms",
    "mtext",
    "noembed",
    "noframes",
    "noscript",
    "plaintext",
    "script",
    "selectedcontent",
    "style",
    "svg",
    "template",
    "thead",
    "title",
    "video",
    "xmp"
  ]);
  let DATA_URI_TAGS = null;
  const DEFAULT_DATA_URI_TAGS = addToSet({}, [
    "audio",
    "video",
    "img",
    "source",
    "image",
    "track"
  ]);
  let URI_SAFE_ATTRIBUTES = null;
  const DEFAULT_URI_SAFE_ATTRIBUTES = addToSet({}, [
    "alt",
    "class",
    "for",
    "id",
    "label",
    "name",
    "pattern",
    "placeholder",
    "role",
    "summary",
    "title",
    "value",
    "style",
    "xmlns"
  ]);
  const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
  let NAMESPACE = HTML_NAMESPACE;
  let IS_EMPTY_INPUT = false;
  let ALLOWED_NAMESPACES = null;
  const DEFAULT_ALLOWED_NAMESPACES = addToSet({}, [
    MATHML_NAMESPACE,
    SVG_NAMESPACE,
    HTML_NAMESPACE
  ], stringToString);
  const DEFAULT_MATHML_TEXT_INTEGRATION_POINTS = freeze(addToSet({}, [
    "mi",
    "mo",
    "mn",
    "ms",
    "mtext"
  ]));
  let MATHML_TEXT_INTEGRATION_POINTS = null;
  const DEFAULT_HTML_INTEGRATION_POINTS = freeze(addToSet({}, ["annotation-xml"]));
  let HTML_INTEGRATION_POINTS = null;
  const DEFAULT_CUSTOM_ELEMENT_HANDLING = freeze(create(null));
  const COMMON_SVG_AND_HTML_ELEMENTS = addToSet({}, [
    "title",
    "style",
    "font",
    "a",
    "script"
  ]);
  let PARSER_MEDIA_TYPE = null;
  const SUPPORTED_PARSER_MEDIA_TYPES = ["application/xhtml+xml", "text/html"];
  const DEFAULT_PARSER_MEDIA_TYPE = "text/html";
  let transformCaseFunc = null;
  let CONFIG = null;
  let ACTIVE_CONFIG = null;
  const formElement = document2.createElement("form");
  const isRegexOrFunction = function isRegexOrFunction2(testValue) {
    return testValue instanceof RegExp || testValue instanceof Function;
  };
  const _parseConfig = function _parseConfig2() {
    let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
    if (!cfg || typeof cfg !== "object") cfg = {};
    cfg = clone(cfg);
    PARSER_MEDIA_TYPE = SUPPORTED_PARSER_MEDIA_TYPES.indexOf(cfg.PARSER_MEDIA_TYPE) === -1 ? DEFAULT_PARSER_MEDIA_TYPE : cfg.PARSER_MEDIA_TYPE;
    transformCaseFunc = PARSER_MEDIA_TYPE === "application/xhtml+xml" ? stringToString : stringToLowerCase;
    ALLOWED_TAGS = _resolveSetOption(cfg, "ALLOWED_TAGS", DEFAULT_ALLOWED_TAGS, { transform: transformCaseFunc });
    ALLOWED_ATTR = _resolveSetOption(cfg, "ALLOWED_ATTR", DEFAULT_ALLOWED_ATTR, { transform: transformCaseFunc });
    ALLOWED_NAMESPACES = _resolveSetOption(cfg, "ALLOWED_NAMESPACES", DEFAULT_ALLOWED_NAMESPACES, { transform: stringToString });
    URI_SAFE_ATTRIBUTES = _resolveSetOption(cfg, "ADD_URI_SAFE_ATTR", DEFAULT_URI_SAFE_ATTRIBUTES, {
      transform: transformCaseFunc,
      base: DEFAULT_URI_SAFE_ATTRIBUTES
    });
    DATA_URI_TAGS = _resolveSetOption(cfg, "ADD_DATA_URI_TAGS", DEFAULT_DATA_URI_TAGS, {
      transform: transformCaseFunc,
      base: DEFAULT_DATA_URI_TAGS
    });
    FORBID_CONTENTS = _resolveSetOption(cfg, "FORBID_CONTENTS", DEFAULT_FORBID_CONTENTS, { transform: transformCaseFunc });
    FORBID_TAGS = _resolveSetOption(cfg, "FORBID_TAGS", create(null), { transform: transformCaseFunc });
    FORBID_ATTR = _resolveSetOption(cfg, "FORBID_ATTR", create(null), { transform: transformCaseFunc });
    USE_PROFILES = objectHasOwnProperty(cfg, "USE_PROFILES") ? cfg.USE_PROFILES && typeof cfg.USE_PROFILES === "object" ? clone(cfg.USE_PROFILES) : cfg.USE_PROFILES : false;
    ALLOW_ARIA_ATTR = cfg.ALLOW_ARIA_ATTR !== false;
    ALLOW_DATA_ATTR = cfg.ALLOW_DATA_ATTR !== false;
    ALLOW_UNKNOWN_PROTOCOLS = cfg.ALLOW_UNKNOWN_PROTOCOLS || false;
    ALLOW_SELF_CLOSE_IN_ATTR = cfg.ALLOW_SELF_CLOSE_IN_ATTR !== false;
    SAFE_FOR_TEMPLATES = cfg.SAFE_FOR_TEMPLATES || false;
    SAFE_FOR_XML = cfg.SAFE_FOR_XML !== false;
    WHOLE_DOCUMENT = cfg.WHOLE_DOCUMENT || false;
    RETURN_DOM = cfg.RETURN_DOM || false;
    RETURN_DOM_FRAGMENT = cfg.RETURN_DOM_FRAGMENT || false;
    RETURN_TRUSTED_TYPE = cfg.RETURN_TRUSTED_TYPE || false;
    FORCE_BODY = cfg.FORCE_BODY || false;
    SANITIZE_DOM = cfg.SANITIZE_DOM !== false;
    SANITIZE_NAMED_PROPS = cfg.SANITIZE_NAMED_PROPS || false;
    KEEP_CONTENT = cfg.KEEP_CONTENT !== false;
    IN_PLACE = cfg.IN_PLACE || false;
    IS_ALLOWED_URI$1 = isRegex(cfg.ALLOWED_URI_REGEXP) ? cfg.ALLOWED_URI_REGEXP : IS_ALLOWED_URI;
    NAMESPACE = typeof cfg.NAMESPACE === "string" ? cfg.NAMESPACE : HTML_NAMESPACE;
    MATHML_TEXT_INTEGRATION_POINTS = _resolveObjectOption(cfg, "MATHML_TEXT_INTEGRATION_POINTS", DEFAULT_MATHML_TEXT_INTEGRATION_POINTS);
    HTML_INTEGRATION_POINTS = _resolveObjectOption(cfg, "HTML_INTEGRATION_POINTS", DEFAULT_HTML_INTEGRATION_POINTS);
    const customElementHandling = _resolveObjectOption(cfg, "CUSTOM_ELEMENT_HANDLING", DEFAULT_CUSTOM_ELEMENT_HANDLING);
    CUSTOM_ELEMENT_HANDLING = create(null);
    if (objectHasOwnProperty(customElementHandling, "tagNameCheck") && isRegexOrFunction(customElementHandling.tagNameCheck)) CUSTOM_ELEMENT_HANDLING.tagNameCheck = customElementHandling.tagNameCheck;
    if (objectHasOwnProperty(customElementHandling, "attributeNameCheck") && isRegexOrFunction(customElementHandling.attributeNameCheck)) CUSTOM_ELEMENT_HANDLING.attributeNameCheck = customElementHandling.attributeNameCheck;
    if (objectHasOwnProperty(customElementHandling, "allowCustomizedBuiltInElements") && typeof customElementHandling.allowCustomizedBuiltInElements === "boolean") CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements = customElementHandling.allowCustomizedBuiltInElements;
    seal(CUSTOM_ELEMENT_HANDLING);
    if (SAFE_FOR_TEMPLATES) ALLOW_DATA_ATTR = false;
    if (RETURN_DOM_FRAGMENT) RETURN_DOM = true;
    if (USE_PROFILES) {
      if ((objectHasOwnProperty(cfg, "ALLOWED_TAGS") || objectHasOwnProperty(cfg, "ALLOWED_ATTR")) && typeof console !== "undefined" && typeof console.warn === "function") console.warn("DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together.");
      ALLOWED_TAGS = addToSet({}, text);
      ALLOWED_ATTR = create(null);
      if (USE_PROFILES.html === true) {
        addToSet(ALLOWED_TAGS, html$1);
        addToSet(ALLOWED_ATTR, html);
      }
      if (USE_PROFILES.svg === true) {
        addToSet(ALLOWED_TAGS, svg$1);
        addToSet(ALLOWED_ATTR, svg);
        addToSet(ALLOWED_ATTR, xml);
      }
      if (USE_PROFILES.svgFilters === true) {
        addToSet(ALLOWED_TAGS, svgFilters);
        addToSet(ALLOWED_ATTR, svg);
        addToSet(ALLOWED_ATTR, xml);
      }
      if (USE_PROFILES.mathMl === true) {
        addToSet(ALLOWED_TAGS, mathMl$1);
        addToSet(ALLOWED_ATTR, mathMl);
        addToSet(ALLOWED_ATTR, xml);
      }
    }
    EXTRA_ELEMENT_HANDLING.tagCheck = null;
    EXTRA_ELEMENT_HANDLING.attributeCheck = null;
    if (objectHasOwnProperty(cfg, "ADD_TAGS")) {
      if (typeof cfg.ADD_TAGS === "function") EXTRA_ELEMENT_HANDLING.tagCheck = cfg.ADD_TAGS;
      else if (arrayIsArray(cfg.ADD_TAGS)) {
        if (ALLOWED_TAGS === DEFAULT_ALLOWED_TAGS) ALLOWED_TAGS = cloneSet(ALLOWED_TAGS);
        addToSet(ALLOWED_TAGS, cfg.ADD_TAGS, transformCaseFunc);
      }
    }
    if (objectHasOwnProperty(cfg, "ADD_ATTR")) {
      if (typeof cfg.ADD_ATTR === "function") EXTRA_ELEMENT_HANDLING.attributeCheck = cfg.ADD_ATTR;
      else if (arrayIsArray(cfg.ADD_ATTR)) {
        if (ALLOWED_ATTR === DEFAULT_ALLOWED_ATTR) ALLOWED_ATTR = cloneSet(ALLOWED_ATTR);
        addToSet(ALLOWED_ATTR, cfg.ADD_ATTR, transformCaseFunc);
      }
    }
    if (objectHasOwnProperty(cfg, "ADD_FORBID_CONTENTS") && arrayIsArray(cfg.ADD_FORBID_CONTENTS)) {
      if (FORBID_CONTENTS === DEFAULT_FORBID_CONTENTS) FORBID_CONTENTS = cloneSet(FORBID_CONTENTS);
      addToSet(FORBID_CONTENTS, cfg.ADD_FORBID_CONTENTS, transformCaseFunc);
    }
    if (KEEP_CONTENT) ALLOWED_TAGS["#text"] = true;
    if (WHOLE_DOCUMENT) addToSet(ALLOWED_TAGS, [
      "html",
      "head",
      "body"
    ]);
    if (ALLOWED_TAGS.table) {
      ALLOWED_TAGS.tbody = true;
      delete FORBID_TAGS.tbody;
    }
    if (cfg.TRUSTED_TYPES_POLICY) {
      if (typeof cfg.TRUSTED_TYPES_POLICY.createHTML !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');
      if (typeof cfg.TRUSTED_TYPES_POLICY.createScriptURL !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');
      const previousTrustedTypesPolicy = trustedTypesPolicy;
      trustedTypesPolicy = cfg.TRUSTED_TYPES_POLICY;
      try {
        emptyHTML = _createTrustedHTML("");
      } catch (error) {
        trustedTypesPolicy = previousTrustedTypesPolicy;
        throw error;
      }
    } else if (cfg.TRUSTED_TYPES_POLICY === null) {
      trustedTypesPolicy = void 0;
      emptyHTML = "";
    } else {
      if (trustedTypesPolicy === void 0) trustedTypesPolicy = _getDefaultTrustedTypesPolicy();
      if (trustedTypesPolicy && typeof emptyHTML === "string") emptyHTML = _createTrustedHTML("");
    }
    CONFIG = freeze(cfg);
  };
  const ALL_SVG_TAGS = addToSet({}, [
    ...svg$1,
    ...svgFilters,
    ...svgDisallowed
  ]);
  const ALL_MATHML_TAGS = addToSet({}, [...mathMl$1, ...mathMlDisallowed]);
  const _checkSvgNamespace = function _checkSvgNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === HTML_NAMESPACE) return tagName === "svg";
    if (parentNamespace === MATHML_NAMESPACE) return tagName === "svg" && (parentTagName === "annotation-xml" || MATHML_TEXT_INTEGRATION_POINTS[parentTagName]);
    return Boolean(ALL_SVG_TAGS[tagName]);
  };
  const _checkMathMlNamespace = function _checkMathMlNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === HTML_NAMESPACE) return tagName === "math";
    if (parentNamespace === SVG_NAMESPACE) return tagName === "math" && HTML_INTEGRATION_POINTS[parentTagName];
    return Boolean(ALL_MATHML_TAGS[tagName]);
  };
  const _checkHtmlNamespace = function _checkHtmlNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === SVG_NAMESPACE && !HTML_INTEGRATION_POINTS[parentTagName]) return false;
    if (parentNamespace === MATHML_NAMESPACE && !MATHML_TEXT_INTEGRATION_POINTS[parentTagName]) return false;
    return !ALL_MATHML_TAGS[tagName] && (COMMON_SVG_AND_HTML_ELEMENTS[tagName] || !ALL_SVG_TAGS[tagName]);
  };
  const _checkValidNamespace = function _checkValidNamespace2(element) {
    const elementNamespace = _readNamespaceURI(element);
    const tagName = stringToLowerCase(_readNodeName(element));
    const parentNode = getParentNode(element);
    let parentNamespace = NAMESPACE;
    let parentTagName = "template";
    if (parentNode && _readNodeType(parentNode) === NODE_TYPE.element) {
      parentNamespace = _readNamespaceURI(parentNode);
      parentTagName = stringToLowerCase(_readNodeName(parentNode));
    }
    if (!ALLOWED_NAMESPACES[elementNamespace]) return false;
    if (elementNamespace === SVG_NAMESPACE) return _checkSvgNamespace(tagName, parentNamespace, parentTagName);
    if (elementNamespace === MATHML_NAMESPACE) return _checkMathMlNamespace(tagName, parentNamespace, parentTagName);
    if (elementNamespace === HTML_NAMESPACE) return _checkHtmlNamespace(tagName, parentNamespace, parentTagName);
    return PARSER_MEDIA_TYPE === "application/xhtml+xml";
  };
  const _forceRemove = function _forceRemove2(node) {
    arrayPush(DOMPurify.removed, { element: node });
    _unmarkVisited(node);
    try {
      getParentNode(node).removeChild(node);
    } catch (_) {
      remove(node);
      if (!getParentNode(node)) throw typeErrorCreate("a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place");
    }
  };
  const _stripAttributeNode = function _stripAttributeNode2(element, attribute, name) {
    try {
      removeAttributeNode(element, attribute);
    } catch (_) {
      try {
        element.removeAttribute(name);
      } catch (_2) {
      }
    }
  };
  const _neutralizeRoot = function _neutralizeRoot2(root) {
    _neutralizeSubtree(root);
    const childNodes = getChildNodes(root);
    if (childNodes) arrayForEach(arraySlice(childNodes), (child) => {
      try {
        removeChild(root, child);
      } catch (_) {
      }
    });
    if (_readNodeType(root) === NODE_TYPE.element) _stripAttributes(root, false);
  };
  const _removeAttribute = function _removeAttribute2(name, element, attr) {
    if (!attr) try {
      attr = element.getAttributeNode(name);
    } catch (_) {
      attr = null;
    }
    arrayPush(DOMPurify.removed, {
      attribute: attr || null,
      from: element
    });
    if (attr) _stripAttributeNode(element, attr, name);
    else try {
      element.removeAttribute(name);
    } catch (_) {
    }
    if (name === "is") {
      if (RETURN_DOM || RETURN_DOM_FRAGMENT) try {
        _forceRemove(element);
      } catch (_) {
      }
      else try {
        element.setAttribute(name, "");
      } catch (_) {
      }
    }
  };
  const _stripAttributes = function _stripAttributes2(element, keepAllowed) {
    const attributes = getAttributes(element);
    if (!attributes) return;
    for (let i = attributes.length - 1; i >= 0; --i) {
      const attribute = attributes[i];
      const name = attribute && attribute.name;
      if (typeof name === "string" && !(keepAllowed && ALLOWED_ATTR[transformCaseFunc(name)])) _stripAttributeNode(element, attribute, name);
    }
  };
  const _walkTree = function _walkTree2(root, visit) {
    let intoShadow = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false;
    const stack = [root];
    while (stack.length > 0) {
      const node = stack.pop();
      if (visit(node) === false) continue;
      if (intoShadow && _readNodeType(node) === NODE_TYPE.element) {
        const shadowRoot = getShadowRoot(node);
        if (_isDocumentFragment(shadowRoot)) stack.push(shadowRoot);
      }
      const childNodes = getChildNodes(node);
      if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push(childNodes[i]);
    }
  };
  const _neutralizeSubtree = function _neutralizeSubtree2(root) {
    _walkTree(root, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element) _stripAttributes(node, true);
    });
  };
  const _collectLiveNodes = function _collectLiveNodes2(root) {
    const nodes = [];
    _walkTree(root, (node) => {
      nodes.push(node);
    }, true);
    return nodes;
  };
  const _observeMirrorTargets = function _observeMirrorTargets2(before) {
    let observer = null;
    if (!MutationObserver) return observer;
    arrayForEach(before, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element && transformCaseFunc(_readNodeName(node)) === "selectedcontent") {
        observer = observer || new MutationObserver(() => void 0);
        observer.observe(node, { childList: true });
      }
    });
    return observer;
  };
  const _neutralizeMirrorCopies = function _neutralizeMirrorCopies2(observer) {
    arrayForEach(observer.takeRecords(), (record) => {
      arrayForEach(record.addedNodes, _neutralizeSubtree);
      arrayForEach(record.removedNodes, _neutralizeSubtree);
    });
    observer.disconnect();
  };
  const _neutralizeEscapedElements = function _neutralizeEscapedElements2(root, before) {
    const reachable = setCreate();
    arrayForEach(_collectLiveNodes(root), (node) => {
      if (_readNodeType(node) === NODE_TYPE.element) setAdd(reachable, node);
    });
    arrayForEach(before, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element && !setHas(reachable, node)) _stripAttributes(node, true);
    });
  };
  const _neutralizeDiscarded = function _neutralizeDiscarded2(root, before) {
    let rootRemoved = false;
    arrayForEach(DOMPurify.removed, (entry) => {
      if (entry.element) {
        rootRemoved = rootRemoved || entry.element === root;
        _neutralizeSubtree(entry.element);
      }
    });
    _neutralizeEscapedElements(root, before);
    return rootRemoved;
  };
  const _failClosed = function _failClosed2(root, before) {
    _neutralizeRoot(root);
    _neutralizeDiscarded(root, before);
  };
  const MAX_UNVISITED_ROUNDS = 8;
  const _sanitizeUnvisitedNodes = function _sanitizeUnvisitedNodes2(root, before) {
    const visited = IN_PLACE_VISITED;
    let original = null;
    const getOriginal = () => {
      if (!original) {
        original = setCreate();
        arrayForEach(before, (beforeNode) => {
          setAdd(original, beforeNode);
        });
      }
      return original;
    };
    for (let round = 0; ; round++) {
      const live = _collectLiveNodes(root);
      const containers = [root];
      let pending = false;
      arrayForEach(live, (node) => {
        if (_readNodeType(node) === NODE_TYPE.documentFragment) arrayPush(containers, node);
        else if (!pending && !setHas(visited, node)) pending = setHas(getOriginal(), node);
      });
      if (!pending) return;
      if (round >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
      arrayForEach(containers, (container, index) => {
        _sanitizeUnvisitedIn(container, index > 0, root, getOriginal());
      });
    }
  };
  const _sanitizeUnvisitedIn = function _sanitizeUnvisitedIn2(container, inShadow, root, original) {
    const iterator = _createNodeIterator(container);
    let node;
    while (node = iterator.nextNode()) {
      if (!setHas(original, node) || setHas(IN_PLACE_VISITED, node)) continue;
      if (inShadow) _executeHooks(hooks.uponSanitizeShadowNode, node, null);
      _sanitizeNode(node, root);
    }
  };
  const _markVisited = function _markVisited2(node) {
    if (!IN_PLACE_VISITED) return;
    setAdd(IN_PLACE_VISITED, node);
    const returns = mapGet(IN_PLACE_RETURNS, node);
    if (returns === void 0) return;
    if (returns >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
    mapSet(IN_PLACE_RETURNS, node, returns + 1);
  };
  const _unmarkVisited = function _unmarkVisited2(node) {
    if (!IN_PLACE_VISITED) return;
    setDelete(IN_PLACE_VISITED, node);
    if (mapGet(IN_PLACE_RETURNS, node) === void 0) mapSet(IN_PLACE_RETURNS, node, 0);
  };
  const _isPatchLinkageAttribute = function _isPatchLinkageAttribute2(lcName, lcTag) {
    if (!SAFE_FOR_XML) return false;
    if (lcName === "patchsrc") return true;
    return lcName === "for" && lcTag !== "label" && lcTag !== "output";
  };
  const _neutralizePatchLinkage = function _neutralizePatchLinkage2(root) {
    if (!SAFE_FOR_XML) return;
    _walkTree(root, (node) => {
      const nodeType = _readNodeType(node);
      if (nodeType === NODE_TYPE.processingInstruction || nodeType === NODE_TYPE.comment && regExpTest(COMMENT_MARKUP_PROBE, node.data)) {
        try {
          remove(node);
        } catch (_) {
        }
        return false;
      }
      if (nodeType === NODE_TYPE.element) {
        const element = node;
        const lcTag = transformCaseFunc(_readNodeName(node));
        try {
          if (element.hasAttribute && element.hasAttribute("patchsrc")) element.removeAttribute("patchsrc");
          if (element.hasAttribute && element.hasAttribute("for") && _isPatchLinkageAttribute("for", lcTag)) element.removeAttribute("for");
        } catch (_) {
        }
      }
      return true;
    });
  };
  const _initDocument = function _initDocument2(dirty) {
    let doc = null;
    let leadingWhitespace = null;
    if (FORCE_BODY) dirty = "<remove></remove>" + dirty;
    else {
      const matches = stringMatch(dirty, LEADING_WHITESPACE);
      leadingWhitespace = matches && matches[0];
    }
    if (PARSER_MEDIA_TYPE === "application/xhtml+xml" && NAMESPACE === HTML_NAMESPACE) dirty = '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + dirty + "</body></html>";
    const dirtyPayload = trustedTypesPolicy ? _createTrustedHTML(dirty) : dirty;
    if (NAMESPACE === HTML_NAMESPACE) try {
      doc = new DOMParser2().parseFromString(dirtyPayload, PARSER_MEDIA_TYPE);
    } catch (_) {
    }
    if (!doc || !doc.documentElement) {
      doc = implementation.createDocument(NAMESPACE, "template", null);
      try {
        doc.documentElement.innerHTML = IS_EMPTY_INPUT ? emptyHTML : dirtyPayload;
      } catch (_) {
      }
    }
    const body = doc.body || doc.documentElement;
    if (dirty && leadingWhitespace) body.insertBefore(document2.createTextNode(leadingWhitespace), body.childNodes[0] || null);
    if (NAMESPACE === HTML_NAMESPACE) return getElementsByTagName.call(doc, WHOLE_DOCUMENT ? "html" : "body")[0];
    return WHOLE_DOCUMENT ? doc.documentElement : body;
  };
  const _createNodeIterator = function _createNodeIterator2(root) {
    let characterDataOnly = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false;
    const doc = getOwnerDocument ? getOwnerDocument(root) : root.ownerDocument;
    return createNodeIterator.call(doc || root, root, (characterDataOnly ? 0 : NodeFilter.SHOW_ELEMENT) | NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_PROCESSING_INSTRUCTION | NodeFilter.SHOW_CDATA_SECTION, null);
  };
  const _stripTemplateExpressions = function _stripTemplateExpressions2(value) {
    value = stringReplace(value, MUSTACHE_EXPR$1, " ");
    value = stringReplace(value, ERB_EXPR$1, " ");
    value = stringReplace(value, TMPLIT_EXPR$1, " ");
    return value;
  };
  const _scrubTemplateExpressions2 = function _scrubTemplateExpressions(node) {
    var _node$querySelectorAl;
    _scrubOwnCharacterData(node);
    const templates = (_node$querySelectorAl = node.querySelectorAll) === null || _node$querySelectorAl === void 0 ? void 0 : _node$querySelectorAl.call(node, "template");
    if (templates) arrayForEach(templates, (tmpl) => {
      if (_isDocumentFragment(tmpl.content)) _scrubTemplateExpressions2(tmpl.content);
    });
  };
  const TABLE_STRUCTURE = "table,tbody,thead,tfoot,tr,colgroup";
  const TABLE_CONTENT = addToSet({}, [
    "caption",
    "colgroup",
    "col",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "td",
    "th",
    "style",
    "script",
    "template"
  ]);
  const _fosterTableContent = function _fosterTableContent2(root) {
    var _root$querySelectorAl;
    if (PARSER_MEDIA_TYPE === "application/xhtml+xml") return;
    const structures = (_root$querySelectorAl = root.querySelectorAll) === null || _root$querySelectorAl === void 0 ? void 0 : _root$querySelectorAl.call(root, TABLE_STRUCTURE);
    if (!structures || structures.length === 0) return;
    arrayForEach(structures, (structure) => {
      arrayForEach(arraySlice(getChildNodes(structure)), (child) => {
        const nodeType = _readNodeType(child);
        if (!(nodeType === NODE_TYPE.text ? regExpTest(NON_WHITESPACE, child.data) : nodeType === NODE_TYPE.element && !TABLE_CONTENT[stringToLowerCase(_readNodeName(child))])) return;
        let table = structure;
        while (table && stringToLowerCase(_readNodeName(table)) !== "table") table = table === root ? null : getParentNode(table);
        const tableParent = table && table !== root ? getParentNode(table) : null;
        if (tableParent) try {
          tableParent.insertBefore(child, table);
        } catch (_) {
        }
      });
    });
  };
  const _scrubOwnCharacterData = function _scrubOwnCharacterData2(node) {
    _fosterTableContent(node);
    node.normalize();
    const walker = _createNodeIterator(node, true);
    let previousText = null;
    let currentNode = walker.nextNode();
    while (currentNode) {
      let data = currentNode.data;
      if (regExpTest(NUL, data)) {
        data = stringReplace(data, NUL, "");
        currentNode.data = data;
      }
      if (regExpTest(TMPL_MARKER, data)) {
        data = _stripTemplateExpressions(data);
        currentNode.data = data;
      }
      if (data && _readNodeType(currentNode) === NODE_TYPE.text) {
        if (previousText) {
          const tail = previousText.data;
          const boundary = tail[tail.length - 1] + data[0];
          if (regExpTest(TMPL_MARKER, boundary)) previousText.data = _stripTemplateExpressions(tail + data[0]);
        }
        previousText = currentNode;
      }
      currentNode = walker.nextNode();
    }
  };
  const _isClobbered = function _isClobbered2(element) {
    const realTagName = getNodeName ? getNodeName(element) : null;
    if (typeof realTagName !== "string") return false;
    if (transformCaseFunc(realTagName) !== "form") return false;
    return typeof element.nodeName !== "string" || typeof element.textContent !== "string" || typeof element.removeChild !== "function" || element.attributes !== getAttributes(element) || typeof element.removeAttribute !== "function" || typeof element.removeAttributeNode !== "function" || typeof element.getAttributeNode !== "function" || typeof element.setAttribute !== "function" || typeof element.namespaceURI !== "string" || typeof element.insertBefore !== "function" || typeof element.hasChildNodes !== "function" || element.nodeType !== getNodeType(element) || element.childNodes !== getChildNodes(element);
  };
  const _nodeTypeOf = function _nodeTypeOf2(value) {
    if (!getNodeType || typeof value !== "object" || value === null) return null;
    try {
      const nodeType = getNodeType(value);
      return typeof nodeType === "number" ? nodeType : null;
    } catch (_) {
      return null;
    }
  };
  const _isDocumentFragment = function _isDocumentFragment2(value) {
    return _nodeTypeOf(value) === NODE_TYPE.documentFragment;
  };
  const _isNode = function _isNode2(value) {
    return _nodeTypeOf(value) !== null;
  };
  function _executeHooks(hooks2, currentNode, data) {
    if (hooks2.length === 0) return;
    arrayForEach(hooks2, (hook) => {
      hook.call(DOMPurify, currentNode, data, CONFIG);
    });
  }
  const _isMalformedElement = function _isMalformedElement2(currentNode, tagName) {
    const isVoid = Boolean(VOID_ELEMENTS[tagName]);
    const literal = Boolean(LITERAL_TEXT_ELEMENTS[tagName]);
    if (!isVoid && !literal && !ESCAPABLE_TEXT_ELEMENTS[tagName]) return false;
    if (_readNamespaceURI(currentNode) !== HTML_NAMESPACE) return false;
    if (isVoid) return currentNode.hasChildNodes();
    if (_isNode(currentNode.firstElementChild)) return true;
    return literal && typeof currentNode.textContent === "string" && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent);
  };
  const _isUnsafeNode = function _isUnsafeNode2(currentNode, tagName, nodeType, root) {
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && !(tagName === "body" && getParentNode(currentNode) === root) && currentNode.hasChildNodes() && !_isNode(currentNode.firstElementChild) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.innerHTML)) return true;
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && _isMalformedElement(currentNode, tagName)) return true;
    if (nodeType === NODE_TYPE.processingInstruction) return true;
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.comment && regExpTest(COMMENT_UNSAFE, currentNode.data)) return true;
    return false;
  };
  const _matchesNameCheck = function _matchesNameCheck2(check, name) {
    if (check instanceof RegExp) return regExpTest(check, name);
    if (check instanceof Function) {
      for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
      return Boolean(check(name, ...args));
    }
    return false;
  };
  const _sanitizeDisallowedNode = function _sanitizeDisallowedNode2(currentNode, tagName, root) {
    if (!FORBID_TAGS[tagName] && _isBasicCustomElement(tagName) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, tagName)) return false;
    if (KEEP_CONTENT && !FORBID_CONTENTS[tagName] && !FORBID_CONTENTS[stringToLowerCase(tagName)]) {
      const parentNode = getParentNode(currentNode);
      const childNodes = getChildNodes(currentNode);
      if (childNodes && parentNode && currentNode !== root) {
        const childCount = childNodes.length;
        for (let i = childCount - 1; i >= 0; --i) parentNode.insertBefore(childNodes[i], getNextSibling(currentNode));
      }
    }
    _forceRemove(currentNode);
    return true;
  };
  const _forkSharedAllowlist = function _forkSharedAllowlist2(hookList, set, defaultSet, setConfigSet) {
    if (hookList.length === 0) return set;
    return set === defaultSet || set === setConfigSet ? cloneSet(set) : set;
  };
  const _handleHookDetachedNode = function _handleHookDetachedNode2(currentNode, root) {
    if (currentNode === root || getParentNode(currentNode) !== null) return false;
    if (IN_PLACE) _neutralizeSubtree(currentNode);
    _unmarkVisited(currentNode);
    return true;
  };
  const _sanitizeElements = function _sanitizeElements2(currentNode, root) {
    _markVisited(currentNode);
    _executeHooks(hooks.beforeSanitizeElements, currentNode, null);
    if (_handleHookDetachedNode(currentNode, root)) return true;
    if (_isClobbered(currentNode)) {
      _forceRemove(currentNode);
      return true;
    }
    const tagName = transformCaseFunc(_readNodeName(currentNode));
    const nodeType = _readNodeType(currentNode);
    ALLOWED_TAGS = _forkSharedAllowlist(hooks.uponSanitizeElement, ALLOWED_TAGS, DEFAULT_ALLOWED_TAGS, SET_CONFIG_ALLOWED_TAGS);
    _executeHooks(hooks.uponSanitizeElement, currentNode, {
      tagName,
      allowedTags: ALLOWED_TAGS
    });
    if (_handleHookDetachedNode(currentNode, root)) return true;
    if (_isUnsafeNode(currentNode, tagName, nodeType, root)) {
      _forceRemove(currentNode);
      return true;
    }
    if ((FORBID_TAGS[tagName] || !(EXTRA_ELEMENT_HANDLING.tagCheck instanceof Function && EXTRA_ELEMENT_HANDLING.tagCheck(tagName)) && !ALLOWED_TAGS[tagName]) && _sanitizeDisallowedNode(currentNode, tagName, root)) return true;
    if (nodeType === NODE_TYPE.element && !_checkValidNamespace(currentNode)) {
      _forceRemove(currentNode);
      return true;
    }
    if ((tagName === "noscript" || tagName === "noembed" || tagName === "noframes") && regExpTest(FALLBACK_TAG_CLOSE, currentNode.innerHTML)) {
      _forceRemove(currentNode);
      return true;
    }
    if (SAFE_FOR_TEMPLATES && nodeType === NODE_TYPE.text) {
      const text2 = currentNode.textContent;
      const content = _stripTemplateExpressions(text2);
      if (text2 !== content) {
        arrayPush(DOMPurify.removed, { element: currentNode.cloneNode() });
        currentNode.textContent = content;
      }
    }
    _executeHooks(hooks.afterSanitizeElements, currentNode, null);
    return _handleHookDetachedNode(currentNode, root);
  };
  const _isValidAttribute = function _isValidAttribute2(lcTag, lcName, value) {
    if (FORBID_ATTR[lcName]) return false;
    if (_isPatchLinkageAttribute(lcName, lcTag)) return false;
    if (SANITIZE_DOM && (lcName === "id" || lcName === "name") && (value in document2 || value in formElement)) return false;
    const nameIsPermitted = ALLOWED_ATTR[lcName] || EXTRA_ELEMENT_HANDLING.attributeCheck instanceof Function && EXTRA_ELEMENT_HANDLING.attributeCheck(lcName, lcTag);
    if (ALLOW_DATA_ATTR && regExpTest(DATA_ATTR$1, lcName)) return true;
    if (ALLOW_ARIA_ATTR && regExpTest(ARIA_ATTR$1, lcName)) return true;
    if (!nameIsPermitted) return _isBasicCustomElement(lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.attributeNameCheck, lcName, lcTag) || lcName === "is" && CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, value);
    if (URI_SAFE_ATTRIBUTES[lcName]) return true;
    const compactValue = stringReplace(value, ATTR_WHITESPACE$1, "");
    if (regExpTest(IS_ALLOWED_URI$1, compactValue)) return true;
    if ((lcName === "src" || lcName === "xlink:href" || lcName === "href") && lcTag !== "script" && stringIndexOf(value, "data:") === 0 && DATA_URI_TAGS[lcTag]) return true;
    if (ALLOW_UNKNOWN_PROTOCOLS && !regExpTest(IS_SCRIPT_OR_DATA$1, compactValue)) return true;
    return !value;
  };
  const RESERVED_CUSTOM_ELEMENT_NAMES = addToSet({}, [
    "annotation-xml",
    "color-profile",
    "font-face",
    "font-face-format",
    "font-face-name",
    "font-face-src",
    "font-face-uri",
    "missing-glyph"
  ]);
  const _isBasicCustomElement = function _isBasicCustomElement2(tagName) {
    return !RESERVED_CUSTOM_ELEMENT_NAMES[stringToLowerCase(tagName)] && regExpTest(CUSTOM_ELEMENT$1, tagName);
  };
  const _applyTrustedTypesToAttribute = function _applyTrustedTypesToAttribute2(lcTag, lcName, namespaceURI, value) {
    if (trustedTypesPolicy && typeof trustedTypes === "object" && typeof trustedTypes.getAttributeType === "function" && !namespaceURI) switch (trustedTypes.getAttributeType(lcTag, lcName)) {
      case "TrustedHTML":
        return _createTrustedHTML(value);
      case "TrustedScriptURL":
        return _createTrustedScriptURL(value);
    }
    return value;
  };
  const _setAttributeValue = function _setAttributeValue2(currentNode, name, namespaceURI, value) {
    try {
      if (namespaceURI) currentNode.setAttributeNS(namespaceURI, name, value);
      else currentNode.setAttribute(name, value);
      if (_isClobbered(currentNode)) {
        _forceRemove(currentNode);
        return false;
      }
      return true;
    } catch (_) {
      _removeAttribute(name, currentNode);
      return false;
    }
  };
  const _isUnsafeAttributeValue = function _isUnsafeAttributeValue2(name, value) {
    if (SAFE_FOR_XML && regExpTest(ATTR_VALUE_BREAKOUT, value)) return true;
    return stringToLowerCase(name) === "attributename" && stringIndexOf(value, "href") !== -1;
  };
  const _sanitizeAttributes = function _sanitizeAttributes2(currentNode, root) {
    _executeHooks(hooks.beforeSanitizeAttributes, currentNode, null);
    if (_handleHookDetachedNode(currentNode, root)) return;
    const attributes = _readAttributes(currentNode);
    if (!attributes || _isClobbered(currentNode)) return;
    ALLOWED_ATTR = _forkSharedAllowlist(hooks.uponSanitizeAttribute, ALLOWED_ATTR, DEFAULT_ALLOWED_ATTR, SET_CONFIG_ALLOWED_ATTR);
    const hookEvent = {
      attrName: "",
      attrValue: "",
      keepAttr: true,
      allowedAttributes: ALLOWED_ATTR,
      forceKeepAttr: void 0
    };
    let l = attributes.length;
    const lcTag = transformCaseFunc(_readNodeName(currentNode));
    while (l--) {
      const attr = attributes[l];
      if (!attr) continue;
      const name = attr.name, namespaceURI = attr.namespaceURI, attrValue = attr.value;
      const lcName = transformCaseFunc(name);
      const initValue = attrValue;
      let value = name === "value" ? initValue : stringTrim(initValue);
      let recreatedNamedProp = false;
      hookEvent.attrName = lcName;
      hookEvent.attrValue = value;
      hookEvent.keepAttr = true;
      hookEvent.forceKeepAttr = void 0;
      _executeHooks(hooks.uponSanitizeAttribute, currentNode, hookEvent);
      value = hookEvent.attrValue;
      if (SANITIZE_NAMED_PROPS && (lcName === "id" || lcName === "name") && stringIndexOf(value, SANITIZE_NAMED_PROPS_PREFIX) !== 0) {
        _removeAttribute(name, currentNode, attr);
        value = SANITIZE_NAMED_PROPS_PREFIX + value;
        recreatedNamedProp = true;
      }
      if (_isUnsafeAttributeValue(name, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (hookEvent.forceKeepAttr) continue;
      if (!hookEvent.keepAttr) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (!ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (SAFE_FOR_TEMPLATES) value = _stripTemplateExpressions(value);
      if (!_isValidAttribute(lcTag, lcName, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      value = _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value);
      if (value !== initValue) {
        if (_setAttributeValue(currentNode, name, namespaceURI, value) && recreatedNamedProp) arrayPop(DOMPurify.removed);
      }
    }
    _executeHooks(hooks.afterSanitizeAttributes, currentNode, null);
    _handleHookDetachedNode(currentNode, root);
  };
  const _sanitizeNode = function _sanitizeNode2(node, root) {
    _sanitizeElements(node, root);
    _sanitizeAttributes(node, root);
    if (_isDocumentFragment(node.content)) _sanitizeShadowDOM2(node.content);
  };
  const _sanitizeShadowDOM2 = function _sanitizeShadowDOM(fragment) {
    let shadowNode = null;
    const shadowIterator = _createNodeIterator(fragment);
    _executeHooks(hooks.beforeSanitizeShadowDOM, fragment, null);
    while (shadowNode = shadowIterator.nextNode()) {
      _executeHooks(hooks.uponSanitizeShadowNode, shadowNode, null);
      _sanitizeNode(shadowNode, fragment);
      if (_readNodeType(shadowNode) === NODE_TYPE.element) {
        const innerSr = getShadowRoot(shadowNode);
        if (_isDocumentFragment(innerSr)) {
          _sanitizeAttachedShadowRoots(innerSr);
          _sanitizeShadowDOM2(innerSr);
        }
      }
    }
    if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(fragment);
    _executeHooks(hooks.afterSanitizeShadowDOM, fragment, null);
  };
  const _sanitizeAttachedShadowRoots = function _sanitizeAttachedShadowRoots2(root) {
    const stack = [{
      node: root,
      shadow: null
    }];
    while (stack.length > 0) {
      const item = stack.pop();
      if (item.shadow) {
        _sanitizeShadowDOM2(item.shadow);
        continue;
      }
      const node = item.node;
      const isElement = _readNodeType(node) === NODE_TYPE.element;
      const childNodes = getChildNodes(node);
      if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push({
        node: childNodes[i],
        shadow: null
      });
      if (isElement) {
        const rootName = getNodeName ? getNodeName(node) : null;
        if (typeof rootName === "string" && transformCaseFunc(rootName) === "template") {
          const content = node.content;
          if (_isDocumentFragment(content)) stack.push({
            node: content,
            shadow: null
          });
        }
      }
      if (isElement) {
        const sr = getShadowRoot(node);
        if (_isDocumentFragment(sr)) stack.push({
          node: null,
          shadow: sr
        }, {
          node: sr,
          shadow: null
        });
      }
    }
  };
  const _sanitize = function _sanitize2(dirty) {
    let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
    let body = null;
    let importedNode = null;
    let currentNode = null;
    let returnNode = null;
    IS_EMPTY_INPUT = !dirty;
    if (IS_EMPTY_INPUT) dirty = "<!-->";
    if (typeof dirty !== "string" && !_isNode(dirty)) {
      dirty = stringifyValue(dirty);
      if (typeof dirty !== "string") throw typeErrorCreate("dirty is not a string, aborting");
    }
    if (!DOMPurify.isSupported) return dirty;
    if (SET_CONFIG) {
      ALLOWED_TAGS = SET_CONFIG_ALLOWED_TAGS;
      ALLOWED_ATTR = SET_CONFIG_ALLOWED_ATTR;
    } else _parseConfig(cfg);
    ACTIVE_CONFIG = CONFIG;
    DOMPurify.removed = [];
    const inPlace = IN_PLACE && typeof dirty !== "string" && _isNode(dirty);
    let inPlaceNodes = [];
    const outerVisited = IN_PLACE_VISITED;
    const outerReturns = IN_PLACE_RETURNS;
    if (inPlace) {
      _neutralizePatchLinkage(dirty);
      inPlaceNodes = _collectLiveNodes(dirty);
      const nn = _readNodeName(dirty);
      if (typeof nn === "string") {
        const tagName = transformCaseFunc(nn);
        if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
          _failClosed(dirty, inPlaceNodes);
          throw typeErrorCreate("root node is forbidden and cannot be sanitized in-place");
        }
      }
      if (_isClobbered(dirty)) {
        _failClosed(dirty, inPlaceNodes);
        throw typeErrorCreate("root node is clobbered and cannot be sanitized in-place");
      }
      IN_PLACE_VISITED = setCreate();
      IN_PLACE_RETURNS = mapCreate();
    } else if (_isNode(dirty)) {
      body = _initDocument("<!---->");
      const scratchDocument = body.ownerDocument;
      importedNode = scratchDocument.importNode(dirty, true);
      const isHtmlElement = importedNode.nodeType === NODE_TYPE.element && _readNamespaceURI(importedNode) === HTML_NAMESPACE;
      if (isHtmlElement && scratchDocument.body && importedNode.nodeName === "BODY") {
        scratchDocument.documentElement.replaceChild(importedNode, scratchDocument.body);
        body = importedNode;
      } else if (isHtmlElement && importedNode.nodeName === "HTML") {
        scratchDocument.replaceChild(importedNode, scratchDocument.documentElement);
        body = importedNode;
      } else body.appendChild(importedNode);
      _sanitizeAttachedShadowRoots(body);
    } else {
      if (!RETURN_DOM && !SAFE_FOR_TEMPLATES && !WHOLE_DOCUMENT && dirty.indexOf("<") === -1) return _signOutput(dirty);
      body = _initDocument(dirty);
      if (!body) return RETURN_DOM ? null : RETURN_TRUSTED_TYPE ? emptyHTML : "";
    }
    if (body && FORCE_BODY) _forceRemove(body.firstChild);
    const walkRoot = inPlace ? dirty : body;
    let mirrorObserver = null;
    try {
      if (inPlace) {
        mirrorObserver = _observeMirrorTargets(inPlaceNodes);
        _sanitizeAttachedShadowRoots(dirty);
      }
      const nodeIterator = _createNodeIterator(walkRoot);
      while (currentNode = nodeIterator.nextNode()) _sanitizeNode(currentNode, walkRoot);
      if (inPlace) _sanitizeUnvisitedNodes(dirty, inPlaceNodes);
    } catch (error) {
      if (inPlace) _failClosed(dirty, inPlaceNodes);
      throw error;
    } finally {
      if (mirrorObserver) _neutralizeMirrorCopies(mirrorObserver);
      IN_PLACE_VISITED = outerVisited;
      IN_PLACE_RETURNS = outerReturns;
    }
    if (inPlace) {
      if (_neutralizeDiscarded(dirty, inPlaceNodes)) throw typeErrorCreate("a node selected for removal could not be safely returned; refusing to sanitize in place");
      if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(dirty);
      return dirty;
    }
    if (RETURN_DOM) {
      if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(body);
      if (RETURN_DOM_FRAGMENT) {
        returnNode = createDocumentFragment.call(body.ownerDocument);
        while (body.firstChild) returnNode.appendChild(body.firstChild);
      } else returnNode = body;
      if (ALLOWED_ATTR.shadowroot || ALLOWED_ATTR.shadowrootmode) returnNode = importNode.call(originalDocument, returnNode, true);
      return returnNode;
    }
    if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(body);
    let serializedHTML = WHOLE_DOCUMENT ? body.outerHTML : body.innerHTML;
    if (WHOLE_DOCUMENT && ALLOWED_TAGS["!doctype"] && body.ownerDocument && body.ownerDocument.doctype && body.ownerDocument.doctype.name && regExpTest(DOCTYPE_NAME, body.ownerDocument.doctype.name)) serializedHTML = "<!DOCTYPE " + body.ownerDocument.doctype.name + ">\n" + serializedHTML;
    return _signOutput(serializedHTML);
  };
  DOMPurify.sanitize = function(dirty) {
    let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
    const outerConfig = ACTIVE_CONFIG;
    const outerTags = ALLOWED_TAGS;
    const outerAttr = ALLOWED_ATTR;
    const outerRemoved = DOMPurify.removed;
    ACTIVE_CONFIG = null;
    try {
      return _sanitize(dirty, cfg);
    } finally {
      ACTIVE_CONFIG = outerConfig;
      if (outerConfig) {
        if (!SET_CONFIG) _parseConfig(outerConfig);
        ALLOWED_TAGS = outerTags;
        ALLOWED_ATTR = outerAttr;
        DOMPurify.removed = outerRemoved;
      }
    }
  };
  DOMPurify.setConfig = function() {
    let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
    _parseConfig(cfg);
    SET_CONFIG = true;
    SET_CONFIG_ALLOWED_TAGS = ALLOWED_TAGS;
    SET_CONFIG_ALLOWED_ATTR = ALLOWED_ATTR;
  };
  DOMPurify.clearConfig = function() {
    CONFIG = null;
    SET_CONFIG = false;
    SET_CONFIG_ALLOWED_TAGS = null;
    SET_CONFIG_ALLOWED_ATTR = null;
    trustedTypesPolicy = defaultTrustedTypesPolicy;
    emptyHTML = "";
  };
  DOMPurify.isValidAttribute = function(tag, attr, value) {
    if (!CONFIG) _parseConfig({});
    const lcTag = transformCaseFunc(tag);
    const lcName = transformCaseFunc(attr);
    if (typeof value === "string" && (_isUnsafeAttributeValue(attr, value) || !ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value))) return false;
    return _isValidAttribute(lcTag, lcName, value);
  };
  DOMPurify.addHook = function(entryPoint, hookFunction) {
    if (typeof hookFunction !== "function") return;
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    arrayPush(hooks[entryPoint], hookFunction);
  };
  DOMPurify.removeHook = function(entryPoint, hookFunction) {
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    if (hookFunction !== void 0) {
      const index = arrayLastIndexOf(hooks[entryPoint], hookFunction);
      return index === -1 ? void 0 : arraySplice(hooks[entryPoint], index, 1)[0];
    }
    return arrayPop(hooks[entryPoint]);
  };
  DOMPurify.removeHooks = function(entryPoint) {
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    hooks[entryPoint] = [];
  };
  DOMPurify.removeAllHooks = function() {
    hooks = _createHooksMap();
  };
  return DOMPurify;
}
var purify_default = createDOMPurify();

// src/panel.js
var PAGE_SIZE = 80;
var DANGEROUS_ATTACHMENT = /\.(?:html?|xhtml|svg|xml|js|mjs|cjs|exe|msi|bat|cmd|ps1|psm1|vbs|vbe|scr|jar|lnk|reg|hta|apk|dmg|pkg|docm|xlsm|pptm|url|website)$/i;
var SAFE_DATA_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp|bmp);/i;
var isSafeLink = (value) => {
  const text2 = String(value || "").trim();
  if (!text2) {
    return true;
  }
  if (text2.startsWith("assets/")) {
    return isSafeAssetPath(text2);
  }
  if (text2.startsWith("#") || text2.startsWith("/")) {
    return true;
  }
  return /^(?:https?:|mailto:|tel:)/i.test(text2);
};
var isSafeAssetPath = (value) => {
  const text2 = String(value || "");
  return text2.startsWith("assets/") && !text2.includes("..") && !text2.includes("\\");
};
var sanitizeRenderedBody = (root, allowRemoteImages) => {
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
        const allowed = value.startsWith("assets/") || SAFE_DATA_IMAGE.test(value) || allowRemoteImages && /^https?:/i.test(value);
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
    if (element.tagName === "IMG" && !element.getAttribute("src")) {
      element.remove();
    }
  });
};
var buildFrameDocument = (bodyHtml, allowRemoteImages) => {
  const rootStyle = getComputedStyle(document.documentElement);
  const bodyStyle = getComputedStyle(document.body);
  const color = bodyStyle.color || "#1f2329";
  const background = bodyStyle.backgroundColor && bodyStyle.backgroundColor !== "rgba(0, 0, 0, 0)" ? bodyStyle.backgroundColor : "transparent";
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
var folderLabel = (folder) => {
  const value = String(folder || "").toUpperCase();
  if (value === "INBOX") {
    return "\u6536\u4EF6\u7BB1";
  }
  if (value === "SENT MAIL" || value === "SENT" || value === "SENT MESSAGES") {
    return "\u5DF2\u53D1\u9001";
  }
  if (value === "DRAFTS") {
    return "\u8349\u7A3F";
  }
  if (value === "TRASH" || value === "DELETED MESSAGES") {
    return "\u5DF2\u5220\u9664";
  }
  if (value === "JUNK" || value === "SPAM") {
    return "\u5783\u573E\u90AE\u4EF6";
  }
  return folder;
};
var senderName = (from) => {
  const text2 = String(from || "").trim();
  if (!text2) {
    return "";
  }
  const match2 = text2.match(/^"?([^"<]+?)"?\s*<[^>]+>$/);
  return (match2 ? match2[1] : text2).trim();
};
var senderChar = (from) => {
  const name = senderName(from) || String(from || "").trim();
  const chars = Array.from(name.replace(/^["']|["']$/g, "").trim());
  return (chars[0] || "?").toUpperCase();
};
var InboxPanel = class {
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
      <span>\u90AE\u4EF6</span>
    </div>
    <div class="mi-head-actions">
      <button class="mi-icon-btn mi-sync" title="\u7ACB\u5373\u540C\u6B65"><svg><use xlink:href="#iconRefresh"></use></svg></button>
      <button class="mi-icon-btn mi-settings" title="\u63D2\u4EF6\u8BBE\u7F6E"><svg><use xlink:href="#iconSettings"></use></svg></button>
    </div>
  </div>
  <div class="mi-folders"></div>
  <div class="mi-account"></div>
</div>
<div class="mi-main">
  <div class="mi-toolbar">
    <div class="mi-search-wrap">
      <svg class="mi-search-icon"><use xlink:href="#iconSearch"></use></svg>
      <input class="mi-search" type="text" placeholder="\u641C\u7D22\u53D1\u4EF6\u4EBA\u3001\u4E3B\u9898\u2026" />
    </div>
    <label class="mi-chip" title="\u53EA\u770B\u672A\u8BFB"><input type="checkbox" class="mi-unread-only" /><span>\u672A\u8BFB</span></label>
    <div class="mi-toolbar-actions">
      <button class="b3-button b3-button--text mi-read-all" title="\u628A\u5F53\u524D\u5217\u8868\u4E2D\u7684\u672A\u8BFB\u90AE\u4EF6\u6807\u8BB0\u4E3A\u5DF2\u8BFB">\u5168\u90E8\u5DF2\u8BFB</button>
      <button class="mi-compose" title="\u5199\u65B0\u90AE\u4EF6"><svg><use xlink:href="#iconSend"></use></svg><span>\u5199\u4FE1</span></button>
      <button class="mi-icon-btn mi-contacts" title="\u7BA1\u7406\u8054\u7CFB\u4EBA\u548C\u5E38\u7528\u8054\u7CFB\u4EBA"><svg><use xlink:href="#iconUsers"></use></svg></button>
    </div>
    <span class="mi-status"></span>
  </div>
  <div class="mi-list" tabindex="0"></div>
</div>
<div class="mi-preview">
  <div class="mi-preview-empty">
    <span class="mi-preview-empty-icon"><svg><use xlink:href="#iconMailInbox"></use></svg></span>
    <span>\u9009\u62E9\u4E00\u5C01\u90AE\u4EF6\u67E5\u770B\u5185\u5BB9</span>
  </div>
  <div class="mi-preview-content" hidden>
    <div class="mi-preview-head">
      <div class="mi-preview-title-row">
        <h2 class="mi-preview-subject"></h2>
        <button class="mi-star" title="\u661F\u6807">\u2606</button>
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
        <button class="b3-button b3-button--outline mi-reply"><svg><use xlink:href="#iconSend"></use></svg><span>\u56DE\u590D</span></button>
        <button class="b3-button b3-button--outline mi-reply-all"><svg><use xlink:href="#iconUsers"></use></svg><span>\u56DE\u590D\u5168\u90E8</span></button>
        <button class="b3-button b3-button--outline mi-open"><svg><use xlink:href="#iconOpen"></use></svg><span>\u5728\u601D\u6E90\u4E2D\u6253\u5F00</span></button>
        <button class="b3-button b3-button--outline mi-refetch" title="\u6309\u6700\u65B0\u89C4\u5219\u91CD\u65B0\u89E3\u6790\u8FD9\u5C01\u90AE\u4EF6\u7684\u6B63\u6587"><svg><use xlink:href="#iconRefresh"></use></svg><span>\u91CD\u65B0\u89E3\u6790</span></button>
        <button class="b3-button b3-button--outline mi-delete" title="\u5220\u9664\u8FD9\u5C01\u90AE\u4EF6\uFF08\u540C\u65F6\u5220\u9664 QQ \u90AE\u7BB1\u91CC\u7684\u90AE\u4EF6\uFF09"><svg><use xlink:href="#iconTrashcan"></use></svg><span>\u5220\u9664</span></button>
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
          result.catch((error) => (0, import_siyuan2.showMessage)(`\u6253\u5F00\u8BBE\u7F6E\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error"));
        }
      } catch (error) {
        (0, import_siyuan2.showMessage)(`\u6253\u5F00\u8BBE\u7F6E\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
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
        (0, import_siyuan2.showMessage)(`\u6253\u5F00\u5199\u4FE1\u7A97\u53E3\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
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
          (0, import_siyuan2.showMessage)(`\u6253\u5F00\u5199\u4FE1\u7A97\u53E3\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
        }
      } else if (event.ctrlKey && event.altKey && event.key.toLowerCase() === "r") {
        event.preventDefault();
        try {
          this.openCompose("reply");
        } catch (error) {
          (0, import_siyuan2.showMessage)(`\u6253\u5F00\u56DE\u590D\u7A97\u53E3\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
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
        (0, import_siyuan2.showMessage)(`\u6253\u5F00\u56DE\u590D\u7A97\u53E3\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
      }
    });
    this.replyAllEl.addEventListener("click", () => {
      try {
        this.openCompose("replyAll");
      } catch (error) {
        (0, import_siyuan2.showMessage)(`\u6253\u5F00\u56DE\u590D\u5168\u90E8\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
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
      this.statusText = `\u540C\u6B65\u5931\u8D25\uFF1A${event.message}`;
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
    this.accountEl.textContent = configured ? `${settings.account} \xB7 \u6BCF ${settings.intervalMinutes} \u5206\u949F \xB7 ${this.records.length} \u5C01` : "\u672A\u914D\u7F6E\u90AE\u7BB1";
    this.accountEl.title = configured ? `\u540C\u6B65\u6587\u4EF6\u5939\uFF1A${settings.folders.join(", ")}` : "\u8BF7\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u914D\u7F6E";
  }
  renderStatus(isError = false) {
    const status = this.engine.getStatus();
    let text2 = "";
    if (status.running) {
      const progress = status.progress || {};
      const total = progress.total ? ` ${progress.current}/${progress.total}` : "";
      text2 = `${progress.folder || ""}${total} ${progress.message || "\u540C\u6B65\u4E2D"}`.trim();
    } else if (this.statusText) {
      text2 = this.statusText;
    } else if (status.syncedAt) {
      text2 = `\u4E0A\u6B21\u540C\u6B65 ${formatDate(new Date(status.syncedAt))}`;
    } else if (!status.configured) {
      text2 = "\u672A\u914D\u7F6E";
    }
    this.statusEl.textContent = text2;
    this.statusEl.classList.toggle("mi-status--error", Boolean(isError || status.lastError));
    if (status.lastError && !status.running) {
      this.statusEl.title = status.lastError;
    } else {
      this.statusEl.removeAttribute("title");
    }
  }
  renderFolders() {
    const folders = this.folders.length ? this.folders : this.plugin.settings.folders.map((raw) => ({ rawName: raw, name: folderLabel(raw) }));
    const counts = /* @__PURE__ */ new Map();
    let totalUnread = 0;
    for (const record of this.records) {
      if (record.unread) {
        totalUnread += 1;
        counts.set(record.folder, (counts.get(record.folder) || 0) + 1);
      }
    }
    const items = [
      { rawName: "__all__", name: "\u5168\u90E8\u90AE\u4EF6", count: totalUnread },
      ...folders.filter((item) => item.selectable !== false).map((item) => ({
        rawName: item.rawName,
        name: item.rawName.toUpperCase() === "INBOX" ? "\u6536\u4EF6\u7BB1" : folderLabel(item.name),
        count: counts.get(item.rawName) || 0
      }))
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
      this.readAllEl.textContent = unreadCount ? `\u5168\u90E8\u5DF2\u8BFB (${unreadCount})` : "\u5168\u90E8\u5DF2\u8BFB";
    }
    if (!items.length) {
      const configured = this.plugin.settings.account && this.plugin.getAuthSecret();
      if (configured && !this.records.length && this.engine.hasCursor && this.engine.hasCursor()) {
        this.listEl.innerHTML = `<div class="mi-empty">\u5F53\u524D\u76EE\u6807\u7B14\u8BB0\u672C\u6CA1\u6709\u90AE\u4EF6\uFF0C\u4F46\u540C\u6B65\u6E38\u6807\u4ECD\u6307\u5411\u65E7\u8FDB\u5EA6\u3002<br>\u53EF\u80FD\u66F4\u6362\u6216\u5220\u9664\u4E86\u539F\u6765\u7684\u76EE\u6807\u7B14\u8BB0\u672C\u3002<br><button class="b3-button b3-button--outline mi-reset-sync">\u91CD\u7F6E\u6E38\u6807\u5E76\u91CD\u65B0\u540C\u6B65</button></div>`;
        const button = this.listEl.querySelector(".mi-reset-sync");
        if (button) {
          button.addEventListener("click", async () => {
            if (!window.confirm("\u5C06\u6E05\u7A7A\u540C\u6B65\u6E38\u6807\u5E76\u91CD\u65B0\u62C9\u53D6\u90AE\u4EF6\u5230\u5F53\u524D\u76EE\u6807\u7B14\u8BB0\u672C\u3002\n\n\u5DF2\u6709\u6587\u6863\u4E0D\u4F1A\u5220\u9664\uFF0C\u65E7\u7B14\u8BB0\u672C\u91CC\u7684\u90AE\u4EF6\u4E5F\u4E0D\u4F1A\u81EA\u52A8\u79FB\u52A8\u3002\u7EE7\u7EED\uFF1F")) {
              return;
            }
            await this.plugin.resetSyncState();
            const result = await this.engine.requestSync("manual-reset");
            if (!result.ok) {
              (0, import_siyuan2.showMessage)(`\u540C\u6B65\u5931\u8D25\uFF1A${result.message}`, 6e3, "error");
            }
            this.refresh();
          });
        }
        return;
      }
      this.listEl.innerHTML = `<div class="mi-empty">${configured ? "\u6CA1\u6709\u7B26\u5408\u6761\u4EF6\u7684\u90AE\u4EF6" : "\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u914D\u7F6E QQ \u90AE\u7BB1\u548C\u6388\u6743\u7801"}</div>`;
      return;
    }
    const visible = items.slice(0, this.visible);
    this.listEl.innerHTML = visible.map((record) => `
<div class="mi-item${record.unread ? " mi-item--unread" : ""}${record.id === this.selectedId ? " mi-item--active" : ""}" data-id="${record.id}">
  <div class="mi-avatar">${escapeHtml(senderChar(record.from))}</div>
  <div class="mi-item-main">
    <div class="mi-item-top">
      <span class="mi-from">${escapeHtml(senderName(record.from) || record.from || "\uFF08\u672A\u77E5\u53D1\u4EF6\u4EBA\uFF09")}</span>
      <span class="mi-date">${escapeHtml(shortDate(record.date))}</span>
    </div>
    <div class="mi-item-bottom">
      <span class="mi-subject">${escapeHtml(record.subject || "\uFF08\u65E0\u4E3B\u9898\uFF09")}</span>
      ${record.hasAttachment ? '<span class="mi-clip" title="\u542B\u9644\u4EF6">\u{1F4CE}</span>' : ""}
    </div>
  </div>
  <button class="mi-star-row${record.starred ? " mi-star-row--on" : ""}" title="\u661F\u6807">${record.starred ? "\u2605" : "\u2606"}</button>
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
      this.plugin.log(`\u6807\u8BB0\u5DF2\u8BFB\u5931\u8D25\uFF1A${toErrorText(error)}`);
    }
  }
  async markAllRead() {
    const targets = this.filtered.filter((record) => record.unread);
    if (!targets.length) {
      (0, import_siyuan2.showMessage)("\u5F53\u524D\u5217\u8868\u6CA1\u6709\u672A\u8BFB\u90AE\u4EF6", 4e3, "info");
      return;
    }
    if (targets.length > 20 && !window.confirm(`\u786E\u5B9A\u628A\u5F53\u524D\u5217\u8868\u4E2D\u7684 ${targets.length} \u5C01\u672A\u8BFB\u90AE\u4EF6\u6807\u8BB0\u4E3A\u5DF2\u8BFB\u5417\uFF1F`)) {
      return;
    }
    const chunkSize = 100;
    let done = 0;
    try {
      for (let index = 0; index < targets.length; index += chunkSize) {
        const chunk = targets.slice(index, index + chunkSize);
        await batchSetBlockAttrs(chunk.map((record) => ({
          id: record.id,
          attrs: { "custom-mail-unread": "0" }
        })));
        done += chunk.length;
      }
      this.engine.setRecordsRead(targets.slice(0, done).map((record) => record.id));
      (0, import_siyuan2.showMessage)(`\u5DF2\u6807\u8BB0 ${done} \u5C01\u4E3A\u5DF2\u8BFB`, 4e3, "info");
    } catch (error) {
      if (done) {
        this.engine.setRecordsRead(targets.slice(0, done).map((record) => record.id));
      }
      (0, import_siyuan2.showMessage)(`\u6807\u8BB0\u5DF2\u8BFB\u5931\u8D25\uFF1A${toErrorText(error)}${done ? `\uFF08\u5DF2\u5B8C\u6210 ${done} \u5C01\uFF09` : ""}`, 6e3, "error");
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
      this.plugin.log(`\u661F\u6807\u5931\u8D25\uFF1A${toErrorText(error)}`);
    }
  }
  showEmptyPreview() {
    this.emptyEl.hidden = false;
    this.contentEl.hidden = true;
    this.bodyEl.innerHTML = "";
    this.attachEl.innerHTML = "";
  }
  renderPreviewHeader(record) {
    this.subjectEl.textContent = record.subject || "\uFF08\u65E0\u4E3B\u9898\uFF09";
    this.previewAvatarEl.textContent = senderChar(record.from);
    this.previewFromEl.textContent = record.from || "\uFF08\u672A\u77E5\u53D1\u4EF6\u4EBA\uFF09";
    const extras = [
      record.to ? `\u6536\u4EF6\u4EBA\uFF1A${record.to}` : "",
      record.cc ? `\u6284\u9001\uFF1A${record.cc}` : "",
      `\u6587\u4EF6\u5939\uFF1A${record.folderName || folderLabel(record.folder)}`
    ].filter(Boolean);
    this.previewToEl.textContent = extras.join("  \xB7  ");
    this.previewDateEl.textContent = record.date ? formatDate(record.date) : "";
    this.renderAuth(record.auth);
    this.starEl.textContent = record.starred ? "\u2605" : "\u2606";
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
      "\u5C06\u91CD\u65B0\u4ECE\u90AE\u7BB1\u62C9\u53D6\u8FD9\u5C01\u90AE\u4EF6\uFF0C\u5E76\u6309\u6700\u65B0\u89C4\u5219\u91CD\u5199\u6587\u6863\u6B63\u6587\u3002\n\n\u4F60\u5728\u8BE5\u6587\u6863\u91CC\u505A\u7684\u4FEE\u6539\u4F1A\u88AB\u8986\u76D6\uFF1B\u5185\u5D4C\u56FE\u7247\u53EF\u80FD\u91CD\u65B0\u4E0A\u4F20\u4E00\u4EFD\u3002\n\n\u7EE7\u7EED\uFF1F"
    );
    if (!confirmed) {
      return;
    }
    const button = this.refetchEl;
    button.disabled = true;
    (0, import_siyuan2.showMessage)("\u6B63\u5728\u91CD\u65B0\u89E3\u6790\u2026", 3e3, "info");
    try {
      await this.engine.refetchMessage(record);
      (0, import_siyuan2.showMessage)("\u6B63\u6587\u5DF2\u91CD\u65B0\u89E3\u6790", 4e3, "info");
      await this.renderPreview();
    } catch (error) {
      (0, import_siyuan2.showMessage)(`\u91CD\u65B0\u89E3\u6790\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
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
  <div class="mi-delete-head">\u5220\u9664\u90AE\u4EF6</div>
  <div class="mi-delete-body">
    <div class="mi-delete-subject">${escapeHtml(record.subject || "\uFF08\u65E0\u4E3B\u9898\uFF09")}</div>
    <label class="mi-delete-option">
      <input type="radio" name="mi-delete-mode" value="trash" checked />
      <span class="mi-delete-option-text"><b>\u79FB\u5230\u300C\u5DF2\u5220\u9664\u300D</b><small>\u53EF\u4EE5\u5728 QQ \u90AE\u7BB1\u91CC\u6062\u590D</small></span>
    </label>
    <label class="mi-delete-option">
      <input type="radio" name="mi-delete-mode" value="permanent" />
      <span class="mi-delete-option-text"><b>\u5F7B\u5E95\u5220\u9664</b><small>\u76F4\u63A5\u4ECE QQ \u670D\u52A1\u5668\u5220\u9664\uFF0C\u4E0D\u53EF\u6062\u590D</small></span>
    </label>
    <label class="mi-delete-local">
      <input type="checkbox" class="mi-delete-local-check" checked />
      <span>\u540C\u65F6\u5220\u9664\u601D\u6E90\u91CC\u7684\u8FD9\u5C01\u90AE\u4EF6\u6587\u6863</span>
    </label>
    <div class="mi-delete-status"></div>
  </div>
  <div class="mi-delete-actions">
    <button class="b3-button b3-button--cancel mi-delete-cancel">\u53D6\u6D88</button>
    <button class="b3-button mi-delete-confirm">\u79FB\u5230\u5DF2\u5220\u9664</button>
  </div>
</div>`;
    document.body.append(overlay);
    this.deleteOverlay = overlay;
    const statusEl = overlay.querySelector(".mi-delete-status");
    const confirmButton = overlay.querySelector(".mi-delete-confirm");
    const cancelButton = overlay.querySelector(".mi-delete-cancel");
    const localCheck = overlay.querySelector(".mi-delete-local-check");
    const modeInputs = Array.from(overlay.querySelectorAll('input[name="mi-delete-mode"]'));
    const setStatus = (text2, isError = false) => {
      statusEl.textContent = text2;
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
      confirmButton.textContent = permanent ? "\u5F7B\u5E95\u5220\u9664" : "\u79FB\u5230\u5DF2\u5220\u9664";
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
      setStatus(permanent ? "\u6B63\u5728\u5F7B\u5E95\u5220\u9664\u2026" : "\u6B63\u5728\u79FB\u5230\u5DF2\u5220\u9664\u2026");
      let result = null;
      try {
        result = await this.engine.deleteMessage(record, { permanent });
      } catch (error) {
        setStatus(`\u5220\u9664\u5931\u8D25\uFF1A${toErrorText(error)}`, true);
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
          (0, import_siyuan2.showMessage)(`\u670D\u52A1\u5668\u90AE\u4EF6\u5DF2\u5220\u9664\uFF0C\u4F46\u672C\u5730\u6587\u6863\u5220\u9664\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
          return;
        }
      }
      close();
      (0, import_siyuan2.showMessage)(
        result.mode === "permanent" ? "\u90AE\u4EF6\u5DF2\u5F7B\u5E95\u5220\u9664" : `\u90AE\u4EF6\u5DF2\u79FB\u5230\u300C${result.trash || "\u5DF2\u5220\u9664"}\u300D`,
        4e3,
        "info"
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
      this.authEl.textContent = "\u90AE\u4EF6\u8BA4\u8BC1\uFF1A\u672A\u63D0\u4F9B SPF/DKIM/DMARC \u7ED3\u679C";
      this.authEl.className = "mi-preview-auth mi-auth--unknown";
      return;
    }
    const label = (value) => {
      const text2 = String(value || "").toLowerCase();
      if (!text2) {
        return "\u672A\u63D0\u4F9B";
      }
      if (text2 === "pass") {
        return "\u901A\u8FC7";
      }
      if (["fail", "softfail", "permerror"].includes(text2)) {
        return "\u672A\u901A\u8FC7";
      }
      return text2;
    };
    const failed = [spf, dkim, dmarc].some((value) => ["fail", "softfail", "permerror"].includes(String(value).toLowerCase()));
    const passed = [spf, dkim, dmarc].filter((value) => String(value).toLowerCase() === "pass").length;
    this.authEl.textContent = `\u90AE\u4EF6\u8BA4\u8BC1\uFF1ASPF ${label(spf)} \xB7 DKIM ${label(dkim)} \xB7 DMARC ${label(dmarc)}`;
    this.authEl.className = `mi-preview-auth ${failed ? "mi-auth--fail" : passed ? "mi-auth--pass" : "mi-auth--unknown"}`;
  }
  renderAttachments(record) {
    const attachments = Array.isArray(record.attachments) ? record.attachments : [];
    if (!attachments.length) {
      this.attachEl.innerHTML = "";
      return;
    }
    this.attachEl.innerHTML = `
<div class="mi-attach-title">\u9644\u4EF6\uFF08${attachments.length}\uFF09</div>
${attachments.map((item) => {
      const size = formatBytes(item.size || 0);
      if (!item.path) {
        return `<div class="mi-attach mi-attach--missing">${escapeHtml(item.name)} <span>${size}\uFF0C\u672A\u4FDD\u5B58</span></div>`;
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
      (0, import_siyuan2.showMessage)("\u9644\u4EF6\u8DEF\u5F84\u4E0D\u5408\u6CD5\uFF0C\u5DF2\u963B\u6B62\u6253\u5F00\u3002", 6e3, "error");
      return;
    }
    if (DANGEROUS_ATTACHMENT.test(path) || DANGEROUS_ATTACHMENT.test(name)) {
      (0, import_siyuan2.showMessage)("\u51FA\u4E8E\u5B89\u5168\u8003\u8651\uFF0C\u4E0D\u5728\u601D\u6E90\u5185\u76F4\u63A5\u6253\u5F00\u8BE5\u7C7B\u578B\u7684\u9644\u4EF6\u3002", 6e3, "error");
      return;
    }
    (0, import_siyuan2.openTab)({ app: this.plugin.app, asset: { path } });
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
        if (!window.confirm(`\u5373\u5C06\u6253\u5F00\u5916\u90E8\u94FE\u63A5\uFF1A
${host}

${href}

\u786E\u5B9A\u7EE7\u7EED\uFF1F`)) {
          return;
        }
        window.open(href, "_blank", "noopener,noreferrer");
        return;
      }
      if (/^mailto:/i.test(href)) {
        if (!window.confirm(`\u5373\u5C06\u6253\u5F00\u90AE\u4EF6\u94FE\u63A5\uFF1A
${href}

\u786E\u5B9A\u7EE7\u7EED\uFF1F`)) {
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
    this.bodyEl.innerHTML = '<div class="mi-loading">\u52A0\u8F7D\u6B63\u6587\u2026</div>';
    try {
      const kramdown = stripEmptyTableBlocks(stripKramdownIal(await getKramdown(record.id)));
      if (token !== this.previewToken) {
        return;
      }
      const lute = window.Lute && typeof window.Lute.New === "function" ? window.Lute.New() : null;
      let html2 = "";
      if (lute && typeof lute.Md2HTML === "function") {
        if (typeof lute.SetSanitize === "function") {
          lute.SetSanitize(true);
        }
        html2 = lute.Md2HTML(kramdown || "\uFF08\u6B63\u6587\u4E3A\u7A7A\uFF09");
      } else {
        html2 = `<pre>${escapeHtml(kramdown)}</pre>`;
      }
      try {
        const purifier = typeof purify_default === "function" ? purify_default(window) : purify_default;
        if (purifier && typeof purifier.sanitize === "function") {
          html2 = purifier.sanitize(html2, {
            FORBID_TAGS: ["style", "form", "iframe", "object", "embed", "base", "link", "meta"],
            FORBID_ATTR: ["srcdoc", "srcset"],
            ALLOW_DATA_ATTR: false
          });
        }
      } catch (error) {
        this.plugin.log(`DOMPurify \u6E05\u6D17\u5931\u8D25\uFF1A${toErrorText(error)}`);
      }
      const parsed = new DOMParser().parseFromString(html2, "text/html");
      sanitizeRenderedBody(parsed.body, Boolean(this.plugin.settings.loadRemoteImages));
      this.renderSafeHtml(parsed.body.innerHTML);
    } catch (error) {
      if (token === this.previewToken) {
        this.bodyEl.innerHTML = `<div class="mi-error">\u6B63\u6587\u52A0\u8F7D\u5931\u8D25\uFF1A${escapeHtml(toErrorText(error))}</div>`;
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
    const record = preset ? null : mode === "new" ? null : sourceRecord || this.records.find((item) => item.id === this.selectedId);
    if (!preset && mode !== "new" && !record) {
      (0, import_siyuan2.showMessage)("\u8BF7\u5148\u9009\u62E9\u4E00\u5C01\u90AE\u4EF6", 4e3, "info");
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
      (0, import_siyuan2.openTab)({ app: this.plugin.app, doc: { id } });
    } catch (error) {
      this.plugin.log(`\u6253\u5F00\u6587\u6863\u5931\u8D25\uFF1A${toErrorText(error)}`);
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
      this.statusText = `\u540C\u6B65\u5931\u8D25\uFF1A${result.message}`;
      this.renderStatus(true);
    }
    this.refresh();
  }
};

// src/compose.js
var import_siyuan3 = require("siyuan");
var extractEmails = (value) => String(value || "").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
var uniqueEmails = (list, exclude) => {
  const blocked = String(exclude || "").toLowerCase();
  const seen = /* @__PURE__ */ new Set();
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
var replySubject = (subject) => {
  const text2 = String(subject || "").trim() || "\uFF08\u65E0\u4E3B\u9898\uFF09";
  return /^re:/i.test(text2) ? text2 : `Re: ${text2}`;
};
var ComposeWindow = class {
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
        const target = fromEmails.find((email) => email.toLowerCase() !== self.toLowerCase()) || toEmails.find((email) => email.toLowerCase() !== self.toLowerCase()) || fromEmails[0] || "";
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
    const modeTitle = mode === "draft" ? "\u53D1\u9001\u6587\u6863" : mode === "new" ? "\u5199\u90AE\u4EF6" : mode === "replyAll" ? "\u56DE\u590D\u5168\u90E8" : "\u56DE\u590D";
    const overlay = document.createElement("div");
    overlay.className = "mi-compose-overlay";
    overlay.innerHTML = `
<div class="mi-compose-dialog" role="dialog" aria-modal="true">
  <header class="mi-compose-head">
    <div class="mi-compose-heading">
      <span class="mi-compose-kicker">\u90AE\u4EF6</span>
      <h3 class="mi-compose-title">${modeTitle}</h3>
    </div>
    <button type="button" class="mi-icon-btn mi-c-close" title="\u5173\u95ED"><svg><use xlink:href="#iconClose"></use></svg></button>
  </header>
  <div class="mi-compose-body">
    <div class="mi-compose-field">
      <span class="mi-compose-label">\u6536\u4EF6\u4EBA</span>
      <div class="mi-compose-input-wrap">
        <input class="mi-c-to" type="text" placeholder="a@example.com, b@example.com" />
        <div class="mi-c-suggest mi-c-suggest-to" hidden></div>
      </div>
    </div>
    <div class="mi-compose-field">
      <span class="mi-compose-label">\u6284\u9001</span>
      <div class="mi-compose-input-wrap">
        <input class="mi-c-cc" type="text" placeholder="\u53EF\u9009" />
        <div class="mi-c-suggest mi-c-suggest-cc" hidden></div>
      </div>
    </div>
    <div class="mi-compose-field">
      <span class="mi-compose-label">\u4E3B\u9898</span>
      <div class="mi-compose-input-wrap">
        <input class="mi-c-subject" type="text" placeholder="\u90AE\u4EF6\u4E3B\u9898" />
      </div>
    </div>
    <div class="mi-compose-field mi-compose-field--text">
      <span class="mi-compose-label">\u6B63\u6587</span>
      <div class="mi-compose-input-wrap">
        <textarea class="mi-c-text" spellcheck="false" placeholder="\u5199\u70B9\u4EC0\u4E48\u2026"></textarea>
      </div>
    </div>
    <div class="mi-compose-attach">
      <label class="mi-compose-attach-btn">
        <svg><use xlink:href="#iconPaperclip"></use></svg><span>\u6DFB\u52A0\u9644\u4EF6</span>
        <input class="mi-c-file-input" type="file" multiple />
      </label>
      <button type="button" class="mi-compose-attach-btn mi-c-contacts">
        <svg><use xlink:href="#iconUsers"></use></svg><span>\u8054\u7CFB\u4EBA</span>
      </button>
      <span class="mi-compose-attach-hint">\u6700\u591A 10 \u4E2A\uFF0C\u603B\u5927\u5C0F ${this.plugin.settings.maxAttachmentMB || 20} MB \u4EE5\u5185</span>
    </div>
    <div class="mi-c-files"></div>
    <div class="mi-compose-status"></div>
  </div>
  <footer class="mi-compose-actions">
    <button type="button" class="b3-button b3-button--cancel mi-c-cancel">\u53D6\u6D88</button>
    <button type="button" class="mi-c-send">\u53D1\u9001</button>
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
    const setStatus = (text2, isError = false) => {
      statusEl.textContent = text2;
      statusEl.classList.toggle("mi-compose-status--error", Boolean(isError));
    };
    const renderFiles = () => {
      filesBox.innerHTML = files.map((file, index) => `
<span class="mi-file-chip">
  <span class="mi-file-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
  <span class="mi-file-size">${formatBytes(file.bytes.byteLength)}</span>
  <button type="button" class="mi-file-remove" data-index="${index}" title="\u79FB\u9664">\xD7</button>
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
          setStatus(`\u9644\u4EF6\u603B\u5927\u5C0F\u8D85\u8FC7 ${this.plugin.settings.maxAttachmentMB} MB \u4E0A\u9650`, true);
          continue;
        }
        if (files.length >= 10) {
          setStatus("\u6700\u591A\u6DFB\u52A0 10 \u4E2A\u9644\u4EF6", true);
          break;
        }
        try {
          files.push({
            name: file.name,
            type: file.type || "application/octet-stream",
            bytes: new Uint8Array(await file.arrayBuffer())
          });
        } catch (error) {
          setStatus(`\u8BFB\u53D6\u9644\u4EF6\u5931\u8D25\uFF1A${toErrorText(error)}`, true);
        }
      }
      renderFiles();
    });
    if (record) {
      setStatus("\u52A0\u8F7D\u539F\u6587\u2026");
      void (async () => {
        try {
          const kramdown = stripKramdownIal(await getKramdown(record.id));
          if (!overlay.isConnected) {
            return;
          }
          const quoted = await this.quoteKramdown(kramdown);
          const header = `-------- \u539F\u59CB\u90AE\u4EF6 --------
\u53D1\u4EF6\u4EBA\uFF1A${record.from}
\u65F6\u95F4\uFF1A${formatDate(record.date)}
`;
          textInput.value = `


${header}${quoted}`;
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
        setStatus("\u8BF7\u586B\u5199\u81F3\u5C11\u4E00\u4E2A\u6709\u6548\u6536\u4EF6\u4EBA", true);
        toInput.focus();
        return;
      }
      if (ccInput.value.trim() && !ccAddresses.length) {
        setStatus("\u6284\u9001\u5730\u5740\u683C\u5F0F\u4E0D\u6B63\u786E", true);
        ccInput.focus();
        return;
      }
      const totalBytes = files.reduce((sum, item) => sum + item.bytes.byteLength, 0);
      if (totalBytes > maxBytes) {
        setStatus(`\u9644\u4EF6\u603B\u5927\u5C0F\u8D85\u8FC7 ${this.plugin.settings.maxAttachmentMB} MB \u4E0A\u9650`, true);
        return;
      }
      sendButton.disabled = true;
      setStatus("\u53D1\u9001\u4E2D\u2026");
      const onSent = this.onSent;
      try {
        await this.plugin.engine.sendMail({
          to: toAddresses,
          cc: ccAddresses,
          subject: subjectInput.value.trim(),
          text: textInput.value,
          attachments: files.slice(),
          inReplyTo,
          references
        });
        await this.plugin.rememberContacts([...toAddresses, ...ccAddresses]);
        setStatus("\u5DF2\u53D1\u9001");
        (0, import_siyuan3.showMessage)("\u90AE\u4EF6\u5DF2\u53D1\u9001", 4e3, "info");
        close();
        if (typeof onSent === "function") {
          onSent();
        }
      } catch (error) {
        setStatus(`\u53D1\u9001\u5931\u8D25\uFF1A${toErrorText(error)}`, true);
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
  <span class="mi-c-suggest-star">${contact.favorite ? "\u2605" : ""}</span>
  <span class="mi-c-suggest-name">${escapeHtml(contact.name || contact.email)}</span>
  ${contact.name ? `<span class="mi-c-suggest-mail">${escapeHtml(contact.email)}</span>` : ""}
  <span class="mi-c-suggest-meta">${contact.count ? `${contact.count} \u6B21` : ""}</span>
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
  <div class="mi-contacts-title">\u8054\u7CFB\u4EBA<button class="b3-button b3-button--text mi-contacts-close" title="\u5173\u95ED">\xD7</button></div>
  <div class="mi-contacts-body">
    <input class="b3-text-field mi-contacts-search" type="text" placeholder="\u641C\u7D22\u59D3\u540D\u6216\u90AE\u7BB1\u2026" />
    <div class="mi-contacts-list"></div>
    <div class="mi-contacts-add">
      <input class="b3-text-field mi-contact-email" type="text" placeholder="\u90AE\u7BB1\u5730\u5740" />
      <input class="b3-text-field mi-contact-name" type="text" placeholder="\u540D\u79F0\uFF08\u53EF\u9009\uFF09" />
      <label class="mi-check"><input type="checkbox" class="mi-contact-fav" /> \u5E38\u7528</label>
      <button class="b3-button b3-button--outline mi-contact-create">\u6DFB\u52A0\u8054\u7CFB\u4EBA</button>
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
    const setStatus = (text2, isError = false) => {
      statusEl.textContent = text2;
      statusEl.classList.toggle("mi-contacts-status--error", Boolean(isError));
    };
    const render = () => {
      const query = searchInput.value.trim();
      const contacts = this.plugin.getContactSuggestions(query, 500);
      if (!contacts.length) {
        listEl.innerHTML = `<div class="mi-contacts-empty">${query ? "\u6CA1\u6709\u5339\u914D\u7684\u8054\u7CFB\u4EBA" : "\u8FD8\u6CA1\u6709\u8054\u7CFB\u4EBA\u3002\u53D1\u9001\u90AE\u4EF6\u540E\u4F1A\u81EA\u52A8\u8BB0\u4F4F\u6536\u4EF6\u4EBA\uFF0C\u4E5F\u53EF\u4EE5\u624B\u52A8\u6DFB\u52A0\u3002"}</div>`;
        return;
      }
      listEl.innerHTML = contacts.map((contact) => `
<div class="mi-contact-row">
  <button class="mi-contact-star${contact.favorite ? " mi-contact-star--on" : ""}" data-email="${escapeHtml(contact.email)}" title="${contact.favorite ? "\u53D6\u6D88\u5E38\u7528" : "\u8BBE\u4E3A\u5E38\u7528"}">${contact.favorite ? "\u2605" : "\u2606"}</button>
  <div class="mi-contact-main">
    <div class="mi-contact-name">${escapeHtml(contact.name || contact.email)}</div>
    ${contact.name ? `<div class="mi-contact-mail">${escapeHtml(contact.email)}</div>` : ""}
    <div class="mi-contact-meta">\u4F7F\u7528 ${contact.count} \u6B21${contact.lastUsed ? ` \xB7 \u6700\u8FD1 ${shortDate(contact.lastUsed)}` : ""}</div>
  </div>
  ${targetInput ? `<button class="b3-button b3-button--text mi-contact-add" data-email="${escapeHtml(contact.email)}">\u6DFB\u52A0\u5230\u6536\u4EF6\u4EBA</button>` : ""}
  <button class="b3-button b3-button--text mi-contact-delete" data-email="${escapeHtml(contact.email)}">\u5220\u9664</button>
</div>`).join("");
      listEl.querySelectorAll(".mi-contact-star").forEach((button) => {
        button.addEventListener("click", async () => {
          await this.plugin.toggleContactFavorite(button.dataset.email);
          render();
        });
      });
      listEl.querySelectorAll(".mi-contact-delete").forEach((button) => {
        button.addEventListener("click", async () => {
          if (!window.confirm(`\u786E\u5B9A\u5220\u9664\u8054\u7CFB\u4EBA ${button.dataset.email} \u5417\uFF1F`)) {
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
        setStatus("\u90AE\u7BB1\u5730\u5740\u683C\u5F0F\u4E0D\u6B63\u786E", true);
        emailInput.focus();
        return;
      }
      await this.plugin.addContact({
        email,
        name: nameInput.value.trim(),
        favorite: favInput.checked
      });
      setStatus(`\u5DF2\u6DFB\u52A0 ${email}`);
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
    plain = plain.replace(/\n{3,}/g, "\n\n").trim().slice(0, 2e4);
    return plain.split(/\r?\n/).map((line) => `> ${line}`).join("\n");
  }
};

// src/settings.js
var import_siyuan4 = require("siyuan");
var folderLabel2 = (folder) => {
  const value = String(folder || "").toUpperCase();
  if (value === "INBOX") {
    return "\u6536\u4EF6\u7BB1 (INBOX)";
  }
  return folder;
};
var buildSettings = (plugin) => {
  const settings = plugin.settings;
  const notebooks = plugin.notebooks || [];
  const accountInput = document.createElement("input");
  accountInput.className = "b3-text-field fn__size200";
  accountInput.type = "text";
  accountInput.placeholder = "123456@qq.com";
  accountInput.value = settings.account || "";
  const hostInput = document.createElement("input");
  hostInput.className = "b3-text-field fn__size200";
  hostInput.type = "text";
  hostInput.placeholder = "imap.qq.com";
  hostInput.value = settings.host || "imap.qq.com";
  const portInput = document.createElement("input");
  portInput.className = "b3-text-field fn__size200";
  portInput.type = "number";
  portInput.min = "1";
  portInput.max = "65535";
  portInput.value = String(settings.port || 993);
  const smtpHostInput = document.createElement("input");
  smtpHostInput.className = "b3-text-field fn__size200";
  smtpHostInput.type = "text";
  smtpHostInput.placeholder = "smtp.qq.com";
  smtpHostInput.value = settings.smtpHost || "smtp.qq.com";
  const smtpPortInput = document.createElement("input");
  smtpPortInput.className = "b3-text-field fn__size200";
  smtpPortInput.type = "number";
  smtpPortInput.min = "1";
  smtpPortInput.max = "65535";
  smtpPortInput.value = String(settings.smtpPort || 465);
  const secretInput = document.createElement("input");
  secretInput.className = "b3-text-field fn__size200";
  secretInput.type = "text";
  secretInput.placeholder = "QQ_MAIL_AUTH_CODE";
  secretInput.value = settings.secretName || "QQ_MAIL_AUTH_CODE";
  const intervalInput = document.createElement("input");
  intervalInput.className = "b3-text-field fn__size200";
  intervalInput.type = "number";
  intervalInput.min = "1";
  intervalInput.max = "120";
  intervalInput.value = String(settings.intervalMinutes || 2);
  const limitInput = document.createElement("input");
  limitInput.className = "b3-text-field fn__size200";
  limitInput.type = "number";
  limitInput.min = "10";
  limitInput.max = "2000";
  limitInput.value = String(settings.initialLimit || 200);
  const attachInput = document.createElement("input");
  attachInput.className = "b3-text-field fn__size200";
  attachInput.type = "number";
  attachInput.min = "1";
  attachInput.max = "200";
  attachInput.value = String(settings.maxAttachmentMB || 20);
  const notebookSelect = document.createElement("select");
  notebookSelect.className = "b3-select fn__size200";
  if (!notebooks.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = `${settings.notebookName || "\u90AE\u4EF6\u6536\u4EF6\u7BB1"}\uFF08\u81EA\u52A8\u521B\u5EFA\uFF09`;
    notebookSelect.append(option);
  } else {
    let currentFound = false;
    for (const notebook of notebooks) {
      const option = document.createElement("option");
      option.value = notebook.id;
      option.textContent = notebook.name || notebook.id;
      option.selected = notebook.id === settings.notebookId;
      currentFound = currentFound || option.selected;
      notebookSelect.append(option);
    }
    if (!currentFound && settings.notebookId) {
      const option = document.createElement("option");
      option.value = settings.notebookId;
      option.textContent = `${settings.notebookName || "\u90AE\u4EF6\u6536\u4EF6\u7BB1"}\uFF08\u5F53\u524D\uFF09`;
      option.selected = true;
      notebookSelect.append(option);
    }
  }
  const remoteInput = document.createElement("input");
  remoteInput.className = "b3-switch fn__flex-center";
  remoteInput.type = "checkbox";
  remoteInput.checked = Boolean(settings.loadRemoteImages);
  const folderBox = document.createElement("div");
  folderBox.className = "mi-setting-folders";
  const testButton = document.createElement("button");
  testButton.className = "b3-button b3-button--outline";
  testButton.textContent = "\u6D4B\u8BD5\u8FDE\u63A5 / \u8BFB\u53D6\u6587\u4EF6\u5939";
  const testStatus = document.createElement("div");
  testStatus.className = "mi-setting-status";
  const resetButton = document.createElement("button");
  resetButton.className = "b3-button b3-button--outline";
  resetButton.textContent = "\u91CD\u7F6E\u540C\u6B65\u6E38\u6807\u5E76\u91CD\u65B0\u62C9\u53D6";
  resetButton.addEventListener("click", async () => {
    if (!window.confirm("\u5C06\u6E05\u7A7A\u540C\u6B65\u6E38\u6807\uFF0C\u5E76\u91CD\u65B0\u62C9\u53D6\u6700\u8FD1\u82E5\u5E72\u5C01\u90AE\u4EF6\u5230\u5F53\u524D\u76EE\u6807\u7B14\u8BB0\u672C\u3002\n\n\u5DF2\u7ECF\u5B58\u5728\u7684\u90AE\u4EF6\u6587\u6863\u4E0D\u4F1A\u5220\u9664\uFF1B\u65E7\u7B14\u8BB0\u672C\u91CC\u7684\u90AE\u4EF6\u4E5F\u4E0D\u4F1A\u81EA\u52A8\u79FB\u52A8\u3002\n\n\u7EE7\u7EED\uFF1F")) {
      return;
    }
    await plugin.resetSyncState();
    const result = await plugin.engine.requestSync("manual-reset");
    (0, import_siyuan4.showMessage)(result.ok ? "\u5DF2\u5F00\u59CB\u91CD\u65B0\u540C\u6B65" : `\u540C\u6B65\u5931\u8D25\uFF1A${result.message}`, 6e3, result.ok ? "info" : "error");
  });
  const renderFolders = (folders) => {
    folderBox.replaceChildren();
    if (!folders.length) {
      folderBox.textContent = "\u5C1A\u672A\u8BFB\u53D6\u6587\u4EF6\u5939";
      return;
    }
    const selected = new Set(settings.folders.length ? settings.folders : ["INBOX"]);
    for (const folder of folders.filter((item) => item.selectable !== false)) {
      const label = document.createElement("label");
      label.className = "mi-setting-folder";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = folder.rawName;
      checkbox.checked = selected.has(folder.rawName);
      const text2 = document.createElement("span");
      text2.textContent = folderLabel2(folder.name || folder.rawName);
      label.append(checkbox, text2);
      folderBox.append(label);
    }
  };
  renderFolders(plugin.folderCache || []);
  testButton.addEventListener("click", async () => {
    testStatus.textContent = "\u8FDE\u63A5\u4E2D\u2026";
    testStatus.classList.remove("mi-setting-status--error");
    const account = accountInput.value.trim();
    const secretName = secretInput.value.trim() || "QQ_MAIL_AUTH_CODE";
    if (!account) {
      testStatus.textContent = "\u8BF7\u5148\u586B\u5199 QQ \u90AE\u7BB1\u5730\u5740";
      testStatus.classList.add("mi-setting-status--error");
      return;
    }
    const secret = plugin.getSecretByName(secretName);
    if (!secret) {
      testStatus.textContent = `\u672A\u627E\u5230\u5BC6\u94A5 ${secretName}\uFF0C\u8BF7\u5148\u5728 \u8BBE\u7F6E \u2192 \u5BC6\u94A5\u548C\u53D8\u91CF \u4E2D\u6DFB\u52A0`;
      testStatus.classList.add("mi-setting-status--error");
      return;
    }
    try {
      const result = await plugin.engine.testConnection({
        host: hostInput.value.trim() || "imap.qq.com",
        port: clampNumber(portInput.value, 1, 65535, 993),
        account
      }, secret);
      plugin.folderCache = result.folders;
      await plugin.saveFolderCache(result.folders);
      renderFolders(result.folders);
      const inbox = result.info ? `\uFF0CINBOX \u5171 ${result.info.exists} \u5C01` : "";
      testStatus.textContent = `\u8FDE\u63A5\u6210\u529F\uFF1A${result.folders.length} \u4E2A\u6587\u4EF6\u5939${inbox}`;
    } catch (error) {
      testStatus.textContent = `\u8FDE\u63A5\u5931\u8D25\uFF1A${toErrorText(error)}`;
      testStatus.classList.add("mi-setting-status--error");
    }
  });
  plugin.setting?.close();
  plugin.setting = new import_siyuan4.Setting({
    confirmCallback: async () => {
      const account = accountInput.value.trim();
      const secretName = secretInput.value.trim() || "QQ_MAIL_AUTH_CODE";
      const folders = Array.from(folderBox.querySelectorAll("input[type=checkbox]")).filter((item) => item.checked).map((item) => item.value);
      const changedAccount = account !== settings.account;
      const previousNotebookId = settings.notebookId;
      plugin.settings = plugin.engine.normalizeSettings(Object.assign({}, settings, {
        account,
        secretName,
        host: hostInput.value.trim() || "imap.qq.com",
        port: clampNumber(portInput.value, 1, 65535, 993),
        smtpHost: smtpHostInput.value.trim() || "smtp.qq.com",
        smtpPort: clampNumber(smtpPortInput.value, 1, 65535, 465),
        intervalMinutes: clampNumber(intervalInput.value, 1, 120, 2),
        initialLimit: clampNumber(limitInput.value, 10, 2e3, 200),
        maxAttachmentMB: clampNumber(attachInput.value, 1, 200, 20),
        loadRemoteImages: remoteInput.checked,
        notebookId: notebookSelect.value || "",
        folders: folders.length ? folders : ["INBOX"]
      }));
      if (!plugin.settings.notebookId) {
        try {
          const notebook = await ensureNotebook(plugin.settings.notebookName, "");
          plugin.settings.notebookId = notebook.id;
        } catch (error) {
          (0, import_siyuan4.showMessage)(`\u521B\u5EFA\u7B14\u8BB0\u672C\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
          return false;
        }
      }
      try {
        plugin.notebooks = await listNotebooks();
      } catch (error) {
        plugin.notebooks = notebooks;
      }
      if (changedAccount) {
        await plugin.resetSyncState();
      } else if (plugin.settings.notebookId !== previousNotebookId && plugin.engine.hasCursor()) {
        const reset = window.confirm("\u76EE\u6807\u7B14\u8BB0\u672C\u5DF2\u66F4\u6539\u3002\n\n\u65B0\u7B14\u8BB0\u672C\u91CC\u53EF\u80FD\u6CA1\u6709\u5DF2\u6709\u90AE\u4EF6\uFF0C\u56E0\u4E3A\u540C\u6B65\u6E38\u6807\u4ECD\u6307\u5411\u65E7\u8FDB\u5EA6\u3002\n\u662F\u5426\u91CD\u7F6E\u540C\u6B65\u6E38\u6807\u5E76\u91CD\u65B0\u62C9\u53D6\u90AE\u4EF6\u5230\u65B0\u7B14\u8BB0\u672C\uFF1F\n\n\uFF08\u65E7\u7B14\u8BB0\u672C\u4E2D\u7684\u90AE\u4EF6\u4E0D\u4F1A\u81EA\u52A8\u5220\u9664\u6216\u79FB\u52A8\uFF09");
        if (reset) {
          await plugin.resetSyncState();
        }
      }
      try {
        await plugin.saveSettings();
      } catch (error) {
        (0, import_siyuan4.showMessage)(`\u4FDD\u5B58\u8BBE\u7F6E\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
        return false;
      }
      await plugin.engine.loadIndex(plugin.settings.notebookId);
      plugin.engine.start();
      plugin.refreshPanels();
      return true;
    }
  });
  plugin.setting.addItem({
    title: "QQ \u90AE\u7BB1\u5730\u5740",
    description: "\u5B8C\u6574\u90AE\u7BB1\u5730\u5740\uFF0C\u4F8B\u5982 123456@qq.com\u3002\u7559\u7A7A\u8868\u793A\u505C\u7528\u6536\u4FE1\u3002",
    actionElement: accountInput
  });
  plugin.setting.addItem({
    title: "IMAP \u670D\u52A1\u5668",
    description: "QQ \u90AE\u7BB1\u4E3A imap.qq.com\uFF1B\u4F01\u4E1A\u90AE\u7BB1\u6216\u6D4B\u8BD5\u8D26\u53F7\u53EF\u6539\u3002",
    actionElement: hostInput
  });
  plugin.setting.addItem({
    title: "IMAP \u7AEF\u53E3",
    description: "\u9ED8\u8BA4 993\uFF08SSL/TLS\uFF09\u3002",
    actionElement: portInput
  });
  plugin.setting.addItem({
    title: "SMTP \u670D\u52A1\u5668",
    description: "QQ \u90AE\u7BB1\u4E3A smtp.qq.com\uFF1B\u7528\u4E8E\u56DE\u590D\u548C\u53D1\u9001\u90AE\u4EF6\u3002",
    actionElement: smtpHostInput
  });
  plugin.setting.addItem({
    title: "SMTP \u7AEF\u53E3",
    description: "\u9ED8\u8BA4 465\uFF08SSL\uFF09\uFF1B587 \u4F1A\u81EA\u52A8\u4F7F\u7528 STARTTLS\u3002",
    actionElement: smtpPortInput
  });
  plugin.setting.addItem({
    title: "\u6388\u6743\u7801\u5BC6\u94A5\u540D",
    description: "\u5728 \u8BBE\u7F6E \u2192 \u5BC6\u94A5\u548C\u53D8\u91CF \u4E2D\u65B0\u5EFA\u5BC6\u94A5\u5E76\u586B\u5165 QQ \u90AE\u7BB1\u6388\u6743\u7801\u3002QQ \u90AE\u7BB1\u9700\u5148\u5728\u7F51\u9875\u7248\u5F00\u542F IMAP/SMTP \u670D\u52A1\u3002",
    actionElement: secretInput
  });
  plugin.setting.addItem({
    title: "\u540C\u6B65\u95F4\u9694\uFF08\u5206\u949F\uFF09",
    description: "\u4EC5\u5728\u601D\u6E90\u8FD0\u884C\u65F6\u8F6E\u8BE2\u3002\u9ED8\u8BA4 2 \u5206\u949F\u3002",
    actionElement: intervalInput
  });
  plugin.setting.addItem({
    title: "\u9996\u6B21\u540C\u6B65\u6570\u91CF",
    description: "\u65B0\u8D26\u53F7\u6216 UIDVALIDITY \u53D8\u5316\u65F6\uFF0C\u6700\u591A\u6536\u53D6\u6700\u8FD1\u591A\u5C11\u5C01\u3002",
    actionElement: limitInput
  });
  plugin.setting.addItem({
    title: "\u76EE\u6807\u7B14\u8BB0\u672C",
    description: "\u90AE\u4EF6\u6587\u6863\u5B58\u653E\u7684\u7B14\u8BB0\u672C\uFF1B\u7559\u7A7A\u65F6\u4F1A\u81EA\u52A8\u521B\u5EFA\u201C\u90AE\u4EF6\u6536\u4EF6\u7BB1\u201D\u3002",
    actionElement: notebookSelect
  });
  plugin.setting.addItem({
    title: "\u540C\u6B65\u6587\u4EF6\u5939",
    description: "\u9ED8\u8BA4\u53EA\u540C\u6B65\u6536\u4EF6\u7BB1\u3002\u70B9\u51FB\u6D4B\u8BD5\u8FDE\u63A5\u8BFB\u53D6\u670D\u52A1\u5668\u6587\u4EF6\u5939\u540E\u518D\u52FE\u9009\u3002",
    actionElement: folderBox
  });
  plugin.setting.addItem({
    title: "",
    actionElement: testButton
  });
  plugin.setting.addItem({
    title: "",
    actionElement: testStatus
  });
  plugin.setting.addItem({
    title: "\u9644\u4EF6\u5927\u5C0F\u4E0A\u9650\uFF08MB\uFF09",
    description: "\u8D85\u8FC7\u4E0A\u9650\u7684\u9644\u4EF6\u53EA\u8BB0\u5F55\u6587\u4EF6\u540D\uFF0C\u4E0D\u5199\u5165\u5DE5\u4F5C\u7A7A\u95F4\u3002",
    actionElement: attachInput
  });
  plugin.setting.addItem({
    title: "\u52A0\u8F7D\u8FDC\u7A0B\u56FE\u7247",
    description: "\u5173\u95ED\u65F6\u79FB\u9664\u90AE\u4EF6\u4E2D\u7684\u8FDC\u7A0B\u56FE\u7247\uFF0C\u907F\u514D\u8FFD\u8E2A\u50CF\u7D20\u548C\u5411\u53D1\u4EF6\u4EBA\u6CC4\u9732 IP\uFF1B\u5F00\u542F\u540E\u53EF\u80FD\u8BBF\u95EE\u5185\u7F51\u5730\u5740\uFF0C\u4EC5\u5728\u4FE1\u4EFB\u53D1\u4EF6\u4EBA\u65F6\u5F00\u542F\u3002",
    actionElement: remoteInput
  });
  plugin.setting.addItem({
    title: "\u540C\u6B65\u6E38\u6807",
    description: "\u66F4\u6362\u6216\u5220\u9664\u4E86\u76EE\u6807\u7B14\u8BB0\u672C\u540E\uFF0C\u5217\u8868\u53EF\u80FD\u4E3A\u7A7A\uFF1B\u53EF\u5728\u8FD9\u91CC\u91CD\u7F6E\u6E38\u6807\u5E76\u91CD\u65B0\u62C9\u53D6\u3002\u91CD\u7F6E\u4E0D\u4F1A\u5220\u9664\u5DF2\u6709\u6587\u6863\u3002",
    actionElement: resetButton
  });
};

// src/contacts.js
var normalizeContact = (raw) => {
  const email = String(raw && raw.email || "").trim().toLowerCase();
  if (!isValidEmail(email)) {
    return null;
  }
  return {
    email,
    name: String(raw && raw.name || "").trim().slice(0, 80),
    favorite: Boolean(raw && raw.favorite),
    count: Number.isFinite(Number(raw && raw.count)) ? Math.max(0, Math.round(Number(raw.count))) : 0,
    lastUsed: Number(raw && raw.lastUsed) || 0,
    createdAt: Number(raw && raw.createdAt) || Date.now()
  };
};
var normalizeContacts = (raw) => Array.isArray(raw) ? raw.map(normalizeContact).filter(Boolean) : [];
var sortContacts = (contacts) => [...contacts].sort((left, right) => Number(right.favorite) - Number(left.favorite) || right.count - left.count || right.lastUsed - left.lastUsed || left.email.localeCompare(right.email));
var matchContacts = (contacts, query, limit = 8) => {
  const text2 = String(query || "").trim().toLowerCase();
  const list = text2 ? contacts.filter((contact) => contact.email.includes(text2) || contact.name.toLowerCase().includes(text2)) : contacts;
  return sortContacts(list).slice(0, limit);
};
var mergeRecipients = (contacts, emails, now = Date.now()) => {
  const map = new Map(contacts.map((contact) => [contact.email, contact]));
  for (const email of normalizeRecipients(emails)) {
    const key = email.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      existing.lastUsed = now;
    } else {
      map.set(key, {
        email: key,
        name: "",
        favorite: false,
        count: 1,
        lastUsed: now,
        createdAt: now
      });
    }
  }
  return Array.from(map.values());
};
var upsertContact = (contacts, input) => {
  const contact = normalizeContact(input);
  if (!contact) {
    return contacts;
  }
  const index = contacts.findIndex((item) => item.email === contact.email);
  if (index < 0) {
    return [...contacts, { ...contact, count: 0 }];
  }
  const next = contacts.slice();
  next[index] = {
    ...next[index],
    name: contact.name || next[index].name,
    favorite: Boolean(input && input.favorite) || next[index].favorite
  };
  return next;
};
var toggleFavorite = (contacts, email) => contacts.map((contact) => contact.email === String(email || "").toLowerCase() ? { ...contact, favorite: !contact.favorite } : contact);

// src/main.js
var TAB_TYPE = "inbox";
var UI_VERSION = "2026-12-13.3";
var ICON_ID = "iconMailInbox";
var SEND_ICON_ID = "iconMailSend";
var TOPBAR_ID = "mail-inbox-topbar";
var SEND_TOPBAR_ID = "mail-inbox-send-topbar";
var SETTINGS_FILE = "settings.json";
var STATE_FILE = "sync-state.json";
var FOLDER_FILE = "folders.json";
var CONTACTS_FILE = "contacts.json";
var emailsFrom = (value) => String(value || "").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
var replySubject2 = (subject) => {
  const text2 = String(subject || "").trim() || "\uFF08\u65E0\u4E3B\u9898\uFF09";
  return /^re:/i.test(text2) ? text2 : `Re: ${text2}`;
};
var MailInbox = class extends import_siyuan5.Plugin {
  constructor(options) {
    super(options);
    this.settings = Object.assign({}, DEFAULT_SETTINGS);
    this.engine = new SyncEngine(this);
    this.panels = /* @__PURE__ */ new Set();
    this.folderCache = [];
    this.notebooks = [];
    this.contacts = [];
    this.compose = new ComposeWindow(this);
    this.logLines = [];
    this.setting = void 0;
    this.channel = null;
    this.storeTimers = /* @__PURE__ */ new Map();
    this.storePending = /* @__PURE__ */ new Map();
    this.storeSnapshots = /* @__PURE__ */ new Map();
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
      }
    });
    this.remountOpenedPanels();
    setTimeout(() => this.remountOpenedPanels(), 700);
    setTimeout(() => this.remountOpenedPanels(), 2e3);
    this.addTopBar({
      id: TOPBAR_ID,
      icon: ICON_ID,
      title: this.t("openInbox", "\u90AE\u4EF6\u6536\u4EF6\u7BB1"),
      position: "right",
      callback: () => this.openInboxTab()
    });
    this.addTopBar({
      id: SEND_TOPBAR_ID,
      icon: SEND_ICON_ID,
      title: this.t("sendDocAsMail", "\u53D1\u9001\u4E3A\u90AE\u4EF6\u2026"),
      position: "right",
      callback: () => {
        void this.sendCurrentDocAsMail();
      }
    });
    this.addCommand({
      langKey: "openInbox",
      execute: () => this.openInboxTab()
    });
    this.addCommand({
      langKey: "sendDocAsMail",
      execute: () => {
        void this.sendCurrentDocAsMail();
      }
    });
    try {
      this.addBreadcrumbButton({
        id: "send-doc-as-mail",
        icon: SEND_ICON_ID,
        title: this.t("sendDocAsMail", "\u53D1\u9001\u4E3A\u90AE\u4EF6\u2026"),
        callback: (event, protyle) => {
          const docId = protyle && protyle.block ? protyle.block.rootID : "";
          if (!docId) {
            (0, import_siyuan5.showMessage)("\u8BF7\u5148\u6253\u5F00\u4E00\u4E2A\u6587\u6863", 4e3, "info");
            return;
          }
          void this.sendDocumentAsMail(docId);
        }
      });
    } catch (error) {
      this.log(`\u6DFB\u52A0\u9762\u5305\u5C51\u6309\u94AE\u5931\u8D25\uFF1A${toErrorText(error)}`);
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
          label: this.t("sendDocAsMail", "\u53D1\u9001\u4E3A\u90AE\u4EF6\u2026"),
          click: () => {
            void this.sendDocumentAsMail(docId);
          }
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
          label: this.t("sendDocAsMail", "\u53D1\u9001\u4E3A\u90AE\u4EF6\u2026"),
          click: () => {
            void this.sendDocumentAsMail(docId);
          }
        });
      }
    };
    this.eventBus.on("open-menu-breadcrumbmore", this.onBreadcrumbMoreMenu);
    try {
      await this.engine.loadIndex(this.settings.notebookId);
    } catch (error) {
      this.log(`\u52A0\u8F7D\u90AE\u4EF6\u7D22\u5F15\u5931\u8D25\uFF1A${toErrorText(error)}`);
    }
    this.engine.start();
    this.log("\u63D2\u4EF6\u5DF2\u52A0\u8F7D");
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
      this.log(`\u91CD\u7F6E\u6E38\u6807\u540E\u91CD\u5EFA\u7D22\u5F15\u5931\u8D25\uFF1A${toErrorText(error)}`);
    }
  }
  async saveFolderCache(folders) {
    this.folderCache = Array.isArray(folders) ? folders : [];
    this.engine.folders = this.folderCache;
    try {
      await this.writeStore("folders", this.folderCache);
    } catch (error) {
      this.log(`\u4FDD\u5B58\u6587\u4EF6\u5939\u7F13\u5B58\u5931\u8D25\uFF1A${toErrorText(error)}`);
    }
  }
  async saveContacts() {
    try {
      await this.writeStore("contacts", this.contacts);
    } catch (error) {
      this.log(`\u4FDD\u5B58\u8054\u7CFB\u4EBA\u5931\u8D25\uFF1A${toErrorText(error)}`);
    }
  }
  storageKey(name) {
    return `${this.name}:${name}`;
  }
  async readStore(name, fallback) {
    const key = this.storageKey(name);
    try {
      const value = await getLocalStorageVal(key);
      if (value !== null && value !== void 0) {
        this.storeSnapshots.set(key, JSON.stringify(value));
        return value;
      }
    } catch (error) {
      this.log(`\u8BFB\u53D6\u672C\u5730\u72B6\u6001 ${name} \u5931\u8D25\uFF1A${toErrorText(error)}`);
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
      this.log(`\u4FDD\u5B58\u672C\u5730\u72B6\u6001 ${key} \u5931\u8D25\uFF1A${toErrorText(error)}`);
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
      this.log(`\u91CD\u5EFA\u5DF2\u6253\u5F00\u9875\u7B7E\u5931\u8D25\uFF1A${toErrorText(error)}`);
    }
  }
  openInboxTab() {
    try {
      const opened = this.getOpenedTab();
      const existing = opened && opened[TAB_TYPE] ? opened[TAB_TYPE][0] : void 0;
      if (existing && existing.tab && existing.tab.parent && existing.tab.headElement) {
        existing.tab.parent.switchTab(existing.tab.headElement);
        return;
      }
      (0, import_siyuan5.openTab)({
        app: this.app,
        custom: {
          id: this.name + TAB_TYPE,
          title: this.t("openInbox", "\u90AE\u4EF6\u6536\u4EF6\u7BB1"),
          icon: ICON_ID
        },
        openNewTab: false
      });
    } catch (error) {
      (0, import_siyuan5.showMessage)(`\u6253\u5F00\u6536\u4EF6\u7BB1\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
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
    const editor = (0, import_siyuan5.getActiveEditor)();
    const docId = editor && editor.protyle && editor.protyle.block ? editor.protyle.block.rootID : "";
    if (!docId) {
      (0, import_siyuan5.showMessage)("\u8BF7\u5148\u6253\u5F00\u4E00\u4E2A\u6587\u6863", 4e3, "info");
      return;
    }
    await this.sendDocumentAsMail(docId);
  }
  async sendDocumentAsMail(docId) {
    try {
      const [title, kramdown, attrs] = await Promise.all([
        getDocTitle(docId).catch(() => ""),
        getKramdown(docId),
        getBlockAttrs(docId).catch(() => ({}))
      ]);
      const text2 = this.kramdownToText(kramdown);
      const isMail = Boolean(attrs["custom-mail-message-id"] && attrs["custom-mail-from"]);
      let to = [];
      let cc = [];
      let subject = title || attrs["custom-mail-subject"] || "\uFF08\u65E0\u4E3B\u9898\uFF09";
      let inReplyTo = "";
      if (isMail) {
        const self = String(this.settings.account || "").toLowerCase();
        const fromEmails = emailsFrom(attrs["custom-mail-from"]);
        const toEmails = emailsFrom(attrs["custom-mail-to"]);
        to = fromEmails.filter((email) => email.toLowerCase() !== self);
        if (!to.length) {
          to = toEmails.filter((email) => email.toLowerCase() !== self);
        }
        subject = replySubject2(attrs["custom-mail-subject"] || subject);
        inReplyTo = attrs["custom-mail-message-id"] || "";
      }
      this.openComposeDraft({
        to,
        cc,
        subject,
        text: text2,
        inReplyTo,
        references: inReplyTo
      });
    } catch (error) {
      (0, import_siyuan5.showMessage)(`\u51C6\u5907\u90AE\u4EF6\u5931\u8D25\uFF1A${toErrorText(error)}`, 6e3, "error");
    }
  }
  // SiYuan 会把插件菜单项统一收进「插件」二级菜单，这里直接把一项挂到当前菜单顶层，
  // 让「文档标题图标 → 发送为邮件…」一眼可见。失败时返回 false，调用方回退到二级菜单。
  appendTopLevelMenuItem(onClick) {
    const menus = window.siyuan && window.siyuan.menus;
    const menu = menus && menus.menu;
    const items = menu && menu.element && menu.element.lastElementChild;
    if (!menu || typeof menu.append !== "function" || !items || !items.classList || !items.classList.contains("b3-menu__items")) {
      return false;
    }
    const item = document.createElement("button");
    item.className = "b3-menu__item";
    item.setAttribute("data-id", `${this.name}-send-as-mail`);
    item.innerHTML = `<svg class="b3-menu__icon"><use xlink:href="#${SEND_ICON_ID}"></use></svg><span class="b3-menu__label"></span>`;
    item.querySelector(".b3-menu__label").textContent = this.t("sendDocAsMail", "\u53D1\u9001\u4E3A\u90AE\u4EF6\u2026");
    item.addEventListener("click", () => {
      try {
        menu.remove();
      } catch (error) {
      }
      void onClick();
    });
    menu.append(item);
    return true;
  }
  kramdownToText(kramdown) {
    const source = stripEmptyTableBlocks(String(kramdown || "").replace(/^[ \t]*\{:[^}]*\}[ \t]*$/gm, "").replace(/\{: [^}]*\}/g, "")).trim();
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
        return (doc.body.textContent || "").replace(/\u200b/g, "").replace(/\n{3,}/g, "\n\n").trim();
      }
    } catch (error) {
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
      this.log(`\u5237\u65B0\u7B14\u8BB0\u672C\u5217\u8868\u5931\u8D25\uFF1A${toErrorText(error)}`);
    }
    buildSettings(this);
    super.openSetting();
  }
};
var main_default = MailInbox;
