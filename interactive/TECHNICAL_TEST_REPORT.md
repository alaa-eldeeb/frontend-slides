# Technical Test Report — Interactive DSP Lectures

**Project:** interactive, animated DSP lecture experience (FFT = Lecture 1 of 2, IFFT = Lecture 2 of 2, 110 min each)
**Tanta University · Faculty of Engineering · Electronics & Communications Engineering**
**Branch:** `arena/a7287973-frontend-slides` · **Date:** 2026-12-20

---

## 1. Deliverables covered by this report

| deliverable | file | verified here |
|---|---|---|
| Interactive FFT lecture (primary) | `interactive/dist/FFT_Interactive_Lecture.html` (single file, 1.17 MB) | §4 |
| Interactive IFFT lecture (primary) | `interactive/dist/IFFT_Interactive_Lecture.html` (single file, 1.15 MB) | §4 |
| Print companions | `interactive/dist/FFT_Interactive_Lecture.pdf` (39 pp) · `IFFT_Interactive_Lecture.pdf` (33 pp) | §5 |
| Instructor guide | `interactive/instructor_guide.html` + `dist/Instructor_Guide.pdf` | §5 |
| Offline package | `interactive/DSP_Interactive_Offline.zip` | §5 |
| Source files | `interactive/lib/*`, `interactive/tools/*`, `interactive/prototype.html`, `interactive/tests/*` | §2–§4 |
| Working prototype (mandatory first stage) | `interactive/prototype.html` — 6 scenes | §3 |

The rev-2 decks (`FFT_Lecture.html`, `IFFT_Lecture.html`, the 5 documentation PDFs, `reproducibility/` 8/8)
remain the QA'd content source; the interactive lectures **host that content unchanged** (exercises, equations,
worked examples, tables and the 21 figures are extracted verbatim from `build/parts/*` by `tools/extract_scenes.py`).

## 2. Numerical verification (all computed, none decorative)

`interactive/lib/dsp.js` implements radix-2 FFT/IFFT, a direct DFT/IDFT reference, circular convolution, the OFDM
chain, and window metrics. **Self-tests: 19 / 19 passing** (`node -e "require('./lib/dsp.js').selfTests()"`), covering
every test class the brief requires:

| required test | status | detail |
|---|---|---|
| impulse | pass | DFT of δ[n] = 1 for all k (direct == FFT) |
| constant | pass | X[0] = N·c, X[k≠0] = 0 |
| single-bin sinusoid | pass | on-bin tone → single line, amplitude 0.35·N/2 recovered |
| complex input | pass | direct DFT vs FFT on arbitrary complex record, ≤ 1e-8 |
| random input | pass | direct DFT vs FFT on pseudo-random record, ≤ 1e-8 |
| FFT/IFFT round trip | pass | x → X → x, max err ≤ 1e-8 |
| circular convolution | pass | [1,2,3,4] ⊛₄ [1,−1] = [−3,1,1,1]; FFT-domain product == direct |
| OFDM reference (locked) | pass | see below, machine record JSON emitted |

**Locked N = 4 OFDM reference (must match exactly):** X = [1, −1, 1, 1] → x = [0.5, −0.5j, 0.5, 0.5j];
h = [1, 0.5j] → H = [1+0.5j, 1.5, 1−0.5j, 0.5]; CP = last two samples of x → s = [0.5, 0.5j, 0.5, −0.5j, 0.5, 0.5j];
r = x ⊛₄ h = [0.25, −0.25j, 0.75, 0.75j]; Y = X ⊙ H = [1+0.5j, −1.5, 1−0.5j, 0.5]; X̂ = X; EVM 0.
The interactive OFDM laboratory (IFFT scene 29) reproduces x, H, Y, X̂ and EVM 0 live (headless-render spot-check:
readouts `x = [0.5, -0.5j, 0.5, 0.5j]`, `H [1 + 0.5j, 1.5, 1 - 0.5j, 0.5]`, `Y = X⊙H [1 + 0.5j, -1.5, 1 - 0.5j, 0.5]`,
`X̂ [1, -1, 1, 1]`, `EVM 0 (exact ✓)`, spectrum lines |Y| = 1.12 / 1.5 / 1.12 / 0.5 ✓).

