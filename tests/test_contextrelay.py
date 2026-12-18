"""
ContextRelay v1.0.0 Automated QA, Security, MV3 Compliance & Headless Chrome E2E Suite.
Runs cleanly on Windows and Ubuntu Linux CI.
"""

from __future__ import annotations

import functools
import http.server
import json
import os
import re
import shutil
import socketserver
import subprocess
import tempfile
import threading
import unittest
import zipfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
DOCS_DIR = ROOT / "docs"
STORE_DIR = ROOT / "store_assets"
ZIP_PATH = ROOT / "dist" / "contextrelay-v1.0.2.zip"


def find_chrome() -> str | None:
    candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
        shutil.which("google-chrome"),
        shutil.which("chromium"),
        shutil.which("chromium-browser"),
        shutil.which("chrome"),
    ]
    for path in candidates:
        if path and Path(path).exists():
            return str(path)
    return None


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        return


class TestContextRelayStaticAndSecurity(unittest.TestCase):
    def test_manifest_mv3_and_strict_scope(self) -> None:
        manifest_path = EXT_DIR / "manifest.json"
        self.assertTrue(manifest_path.exists(), "manifest.json missing")
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

        self.assertEqual(manifest["manifest_version"], 3)
        self.assertEqual(manifest["version"], "1.0.2")
        self.assertLessEqual(len(manifest["name"]), 75)
        self.assertLessEqual(len(manifest["description"]), 132)
        # Prevent CWS Yellow Argon keyword-spam rejections
        self.assertNotIn("DeepSeek", manifest["description"])

        # Side panel rules: no default_popup, valid default_path
        self.assertNotIn("default_popup", manifest.get("action", {}))
        panel_path = EXT_DIR / manifest["side_panel"]["default_path"]
        self.assertTrue(panel_path.exists())

        # Zero overly broad host permissions
        hosts = manifest.get("host_permissions", [])
        self.assertGreaterEqual(len(hosts), 6)
        for h in hosts:
            self.assertNotIn("<all_urls>", h)
            self.assertTrue(h.startswith("https://"), f"Non-HTTPS host: {h}")

        # Verify all declared files exist
        self.assertTrue((EXT_DIR / manifest["background"]["service_worker"]).exists())
        for cs in manifest.get("content_scripts", []):
            for js_file in cs.get("js", []):
                self.assertTrue((EXT_DIR / js_file).exists(), f"Missing {js_file}")
            for css_file in cs.get("css", []):
                self.assertTrue((EXT_DIR / css_file).exists(), f"Missing {css_file}")

    def test_real_png_icon_dimensions(self) -> None:
        for dim in (16, 48, 128):
            icon_path = EXT_DIR / "icons" / f"icon-{dim}.png"
            self.assertTrue(icon_path.exists(), f"Missing {icon_path}")
            with Image.open(icon_path) as img:
                self.assertEqual(img.format, "PNG")
                self.assertEqual(img.size, (dim, dim))

    def test_zero_forbidden_dom_apis_and_zero_network_calls(self) -> None:
        forbidden_dom = [
            "innerHTML",
            "outerHTML",
            "insertAdjacentHTML",
            "document.write(",
            "eval(",
            "new Function(",
        ]
        forbidden_net = [
            "fetch(",
            "XMLHttpRequest",
            "sendBeacon(",
        ]

        ext_js_files = list(EXT_DIR.rglob("*.js"))
        ext_html_files = list(EXT_DIR.rglob("*.html"))
        self.assertGreaterEqual(len(ext_js_files), 6)

        for path in ext_js_files:
            code = path.read_text(encoding="utf-8")
            for bad in forbidden_dom:
                self.assertNotIn(bad, code, f"Forbidden DOM API {bad} in {path}")
            for net in forbidden_net:
                self.assertNotIn(net, code, f"Unexpected network call {net} in {path}")
            # Enforce async/await only (no .then chains)
            self.assertNotIn(".then(", code, f"Use async/await instead of .then() in {path}")

        for path in ext_html_files + list(DOCS_DIR.rglob("*.html")):
            html = path.read_text(encoding="utf-8")
            self.assertIsNone(re.search(r"\son[a-z]+\s*=", html, re.IGNORECASE), f"Inline event handler in {path}")
            # Inline script without src= is forbidden
            for match in re.finditer(r"<script(?![^>]*\bsrc=)[^>]*>", html, re.IGNORECASE):
                self.fail(f"Inline script tag found in {path}: {match.group(0)}")

    def test_service_worker_side_panel_api_name(self) -> None:
        sw = (EXT_DIR / "background" / "service_worker.js").read_text(encoding="utf-8")
        self.assertIn("openPanelOnActionClick: true", sw)
        self.assertNotIn("openPanelOnActionIconClick", sw)

    def test_i18n_en_es_key_parity(self) -> None:
        i18n_text = (EXT_DIR / "lib" / "i18n.js").read_text(encoding="utf-8")
        en_block = re.search(r"en:\s*\{([\s\S]*?)\n  \},\n  es:", i18n_text)
        es_block = re.search(r"es:\s*\{([\s\S]*?)\n  \}\n\}\);", i18n_text)
        self.assertIsNotNone(en_block, "Could not locate EN block")
        self.assertIsNotNone(es_block, "Could not locate ES block")

        en_keys = set(re.findall(r"^\s+([a-zA-Z0-9_]+):", en_block.group(1), re.MULTILINE))
        es_keys = set(re.findall(r"^\s+([a-zA-Z0-9_]+):", es_block.group(1), re.MULTILINE))
        self.assertGreater(len(en_keys), 70)
        self.assertEqual(en_keys, es_keys, f"i18n mismatch: {en_keys ^ es_keys}")

    def test_cws_listing_and_privacy_policy_compliance(self) -> None:
        cws_md = (ROOT / "CHROMEWEBSTORE.md").read_text(encoding="utf-8")
        listing_section = cws_md.split("## 2. Official URLs")[0]
        for jargon in ("MutationObserver", "Shadow DOM", "service worker", "chrome.storage"):
            self.assertNotIn(jargon, listing_section, f"Avoid internal jargon '{jargon}' in user-facing store copy")
        # Prevent CWS Yellow Argon repeated comma-separated brand list
        self.assertNotIn("ChatGPT, Claude, Gemini", listing_section)

        privacy_html = (DOCS_DIR / "privacy.html").read_text(encoding="utf-8")
        self.assertIn("does not collect", privacy_html)
        self.assertIn("ariasjuancamilo02@gmail.com", privacy_html)

    def test_cws_zip_hygiene_if_built(self) -> None:
        if not ZIP_PATH.exists():
            self.skipTest("ZIP not packaged yet")
        with zipfile.ZipFile(ZIP_PATH, "r") as zf:
            names = set(zf.namelist())
            self.assertIn("manifest.json", names)
            self.assertIn("icons/icon-128.png", names)
            for forbidden in ("CHROMEWEBSTORE.md", "README.md", "tests/", "docs/", "store_assets/"):
                for name in names:
                    self.assertFalse(name.startswith(forbidden), f"Dev file leaked into CWS ZIP: {name}")


