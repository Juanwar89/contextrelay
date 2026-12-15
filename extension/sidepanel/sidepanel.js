/**
 * ContextRelay Side Panel Controller
 * Pure async/await, safe DOM APIs, native <dialog> modals, 100% local storage.
 */

import { AI_PLATFORMS, detectPlatformFromUrl } from '../lib/platforms.js';
import { formatRedactionSummary, redactSecrets } from '../lib/redactor.js';
import {
  buildHandoffBrief,
  estimateTokens,
  extractTemplateVariables,
  formatChatAsMarkdown,
  parseManualTranscript,
  resolveTemplateVariables
} from '../lib/handoff.js';
import { resolveLang, t } from '../lib/i18n.js';
import {
  FREE_LIMITS,
  PRO_CHECKOUT_URL,
  activateLicenseKey,
  buildOrderedFolderTree,
  createFolder,
  deactivateLicenseKey,
  deleteCard,
  deleteFolder,
  exportVaultAsMarkdown,
  getDescendantFolderIds,
  getFolderPath,
  importVaultJsonBackup,
  incrementCardUsage,
  isProVault,
  loadVault,
  restoreStarterTemplates,
  slugify,
  togglePinCard,
  updateFolder,
  updateSettings,
  upsertCard
} from '../lib/storage.js';

const uiState = {
  vault: null,
  lang: 'en',
  activeTab: 'vault',
  activeFolderId: 'all',
  searchQuery: '',
  activePlatform: null,
  activeTabId: null,
  capturedSourceName: 'Previous AI',
  capturedTitle: '',
  capturedTurns: [],
  turnsToKeep: 6,
  pendingDelete: null,
  pendingVarAction: null,
  toastTimer: null
};

const els = {
  tierBadgeBtn: document.getElementById('tierBadgeBtn'),
  platformStatus: document.getElementById('platformStatus'),
  platformStatusText: document.getElementById('platformStatusText'),
  langToggleBtn: document.getElementById('langToggleBtn'),
  toastBanner: document.getElementById('toastBanner'),
  tabButtons: Array.from(document.querySelectorAll('.tab-btn')),
  panels: {
    vault: document.getElementById('panelVault'),
    handoff: document.getElementById('panelHandoff'),
    settings: document.getElementById('panelSettings')
  },
  // Vault
  searchInput: document.getElementById('searchInput'),
  newFolderBtn: document.getElementById('newFolderBtn'),
  newCardBtn: document.getElementById('newCardBtn'),
  folderTree: document.getElementById('folderTree'),
  cardsList: document.getElementById('cardsList'),
  emptyCardsState: document.getElementById('emptyCardsState'),
  usageSummary: document.getElementById('usageSummary'),
  // Handoff
  captureChatBtn: document.getElementById('captureChatBtn'),
  exportChatMdBtn: document.getElementById('exportChatMdBtn'),
  captureMetaText: document.getElementById('captureMetaText'),
  manualTranscriptInput: document.getElementById('manualTranscriptInput'),
  buildManualBtn: document.getElementById('buildManualBtn'),
  handoffShieldToggle: document.getElementById('handoffShieldToggle'),
  shieldStatusPill: document.getElementById('shieldStatusPill'),
  turnsSegmented: document.getElementById('turnsSegmented'),
  handoffBriefInput: document.getElementById('handoffBriefInput'),
  saveBriefCardBtn: document.getElementById('saveBriefCardBtn'),
  copyBriefBtn: document.getElementById('copyBriefBtn'),
  handoffQuotaLabel: document.getElementById('handoffQuotaLabel'),
  targetAiGrid: document.getElementById('targetAiGrid'),
  // Settings
  settingsTierPill: document.getElementById('settingsTierPill'),
  settingsPlanDesc: document.getElementById('settingsPlanDesc'),
  getProLink: document.getElementById('getProLink'),
  licenseKeyInput: document.getElementById('licenseKeyInput'),
  activateKeyBtn: document.getElementById('activateKeyBtn'),
  deactivateKeyBtn: document.getElementById('deactivateKeyBtn'),
  prefScrubDefault: document.getElementById('prefScrubDefault'),
  customScrubInput: document.getElementById('customScrubInput'),
  saveCustomTermsBtn: document.getElementById('saveCustomTermsBtn'),
  exportMdBtn: document.getElementById('exportMdBtn'),
  exportJsonBtn: document.getElementById('exportJsonBtn'),
  importJsonBtn: document.getElementById('importJsonBtn'),
  importJsonFile: document.getElementById('importJsonFile'),
  prefFloatingPill: document.getElementById('prefFloatingPill'),
  prefLangSelect: document.getElementById('prefLangSelect'),
  resetStarterBtn: document.getElementById('resetStarterBtn'),
  // Dialogs
  cardDialog: document.getElementById('cardDialog'),
  cardForm: document.getElementById('cardForm'),
  cardDialogTitle: document.getElementById('cardDialogTitle'),
  cardIdField: document.getElementById('cardIdField'),
  cardTitleField: document.getElementById('cardTitleField'),
  cardSlugField: document.getElementById('cardSlugField'),
  cardFolderField: document.getElementById('cardFolderField'),
  cardTagsField: document.getElementById('cardTagsField'),
  cardContentField: document.getElementById('cardContentField'),
  cardTokensHint: document.getElementById('cardTokensHint'),
  testCardShieldBtn: document.getElementById('testCardShieldBtn'),
  cardShieldPreview: document.getElementById('cardShieldPreview'),
  folderDialog: document.getElementById('folderDialog'),
  folderForm: document.getElementById('folderForm'),
  folderDialogTitle: document.getElementById('folderDialogTitle'),
  folderIdField: document.getElementById('folderIdField'),
  folderNameField: document.getElementById('folderNameField'),
  folderParentField: document.getElementById('folderParentField'),
  deleteDialog: document.getElementById('deleteDialog'),
  deleteConfirmMsg: document.getElementById('deleteConfirmMsg'),
  confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),
  upgradeDialog: document.getElementById('upgradeDialog'),
  upgradeReasonNote: document.getElementById('upgradeReasonNote'),
  upgradeCheckoutLink: document.getElementById('upgradeCheckoutLink'),
  openLicenseEntryBtn: document.getElementById('openLicenseEntryBtn'),
  varsDialog: document.getElementById('varsDialog'),
  varsForm: document.getElementById('varsForm'),
  varsFieldsContainer: document.getElementById('varsFieldsContainer'),
  skipVarsBtn: document.getElementById('skipVarsBtn')
};

