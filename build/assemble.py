#!/usr/bin/env python3
"""Assemble the FFT and IFFT lecture decks into self-contained HTML files.

Reads the shared skin (deck.css, deck.js), the inlined KaTeX bundle, the woff2
fonts, and the per-deck slide chunks in build/parts/<deck>/NN_*.html, then
writes FFT_Lecture.html / IFFT_Lecture.html at the repository root.
"""
import base64
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
ASSETS = BUILD / "assets"
FONTS = ASSETS / "fonts"

DECKS = {
    "fft": {
        "out": ROOT / "FFT_Lecture.html",
        "title": "FFT — The Fast Fourier Transform · DSP Lecture",
        "lang": "en",
    },
    "ifft": {
        "out": ROOT / "IFFT_Lecture.html",
        "title": "IFFT — The Inverse Fast Fourier Transform · DSP Lecture",
        "lang": "en",
    },
}

FONT_SPEC = {
    "eb-garamond": ("EB Garamond", {
        "400": (400, "normal"), "500": (500, "normal"), "600": (600, "normal"),
        "700": (700, "normal"), "400i": (400, "italic"), "500i": (500, "italic"),
    }),
    "spectral": ("Spectral", {
        "400": (400, "normal"), "500": (500, "normal"), "600": (600, "normal"),
        "700": (700, "normal"), "400i": (400, "italic"),
    }),
    "ibm-plex-mono": ("IBM Plex Mono", {
        "400": (400, "normal"), "500": (500, "normal"),
    }),
}


def font_faces() -> str:
    blocks = []
    for f in sorted(FONTS.glob("*.woff2")):
        m = re.match(r"([a-z-]+)-latin-(\d+)(-italic|-normal)?\.woff2", f.name)
        if not m:
            continue
        fam_key, weight, italic = m.group(1), m.group(2), (m.group(3) == "-italic")
        if fam_key not in FONT_SPEC:
            continue
        family, table = FONT_SPEC[fam_key]
        key = weight + ("i" if italic else "")
        if key not in table:
            continue
        w, style = table[key]
        data = base64.b64encode(f.read_bytes()).decode()
        blocks.append(
            "@font-face{font-family:'%s';font-style:%s;font-weight:%d;font-display:block;"
            "src:url(data:font/woff2;base64,%s) format('woff2')}" % (family, style, w, data)
        )
    return "\n".join(blocks)


def chrome() -> str:
    return """
  <div class="progress-rail"><div class="fill"></div></div>
  <div class="deck-controls">
    <button id="btnPrev" title="Previous (←)">◀</button>
    <span class="count" id="slideCount">1 / 1</span>
    <button id="btnNext" title="Next (→)">▶</button>
    <button id="btnNotes" title="Presenter notes (N)">NOTES</button>
    <span class="keyhint" id="sectionName"></span>
  </div>
  <div class="notes-drawer" id="notesDrawer">
    <div class="nh">Presenter notes — slide <span id="notesSlide"></span></div>
    <div class="nb" id="notesBody"></div>
  </div>
  <div class="help-overlay" id="helpOverlay">
    <div class="hbox">
      <h3>Keyboard</h3>
      <table>
        <tr><td>→ / Space / PgDn</td><td>next slide</td></tr>
        <tr><td>← / PgUp</td><td>previous slide</td></tr>
        <tr><td>Home / End</td><td>first / last slide</td></tr>
        <tr><td>digits + Enter</td><td>go to slide</td></tr>
        <tr><td>N</td><td>presenter notes</td></tr>
        <tr><td>E</td><td>edit mode (Ctrl+S saves)</td></tr>
        <tr><td>?</td><td>this help</td></tr>
      </table>
    </div>
  </div>
  <div class="edit-hotzone"></div>
  <button class="edit-toggle" id="editToggle" title="Edit mode (E)">EDIT</button>
  <div class="edit-badge">editing</div>
  <div id="typeTo" style="display:none;position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:3000;background:#14202a;color:#d8c99a;font-family:'IBM Plex Mono',monospace;font-size:16px;padding:8px 16px;border-radius:8px;letter-spacing:.12em"></div>
"""


def build_deck(key: str) -> None:
    cfg = DECKS[key]
    parts_dir = BUILD / "parts" / key
    chunks = sorted(parts_dir.glob("*.html"))
    if not chunks:
        sys.exit(f"no slide chunks found in {parts_dir}")
    slides = "\n".join(p.read_text() for p in chunks)

    katex_css = (ASSETS / "katex.inlined.css").read_text()
    katex_js = (ASSETS / "katex.min.js").read_text()
    deck_css = (BUILD / "deck.css").read_text()
    deck_js = (BUILD / "deck.js").read_text()

    html = f"""<!DOCTYPE html>
<html lang="{cfg['lang']}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{cfg['title']}</title>
<style>
/* ---- embedded fonts ---- */
{font_faces()}
/* ---- KaTeX (inlined, fonts embedded) ---- */
{katex_css}
/* ---- deck skin + mandatory viewport base ---- */
{deck_css}
</style>
</head>
<body data-deck="{key}">
<div class="deck-viewport">
  <main class="deck-stage" id="deckStage">
{slides}
  </main>
</div>
{chrome()}
<script>
{katex_js}
</script>
<script>
{deck_js}
</script>
</body>
</html>
"""
    cfg["out"].write_text(html)
    n = len(re.findall(r'<section class="slide', html))
    print(f"{cfg['out'].name}: {len(html)/1e6:.2f} MB, {n} slides")


if __name__ == "__main__":
    for k in DECKS:
        build_deck(k)
