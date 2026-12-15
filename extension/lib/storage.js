/**
 * ContextRelay Local Storage & Hierarchical Vault Engine
 * Zero cloud dependency: persists strictly in chrome.storage.local
 * (with an in-memory fallback when loaded outside extension context for testing).
 */

import { detectBrowserLang } from './i18n.js';

export const VAULT_STORAGE_KEY = 'cr_vault_v1';
export const PENDING_HANDOFF_KEY = 'cr_pending_handoff_v1';
export const PRO_CHECKOUT_URL = 'https://ko-fi.com/juanwar89/shop';

export const FREE_LIMITS = Object.freeze({
  maxFolders: 3,
  maxCards: 10,
  maxHandoffsPerWeek: 5
});

const MAX_FOLDER_DEPTH = 3;
const PENDING_HANDOFF_TTL_MS = 120000;
const LICENSE_SALT = 'CR-LOCAL-VAULT-2026';

// Memory fallback for Headless Chrome preview/testing outside extension runtime
const memoryStore = new Map();

function hasChromeStorage() {
  return Boolean(typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local);
}

async function storageGet(key) {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(key);
    return result[key];
  }
  return memoryStore.get(key);
}

async function storageSet(key, value) {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }
  memoryStore.set(key, structuredClone(value));
}

async function storageRemove(key) {
  if (hasChromeStorage()) {
    await chrome.storage.local.remove(key);
    return;
  }
  memoryStore.delete(key);
}