function hasChromeTabs() {
  return Boolean(typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.query === 'function');
}

function showToast(message, variant = 'info', durationMs = 3600) {
  if (uiState.toastTimer) {
    clearTimeout(uiState.toastTimer);
  }
  requestAnimationFrame(() => {
    els.toastBanner.textContent = message;
    els.toastBanner.dataset.variant = variant;
    els.toastBanner.hidden = false;
  });
  uiState.toastTimer = setTimeout(() => {
    requestAnimationFrame(() => {
      els.toastBanner.hidden = true;
    });
  }, durationMs);
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const temp = document.createElement('textarea');
    temp.value = text;
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand('copy');
    temp.remove();
    return ok;
  }
}

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function applyStaticTranslations() {
  const lang = uiState.lang;
  document.documentElement.lang = lang;
  els.langToggleBtn.textContent = lang.toUpperCase();

  for (const node of document.querySelectorAll('[data-i18n]')) {
    const key = node.getAttribute('data-i18n');
    if (key) {
      node.textContent = t(key, lang);
    }
  }

  els.searchInput.placeholder = t('searchPlaceholder', lang);
  els.manualTranscriptInput.placeholder = t('handoffManualPlaceholder', lang);
  els.handoffBriefInput.placeholder = t('handoffPreviewPlaceholder', lang);
  els.licenseKeyInput.placeholder = t('fieldLicensePlaceholder', lang);
  els.customScrubInput.placeholder = t('settingsCustomTermsPlaceholder', lang);
  els.cardTitleField.placeholder = t('fieldTitlePlaceholder', lang);
  els.cardSlugField.placeholder = t('fieldSlugPlaceholder', lang);
  els.cardTagsField.placeholder = t('fieldTagsPlaceholder', lang);
  els.cardContentField.placeholder = t('fieldContentPlaceholder', lang);
  els.folderNameField.placeholder = t('fieldFolderNamePlaceholder', lang);
  els.getProLink.href = PRO_CHECKOUT_URL;
  els.upgradeCheckoutLink.href = PRO_CHECKOUT_URL;
}

async function refreshActiveTabStatus() {
  if (!hasChromeTabs()) {
    uiState.activePlatform = null;
    uiState.activeTabId = null;
    renderPlatformStatus();
    return;
  }
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    uiState.activeTabId = tab?.id ?? null;
    uiState.activePlatform = detectPlatformFromUrl(tab?.url || '');
  } catch {
    uiState.activePlatform = null;
    uiState.activeTabId = null;
  }
  renderPlatformStatus();
}

function renderPlatformStatus() {
  const lang = uiState.lang;
  requestAnimationFrame(() => {
    if (uiState.activePlatform) {
      els.platformStatus.dataset.connected = 'true';
      els.platformStatusText.textContent = t('activePlatformOn', lang, { name: uiState.activePlatform.name });
    } else {
      els.platformStatus.dataset.connected = 'false';
      els.platformStatusText.textContent = t('activePlatformNone', lang);
    }
  });
}

function renderTierAndUsage() {
  const vault = uiState.vault;
  const lang = uiState.lang;
  const pro = isProVault(vault);
  const tierKey = pro ? 'pro' : 'free';
  const tierLabel = t(pro ? 'tierPro' : 'tierFree', lang);

  requestAnimationFrame(() => {
    els.tierBadgeBtn.dataset.tier = tierKey;
    els.tierBadgeBtn.textContent = tierLabel;
    els.settingsTierPill.dataset.tier = tierKey;
    els.settingsTierPill.textContent = tierLabel;
    els.settingsPlanDesc.textContent = t(pro ? 'settingsPlanProDesc' : 'settingsPlanFreeDesc', lang);
    els.getProLink.hidden = pro;
    els.deactivateKeyBtn.hidden = !pro;
    if (pro && vault.license.key) {
      els.licenseKeyInput.value = vault.license.key;
    }

    if (pro) {
      els.usageSummary.textContent = t('usageProSummary', lang);
      els.handoffQuotaLabel.textContent = t('handoffUnlimited', lang);
    } else {
      const remainingHandoffs = Math.max(0, FREE_LIMITS.maxHandoffsPerWeek - vault.handoffStats.count);
      els.usageSummary.textContent = t('usageFreeSummary', lang, {
        cards: vault.cards.length,
        folders: vault.folders.length,
        handoffs: vault.handoffStats.count
      });
      els.handoffQuotaLabel.textContent = t('handoffRemaining', lang, { left: remainingHandoffs });
    }
  });
}

