/**
 * Cross-AI Handoff Brief Builder, Multi-AI Markdown (.md) Exporter & Smart Variables
 * Runs 100% locally in the browser. Zero external API calls.
 */

import { redactSecrets } from './redactor.js';

function clipText(text, maxChars) {
  const clean = String(text || '').trim();
  if (clean.length <= maxChars) {
    return clean;
  }
  return `${clean.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
}

function extractCodeSnippets(turns, maxSnippets = 2) {
  const snippets = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  for (let i = turns.length - 1; i >= 0 && snippets.length < maxSnippets; i -= 1) {
    const content = turns[i]?.content || '';
    let match = fenceRegex.exec(content);
    while (match && snippets.length < maxSnippets) {
      const lang = match[1] || '';
      const body = clipText(match[2], 700);
      if (body.length >= 20) {
        snippets.push(`\`\`\`${lang}\n${body}\n\`\`\``);
      }
      match = fenceRegex.exec(content);
    }
    fenceRegex.lastIndex = 0;
  }
  return snippets.reverse();
}

export function estimateTokens(text) {
  if (!text) {
    return 0;
  }
  return Math.max(1, Math.ceil(String(text).length / 4));
}

const BUILTIN_VARS = new Set(['date', 'time', 'datetime']);

export function extractTemplateVariables(content) {
  if (!content || typeof content !== 'string') {
    return [];
  }
  const found = [];
  const seen = new Set();
  const regex = /\{\{\s*([a-zA-Z0-9_ -]{1,36})\s*\}\}/g;
  let match = regex.exec(content);
  while (match) {
    const rawName = match[1].trim();
    const key = rawName.toLowerCase();
    if (rawName && !BUILTIN_VARS.has(key) && !seen.has(key)) {
      seen.add(key);
      found.push(rawName);
    }
    match = regex.exec(content);
  }
  return found;
}

export function resolveTemplateVariables(content, values = {}) {
  if (!content || typeof content !== 'string') {
    return '';
  }
  const now = new Date();
  const isoDate = now.toISOString().slice(0, 10);
  const shortTime = now.toTimeString().slice(0, 5);

  const normalizedValues = new Map();
  for (const [k, v] of Object.entries(values || {})) {
    normalizedValues.set(String(k).trim().toLowerCase(), String(v ?? ''));
  }

  return content.replace(/\{\{\s*([a-zA-Z0-9_ -]{1,36})\s*\}\}/g, (full, rawName) => {
    const key = rawName.trim().toLowerCase();
    if (key === 'date') {
      return isoDate;
    }
    if (key === 'time') {
      return shortTime;
    }
    if (key === 'datetime') {
      return `${isoDate} ${shortTime}`;
    }
    if (normalizedValues.has(key)) {
      const val = normalizedValues.get(key);
      return val.length > 0 ? val : full;
    }
    return full;
  });
}