export function getIsoWeekKey(date = new Date()) {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function makeId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function slugify(input, fallback = 'card') {
  const cleaned = String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return cleaned || fallback;
}

function computeLicenseChecksum(prefix) {
  let hash = 0x811c9dc5;
  const payload = `${prefix}:${LICENSE_SALT}`;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return ((hash ^ (hash >>> 16)) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

export function verifyProLicenseKey(rawKey) {
  const normalized = String(rawKey || '').trim().toUpperCase();
  const match = normalized.match(/^(CR-PRO-[A-Z0-9]{4}-[A-Z0-9]{4})-([0-9A-F]{4})$/);
  if (!match) {
    return { valid: false, normalized };
  }
  const expected = computeLicenseChecksum(match[1]);
  return {
    valid: match[2] === expected,
    normalized
  };
}

export function createStarterSeed(lang = 'en') {
  const now = Date.now();
  const isEs = lang === 'es';

  const workId = 'fld_work';
  const projectId = 'fld_project';
  const rulesId = 'fld_rules';

  const folders = [
    {
      id: workId,
      name: isEs ? 'Trabajo y Proyectos' : 'Work & Projects',
      parentId: null,
      createdAt: now,
      updatedAt: now
    },
    {
      id: projectId,
      name: isEs ? 'Proyecto Activo' : 'Current Project',
      parentId: workId,
      createdAt: now + 1,
      updatedAt: now + 1
    },
    {
      id: rulesId,
      name: isEs ? 'Escritura y Reglas' : 'Writing & Rules',
      parentId: null,
      createdAt: now + 2,
      updatedAt: now + 2
    }
  ];

  const cards = [
    {
      id: 'crd_role',
      folderId: workId,
      title: isEs ? 'Mi Rol y Stack Técnico' : 'My Role & Tech Stack',
      slug: isEs ? 'mi-perfil' : 'my-role',
      tags: isEs ? ['perfil', 'stack'] : ['profile', 'stack'],
      pinned: true,
      usageCount: 0,
      content: isEs
        ? '## Mi Perfil\n- Rol: Desarrollador Full-Stack / Constructor de Productos\n- Stack principal: TypeScript, Python, SQL, APIs REST\n- Preferencias: código listo para producción, sin librerías innecesarias y explicaciones directas.'
        : '## My Profile\n- Role: Product Builder & Full-Stack Engineer\n- Core Stack: TypeScript, Python, PostgreSQL, REST APIs\n- Preferences: production-ready code, minimal dependencies, direct answers without fluff.',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'crd_project',
      folderId: projectId,
      title: isEs ? 'Resumen del Proyecto Actual' : 'Current Project Architecture Brief',
      slug: isEs ? 'proyecto' : 'project-brief',
      tags: isEs ? ['arquitectura', 'contexto'] : ['architecture', 'context'],
      pinned: false,
      usageCount: 0,
      content: isEs
        ? '## Contexto del Proyecto\n- Objetivo: [Describe en 1 línea qué resuelve tu proyecto]\n- Restricciones clave: 100% local, rápido y mantenible.\n- Decisiones tomadas: Priorizar simplicidad sobre sobre-ingeniería.\n- Estado actual: [Qué estás construyendo hoy]'
        : '## Project Context\n- Goal: [Describe in 1 line what your project solves]\n- Key Constraints: fast, maintainable, minimal external dependencies.\n- Decisions Made: Favor clarity and verified edge cases over premature abstraction.\n- Current Milestone: [What you are building right now]',
      createdAt: now + 1,
      updatedAt: now + 1
    },
    {
      id: 'crd_rules',
      folderId: rulesId,
      title: isEs ? 'Reglas de Respuesta Limpia' : 'Clean Output Rules',
      slug: isEs ? 'reglas' : 'clean-output',
      tags: isEs ? ['estilo', 'calidad'] : ['style', 'quality'],
      pinned: true,
      usageCount: 0,
      content: isEs
        ? '## Reglas de Respuesta\n1. Ve directo a la solución; evita introducciones largas.\n2. Si faltan datos críticos, haz 1-2 preguntas concretas antes de asumir.\n3. Señala riesgos, casos borde y supuestos al final en viñetas cortas.'
        : '## Response Rules\n1. Go straight to the answer; skip filler intros and apologies.\n2. If critical constraints are missing, ask 1-2 targeted questions before guessing.\n3. List edge cases, trade-offs, and assumptions briefly at the end.',
      createdAt: now + 2,
      updatedAt: now + 2
    }
  ];

  return { folders, cards };
}

function createDefaultVault(lang = detectBrowserLang()) {
  const seed = createStarterSeed(lang);
  return {
    version: 1,
    folders: seed.folders,
    cards: seed.cards,
    handoffStats: {
      weekKey: getIsoWeekKey(),
      count: 0
    },
    settings: {
      lang: 'auto',
      scrubSecretsByDefault: true,
      customScrubTerms: [],
      defaultTurnsToKeep: 6,
      showFloatingButton: true,
      activeFolderId: 'all'
    },
    license: {
      tier: 'free',
      key: '',
      activatedAt: null
    }
  };
}

function normalizeVault(raw) {
  if (!raw || typeof raw !== 'object') {
    return createDefaultVault();
  }

  const currentWeek = getIsoWeekKey();
  const handoffStats = raw.handoffStats && raw.handoffStats.weekKey === currentWeek
    ? { weekKey: currentWeek, count: Math.max(0, Number(raw.handoffStats.count) || 0) }
    : { weekKey: currentWeek, count: 0 };

  const licenseKey = String(raw.license?.key || '');
  const isPro = raw.license?.tier === 'pro' && verifyProLicenseKey(licenseKey).valid;

  return {
    version: 1,
    folders: Array.isArray(raw.folders) ? raw.folders : [],
    cards: Array.isArray(raw.cards) ? raw.cards : [],
    handoffStats,
    settings: {
      lang: ['auto', 'en', 'es'].includes(raw.settings?.lang) ? raw.settings.lang : 'auto',
      scrubSecretsByDefault: raw.settings?.scrubSecretsByDefault !== false,
      customScrubTerms: Array.isArray(raw.settings?.customScrubTerms) ? raw.settings.customScrubTerms : [],
      defaultTurnsToKeep: raw.settings?.defaultTurnsToKeep || 6,
      showFloatingButton: raw.settings?.showFloatingButton !== false,
      activeFolderId: raw.settings?.activeFolderId || 'all'
    },
    license: {
      tier: isPro ? 'pro' : 'free',
      key: isPro ? licenseKey : '',
      activatedAt: isPro ? (raw.license?.activatedAt || Date.now()) : null
    }
  };
}

export async function ensureVaultInitialized() {
  const existing = await storageGet(VAULT_STORAGE_KEY);
  if (!existing) {
    const initial = createDefaultVault(detectBrowserLang());
    await storageSet(VAULT_STORAGE_KEY, initial);
    return initial;
  }
  const normalized = normalizeVault(existing);
  if (normalized.handoffStats.weekKey !== existing.handoffStats?.weekKey) {
    await storageSet(VAULT_STORAGE_KEY, normalized);
  }
  return normalized;
}

export async function loadVault() {
  return ensureVaultInitialized();
}

export async function saveVault(vault) {
  const normalized = normalizeVault(vault);
  await storageSet(VAULT_STORAGE_KEY, normalized);
  return normalized;
}

export function isProVault(vault) {
  return vault?.license?.tier === 'pro';
}

export function getFolderDepth(folders, folderId) {
  let depth = 0;
  let currentId = folderId;
  const seen = new Set();
  while (currentId && !seen.has(currentId)) {
    seen.add(currentId);
    const folder = folders.find((f) => f.id === currentId);
    if (!folder) {
      break;
    }
    depth += 1;
    currentId = folder.parentId;
  }
  return depth;
}

export function getFolderPath(folders, folderId, fallbackLabel = 'General') {
  if (!folderId) {
    return fallbackLabel;
  }
  const names = [];
  let currentId = folderId;
  const seen = new Set();
  while (currentId && !seen.has(currentId)) {
    seen.add(currentId);
    const folder = folders.find((f) => f.id === currentId);
    if (!folder) {
      break;
    }
    names.unshift(folder.name);
    currentId = folder.parentId;
  }
  return names.length > 0 ? names.join(' / ') : fallbackLabel;
}

export function getDescendantFolderIds(folders, rootId) {
  const ids = new Set([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const folder of folders) {
      if (folder.parentId && ids.has(folder.parentId) && !ids.has(folder.id)) {
        ids.add(folder.id);
        changed = true;
      }
    }
  }
  return ids;
}

export function buildOrderedFolderTree(folders) {
  const result = [];
  const childrenByParent = new Map();
  for (const folder of folders) {
    const key = folder.parentId || '__root__';
    if (!childrenByParent.has(key)) {
      childrenByParent.set(key, []);
    }
    childrenByParent.get(key).push(folder);
  }

  for (const list of childrenByParent.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  const visit = (parentKey, depth, seen) => {
    const children = childrenByParent.get(parentKey) || [];
    for (const child of children) {
      if (seen.has(child.id)) {
        continue;
      }
      seen.add(child.id);
      result.push({ folder: child, depth });
      visit(child.id, depth + 1, seen);
    }
  };

  visit('__root__', 0, new Set());
  return result;
}

export async function createFolder({ name, parentId = null }) {
  const vault = await loadVault();
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    return { ok: false, error: 'INVALID_NAME' };
  }

  if (!isProVault(vault) && vault.folders.length >= FREE_LIMITS.maxFolders) {
    return { ok: false, error: 'QUOTA_FOLDERS' };
  }

  const validParentId = parentId && vault.folders.some((f) => f.id === parentId) ? parentId : null;
  if (validParentId && getFolderDepth(vault.folders, validParentId) >= MAX_FOLDER_DEPTH) {
    return { ok: false, error: 'MAX_DEPTH' };
  }

  const now = Date.now();
  const folder = {
    id: makeId('fld'),
    name: cleanName.slice(0, 60),
    parentId: validParentId,
    createdAt: now,
    updatedAt: now
  };
  vault.folders.push(folder);
  await saveVault(vault);
  return { ok: true, folder, vault };
}

export async function updateFolder(folderId, { name, parentId = null }) {
  const vault = await loadVault();
  const target = vault.folders.find((f) => f.id === folderId);
  if (!target) {
    return { ok: false, error: 'NOT_FOUND' };
  }
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    return { ok: false, error: 'INVALID_NAME' };
  }

  const descendants = getDescendantFolderIds(vault.folders, folderId);
  let nextParent = parentId && vault.folders.some((f) => f.id === parentId) ? parentId : null;
  if (nextParent && descendants.has(nextParent)) {
    nextParent = target.parentId;
  }
  if (nextParent && getFolderDepth(vault.folders, nextParent) >= MAX_FOLDER_DEPTH) {
    return { ok: false, error: 'MAX_DEPTH' };
  }

  target.name = cleanName.slice(0, 60);
  target.parentId = nextParent;
  target.updatedAt = Date.now();
  await saveVault(vault);
  return { ok: true, folder: target, vault };
}

export async function deleteFolder(folderId) {
  const vault = await loadVault();
  const target = vault.folders.find((f) => f.id === folderId);
  if (!target) {
    return { ok: false, error: 'NOT_FOUND' };
  }

  // Promote direct children to the deleted folder's parent so nothing is orphaned
  for (const folder of vault.folders) {
    if (folder.parentId === folderId) {
      folder.parentId = target.parentId || null;
    }
  }
  for (const card of vault.cards) {
    if (card.folderId === folderId) {
      card.folderId = target.parentId || null;
    }
  }
  vault.folders = vault.folders.filter((f) => f.id !== folderId);
  if (vault.settings.activeFolderId === folderId) {
    vault.settings.activeFolderId = 'all';
  }
  await saveVault(vault);
  return { ok: true, vault };
}

export async function upsertCard({ id = null, title, slug = '', folderId = null, tags = [], content, pinned = false }) {
  const vault = await loadVault();
  const cleanTitle = String(title || '').trim();
  const cleanContent = String(content || '').trim();
  if (!cleanTitle || !cleanContent) {
    return { ok: false, error: 'INVALID_CARD' };
  }

  const now = Date.now();
  const normalizedTags = Array.isArray(tags)
    ? tags.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean).slice(0, 8)
    : String(tags || '')
        .split(',')
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 8);

  const validFolderId = folderId && vault.folders.some((f) => f.id === folderId) ? folderId : null;
  const cleanSlug = slugify(slug || cleanTitle, 'card');

  if (id) {
    const existing = vault.cards.find((c) => c.id === id);
    if (!existing) {
      return { ok: false, error: 'NOT_FOUND' };
    }
    existing.title = cleanTitle.slice(0, 90);
    existing.slug = cleanSlug;
    existing.folderId = validFolderId;
    existing.tags = normalizedTags;
    existing.content = cleanContent;
    existing.pinned = Boolean(pinned);
    existing.updatedAt = now;
    await saveVault(vault);
    return { ok: true, card: existing, vault };
  }

  if (!isProVault(vault) && vault.cards.length >= FREE_LIMITS.maxCards) {
    return { ok: false, error: 'QUOTA_CARDS' };
  }

  const card = {
    id: makeId('crd'),
    folderId: validFolderId,
    title: cleanTitle.slice(0, 90),
    slug: cleanSlug,
    tags: normalizedTags,
    content: cleanContent,
    pinned: Boolean(pinned),
    usageCount: 0,
    createdAt: now,
    updatedAt: now
  };
  vault.cards.unshift(card);
  await saveVault(vault);
  return { ok: true, card, vault };
}

