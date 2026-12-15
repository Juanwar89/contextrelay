/**
 * ContextRelay Manifest V3 Service Worker
 * Zero global mutable state — all state persisted in chrome.storage.local.
 */

import { detectPlatformFromUrl, getPlatformById } from '../lib/platforms.js';
import { formatChatAsMarkdown } from '../lib/handoff.js';
import {
  clearPendingHandoff,
  consumeHandoffQuota,
  ensureVaultInitialized,
  getFolderPath,
  getPendingHandoff,
  incrementCardUsage,
  isProVault,
  loadVault,
  setPendingHandoff,
  upsertCard
} from '../lib/storage.js';
import { resolveLang, t } from '../lib/i18n.js';

const CONTEXT_MENU_SAVE_ID = 'contextrelay_save_selection';

async function configureSidePanelBehavior() {
  if (chrome.sidePanel && typeof chrome.sidePanel.setPanelBehavior === 'function') {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  }
}

async function setupContextMenus() {
  await chrome.contextMenus.removeAll();
  const vault = await ensureVaultInitialized();
  const lang = resolveLang(vault.settings.lang);
  chrome.contextMenus.create({
    id: CONTEXT_MENU_SAVE_ID,
    title: lang === 'es'
      ? 'Guardar selección en ContextRelay'
      : 'Save selection to ContextRelay Vault',
    contexts: ['selection']
  });
}

async function notifyTabToast(tabId, message, variant = 'success') {
  if (!tabId) {
    return;
  }
  try {
    await chrome.tabs.sendMessage(tabId, {
      type: 'CR_SHOW_TOAST',
      message,
      variant
    });
  } catch {
    // Active tab may not host a supported AI content script; safely ignore.
  }
}

chrome.runtime.onInstalled.addListener(() => {
  (async () => {
    try {
      await configureSidePanelBehavior();
      await ensureVaultInitialized();
      await setupContextMenus();
    } catch (error) {
      console.error('ContextRelay init error:', error);
    }
  })();
});

chrome.runtime.onStartup.addListener(() => {
  (async () => {
    try {
      await configureSidePanelBehavior();
    } catch (error) {
      console.error('ContextRelay startup error:', error);
    }
  })();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_SAVE_ID) {
    return;
  }
  (async () => {
    try {
      const selection = String(info.selectionText || '').trim();
      if (!selection) {
        return;
      }
      const vault = await loadVault();
      const lang = resolveLang(vault.settings.lang);
      const firstLine = selection.split(/\r?\n/)[0].trim();
      const title = firstLine.length > 48 ? `${firstLine.slice(0, 47).trimEnd()}…` : (firstLine || 'Saved Context');

      const result = await upsertCard({
        title,
        content: selection,
        folderId: vault.folders[0]?.id || null,
        tags: ['clip']
      });

      if (result.ok) {
        await notifyTabToast(
          tab?.id,
          lang === 'es'
            ? `Guardado en ContextRelay: "${result.card.title}"`
            : `Saved to ContextRelay: "${result.card.title}"`,
          'success'
        );
      } else if (result.error === 'QUOTA_CARDS') {
        await notifyTabToast(tab?.id, t('toastQuotaCards', lang), 'warning');
      }
    } catch (error) {
      console.error('ContextRelay context menu error:', error);
    }
  })();
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'quick-inject') {
    return;
  }
  (async () => {
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab?.id) {
        return;
      }
      const platform = detectPlatformFromUrl(activeTab.url);
      if (!platform) {
        return;
      }
      await chrome.tabs.sendMessage(activeTab.id, { type: 'CR_TOGGLE_PICKER' });
    } catch {
      // Content script might not be loaded on current tab yet.
    }
  })();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      switch (message?.type) {
        case 'CR_GET_VAULT_CARDS': {
          const vault = await loadVault();
          const lang = resolveLang(vault.settings.lang);
          const cards = vault.cards.map((card) => ({
            id: card.id,
            title: card.title,
            slug: card.slug,
            content: card.content,
            tags: card.tags || [],
            pinned: Boolean(card.pinned),
            folderPath: getFolderPath(vault.folders, card.folderId, t('uncategorized', lang))
          }));
          sendResponse({
            ok: true,
            cards,
            lang,
            showFloatingButton: vault.settings.showFloatingButton !== false
          });
          return;
        }

        case 'CR_RECORD_CARD_USE': {
          if (message.cardId) {
            await incrementCardUsage(message.cardId);
          }
          sendResponse({ ok: true });
          return;
        }

        case 'CR_START_HANDOFF': {
          const target = getPlatformById(message.targetPlatformId);
          const brief = String(message.brief || '').trim();
          if (!target || !brief) {
            sendResponse({ ok: false, error: 'INVALID_HANDOFF' });
            return;
          }

          const quota = await consumeHandoffQuota();
          if (!quota.ok) {
            sendResponse({ ok: false, error: quota.error });
            return;
          }

          await setPendingHandoff({
            targetPlatformId: target.id,
            sourcePlatformName: String(message.sourcePlatformName || 'Previous AI'),
            brief
          });

          const createdTab = await chrome.tabs.create({
            url: target.newChatUrl,
            active: true
          });

          sendResponse({
            ok: true,
            tabId: createdTab.id,
            remaining: quota.remaining
          });
          return;
        }

        case 'CR_GET_PENDING_HANDOFF': {
          const pending = await getPendingHandoff(message.platformId);
          sendResponse({ ok: true, pending });
          return;
        }

        case 'CR_CLEAR_PENDING_HANDOFF': {
          await clearPendingHandoff();
          sendResponse({ ok: true });
          return;
        }

        case 'CR_FORMAT_CHAT_MD': {
          const vault = await loadVault();
          const lang = resolveLang(vault.settings.lang);
          const customTerms = isProVault(vault) ? vault.settings.customScrubTerms : [];
          const result = formatChatAsMarkdown({
            platformName: String(message.platformName || 'AI Assistant'),
            title: String(message.title || ''),
            sourceUrl: String(message.sourceUrl || ''),
            turns: Array.isArray(message.turns) ? message.turns : [],
            scrubSecrets: vault.settings.scrubSecretsByDefault !== false,
            customScrubTerms: customTerms,
            lang
          });
          sendResponse({
            ok: result.turnCount > 0,
            ...result,
            lang
          });
          return;
        }

        default:
          sendResponse({ ok: false, error: 'UNKNOWN_MESSAGE' });
      }
    } catch (error) {
      sendResponse({ ok: false, error: String(error?.message || error) });
    }
  })();

  return true;
});
