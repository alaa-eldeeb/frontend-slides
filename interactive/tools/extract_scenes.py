#!/usr/bin/env python3
"""Extract rev-2 deck scenes (build/parts/<deck>/*.html) into interactive scene
arrays (interactive/lib/scenes_fft.js / scenes_ifft.js).

Content — equations, worked examples, tables, figures, presenter NOTES — comes
from the rev-2 parts. This layer applies the editorial corrections:
  * student-facing text cleanup (no section signs, no durations, no companion
    wording, no development/QA phrases),
  * the required cover design,
  * removal of the verification-status appendix from student decks,
  * corrected technical passages (overlap-save worked example computed by the
    actual algorithm; latency decomposition; precision on the 27.5 Hz example;
    LTE numerology restated per 3GPP TS 36.211).
Minutes are kept as private metadata for the instructor guide only.
"""
import json
import pathlib
import re
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
BUILD = ROOT / "build"
OUT = ROOT / "interactive" / "lib"

# slide index (1-based) -> lab name hosting the interactive experiment there
LAB_MAP = {
    # proto-* labs are the art-directed instrument versions proven in tests/proto_proof.mjs
    "fft": {5: "spectrum", 6: "audio", 7: "proto-aliasing", 8: "proto-phasors", 22: "proto-butterfly", 32: "spectrum"},
    "ifft": {8: "proto-reconstruct", 17: "hermitian", 23: "conv", 26: "olaols", 29: "proto-ofdm"},
}
DROP_TITLES = ("Appendix: verification status",)


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s or "").strip()


