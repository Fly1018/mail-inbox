import { sendSmtp } from "../src/smtp.js";

const host = process.env.ETHEREAL_SMTP_HOST;
const port = Number(process.env.ETHEREAL_SMTP_PORT || 587);
const user = process.env.ETHEREAL_USER;
const pass = process.env.ETHEREAL_PASS;

if (!host || !user || !pass) {
    console.error("missing ETHEREAL_SMTP_HOST / ETHEREAL_USER / ETHEREAL_PASS");
    process.exit(1);
}

const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
);

const result = await sendSmtp({
    host,
    port,
    secure: false,
    user,
    pass,
    from: user,
    to: [user],
    cc: [],
    subject: "SMTP 发送测试：中文主题 / 附件",
    text: "这是一封由 mail-inbox SMTP 客户端发送的测试邮件。\n第二行。",
    attachments: [
        { name: "smtp-测试.txt", type: "text/plain", bytes: new TextEncoder().encode("smtp attachment\n") },
        { name: "inline.png", type: "image/png", bytes: new Uint8Array(png) },
    ],
});

console.log(JSON.stringify(result, null, 2));