export async function deleteCard(cardId) {
  const vault = await loadVault();
  vault.cards = vault.cards.filter((c) => c.id !== cardId);
  await saveVault(vault);
  return { ok: true, vault };
}

export async function togglePinCard(cardId) {
  const vault = await loadVault();
  const card = vault.cards.find((c) => c.id === cardId);
  if (!card) {
    return { ok: false, error: 'NOT_FOUND' };
  }
  card.pinned = !card.pinned;
  card.updatedAt = Date.now();
  await saveVault(vault);
  return { ok: true, card, vault };
}

export async function incrementCardUsage(cardId) {
  const vault = await loadVault();
  const card = vault.cards.find((c) => c.id === cardId);
  if (card) {
    card.usageCount = (card.usageCount || 0) + 1;
    await saveVault(vault);
  }
  return vault;
}

export async function consumeHandoffQuota() {
  const vault = await loadVault();
  if (isProVault(vault)) {
    vault.handoffStats.count += 1;
    await saveVault(vault);
    return { ok: true, remaining: Infinity, vault };
  }
  if (vault.handoffStats.count >= FREE_LIMITS.maxHandoffsPerWeek) {
    return { ok: false, error: 'QUOTA_HANDOFF', remaining: 0, vault };
  }
  vault.handoffStats.count += 1;
  await saveVault(vault);
  return {
    ok: true,
    remaining: Math.max(0, FREE_LIMITS.maxHandoffsPerWeek - vault.handoffStats.count),
    vault
  };
}

