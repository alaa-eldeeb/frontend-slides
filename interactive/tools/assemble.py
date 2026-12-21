#!/usr/bin/env python3
"""Assemble the interactive lectures into single-file deliverables:
interactive/dist/FFT_Interactive_Lecture.html and IFFT_Interactive_Lecture.html.
Inlines fonts, KaTeX (with embedded fonts), CSS, and all JS. No remote requests."""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
I = ROOT / "interactive"
OUT = I / "dist"
OUT.mkdir(parents=True, exist_ok=True)

def read(p):
    return (I / p).read_text()

def js_safe(s):
    return s.replace("</script", "<\\/script")

HEAD = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{title} — Interactive Lecture · DSP, Tanta University</title>
<style>
{fonts}
{katex_css}
{style}
{artdir}
{lecture}
</style>
</head>
<body>
<script>
{katex_js}
</script>
<script>
{plots}
</script>
<script>
{dsp}
</script>
<script>
{viz}
</script>
<script>
{labs}
</script>
<script>
{labs2}
</script>
<script>
{labs3}
</script>
<script>
{engine}
</script>
<script>
{scenes}
</script>
<script>
{init}
</script>
</body>
</html>
"""

INIT = """
(function () {{
  var M = window.SCENES_{KEY}_META;
  Engine.init({{
    scenes: window.SCENES_{KEY},
    title: "DSP \\u00b7 " + M.title,
    lectureId: "{key}",
    other: {{ href: M.other, label: "{otherlabel}" }}
  }});
}})();
"""

for key, title, otherlabel in [
    ("fft", "FFT — The Fast Fourier Transform", "Lecture 2 \\u00b7 IFFT \\u203a"),
    ("ifft", "IFFT — The Inverse Fast Fourier Transform", "\\u2039 Lecture 1 \\u00b7 FFT"),
]:
    html = HEAD.format(
        title=title,
        fonts=read("assets/fonts.css"),
        katex_css=read("assets/katex.css"),
        style=read("lib/style.css"),
        artdir=read("lib/artdir.css"),
        lecture=read("lib/lecture.css"),
        katex_js=js_safe(read("assets/katex.js")),
        plots=js_safe(read("lib/plots.js")),
        dsp=js_safe(read("lib/dsp.js")),
        viz=js_safe(read("lib/viz.js")),
        labs=js_safe(read("lib/labs.js")),
        labs2=js_safe(read("lib/labs2.js")),
        labs3=js_safe(read("lib/labs3.js")),
        engine=js_safe(read("lib/engine.js")),
        scenes=js_safe(read(f"lib/scenes_{key}.js")),
        init=INIT.format(KEY=key.upper(), key=key, otherlabel=otherlabel),
    )
    out = OUT / f"{key.upper()}_Interactive_Lecture.html"
    out.write_text(html)
    print(f"{out.name}: {len(html)/1e6:.2f} MB")