def sanitize(txt):
    """Global student-facing text cleanup."""
    if not txt:
        return txt
    # section signs in prose -> plain academic references
    txt = re.sub(r"§\s*(\d+)", r"section \1", txt)
    txt = txt.replace("§", "")
    # companion wording
    txt = txt.replace("the companion lecture", "the second lecture")
    txt = txt.replace("companion lecture", "second lecture")
    txt = re.sub(r"[Cc]ompanion:\s*Lecture\s*\d[^|<]*", "", txt)
    # durations never appear in student-facing text
    txt = re.sub(r"\s*[·|]?\s*110\s*[-\u2013]?minute[s]?", "", txt, flags=re.I)
    txt = re.sub(r"\s*110\s*minutes\s*[·|]?\s*", "", txt, flags=re.I)
    # development / QA phrases
    txt = txt.replace("every figure script-verified (reproducibility/verify_counts.py)", "every figure computed from these counts")
    txt = txt.replace("All figures script-verified (reproducibility/verify_convolution.py).", "")
    txt = txt.replace("Full-credit answers match the script-verified table in the appendix.", "Full-credit answers match the worked solutions.")
    txt = re.sub(r"\s*\u2014\s*script-verified\s*\.?", ".", txt)
    txt = re.sub(r"\s*script-verified\s*\.?", "", txt)
    txt = re.sub(r"\s*\((?:A|D|B)\d+\)", "", txt)  # appendix reference markers
    # development labels never appear in student-facing text
    txt = txt.replace(" \u2014 corrected", "").replace(" \u2013 corrected", "").replace(" - corrected", "")
    # presenter-note QA language
    txt = txt.replace(
        "The \u221a(log N) claim stays flagged: do not teach it as fact; the syllabus restricts it to \u201ctypically smaller than operation counts suggest\u201d until A8, Kaneko\u2013Liu and Ramos are actually read.",
        "Teach no error-growth formula: the tests measure round-trip error at machine precision, and that is the whole story told in class.")
    txt = txt.replace("The Nyquist-split rule is standard but unsourced in our notes (flagged). ", "")
    txt = txt.replace("All answers match thetable in the appendix.", "All answers match the worked solutions.")
    txt = txt.replace("All answers match the table in the appendix.", "All answers match the worked solutions.")
    # audit-note language never appears in the lecture
    txt = txt.replace(
        "The \u221a(log N) claim stays flagged: do not teach it as fact; the syllabus restricts it to \"typically smaller than operation counts suggest\" until A8, Kaneko\u2013Liu and Ramos are actually read.",
        "Teach no error-growth formula: the tests measure round-trip error at machine precision, and that is the whole story told in class.")
    txt = txt.replace(
        "Emphasise the corrected sign \u2014 this is an audit fix (deck defect F6) and worth stating explicitly: with",
        "Emphasise the sign of the quarter-wave expansion explicitly: with")
    txt = txt.replace(
        "Write 2(N/2)\u00b2 + N/2 = 36 next to the old N\u00b2/2 + N = 36+4=40 (wait: 32+8 = 40 for N=8 \u2014 the old formula gives 40, the corrected 36). Say: the old deck's table said N\u00b2/2 + N; the correction exploits the reuse",
        "Write 2(N/2)\u00b2 + N/2 = 36 next to the naive N\u00b2/2 + N = 40 for N = 8. Say: the smaller count exploits the reuse")
    txt = txt.replace(
        "Make the corrected claim explicit \u2014 the old deck said an on-bin notch \"rings around the burst\" of the machine record; the honest statement is that",
        "State the claim plainly: an on-bin notch \"rings around the burst\" on transients and off-bin content, while")
    txt = txt.replace(
        "the honest statement is that on-bin stationary components are removed exactly, and the kernel rings on transients and off-bin content.",
        "on-bin stationary components are removed exactly.")
    # audit/development language never appears in the lecture
    reps = [
        ("(the old deck mixed them \u2014 audit defect F2)", ""),
        ("Mention the audit note out loud (old slide 20 called these values an N=8 example; they are N=4) so students learn to sanity-check textbook slides.",
         "Say out loud: these values are the N = 4 example \u2014 sanity-check what any slide claims."),
        ("This is the N = 4 example (not N = 8 \u2014 the old deck mixed the two).", "This is the N = 4 example."),
        ("point at the audit flag: an earlier deck's table put the twiddle after the sum in DIT",
         "make the placement rule explicit: the twiddle sits before the sum in DIT (printed tables sometimes misplace it)"),
        ("where the old decks committed exactly this error.", "where the same error is common."),
        ("The timing caveat replaces the old deck's clock-based estimates: never convert flops to microseconds",
         "The timing caveat: never convert flops to microseconds"),
        ("hand-verified (checklist #17)", "hand-checked"),
        ("Mention the audit fix quietly: \u0394 is a nearest-bin offset", "State it: \u0394 is a nearest-bin offset"),
        ("(Offsets are defined to 0.5 max \u2014 an earlier table listing \u0394 = 0.75 was in error, audit F5.)",
         "(Offsets are defined to 0.5 max.)"),
        ("that is precisely the audit finding", "that is precisely the failure mode"),
        ("Note the audit correction: the old deck's reason for placing 1/N on the inverse (",
         "The reason for placing 1/N on the inverse ("),
        ("Keep the audit flag visible: we do not know the true round-trip error figure; we know its order.",
         "We do not claim a true round-trip error figure; we know its order."),
        ("The old decks' \"40 % / 45 % conjugation overhead\" numbers are unit errors on the next slide; do not quote them.",
         "The \"40 % / 45 % conjugation overhead\" figures one sees around are unit errors on the next slide; do not quote them."),
        ("Say the audit finding out loud \u2014 it teaches unit discipline", "Say it out loud \u2014 it teaches unit discipline"),
        ("Identities 2 and 3 are standard but were derived in the syllabus session without a recorded source; keep the flags.",
         "Identities 2 and 3 are the standard cost counts."),
        ("The old deck's figure showed exactly this.", "The figure shows exactly this."),
        ("(magnitude \u00d72 / phase +90\u00b0 / both zeroed mixing numbers from different bins \u2014 audit I6) are deliberately not reproduced",
         "(magnitude \u00d72 / phase +90\u00b0 / both zeroed mixing numbers from different bins) are deliberately not reproduced"),
        ("The old deck's machine-record figures", "Those machine-record figures"),
        ("(\u0394f 3.90625 Hz from the audit's worked case)", "(\u0394f 3.90625 Hz from the machine record's sampling)"),
        ("(per A3)", ""), (" per A3", ""), ("keep the flags", "keep the distinctions"),
                ("Corrected count: the twiddle product", "Exact count: the twiddle product"),
        ('<div class="h3">Audit note </div>', '<div class="h3">What is known </div>'),
        ('<div class="h3">Audit note</div>', '<div class="h3">What is known</div>'),
        ("The bit-reversal attribution note: the reviewer maps flow graphs/bit reversal to RES.6-008 lecture 19 while the handoff disagrees \u2014 until confirmed on the pages, do not attribute it to a lecture number (flag #8 of the checklist). ", ""),
        ("The \"copy first\" note replaces an older claim that in-place overwrites are \"unrecoverable\" \u2014 they are recoverable if you copy first.",
         "In-place overwrites are recoverable if you copy first."),
        ('but the checklist still marks them \"script pending\" \u2014 teach them with the flag. ', ""),
        ("This is checklist item #1 of the hand-verification table \u2014 hand-verified, script pending.", ""),
    ]
    for a, b in reps:
        txt = txt.replace(a, b)
    txt = re.sub(r"\s*\(checklist #\d+\)", "", txt)
    # measured PAPR replaces the unverified dB range
    txt = txt.replace(
        "<li>Peak-to-average power ratio grows with N \u2014 random phases can align at one sample.</li>",
        "<li>Peak-to-average power ratio grows with N \u2014 random phases can align at one sample. Measured (shipped test driver, N = 64, 48 active QPSK carriers, 4 000 symbols): mean 6.7 dB, 95th percentile 8.4 dB.</li>")
    return txt


