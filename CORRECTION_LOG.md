# CORRECTION LOG — Second Revision (2026-12-20)

Scope: second revision of both Tanta University DSP lectures (FFT = Lecture 1 of 2, 39 slides; IFFT = Lecture 2 of 2, 33 slides), delivered in place of v1 on branch `arena/a7287973-frontend-slides`. v1 is preserved unchanged at commit `aada702` on GitHub and locally in `archive_v1/`. Every entry below is a change actually made in this revision; every "verified" statement corresponds to a passing assertion in `reproducibility/` (8/8 scripts green via `python3 run_all.py`).

## PART 1 — Technical corrections

### 1. FFT: vibration-frequency reconciliation (27 / 63 / 126 / 252 vs 25 / 65 / 90 / 115 / 250)
- **Search performed** (documented, not assumed): full extracted text of both original deck PDFs, the Numerical Verification Checklist, the Original Deck Audit, and both syllabi were searched for 27, 63, 126, 252 (Hz and bare). **Zero occurrences** of 27/63/126/252 Hz as component frequencies. The original decks' Table 1 (source material) lists six tones 25/50/65/75/90/115 Hz.
- **Rejected**: 27/63/126/252 Hz — unsourced and off-grid (bins 5.4/12.6/25.2/50.4 at Δf = 5 Hz), contradicting the on-bin amplitude pedagogy.
- **Adopted** (one explicitly defined dataset, script `reproducibility/machine_record.py`, CSVs committed): f_s = 5120 Hz, N = 1024, Δf = 5 Hz, T = 200 ms. CURRENT record: 25 Hz (bin 5, 0.30 g, φ = 0, shaft), 65 Hz (bin 13, 0.09 g, 1.1, sideband 90−25), 90 Hz (bin 18, 0.36 g, 0.3, bearing tone), 115 Hz (bin 23, 0.09 g, −0.6, sideband 90+25), 250 Hz (bin 50, 0.12 g, 0.2, fan). COMMISSIONING baseline: 90 Hz at 0.032 g, sidebands 0.012. Record is noise-free (the "broadband noise" phrase was removed from text and figures).
- All amplitudes and bin assignments recalculated from this one dataset and recovered exactly by A = 2|X[k]|/N (on-bin). Sidebands equal (AM depth m = 0.5). Growth 20·log10(0.36/0.032) = 21.02 → **"+21.0 dB"**. RMS: 0.3537 g (current) / 0.2299 g (baseline).
- **Figure patches** (`build/deck.js`): `vibration-time` and `vibration-spec` regenerated with the dataset amplitudes (0.30/0.09/0.36/0.09/0.12), noise term and noise-floor loop deleted; `case-spectra` baselines/current arrays rebuilt (0.032/0.012 vs 0.36/0.09/0.09), labels "0.36 g" and "+21.0 dB at 90 Hz". `ofdm-stems` inspected — already consistent with the corrected OFDM chain, untouched.
- Text: "0.362 g" → "0.36 g" everywhere (incl. IFFT §5 worked answer); slide 7 now carries the defined-record table (f/bin/A/component); "Six components and broadband noise" → "Five tones; the component table is on the next slide".

### 2. FFT: operation counts (units distinguished)
- Rebuilt the §6 table to separate: butterflies (N/2)log₂N = 12 / 5 120; twiddle multiplications (12 / 5 120, of which multiplier-free W = 1 and W = −j: 10 / 1 534, genuinely complex: 2 / 3 586 — trivial twiddles are W⁰ and W^{N/4} only, **never** W^{N/2}); complex additions N log₂N = 24 / 10 240; real flops (mult 6, add 2) 5N log₂N = 120 / 51 200; split-radix 56 / 34 824. Same-unit direct baselines: N² = 1 048 576 complex mult (ratio 204.8), N(N−1) = 1 047 552 adds, 6N² + 2N(N−1) = 8 386 560 real flops (ratio 163.8; N = 8 ratio 4.1). All script-verified (`verify_counts.py`).
- Textbook variants demoted to a "Textbook variants" card + instructor document (compound-operation count 20 480; excluded-stage count 4 608): "never divide one book's number by another book's number". The unsourced "200× speed-up" framing removed from the teaching flow.
- One-split cost corrected form: N²/2 + N/2 complex products after one split (36 vs 64 at N = 8) — from the Numerical Verification Checklist; adopted.

### 3. FFT: sampling/aliasing table
- Checked against its stated signals and kept (script `verify_sampling.py`): Δf = 31.25 Hz (1 kHz/32), 43.07 Hz (44.1 kHz/1024), 46.875 Hz, 5 Hz (5120/1024); 100 ≡ 900 Hz at 1 kHz; 5 kHz → bin 1280 at N = 2048, f_s = 8 kHz. No changes needed — now script-verified.

