import PostalMime from "postal-mime";
import { ImapClient } from "../src/imap.js";

const host = process.env.ETHEREAL_IMAP_HOST;
const port = Number(process.env.ETHEREAL_IMAP_PORT || 993);
const user = process.env.ETHEREAL_USER;
const pass = process.env.ETHEREAL_PASS;

if (!host || !user || !pass) {
    console.error("missing ETHEREAL_IMAP_HOST / ETHEREAL_USER / ETHEREAL_PASS");
    process.exit(1);
}

const client = new ImapClient({
    host,
    port,
    user,
    pass,
    timeout: 30000,
    logger: (message) => console.log("[imap]", message),
});

try {
    await client.connect();
    const folders = await client.list();
    console.log("folders:", folders.map((item) => `${item.name} (${item.rawName})`).join(", "));

    const info = await client.examine("INBOX");
    console.log("INBOX:", info);

    const uids = await client.searchUids("ALL");
    console.log("uids:", uids.join(",") || "(empty)");

    if (uids.length) {
        const message = await client.fetchMessage(uids[uids.length - 1]);
        const email = await PostalMime.parse(message.raw);
        console.log(JSON.stringify({
            uid: message.uid,
            size: message.size,
            flags: message.flags,
            subject: email.subject,
            from: email.from,
            to: email.to,
            date: email.date,
            textLength: email.text ? email.text.length : 0,
            htmlLength: email.html ? email.html.length : 0,
            attachments: (email.attachments || []).map((item) => ({
                filename: item.filename,
                mimeType: item.mimeType,
                contentId: item.contentId,
                related: item.related,
                bytes: item.content ? item.content.byteLength || item.content.length : 0,
            })),
        }, null, 2));
    }
} finally {
    await client.logout();
}
