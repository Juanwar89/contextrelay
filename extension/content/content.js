(() => {
  'use strict';

  if (window.__CONTEXTRELAY_CONTENT_LOADED__) {
    return;
  }
  window.__CONTEXTRELAY_CONTENT_LOADED__ = true;

  const PLATFORMS = [
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      hosts: ['chatgpt.com', 'chat.openai.com'],
      composerSelectors: [
        '#prompt-textarea',
        'div.ProseMirror[contenteditable="true"]',
        'textarea[data-id]',
        'textarea'
      ],
      turnSelectors: [
        { role: 'user', selector: '[data-message-author-role="user"]' },
        { role: 'assistant', selector: '[data-message-author-role="assistant"]' }
      ]
    },
    {
      id: 'claude',
      name: 'Claude',
      hosts: ['claude.ai'],
      composerSelectors: [
        'div.ProseMirror[contenteditable="true"]',
        '[data-testid="chat-input"]',
        'div[contenteditable="true"][role="textbox"]',
        'textarea'
      ],
      turnSelectors: [
        { role: 'user', selector: '[data-testid="user-message"]' },
        { role: 'assistant', selector: '.font-claude-message, [data-testid="assistant-message"], [data-is-streaming]' }
      ]
    },
    {
      id: 'gemini',
      name: 'Gemini',
      hosts: ['gemini.google.com'],
      composerSelectors: [
        'rich-textarea .ql-editor[contenteditable="true"]',
        'div.ql-editor[contenteditable="true"]',
        'div[contenteditable="true"][role="textbox"]',
        'textarea'
      ],
      turnSelectors: [
        { role: 'user', selector: 'user-query, .user-query-container, [data-test-id="user-query"]' },
        { role: 'assistant', selector: 'model-response, .model-response-text, message-content' }
      ]
    },
    {
      id: 'perplexity',
      name: 'Perplexity',
      hosts: ['www.perplexity.ai', 'perplexity.ai'],
      composerSelectors: [
        'textarea[placeholder]',
        'div[contenteditable="true"][role="textbox"]',
        'div[contenteditable="true"]',
        'textarea'
      ],
      turnSelectors: [
        { role: 'user', selector: 'h1, [data-testid="query-text"], .break-words.font-display' },
        { role: 'assistant', selector: '.prose, [data-testid="answer-content"]' }
      ]
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      hosts: ['chat.deepseek.com'],
      composerSelectors: [
        'textarea#chat-input',
        'textarea[placeholder]',
        'textarea',
        'div[contenteditable="true"]'
      ],
      turnSelectors: [
        { role: 'user', selector: '.fbb737a4, [data-role="user"]' },
        { role: 'assistant', selector: '.ds-markdown, [data-role="assistant"]' }
      ]
    },
    {
      id: 'grok',
      name: 'Grok',
      hosts: ['grok.com'],
      composerSelectors: [
        'div.ProseMirror[contenteditable="true"]',
        'textarea[aria-label]',
        'textarea',
        'div[contenteditable="true"]'
      ],
      turnSelectors: [
        { role: 'user', selector: '[data-testid="user-message"], .message-bubble.user' },
        { role: 'assistant', selector: '[data-testid="assistant-message"], .message-bubble.assistant, .response-content-markdown' }
      ]
    }
  ];

  function detectCurrentPlatform() {
    const host = window.location.hostname.toLowerCase();
    return PLATFORMS.find((p) => p.hosts.includes(host)) || null;
  }

  const CURRENT_PLATFORM = detectCurrentPlatform();
  if (!CURRENT_PLATFORM) {
    return;
  }

  const state = {
    cards: [],
    lang: 'en',
    showFloatingButton: true,
    pickerOpen: false,
    pickerMode: 'manual',
    slashQuery: '',
    selectedIndex: 0,
    filteredCards: [],
    toastTimer: null
  };

  function isElementVisible(el) {
    if (!el || !el.isConnected) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 14) {
      return false;
    }
    const style = window.getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none';
  }

  function findComposer() {
    for (const selector of CURRENT_PLATFORM.composerSelectors) {
      const nodes = document.querySelectorAll(selector);
      for (const node of nodes) {
        if (isElementVisible(node)) {
          return node;
        }
      }
    }
    const fallback = document.querySelector('textarea, div[contenteditable="true"]');
    return isElementVisible(fallback) ? fallback : null;
  }

  function getComposerText(composer) {
    if (!composer) {
      return '';
    }
    if (composer.tagName === 'TEXTAREA' || composer.tagName === 'INPUT') {
      return composer.value || '';
    }
    return composer.innerText || composer.textContent || '';
  }

  function setNativeTextareaValue(textarea, nextValue) {
    const proto = textarea.tagName === 'INPUT'
      ? HTMLInputElement.prototype
      : HTMLTextAreaElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && typeof descriptor.set === 'function') {
      descriptor.set.call(textarea, nextValue);
    } else {
      textarea.value = nextValue;
    }
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function injectTextIntoComposer(text, { replaceSlashToken = false, replaceAll = false } = {}) {
    const composer = findComposer();
    if (!composer) {
      return false;
    }

    composer.focus();

    if (composer.tagName === 'TEXTAREA' || composer.tagName === 'INPUT') {
      const current = composer.value || '';
      let nextValue;
      if (replaceAll) {
        nextValue = text;
      } else if (replaceSlashToken) {
        const cleaned = current.replace(/(^|\s)\/[a-z0-9_-]*$/i, '$1');
        const joiner = cleaned.length > 0 && !cleaned.endsWith('\n') && !cleaned.endsWith(' ') ? '\n\n' : '';
        nextValue = `${cleaned}${joiner}${text}`;
      } else {
        const joiner = current.trim().length > 0 ? '\n\n' : '';
        nextValue = `${current}${joiner}${text}`;
      }
      setNativeTextareaValue(composer, nextValue);
      composer.selectionStart = nextValue.length;
      composer.selectionEnd = nextValue.length;
      return true;
    }

    // Contenteditable editors (ProseMirror, Quill, Lexical)
    const selection = window.getSelection();
    if (replaceAll) {
      const range = document.createRange();
      range.selectNodeContents(composer);
      selection.removeAllRanges();
      selection.addRange(range);
    } else if (replaceSlashToken) {
      const currentText = getComposerText(composer);
      const tokenMatch = currentText.match(/(?:^|\s)(\/[a-z0-9_-]*)$/i);
      if (tokenMatch && tokenMatch[1]) {
        const deleteCount = tokenMatch[1].length;
        for (let i = 0; i < deleteCount; i += 1) {
          document.execCommand('delete', false);
        }
      }
    } else {
      const range = document.createRange();
      range.selectNodeContents(composer);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
      const existing = getComposerText(composer).trim();
      if (existing.length > 0) {
        text = `\n\n${text}`;
      }
    }

    let inserted = false;
    try {
      inserted = document.execCommand('insertText', false, text);
    } catch {
      inserted = false;
    }

    if (!inserted) {
      const lines = text.split('\n');
      const frag = document.createDocumentFragment();
      lines.forEach((line, idx) => {
        if (idx > 0) {
          frag.appendChild(document.createElement('br'));
        }
        frag.appendChild(document.createTextNode(line));
      });
      if (replaceAll) {
        composer.textContent = '';
      }
      composer.appendChild(frag);
      composer.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    }

    return true;
  }

  function extractFormattedNodeText(rootNode) {
    const clone = rootNode.cloneNode(true);
    const codeBlocks = clone.querySelectorAll('pre');
    for (const pre of codeBlocks) {
      const codeEl = pre.querySelector('code');
      const rawCode = (codeEl ? codeEl.textContent : pre.textContent) || '';
      const langClass = codeEl?.className?.match(/language-([a-z0-9_+-]+)/i);
      const lang = langClass ? langClass[1] : '';
      const fenced = `\n\`\`\`${lang}\n${rawCode.trim()}\n\`\`\`\n`;
      pre.replaceWith(document.createTextNode(fenced));
    }
    const noise = clone.querySelectorAll('button, svg, nav, style, script, [aria-hidden="true"]');
    for (const el of noise) {
      el.remove();
    }
    return (clone.innerText || clone.textContent || '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function extractActiveConversation() {
    const collected = [];
    const seenNodes = new Set();

    for (const spec of CURRENT_PLATFORM.turnSelectors) {
      const nodes = document.querySelectorAll(spec.selector);
      for (const node of nodes) {
        if (seenNodes.has(node)) {
          continue;
        }
        // Skip nested duplicates
        let hasSeenAncestor = false;
        let parent = node.parentElement;
        while (parent) {
          if (seenNodes.has(parent)) {
            hasSeenAncestor = true;
            break;
          }
          parent = parent.parentElement;
        }
        if (hasSeenAncestor) {
          continue;
        }
        const text = extractFormattedNodeText(node);
        if (text.length >= 2) {
          seenNodes.add(node);
          collected.push({ node, role: spec.role, content: text });
        }
      }
    }

    // Sort in exact DOM document order
    collected.sort((a, b) => {
      const pos = a.node.compareDocumentPosition(b.node);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
        return -1;
      }
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) {
        return 1;
      }
      return 0;
    });

    // Fallback heuristic if platform changed DOM selectors
    if (collected.length === 0) {
      const mainArea = document.querySelector('main') || document.body;
      const articles = mainArea.querySelectorAll('article, [role="article"]');
      let index = 0;
      for (const article of articles) {
        const text = extractFormattedNodeText(article);
        if (text.length >= 4) {
          collected.push({
            node: article,
            role: index % 2 === 0 ? 'user' : 'assistant',
            content: text
          });
          index += 1;
        }
      }
    }

    const turns = collected.map(({ role, content }) => ({ role, content }));
    return {
      platformId: CURRENT_PLATFORM.id,
      platformName: CURRENT_PLATFORM.name,
      title: document.title.replace(/\s*[-|–—]\s*(ChatGPT|Claude|Gemini|Perplexity|DeepSeek|Grok).*$/i, '').trim(),
      turns
    };
  }

  // Shadow DOM UI Mount (isolated from host AI page CSS)
  const shadowHost = document.createElement('div');
  shadowHost.id = 'contextrelay-shadow-host';
  const shadowRoot = shadowHost.attachShadow({ mode: 'open' });

  const uiStyle = document.createElement('style');
  uiStyle.textContent = `
    :host {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      color: #0F172A;
    }
    * { box-sizing: border-box; }
    .cr-fab {
      position: fixed;
      right: 18px;
      bottom: 84px;
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      height: 36px;
      padding: 0 13px;
      border-radius: 999px;
      border: 1px solid #CBD5E1;
      background: rgba(255, 255, 255, 0.96);
      color: #0F172A;
      font-size: 12.5px;
      font-weight: 600;
      letter-spacing: -0.01em;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(15, 23, 42, 0.12);
      transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
    }
    .cr-fab:hover {
      border-color: #1D4ED8;
      transform: translateY(-1px);
      box-shadow: 0 8px 24px rgba(29, 78, 216, 0.18);
    }
    .cr-fab[hidden] { display: none; }
    .cr-fab-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #1D4ED8;
      flex-shrink: 0;
    }
    .cr-fab-kbd {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: #64748B;
      background: #F1F5F9;
      border: 1px solid #E2E8F0;
      border-radius: 5px;
      padding: 1px 5px;
    }
    .cr-picker {
      position: fixed;
      right: 18px;
      bottom: 130px;
      width: 340px;
      max-width: calc(100vw - 32px);
      pointer-events: auto;
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      border-radius: 14px;
      box-shadow: 0 18px 42px rgba(15, 23, 42, 0.18);
      overflow: hidden;
    }
    .cr-picker[hidden] { display: none; }
    .cr-picker-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      background: #F8FAFC;
      border-bottom: 1px solid #E2E8F0;
      gap: 8px;
    }
    .cr-picker-title {
      font-size: 12px;
      font-weight: 700;
      color: #0F172A;
    }
    .cr-picker-head-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .cr-picker-md-btn {
      border: 1px solid #CBD5E1;
      background: #FFFFFF;
      color: #1D4ED8;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 6px;
      cursor: pointer;
    }
    .cr-picker-md-btn:hover {
      background: #EFF6FF;
      border-color: #93C5FD;
    }
    .cr-picker-close {
      border: none;
      background: transparent;
      color: #64748B;
      font-size: 15px;
      line-height: 1;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 6px;
    }
    .cr-picker-close:hover { background: #E2E8F0; color: #0F172A; }
    .cr-picker-search-wrap {
      padding: 8px 10px;
      border-bottom: 1px solid #F1F5F9;
    }
    .cr-picker-search {
      width: 100%;
      padding: 7px 10px;
      font-size: 13px;
      border: 1px solid #CBD5E1;
      border-radius: 8px;
      color: #0F172A;
      background: #FFFFFF;
      outline: none;
    }
    .cr-picker-search:focus {
      border-color: #1D4ED8;
      box-shadow: 0 0 0 2px rgba(29, 78, 216, 0.14);
    }
    .cr-picker-list {
      max-height: 260px;
      overflow-y: auto;
      padding: 6px;
    }
    .cr-picker-item {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 3px;
      text-align: left;
      padding: 8px 10px;
      border: 1px solid transparent;
      border-radius: 9px;
      background: transparent;
      cursor: pointer;
      color: #0F172A;
    }
    .cr-picker-item:hover,
    .cr-picker-item[data-active="true"] {
      background: #EFF6FF;
      border-color: #BFDBFE;
    }
    .cr-item-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .cr-item-title {
      font-size: 13px;
      font-weight: 600;
      color: #0F172A;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cr-item-slug {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: #1D4ED8;
      background: #DBEAFE;
      padding: 1px 6px;
      border-radius: 5px;
      flex-shrink: 0;
    }
    .cr-item-meta {
      font-size: 11.5px;
      color: #64748B;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cr-picker-empty {
      padding: 16px 12px;
      text-align: center;
      font-size: 12.5px;
      color: #64748B;
    }
    .cr-toast {
      position: fixed;
      top: 18px;
      right: 18px;
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      max-width: 390px;
      padding: 10px 14px;
      border-radius: 11px;
      background: #0F172A;
      color: #FFFFFF;
      font-size: 13px;
      line-height: 1.35;
      box-shadow: 0 12px 30px rgba(15, 23, 42, 0.25);
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .cr-toast[hidden] { display: none; }
    .cr-toast[data-variant="warning"] {
      background: #92400E;
    }
    .cr-toast-btn {
      flex-shrink: 0;
      border: 1px solid rgba(255, 255, 255, 0.3);
      background: rgba(255, 255, 255, 0.14);
      color: #FFFFFF;
      font-size: 12px;
      font-weight: 600;
      padding: 4px 9px;
      border-radius: 7px;
      cursor: pointer;
    }
    .cr-toast-btn:hover { background: rgba(255, 255, 255, 0.24); }
  `;

  const fabBtn = document.createElement('button');
  fabBtn.type = 'button';
  fabBtn.className = 'cr-fab';
  fabBtn.setAttribute('aria-label', 'ContextRelay Quick Inject');
  const fabDot = document.createElement('span');
  fabDot.className = 'cr-fab-dot';
  const fabLabel = document.createElement('span');
  fabLabel.textContent = 'ContextRelay';
  const fabKbd = document.createElement('span');
  fabKbd.className = 'cr-fab-kbd';
  fabKbd.textContent = '/';
  fabBtn.append(fabDot, fabLabel, fabKbd);

  const pickerEl = document.createElement('div');
  pickerEl.className = 'cr-picker';
  pickerEl.hidden = true;
  pickerEl.setAttribute('role', 'dialog');
  pickerEl.setAttribute('aria-label', 'ContextRelay Quick Inject');

  const pickerHead = document.createElement('div');
  pickerHead.className = 'cr-picker-head';
  const pickerTitle = document.createElement('span');
  pickerTitle.className = 'cr-picker-title';
  pickerTitle.textContent = 'ContextRelay · Quick Insert';
  const pickerHeadActions = document.createElement('div');
  pickerHeadActions.className = 'cr-picker-head-actions';
  const pickerMdBtn = document.createElement('button');
  pickerMdBtn.type = 'button';
  pickerMdBtn.className = 'cr-picker-md-btn';
  pickerMdBtn.textContent = '↓ .md';
  pickerMdBtn.title = 'Export active chat as Markdown (.md)';
  const pickerClose = document.createElement('button');
  pickerClose.type = 'button';
  pickerClose.className = 'cr-picker-close';
  pickerClose.textContent = '×';
  pickerClose.setAttribute('aria-label', 'Close');
  pickerHeadActions.append(pickerMdBtn, pickerClose);
  pickerHead.append(pickerTitle, pickerHeadActions);

  const pickerSearchWrap = document.createElement('div');
  pickerSearchWrap.className = 'cr-picker-search-wrap';
  const pickerSearch = document.createElement('input');
  pickerSearch.type = 'text';
  pickerSearch.className = 'cr-picker-search';
  pickerSearch.placeholder = 'Filter by title, /slug, or folder…';
  pickerSearchWrap.appendChild(pickerSearch);

  const pickerList = document.createElement('div');
  pickerList.className = 'cr-picker-list';
  pickerEl.append(pickerHead, pickerSearchWrap, pickerList);

  const toastEl = document.createElement('div');
  toastEl.className = 'cr-toast';
  toastEl.hidden = true;
  toastEl.setAttribute('role', 'status');
  const toastMsg = document.createElement('span');
  const toastActionBtn = document.createElement('button');
  toastActionBtn.type = 'button';
  toastActionBtn.className = 'cr-toast-btn';
  toastActionBtn.hidden = true;
  toastEl.append(toastMsg, toastActionBtn);

  shadowRoot.append(uiStyle, fabBtn, pickerEl, toastEl);

  function mountShadowUi() {
    if (shadowHost.isConnected || !document.documentElement) {
      return;
    }
    requestAnimationFrame(() => {
      if (!shadowHost.isConnected && document.documentElement) {
        document.documentElement.appendChild(shadowHost);
      }
    });
  }

  function showToast(message, { variant = 'success', actionLabel = '', onAction = null, durationMs = 4500 } = {}) {
    mountShadowUi();
    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
    }
    requestAnimationFrame(() => {
      toastEl.dataset.variant = variant;
      toastMsg.textContent = message;
      if (actionLabel && typeof onAction === 'function') {
        toastActionBtn.textContent = actionLabel;
        toastActionBtn.hidden = false;
        toastActionBtn.onclick = () => {
          onAction();
          toastEl.hidden = true;
        };
      } else {
        toastActionBtn.hidden = true;
        toastActionBtn.onclick = null;
      }
      toastEl.hidden = false;
    });
    state.toastTimer = setTimeout(() => {
      requestAnimationFrame(() => {
        toastEl.hidden = true;
      });
    }, durationMs);
  }

  async function refreshVaultCards() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'CR_GET_VAULT_CARDS' });
      if (response?.ok) {
        state.cards = response.cards || [];
        state.lang = response.lang || 'en';
        state.showFloatingButton = response.showFloatingButton !== false;
        requestAnimationFrame(() => {
          fabBtn.hidden = !state.showFloatingButton;
          pickerTitle.textContent = state.lang === 'es'
            ? 'ContextRelay · Insertar Rápido'
            : 'ContextRelay · Quick Insert';
          pickerSearch.placeholder = state.lang === 'es'
            ? 'Buscar por título, /comando o carpeta…'
            : 'Filter by title, /slug, or folder…';
        });
      }
    } catch {
      // Extension context may be reloading.
    }
  }

  function renderPickerList(query = '') {
    const q = String(query || '').trim().toLowerCase().replace(/^\/+/, '');
    const sorted = [...state.cards].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    const matches = q
      ? sorted.filter((card) => {
          const hay = `${card.title} ${card.slug} ${card.folderPath} ${(card.tags || []).join(' ')}`.toLowerCase();
          return hay.includes(q);
        })
      : sorted;

    state.filteredCards = matches.slice(0, 12);
    if (state.selectedIndex >= state.filteredCards.length) {
      state.selectedIndex = 0;
    }

    requestAnimationFrame(() => {
      pickerList.textContent = '';
      if (state.filteredCards.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'cr-picker-empty';
        empty.textContent = state.lang === 'es'
          ? 'No se encontraron tarjetas. Crea una desde el panel lateral de ContextRelay.'
          : 'No matching context cards. Create one in the ContextRelay Side Panel.';
        pickerList.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      state.filteredCards.forEach((card, index) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cr-picker-item';
        btn.dataset.active = index === state.selectedIndex ? 'true' : 'false';

        const top = document.createElement('div');
        top.className = 'cr-item-top';
        const title = document.createElement('span');
        title.className = 'cr-item-title';
        title.textContent = card.title;
        const slug = document.createElement('span');
        slug.className = 'cr-item-slug';
        slug.textContent = `/${card.slug}`;
        top.append(title, slug);

        const meta = document.createElement('div');
        meta.className = 'cr-item-meta';
        const snippet = card.content.replace(/\s+/g, ' ').slice(0, 62);
        meta.textContent = `${card.folderPath} · ${snippet}`;

        btn.append(top, meta);
        btn.addEventListener('click', () => {
          selectCardFromPicker(card);
        });
        frag.appendChild(btn);
      });
      pickerList.appendChild(frag);
    });
  }

  function resolveInlineBuiltins(rawContent) {
    const now = new Date();
    const isoDate = now.toISOString().slice(0, 10);
    const shortTime = now.toTimeString().slice(0, 5);
    return String(rawContent || '').replace(/\{\{\s*(date|time|datetime)\s*\}\}/gi, (_m, key) => {
      const k = key.toLowerCase();
      if (k === 'date') {
        return isoDate;
      }
      if (k === 'time') {
        return shortTime;
      }
      return `${isoDate} ${shortTime}`;
    });
  }

  function downloadMarkdownInPage(filename, content) {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportCurrentChatAsMarkdown() {
    closePicker();
    const extracted = extractActiveConversation();
    if (!extracted.turns || extracted.turns.length === 0) {
      showToast(
        state.lang === 'es'
          ? 'No hay mensajes visibles para exportar todavía.'
          : 'No visible chat messages to export yet.',
        { variant: 'warning' }
      );
      return;
    }
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'CR_FORMAT_CHAT_MD',
        platformName: extracted.platformName,
        title: extracted.title,
        sourceUrl: window.location.href,
        turns: extracted.turns
      });
      if (response?.ok && response.markdown) {
        downloadMarkdownInPage(response.filename, response.markdown);
        showToast(
          state.lang === 'es'
            ? `Exportados ${response.turnCount} mensajes a ${response.filename}`
            : `Exported ${response.turnCount} messages to ${response.filename}`
        );
      }
    } catch {
      showToast('Export failed — try from the ContextRelay Side Panel.', { variant: 'warning' });
    }
  }

  async function selectCardFromPicker(card) {
    if (!card) {
      return;
    }
    const replaceSlashToken = state.pickerMode === 'slash';
    closePicker();
    const resolvedText = resolveInlineBuiltins(card.content);
    const ok = injectTextIntoComposer(resolvedText, { replaceSlashToken });
    if (ok) {
      showToast(
        state.lang === 'es'
          ? `Insertada "${card.title}"`
          : `Inserted "${card.title}"`
      );
      try {
        await chrome.runtime.sendMessage({ type: 'CR_RECORD_CARD_USE', cardId: card.id });
      } catch {
        // Non-critical
      }
    } else {
      showToast(
        state.lang === 'es'
          ? 'No se encontró el cuadro de chat. Haz clic en el prompt e intenta de nuevo.'
          : 'Chat prompt box not ready. Click inside the prompt and try again.',
        { variant: 'warning' }
      );
    }
  }

  async function openPicker({ mode = 'manual', query = '' } = {}) {
    mountShadowUi();
    await refreshVaultCards();
    state.pickerOpen = true;
    state.pickerMode = mode;
    state.slashQuery = query;
    state.selectedIndex = 0;
    requestAnimationFrame(() => {
      pickerEl.hidden = false;
      pickerSearch.value = query;
      if (mode === 'manual') {
        pickerSearch.focus();
      }
    });
    renderPickerList(query);
  }

  function closePicker() {
    state.pickerOpen = false;
    state.slashQuery = '';
    requestAnimationFrame(() => {
      pickerEl.hidden = true;
    });
  }

  fabBtn.addEventListener('click', () => {
    if (state.pickerOpen) {
      closePicker();
    } else {
      openPicker({ mode: 'manual', query: '' });
    }
  });

  pickerMdBtn.addEventListener('click', () => exportCurrentChatAsMarkdown());
  pickerClose.addEventListener('click', () => closePicker());

  pickerSearch.addEventListener('input', () => {
    state.selectedIndex = 0;
    renderPickerList(pickerSearch.value);
  });

  pickerSearch.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closePicker();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (state.filteredCards.length > 0) {
        state.selectedIndex = (state.selectedIndex + 1) % state.filteredCards.length;
        renderPickerList(pickerSearch.value);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (state.filteredCards.length > 0) {
        state.selectedIndex = (state.selectedIndex - 1 + state.filteredCards.length) % state.filteredCards.length;
        renderPickerList(pickerSearch.value);
      }
    } else if (event.key === 'Enter' && state.filteredCards[state.selectedIndex]) {
      event.preventDefault();
      selectCardFromPicker(state.filteredCards[state.selectedIndex]);
    }
  });

  // Inline "/" slash trigger on the active AI composer
  document.addEventListener('input', (event) => {
    const target = event.target;
    if (!target || target === shadowHost) {
      return;
    }
    const composer = findComposer();
    if (!composer || (target !== composer && !composer.contains(target))) {
      return;
    }

    const text = getComposerText(composer);
    const match = text.match(/(?:^|\s)\/([a-z0-9_-]{0,24})$/i);
    if (match) {
      const query = match[1] || '';
      if (!state.pickerOpen) {
        openPicker({ mode: 'slash', query });
      } else if (state.pickerMode === 'slash') {
        state.slashQuery = query;
        state.selectedIndex = 0;
        pickerSearch.value = query;
        renderPickerList(query);
      }
    } else if (state.pickerOpen && state.pickerMode === 'slash') {
      closePicker();
    }
  }, true);

  document.addEventListener('keydown', (event) => {
    if (!state.pickerOpen || state.pickerMode !== 'slash') {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closePicker();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (state.filteredCards.length > 0) {
        state.selectedIndex = (state.selectedIndex + 1) % state.filteredCards.length;
        renderPickerList(state.slashQuery);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (state.filteredCards.length > 0) {
        state.selectedIndex = (state.selectedIndex - 1 + state.filteredCards.length) % state.filteredCards.length;
        renderPickerList(state.slashQuery);
      }
    } else if ((event.key === 'Enter' || event.key === 'Tab') && state.filteredCards[state.selectedIndex]) {
      event.preventDefault();
      event.stopPropagation();
      selectCardFromPicker(state.filteredCards[state.selectedIndex]);
    }
  }, true);

  // Check & auto-fill any pending Cross-AI Handoff targeted at this platform
  async function waitForComposer(timeoutMs = 12000) {
    const existing = findComposer();
    if (existing) {
      return existing;
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (el) => {
        if (settled) {
          return;
        }
        settled = true;
        observer.disconnect();
        clearInterval(interval);
        clearTimeout(timer);
        resolve(el);
      };
      const check = () => {
        const found = findComposer();
        if (found) {
          done(found);
        }
      };
      const observer = new MutationObserver(check);
      observer.observe(document.documentElement, { childList: true, subtree: true });
      const interval = setInterval(check, 400);
      const timer = setTimeout(() => done(null), timeoutMs);
    });
  }

  async function processPendingHandoff() {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'CR_GET_PENDING_HANDOFF',
        platformId: CURRENT_PLATFORM.id
      });
      const pending = response?.pending;
      if (!pending || !pending.brief) {
        return;
      }

      const composer = await waitForComposer(12000);
      await chrome.runtime.sendMessage({ type: 'CR_CLEAR_PENDING_HANDOFF' });

      const copyBrief = async () => {
        try {
          await navigator.clipboard.writeText(pending.brief);
        } catch {
          // Clipboard permission fallback
        }
      };

      if (composer && injectTextIntoComposer(pending.brief, { replaceAll: true })) {
        showToast(
          state.lang === 'es'
            ? `Traspaso listo desde ${pending.sourcePlatformName} — revisa y pulsa Enter`
            : `Handoff ready from ${pending.sourcePlatformName} — review & press Enter`,
          {
            actionLabel: state.lang === 'es' ? 'Copiar' : 'Copy',
            onAction: copyBrief,
            durationMs: 7000
          }
        );
      } else {
        await copyBrief();
        showToast(
          state.lang === 'es'
            ? 'Resumen de traspaso copiado. Inicia sesión o haz clic en el chat y pega (Ctrl+V).'
            : 'Handoff brief copied. Sign in or click the chat box and paste (Ctrl+V).',
          {
            variant: 'warning',
            actionLabel: state.lang === 'es' ? 'Copiar otra vez' : 'Copy again',
            onAction: copyBrief,
            durationMs: 8000
          }
        );
      }
    } catch {
      // Non-critical
    }
  }

  // Listen for Side Panel & Service Worker messages
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    (async () => {
      try {
        switch (message?.type) {
          case 'CR_PING':
            sendResponse({
              ok: true,
              platformId: CURRENT_PLATFORM.id,
              platformName: CURRENT_PLATFORM.name
            });
            return;

          case 'CR_INJECT_TEXT': {
            const text = String(message.text || '');
            const ok = injectTextIntoComposer(text, { replaceAll: Boolean(message.replaceAll) });
            if (ok && message.title) {
              showToast(
                state.lang === 'es'
                  ? `Insertada "${message.title}"`
                  : `Inserted "${message.title}"`
              );
            }
            sendResponse({ ok, platformName: CURRENT_PLATFORM.name });
            return;
          }

          case 'CR_EXTRACT_CONVERSATION': {
            const data = extractActiveConversation();
            sendResponse({ ok: true, data });
            return;
          }

          case 'CR_TOGGLE_PICKER': {
            if (state.pickerOpen) {
              closePicker();
            } else {
              await openPicker({ mode: 'manual', query: '' });
            }
            sendResponse({ ok: true });
            return;
          }

          case 'CR_SHOW_TOAST': {
            showToast(String(message.message || ''), { variant: message.variant || 'success' });
            sendResponse({ ok: true });
            return;
          }

          case 'CR_REFRESH_SETTINGS': {
            await refreshVaultCards();
            sendResponse({ ok: true });
            return;
          }

          default:
            sendResponse({ ok: false, error: 'UNKNOWN_CONTENT_MESSAGE' });
        }
      } catch (error) {
        sendResponse({ ok: false, error: String(error?.message || error) });
      }
    })();

    return true;
  });

  // Boot cleanly
  (async () => {
    mountShadowUi();
    await refreshVaultCards();
    await processPendingHandoff();
  })();
})();