All laboratory plots (aliasing fₐ, phasor sums, butterfly intermediates, reconstruction records, Hermitian pairs,
convolution wraps, OLA/OLS blocks, OFDM chain, audio spectra) are computed through this module on every frame —
there are no hard-coded plot values.

## 3. Prototype (mandatory first stage) — build, render, inspect

`interactive/prototype.html` contains the six required working scenes: (1) lecture cover, (2) responsive
sampling/aliasing experiment, (3) rotating-phasor DFT visualisation, (4) animated radix-2 butterfly,
(5) spectrum→signal reconstruction, (6) interactive OFDM chain. Headless render (`tests/render.mjs`):
**6 scenes, 0 console errors**, all labs mounted, canvases drawn (pixel-variance checks), NOTES present in every
scene (`tests/shots_proto/report.json`). Visual inspection of all 6 screenshots + math spot-checks:

* aliasing: fₐ readout exact (5.00 Hz at fin 5 Hz < fs/2 6 Hz), sampled spectrum normalised to its panel;
* phasors: X[1] = 2.800 = 0.35·N/2 for N = 16 (imaginary part 0.000) ✓;
* butterfly: N = 8 x = 1…8 — state table reads input bit-reversed (1,5,3,7,2,6,4,8), stage values
  (6,−4,10,−4,8,−4,12,−4), final row (36, −4+9.66j, −4+4j, −4+1.66j, −4, −4−1.66j, −4−4j, −4−9.66j) = the true
  DFT; “✓ matches direct DFT” check on;
* reconstruction: bins 1+7 default → real cosine record [0.13, 0.09, 0, −0.09, −0.13, −0.09, 0, 0.09],
  max |Im| 0.000 (real ✓), PAPR 2.00 ✓;
* OFDM: locked readouts as in §2.

**Defects found in the render-inspect loop and fixed (each re-rendered and re-inspected):** OFDM rack printing
`[object Object]` (control objects appended instead of their DOM elements); laboratories collapsing to zero
height (`figure.fig { height: 100% }` defeating flex sizing); grid wrap limiting labs to 58% width; OFDM channel
taps mis-wired (tap-2 real/imag defaults) — readouts now show the locked reference; butterfly state table
overflow; reconstruct stems auto-scaling; aliasing spectrum normalisation; cover art/timeline label collisions.
The prototype remains in the repository as the stage-1 artefact (`interactive/prototype.html`,
`interactive/tests/shots_proto/01–06.png`).

## 4. Full lectures — render tests

Headless Chromium render of both lectures at 1920×1080 (`node tests/render.mjs <html> <out>`), per-scene
screenshots + console/pageerror capture + DOM checks:

| check | FFT lecture | IFFT lecture |
|---|---|---|
| scenes | 39 | 33 |
| console errors / page errors | **0** | **0** |
| presenter NOTES (HTML comments) on every scene | 39 / 39 | 33 / 33 |
| live labs mounted + canvases drawn (pixel variance > 12) | 6 lab scenes (spectrum ×2, audio, aliasing, phasors, butterfly) — all drawn | 5 lab scenes (reconstruct, hermitian, conv, olaols, ofdm ×3 canvases) — all drawn |
| minutes total (from the 110-minute schedule tables) | 110.0 | 110.0 |
| static SVG figures hydrated from `lib/plots.js` | 12 / 12 ok | 9 / 9 ok |

Evidence: `interactive/tests/shots_fft/report.json`, `interactive/tests/shots_ifft/report.json`,
`interactive/tests/plots_audit.mjs` (21/21 figures, no NaN attributes after the fix in §6).

Layout spot-checks (screenshots inspected): editorial paper scenes (figure + cards + Q&A typeset with KaTeX),
lab scenes (paper content pane + full-width laboratory with controls/readouts/figures), cover, contents overlay,
timeline with section labels and the “now” marker. KaTeX rendered single-copy after dedup fix (§6).

Responsiveness note: the stage is a fixed 1920×1080 design scaled by the browser (the rev-2 convention);
the render ran at the design viewport. Mobile layout is out of scope per the presentation-stage contract.

## 5. PDF companions, guide, offline package

