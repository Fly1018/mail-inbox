import nodemailer from "nodemailer";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const host = process.env.ETHEREAL_SMTP_HOST;
const port = Number(process.env.ETHEREAL_SMTP_PORT || 587);
const user = process.env.ETHEREAL_USER;
const pass = process.env.ETHEREAL_PASS;

if (!host || !user || !pass) {
    console.error("missing ETHEREAL_SMTP_HOST / ETHEREAL_USER / ETHEREAL_PASS");
    process.exit(1);
}

const transporter = nodemailer.createTransport({
    host,
    port,
    secure: false,
    auth: { user, pass },
});

const localImage = join(dirname(fileURLToPath(import.meta.url)), "inline-visible.png");
const png = existsSync(localImage)
    ? readFileSync(localImage)
    : Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
        "base64",
    );

const info = await transporter.sendMail({
    from: `"测试发件人" <${user}>`,
    to: user,
    subject: process.env.FIXTURE_SUBJECT || "思源邮件插件测试：中文主题 / HTML / 附件",
    text: "这是一封纯文本兜底内容。",
    html: `<div style="font-family:sans-serif">
<h2>测试邮件</h2>
<p>这是一封包含 <b>中文</b>、表格和内嵌图片的测试邮件。</p>
<table border="1" cellpadding="4"><tr><th>项目</th><th>值</th></tr><tr><td>协议</td><td>IMAP</td></tr></table>
<p><img src="cid:inline-pixel" alt="inline" /></p>
<p><a href="https://siyuan-note.com">思源笔记</a></p>
</div>`,
    attachments: [
        {
            filename: "测试附件.txt",
            content: "attachment from mail-inbox fixture\n",
        },
        {
            filename: "inline.png",
            content: png,
            cid: "inline-pixel",
        },
    ],
});

console.log(JSON.stringify({ messageId: info.messageId, accepted: info.accepted }, null, 2));