export async function activateLicenseKey(rawKey) {
  const check = verifyProLicenseKey(rawKey);
  if (!check.valid) {
    return { ok: false, error: 'INVALID_KEY' };
  }
  const vault = await loadVault();
  vault.license = {
    tier: 'pro',
    key: check.normalized,
    activatedAt: Date.now()
  };
  await saveVault(vault);
  return { ok: true, vault };
}

export async function deactivateLicenseKey() {
  const vault = await loadVault();
  vault.license = {
    tier: 'free',
    key: '',
    activatedAt: null
  };
  await saveVault(vault);
  return { ok: true, vault };
}

export async function updateSettings(patch) {
  const vault = await loadVault();
  vault.settings = {
    ...vault.settings,
    ...patch
  };
  await saveVault(vault);
  return vault;
}

export async function restoreStarterTemplates(lang = detectBrowserLang()) {
  const vault = await loadVault();
  const seed = createStarterSeed(lang);
  const existingFolderIds = new Set(vault.folders.map((f) => f.id));
  const existingCardIds = new Set(vault.cards.map((c) => c.id));

  for (const folder of seed.folders) {
    if (!existingFolderIds.has(folder.id)) {
      vault.folders.push(folder);
    }
  }
  for (const card of seed.cards) {
    if (!existingCardIds.has(card.id)) {
      vault.cards.push(card);
    }
  }
  await saveVault(vault);
  return vault;
}

