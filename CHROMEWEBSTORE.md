# ContextRelay — Chrome Web Store Listing Package (v1.0.2)

> Ready-to-paste submission guide for the Chrome Web Store Developer Dashboard.
> Item ID: `mpchooddoocpkjlkbaelbnlphbkjjlle`
> Package ZIP: `dist/contextrelay-v1.0.2.zip`

---

## 1. Store Listing Copy (Clean, Zero Keyword Stuffing — Yellow Argon Safe)

### Extension Name (53 / 75 chars)
```text
ContextRelay — Local AI Context Vault & Chat Exporter
```

### Short Summary (111 / 132 chars)
```text
Save reusable AI context in nested folders, export chats to Markdown (.md), and transfer conversations locally.
```

### Detailed Description
```text
Stop re-explaining your projects, tech stack, and writing rules every time you start a new AI conversation or switch assistants.

ContextRelay is a fast, 100% local Chrome Side Panel extension that helps you organize reusable context, export active chats to clean Markdown, and transfer conversations between supported AI web apps without cloud accounts or subscriptions.

KEY FEATURES

1. Nested Context Vault with Smart Variables
• Organize reusable prompts, role profiles, brand guidelines, and project specs into nested folders (up to 3 levels deep).
• Use dynamic placeholders like {{date}}, {{Client}}, or {{Goal}} and fill them in right when you insert a card.
• Insert any saved card in one click from the Side Panel, or type "/" (or press Alt+I) directly inside a supported AI chat box.
• Right-click highlighted text on any web page to clip notes into your local vault.

2. One-Click Chat Export to Markdown (.md)
• Save your active AI conversation as a structured Markdown (.md) file with YAML frontmatter and preserved code blocks — ready for Markdown note-taking apps, personal knowledge bases, or local documentation.
• Works directly from the Side Panel or the in-chat quick menu.

3. Local Cross-AI Chat Handoff & Secret Shield
• Hit a usage cap mid-session or want a second opinion from another assistant? Capture your current thread locally, pack the original goal and recent turns into an editable continuation brief, and pre-fill your chosen destination chat ready for review.
• Save any distilled handoff brief permanently into your Context Vault in one click.
• Built-in Local Secret Shield automatically masks API keys, JWTs, auth tokens, private keys, emails, payment cards, and tax IDs on your device before exporting or transferring.

COMPATIBILITY
• Runs exclusively on six major browser-based AI chat web apps (visible in the extension's site access permissions and homepage) and never activates on banking, email, shopping, or general websites.

100% LOCAL & PRIVATE
• No account required, no cloud database, no analytics, and no external servers.
• Every folder, card, export, and handoff stays strictly inside your own browser.

FREE PLAN & OPTIONAL PRO LICENSE
• Free forever: up to 3 folders, 10 context cards, dynamic variables, "/" quick insert, unlimited single-chat Markdown exports, 5 chat handoffs per week, Local Secret Shield, and full vault Markdown export.
• Optional one-time Pro license: unlimited nested folders and cards, unlimited handoffs, custom Secret Shield rules, and full JSON vault backup & restore.
```

### Category
```text
Productivity
```

### Language
```text
English (with built-in automatic Spanish UI support)
```

---

## 2. Official URLs

- **Homepage URL:** `https://juanwar89.github.io/contextrelay/`
- **Privacy Policy URL (Live & Verified):** `https://juanwar89.github.io/contextrelay/privacy.html`
- **Support URL:** `https://github.com/Juanwar89/contextrelay/issues`
- **Contact Email:** `ariasjuancamilo02@gmail.com`

---

## 3. Single Purpose Statement (Privacy Tab)

```text
ContextRelay lets users organize reusable AI context cards in local nested folders, insert them into supported AI chat apps, export active AI chats to clean Markdown (.md), and transfer conversations between supported AI web apps locally with optional secret scrubbing.
```

---

## 4. Permission Justifications (Privacy Tab)

- **`sidePanel`**
  > Displays the ContextRelay Context Vault, Markdown exporter, Chat Handoff panel, and Settings docked beside the user's active AI chat without covering the conversation.

- **`storage`**
  > Saves the user's local folders, reusable context cards, preferences, weekly free handoff counter, optional Pro license status, and short-lived pending handoff text strictly on the user's device.

- **`tabs`**
  > Detects which supported AI web app is currently active so ContextRelay can display connection status, insert selected cards into the active chat, capture or export the active chat on demand, and open the chosen destination AI tab for a handoff.

- **`contextMenus`**
  > Adds the right-click menu item "Save selection to ContextRelay Vault" so users can clip highlighted text into a reusable Context Card on demand.

- **`host_permissions`**
  > Scoped exclusively to the 6 declared AI web application domains so ContextRelay can insert saved Context Cards into the chat input box, show the inline "/" quick-insert and ".md" export menu, read the visible conversation on user request, and pre-fill the handoff brief on the destination AI tab. ContextRelay never runs on banking, email, shopping, or general web pages.

- **Remote Code Declaration:**
  > **No, I am not using remote code.**

---

## 5. Version History

- **v1.0.2 (2026-12-17):** Connected direct ContextRelay Pro ($19 lifetime) checkout URL (`https://ko-fi.com/s/9e323f8d7e`).
- **v1.0.1 (2026-12-15):** Cleaned store metadata and manifest description to remove repeated brand keyword lists (resolves CWS `Yellow Argon` notice).
- **v1.0.0 (2026-12-15):** Initial release.
