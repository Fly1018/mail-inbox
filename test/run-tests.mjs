import assert from "node:assert/strict";
import nodemailer from "nodemailer";
import { decodeModifiedUtf7, findTrashFolder, sanitizeFilename, shortHash, stripEmptyTableBlocks } from "../src/util.js";
import { ImapClient } from "../src/imap.js";
import { buildMessage, isValidEmail, normalizeRecipients } from "../src/mailer.js";
import { matchContacts, mergeRecipients, normalizeContacts, toggleFavorite, upsertContact } from "../src/contacts.js";
import { parseMessage, rewriteCidImages, buildMarkdown, stripDangerousHtml, summarizeAuth, flattenLayoutTables } from "../src/mime.js";
import { isSafeSiyuanId } from "../src/validate.js";

const transport = nodemailer.createTransport({
    streamTransport: true,
    buffer: true,
    newline: "unix",
});

const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
);

const info = await transport.sendMail({
    from: "\"测试发件人\" <sender@example.com>",
    to: "receiver@example.com",
    subject: "中文主题 / HTML / 附件",
    text: "纯文本兜底",
    html: "<p>你好 <b>世界</b></p><p><img src=\"cid:inline-pixel\" alt=\"inline\"></p><table><tr><td>协议</td><td>IMAP</td></tr></table>",
    attachments: [
        { filename: "附件.txt", content: "hello attachment" },
        { filename: "inline.png", content: png, cid: "inline-pixel" },
    ],
});

const email = await parseMessage(info.message);
assert.equal(email.subject, "中文主题 / HTML / 附件");
assert.equal(email.from, "测试发件人 <sender@example.com>");
assert.equal(email.to, "receiver@example.com");
assert.equal(email.attachments.length, 2);
assert.ok(email.html.includes("cid:inline-pixel"));

const inline = email.attachments.find((item) => item.contentId === "inline-pixel");
assert.ok(inline);
assert.equal(inline.related, true);

const attached = email.attachments.find((item) => item.filename === "附件.txt");
assert.ok(attached);
assert.equal(new TextDecoder().decode(attached.content), "hello attachment");

const rewritten = rewriteCidImages(email.html, new Map([["inline-pixel", "assets/inline.png"]]));
assert.ok(rewritten.includes("src=\"assets/inline.png\""));
assert.ok(!rewritten.includes("cid:inline-pixel"));

const markdown = buildMarkdown(email, { cidMap: new Map([["inline-pixel", "assets/inline.png"]]) });
assert.ok(markdown.includes("你好"));
assert.ok(markdown.includes("IMAP"));

assert.equal(decodeModifiedUtf7("&g0l6Pw-"), "草稿");
assert.equal(decodeModifiedUtf7("INBOX"), "INBOX");
assert.equal(sanitizeFilename("a/b:c?d*e"), "a b c d e");
assert.equal(shortHash("abc").length, 8);
assert.equal(isSafeSiyuanId("20261213152740-rf4zr4o"), true);
assert.equal(isSafeSiyuanId("20261213152740-rf4zr4o' OR 1=1"), false);

const dirty = `<script>alert(1)</script><div onclick="alert(2)">x</div>
<a href="javascript:alert(3)">a</a><a href="data:text/html;base64,xx">b</a>
<img src="javascript:alert(4)"><iframe src="https://evil.example"></iframe>`;
const cleaned = stripDangerousHtml(dirty);
assert.ok(!cleaned.includes("<script"));
assert.ok(!cleaned.includes("onclick"));
assert.ok(!cleaned.includes("javascript:"));
assert.ok(!cleaned.includes("data:text/html"));
assert.ok(!cleaned.includes("<iframe"));

assert.deepEqual(summarizeAuth([
    { key: "authentication-results", value: "mx.example; spf=pass smtp.mailfrom=a@example.com; dkim=pass header.d=example.com; dmarc=pass" },
]), { spf: "pass", dkim: "pass", dmarc: "pass" });
assert.deepEqual(summarizeAuth([
    { key: "received-spf", value: "softfail (domain of example.com does not designate)" },
]), { spf: "softfail", dkim: "", dmarc: "" });
assert.deepEqual(summarizeAuth([]), { spf: "", dkim: "", dmarc: "" });

const built = buildMessage({
    from: "sender@example.com",
    to: ["receiver@example.com"],
    subject: "中文主题 / 附件",
    text: "第一行\n第二行",
    attachments: [{ name: "测试附件.txt", type: "text/plain", bytes: new Uint8Array([1, 2, 3]) }],
});
assert.ok(built.messageId.startsWith("<") && built.messageId.endsWith(">"));
assert.ok(built.message.includes("Subject: =?UTF-8?B?"));
assert.ok(built.message.includes("multipart/mixed"));
assert.ok(built.message.includes("filename*=UTF-8''"));
assert.ok(built.message.includes("Content-Transfer-Encoding: base64"));
assert.equal(normalizeRecipients("a@b.com, a@b.com; c@d.com").length, 2);
assert.equal(isValidEmail("a@b.com"), true);
assert.equal(isValidEmail("a@b"), false);
assert.equal(isValidEmail("a@b.com\r\nBcc: x@y.com"), false);