export function exportVaultAsMarkdown(vault) {
  const lines = [
    '# ContextRelay Vault Export',
    `Exported locally on ${new Date().toISOString().slice(0, 10)}`,
    ''
  ];

  const orderedFolders = buildOrderedFolderTree(vault.folders);
  const assignedCardIds = new Set();

  for (const { folder } of orderedFolders) {
    const folderCards = vault.cards.filter((c) => c.folderId === folder.id);
    if (folderCards.length === 0) {
      continue;
    }
    lines.push(`## Folder: ${getFolderPath(vault.folders, folder.id)}`, '');
    for (const card of folderCards) {
      assignedCardIds.add(card.id);
      lines.push(`### ${card.title} (\`/${card.slug}\`)`);
      if (card.tags?.length) {
        lines.push(`Tags: ${card.tags.map((tag) => `#${tag}`).join(' ')}`);
      }
      lines.push('', card.content, '', '---', '');
    }
  }

  const unassigned = vault.cards.filter((c) => !assignedCardIds.has(c.id));
  if (unassigned.length > 0) {
    lines.push('## Folder: General', '');
    for (const card of unassigned) {
      lines.push(`### ${card.title} (\`/${card.slug}\`)`);
      if (card.tags?.length) {
        lines.push(`Tags: ${card.tags.map((tag) => `#${tag}`).join(' ')}`);
      }
      lines.push('', card.content, '', '---', '');
    }
  }

  return lines.join('\n');
}

export async function importVaultJsonBackup(rawJsonString) {
  const vault = await loadVault();
  if (!isProVault(vault)) {
    return { ok: false, error: 'PRO_REQUIRED' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawJsonString);
  } catch {
    return { ok: false, error: 'INVALID_JSON' };
  }

  if (!parsed || !Array.isArray(parsed.folders) || !Array.isArray(parsed.cards)) {
    return { ok: false, error: 'INVALID_SCHEMA' };
  }

  const folderIdMap = new Map();
  let importedFolders = 0;
  let importedCards = 0;
  const existingFolderIds = new Set(vault.folders.map((f) => f.id));

  for (const incoming of parsed.folders) {
    if (!incoming || !incoming.name) {
      continue;
    }
    const newId = existingFolderIds.has(incoming.id) ? makeId('fld') : String(incoming.id || makeId('fld'));
    folderIdMap.set(incoming.id, newId);
    existingFolderIds.add(newId);
    vault.folders.push({
      id: newId,
      name: String(incoming.name).trim().slice(0, 60),
      parentId: incoming.parentId || null,
      createdAt: Number(incoming.createdAt) || Date.now(),
      updatedAt: Date.now()
    });
    importedFolders += 1;
  }

  // Remap parentIds safely
  for (const folder of vault.folders) {
    if (folder.parentId && folderIdMap.has(folder.parentId)) {
      folder.parentId = folderIdMap.get(folder.parentId);
    }
  }

  const existingCardIds = new Set(vault.cards.map((c) => c.id));
  for (const incoming of parsed.cards) {
    if (!incoming || !incoming.title || !incoming.content) {
      continue;
    }
    const newId = existingCardIds.has(incoming.id) ? makeId('crd') : String(incoming.id || makeId('crd'));
    existingCardIds.add(newId);
    const mappedFolder = incoming.folderId ? (folderIdMap.get(incoming.folderId) || incoming.folderId) : null;
    vault.cards.push({
      id: newId,
      folderId: vault.folders.some((f) => f.id === mappedFolder) ? mappedFolder : null,
      title: String(incoming.title).trim().slice(0, 90),
      slug: slugify(incoming.slug || incoming.title, 'card'),
      tags: Array.isArray(incoming.tags) ? incoming.tags.map((tag) => String(tag).trim()).filter(Boolean) : [],
      content: String(incoming.content),
      pinned: Boolean(incoming.pinned),
      usageCount: Number(incoming.usageCount) || 0,
      createdAt: Number(incoming.createdAt) || Date.now(),
      updatedAt: Date.now()
    });
    importedCards += 1;
  }

  await saveVault(vault);
  return { ok: true, importedFolders, importedCards, vault };
}

export async function setPendingHandoff(payload) {
  await storageSet(PENDING_HANDOFF_KEY, {
    ...payload,
    createdAt: Date.now()
  });
}

export async function getPendingHandoff(targetPlatformId) {
  const pending = await storageGet(PENDING_HANDOFF_KEY);
  if (!pending) {
    return null;
  }
  if (Date.now() - (pending.createdAt || 0) > PENDING_HANDOFF_TTL_MS) {
    await storageRemove(PENDING_HANDOFF_KEY);
    return null;
  }
  if (targetPlatformId && pending.targetPlatformId !== targetPlatformId) {
    return null;
  }
  return pending;
}

export async function clearPendingHandoff() {
  await storageRemove(PENDING_HANDOFF_KEY);
}