### 4. FFT: windows / ENBW / leakage / resolution
- Sidelobes **measured** on the periodic windows (16×N zero-padded): rect −13.3, Hann −31.5, **Hamming −44.1**, Blackman −58.1 dB. The deck's earlier "−42 … −43 dB" row replaced by **−44.1 dB**; the textbook −42.7 dB is the symmetric variant (stated in the conventions card). "≈ 18 dB per row" claim dropped (steps are 18.2/12.6/14.0).
- ENBW = N Σw²/(Σw)²: 1.00 / 1.50 / 1.36 / 1.73; scalloping: −3.92 / −1.42 / −1.78 / −1.10 dB; main lobes 2/4/4/6 bins. All script-verified (`verify_windows.py`).
- 27.5 Hz example: peak-bin Dirichlet 0.63662 (−3.92 dB); exact bins 5/6 = 0.60632 / 0.66429 (image perturbation **4.8 %** at zero phase — deck wording "about 5 %" kept as approximation with the measured value shown); bins 5+6 carry 40.4 % of the tone energy.

### 5. IFFT: N = 4 OFDM example — completely rebuilt
- Correct chain (asserted in `verify_ofdm.py`, used identically in deck text, figure, and exercises): X = [1, −1, 1, 1] → **x = [0.5, −0.5j, 0.5, 0.5j]** (v1's last element "0.5" was wrong); h = [1, 0.5j] zero-padded → **H = [1+0.5j, 1.5, 1−0.5j, 0.5]** computed from H[k] = 1 + 0.5j·W₄^{−k} = 1 + 0.5j·j^k (v1's H = [2, 1−j, 2, 1+j] and the self-inconsistent "1 + 0.5(−j)^k" formula are withdrawn); CP = final two samples of x → **s = [0.5, 0.5j, 0.5, −0.5j, 0.5, 0.5j]** (v1's CP copied the wrong end); received after CP removal **r = [0.25, −0.25j, 0.75, 0.75j] = x ⊛₄ h**; **Y = X ⊙ H = [1+0.5j, −1.5, 1−0.5j, 0.5]**; equalised **X̂ = [1, −1, 1, 1]**. Power Σ|X|²/N² = 0.25; |x| = 0.5 (PAPR = 1).
- Fix sites: worked-example slide (IFFT slide 28) kv rows, channel formula card, presenter notes; exercise 10 answer (slide 32); deck figure `ofdm-stems` verified consistent (unchanged).

### 6. IFFT: overlap-add/save, circular/linear, transform lengths
- Re-verified (`verify_convolution.py`): circular [−3,1,1,1] vs linear [1,1,1,1,−4] (N = 5 agrees); OLA/OLS → [1,3,5,7,9,11,13,7]; interpolation x = [1,0,−1,0] → X = [0,2,0,2] → X′ inserted symmetrically → x′[m] = cos(πm/4), **scaled by 1/N with the ORIGINAL length (1/4)** — the deck's rule, now asserted. 1536 + 512 − 1 = 2047 → N = 2048.

### 7. IFFT: block-cost rows corrected
- The v1 row "16 384 vs 512 freq = 32×" is **withdrawn** (N = 512 cannot hold L + M − 1 = 543; "512 freq" is not a computable cost). Replaced by the verified pair: L = 1 536, M = 512, N = 2 048: 786 432 direct vs 124 928 FFT route (56 320 + 8 192 + 56 320 + 4 096) = **6.3×** for the FFT route; L = 32, M = 512, N = 1 024: 16 384 vs 57 344 — **direct wins 3.5×**; crossover ≈ L = 250. Latency row kept (32 ms + 10.7 ms at 48 kHz). Notes updated; "Why the two rows disagree" card rewritten to "Where the crossover sits".

### 8. Unresolved claims — flags preserved, moved to appendices
- Kept verbatim in status (never upgraded): PAPR 8–10 dB; LTE vs 3GPP TS 36.211 (66.67 µs / 30.72 MHz / 32.55 ns / 4.6875 µs / 5.208 µs); √(log N) error growth; "fft() is a DIT variant"; ENBW values now measured but the "verify your library" caution stays; 27.5 Hz 5 % image (measured 4.8 %); round-trip ε order-only; Cooley–Tukey "less than 2N log₂N" vs exact formula; Gauss antecedents; MIT lecture-number mapping.
- **Moved** to the closing appendix slides (FFT slide 39 "Appendix: verification status"; IFFT slide 33 "Appendix: verification status") and into `DSP_Technical_Verification_and_References.pdf`. Flag markup (⚑/flag spans) removed from all in-flow slides.
- Historical/implementation claims (Cooley–Tukey 1965 details, Gauss, FFTW/NumPy backends, library algorithm families) removed from the teaching flow; retained in the verification document's source register.

## PART 2 — Pedagogy

### 9. Title pages (both decks)
- Removed the marketing blurbs quoted by the user (`sub2` line + `t-desc` block) and the slogan chip blocks. Kept: "Digital Signal Processing · Lecture 1 of 2 / 2 of 2" eyebrow, Tanta University two-line block, and two plain chips (lecture number + 110 minutes; companion lecture).

### 10. Headings de-AI'd (all 27 FFT + 23 IFFT rhetorical headings replaced)
- Examples: "Is a 'fast' transform a different transform?" → "The fast algorithm computes the same DFT"; "Cooley–Tukey 1965 — and what the paper did not claim" → "Plan of the lecture"; "Two shops quote the same bill differently" → "Operation counts at N = 8 and N = 1 024"; "A 27.5 Hz tone that does not fit the grid" → "Off-bin tone: leakage and scalloping"; "If these seven lines can be written from memory…" → "Summary: the essential results"; "Why the frequency domain wins — 32× at 512 taps" → "Cost of block convolution in the frequency domain"; "Three conventions, one algebra — kilometres and metres" → "Normalisation conventions"; "What this lecture delivers — and the three silent failures" → "Orientation and learning outcomes"; "LTE numerology ⚑ and the costs of synthesis" → "OFDM numerology and the costs of synthesis"; etc. (full mapping applied in `build/parts/**`).

### 11. Meta-commentary and text reduction
- "Verification, corrected ⚑" card → plain "Verification" card; slide 3's history card replaced by a plan card; "the old deck's own estimate" phrasing removed; "(audit …)" note tags stripped; notes updated where they carried superseded values. Mathematical content untouched (all derivations, worked chains, and tables retained).

## PART 3–4 — Deliverables and QC

### 12. Reproducibility suite (new)
- `reproducibility/`: `dspref.py` (radix-2 + direct DFT/IDFT reference), `machine_record.py` + 2 CSVs, `verify_ofdm.py`, `verify_counts.py`, `verify_sampling.py`, `verify_windows.py`, `verify_anchor_examples.py`, `verify_convolution.py`, `verify_normalisation.py`, `run_all.py`, `README.md`, `matlab/` (4 mirrors). **Final state: ALL 8 SCRIPTS PASSED.**
- Suite-side fixes during bring-up (documented so they are not reintroduced): scalloping measured through the DFT kernel at the nearest bin; inverse-kernel sign; Parseval of [1,2,3,4] = 30; circular convolution needs h zero-padded; OLA accumulator length L+M; Hamming reference = periodic (−44.13); window bin-read assertion relative (<6 %; measured 4.8 %); convolution interpolation scaled by 1/N with the original length.

### 13. Teaching documents (new, PDF)
1. `FFT_Instructor_Guide.pdf` — 110-minute schedule, objectives, board derivations, per-section notes, questions with expected answers, misconceptions, transitions.
2. `IFFT_Instructor_Guide.pdf` — same for Lecture 2 (incl. the OFDM rehearsal script).
3. `Worked_Examples_and_Solutions.pdf` — every worked example with full steps + complete solutions to all 17 problems.
4. `DSP_Student_Problem_Set.pdf` — problems only (A1–A6, B1–B11, C1–C3); **no answers**.
5. `DSP_Technical_Verification_and_References.pdf` — methodology, suite inventory, corrections with evidence, open-claim register, source register.

### 14. QC actually performed
- `run_all.py`: 8/8 green (final run after all edits).
- `qa.mjs` on both rebuilt decks: 39/33 slides, 0 KaTeX errors, 0 render errors, 0 slides without NOTES, 0 empty plots, **0 overflow findings**; navigation OK.
- Figure-vs-text consistency: deck figure generators patched to the defined dataset; `ofdm-stems` inspected and consistent.
- **Visual inspection of every slide**: all 72 slides captured headless at 1920×1080 (`build/capture_all.mjs`), reviewed as 13 contact sheets + full-res reads of the numerically dense slides (Parseval card, interpolation card, OFDM example, cost slide, counts table, windows table, appendix slides). One leftover phrase ("rules of thumb — with a flag") found and cleaned; table-in-ul nesting on FFT slide 7 found and fixed.
- Slide numbering/footers cross-checked (39 / 39 and 33 / 33); cross-lecture references updated (e.g. IFFT §1's cost pointer now cites the verified 6.3× case).

### 15. Preserved artifacts
- v1 decks, parts, zip and manifest: GitHub `aada702` + local `archive_v1/` (untouched).
- Original source uploads copied to `/home/user/build-src/`; original deck text preserved in `.build/original_decks_text.md`.
- Superseded v1 values kept out of the new decks but documented here (OFDM chain; "32×/24576-style" rows; Hamming −42…−43; 0.362 g; noise-floor wording; 40/45 % conjugation overhead).

## Known limitations (honest)
- Web source links were not opened in this revision; the decks and verification document say so ("all links unchecked at time of writing").
- The 27.5 Hz image perturbation was measured at zero phase only.
- Rounding-error growth and split-radix formula generality remain open; the LTE mapping and PAPR figures remain flagged pending 3GPP TS 36.211 and a sourced study respectively.
