"""
Generate bespoke ContextRelay PNG icons (16, 48, 128), real-rendered CWS 1280x800
screenshots + 440x280 small promo tile, and clean Chrome Web Store ZIP package.
"""

from __future__ import annotations

import functools
import http.server
import os
import shutil
import socketserver
import subprocess
import tempfile
import threading
import time
import zipfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
ICONS_DIR = EXT_DIR / "icons"
STORE_DIR = ROOT / "store_assets"
DIST_DIR = ROOT / "dist"
ZIP_PATH = DIST_DIR / "contextrelay-v1.0.0.zip"


def find_chrome() -> str:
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
    raise RuntimeError("Google Chrome / Chromium binary not found.")


def load_font(size: int, bold: bool = False, mono: bool = False) -> ImageFont.FreeTypeFont:
    if mono:
        font_candidates = [
            r"C:\Windows\Fonts\consolab.ttf" if bold else r"C:\Windows\Fonts\consola.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
        ]
    else:
        font_candidates = [
            r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ]
    for path in font_candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def draw_icon_master(size: int = 512) -> Image.Image:
    """Crisp geometric ContextRelay emblem: cobalt vault tile + folded card + relay arrow."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Vertical gradient rounded square tile
    pad = int(size * 0.04)
    radius = int(size * 0.22)
    mask = Image.new("L", (size, size), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle([pad, pad, size - pad, size - pad], radius=radius, fill=255)

    grad = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    grad_draw = ImageDraw.Draw(grad)
    top_rgb = (37, 99, 235)     # #2563EB
    bot_rgb = (30, 58, 138)     # #1E3A8A
    for y in range(size):
        ratio = y / max(1, size - 1)
        r = int(top_rgb[0] * (1 - ratio) + bot_rgb[0] * ratio)
        g = int(top_rgb[1] * (1 - ratio) + bot_rgb[1] * ratio)
        b = int(top_rgb[2] * (1 - ratio) + bot_rgb[2] * ratio)
        grad_draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

    img.paste(grad, (0, 0), mask)
    draw = ImageDraw.Draw(img)

    # Subtle inner top highlight border
    draw.rounded_rectangle(
        [pad + 4, pad + 4, size - pad - 4, size - pad - 4],
        radius=radius - 3,
        outline=(147, 197, 253, 95),
        width=max(2, int(size * 0.012)),
    )

    # Stacked Context Vault Card (back sheet hint)
    back_l, back_t, back_r, back_b = int(size * 0.20), int(size * 0.17), int(size * 0.72), int(size * 0.69)
    draw.rounded_rectangle(
        [back_l, back_t, back_r, back_b],
        radius=int(size * 0.08),
        fill=(147, 197, 253, 90),
    )

    # Front Context Card
    card_l, card_t, card_r, card_b = int(size * 0.24), int(size * 0.23), int(size * 0.79), int(size * 0.80)
    draw.rounded_rectangle(
        [card_l, card_t, card_r, card_b],
        radius=int(size * 0.09),
        fill=(255, 255, 255, 255),
    )

    # Context lines at top of card
    line_color = (191, 219, 254, 255)
    lh = int(size * 0.045)
    draw.rounded_rectangle(
        [int(size * 0.33), int(size * 0.33), int(size * 0.64), int(size * 0.33) + lh],
        radius=lh // 2,
        fill=line_color,
    )
    draw.rounded_rectangle(
        [int(size * 0.33), int(size * 0.42), int(size * 0.56), int(size * 0.42) + lh],
        radius=lh // 2,
        fill=line_color,
    )

    # Bold Cobalt Relay Arrow cutting across lower card
    arrow_color = (29, 78, 216, 255)
    stroke = int(size * 0.068)
    y_mid = int(size * 0.62)
    x_start = int(size * 0.33)
    x_end = int(size * 0.69)
    draw.line([(x_start, y_mid), (x_end - int(size * 0.03), y_mid)], fill=arrow_color, width=stroke)
    # Rounded start cap
    cap_r = stroke // 2
    draw.ellipse([x_start - cap_r, y_mid - cap_r, x_start + cap_r, y_mid + cap_r], fill=arrow_color)

    # Crisp arrowhead chevron
    head_len = int(size * 0.13)
    draw.line([(x_end - head_len, y_mid - head_len), (x_end, y_mid)], fill=arrow_color, width=stroke)
    draw.line([(x_end - head_len, y_mid + head_len), (x_end, y_mid)], fill=arrow_color, width=stroke)
    draw.ellipse([x_end - cap_r, y_mid - cap_r, x_end + cap_r, y_mid + cap_r], fill=arrow_color)

    # Emerald shield dot accent (top-right corner of card)
    dot_r = int(size * 0.065)
    dot_cx, dot_cy = int(size * 0.77), int(size * 0.25)
    draw.ellipse([dot_cx - dot_r - 6, dot_cy - dot_r - 6, dot_cx + dot_r + 6, dot_cy + dot_r + 6], fill=(30, 58, 138, 255))
    draw.ellipse([dot_cx - dot_r, dot_cy - dot_r, dot_cx + dot_r, dot_cy + dot_r], fill=(16, 185, 129, 255))

    return img


def generate_icons() -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    master = draw_icon_master(512)
    for dim in (16, 48, 128):
        resized = master.resize((dim, dim), Image.Resampling.LANCZOS)
        resized.save(ICONS_DIR / f"icon-{dim}.png", format="PNG")
    print(f"Generated icons in {ICONS_DIR}")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        return


def capture_sidepanel_renders(chrome_exe: str, out_dir: Path) -> dict[str, Path]:
    handler = functools.partial(QuietHandler, directory=str(EXT_DIR))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()

    renders: dict[str, Path] = {}
    try:
        for tab in ("vault", "handoff", "settings"):
            out_file = out_dir / f"panel_{tab}.png"
            url = f"http://127.0.0.1:{port}/sidepanel/sidepanel.html?tab={tab}"
            cmd = [
                chrome_exe,
                "--headless=new",
                "--disable-gpu",
                "--hide-scrollbars",
                "--lang=en-US",
                "--window-size=520,860",
                "--force-device-scale-factor=2",
                "--virtual-time-budget=2500",
                f"--screenshot={out_file}",
                url,
            ]
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
            renders[tab] = out_file
    finally:
        httpd.shutdown()
        httpd.server_close()
    return renders


def add_soft_shadow(card_img: Image.Image, radius: int = 18, shadow_offset=(0, 14)) -> Image.Image:
    w, h = card_img.size
    pad = 36
    canvas = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))

    # Rounded mask for card
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)

    shadow = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(shadow)
    sx = pad + shadow_offset[0]
    sy = pad + shadow_offset[1]
    s_draw.rounded_rectangle([sx, sy, sx + w, sy + h], radius=radius, fill=(15, 23, 42, 46))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))

    canvas.alpha_composite(shadow)
    rounded_card = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    rounded_card.paste(card_img.convert("RGBA"), (0, 0), mask)

    # Crisp 1px border
    b_draw = ImageDraw.Draw(rounded_card)
    b_draw.rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, outline=(203, 213, 225, 255), width=2)

    canvas.alpha_composite(rounded_card, (pad, pad))
    return canvas


def draw_wrapped_text(draw: ImageDraw.ImageDraw, text: str, x: int, y: int, font: ImageFont.FreeTypeFont, max_width: int, fill, line_gap: int = 8) -> int:
    words = text.split()
    lines = []
    cur = []
    for word in words:
        test = " ".join(cur + [word])
        bbox = draw.textbbox((0, 0), test, font=font)
        if bbox[2] - bbox[0] <= max_width or not cur:
            cur.append(word)
        else:
            lines.append(" ".join(cur))
            cur = [word]
    if cur:
        lines.append(" ".join(cur))

    cur_y = y
    for line in lines:
        draw.text((x, cur_y), line, font=font, fill=fill)
        bbox = draw.textbbox((0, 0), line, font=font)
        cur_y += (bbox[3] - bbox[1]) + line_gap
    return cur_y


def compose_cws_screenshot(
    panel_path: Path,
    out_path: Path,
    eyebrow: str,
    headline: str,
    subcopy: str,
    bullets: list[str],
    accent_chip: str,
    icon_img: Image.Image,
) -> None:
    W, H = 1280, 800
    canvas = Image.new("RGBA", (W, H), (246, 247, 248, 255))
    draw = ImageDraw.Draw(canvas)

    # Subtle architectural grid dots / top light band
    draw.rectangle([0, 0, W, 8], fill=(29, 78, 216, 255))
    draw.ellipse([720, -180, 1460, 560], fill=(239, 246, 255, 255))
    draw.ellipse([-140, 520, 460, 1020], fill=(236, 253, 245, 255))

    # Brand badge top-left
    icon_sm = icon_img.resize((44, 44), Image.Resampling.LANCZOS)
    canvas.alpha_composite(icon_sm, (68, 56))
    font_brand = load_font(24, bold=True)
    font_eyebrow = load_font(16, bold=True)
    font_h1 = load_font(46, bold=True)
    font_sub = load_font(22, bold=False)
    font_bullet = load_font(20, bold=False)
    font_chip = load_font(16, bold=True)

    draw.text((124, 63), "ContextRelay", font=font_brand, fill=(15, 23, 42, 255))

    # Eyebrow pill
    eb_bbox = draw.textbbox((0, 0), eyebrow, font=font_eyebrow)
    eb_w = (eb_bbox[2] - eb_bbox[0]) + 28
    draw.rounded_rectangle([68, 134, 68 + eb_w, 168], radius=17, fill=(219, 234, 254, 255))
    draw.text((82, 141), eyebrow, font=font_eyebrow, fill=(29, 78, 216, 255))

    # Headline & subcopy
    next_y = draw_wrapped_text(draw, headline, 68, 192, font_h1, 610, (15, 23, 42, 255), line_gap=10)
    next_y = draw_wrapped_text(draw, subcopy, 68, next_y + 18, font_sub, 600, (71, 85, 105, 255), line_gap=9)

    # Feature bullets card
    card_y = max(430, next_y + 26)
    draw.rounded_rectangle([68, card_y, 678, card_y + 210], radius=16, fill=(255, 255, 255, 255), outline=(226, 232, 240, 255), width=2)
    by = card_y + 24
    for item in bullets:
        draw.ellipse([92, by + 6, 106, by + 20], fill=(16, 185, 129, 255))
        draw.text((120, by), item, font=font_bullet, fill=(15, 23, 42, 255))
        by += 56

    # Bottom AI compatibility strip
    chip_y = 688
    draw.rounded_rectangle([68, chip_y, 678, chip_y + 52], radius=12, fill=(15, 23, 42, 255))
    draw.text((90, chip_y + 15), accent_chip, font=font_chip, fill=(255, 255, 255, 255))

    # Right column: REAL Side Panel render inside crisp elevated frame
    raw_panel = Image.open(panel_path).convert("RGBA")
    target_w = 450
    scale = target_w / raw_panel.width
    target_h = min(714, int(raw_panel.height * scale))
    cropped_src_h = int(target_h / scale)
    panel_cropped = raw_panel.crop((0, 0, raw_panel.width, min(raw_panel.height, cropped_src_h)))
    panel_resized = panel_cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)

    framed = add_soft_shadow(panel_resized, radius=18)
    px = 1280 - framed.width - 34
    py = (H - framed.height) // 2 + 4
    canvas.alpha_composite(framed, (px, py))

    canvas.convert("RGB").save(out_path, format="PNG")


def compose_small_promo(out_path: Path, icon_img: Image.Image) -> None:
    W, H = 440, 280
    canvas = Image.new("RGBA", (W, H), (246, 247, 248, 255))
    draw = ImageDraw.Draw(canvas)

    draw.rectangle([0, 0, W, 6], fill=(29, 78, 216, 255))
    draw.ellipse([240, -90, 500, 170], fill=(219, 234, 254, 180))
    draw.ellipse([-60, 170, 160, 340], fill=(209, 250, 229, 180))

    icon_md = icon_img.resize((68, 68), Image.Resampling.LANCZOS)
    canvas.alpha_composite(icon_md, (28, 30))

    f_title = load_font(32, bold=True)
    f_sub = load_font(16, bold=False)
    f_pill = load_font(13, bold=True)
    f_ais = load_font(12, bold=True)

    draw.text((112, 34), "ContextRelay", font=f_title, fill=(15, 23, 42, 255))
    draw.rounded_rectangle([112, 74, 266, 98], radius=12, fill=(236, 253, 245, 255), outline=(167, 243, 208, 255))
    draw.text((124, 78), "100% Local · MV3", font=f_pill, fill=(4, 120, 87, 255))

    draw_wrapped_text(
        draw,
        "Nested AI Context Vault & 1-Click Cross-AI Chat Handoff with Local Secret Shield.",
        28,
        122,
        f_sub,
        384,
        (51, 65, 85, 255),
        line_gap=6,
    )

    draw.rounded_rectangle([28, 214, 412, 252], radius=10, fill=(15, 23, 42, 255))
    draw.text((40, 225), "ChatGPT · Claude · Gemini · Perplexity · DeepSeek · Grok", font=f_ais, fill=(255, 255, 255, 255))

    canvas.convert("RGB").save(out_path, format="PNG")


def build_store_assets(chrome_exe: str) -> None:
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    icon_master = draw_icon_master(256)

    with tempfile.TemporaryDirectory() as tmp:
        renders = capture_sidepanel_renders(chrome_exe, Path(tmp))

        compose_cws_screenshot(
            panel_path=renders["vault"],
            out_path=STORE_DIR / "screenshot_1_vault_1280x800.png",
            eyebrow="NESTED CONTEXT VAULT",
            headline="Stop re-explaining your projects to every AI.",
            subcopy="Organize reusable briefs, tech stacks, and coding rules into nested folders — and insert any card with 1 click or /.",
            bullets=[
                "Nested folders up to 3 levels deep — zero flat clutter",
                "Instant / slash command & Alt+I picker inside AI chats",
                "Right-click any web text to clip into your vault locally",
            ],
            accent_chip="Works on ChatGPT · Claude · Gemini · Perplexity · DeepSeek · Grok",
            icon_img=icon_master,
        )

        compose_cws_screenshot(
            panel_path=renders["handoff"],
            out_path=STORE_DIR / "screenshot_2_handoff_1280x800.png",
            eyebrow="1-CLICK CROSS-AI HANDOFF",
            headline="Hit a rate limit? Move your active chat in 1 click.",
            subcopy="Capture your live conversation locally, pack the goal and recent turns, and auto-fill any destination AI tab.",
            bullets=[
                "Built-in Local Secret Shield scrubs API keys, JWTs & emails",
                "Keep 4, 6, 10, or All recent turns with token estimate",
                "Pre-fills target chat box so you review before sending",
            ],
            accent_chip="Zero external servers · Runs 100% on-device in Chrome",
            icon_img=icon_master,
        )

        compose_cws_screenshot(
            panel_path=renders["settings"],
            out_path=STORE_DIR / "screenshot_3_privacy_1280x800.png",
            eyebrow="ZERO LOCK-IN & PRIVACY",
            headline="100% local. No cloud account. No $180/yr tax.",
            subcopy="Own your context forever with free Markdown export, custom secret rules, and English/Spanish auto-detection.",
            bullets=[
                "Zero background network calls, zero tracking, zero cloud",
                "Export clean Obsidian-ready Markdown (.md) anytime free",
                "Optional $19 one-time Pro license — unlimited everything",
            ],
            accent_chip="Strict host scope · Only runs on the 6 supported AI web apps",
            icon_img=icon_master,
        )

        compose_small_promo(STORE_DIR / "promo_small_440x280.png", icon_master)

    print(f"Generated CWS store graphics in {STORE_DIR}")


def package_cws_zip() -> None:
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()

    allowed_files = []
    for path in sorted(EXT_DIR.rglob("*")):
        if path.is_dir():
            continue
        if path.name.startswith(".") or path.suffix in {".pyc", ".map"}:
            continue
        allowed_files.append(path)

    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for file_path in allowed_files:
            arcname = file_path.relative_to(EXT_DIR).as_posix()
            zf.write(file_path, arcname)

    print(f"Packaged {ZIP_PATH} ({len(allowed_files)} files, {ZIP_PATH.stat().st_size:,} bytes)")


def main() -> None:
    generate_icons()
    chrome_exe = find_chrome()
    build_store_assets(chrome_exe)
    package_cws_zip()


if __name__ == "__main__":
    main()
