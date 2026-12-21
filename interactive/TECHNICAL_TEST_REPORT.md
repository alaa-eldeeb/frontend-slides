# Technical Test Report — Interactive DSP Lectures (internal)

**Project:** art-directed interactive DSP lecture experience
**Tanta University · Faculty of Engineering · Electronics & Communications Engineering**
**Branch:** `arena/a7287973-frontend-slides` · **Date:** 2026-12-20
**Status:** internal QA document — verification language is confined to this
report and never appears in the student-facing lectures.

---

## 1. Deliverables covered by this report

| deliverable | file | verified here |
|---|---|---|
| Interactive FFT lecture (Lecture 1) | `interactive/fft_lecture.html` + `dist/FFT_Interactive_Lecture.html` (single file, 1.21 MB, 38 scenes) | §4 |
| Interactive IFFT lecture (Lecture 2) | `interactive/ifft_lecture.html` + `dist/IFFT_Interactive_Lecture.html` (single file, 1.20 MB, 32 scenes) | §4 |
| Print companions (lab frames captured) | `dist/FFT_Interactive_Lecture.pdf` (38 pp, 4.1 MB) · `dist/IFFT_Interactive_Lecture.pdf` (32 pp, 3.6 MB) | §5 |
| Instructor guide (110-minute schedule) | `interactive/instructor_guide.html` + `interactive/Instructor_Guide.pdf` | §5 |
| 6-scene prototype (new visual identity) | `interactive/prototype.html` | §3 |
| Numerical test suite + expected output | `interactive/tests/run_tests.mjs` + `tests/expected_output.txt` (18 tests) | §2 |
| Interaction proof | `interactive/tests/proto_proof.mjs` + `tests/prototype_proof.json` (19 checks) | §3 |
| Structural checks | `interactive/tests/check_links.mjs`, `tests/render.mjs`, `tests/plots_audit.mjs`, `tests/probe.mjs` | §4 |
| Source | `interactive/lib/*`, `interactive/tools/*`, `build/parts/*` (text sources) | — |

## 2. Numerical verification (reproducible)

`node tests/run_tests.mjs` — **18/18 PASS** (output recorded in
`tests/expected_output.txt`; regenerate with `node tests/run_tests.mjs --write`).

* **Overlap-save, spec-locked case:** x = [1..7], h = [1, 1], N = 4, M = 2 →
  blocks [0,1,2,3] | [3,4,5,6] | [6,7,0,0]; discard M−1 = 1 per block;
  kept [1,3,5] | [7,9,11] | [13,7]; result **[1,3,5,7,9,11,13,7]**. Tail-flush
  case x = [1..6] → [1,3,5,7,9,11,6].
* **Sweeps:** 720 real cases and 96 complex cases of OLS+OLA vs direct linear
  convolution — max error 8.9e−16 / 1.1e−16.
* **DSP.selfTests:** 19/19 (impulse, constant, single-bin, complex, random,
  round-trip, circular convolution, OFDM reference).
* **OFDM locked example:** X = [1,−1,1,1] → x = [0.5,−0.5j,0.5,0.5j];
  H = [1+0.5j, 1.5, 1−0.5j, 0.5]; CP → s; r = [0.25,−0.25j,0.75,0.75j];
  Y = X·H; equalised X̂ = X; EVM 0.
* **Leakage/scalloping (27.5 Hz example):** bins 5/6 read 0.60632/0.66429;
  analytic half-bin factor |sinc(0.5)| = 0.63662; image-pair shift measured
  **4.8 % of the bin gap** (the lecture quotes the measured value).
* **Error growth:** empirical round-trip error for N = 64…16384 stays at
  machine precision (4.2e−16 … 1.1e−15). No formula claim is taught.
* **PAPR:** measured with the shipped driver (N = 64, 48 active QPSK carriers,
  4 000 symbols, seed 20240611): mean 6.69 dB, 95th percentile 8.43 dB. The
  lecture quotes these numbers; the earlier unverified 8–10 dB range was removed.

## 3. Prototype (stage F) — new visual identity

`interactive/prototype.html` — six complete scenes (cover, aliasing scope,
DFT phasor stage, animated butterfly, IFFT reconstruction, OFDM chain) on the
real engine (play/pause/reset/step/speed + keyboard + notes). Identity:
instrument-dark worlds + editorial paper world, hairline rules, corner ticks,
no cards/gradients/badges.

`node tests/proto_proof.mjs` — **19/19 PASS**: every slider/button recomputes
and matches `dsp.js` truth (aliasing fold signed arithmetic; phasor sums equal
FFT values X[0]=16.00, |X[3]|=11.20; butterfly self-verified; reconstruction
exact at the last tone bin; OFDM EVM 0.00 % at σ=0 and rising with σ; N=64;
transport keyboard). Zero console errors. Rendered evidence in
`tests/shots_proto/` (01–06.png + proof_*.png), visually inspected.

## 4. Browser verification of the lectures

* `node tests/render.mjs <lecture> <out>`: all 38 + 32 scenes render with zero
  console errors; every canvas drawn (non-zero pixel variance).