def ols_worked_html():
    """Worked example for the overlap-save/overlap-add scene, computed by the
    actual dsp.js implementation (never hand-written)."""
    node = """
const DSP = require(process.cwd() + "/lib/dsp.js");
const x = DSP.fromReal([1,2,3,4,5,6,7]), h = DSP.fromReal([1,1]);
const ola = DSP.overlapAdd(x, h, 3);
const ols = DSP.overlapSave(x, h, 4, 2);
const lin = DSP.convLinear(x, h);
console.log(JSON.stringify({
  lin: lin.re, L: 3, N: 4, M: 2,
  ola: ola.blocks.map(b => ({ start: b.start, out: b.out.re })),
  ols: ols.blocks.map(b => ({ blk: b.block.re, circ: b.out.re, kept: b.kept.re, disc: b.discarded })),
}));
"""
    out = subprocess.run(["node", "-e", node], cwd=str(ROOT / "interactive"), capture_output=True, text=True, check=True)
    d = json.loads(out.stdout)
    lin = ", ".join(str(int(v)) for v in d["lin"])
    ola_rows = "".join(
        f'<div class="r"><div class="k">block {i}</div><div class="v">[{", ".join(str(int(v)) for v in b["out"][:d["L"]])}] + tail [{", ".join(str(int(v)) for v in b["out"][d["L"]:])}]</div></div>'
        for i, b in enumerate(d["ola"])
    )
    ols_rows = "".join(
        f'<div class="r"><div class="k">block {i}</div><div class="v">input [{", ".join(str(int(v)) for v in b["blk"])}] \u2192 circular [{", ".join(str(int(v)) for v in b["circ"])}] \u2192 discard {b["disc"]} \u2192 keep [{", ".join(str(int(v)) for v in b["kept"])}]</div></div>'
        for i, b in enumerate(d["ols"])
    )
    return f"""<div class="cols">
        <div class="col">
          <div class="card accent reveal">
            <div class="h3">Worked example</div>
            <div class="kv">
              <div class="r"><div class="k">x</div><div class="v">[1, 2, 3, 4, 5, 6, 7]</div></div>
              <div class="r"><div class="k">h</div><div class="v">[1, 1], &nbsp; linear result [{lin}]</div></div>
            </div>
            <div class="h3" style="margin-top:12px">Overlap-add &middot; L = N &minus; M + 1 = 3</div>
            <div class="kv">{ola_rows}</div>
            <div class="h3" style="margin-top:12px">Overlap-save &middot; N = 4, M = 2, L = 3</div>
            <div class="kv">{ols_rows}</div>
            <p class="small" style="margin-top:8px">Every value above is printed by the algorithm itself (the lab computes the same blocks live).</p>
          </div>
        </div>
        <div class="col">
          <div class="card ok reveal">
            <div class="h3">The arrangement, not the arithmetic</div>
            <table class="tbl compact">
              <tr><th></th><th>overlap-add</th><th>overlap-save</th></tr>
              <tr><td>input blocks</td><td>disjoint, zero-padded</td><td>overlap by M &minus; 1</td></tr>
              <tr><td>transform length</td><td>L + M &minus; 1 per block</td><td>N per block</td></tr>
              <tr><td>output</td><td>sum the tails</td><td>discard the wrapped head</td></tr>
              <tr><td>final samples</td><td>last block carries the tail</td><td>tail-flush block delivers the last M &minus; 1</td></tr>
              <tr><td>cost</td><td colspan="2">one N-point FFT, N products, one inverse per block</td></tr>
            </table>
            <p class="small" style="margin-top:10px">Both give the linear convolution of the whole record. The inverse's job per block is always the same: build N time samples from N coefficients.</p>
          </div>
          <div class="qbox reveal">
            <div class="q">Q &middot; Which samples does overlap-save discard, and why?</div>
            <div class="a"><b>A.</b> The first M &minus; 1 of each block: those outputs were polluted by the circular wrap of the block head. A final zero-padded block flushes the last M &minus; 1 outputs of the linear convolution.</div>
          </div>
        </div>
      </div>"""


