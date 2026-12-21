#!/usr/bin/env python3
"""package.py — build the final offline package DSP_Interactive_Offline.zip
with a MANIFEST (file list + sizes + sha256). Usage: python3 tools/package.py"""
import hashlib
import pathlib
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
I = ROOT / "interactive"
OUT = I / "DSP_Interactive_Offline.zip"

INCLUDE = [
    # interactive experience
    "index.html", "fft_lecture.html", "ifft_lecture.html", "prototype.html",
    "instructor_guide.html", "Instructor_Guide.pdf",
    "TECHNICAL_TEST_REPORT.md", "PROTOTYPE_REPORT.md",
    "lib/dsp.js", "lib/engine.js", "lib/viz.js", "lib/plots.js",
    "lib/labs.js", "lib/labs2.js", "lib/labs3.js",
    "lib/style.css", "lib/artdir.css", "lib/lecture.css",
    "lib/scenes_fft.js", "lib/scenes_ifft.js",
    "assets/fonts.css", "assets/katex.css", "assets/katex.js",
    # single-file deliverables + PDFs (self-contained: open anywhere)
    "FFT_Interactive_Lecture.html", "IFFT_Interactive_Lecture.html",
    "FFT_Interactive_Lecture.pdf", "IFFT_Interactive_Lecture.pdf",
    "dist/FFT_Interactive_Lecture.html", "dist/IFFT_Interactive_Lecture.html",
    "dist/FFT_Interactive_Lecture.pdf", "dist/IFFT_Interactive_Lecture.pdf",
    "dist/Instructor_Guide.pdf",
    # tests (reproducible) + expected outputs
    "tests/run_tests.mjs", "tests/expected_output.txt",
    "tests/proto_proof.mjs", "tests/prototype_proof.json",
    "tests/check_links.mjs", "tests/render.mjs", "tests/probe.mjs",
    "tests/plots_audit.mjs", "tests/launch.mjs",
    # authoring tools + authoritative deck text sources
    "tools/extract_scenes.py", "tools/assemble.py", "tools/export_pdf.mjs",
    "tools/build_deckparts.py", "tools/prep_assets.py",
]
BUILD_PARTS = sorted((ROOT / "build" / "parts").glob("*/*.html"))
BUILD_DOCS = sorted((ROOT / "build" / "docs").glob("*_Instructor_Guide.html"))

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()[:16]

manifest = ["DSP_Interactive_Offline — package manifest", "=" * 48]
with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
    for rel in INCLUDE:
        p = I / rel
        if not p.exists():
            print("MISSING", rel); continue
        z.write(p, "interactive/" + rel)
        manifest.append(f"{sha(p)}  {p.stat().st_size:>9}  interactive/{rel}")
    for p in BUILD_PARTS + BUILD_DOCS:
        rel = p.relative_to(ROOT)
        z.write(p, str(rel))
        manifest.append(f"{sha(p)}  {p.stat().st_size:>9}  {rel}")
    mtxt = "\n".join(manifest) + "\n"
    z.writestr("MANIFEST.txt", mtxt)
print(f"{OUT.name}: {OUT.stat().st_size/1e6:.1f} MB, {len(manifest)-1} files")
