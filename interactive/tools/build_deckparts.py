#!/usr/bin/env python3
"""Port build/deck.css content-component styles into interactive/lib/deckparts.css,
scoped under .scene-body so they style extracted slide content without touching the
interactive engine's own layout (scenes, chrome, transport, labs)."""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
SRC = ROOT / "build" / "deck.css"
OUT = ROOT / "interactive" / "lib" / "deckparts.css"

DROP = re.compile(
    r"^(html|body|\*|\.slide|\.frame|\.s-head|\.s-title|\.s-sub|\.s-foot|\.kicker|\.pn\b|\.mid\b|\.sec\b"
    r"|\.title-slide|\.t-eyebrow|\.t-title|\.t-rule|\.t-meta|\.t-uni|\.m-chip"
    r"|\.deck-controls|\.deck-viewport|\.deck-stage|\.progress-rail|\.notes-drawer|\.notes-"
    r"|\.help-overlay|\.hbox|\.edit-|\.count|\.keyhint|\.nh\b|\.nb\b|\.typeTo|from\b|to\b)"
)
STRIP = re.compile(r"\.(slide|frame|s-body|deck-stage|deck-viewport)\b\s*")


def top_level_blocks(css):
    """Yield (kind, head, body) for top-level rules and at-rules."""
    i, n = 0, len(css)
    while i < n:
        j = css.find("{", i)
        if j < 0:
            break
        head = css[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            if css[k] == "{":
                depth += 1
            elif css[k] == "}":
                depth -= 1
            k += 1
        body = css[j + 1 : k - 1]
        if head.startswith("@"):
            yield ("at", head, body)
        else:
            yield ("rule", head, body)
        i = k


css = SRC.read_text()
css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)  # strip comments first
out = ["/* deckparts.css — content components ported from build/deck.css, scoped to .scene-body */\n"]
for kind, head, body in top_level_blocks(css):
    if kind == "at":
        if head.startswith("@keyframes"):
            out.append(f"{head} {{{body}}}\n")
        # @media / @font-face: skipped (fonts come from assets/fonts.css)
        continue
    if head.strip() == ":root":
        out.append(f":root {{{body}}}\n")
        continue
    parts = [p.strip() for p in head.split(",")]
    keep = []
    for p in parts:
        if not p or DROP.match(p):
            continue
        p2 = STRIP.sub("", p).strip()
        if not p2 or p2.startswith("html") or p2.startswith("body"):
            continue
        keep.append(p2 if p2.startswith(".scene-body") else ".scene-body " + p2)
    if keep:
        out.append(",\n".join(keep) + " {" + body + "}\n")

OUT.write_text("\n".join(out))
print("deckparts.css:", OUT.stat().st_size // 1024, "KB,", len(out), "blocks")
