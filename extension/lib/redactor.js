/**
 * ContextRelay Local Secret & PII Scrubber
 * 100% on-device regex + Luhn validation. Zero external API calls.
 */

function passesLuhn(digitsOnly) {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digitsOnly.length - 1; i >= 0; i -= 1) {
    let digit = Number.parseInt(digitsOnly[i], 10);
    if (Number.isNaN(digit)) {
      return false;
    }
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function escapeRegExp(literal) {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SECRET_RULES = [
  {
    category: 'privateKey',
    labelEn: 'Private key',
    labelEs: 'Clave privada',
    token: '[REDACTED_PRIVATE_KEY]',
    regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g
  },
  {
    category: 'jwt',
    labelEn: 'JWT token',
    labelEs: 'Token JWT',
    token: '[REDACTED_JWT]',
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g
  },
  {
    category: 'apiKey',
    labelEn: 'API key',
    labelEs: 'API key',
    token: '[REDACTED_API_KEY]',
    regex: /\b(?:sk[_-](?:proj[_-]|live[_-]|test[_-]|ant-[a-z0-9-]+-)?[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,}|xox[baprs]-[A-Za-z0-9-]{16,}|pk_(?:live|test)_[A-Za-z0-9]{20,}|tl_[a-f0-9]{20,})\b/g
  },
  {
    category: 'bearer',
    labelEn: 'Auth token',
    labelEs: 'Token auth',
    token: 'Bearer [REDACTED_TOKEN]',
    regex: /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}\b/gi
  },
  {
    category: 'email',
    labelEn: 'Email',
    labelEs: 'Correo',
    token: '[REDACTED_EMAIL]',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
  },
  {
    category: 'taxId',
    labelEn: 'Tax / Gov ID',
    labelEs: 'ID fiscal / cédula',
    token: '[REDACTED_ID]',
    regex: /\b(?:\d{3}-\d{2}-\d{4}|(?:NIT|RUT|RUC|CC|C\.C\.)\s*[:#-]?\s*\d{6,11}(?:-\d)?)\b/gi
  }
];

const CARD_CANDIDATE_REGEX = /\b(?:\d[ -]*?){13,19}\b/g;

export function redactSecrets(inputText, customTerms = []) {
  if (!inputText || typeof inputText !== 'string') {
    return {
      text: '',
      totalRedacted: 0,
      counts: {}
    };
  }

  let output = inputText;
  const counts = {};
  let totalRedacted = 0;

  for (const rule of SECRET_RULES) {
    let ruleHits = 0;
    output = output.replace(rule.regex, () => {
      ruleHits += 1;
      return rule.token;
    });
    if (ruleHits > 0) {
      counts[rule.category] = (counts[rule.category] || 0) + ruleHits;
      totalRedacted += ruleHits;
    }
  }

  // Luhn-validated payment card scrubbing (avoids false positives on order IDs / dates)
  let cardHits = 0;
  output = output.replace(CARD_CANDIDATE_REGEX, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length >= 13 && digits.length <= 19 && passesLuhn(digits)) {
      cardHits += 1;
      return '[REDACTED_CARD]';
    }
    return match;
  });
  if (cardHits > 0) {
    counts.card = cardHits;
    totalRedacted += cardHits;
  }

  // Optional user-defined custom scrub terms (e.g., company name, client name)
  if (Array.isArray(customTerms) && customTerms.length > 0) {
    let customHits = 0;
    const cleanedTerms = customTerms
      .map((term) => String(term || '').trim())
      .filter((term) => term.length >= 2)
      .sort((a, b) => b.length - a.length);

    for (const term of cleanedTerms) {
      const pattern = new RegExp(escapeRegExp(term), 'gi');
      output = output.replace(pattern, () => {
        customHits += 1;
        return '[REDACTED_CUSTOM]';
      });
    }
    if (customHits > 0) {
      counts.custom = customHits;
      totalRedacted += customHits;
    }
  }

  return {
    text: output,
    totalRedacted,
    counts
  };
}

export function formatRedactionSummary(counts, lang = 'en') {
  const isEs = lang === 'es';
  const labelMap = {
    privateKey: isEs ? 'clave privada' : 'private key',
    jwt: 'JWT',
    apiKey: 'API key',
    bearer: isEs ? 'token auth' : 'auth token',
    email: isEs ? 'correo' : 'email',
    taxId: isEs ? 'ID fiscal' : 'tax ID',
    card: isEs ? 'tarjeta' : 'card',
    custom: isEs ? 'término propio' : 'custom term'
  };

  const parts = Object.entries(counts || {})
    .filter(([, count]) => count > 0)
    .map(([key, count]) => `${count} ${labelMap[key] || key}`);

  return parts.join(', ');
}