class TestContextRelayHeadlessChromeE2E(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.chrome_exe = find_chrome()
        if not cls.chrome_exe:
            raise unittest.SkipTest("Chrome/Chromium not installed in this environment")

        handler = functools.partial(QuietHandler, directory=str(ROOT))
        cls.httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        if hasattr(cls, "httpd"):
            cls.httpd.shutdown()
            cls.httpd.server_close()

    def dump_dom(self, relative_url: str, extra_args: list[str] | None = None) -> str:
        url = f"http://127.0.0.1:{self.port}/{relative_url.lstrip('/')}"
        cmd = [
            self.chrome_exe,
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--lang=en-US",
            "--virtual-time-budget=3000",
            "--dump-dom",
        ]
        if extra_args:
            cmd.extend(extra_args)
        cmd.append(url)
        res = subprocess.run(cmd, capture_output=True, text=True, check=True, timeout=30)
        return res.stdout

    def test_sidepanel_vault_and_handoff_render_live(self) -> None:
        vault_dom = self.dump_dom("extension/sidepanel/sidepanel.html")
        self.assertIn("Work &amp; Projects", vault_dom)
        self.assertIn("Current Project", vault_dom)
        self.assertIn("My Role &amp; Tech Stack", vault_dom)
        self.assertIn("/my-role", vault_dom)
        self.assertIn("{{1}}", vault_dom)
        self.assertIn("3/10 cards", vault_dom)

        handoff_dom = self.dump_dom("extension/sidepanel/sidepanel.html?tab=handoff")
        self.assertIn("Export Chat (.md)", handoff_dom)
        self.assertIn("Save Brief as Card", handoff_dom)
        for ai in ("ChatGPT", "Claude", "Gemini", "Perplexity", "DeepSeek", "Grok"):
            self.assertIn(ai, handoff_dom)

    def test_docs_landing_and_live_secret_shield_demo(self) -> None:
        docs_dom = self.dump_dom("docs/index.html")
        self.assertIn("[REDACTED_API_KEY]", docs_dom)
        self.assertIn("[REDACTED_EMAIL]", docs_dom)
        self.assertIn("[REDACTED_ID]", docs_dom)
        self.assertIn("Scrubbed 4 secrets locally", docs_dom)

        guide_html = (ROOT / "docs" / "transfer-context-between-chatgpt-claude-gemini.html").read_text(encoding="utf-8")
        self.assertIn("juanwar89.goatcounter.com/count", guide_html)
        self.assertIn("google-site-verification", guide_html)
        self.assertIn("ko-fi.com/s/9e323f8d7e", guide_html)
        self.assertIn("mpchooddoocpkjlkbaelbnlphbkjjlle", guide_html)
        self.assertEqual(re.findall(r"\bon[a-z]+\s*=", guide_html, re.IGNORECASE), [])
        self.assertEqual(re.findall(r"\sstyle\s*=", guide_html, re.IGNORECASE), [])

    def test_core_js_modules_in_real_chrome_engine(self) -> None:
        # Write a temporary ESM test runner under ROOT and execute it inside real Headless Chrome!
        harness_html = """<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>E2E Harness</title></head>
<body><pre id="out">PENDING</pre>
<script type="module" src="./_e2e_harness.js"></script>
</body></html>
"""
        harness_js = """
import { redactSecrets } from './extension/lib/redactor.js';
import {
  buildHandoffBrief,
  extractTemplateVariables,
  formatChatAsMarkdown,
  resolveTemplateVariables
} from './extension/lib/handoff.js';
import { detectPlatformFromUrl } from './extension/lib/platforms.js';
import {
  activateLicenseKey,
  consumeHandoffQuota,
  createFolder,
  exportVaultAsMarkdown,
  loadVault,
  upsertCard,
  verifyProLicenseKey
} from './extension/lib/storage.js';

function makeValidKey(prefix) {
  let hash = 0x811c9dc5;
  const payload = `${prefix}:CR-LOCAL-VAULT-2026`;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const c = ((hash ^ (hash >>> 16)) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  return `${prefix}-${c}`;
}

async function run() {
  const results = {};
  const fakeKey = ['sk', 'live', '51AbCdEfGhIjKlMnOpQrStUvWxYz'].join('_');
  const scrubbed = redactSecrets(
    `Key ${fakeKey} JWT eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123def456 email a@b.co NIT 900123456-7 Client AcmeX`,
    ['AcmeX']
  );
  results.redactedCount = scrubbed.totalRedacted;
  results.redactedOk = !scrubbed.text.includes(fakeKey) && !scrubbed.text.includes('a@b.co') && scrubbed.text.includes('[REDACTED_CUSTOM]');

  const fakeOpenAiKey = ['sk', 'proj', 'abcdefghijklmnopqrstuvwxyz1234'].join('-');
  const brief = await buildHandoffBrief({
    sourceName: 'Claude',
    targetName: 'ChatGPT',
    title: 'API Refactor',
    turns: [
      { role: 'user', content: `Refactor auth middleware using ${fakeOpenAiKey}` },
      { role: 'assistant', content: 'Here is a clean middleware structure.' },
      { role: 'user', content: 'Add rate limiting next.' }
    ],
    turnsToKeep: 2,
    scrubSecrets: true
  });
  results.briefHasGoal = brief.brief.includes('Original Goal');
  results.briefScrubbed = !brief.brief.includes(fakeOpenAiKey) && brief.redaction.totalRedacted === 1;

  // Multi-AI Chat to Markdown (.md) export with YAML frontmatter & Secret Shield
  const chatMd = formatChatAsMarkdown({
    platformName: 'Claude',
    title: 'Database Migration Plan',
    turns: [
      { role: 'user', content: `Connect with ${fakeOpenAiKey}` },
      { role: 'assistant', content: '```sql\\nSELECT 1;\\n```' }
    ],
    scrubSecrets: true
  });
  results.chatMdFrontmatter = chatMd.markdown.startsWith('---\\ntitle: "Database Migration Plan"')
    && chatMd.markdown.includes('source: "Claude"')
    && !chatMd.markdown.includes(fakeOpenAiKey)
    && chatMd.filename.startsWith('claude-database-migration-plan-');

  // Dynamic {{variables}} extraction & substitution
  const tpl = 'Date: {{date}} | Client: {{Client Name}} | Goal: {{Goal}} | Repeat: {{client name}}';
  const vars = extractTemplateVariables(tpl);
  const resolvedTpl = resolveTemplateVariables(tpl, { 'Client Name': 'Acme Corp', Goal: 'Ship v1' });
  results.templateVarsOk = vars.length === 2
    && vars[0] === 'Client Name'
    && resolvedTpl.includes('Client: Acme Corp')
    && resolvedTpl.includes('Repeat: Acme Corp')
    && !resolvedTpl.includes('{{date}}');

  results.platformDetect = detectPlatformFromUrl('https://claude.ai/chat/123')?.id === 'claude'
    && detectPlatformFromUrl('https://example.com/') === null;

  // Free quota checks (starter seed already has 3 folders, 3 cards)
  const f4 = await createFolder({ name: 'Should Block Free' });
  results.freeFolderBlocked = !f4.ok && f4.error === 'QUOTA_FOLDERS';

  // License check
  const badKey = verifyProLicenseKey('CR-PRO-AAAA-BBBB-0000');
  const goodKeyStr = makeValidKey('CR-PRO-TEST-2026');
  const act = await activateLicenseKey(goodKeyStr);
  results.licenseWorks = !badKey.valid && act.ok;

  // After Pro unlock, folder creation succeeds
  const f4Pro = await createFolder({ name: 'Pro Nested Folder', parentId: 'fld_project' });
  results.proFolderCreated = f4Pro.ok;

  // 4th level depth blocked
  const fDepth = await createFolder({ name: 'Too Deep', parentId: f4Pro.folder.id });
  results.maxDepthEnforced = !fDepth.ok && fDepth.error === 'MAX_DEPTH';

  const addedCard = await upsertCard({ title: 'QA Card', content: 'Hello world', folderId: f4Pro.folder.id });
  results.cardAdded = addedCard.ok;

  const q = await consumeHandoffQuota();
  results.proHandoffUnlimited = q.ok;

  const vault = await loadVault();
  const md = exportVaultAsMarkdown(vault);
  results.mdExportOk = md.includes('QA Card') && md.includes('Pro Nested Folder');

  document.getElementById('out').textContent = JSON.stringify(results);
}

run();
"""
        html_path = ROOT / "_e2e_harness.html"
        js_path = ROOT / "_e2e_harness.js"
        try:
            html_path.write_text(harness_html, encoding="utf-8")
            js_path.write_text(harness_js, encoding="utf-8")
            dom = self.dump_dom("_e2e_harness.html")
            match = re.search(r'<pre id="out">(.*?)</pre>', dom, re.DOTALL)
            self.assertIsNotNone(match, f"Harness output missing in DOM: {dom[:500]}")
            data = json.loads(match.group(1))
            self.assertEqual(data["redactedCount"], 5, f"Unexpected redaction results: {data}")
            for key, val in data.items():
                if key != "redactedCount":
                    self.assertTrue(val, f"Assertion {key} failed: {data}")
        finally:
            html_path.unlink(missing_ok=True)
            js_path.unlink(missing_ok=True)


if __name__ == "__main__":
    unittest.main()
