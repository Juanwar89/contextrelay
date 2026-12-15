# ContextRelay — Chrome Web Store Listing Package

> Ready-to-paste submission guide for the Chrome Web Store Developer Dashboard.
> Package ZIP: `dist/contextrelay-v1.0.0.zip`

---

## 1. Store Listing Copy

### Extension Name (67 / 75 chars)
```text
ContextRelay: AI Context Vault, Chat to Markdown & Cross-AI Handoff
```

### Short Summary (127 / 132 chars)
```text
AI context folders, 1-click Chat to Markdown (.md) & chat transfer across ChatGPT, Claude, Gemini, Perplexity, DeepSeek & Grok.
```

### Detailed Description (Benefit-Focused, High-Intent Search Optimized)
```text
Save reusable AI prompts & project context in nested folders, export active AI chats to clean Markdown (.md) for Obsidian or Claude Projects, and move live conversations across ChatGPT, Claude, Gemini, Perplexity, DeepSeek, and Grok — 100% locally in your browser.

Stop re-explaining your tech stack, client rules, and project specs every time you start a new chat or hit an AI usage limit.

1. NESTED AI CONTEXT VAULT + SMART {{VARIABLES}}
• Organize reusable prompts, role profiles, brand guidelines, and coding rules into nested folders (up to 3 levels deep) inside Chrome's Side Panel.
• Add dynamic placeholders like {{date}}, {{Client}}, or {{Goal}} and fill them in seconds right as you insert.
• Insert any Context Card in 1 click from the Side Panel, or type "/" (or press Alt+I) directly inside ChatGPT, Claude, Gemini, Perplexity, DeepSeek, or Grok.
• Right-click any highlighted text on the web ("Save selection to ContextRelay Vault") to clip notes and documentation on the fly.

2. 1-CLICK AI CHAT TO MARKDOWN (.MD) EXPORTER (OBSIDIAN & CLAUDE PROJECTS READY)
• Export any active conversation from ChatGPT, Claude, Gemini, Perplexity, DeepSeek, or Grok to a clean Markdown (.md) file with one click — either from the Side Panel or straight from the in-chat quick menu.
• Preserves fenced code blocks, conversation structure, and clean YAML frontmatter (title, source AI, date, message count, tags) ready to drop into Obsidian, Notion, GitHub, or Claude Projects.

3. 1-CLICK CROSS-AI CHAT HANDOFF + LOCAL SECRET SHIELD
• Hit a 5-hour cap on Claude or want a second opinion from ChatGPT, Gemini, Perplexity, DeepSeek, or Grok?
• Capture your active thread locally, pack your original goal, code snippets, and recent turns into a structured continuation brief, and auto-fill the destination AI prompt box ready for your review.
• Save any distilled handoff brief permanently into your Context Vault as a reusable card in 1 click.
• Built-in Local Secret Shield automatically masks API keys, JWTs, auth tokens, private keys, emails, payment card numbers, and tax IDs on your device before exporting or transferring.

100% LOCAL & PRIVATE BY DESIGN
• No account required. No cloud database. No analytics. No external AI servers.
• Every folder, context card, Markdown export, and chat handoff runs strictly inside your own browser.

FREE FOREVER + OPTIONAL PRO LICENSE
• Free plan includes up to 3 folders, 10 context cards with {{variables}}, inline "/" quick-inject, unlimited single-chat Markdown (.md) exports, 5 Cross-AI Chat Handoffs per week, Local Secret Shield, and full Vault Markdown export.
• Optional one-time Pro license unlocks unlimited nested folders and cards, unlimited Cross-AI handoffs, custom Secret Shield rules (client/company names), and full JSON vault backup & restore.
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
ContextRelay lets users organize reusable AI context cards in local nested folders, insert them into supported AI chat apps, export active AI chats to clean Markdown (.md), and transfer conversations between ChatGPT, Claude, Gemini, Perplexity, DeepSeek, and Grok locally with optional secret scrubbing.
```

---

## 4. Permission Justifications (Privacy Tab)

Copy each justification verbatim into the Chrome Web Store Privacy Practices form:

- **`sidePanel`**
  > Displays the ContextRelay Context Vault, Chat-to-Markdown exporter, Cross-AI Handoff panel, and Settings docked beside the user's active AI chat without covering the conversation.

- **`storage`**
  > Saves the user's local folders, reusable context cards, preferences, weekly free handoff counter, optional Pro license status, and short-lived pending handoff text strictly on the user's device.

- **`tabs`**
  > Detects which of the 6 supported AI web apps is currently active so ContextRelay can display connection status, insert selected cards into the active chat, capture or export the active chat when requested, and open the chosen destination AI tab for a Cross-AI Handoff.

- **`contextMenus`**
  > Adds the right-click menu item "Save selection to ContextRelay Vault" so users can clip highlighted text into a reusable Context Card on demand.

- **`host_permissions` (`chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com`, `www.perplexity.ai`, `chat.deepseek.com`, `grok.com`)**
  > Scoped exclusively to the 6 supported AI web applications so ContextRelay can insert saved Context Cards into the chat input box, show the inline "/" quick-insert and ".md" export menu, read the visible conversation when the user clicks "Capture Active Chat" or "Export Chat (.md)", and pre-fill the handoff brief on the destination AI tab. ContextRelay never runs on banking, email, shopping, or general web pages.

- **Remote Code Declaration:**
  > **No, I am not using remote code.** All logic, icons, styles, and secret-scrubbing rules are bundled locally inside the extension package.

---

## 5. Data Usage Disclosure (Privacy Tab)

Check **NONE** of the user data collection categories, and certify all three standard CWS disclosures:
- [x] This extension does **not** collect, transmit, or sell any user data.
- [x] All user-created folders, cards, exports, and chat handoffs stay 100% locally in the user's browser storage.
- [x] Zero third-party analytics, zero cookies, zero external network requests.

---

## 6. Store Graphic Assets (Ready in `store_assets/`)

- **Extension Icon (128×128 PNG):** `extension/icons/icon-128.png`
- **Screenshot 1 (1280×800 PNG):** `store_assets/screenshot_1_vault_1280x800.png` — Nested Context Vault, Smart `{{Variables}}` & 1-Click Insert
- **Screenshot 2 (1280×800 PNG):** `store_assets/screenshot_2_handoff_1280x800.png` — 1-Click Chat to Markdown (`.md`) & Cross-AI Chat Handoff with Secret Shield
- **Screenshot 3 (1280×800 PNG):** `store_assets/screenshot_3_privacy_1280x800.png` — Zero Lock-In Export, Pro Lifetime & 100% Local Privacy
- **Small Promo Tile (440×280 PNG):** `store_assets/promo_small_440x280.png`

---

## 7. Pre-Submission Checklist

- [x] `manifest.json` at ZIP root (`manifest_version: 3`, `version: 1.0.0`)
- [x] Zero `<all_urls>`, zero `eval`, zero `innerHTML`, zero remote code
- [x] Real PNG icons at exact `16×16`, `48×48`, and `128×128` dimensions
- [x] Side Panel opens reliably on toolbar icon click (`openPanelOnActionClick: true`, no `default_popup`)
- [x] Live public Privacy Policy URL verified `HTTP 200`
- [x] Dev files (`CHROMEWEBSTORE.md`, `README.md`, `tests/`, `docs/`, `store_assets/`, `scripts/`) excluded from `dist/contextrelay-v1.0.0.zip`
