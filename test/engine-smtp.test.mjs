import { DEFAULT_SETTINGS, SyncEngine } from "../src/sync.js";

const host = process.env.ETHEREAL_SMTP_HOST;
const port = Number(process.env.ETHEREAL_SMTP_PORT || 587);
const user = process.env.ETHEREAL_USER;
const pass = process.env.ETHEREAL_PASS;

if (!host || !user || !pass) {
    console.error("missing ETHEREAL_SMTP_HOST / ETHEREAL_USER / ETHEREAL_PASS");
    process.exit(1);
}

const plugin = {
    settings: {
        ...DEFAULT_SETTINGS,
        account: user,
        smtpHost: host,
        smtpPort: port,
        notebookId: "",
    },
    getAuthSecret: () => pass,
    log: (message) => console.log("[engine]", message),
    saveSettings: async () => {},
    saveSyncState: async () => {},
    isLeader: () => true,
};

const engine = new SyncEngine(plugin);
engine.loadState({});
const result = await engine.sendMail({
    to: [user],
    cc: [],
    subject: "engine.sendMail 测试：中文主题",
    text: "来自 SyncEngine.sendMail 的测试正文。",
    attachments: [{ name: "engine-测试.txt", type: "text/plain", bytes: new TextEncoder().encode("engine attachment\n") }],
});

console.log(JSON.stringify(result, null, 2));