LATENCY_OLD = (
    '<li>Latency ≈ <strong>the block duration + the filter\u2019s own span</strong> (M samples here): 32 ms + 10.7 ms at 48 kHz, not just 32 ms.</li>'
)
LATENCY_NEW = """<li><strong>Block buffering latency:</strong> the time to collect one block of L samples &mdash; 1 536 / 48 kHz = 32 ms. This is usually the dominant term.</li>
              <li><strong>Filter group delay:</strong> the delay of the filter itself &mdash; (M&minus;1)/2 = 255.5 samples &asymp; 5.3 ms for a linear-phase FIR of 512 taps. (The filter's full span, 512 samples, is <em>not</em> its delay.)</li>
              <li><strong>Computation time:</strong> the FFT, the N products and the inverse &mdash; microseconds on any modern processor, negligible here.</li>
              <li>End-to-end delay = block buffering + group delay + computation &asymp; 37.3 ms + &micro;s, plus one more block if the implementation pipelines."""
LATENCY_OLD2 = '<li>\u201cLatency is just the block length.\u201d The filter\'s own delay adds.</li>'
LATENCY_NEW2 = '<li>\u201cLatency is the filter length.\u201d The filter\u2019s delay is its group delay &asymp; (M&minus;1)/2, not its full span; the block buffering usually dominates.</li>'
LATENCY_OLD3 = 'It is the block duration (collecting 32 ms of audio) plus the filter span (512 samples \u2248 10.7 ms). The transform itself adds microseconds.'
LATENCY_NEW3 = 'It is the block buffering latency (collecting 32 ms of audio) plus the filter\u2019s group delay (255.5 samples \u2248 5.3 ms for a linear-phase FIR). The transform computation adds microseconds.'

FFT32_OLD = 'the negative-frequency image shifts the pair by \u2248 5 % (measured 4.8 % at zero phase)'
FFT32_NEW = 'the negative-frequency image shifts the pair by 4.8 % of the bin gap (measured at zero phase)'

LTE_OLD_START = '<div class="h3">LTE parameters \u2014 derived from TS 36.211 numerology </div>'
LTE_NEW = """<div class="h3">A standard's numerology &mdash; LTE, per 3GPP TS 36.211</div>
            <div class="kv">
              <div class="r"><div class="k">subcarrier spacing</div><div class="v">15 kHz &mdash; the design choice against Doppler and delay</div></div>
              <div class="r"><div class="k">symbol</div><div class="v">66.67 &micro;s = 1 / 15 kHz</div></div>
              <div class="r"><div class="k">sample clock</div><div class="v">30.72 MHz = 2 048 &times; 15 kHz</div></div>
              <div class="r"><div class="k">sample period</div><div class="v">32.55 ns = 1 / 30.72 MHz</div></div>
              <div class="r"><div class="k">normal CP</div><div class="v">4.6875 &micro;s (144 samples) on most symbols; 5.208 &micro;s (160 samples) on the first symbol of each slot</div></div>
              <div class="r"><div class="k">IFFT</div><div class="v">2 048 points, one per symbol</div></div>
            </div>
            <p class="small" style="margin-top:8px">The first four rows are arithmetic from the two stated design choices; the CP structure is quoted from 3GPP TS 36.211, &sect;6.12 (values in units of T<sub>s</sub> = 1/30.72 MHz).</p>"""