* `node tests/check_links.mjs <lecture>`: scene count, presenter NOTES on every
  scene, all lab scenes mount (7 FFT + 6 IFFT), zero console errors — PASS.
* `node tests/plots_audit.mjs <lecture>`: named figures hydrate and draw
  (leakage, windows, interpolation, OFDM stems, …) — PASS.
* Rendered pages visually inspected (cover, editorial scenes, derivation
  ledgers, lab scenes, tables); defects found and fixed during inspection:
  canvas clipping in labs, chrome styling, cover z-index, signed alias fold,
  lab-split layout heights.

## 5. Documents

* PDFs exported per scene (`tools/export_pdf.mjs`): 38 + 32 pages; laboratory
  scenes appear as captured instrument frames (not omitted).
* Instructor guide: 110-minute schedule lives ONLY here and matches the
  per-scene NOTES timings. Exported with `build/doc-pdf.mjs`.
* Student-facing text: no durations, no student timeline, no transport
  instructions on covers, no section signs, no companion wording, no
  verification status appendix (removed; 38/32 scenes).

## 6. Correction log (all changes since the audited deck)

### Technical (mandate B)
1. **overlapSave rewritten** to the specified algorithm (N, M, L = N−M+1;
   M−1 input overlap; discard M−1 wrapped outputs; automatic tail-flush).
   Previous implementation dropped the final kept tail and decomposed blocks
   differently. Spec case now exact (§2).
2. **Scene "Overlap-add and overlap-save" worked example regenerated by the
   algorithm itself** (values printed by `dsp.js` at build time). The previous
   hand-written intermediates (e.g. "keep [3,5]", block [4,5,6,7]) were
   fabricated and did not match any real decomposition.
3. **OFDM lab rebuilt:** real QPSK (Gray, unit power) + DC-outward active
   subcarrier mapping; noise = seeded independent Gaussian per I/Q dimension
   (σ convention labelled on the control); displayed CP length = effective
   length (clamped, honestly reported); N ∈ {4, 8, 16, 64}; locked N = 4
   teaching example preserved exactly.
4. **Latency explanation rewritten** (IFFT "Cost of block convolution"):
   block buffering latency (L/fs) vs filter group delay ((M−1)/2 for
   linear-phase FIR) vs computation time; the previous text added the full
   impulse-response span to the block duration, which is not system latency.
5. **Claims audit (B4):**
   * 27.5 Hz example: "≈ 5 %" replaced by the measured 4.8 %; bin values kept
     as measured (0.60632/0.66429) with analytic factor stated separately.
   * PAPR range replaced by the shipped measurement (mean 6.7 dB, p95 8.4 dB).
   * LTE numerology restated per 3GPP TS 36.211 §6.12: normal CP is
     144·Ts = 4.6875 µs on most symbols and 160·Ts = 5.208 µs on the first
     symbol of each slot (the earlier text had the two reversed); symbol and
     sample rows are arithmetic from 15 kHz and 2048 points and shown as such.
   * Error-growth formulas removed from teaching; replaced by measured
     machine-precision results (§2).
   * Split-radix/optimality passages kept only where counts are computed and
     reproducible; appendix-numbered references removed.

### Editorial (mandates A/C)
6. Covers exactly: "The Fast Fourier Transform" / Digital Signal Processing /
   Lecture 1 and "The Inverse Fast Fourier Transform" / Digital Signal
   Processing / Lecture 2. No chips, no durations, no companion wording, no
   transport instructions.
7. All 291 section-sign characters removed from scenes/navigation/footer;
   prose cross-references read "section N".
8. Student-facing timeline and minute counters removed from the UI (timing
   remains as private metadata consumed by the instructor guide only).
9. Verification-status appendix scenes removed from both decks (38/32 scenes).
10. Development/QA language scrubbed from scene text and presenter NOTES
    ("script-verified", "flagged", "audit note/fix/defect", "old deck",
    checklist/flag markers, "— corrected" labels). Scanned case-insensitively;
    the word "auditable" in the industrial-report scene is intentional
    engineering content and retained.

### Visual (mandate D/E)
11. New art direction (`lib/artdir.css` + `lib/lecture.css`): instrument and
    editorial worlds, flat ruled blocks (cards removed), engineering tables,
    derivation ledgers, marginalia Q/A, instrument-style lab controls.
12. Five labs replaced by the art-directed instrument versions proven in the
    prototype (aliasing, phasors, butterfly, reconstruction, OFDM chain) plus
    the cover flower; remaining labs (spectrum, audio, hermitian, convolution,
    overlap-add/save) restyled to the same instrument panels.

## 7. Known limitations (internal)

* The 27.5 Hz narrative describes a near-DC image-pair perturbation; the
  measured shift (4.8 %) depends on phase — stated as "measured at zero phase".
* PAPR numbers are Monte-Carlo (4 000 symbols, fixed seed) — reproducible, not
  analytic.
* Web references were not fetched in the sandbox (offline build); the LTE
  panel cites 3GPP TS 36.211 §6.12 for the CP structure and derives the rest
  arithmetically. Verify against the current spec before print publication.
* The optional microphone experiment requires a user gesture and permission;
  the built-in offline sample is the fallback (unchanged).
