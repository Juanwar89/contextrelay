# ContextRelay

**100% Local AI Context Vault & 1-Click Cross-AI Chat Handoff for Chrome (Manifest V3).**

Carry reusable project briefs, coding rules, and active conversations across **ChatGPT, Claude, Gemini, Perplexity, DeepSeek, and Grok** — without cloud lock-in, external proxy servers, or `$180/year` subscriptions.

- **Chrome Web Store (Live):** https://chromewebstore.google.com/detail/mpchooddoocpkjlkbaelbnlphbkjjlle
- **Homepage:** https://juanwar89.github.io/contextrelay/
- **Privacy Policy:** https://juanwar89.github.io/contextrelay/privacy.html

## Features

1. **Hierarchical Context Vault (`Folders → Subfolders → Context Cards`)**
   - Organize reusable context up to 3 folder levels deep directly inside Chrome's Side Panel.
   - 1-click **Insert** straight into the active AI chat prompt box (`<textarea>` and ProseMirror/Quill/Lexical editors).
   - Inline **`/` slash trigger** (or `Alt+I`) inside all 6 supported AI web apps with keyboard navigation.
   - Right-click any highlighted text (`Save selection to ContextRelay Vault`) to clip context instantly.
2. **1-Click Cross-AI Chat Handoff**
   - Hit a rate limit on Claude or want a second opinion from ChatGPT, Gemini, Perplexity, DeepSeek, or Grok?
   - Captures the active conversation locally, preserves your original goal + code blocks + recent turns, opens your target AI, and pre-fills the prompt box for you to review and send.
3. **Built-in Local Secret Shield**
   - Locally scrubs OpenAI/Anthropic/Stripe/GitHub/AWS/Google API keys, JWTs, Bearer tokens, private keys, emails, Luhn-checked card numbers, and LATAM/US tax IDs before transfer — plus custom client/company rules in Pro.
4. **Zero Lock-In & 100% Local Privacy**
   - Zero background network requests, zero analytics, zero cloud accounts.
   - Export your entire vault to clean Markdown (`.md`) anytime for free, or full JSON backup/restore in Pro.
   - Built-in automatic **English / Spanish** interface detection with 1-click toggle.

## Load Unpacked Locally (Chrome)

1. Download or clone this repository.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Click **Load unpacked** and select the `extension/` folder.
4. Click the **ContextRelay** toolbar icon to dock the Side Panel beside ChatGPT, Claude, Gemini, Perplexity, DeepSeek, or Grok.

## Run Automated Tests

```bash
python -m unittest discover -s tests -v
```

## License

MIT License — see [LICENSE](LICENSE).