export function formatChatAsMarkdown({
  platformName = 'AI Assistant',
  title = '',
  sourceUrl = '',
  turns = [],
  scrubSecrets = true,
  customScrubTerms = [],
  lang = 'en'
}) {
  const validTurns = (Array.isArray(turns) ? turns : [])
    .map((t) => ({
      role: t?.role === 'assistant' ? 'assistant' : 'user',
      content: String(t?.content || '').trim()
    }))
    .filter((t) => t.content.length > 0);

  if (validTurns.length === 0) {
    return {
      markdown: '',
      filename: 'ai-chat.md',
      turnCount: 0,
      redaction: { totalRedacted: 0, counts: {} }
    };
  }

  const isEs = lang === 'es';
  const isoDate = new Date().toISOString().slice(0, 10);
  const cleanTitle = (title || '').trim()
    || clipText(validTurns[0].content.split(/\r?\n/)[0], 64)
    || `${platformName} Chat`;
  const safeYamlTitle = cleanTitle.replace(/"/g, '\\"');
  const platformTag = platformName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const lines = [
    '---',
    `title: "${safeYamlTitle}"`,
    `source: "${platformName}"`,
    `exported_at: "${isoDate}"`,
    `messages: ${validTurns.length}`,
    `secret_shield: ${scrubSecrets ? 'active' : 'off'}`,
    'tags:',
    '  - ai-chat',
    `  - ${platformTag || 'assistant'}`,
    '---',
    '',
    `# ${cleanTitle}`,
    ''
  ];

  if (sourceUrl && sourceUrl.startsWith('https://')) {
    lines.push(`> **${isEs ? 'Fuente' : 'Source'}:** ${platformName} · ${isoDate}`, '');
  } else {
    lines.push(`> **${isEs ? 'Exportado con ContextRelay' : 'Exported via ContextRelay'}:** ${platformName} · ${isoDate}`, '');
  }

  validTurns.forEach((turn, idx) => {
    const speaker = turn.role === 'user'
      ? (isEs ? 'Usuario' : 'User')
      : platformName;
    lines.push(`## ${idx + 1}. ${speaker}`, '', turn.content, '');
  });

  let markdown = lines.join('\n');
  let redaction = { totalRedacted: 0, counts: {} };

  if (scrubSecrets) {
    const scrubbed = redactSecrets(markdown, customScrubTerms);
    markdown = scrubbed.text;
    redaction = {
      totalRedacted: scrubbed.totalRedacted,
      counts: scrubbed.counts
    };
  }

  const fileSlug = cleanTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42) || 'chat';

  return {
    markdown,
    filename: `${platformTag || 'ai'}-${fileSlug}-${isoDate}.md`,
    turnCount: validTurns.length,
    redaction
  };
}

export function parseManualTranscript(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean) {
    return [];
  }

  const lines = clean.split(/\r?\n/);
  const turns = [];
  let currentRole = 'user';
  let buffer = [];

  const flush = () => {
    const body = buffer.join('\n').trim();
    if (body) {
      turns.push({ role: currentRole, content: body });
    }
    buffer = [];
  };

  for (const line of lines) {
    const userMatch = line.match(/^(?:User|You|Human|Me|Usuario)\s*:\s*(.*)$/i);
    const assistantMatch = line.match(/^(?:Assistant|AI|ChatGPT|Claude|Gemini|Perplexity|DeepSeek|Grok|Asistente)\s*:\s*(.*)$/i);

    if (userMatch) {
      flush();
      currentRole = 'user';
      if (userMatch[1]) {
        buffer.push(userMatch[1]);
      }
    } else if (assistantMatch) {
      flush();
      currentRole = 'assistant';
      if (assistantMatch[1]) {
        buffer.push(assistantMatch[1]);
      }
    } else {
      buffer.push(line);
    }
  }
  flush();

  if (turns.length === 0) {
    return [{ role: 'user', content: clean }];
  }
  return turns;
}