let contacts = normalizeContacts([]);
assert.deepEqual(contacts, []);
contacts = mergeRecipients(contacts, ["a@b.com", "c@d.com"], 100);
assert.equal(contacts.length, 2);
contacts = mergeRecipients(contacts, ["a@b.com"], 200);
const contactA = contacts.find((item) => item.email === "a@b.com");
assert.equal(contactA.count, 2);
assert.equal(contactA.lastUsed, 200);
contacts = upsertContact(contacts, { email: "a@b.com", name: "测试联系人", favorite: true });
assert.equal(contacts.find((item) => item.email === "a@b.com").favorite, true);
assert.equal(contacts.find((item) => item.email === "a@b.com").name, "测试联系人");
assert.equal(matchContacts(contacts, "测试")[0].email, "a@b.com");
contacts = toggleFavorite(contacts, "a@b.com");
assert.equal(contacts.find((item) => item.email === "a@b.com").favorite, false);

const layoutTable = `<table role="presentation"><tr><td><p>Hello layout</p></td></tr></table>`;
const flattened = flattenLayoutTables(layoutTable);
assert.ok(!flattened.includes("<table"));
assert.ok(flattened.includes("Hello layout"));

const githubLayout = `<table><tr><td>Header</td></tr><tr><td>Body text</td></tr></table>`;
const githubFlat = flattenLayoutTables(githubLayout);
assert.ok(!githubFlat.includes("<table"));
assert.ok(githubFlat.includes("Header") && githubFlat.includes("Body text"));

const dataTable = `<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>`;
assert.ok(flattenLayoutTables(dataTable).includes("<table"), "带表头的数据表格应保留");

const nestedLayout = `<table><tr><td><table><tr><td>inner</td></tr></table></td></tr></table>`;
const nestedFlat = flattenLayoutTables(nestedLayout);
assert.ok(!nestedFlat.includes("<table"));
assert.ok(nestedFlat.includes("inner"));

const legacyKramdown = `|   
|  
|   |  |
| --- | -- |

| ![logo]() 标题 ||
| --- | -- |

正文段落`;

const cleanedLegacy = stripEmptyTableBlocks(legacyKramdown);
assert.ok(!cleanedLegacy.startsWith("|"), "整块空表格应被丢弃");
assert.ok(cleanedLegacy.includes("标题"), "单列布局表格应拍平成文本，并去掉空图片引用");
assert.ok(cleanedLegacy.includes("正文段落"));

const realTableKramdown = `| 名称 | 数量 |\n| --- | --- |\n| 苹果 | 2 |`;
assert.equal(stripEmptyTableBlocks(realTableKramdown), realTableKramdown, "多列数据表格应保留");

assert.equal(
    findTrashFolder([
        { rawName: "INBOX", name: "INBOX", selectable: true },
        { rawName: "&XfJT0ZAB-", name: "已删除", selectable: true },
    ], "INBOX").name,
    "已删除",
);
assert.equal(findTrashFolder([{ rawName: "INBOX", name: "INBOX", selectable: true }], "INBOX"), null);

const imap = new ImapClient({});
const imapCalls = [];
imap.request = async (text) => {
    imapCalls.push(text);
    return { status: "OK", lines: [], literals: [] };
};
imap.expectOk = (result) => result;

imap.capabilities = [];
await imap.deleteMessage(42);
assert.deepEqual(imapCalls, ["UID STORE 42 +FLAGS.SILENT (\\Deleted)", "EXPUNGE"]);

imapCalls.length = 0;
imap.capabilities = ["UIDPLUS"];
await imap.deleteMessage(43);
assert.deepEqual(imapCalls, ["UID STORE 43 +FLAGS.SILENT (\\Deleted)", "UID EXPUNGE 43"]);

imapCalls.length = 0;
imap.capabilities = ["MOVE"];
await imap.moveMessage(44, "已删除");
assert.deepEqual(imapCalls, ["UID MOVE 44 \"已删除\""]);

imapCalls.length = 0;
imap.capabilities = ["UIDPLUS"];
await imap.moveMessage(45, "Trash");
assert.deepEqual(imapCalls, [
    "UID COPY 45 \"Trash\"",
    "UID STORE 45 +FLAGS.SILENT (\\Deleted)",
    "UID EXPUNGE 45",
]);

console.log("all tests passed");
