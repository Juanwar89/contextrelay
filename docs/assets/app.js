(() => {
  'use strict';

  const inputEl = document.getElementById('demoInput');
  const outputEl = document.getElementById('demoOutput');
  const badgeEl = document.getElementById('demoBadge');
  const scrubBtn = document.getElementById('demoScrubBtn');
  const postValueBar = document.getElementById('post-value-bar');

  if (!inputEl || !outputEl || !badgeEl || !scrubBtn) {
    return;
  }

  const RULES = [
    { token: '[REDACTED_JWT]', regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
    { token: '[REDACTED_API_KEY]', regex: /\b(?:sk[_-](?:proj[_-]|live[_-]|test[_-])?[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,}|tl_[a-f0-9]{20,})\b/g },
    { token: '[REDACTED_EMAIL]', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
    { token: '[REDACTED_ID]', regex: /\b(?:\d{3}-\d{2}-\d{4}|(?:NIT|RUT|RUC)\s*[:#-]?\s*\d{6,11}(?:-\d)?)\b/gi }
  ];

  function revealPostValueBar() {
    if (postValueBar) {
      postValueBar.classList.remove('is-hidden');
    }
  }

  function runScrub(fromUserAction) {
    let text = inputEl.value || '';
    let count = 0;
    for (const rule of RULES) {
      text = text.replace(rule.regex, () => {
        count += 1;
        return rule.token;
      });
    }
    outputEl.textContent = text;
    badgeEl.textContent = count > 0
      ? `Scrubbed ${count} secret${count === 1 ? '' : 's'} locally`
      : 'Clean · 0 secrets detected';
    if (fromUserAction) {
      revealPostValueBar();
    }
  }

  scrubBtn.addEventListener('click', () => runScrub(true));
  inputEl.addEventListener('input', () => runScrub(true));
  runScrub(false);
})();
