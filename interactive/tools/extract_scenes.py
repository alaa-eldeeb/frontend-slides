#!/usr/bin/env python3
"""Extract rev-2 deck scenes (build/parts/<deck>/*.html) into interactive scene
arrays (interactive/lib/scenes_fft.js / scenes_ifft.js).

Every slide's content — equations (.m/.mb KaTeX source), tables, worked examples,
figures (svg data-plot), presenter NOTES — is preserved verbatim. Only the shell
changes: scenes are hosted in the interactive engine. Timing comes from the
110-minute schedule tables in build/docs/*_Instructor_Guide.html.
"""
import pathlib
import re
import json

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
BUILD = ROOT / "build"
OUT = ROOT / "interactive" / "lib"

# slide index (1-based) -> lab name hosting the interactive experiment there
LAB_MAP = {
    "fft": {5: "spectrum", 6: "audio", 7: "aliasing", 8: "phasors", 22: "butterfly", 32: "spectrum"},
    "ifft": {8: "reconstruct", 17: "hermitian", 23: "conv", 26: "olaols", 29: "ofdm"},
}


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s or "").strip()


def parse_minutes(deck):
    """Parse the 110-minute schedule table -> per-slide minutes."""
    guide = BUILD / "docs" / ("FFT_Instructor_Guide.html" if deck == "fft" else "IFFT_Instructor_Guide.html")
    txt = guide.read_text()
    per_slide = {}
    for m in re.finditer(
        r'<tr><td class="num">(\d+)\s*[–-]\s*(\d+)</td><td>[^<]*</td><td>(\d+)\s*[–-]\s*(\d+)</td>', txt
    ):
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
    for i, (cls, body) in enumerate(secs, start=1):
        notes_m = re.search(r"<!--\s*NOTES:\s*(.*?)-->", body, re.S)
        notes = notes_m.group(1).strip() if notes_m else ""
        mins = round(minutes.get(i, 110 / len(secs)), 2)

        if "title-slide" in cls:
            t_eyebrow = strip_tags(re.search(r'class="t-eyebrow"[^>]*>(.*?)</div>', body, re.S).group(1))
            t_uni = re.search(r'class="t-uni"[^>]*>(.*?)</div>', body, re.S).group(1)
            t_title = re.search(r'class="t-title"[^>]*>(.*?)</h1>', body, re.S).group(1)
            chips = re.findall(r'class="m-chip"[^>]*>(.*?)</span>', body, re.S)
            secs_list = []
            seen = set()
            for k, (cc, bb) in enumerate(secs, start=1):
                if "title-slide" in cc:
                    continue
                sm = re.search(r'class="sec"[^>]*>(.*?)</span>', bb, re.S)
                sn = strip_tags(sm.group(1)) if sm else ""
                tm = re.search(r'class="s-title"[^>]*>(.*?)</h2>', bb, re.S)
                if sn and sn not in seen:
                    seen.add(sn)
                    secs_list.append(f"{sn} {strip_tags(tm.group(1)) if tm else ''}".strip())
            contents = "<br>".join(s.replace("&", "&amp;") for s in secs_list[:14])
            cover_html = f"""
      <div class="cover-wrap">
        <div class="cover-eyebrow">{t_eyebrow}</div>
        <div class="cover-title">{t_title}</div>
        <div class="cover-uni">{t_uni.strip()}</div>
        <div class="cover-meta">{''.join(f"<span>{strip_tags(c)}</span>" for c in chips)}</div>
        <div class="cover-strip">
          <div class="b" style="flex:0 0 46%"><div class="n">Interactive laboratory</div>
            <div class="v" style="height:230px;position:relative"><canvas data-fig="cover-art" style="position:absolute;inset:0;width:100%;height:100%"></canvas></div></div>
          <div class="b" style="flex:1"><div class="n">Sections of this lecture</div>
            <div class="v">{contents}</div>
            <div class="n" style="margin-top:16px">Transport</div>
            <div class="v">P play/pause · . step · R reset · S speed · N notes · ? keys</div>
          </div>
        </div>
      </div>"""
            scenes.append({
                "env": "lab", "cover": True, "section": lecture_meta["short"], "sectionNo": "",
                "kicker": lecture_meta["short"], "title": strip_tags(t_title),
                "html": cover_html, "notes": notes, "minutes": mins,
            })
            continue

        kicker_m = re.search(r'class="kicker"[^>]*>(.*?)</div>', body, re.S)
        sec_m = re.search(r'class="sec"[^>]*>(.*?)</span>', body, re.S)
        sec_no = strip_tags(sec_m.group(1)) if sec_m else ""
        kicker_full = strip_tags(kicker_m.group(1)) if kicker_m else ""
        sec_txt = strip_tags(sec_m.group(1)) if sec_m else ""
        if sec_txt and kicker_full.startswith(sec_txt):
            kicker_txt = kicker_full[len(sec_txt):].strip() or sec_txt
        else:
            kicker_txt = re.sub(r"^\s*§\S+\s*", "", kicker_full).strip() or lecture_meta["short"]
        title_m = re.search(r'class="s-title"[^>]*>(.*?)</h2>', body, re.S)
        title = title_m.group(1).strip() if title_m else ""
        sub_m = re.search(r'class="s-sub"[^>]*>(.*?)</div>', body, re.S)
        sub = sub_m.group(1).strip() if sub_m else ""
        body_m = re.search(r'<div class="s-body">(.*?)</div>\s*<div class="s-foot"', body, re.S)
        if not body_m:
            body_m = re.search(r'<div class="s-body">(.*)', body, re.S)
        sbody = body_m.group(1).strip() if body_m else ""
        # balance: the boundary regex leaves s-body's own closing </div> in the capture
        if sbody.count("</div>") == sbody.count("<div") + 1:
            sbody = re.sub(r"</div>\s*$", "", sbody)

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
            "env": env, "section": (sec_no + " · " + kicker_txt) if sec_no else kicker_txt,
            "sectionNo": sec_no, "kicker": kicker_txt, "title": title, "sub": sub,
            "html": html, "grid": grid, "notes": notes, "minutes": mins,
            **({"lab": lab} if lab else {}),
        })
    return scenes


LECTURES = {
    "fft": {
        "out": "scenes_fft.js",
        "var": "SCENES_FFT",
        "meta": {"short": "FFT", "title": "The Fast Fourier Transform",
                 "label": "Lecture 1 of 2 · 110 minutes", "other": "ifft_lecture.html"},
    },
    "ifft": {
        "out": "scenes_ifft.js",
        "var": "SCENES_IFFT",
        "meta": {"short": "IFFT", "title": "The Inverse Fast Fourier Transform",
                 "label": "Lecture 2 of 2 · 110 minutes", "other": "fft_lecture.html"},
    },
}

if __name__ == "__main__":
    for deck, cfg in LECTURES.items():
        scenes = extract(deck, cfg["meta"])
        total = sum(s["minutes"] for s in scenes)
        js = (
            "// GENERATED by tools/extract_scenes.py from build/parts — content preserved verbatim.\n"
            f"window.{cfg['var']} = " + json.dumps(scenes, ensure_ascii=False, indent=0) + ";\n"
            f"window.{cfg['var']}_META = " + json.dumps(cfg["meta"], ensure_ascii=False) + ";\n"
        )
        (OUT / cfg["out"]).write_text(js)
        labs = [s.get("lab") for s in scenes if s.get("lab")]
        print(f"{cfg['out']}: {len(scenes)} scenes, minutes total {total:.1f}, labs {labs}")