function renderFolderTree() {
  const vault = uiState.vault;
  const lang = uiState.lang;
  const ordered = buildOrderedFolderTree(vault.folders);

  requestAnimationFrame(() => {
    els.folderTree.textContent = '';
    const frag = document.createDocumentFragment();

    // All Cards root node
    const allRow = document.createElement('div');
    allRow.className = 'folder-row';
    allRow.dataset.active = uiState.activeFolderId === 'all' ? 'true' : 'false';
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'folder-select-btn';
    const allName = document.createElement('span');
    allName.className = 'folder-name';
    allName.textContent = t('allFolders', lang);
    const allCount = document.createElement('span');
    allCount.className = 'folder-count';
    allCount.textContent = String(vault.cards.length);
    allBtn.append(allName, allCount);
    allBtn.addEventListener('click', () => {
      uiState.activeFolderId = 'all';
      renderFolderTree();
      renderCardsList();
    });
    allRow.appendChild(allBtn);
    frag.appendChild(allRow);

    for (const { folder, depth } of ordered) {
      const descendants = getDescendantFolderIds(vault.folders, folder.id);
      const count = vault.cards.filter((c) => c.folderId && descendants.has(c.folderId)).length;

      const row = document.createElement('div');
      row.className = 'folder-row';
      row.dataset.depth = String(Math.min(2, depth));
      row.dataset.active = uiState.activeFolderId === folder.id ? 'true' : 'false';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'folder-select-btn';
      if (depth > 0) {
        const prefix = document.createElement('span');
        prefix.className = 'folder-prefix';
        prefix.textContent = '└';
        btn.appendChild(prefix);
      }
      const nameSpan = document.createElement('span');
      nameSpan.className = 'folder-name';
      nameSpan.textContent = folder.name;
      const countSpan = document.createElement('span');
      countSpan.className = 'folder-count';
      countSpan.textContent = String(count);
      btn.append(nameSpan, countSpan);
      btn.addEventListener('click', () => {
        uiState.activeFolderId = folder.id;
        renderFolderTree();
        renderCardsList();
      });

      const actions = document.createElement('div');
      actions.className = 'folder-actions';

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'mini-icon-btn';
      renameBtn.title = t('btnRename', lang);
      renameBtn.textContent = '✎';
      renameBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        openFolderDialog(folder);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mini-icon-btn delete-btn';
      delBtn.title = t('btnDelete', lang);
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        openDeleteDialog('folder', folder.id, folder.name);
      });

      actions.append(renameBtn, delBtn);
      row.append(btn, actions);
      frag.appendChild(row);
    }

    els.folderTree.appendChild(frag);
  });
}

function getFilteredCards() {
  const vault = uiState.vault;
  const query = uiState.searchQuery.trim().toLowerCase().replace(/^\/+/, '');
  let allowedFolderIds = null;

  if (uiState.activeFolderId !== 'all') {
    allowedFolderIds = getDescendantFolderIds(vault.folders, uiState.activeFolderId);
  }

  return vault.cards
    .filter((card) => {
      if (allowedFolderIds && (!card.folderId || !allowedFolderIds.has(card.folderId))) {
        return false;
      }
      if (!query) {
        return true;
      }
      const folderPath = getFolderPath(vault.folders, card.folderId, '');
      const haystack = `${card.title} ${card.slug} ${card.content} ${folderPath} ${(card.tags || []).join(' ')}`.toLowerCase();
      return haystack.includes(query);
    })
    .sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) {
        return Number(b.pinned) - Number(a.pinned);
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
}

function renderCardsList() {
  const vault = uiState.vault;
  const lang = uiState.lang;
  const cards = getFilteredCards();

  requestAnimationFrame(() => {
    els.cardsList.textContent = '';
    els.emptyCardsState.hidden = cards.length > 0;
    if (cards.length === 0) {
      return;
    }

    const frag = document.createDocumentFragment();
    for (const card of cards) {
      const article = document.createElement('article');
      article.className = 'context-card';

      const topRow = document.createElement('div');
      topRow.className = 'card-top-row';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'card-title-wrap';
      const titleEl = document.createElement('h3');
      titleEl.className = 'card-title';
      titleEl.textContent = card.title;

      const metaRow = document.createElement('div');
      metaRow.className = 'card-meta-row';
      const slugChip = document.createElement('span');
      slugChip.className = 'slug-chip';
      slugChip.textContent = `/${card.slug}`;
      const folderChip = document.createElement('span');
      folderChip.className = 'folder-chip';
      folderChip.textContent = getFolderPath(vault.folders, card.folderId, t('uncategorized', lang));
      metaRow.append(slugChip);

      const customVars = extractTemplateVariables(card.content);
      if (customVars.length > 0) {
        const varsChip = document.createElement('span');
        varsChip.className = 'vars-chip';
        varsChip.textContent = `{{${customVars.length}}}`;
        metaRow.appendChild(varsChip);
      }
      metaRow.appendChild(folderChip);
      titleWrap.append(titleEl, metaRow);

      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'pin-btn';
      pinBtn.dataset.pinned = card.pinned ? 'true' : 'false';
      pinBtn.textContent = card.pinned ? `★ ${t('btnUnpin', lang)}` : `☆ ${t('btnPin', lang)}`;
      pinBtn.addEventListener('click', () => handleTogglePin(card.id));

      topRow.append(titleWrap, pinBtn);

      const preview = document.createElement('p');
      preview.className = 'card-preview';
      preview.textContent = card.content;

      const footer = document.createElement('div');
      footer.className = 'card-footer-row';

      const primaryActions = document.createElement('div');
      primaryActions.className = 'card-primary-actions';
      const insertBtn = document.createElement('button');
      insertBtn.type = 'button';
      insertBtn.className = 'btn btn-primary btn-sm';
      insertBtn.textContent = t('btnInsert', lang);
      insertBtn.addEventListener('click', () => handleInsertCard(card));

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn btn-secondary btn-sm';
      copyBtn.textContent = t('btnCopy', lang);
      copyBtn.addEventListener('click', () => handleCopyCard(card));
      primaryActions.append(insertBtn, copyBtn);

      const secondaryActions = document.createElement('div');
      secondaryActions.className = 'card-secondary-actions';
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'link-btn';
      editBtn.textContent = t('btnEdit', lang);
      editBtn.addEventListener('click', () => openCardDialog(card));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'link-btn danger-link';
      delBtn.textContent = t('btnDelete', lang);
      delBtn.addEventListener('click', () => openDeleteDialog('card', card.id, card.title));
      secondaryActions.append(editBtn, delBtn);

      footer.append(primaryActions, secondaryActions);
      article.append(topRow, preview, footer);
      frag.appendChild(article);
    }

    els.cardsList.appendChild(frag);
  });
}