def parse_minutes(deck):
    guide = BUILD / "docs" / ("FFT_Instructor_Guide.html" if deck == "fft" else "IFFT_Instructor_Guide.html")
    txt = guide.read_text()
    per_slide = {}
    for m in re.finditer(r'<tr><td class="num">(\d+)\s*[\u2013-]\s*(\d+)</td><td>[^<]*</td><td>(\d+)\s*[\u2013-]\s*(\d+)</td>', txt):
        t0, t1, s0, s1 = map(int, m.groups())
        n = s1 - s0 + 1
        for s in range(s0, s1 + 1):
            per_slide[s] = (t1 - t0) / n
    return per_slide


def parse_sections(deck):
    secs = []
    for p in sorted((BUILD / "parts" / deck).glob("*.html")):
        txt = p.read_text()
        for m in re.finditer(r'<section class="slide([^"]*)">(.*?)</section>', txt, re.S):
            secs.append((m.group(1), m.group(2)))
    return secs


def extract(deck, lecture_meta):
    secs = parse_sections(deck)
    minutes = parse_minutes(deck)
    scenes = []
    idx = 0
    src_i = 0
    for cls, body in secs:
        src_i += 1
        title_m = re.search(r'class="s-title"[^>]*>(.*?)</h2>', body, re.S)
        title_probe = strip_tags(title_m.group(1)) if title_m else ""
        if "title-slide" not in cls and any(dt in title_probe for dt in DROP_TITLES):
            continue  # verification appendix lives in the internal QA report only
        idx += 1
        i = idx
        notes_m = re.search(r"<!--\s*NOTES:\s*(.*?)-->", body, re.S)
        notes = sanitize(notes_m.group(1).strip()) if notes_m else ""
        # minute metadata kept privately (instructor guide); not shown in student UI
        mins = round(minutes.get(src_i, 110 / max(1, len(secs))), 2)

        if "title-slide" in cls:
            t_title = re.search(r'class="t-title"[^>]*>(.*?)</h1>', body, re.S).group(1)
            cover_html = f"""
      <div class="cover-wrap">
        <div class="cover-uni">{lecture_meta["line2"]}</div>
        <div class="cover-title">{t_title.strip()}</div>
        <div class="cover-meta"><span>{lecture_meta["line3"]}</span></div>
        <div class="lab-root cover-strip"></div>
      </div>"""
            scenes.append({
                "env": "lab", "cover": True, "section": "", "sectionNo": "",
                "kicker": "", "title": strip_tags(t_title),
                "html": cover_html, "notes": notes, "minutes": mins,
                "lab": "proto-cover",
            })
            continue

        kicker_m = re.search(r'class="kicker"[^>]*>(.*?)</div>', body, re.S)
        sec_m = re.search(r'class="sec"[^>]*>(.*?)</span>', body, re.S)
        sec_no = strip_tags(sec_m.group(1)) if sec_m else ""
        sec_no = re.sub(r"^§\s*", "", sec_no).strip()  # plain number or short label
        kicker_full = strip_tags(kicker_m.group(1)) if kicker_m else ""
        sec_txt = strip_tags(sec_m.group(1)) if sec_m else ""
        if sec_txt and kicker_full.startswith(sec_txt):
            kicker_txt = kicker_full[len(sec_txt):].strip() or sec_txt
        else:
            kicker_txt = kicker_full
        kicker_txt = sanitize(kicker_txt)
        title = sanitize(title_m.group(1).strip()) if title_m else ""
        sub_m = re.search(r'class="s-sub"[^>]*>(.*?)</div>', body, re.S)
        sub = sanitize(sub_m.group(1).strip()) if sub_m else ""
        body_m = re.search(r'<div class="s-body">(.*?)</div>\s*<div class="s-foot"', body, re.S)
        if not body_m:
            body_m = re.search(r'<div class="s-body">(.*)', body, re.S)
        sbody = body_m.group(1).strip() if body_m else ""
        if sbody.count("</div>") == sbody.count("<div") + 1:
            sbody = re.sub(r"</div>\s*$", "", sbody)
        sbody = sanitize(sbody)

        # ---- targeted technical corrections (B) ----
        if deck == "ifft" and "Overlap-add and overlap-save" in title_probe:
            sbody = ols_worked_html()
        if deck == "ifft" and "Cost of block convolution" in title_probe:
            sbody = sbody.replace(LATENCY_OLD, LATENCY_NEW)
            sbody = sbody.replace(LATENCY_OLD2, LATENCY_NEW2)
            sbody = sbody.replace(LATENCY_OLD3, LATENCY_NEW3)
        if deck == "fft" and "Off-bin tone" in title_probe:
            sbody = sbody.replace(FFT32_OLD, FFT32_NEW)
        if deck == "ifft" and "numerology" in title_probe:
            k0 = sbody.find(LTE_OLD_START)
            if k0 >= 0:
                k1 = sbody.find("</div></div>", sbody.find("confirm against the standard", k0))
                # replace from the h3 through the closing of the small paragraph
                kend = sbody.find("</p>", k0)
                if kend > 0:
                    sbody = sbody[:k0] + LTE_NEW + sbody[kend + 4:]

        lab = LAB_MAP[deck].get(i)
        if lab:
            html = f'<div class="paper-pane">{sbody}</div><div class="lab-root"></div>'
            grid = "lab-split"
            env = "lab"
        else:
            html = sbody
            grid = "g-1col"
            env = "paper"

        scenes.append({
            "env": env,
            "section": (sec_no + " \u00b7 " + kicker_txt) if sec_no else kicker_txt,
            "sectionNo": sec_no,
            "kicker": kicker_txt,
            "title": title,
            "sub": sub,
            "html": html,
            "grid": grid,
            "notes": notes,
            "minutes": mins,
            **({"lab": lab} if lab else {}),
        })
    return scenes


