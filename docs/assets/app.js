(() => {
  'use strict';

  const inputEl = document.getElementById('demoInput');
  const outputEl = document.getElementById('demoOutput');
  const badgeEl = document.getElementById('demoBadge');
  const scrubBtn = document.getElementById('demoScrubBtn');
  const postValueBar = document.getElementById('post-value-bar');
  const langToggleBtn = document.getElementById('langToggleBtn');

  const I18N = {
    en: {
      navFeatures: 'Features',
      navDemo: 'Live Shield Demo',
      navPricing: 'Pricing',
      navPrivacy: 'Privacy',
      heroEyebrow: 'Chrome MV3 Side Panel Extension · 100% Local · Zero Cloud',
      heroTitle: 'Carry your context, Markdown exports & active chats across every AI.',
      heroLead: 'Organize reusable prompts and project briefs in nested folders with dynamic {{variables}}, export any AI thread to Obsidian-ready Markdown (.md) in 1 click, and hand off live conversations across ChatGPT, Claude, Gemini, Perplexity, DeepSeek, and Grok — 100% locally with Secret Shield.',
      ctaInstall: 'Add to Chrome — Free',
      ctaPro: 'Get Pro Lifetime ($19)',
      trust1: 'Works across 6 AI web apps',
      trust2: 'No account required',
      trust3: 'Zero network requests',
      trust4: 'Obsidian-ready .md export',
      featEyebrow: 'Built for Multi-AI Power Users',
      featTitle: 'Everything heavy AI users actually wish existed',
      f1Title: 'Nested Folder Context Vault',
      f1Body: 'Stop dumping everything into one messy flat bucket. Structure client briefs, roles, and project specs into nested folders up to 3 levels deep — stored strictly in local Chrome storage.',
      f2Title: 'Instant / Slash & 1-Click Inject',
      f2Body: 'Type / inside ChatGPT, Claude, Gemini, Perplexity, DeepSeek, or Grok (or press Alt+I) to recall and insert any context card straight into the prompt editor.',
      f3Title: '1-Click Cross-AI Chat Handoff',
      f3Body: "Hit Claude's usage cap mid-debug? Capture the active thread locally, pack the original goal and recent turns cleanly, and auto-fill the brief in any of the other 5 AIs.",
      f4Title: 'Local Secret Shield',
      f4Body: 'Before handing off a chat, ContextRelay locally scrubs OpenAI/Anthropic/AWS/GitHub API keys, JWTs, private keys, emails, Luhn-verified payment cards, and tax IDs — plus your custom client terms in Pro.',
      f5Title: 'Right-Click Clipping',
      f5Body: 'Highlight documentation, specs, or notes anywhere on the web, right-click "Save selection to ContextRelay Vault", and reuse them in your next AI session.',
      f6Title: '1-Click Chat to Markdown (.md)',
      f6Body: 'Export any active ChatGPT, Claude, Gemini, Perplexity, DeepSeek, or Grok conversation into clean Markdown with YAML frontmatter and fenced code blocks — ready for Obsidian, GitHub, or Claude Projects.',
      demoEyebrow: 'Interactive Local Verification',
      demoTitle: 'Try the Local Secret Shield right in your browser',
      demoSub: 'Everything runs locally in JavaScript — inspect Network DevTools and verify zero requests are sent.',
      demoInputLabel: 'Raw AI Chat Snippet (contains test secrets)',
      demoBtn: 'Run Local Secret Shield',
      demoOutputLabel: 'Safe Handoff Output',
      priceEyebrow: 'Simple, Honest Pricing',
      priceTitle: 'Start free forever. Upgrade once — no $180/year cloud tax.',
      freeTier: 'Free Forever',
      freeSub: 'No credit card. No account.',
      free1: 'Up to 3 Folders & 10 Context Cards',
      free2: '1-Click Side Panel & inline / quick-inject',
      free3: '5 Cross-AI Chat Handoffs per week',
      free4: 'Built-in Local Secret Shield',
      free5: 'Obsidian-ready Markdown (.md) export',
      ctaFreeBtn: 'Add to Chrome (Free)',
      proTier: 'Early-Bird Pro',
      proOnce: 'one-time',
      proSub: 'Offline license key · Lifetime access to v1.x',
      pro1: 'Unlimited Nested Folders & Context Cards',
      pro2: 'Unlimited Cross-AI Chat Handoffs across all 6 AIs',
      pro3: 'Custom Secret Shield rules (company & client names)',
      pro4: 'Full JSON Vault Backup & Restore',
      pro5: 'Instant delivery via Ko-fi · Redeem in Side Panel → Settings → License Key (CR-PRO-...) across Chrome profiles',
      ctaProBtn: 'Get Pro License Key ($19)'
    },
    es: {
      navFeatures: 'Funciones',
      navDemo: 'Demo Escudo',
      navPricing: 'Precio',
      navPrivacy: 'Privacidad',
      heroEyebrow: 'Extensión Chrome Side Panel MV3 · 100% Local · Cero Nube',
      heroTitle: 'Lleva tu contexto, exportaciones Markdown y chats activos entre todas tus IAs.',
      heroLead: 'Organiza prompts y proyectos en carpetas anidadas con {{variables}} dinámicas, exporta cualquier chat a Markdown (.md) para Obsidian en 1 clic y traspasa conversaciones activas entre ChatGPT, Claude, Gemini, Perplexity, DeepSeek y Grok — 100% local con Escudo de Secretos.',
      ctaInstall: 'Instalar en Chrome — Gratis',
      ctaPro: 'Obtener Pro Vitalicio ($19)',
      trust1: 'Funciona en 6 IAs web',
      trust2: 'Sin cuenta ni registro',
      trust3: 'Cero envíos a la nube',
      trust4: 'Exporta .md para Obsidian',
      featEyebrow: 'Hecho para Usuarios Intensivos de IA',
      featTitle: 'Todo lo que faltaba al trabajar con varias IAs al día',
      f1Title: 'Bóveda de Contexto con Carpetas Anidadas',
      f1Body: 'Deja de mezclar prompts sueltos. Ordena proyectos, roles y reglas en carpetas anidadas hasta 3 niveles — guardadas 100% local en Chrome.',
      f2Title: 'Inserción Rápida con / y 1 Clic',
      f2Body: 'Escribe / dentro de ChatGPT, Claude, Gemini, Perplexity, DeepSeek o Grok (o pulsa Alt+I) para insertar cualquier tarjeta directo en el cuadro de chat.',
      f3Title: 'Traspaso entre IAs en 1 Clic',
      f3Body: '¿Llegaste al límite de mensajes en Claude? Captura el hilo localmente, empaqueta el objetivo y los últimos turnos y autocompleta el resumen en cualquiera de las otras 5 IAs.',
      f4Title: 'Escudo Local de Secretos',
      f4Body: 'Antes de exportar o traspasar, oculta localmente API keys (OpenAI/Anthropic/AWS/GitHub), JWTs, claves privadas, correos, tarjetas (Luhn) e IDs fiscales — más tus propios términos en Pro.',
      f5Title: 'Guardado con Clic Derecho',
      f5Body: 'Selecciona documentación o notas en cualquier web, haz clic derecho en "Guardar selección en ContextRelay" y reutilízalas al instante.',
      f6Title: 'Exportar Chat a Markdown (.md) en 1 Clic',
      f6Body: 'Descarga cualquier conversación activa en Markdown limpio con YAML frontmatter y bloques de código intactos — listo para Obsidian, GitHub o Claude Projects.',
      demoEyebrow: 'Verificación Local Interactiva',
      demoTitle: 'Prueba el Escudo Local de Secretos aquí mismo',
      demoSub: 'Todo corre localmente en tu navegador — abre DevTools (Red) y comprueba que se envían 0 peticiones.',
      demoInputLabel: 'Fragmento de chat de prueba (con secretos ficticios)',
      demoBtn: 'Ejecutar Escudo Local',
      demoOutputLabel: 'Salida Segura para Traspaso',
      priceEyebrow: 'Precio Simple y Honesto',
      priceTitle: 'Gratis para siempre. Paga una sola vez — sin suscripciones de $180/año.',
      freeTier: 'Gratis Para Siempre',
      freeSub: 'Sin tarjeta. Sin cuenta.',
      free1: 'Hasta 3 Carpetas y 10 Tarjetas de Contexto',
      free2: 'Panel Lateral en 1 clic e inserción rápida /',
      free3: '5 Traspasos de Chat entre IAs por semana',
      free4: 'Escudo Local de Secretos incluido',
      free5: 'Exportación a Markdown (.md) para Obsidian',
      ctaFreeBtn: 'Instalar en Chrome (Gratis)',
      proTier: 'Pro Vitalicio (Lanzamiento)',
      proOnce: 'pago único',
      proSub: 'Clave offline · Acceso vitalicio a v1.x',
      pro1: 'Carpetas Anidadas y Tarjetas ilimitadas',
      pro2: 'Traspasos de Chat ilimitados entre las 6 IAs',
      pro3: 'Reglas propias de Escudo de Secretos (clientes/empresas)',
      pro4: 'Respaldo y Restauración completa en JSON',
      pro5: 'Entrega automática vía Ko-fi · Actívala en Panel Lateral → Ajustes → Licencia (CR-PRO-...)',
      ctaProBtn: 'Obtener Licencia Pro ($19)'
    }
  };

  let currentLang = (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';

  function applyLang(lang) {
    currentLang = lang === 'es' ? 'es' : 'en';
    document.documentElement.lang = currentLang;
    const dict = I18N[currentLang];
    for (const el of document.querySelectorAll('[data-i18n]')) {
      const key = el.getAttribute('data-i18n');
      if (key && dict[key]) {
        el.textContent = dict[key];
      }
    }
    if (langToggleBtn) {
      langToggleBtn.textContent = currentLang === 'en' ? 'ES' : 'EN';
    }
    runScrub(false);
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
    if (!inputEl || !outputEl || !badgeEl) {
      return;
    }
    let text = inputEl.value || '';
    let count = 0;
    for (const rule of RULES) {
      text = text.replace(rule.regex, () => {
        count += 1;
        return rule.token;
      });
    }
    outputEl.textContent = text;
    if (currentLang === 'es') {
      badgeEl.textContent = count > 0
        ? `Ocultados ${count} secreto${count === 1 ? '' : 's'} localmente`
        : 'Limpio · 0 secretos detectados';
    } else {
      badgeEl.textContent = count > 0
        ? `Scrubbed ${count} secret${count === 1 ? '' : 's'} locally`
        : 'Clean · 0 secrets detected';
    }
    if (fromUserAction) {
      revealPostValueBar();
    }
  }

  if (scrubBtn && inputEl) {
    scrubBtn.addEventListener('click', () => runScrub(true));
    inputEl.addEventListener('input', () => runScrub(true));
  }
  if (langToggleBtn) {
    langToggleBtn.addEventListener('click', () => {
      applyLang(currentLang === 'en' ? 'es' : 'en');
    });
  }
  applyLang(currentLang);
})();