async function executeResolvedCardAction(card, resolvedText, mode = 'insert') {
  const lang = uiState.lang;
  if (mode === 'copy') {
    await copyToClipboard(resolvedText);
    showToast(t('toastCopied', lang, { title: card.title }), 'success');
    return;
  }

  await refreshActiveTabStatus();
  if (uiState.activePlatform && uiState.activeTabId && hasChromeTabs()) {
    try {
      const response = await chrome.tabs.sendMessage(uiState.activeTabId, {
        type: 'CR_INJECT_TEXT',
        text: resolvedText,
        title: card.title
      });
      if (response?.ok) {
        uiState.vault = await incrementCardUsage(card.id);
        showToast(
          t('toastInserted', lang, { title: card.title, platform: uiState.activePlatform.name }),
          'success'
        );
        return;
      }
    } catch {
      // Fall back to clipboard copy below
    }
  }

  await copyToClipboard(resolvedText);
  showToast(t('toastOpenAiFirst', lang), 'info', 4500);
}

function promptCardVariablesIfNeeded(card, mode = 'insert') {
  const customVars = extractTemplateVariables(card.content);
  if (customVars.length === 0) {
    const resolved = resolveTemplateVariables(card.content, {});
    executeResolvedCardAction(card, resolved, mode);
    return;
  }

  uiState.pendingVarAction = { card, mode, customVars };
  els.varsFieldsContainer.textContent = '';

  customVars.forEach((varName, index) => {
    const group = document.createElement('div');
    group.className = 'field-group';
    const label = document.createElement('label');
    label.className = 'field-mini-label';
    const fieldId = `crVarField_${index}`;
    label.setAttribute('for', fieldId);
    label.textContent = `{{${varName}}}`;

    const input = document.createElement('input');
    input.type = 'text';
    input.id = fieldId;
    input.className = 'text-input';
    input.dataset.varName = varName;
    input.placeholder = varName;
    group.append(label, input);
    els.varsFieldsContainer.appendChild(group);
  });

  els.varsDialog.showModal();
  els.varsFieldsContainer.querySelector('input')?.focus();
}

async function handleInsertCard(card) {
  promptCardVariablesIfNeeded(card, 'insert');
}

async function handleCopyCard(card) {
  promptCardVariablesIfNeeded(card, 'copy');
}

async function handleTogglePin(cardId) {
  const result = await togglePinCard(cardId);
  if (result.ok) {
    uiState.vault = result.vault;
    renderCardsList();
  }
}

/* ---------------- HANDOFF FLOW ---------------- */

function renderTargetAiGrid() {
  requestAnimationFrame(() => {
    els.targetAiGrid.textContent = '';
    const frag = document.createDocumentFragment();
    for (const platform of AI_PLATFORMS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'target-btn';
      btn.dataset.targetPlatform = platform.id;

      const badge = document.createElement('span');
      badge.className = 'target-badge';
      badge.dataset.platform = platform.id;
      badge.textContent = platform.shortLabel;

      const label = document.createElement('span');
      label.textContent = platform.name;

      btn.append(badge, label);
      btn.addEventListener('click', () => handleLaunchHandoff(platform));
      frag.appendChild(btn);
    }
    els.targetAiGrid.appendChild(frag);
  });
}

async function rebuildHandoffPreview() {
  const lang = uiState.lang;
  const scrubSecrets = els.handoffShieldToggle.checked;
  const customTerms = isProVault(uiState.vault) ? uiState.vault.settings.customScrubTerms : [];

  if (uiState.capturedTurns.length === 0) {
    // Still allow inspecting shield status on manually edited brief
    const raw = els.handoffBriefInput.value;
    if (!scrubSecrets) {
      els.shieldStatusPill.dataset.state = 'off';
      els.shieldStatusPill.textContent = t('handoffShieldOff', lang);
    } else if (raw.trim()) {
      const preview = redactSecrets(raw, customTerms);
      updateShieldPill(preview.totalRedacted, preview.counts);
    } else {
      els.shieldStatusPill.dataset.state = 'clean';
      els.shieldStatusPill.textContent = t('handoffShieldClean', lang);
    }
    return;
  }

  const result = await buildHandoffBrief({
    sourceName: uiState.capturedSourceName,
    targetName: 'AI Assistant',
    title: uiState.capturedTitle,
    turns: uiState.capturedTurns,
    turnsToKeep: uiState.turnsToKeep,
    scrubSecrets,
    customScrubTerms: customTerms,
    useOnDeviceAI: false,
    lang
  });

  requestAnimationFrame(() => {
    els.handoffBriefInput.value = result.brief;
    els.captureMetaText.textContent = t('handoffCapturedMeta', lang, {
      turns: result.turnCount,
      platform: uiState.capturedSourceName,
      tokens: result.tokenEstimate
    });
    els.captureMetaText.hidden = false;
    if (!scrubSecrets) {
      els.shieldStatusPill.dataset.state = 'off';
      els.shieldStatusPill.textContent = t('handoffShieldOff', lang);
    } else {
      updateShieldPill(result.redaction.totalRedacted, result.redaction.counts);
    }
  });
}

function updateShieldPill(totalRedacted, counts) {
  const lang = uiState.lang;
  if (totalRedacted > 0) {
    els.shieldStatusPill.dataset.state = 'scrubbed';
    els.shieldStatusPill.textContent = t('handoffShieldScrubbed', lang, {
      count: totalRedacted,
      details: formatRedactionSummary(counts, lang)
    });
  } else {
    els.shieldStatusPill.dataset.state = 'clean';
    els.shieldStatusPill.textContent = t('handoffShieldClean', lang);
  }
}

