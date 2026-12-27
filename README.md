# Mail Inbox

Read a QQ mailbox inside SiYuan on desktop: incremental IMAP sync, a three-pane inbox, mail preview, attachments and inline images.

## Features

- QQ IMAP (`imap.qq.com:993`, SSL/TLS) with incremental sync
- Folder switch, unread and starred filters
- Mail list, preview pane and attachment list
- **Reply / reply all / compose new mail**, with Cc and attachments
- **Recipient memory and autocomplete**: recipients are remembered after sending; contacts can be pinned, renamed, added or removed
- **Send a document as email**: use the document title menu or command palette; the title becomes the subject and the body is carried into compose. Mail documents are sent as replies automatically
- A local "Sent" copy is saved in SiYuan after sending
- Attachments uploaded as SiYuan assets; inline `cid:` images localized
- One SiYuan document per mail under `year/month/day`, metadata stored as `custom-mail-*` attributes
- Leader election across windows, so only one window syncs
- The QQ authorization code stays in SiYuan's secret store, never in plugin settings

## Requirements

1. SiYuan desktop 3.9.0+ (the plugin relies on Electron's Node runtime; browser and mobile are not supported).
2. IMAP/SMTP enabled in QQ Mail, with an authorization code generated.
3. The authorization code saved in SiYuan Settings → Secrets and variables.

## Setup

### 1. Enable IMAP in QQ Mail

QQ Mail web → Settings → Account → enable IMAP/SMTP service → generate an authorization code. It is a 16-character code, not your QQ password.

### 2. Save the code as a secret

SiYuan → Settings → Secrets and variables → add a secret:

- Name: `QQ_MAIL_AUTH_CODE` (or any name you enter in the plugin settings)
- Value: the QQ Mail authorization code

### 3. Configure the plugin

Click the envelope icon in the top bar, then "设置" (Settings) in the inbox sidebar:

- QQ Mail address, IMAP server (`imap.qq.com`), port (`993`)
- SMTP server (`smtp.qq.com`), port (`465`)
- Secret name
- Sync interval, initial fetch count
- Target notebook (created automatically if empty)
- Folders (run "Test connection / read folders" first; INBOX only by default)
- Attachment size limit and remote image policy

Run the connection test, then save.

### 4. Receive mail

The plugin syncs immediately after saving and then polls at the configured interval. The envelope icon opens the inbox; "同步" triggers a manual sync.

## Behavior

- **Reply / send** uses SMTP (default `smtp.qq.com:465`) with a plain-text body, Cc and attachments. The From address is always the configured account; you cannot spoof another sender.
- After sending, a local "Sent" document is created in the current notebook, visible under the "已发送" folder. QQ may also save a copy server-side; syncing the Sent folder can therefore produce two copies.
- Recipients and Cc addresses are remembered after a successful send and suggested in the To/Cc fields, sorted by favorite, usage count and recency.
- The "联系人" button manages contacts: pin as favorite, rename, add manually or delete. Favorites appear first in suggestions.
- Shortcuts: `Ctrl+Alt+M` compose, `Ctrl+Alt+R` reply, `Ctrl+Alt+C` contacts.
- **Send the current document**: choose "发送为邮件…" from the document title menu, or run it from the command palette. The doc title becomes the subject and the Markdown body is converted to plain text. If the document has `custom-mail-*` attributes, the original sender, `Re:` subject and `In-Reply-To` are filled in automatically and it is sent as a reply.
- Images and attachments in the document are not attached automatically; add them manually. The body is sent as plain text.
- Contacts are stored in `contacts.json` in the plugin data directory: email, name, usage count and last-used time.
- Replies set `In-Reply-To` / `References` and prefix the subject with `Re:`. Reply-all includes the original sender, To and Cc, excluding yourself.
- Up to 10 attachments, limited by the configured total attachment size.
- Drafts are not persisted; closing the compose window discards its content.
- Read-only sync: uses `EXAMINE` and `BODY.PEEK[]`; it never marks mail as read on the server.
- Read/unread/starred state in the panel is local to SiYuan and is not written back to QQ.
- Each mail becomes a document such as `2026/12/13/Subject - Sender (hash)` with `custom-mail-*` attributes.
- Attachments are stored under `assets/`; attachments over the limit are listed by name only.
- Remote images are removed by default to avoid tracking pixels; this can be changed in settings.
- Deleting a SiYuan document does not delete the server mail; re-sync deduplicates by `Message-ID`.

## Troubleshooting

- **Login failed**: verify IMAP is enabled, the value is the authorization code (not the QQ password), and the secret name matches. Wait before retrying if QQ rate-limits the account.
- **Empty list**: make sure INBOX is checked in "Folders", run a manual sync, and check the connection test result.
- **Slow first sync**: lower the initial fetch count, or reduce the attachment limit.
- **Attachment missing**: it exceeded the configured size limit; view it in QQ Mail.

## Build

```bash
npm install
npm run build
```

`src/` contains the sources; `index.js` is the bundled CommonJS entry loaded by SiYuan. MIME parsing uses `postal-mime`; the IMAP transport is a small read-only client in this repository.

## Privacy

- The authorization code is encrypted by SiYuan's secret store; the plugin only reads it by name.
- Mail content is written only to the local SiYuan workspace.
- The plugin never sends mail and never changes server-side read/starred state.

## Security model and limits

- **SiYuan desktop plugins are not isolated from each other.** All plugins run in the same Electron renderer with Node access; a malicious installed plugin could read the secret store, the filesystem, or other plugins' data. This plugin can avoid leaking data on its own, but it cannot defend against a hostile plugin in the same environment. Install only trusted plugins.
- The default secret name `QQ_MAIL_AUTH_CODE` is public. Renaming it reduces accidental exposure but is not a security boundary.
- Mail content is treated as untrusted: scripts, event attributes, iframe/object/embed/form elements and `javascript:`/`vbscript:`/`data:` links are stripped, then DOMPurify runs, followed by a DOM sanitization pass.
- The body is finally rendered in a `sandbox` iframe with a CSP that blocks scripts, forms and top-level navigation; the parent handles links through a controlled click handler. Even if sanitization is bypassed, injected script cannot execute.
- The preview shows the server-provided SPF/DKIM/DMARC results, with a red warning when they fail. This is informative, not a substitute for judgment.
- External links ask for confirmation and show the target host before opening.
- Remote images are blocked by default to avoid tracking pixels and IP leaks. Enabling them lets a message trigger requests, including to internal addresses; only enable for trusted senders.
- Dangerous attachments (`.html`, `.svg`, `.js`, `.exe`, `.bat`, `.ps1`, Office macro files, etc.) are not opened inside SiYuan; they remain in the asset directory.
- SPF/DKIM/DMARC are not verified: display names can be spoofed, and links or instructions in mail must be treated as untrusted.
- Attachments are capped at 20 MB by default; bodies over roughly 6 MB of characters are truncated. A very large raw message can still consume memory while parsing.
- The plugin runs on desktop only, opens no ports and exposes no inbound HTTP service. Its attack surface is the mail server and mail content.
- The only runtime dependency is `postal-mime` (`npm audit --omit=dev` reports 0 vulnerabilities). `esbuild` and `nodemailer` are build/test only.
- Known gaps: phishing detection, sender reputation, risk from opening downloaded attachments later, and full compatibility with encrypted notebooks.


## Limitations

- Desktop only.
- Receiving and reading only; no reply, compose, or server-side delete.
- QQ limits IMAP connections and frequency; the plugin uses one connection, low-frequency polling and exponential backoff.