async function tryOnDeviceSummary(earlierTurns) {
  try {
    if (typeof self === 'undefined' || !('Summarizer' in self)) {
      return '';
    }
    const availability = await self.Summarizer.availability();
    if (availability !== 'available') {
      return '';
    }
    const rawEarlier = earlierTurns
      .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${clipText(t.content, 600)}`)
      .join('\n\n');
    if (rawEarlier.length < 180) {
      return '';
    }
    const summarizer = await self.Summarizer.create({
      type: 'key-points',
      format: 'markdown',
      length: 'short'
    });
    const summary = await summarizer.summarize(clipText(rawEarlier, 6000));
    if (typeof summarizer.destroy === 'function') {
      summarizer.destroy();
    }
    return String(summary || '').trim();
  } catch {
    return '';
  }
}

export async function buildHandoffBrief({
  sourceName = 'Previous AI',
  targetName = 'AI Assistant',
  title = '',
  turns = [],
  turnsToKeep = 6,
  scrubSecrets = true,
  customScrubTerms = [],
  useOnDeviceAI = false,
  lang = 'en'
}) {
  const validTurns = (Array.isArray(turns) ? turns : [])
    .map((t) => ({
      role: t?.role === 'assistant' ? 'assistant' : 'user',
      content: String(t?.content || '').trim()
    }))
    .filter((t) => t.content.length > 0);

  if (validTurns.length === 0) {
    return {
      brief: '',
      tokenEstimate: 0,
      turnCount: 0,
      redaction: { totalRedacted: 0, counts: {} },
      usedOnDeviceAI: false
    };
  }

  const isEs = lang === 'es';
  const keepAll = turnsToKeep === 'all' || Number(turnsToKeep) >= validTurns.length;
  const keepCount = keepAll ? validTurns.length : Math.max(2, Number(turnsToKeep) || 6);
  const splitIndex = Math.max(0, validTurns.length - keepCount);
  const earlierTurns = validTurns.slice(0, splitIndex);
  const recentTurns = validTurns.slice(splitIndex);

  const firstUserTurn = validTurns.find((t) => t.role === 'user') || validTurns[0];
  let earlierSummary = '';
  let usedOnDeviceAI = false;

  if (earlierTurns.length > 0 && useOnDeviceAI) {
    earlierSummary = await tryOnDeviceSummary(earlierTurns);
    usedOnDeviceAI = Boolean(earlierSummary);
  }

  const sections = [];

  if (isEs) {
    sections.push(
      `# Traspaso de Conversación (desde ${sourceName})`,
      `Continúa exactamente donde quedamos en ${sourceName}. Lee el contexto, conserva el estilo y las decisiones técnicas ya tomadas, y responde directamente al último punto sin repetir información innecesaria.`
    );
  } else {
    sections.push(
      `# Cross-AI Chat Handoff (from ${sourceName})`,
      `Continue seamlessly from our previous session in ${sourceName}. Preserve established goals, constraints, and decisions, and pick up cleanly from the latest turn without repeating already-covered background.`
    );
  }

  if (title && title.trim()) {
    sections.push(`${isEs ? '**Tema:**' : '**Topic:**'} ${clipText(title.trim(), 140)}`);
  }

  if (splitIndex > 0 && firstUserTurn) {
    sections.push(
      isEs ? '## Objetivo Inicial' : '## Original Goal',
      clipText(firstUserTurn.content, 700)
    );
  }

  if (earlierSummary) {
    sections.push(
      isEs ? '## Resumen de Turnos Anteriores' : '## Earlier Progress Summary',
      earlierSummary
    );
  } else if (earlierTurns.length > 1) {
    const earlierBullets = earlierTurns
      .slice(1, 5)
      .map((t) => `- **${t.role === 'user' ? (isEs ? 'Usuario' : 'User') : sourceName}:** ${clipText(t.content.replace(/\s+/g, ' '), 200)}`);
    if (earlierBullets.length > 0) {
      sections.push(
        isEs ? `## Contexto Previo (${earlierTurns.length} mensajes comprimidos)` : `## Earlier Context (${earlierTurns.length} earlier turns compressed)`,
        earlierBullets.join('\n')
      );
    }

    const earlierCode = extractCodeSnippets(earlierTurns, 1);
    if (earlierCode.length > 0) {
      sections.push(
        isEs ? '## Fragmento Técnico Clave' : '## Key Earlier Code Snippet',
        earlierCode.join('\n\n')
      );
    }
  }

  const formattedRecent = recentTurns.map((turn) => {
    const speaker = turn.role === 'user' ? (isEs ? 'Usuario' : 'User') : sourceName;
    const perTurnLimit = keepAll ? 2400 : 1800;
    return `### ${speaker}\n${clipText(turn.content, perTurnLimit)}`;
  });

  sections.push(
    isEs ? '## Conversación Reciente' : '## Recent Conversation',
    formattedRecent.join('\n\n')
  );

  sections.push(
    isEs
      ? `---\nConfirma brevemente que recibiste el contexto y continúa ayudándome como ${targetName} desde el último mensaje.`
      : `---\nBriefly confirm you have the full context, then continue helping as ${targetName} directly from the last message.`
  );

  let brief = sections.join('\n\n');
  let redaction = { totalRedacted: 0, counts: {} };

  if (scrubSecrets) {
    const scrubbed = redactSecrets(brief, customScrubTerms);
    brief = scrubbed.text;
    redaction = {
      totalRedacted: scrubbed.totalRedacted,
      counts: scrubbed.counts
    };
  }

  return {
    brief,
    tokenEstimate: estimateTokens(brief),
    turnCount: validTurns.length,
    redaction,
    usedOnDeviceAI
  };
}