async function handleCaptureActiveChat() {
  const lang = uiState.lang;
  await refreshActiveTabStatus();

  if (!uiState.activePlatform || !uiState.activeTabId || !hasChromeTabs()) {
    showToast(t('handoffNotSupportedTab', lang), 'warning', 4500);
    return;
  }

  els.captureChatBtn.disabled = true;
  els.captureChatBtn.textContent = t('handoffCapturing', lang);

  try {
    const response = await chrome.tabs.sendMessage(uiState.activeTabId, {
      type: 'CR_EXTRACT_CONVERSATION'
    });
    const turns = response?.data?.turns || [];
    if (!response?.ok || turns.length === 0) {
      showToast(t('handoffNoTurns', lang), 'warning', 4500);
    } else {
      uiState.capturedSourceName = response.data.platformName || uiState.activePlatform.name;
      uiState.capturedTitle = response.data.title || '';
      uiState.capturedTurns = turns;
      await rebuildHandoffPreview();
    }
  } catch {
    showToast(t('handoffNoTurns', lang), 'warning', 4500);
  } finally {
    els.captureChatBtn.disabled = false;
    els.captureChatBtn.textContent = t('handoffCaptureBtn', lang);
  }
}

async function handleExportActiveChatMd() {
  const lang = uiState.lang;
  if (uiState.capturedTurns.length === 0) {
    if (els.manualTranscriptInput.value.trim()) {
      await handleBuildManualBrief();
    } else {
      await handleCaptureActiveChat();
    }
  }

  if (uiState.capturedTurns.length === 0) {
    return;
  }

  const customTerms = isProVault(uiState.vault) ? uiState.vault.settings.customScrubTerms : [];
  const exported = formatChatAsMarkdown({
    platformName: uiState.capturedSourceName || uiState.activePlatform?.name || 'AI Assistant',
    title: uiState.capturedTitle,
    turns: uiState.capturedTurns,
    scrubSecrets: els.handoffShieldToggle.checked,
    customScrubTerms: customTerms,
    lang
  });

  if (exported.turnCount > 0) {
    downloadTextFile(exported.filename, exported.markdown, 'text/markdown;charset=utf-8');
    showToast(
      t('toastChatExportedMd', lang, { turns: exported.turnCount, file: exported.filename }),
      'success'
    );
  }
}

async function handleSaveBriefAsCard() {
  const lang = uiState.lang;
  const brief = els.handoffBriefInput.value.trim();
  if (!brief) {
    showToast(t('handoffNoTurns', lang), 'warning');
    return;
  }
  const isoDate = new Date().toISOString().slice(0, 10);
  const titleBase = uiState.capturedTitle || `${uiState.capturedSourceName} Handoff (${isoDate})`;
  const res = await upsertCard({
    title: titleBase.slice(0, 88),
    content: brief,
    folderId: uiState.vault.folders[0]?.id || null,
    tags: ['handoff']
  });
  if (!res.ok) {
    if (res.error === 'QUOTA_CARDS') {
      openUpgradeDialog(t('toastQuotaCards', lang));
    }
    return;
  }
  uiState.vault = res.vault;
  renderFolderTree();
  renderCardsList();
  renderTierAndUsage();
  showToast(t('toastBriefSavedCard', lang), 'success');
  await notifyContentScriptsSettingsUpdated();
}

async function handleBuildManualBrief() {
  const turns = parseManualTranscript(els.manualTranscriptInput.value);
  if (turns.length === 0) {
    showToast(t('handoffNoTurns', uiState.lang), 'warning');
    return;
  }
  uiState.capturedSourceName = uiState.activePlatform?.name || 'Previous AI';
  uiState.capturedTitle = '';
  uiState.capturedTurns = turns;
  await rebuildHandoffPreview();
}

async function handleLaunchHandoff(targetPlatform) {
  const lang = uiState.lang;
  let brief = els.handoffBriefInput.value.trim();

  if (!brief) {
    await handleCaptureActiveChat();
    brief = els.handoffBriefInput.value.trim();
  }
  if (!brief) {
    showToast(t('handoffNoTurns', lang), 'warning');
    return;
  }

  // Final secret shield pass if enabled
  if (els.handoffShieldToggle.checked) {
    const customTerms = isProVault(uiState.vault) ? uiState.vault.settings.customScrubTerms : [];
    const scrubbed = redactSecrets(brief, customTerms);
    brief = scrubbed.text;
    els.handoffBriefInput.value = brief;
  }

  if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
    const response = await chrome.runtime.sendMessage({
      type: 'CR_START_HANDOFF',
      targetPlatformId: targetPlatform.id,
      sourcePlatformName: uiState.capturedSourceName || uiState.activePlatform?.name || 'Previous AI',
      brief
    });

    if (response?.ok) {
      uiState.vault = await loadVault();
      renderTierAndUsage();
      showToast(t('handoffLaunched', lang, { platform: targetPlatform.name }), 'success');
      return;
    }

    if (response?.error === 'QUOTA_HANDOFF') {
      openUpgradeDialog(t('toastQuotaHandoff', lang));
      return;
    }
  }

  await copyToClipboard(brief);
  showToast(t('handoffLaunched', lang, { platform: targetPlatform.name }), 'success');
}

/* ---------------- DIALOGS (NATIVE <dialog>) ---------------- */

