#!/usr/bin/env python3
"""Extract the inlined font faces + KaTeX bundle from the committed FFT_Lecture.html
into interactive/assets/ for the interactive-lecture assembler."""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
SRC = ROOT / "FFT_Lecture.html"
OUT = ROOT / "interactive" / "assets"
OUT.mkdir(parents=True, exist_ok=True)

html = SRC.read_text()
i = html.find("/* ---- embedded fonts ---- */")
j = html.find("/* ---- KaTeX")
k = html.find("/* ---- deck skin")
assert 0 < i < j < k, "marker not found in FFT_Lecture.html"

fonts = html[i:j].split("*/", 1)[1].strip()
katex_css = html[j:k].split("*/", 1)[1].strip()

# katex.js = first <script> block after <body>
b = html.find("<body")
s1 = html.find("<script>", b) + len("<script>")
s2 = html.find("</script>", s1)
katex_js = html[s1:s2].strip()
assert "katex" in katex_js[:2000].lower() or "render" in katex_js, "katex js not found"

(OUT / "fonts.css").write_text(fonts)
(OUT / "katex.css").write_text(katex_css)
(OUT / "katex.js").write_text(katex_js)
print("fonts.css %.1f KB | katex.css %.1f KB | katex.js %.1f KB" % (
    len(fonts) / 1e3, len(katex_css) / 1e3, len(katex_js) / 1e3))
