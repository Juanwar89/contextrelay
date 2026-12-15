/**
 * Supported AI platforms metadata and URL detection.
 * Scoped strictly to the 6 declared AI web apps (zero <all_urls>).
 */

export const AI_PLATFORMS = Object.freeze([
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    shortLabel: 'GPT',
    newChatUrl: 'https://chatgpt.com/',
    hosts: ['chatgpt.com', 'chat.openai.com'],
    accent: '#10A37F'
  },
  {
    id: 'claude',
    name: 'Claude',
    shortLabel: 'CLD',
    newChatUrl: 'https://claude.ai/new',
    hosts: ['claude.ai'],
    accent: '#C25E28'
  },
  {
    id: 'gemini',
    name: 'Gemini',
    shortLabel: 'GEM',
    newChatUrl: 'https://gemini.google.com/app',
    hosts: ['gemini.google.com'],
    accent: '#1A73E8'
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    shortLabel: 'PPX',
    newChatUrl: 'https://www.perplexity.ai/',
    hosts: ['www.perplexity.ai', 'perplexity.ai'],
    accent: '#0E7490'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    shortLabel: 'DSK',
    newChatUrl: 'https://chat.deepseek.com/',
    hosts: ['chat.deepseek.com'],
    accent: '#4F46E5'
  },
  {
    id: 'grok',
    name: 'Grok',
    shortLabel: 'GRK',
    newChatUrl: 'https://grok.com/',
    hosts: ['grok.com'],
    accent: '#111827'
  }
]);

export function getPlatformById(platformId) {
  return AI_PLATFORMS.find((p) => p.id === platformId) || null;
}

export function detectPlatformFromUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    return AI_PLATFORMS.find((p) => p.hosts.includes(hostname)) || null;
  } catch {
    return null;
  }
}