function populateFolderSelect(selectEl, selectedId = '', excludeIds = new Set()) {
  const lang = uiState.lang;
  selectEl.textContent = '';

  const rootOpt = document.createElement('option');
  rootOpt.value = '';
  rootOpt.textContent = selectEl === els.folderParentField
    ? t('parentNone', lang)
    : t('uncategorized', lang);
  selectEl.appendChild(rootOpt);

  const ordered = buildOrderedFolderTree(uiState.vault.folders);
  for (const { folder, depth } of ordered) {
    if (excludeIds.has(folder.id)) {
      continue;
    }
    const opt = document.createElement('option');
    opt.value = folder.id;
    const indent = depth > 0 ? `${'— '.repeat(depth)}` : '';
    opt.textContent = `${indent}${folder.name}`;
    selectEl.appendChild(opt);
  }
  selectEl.value = selectedId || '';
}

function openCardDialog(card = null) {
  const lang = uiState.lang;
  if (!card && !isProVault(uiState.vault) && uiState.vault.cards.length >= FREE_LIMITS.maxCards) {
    openUpgradeDialog(t('toastQuotaCards', lang));
    return;
  }

  els.cardDialogTitle.textContent = t(card ? 'dialogCardEdit' : 'dialogCardCreate', lang);
  els.cardIdField.value = card?.id || '';
  els.cardTitleField.value = card?.title || '';
  els.cardSlugField.value = card?.slug || '';
  els.cardTagsField.value = (card?.tags || []).join(', ');
  els.cardContentField.value = card?.content || '';
  els.cardShieldPreview.hidden = true;

  const defaultFolder = card
    ? (card.folderId || '')
    : (uiState.activeFolderId !== 'all' ? uiState.activeFolderId : (uiState.vault.folders[0]?.id || ''));
  populateFolderSelect(els.cardFolderField, defaultFolder);
  updateCardTokensHint();

  els.cardDialog.showModal();
  els.cardTitleField.focus();
}

function updateCardTokensHint() {
  const tokens = estimateTokens(els.cardContentField.value);
  els.cardTokensHint.textContent = t('cardTokensHint', uiState.lang, { tokens });
}

function openFolderDialog(folder = null) {
  const lang = uiState.lang;
  if (!folder && !isProVault(uiState.vault) && uiState.vault.folders.length >= FREE_LIMITS.maxFolders) {
    openUpgradeDialog(t('toastQuotaFolders', lang));
    return;
  }

  els.folderDialogTitle.textContent = t(folder ? 'dialogFolderEdit' : 'dialogFolderCreate', lang);
  els.folderIdField.value = folder?.id || '';
  els.folderNameField.value = folder?.name || '';

  const excluded = folder ? getDescendantFolderIds(uiState.vault.folders, folder.id) : new Set();
  populateFolderSelect(els.folderParentField, folder?.parentId || '', excluded);

  els.folderDialog.showModal();
  els.folderNameField.focus();
}

function openDeleteDialog(kind, id, name) {
  uiState.pendingDelete = { kind, id };
  els.deleteConfirmMsg.textContent = t(
    kind === 'folder' ? 'dialogDeleteFolderMsg' : 'dialogDeleteCardMsg',
    uiState.lang,
    { name }
  );
  els.deleteDialog.showModal();
}

function openUpgradeDialog(reasonText = '') {
  if (reasonText) {
    els.upgradeReasonNote.textContent = reasonText;
    els.upgradeReasonNote.hidden = false;
  } else {
    els.upgradeReasonNote.hidden = true;
  }
  els.upgradeDialog.showModal();
}

function switchTab(tabName) {
  uiState.activeTab = tabName;
  for (const btn of els.tabButtons) {
    const active = btn.dataset.tab === tabName;
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  }
  for (const [key, panel] of Object.entries(els.panels)) {
    panel.hidden = key !== tabName;
  }
}

async function notifyContentScriptsSettingsUpdated() {
  if (!hasChromeTabs()) {
    return;
  }
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id && detectPlatformFromUrl(tab.url || '')) {
        try {
          await chrome.tabs.sendMessage(tab.id, { type: 'CR_REFRESH_SETTINGS' });
        } catch {
          // Ignore tabs without active script
        }
      }
    }
  } catch {
    // Non-critical
  }
}

function renderSettingsControls() {
  const settings = uiState.vault.settings;
  requestAnimationFrame(() => {
    els.prefScrubDefault.checked = settings.scrubSecretsByDefault !== false;
    els.handoffShieldToggle.checked = settings.scrubSecretsByDefault !== false;
    els.prefFloatingPill.checked = settings.showFloatingButton !== false;
    els.prefLangSelect.value = settings.lang || 'auto';
    els.customScrubInput.value = (settings.customScrubTerms || []).join('\n');
  });
}

function renderAll() {
  applyStaticTranslations();
  renderPlatformStatus();
  renderTierAndUsage();
  renderFolderTree();
  renderCardsList();
  renderTargetAiGrid();
  renderSettingsControls();
}