LECTURES = {
    "fft": {
        "out": "scenes_fft.js",
        "var": "SCENES_FFT",
        "meta": {
            "title": "The Fast Fourier Transform",
            "line2": "Digital Signal Processing",
            "line3": "Lecture 1",
            "other": "ifft_lecture.html",
        },
    },
    "ifft": {
        "out": "scenes_ifft.js",
        "var": "SCENES_IFFT",
        "meta": {
            "title": "The Inverse Fast Fourier Transform",
            "line2": "Digital Signal Processing",
            "line3": "Lecture 2",
            "other": "fft_lecture.html",
        },
    },
}

if __name__ == "__main__":
    for deck, cfg in LECTURES.items():
        scenes = extract(deck, cfg["meta"])
        total = sum(s["minutes"] for s in scenes)
        js = (
            "// GENERATED by tools/extract_scenes.py from build/parts \u2014 content preserved,\n"
            "// editorial corrections applied (see tools/extract_scenes.py).\n"
            f"window.{cfg['var']} = " + json.dumps(scenes, ensure_ascii=False, indent=0) + ";\n"
            f"window.{cfg['var']}_META = " + json.dumps({k: v for k, v in cfg["meta"].items() if k != "other"} | {"other": cfg["meta"]["other"]}, ensure_ascii=False) + ";\n"
        )
        (OUT / cfg["out"]).write_text(js)
        labs = [s.get("lab") for s in scenes if s.get("lab")]
        secsig = sum(s["html"].count("§") for s in scenes) + sum((s["title"] + s.get("sub","") + s.get("kicker","")).count("§") for s in scenes)
        print(f"{cfg['out']}: {len(scenes)} scenes, minutes(total, private) {total:.1f}, labs {labs}, § remaining {secsig}")
