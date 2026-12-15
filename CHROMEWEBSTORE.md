# ContextRelay — Chrome Web Store Listing Package

> Ready-to-paste submission guide for the Chrome Web Store Developer Dashboard.
> Package ZIP: `dist/contextrelay-v1.0.0.zip`

---

## 1. Store Listing Copy

### Extension Name (52 / 75 chars)
```text
ContextRelay — Local AI Context Vault & Chat Handoff
```

### Short Summary (131 / 132 chars)
```text
Save reusable AI context in nested folders & move active chats across ChatGPT, Claude, Gemini, Perplexity, DeepSeek & Grok locally.
```

### Detailed Description (Benefit-Focused, Plain English)
```text
Stop re-explaining your projects, tech stack, and writing rules every time you open a new AI chat — or switch models when you hit a rate limit.

ContextRelay is a fast, 100% local Chrome Side Panel extension that gives you two daily superpowers across ChatGPT, Claude, Gemini, Perplexity, DeepSeek, and Grok:

1. HIERARCHICAL CONTEXT VAULT (Folders -> Subfolders -> Context Cards)
• Organize reusable prompts, role profiles, brand guidelines, and project briefs into clean nested folders (up to 3 levels deep).
• Insert any Context Card straight into your active AI prompt box with 1 click from the Side Panel.
• Type "/" inside any supported AI chat (or press Alt+I) for instant keyboard-navigable card recall.
• Right-click any selected text on the web to save it straight into your Context Vault.
• Export your entire vault to clean Markdown (.md) anytime — zero vendor lock-in.

2. 1-CLICK CROSS-AI CHAT HANDOFF + LOCAL SECRET SHIELD
• Hit a usage cap on Claude or want a second opinion from ChatGPT, Gemini, Perplexity, DeepSeek, or Grok?
• Capture your active conversation locally, automatically pack the original goal and recent turns into a clean continuation brief, and launch your target AI with the prompt pre-filled and ready for you to review and send.
• Built-in Local Secret Shield automatically masks API keys, JWTs, auth tokens, private keys, emails, payment card numbers, and tax IDs on your device before the handoff leaves the tab.

100% LOCAL & PRIVATE BY DESIGN
• No account required. No cloud database. No analytics. No external AI proxy servers.
• Every folder, card, and chat handoff stays strictly inside your own browser.

FREE FOREVER + OPTIONAL PRO LICENSE
• Free plan includes up to 3 folders, 10 context cards, inline "/" quick-inject, 5 Cross-AI Chat Handoffs per week, Local Secret Shield, and Markdown export.
• Optional one-time Pro license unlocks unlimited nested folders and cards, unlimited Cross-AI handoffs, custom Secret Shield terms (company/client names), and full JSON vault backup & restore.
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
ContextRelay lets users store reusable AI context cards in local nested folders, insert them into supported AI chat apps, and transfer active AI conversations between ChatGPT, Claude, Gemini, Perplexity, DeepSeek, and Grok locally with optional secret scrubbing.
```

---

## 4. Permission Justifications (Privacy Tab)

Copy each justification verbatim into the Chrome Web Store Privacy Practices form:

- **`sidePanel`**
  > Displays the ContextRelay Context Vault, Cross-AI Handoff panel, and Settings docked beside the user's active AI chat without covering the conversation.

- **`storage`**
  > Saves the user's local folders, reusable context cards, preferences, weekly free handoff counter, optional Pro license status, and short-lived pending handoff text strictly on the user's device.

- **`tabs`**
  > Detects which of the 6 supported AI web apps is currently active so ContextRelay can display connection status, insert selected cards into the active chat, capture the active chat when requested, and open the chosen destination AI tab for a Cross-AI Handoff.

- **`contextMenus`**
  > Adds the right-click menu item "Save selection to ContextRelay Vault" so users can clip highlighted text into a reusable Context Card on demand.

- **`host_permissions` (`chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com`, `www.perplexity.ai`, `chat.deepseek.com`, `grok.com`)**
  > Scoped exclusively to the 6 supported AI web applications so ContextRelay can insert saved Context Cards into the chat input box, show the inline "/" quick-insert menu, read the visible conversation when the user clicks "Capture Active Chat", and pre-fill the handoff brief on the destination AI tab. ContextRelay never runs on banking, email, shopping, or general web pages.

- **Remote Code Declaration:**
  > **No, I am not using remote code.** All logic, icons, styles, and secret-scrubbing rules are bundled locally inside the extension package.

---

## 5. Data Usage Disclosure (Privacy Tab)

Check **NONE** of the user data collection categories, and certify all three standard CWS disclosures:
- [x] This extension does **not** collect, transmit, or sell any user data.
- [x] All user-created folders, cards, and chat handoffs stay 100% locally in the user's browser storage.
- [x] Zero third-party analytics, zero cookies, zero external network requests.

---

## 6. Store Graphic Assets (Ready in `store_assets/`)

- **Extension Icon (128×128 PNG):** `extension/icons/icon-128.png`
- **Screenshot 1 (1280×800 PNG):** `store_assets/screenshot_1_vault_1280x800.png` — Nested Context Vault & 1-Click Insert beside AI chat
- **Screenshot 2 (1280×800 PNG):** `store_assets/screenshot_2_handoff_1280x800.png` — 1-Click Cross-AI Chat Handoff across all 6 AIs with Local Secret Shield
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