function bindEvents() {
  // Tabs
  for (const btn of els.tabButtons) {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  }

  // Tier pill opens upgrade or settings
  els.tierBadgeBtn.addEventListener('click', () => {
    if (isProVault(uiState.vault)) {
      switchTab('settings');
    } else {
      openUpgradeDialog();
    }
  });

  // Quick EN/ES language switcher
  els.langToggleBtn.addEventListener('click', async () => {
    const nextLang = uiState.lang === 'en' ? 'es' : 'en';
    uiState.vault = await updateSettings({ lang: nextLang });
    uiState.lang = resolveLang(uiState.vault.settings.lang);
    renderAll();
    await notifyContentScriptsSettingsUpdated();
  });

  // Vault Search & Create
  els.searchInput.addEventListener('input', () => {
    uiState.searchQuery = els.searchInput.value;
    renderCardsList();
  });
  els.newCardBtn.addEventListener('click', () => openCardDialog(null));
  els.newFolderBtn.addEventListener('click', () => openFolderDialog(null));

  // Card Form
  els.cardTitleField.addEventListener('input', () => {
    if (!els.cardIdField.value) {
      els.cardSlugField.value = slugify(els.cardTitleField.value, '');
    }
  });
  els.cardContentField.addEventListener('input', updateCardTokensHint);
  els.testCardShieldBtn.addEventListener('click', () => {
    const customTerms = isProVault(uiState.vault) ? uiState.vault.settings.customScrubTerms : [];
    const res = redactSecrets(els.cardContentField.value, customTerms);
    els.cardShieldPreview.hidden = false;
    els.cardShieldPreview.textContent = res.totalRedacted > 0
      ? t('handoffShieldScrubbed', uiState.lang, {
          count: res.totalRedacted,
          details: formatRedactionSummary(res.counts, uiState.lang)
        })
      : t('handoffShieldClean', uiState.lang);
  });

  els.cardForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const existingId = els.cardIdField.value || null;
    const existingCard = existingId ? uiState.vault.cards.find((c) => c.id === existingId) : null;
    const result = await upsertCard({
      id: existingId,
      title: els.cardTitleField.value,
      slug: els.cardSlugField.value,
      folderId: els.cardFolderField.value || null,
      tags: els.cardTagsField.value,
      content: els.cardContentField.value,
      pinned: existingCard?.pinned || false
    });

    if (!result.ok) {
      if (result.error === 'QUOTA_CARDS') {
        els.cardDialog.close();
        openUpgradeDialog(t('toastQuotaCards', uiState.lang));
      }
      return;
    }

    uiState.vault = result.vault;
    els.cardDialog.close();
    renderFolderTree();
    renderCardsList();
    renderTierAndUsage();
    showToast(t('toastCardSaved', uiState.lang), 'success');
    await notifyContentScriptsSettingsUpdated();
  });

  // Folder Form
  els.folderForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const existingId = els.folderIdField.value || null;
    const payload = {
      name: els.folderNameField.value,
      parentId: els.folderParentField.value || null
    };
    const result = existingId
      ? await updateFolder(existingId, payload)
      : await createFolder(payload);

    if (!result.ok) {
      if (result.error === 'QUOTA_FOLDERS') {
        els.folderDialog.close();
        openUpgradeDialog(t('toastQuotaFolders', uiState.lang));
      } else if (result.error === 'MAX_DEPTH') {
        showToast(t('folderDepthLimit', uiState.lang), 'warning');
      }
      return;
    }

    uiState.vault = result.vault;
    els.folderDialog.close();
    renderFolderTree();
    renderCardsList();
    renderTierAndUsage();
    showToast(t(existingId ? 'toastFolderUpdated' : 'toastFolderCreated', uiState.lang), 'success');
    await notifyContentScriptsSettingsUpdated();
  });

  // Confirm Delete
  els.confirmDeleteBtn.addEventListener('click', async () => {
    const pending = uiState.pendingDelete;
    if (!pending) {
      return;
    }
    const result = pending.kind === 'folder'
      ? await deleteFolder(pending.id)
      : await deleteCard(pending.id);
    if (result.ok) {
      uiState.vault = result.vault;
      if (pending.kind === 'folder' && uiState.activeFolderId === pending.id) {
        uiState.activeFolderId = 'all';
      }
      renderFolderTree();
      renderCardsList();
      renderTierAndUsage();
      showToast(t('toastDeleted', uiState.lang), 'info');
      await notifyContentScriptsSettingsUpdated();
    }
    uiState.pendingDelete = null;
    els.deleteDialog.close();
  });

  // Close Dialog buttons & light-dismiss on backdrop click
  for (const closeBtn of document.querySelectorAll('[data-close-dialog]')) {
    closeBtn.addEventListener('click', () => {
      const id = closeBtn.getAttribute('data-close-dialog');
      document.getElementById(id)?.close();
    });
  }
  for (const dialog of document.querySelectorAll('dialog.modal-dialog')) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });
  }

  els.openLicenseEntryBtn.addEventListener('click', () => {
    els.upgradeDialog.close();
    switchTab('settings');
    els.licenseKeyInput.focus();
  });

  // Handoff events
  els.captureChatBtn.addEventListener('click', handleCaptureActiveChat);
  els.exportChatMdBtn.addEventListener('click', handleExportActiveChatMd);
  els.buildManualBtn.addEventListener('click', handleBuildManualBrief);
  els.saveBriefCardBtn.addEventListener('click', handleSaveBriefAsCard);

  // Dynamic card variables dialog events
  els.varsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const pending = uiState.pendingVarAction;
    if (!pending) {
      els.varsDialog.close();
      return;
    }
    const values = {};
    for (const input of els.varsFieldsContainer.querySelectorAll('input[data-var-name]')) {
      values[input.dataset.varName] = input.value.trim();
    }
    const resolved = resolveTemplateVariables(pending.card.content, values);
    uiState.pendingVarAction = null;
    els.varsDialog.close();
    await executeResolvedCardAction(pending.card, resolved, pending.mode);
  });

  els.skipVarsBtn.addEventListener('click', async () => {
    const pending = uiState.pendingVarAction;
    uiState.pendingVarAction = null;
    els.varsDialog.close();
    if (pending) {
      const resolved = resolveTemplateVariables(pending.card.content, {});
      await executeResolvedCardAction(pending.card, resolved, pending.mode);
    }
  });
  els.handoffShieldToggle.addEventListener('change', rebuildHandoffPreview);
  els.handoffBriefInput.addEventListener('input', () => {
    if (uiState.capturedTurns.length === 0) {
      rebuildHandoffPreview();
    }
  });
  els.copyBriefBtn.addEventListener('click', async () => {
    const brief = els.handoffBriefInput.value.trim();
    if (!brief) {
      return;
    }
    await copyToClipboard(brief);
    showToast(t('toastCopied', uiState.lang, { title: 'Handoff Brief' }), 'success');
  });

  for (const segBtn of els.turnsSegmented.querySelectorAll('.seg-btn')) {
    segBtn.addEventListener('click', () => {
      for (const sibling of els.turnsSegmented.querySelectorAll('.seg-btn')) {
        sibling.dataset.active = sibling === segBtn ? 'true' : 'false';
      }
      uiState.turnsToKeep = segBtn.dataset.turns === 'all' ? 'all' : Number(segBtn.dataset.turns);
      rebuildHandoffPreview();
    });
  }

  // Settings events
  els.activateKeyBtn.addEventListener('click', async () => {
    const res = await activateLicenseKey(els.licenseKeyInput.value);
    if (res.ok) {
      uiState.vault = res.vault;
      renderTierAndUsage();
      showToast(t('toastLicenseActive', uiState.lang), 'success');
    } else {
      showToast(t('toastLicenseInvalid', uiState.lang), 'warning');
    }
  });

  els.deactivateKeyBtn.addEventListener('click', async () => {
    const res = await deactivateLicenseKey();
    if (res.ok) {
      uiState.vault = res.vault;
      els.licenseKeyInput.value = '';
      renderTierAndUsage();
      showToast(t('toastLicenseRemoved', uiState.lang), 'info');
    }
  });

  els.prefScrubDefault.addEventListener('change', async () => {
    uiState.vault = await updateSettings({ scrubSecretsByDefault: els.prefScrubDefault.checked });
    els.handoffShieldToggle.checked = els.prefScrubDefault.checked;
    showToast(t('toastSaved', uiState.lang), 'success');
  });

  els.saveCustomTermsBtn.addEventListener('click', async () => {
    if (!isProVault(uiState.vault)) {
      openUpgradeDialog();
      return;
    }
    const terms = els.customScrubInput.value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length >= 2);
    uiState.vault = await updateSettings({ customScrubTerms: terms });
    showToast(t('toastSaved', uiState.lang), 'success');
  });

  els.exportMdBtn.addEventListener('click', () => {
    const md = exportVaultAsMarkdown(uiState.vault);
    downloadTextFile(`contextrelay-vault-${new Date().toISOString().slice(0, 10)}.md`, md, 'text/markdown;charset=utf-8');
    showToast(t('toastExportedMd', uiState.lang), 'success');
  });

  els.exportJsonBtn.addEventListener('click', () => {
    if (!isProVault(uiState.vault)) {
      openUpgradeDialog();
      return;
    }
    const payload = JSON.stringify({
      app: 'ContextRelay',
      version: 1,
      exportedAt: new Date().toISOString(),
      folders: uiState.vault.folders,
      cards: uiState.vault.cards
    }, null, 2);
    downloadTextFile(`contextrelay-backup-${new Date().toISOString().slice(0, 10)}.json`, payload, 'application/json;charset=utf-8');
    showToast(t('toastExportedJson', uiState.lang), 'success');
  });

  els.importJsonBtn.addEventListener('click', () => {
    if (!isProVault(uiState.vault)) {
      openUpgradeDialog();
      return;
    }
    els.importJsonFile.value = '';
    els.importJsonFile.click();
  });

  els.importJsonFile.addEventListener('change', async () => {
    const file = els.importJsonFile.files?.[0];
    if (!file) {
      return;
    }
    const text = await file.text();
    const res = await importVaultJsonBackup(text);
    if (res.ok) {
      uiState.vault = res.vault;
      renderFolderTree();
      renderCardsList();
      renderTierAndUsage();
      showToast(t('toastImportedJson', uiState.lang, {
        folders: res.importedFolders,
        cards: res.importedCards
      }), 'success');
      await notifyContentScriptsSettingsUpdated();
    } else {
      showToast(t('toastImportError', uiState.lang), 'warning');
    }
  });

  els.prefFloatingPill.addEventListener('change', async () => {
    uiState.vault = await updateSettings({ showFloatingButton: els.prefFloatingPill.checked });
    await notifyContentScriptsSettingsUpdated();
    showToast(t('toastSaved', uiState.lang), 'success');
  });

  els.prefLangSelect.addEventListener('change', async () => {
    uiState.vault = await updateSettings({ lang: els.prefLangSelect.value });
    uiState.lang = resolveLang(uiState.vault.settings.lang);
    renderAll();
    await notifyContentScriptsSettingsUpdated();
  });

  els.resetStarterBtn.addEventListener('click', async () => {
    uiState.vault = await restoreStarterTemplates(uiState.lang);
    renderFolderTree();
    renderCardsList();
    renderTierAndUsage();
    showToast(t('toastStarterRestored', uiState.lang), 'success');
    await notifyContentScriptsSettingsUpdated();
  });

  // Live tab change detection while side panel is open
  if (hasChromeTabs() && chrome.tabs.onActivated && chrome.tabs.onUpdated) {
    chrome.tabs.onActivated.addListener(() => {
      refreshActiveTabStatus();
    });
    chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
      if (tab.active && (changeInfo.url || changeInfo.status === 'complete')) {
        refreshActiveTabStatus();
      }
    });
  }

  // Live sync when context menu or another view updates the local vault
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes.cr_vault_v1) {
        (async () => {
          uiState.vault = await loadVault();
          renderFolderTree();
          renderCardsList();
          renderTierAndUsage();
        })();
      }
    });
  }
}

async function init() {
  uiState.vault = await loadVault();
  uiState.lang = resolveLang(uiState.vault.settings.lang);
  uiState.turnsToKeep = uiState.vault.settings.defaultTurnsToKeep || 6;

  bindEvents();
  renderAll();
  await refreshActiveTabStatus();

  const params = new URLSearchParams(window.location.search);
  const requestedTab = params.get('tab');
  if (requestedTab && ['vault', 'handoff', 'settings'].includes(requestedTab)) {
    switchTab(requestedTab);
  }
}

init();
