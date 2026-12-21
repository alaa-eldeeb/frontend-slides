# Prototype report — art-directed lecture (stage F)

Six complete, working scenes with the new visual identity, riding the real
lecture architecture (`engine.js` transport/keyboard/notes/contents + `dsp.js`
math + `labs3.js` instruments + `artdir.css` art direction). Every drawn and
displayed value is computed by `dsp.js` at run time.

Open: `interactive/prototype.html` (offline, no remote calls).

## The six scenes

1. **Cover** — `The Fast Fourier Transform` / Digital Signal Processing /
   Lecture 1, exactly as specified. The rotating flower is the real record of
   three on-bin tones (bins 3, 8, 13), drawn from its `ifft` samples.
2. **Sampling and aliasing** — oscilloscope: continuous tone (amber), the exact
   samples the machine receives (white stems), and the signed folded sinusoid
   (cyan) that threads every sample dot. Fold readout shows the signed
   arithmetic: f₀ − round(f₀/fs)·fs.
3. **The DFT as rotating phasors** — complex-plane stage: the N terms of
   X[k] = Σ x[n] e^(−j2πkn/N) lay themselves tip to tail; the amber resultant
   is X[k], with the `dsp.fft` truth printed alongside.
4. **The butterfly** — radix-2 DIT network, N = 8: stages animate with values
   travelling the wires and twiddle markers on the diagonals. The lab computes
   the transform in place and only draws after checking `dsp.fft` (readout
   "matches dsp.fft: yes").
5. **Reconstruction (editorial page)** — one enormous inverse equation over an
   instrument: Hermitian bin pairs build the target waveform; exact at bin 17
   because the signal is three tones at bins 3, 11, 17.
6. **One OFDM symbol, end to end** — engineering schematic (BITS → QPSK → IFFT
   → CP → CHANNEL → → FFT → EQ → BITS) with TX/RX constellations and time
   samples, seeded Gaussian noise (σ per I/Q dimension, labelled), honest CP
   readout, and EVM computed over the active carriers.

## Interaction proof

`node tests/proto_proof.mjs` drives every control in a real headless browser and
asserts recomputed values against `dsp.js` truth. Current run: **19/19 PASS**
(`tests/prototype_proof.json`), including:

- aliasing readouts recompute on both sliders (620 Hz @ 400 Hz → 180 Hz signed −180);
- phasor sums match FFT truth exactly (X[0] = 16.00, |X[3]| = 11.20);
- butterfly stages expose X[0] = 12 and self-verify against `dsp.fft`;
- reconstruction is exact (RMS 0) when the last tone's bin is included;
- OFDM: σ = 0 → EVM 0.00% (exact recovery), σ ↑ → EVM ↑, new-bits button works, N = 64 runs;
- transport: keyboard P (play), R (reset), . (step), ArrowRight (next scene);
- zero console errors across the whole run.

Render evidence: `tests/shots_proto/01–06.png` (each scene at 1920×1080) and
`proof_*.png` (interaction states), produced by `node tests/render.mjs
prototype.html tests/shots_proto` — 6 scenes, 0 errors.

## Visual identity

- Two worlds: deep-navy laboratory instruments (scopes, complex plane,
  schematics) and warm-paper editorial pages (display serif, huge equations,
  engineering dot grid).
- Hairline rules, corner ticks, square slider thumbs, mono readouts. No cards,
  no gradients, no badges, no rounded panels, no generic icons.
- Transport is slim and fades to 22% opacity until touched; animation state is
  controlled by the standard play/pause/reset/step/speed bar + keyboard.

## Next

Redesign of the remaining lecture scenes on these primitives (stage D/E), then
the final package (stage G): both complete lectures, PDFs, instructor guide,
internal verification report, and the test suite with expected outputs.