* `FFT_Interactive_Lecture.pdf` — 39 pages, 1920×1080 landscape, exported from the single-file lecture in
  print mode (`?pdf=1`: laboratories hidden, the QA'd content layout retained, page numbers kept). Spot-checked
  pages: full content, correct KaTeX, no chrome/transport leakage.
* `IFFT_Interactive_Lecture.pdf` — 33 pages, same pipeline.
* `Instructor_Guide.pdf` — A4, from `interactive/instructor_guide.html` (lab inventory + host scenes, keyboard
  map, both 110-minute schedules, teaching prompts, locked values, microphone/offline policy, flags).
* `DSP_Interactive_Offline.zip` — both single-file lectures (fonts + KaTeX embedded, no remote requests),
  both PDFs, the guide (HTML+PDF), this report, and the prototype. Unzip and open the HTML files directly.

## 6. Correction log for this phase

| # | defect | fix | re-verified |
|---|---|---|---|
| 1 | OFDM control rack rendered `[object Object]` | append `slider().el` (also hermitian/conv/olaols racks) | render + readouts ✓ |
| 2 | labs collapsed to 0 height / 58% width | removed `figure.fig{height:100%}` flex conflict; lab scenes use full-width lab with content pane | canvas geometry + variance ✓ |
| 3 | OFDM channel wired to [1, 0.5+0.5j] instead of [1, 0.5j] | tap defaults re = [1, 0], im = [0, 0.5] | H/Y/X̂ readouts = locked values ✓ |
| 4 | butterfly table overflowed the stage | table in its own scroll region; state rows computed from dsp.js | screenshot ✓ |
| 5 | reconstruction stems tiny (1/N scaling), complex default record | auto-scale stems to data; default bins 1+7 (real cosine) | PAPR 2.00, max Im 0 ✓ |
| 6 | deck SVG x-axis labels dropped (`f.H` undefined on ad-hoc frames — latent rev-2 bug) | `axes()` falls back to the SVG height | plots audit 21/21, no NaN attrs ✓ |
| 7 | KaTeX formulas rendered triplicated (two render passes over each other's output) | single guarded render pass (skip elements already containing `.katex`) | screenshot: single copy ✓ |
| 8 | `reveal` blocks vanished after entrance animation (fill-mode) | fill-mode `both`; print mode forces visibility | screenshots ✓ |
| 9 | timeline section labels overlapped at 39 scenes | one short label per section (§n), grouped by `sectionNo` | screenshot ✓ |
| 10 | spectrum analyser squashed a 25 Hz tone into a 0–5120 Hz axis | display band auto-scales to the tones (labelled “band 0–…Hz”), bin grid follows | lab screenshot ✓ |
| 11 | `doc-pdf.mjs` / `export-pdf.mjs` crashed (missing NSS libs after workspace reset) | LD_LIBRARY_PATH includes `/tmp/al2lib/lib` | both exports run ✓ |

## 7. Standing verification flags (preserved, not resolved here)

Unresolved flags stay visible in the appendix/ledger scenes (FFT scene 39, IFFT scene 33) and in
`DSP_Technical_Verification_and_References.pdf`; nothing in the teaching flow presents them as settled:
27.5 Hz “about 5%” image (measured 4.8% at zero phase); √(log N) error growth; B4 ringing; LTE vs
3GPP TS 36.211 numerology; PAPR 8–10 dB; ε order-only statements; the 1-/2-bin rules of thumb; split-radix
generality; Cooley–Tukey “< 2N log₂ N”; Gauss/MIT numbering; “fft() is a DIT variant”; web links unchecked.

## 8. What this report does not claim

* No physical microphone recording was performed in the sandbox; the audio laboratory's mic path is
  permission-gated code exercised by review, with the built-in sample path rendered and computed live.
* Numerical verification is claimed only for the tests in §2 (executed in this session) and the
  `reproducibility/` suite (8/8, rev-2). Visual verification is claimed only for the screenshots inspected
  and listed above.
* The `svg` figure set is drawn from the rev-2 plot library port (`lib/plots.js`); the five figures that lost
  their x-axis labels to the `f.H` bug **in rev-2** now carry those labels — this is a fix, not a re-verification
  of their underlying data (which is unchanged).
