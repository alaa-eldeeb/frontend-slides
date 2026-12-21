/* dsp.js — DSP core for the interactive lecture experience.
   Conventions (fixed by both lectures):
     X[k] = Σ_n x[n] W_N^{kn},  W_N = e^{-j2π/N}   (forward, unscaled)
     x[n] = (1/N) Σ_k X[k] W_N^{-kn}               (inverse, carries 1/N)
   Complex arrays are {re:[...], im:[...]} with plain JS arrays (Float64 ok).
   Verified against reproducibility/ reference values — see tests/test_dsp.mjs. */
(function (root) {
  "use strict";
  const DSP = {};

  /* ---------- basic constructors ---------- */
  DSP.cplx = (re, im) => ({ re: Array.from(re), im: Array.from(im) });
  DSP.zeros = (n) => ({ re: new Array(n).fill(0), im: new Array(n).fill(0) });
  DSP.copy = (x) => ({ re: x.re.slice(), im: x.im.slice() });
  DSP.fromReal = (re) => ({ re: Array.from(re), im: new Array(re.length).fill(0) });
  DSP.len = (x) => x.re.length;

  /* ---------- radix-2 FFT (in place on re/im arrays), sign = -1 forward ---------- */
  function fftCore(re, im, sign) {
    const n = re.length;
    if ((n & (n - 1)) !== 0) throw new Error("fft: length must be a power of two, got " + n);
    // bit reversal permutation
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = sign * -2 * Math.PI / size; // forward (sign=+1): e^{-j2π/size}
      for (let i = 0; i < n; i += size) {
        for (let j = i, k = 0; j < i + half; j++, k++) {
          const ang = step * k;
          const wr = Math.cos(ang), wi = Math.sin(ang);
          const l = j + half;
          const tr = re[l] * wr - im[l] * wi;
          const ti = re[l] * wi + im[l] * wr;
          re[l] = re[j] - tr; im[l] = im[j] - ti;
          re[j] += tr;        im[j] += ti;
        }
      }
    }
  }
  /* forward unscaled: X = FFT(x) */
  DSP.fft = function (x) {
    const y = DSP.copy(x);
    fftCore(y.re, y.im, +1);
    return y;
  };
  /* inverse with 1/N: x = IFFT(X) */
  DSP.ifft = function (X) {
    const y = DSP.copy(X);
    fftCore(y.re, y.im, -1);
    const n = y.re.length;
    for (let i = 0; i < n; i++) { y.re[i] /= n; y.im[i] /= n; }
    return y;
  };

  /* ---------- direct DFT / IDFT (reference implementations) ---------- */
  DSP.dftDirect = function (x) {
    const n = x.re.length, X = DSP.zeros(n);
    for (let k = 0; k < n; k++) {
      let sr = 0, si = 0;
      for (let m = 0; m < n; m++) {
        const ang = -2 * Math.PI * k * m / n;
        const wr = Math.cos(ang), wi = Math.sin(ang);
        sr += x.re[m] * wr - x.im[m] * wi;
        si += x.re[m] * wi + x.im[m] * wr;
      }
      X.re[k] = sr; X.im[k] = si;
    }
    return X;
  };
  DSP.idftDirect = function (X) {
    const n = X.re.length, x = DSP.zeros(n);
    for (let m = 0; m < n; m++) {
      let sr = 0, si = 0;
      for (let k = 0; k < n; k++) {
        const ang = 2 * Math.PI * k * m / n;
        const wr = Math.cos(ang), wi = Math.sin(ang);
        sr += X.re[k] * wr - X.im[k] * wi;
        si += X.re[k] * wi + X.im[k] * wr;
      }
      x.re[m] = sr / n; x.im[m] = si / n;
    }
    return x;
  };
  /* single bin: X[k] = Σ x[n] W^{kn} — used by the phasor lab */
  DSP.dftBin = function (x, k) {
    const n = x.re.length;
    let sr = 0, si = 0;
    for (let m = 0; m < n; m++) {
      const ang = -2 * Math.PI * k * m / n;
      const wr = Math.cos(ang), wi = Math.sin(ang);
      sr += x.re[m] * wr - x.im[m] * wi;
      si += x.re[m] * wi + x.im[m] * wr;
    }
    return { re: sr, im: si };
  };

  /* ---------- convolutions ---------- */
  DSP.convLinear = function (x, h) {
    const n = x.re.length, m = h.re.length, y = DSP.zeros(n + m - 1);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      y.re[i + j] += x.re[i] * h.re[j] - x.im[i] * h.im[j];
      y.im[i + j] += x.re[i] * h.im[j] + x.im[i] * h.re[j];
    }
    return y;
  };
  DSP.convCircular = function (x, h, N) {
    const n = N || x.re.length, y = DSP.zeros(n);
    for (let i = 0; i < x.re.length; i++) for (let j = 0; j < h.re.length; j++) {
      const k = (i + j) % n;
      y.re[k] += x.re[i] * h.re[j] - x.im[i] * h.im[j];
      y.im[k] += x.re[i] * h.im[j] + x.im[i] * h.re[j];
    }
    return y;
  };

  /* ---------- windows (periodic / DFT-even) ---------- */
  DSP.windows = {
    rect:    (n) => new Array(n).fill(1),
    hann:    (n) => Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)),
    hamming: (n) => Array.from({ length: n }, (_, i) => 0.54 - 0.46 * Math.cos(2 * Math.PI * i / n)),
    blackman:(n) => Array.from({ length: n }, (_, i) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / n) + 0.08 * Math.cos(4 * Math.PI * i / n))
  };
  DSP.enbw = (w) => { const n = w.length; const s = w.reduce((a, b) => a + b, 0); const q = w.reduce((a, b) => a + b * b, 0); return n * q / (s * s); };
  DSP.coherentGain = (w) => w.reduce((a, b) => a + b, 0) / w.length;

  /* ---------- amplitude spectrum (one-sided, engineering convention) ---------- */
  DSP.amplitudeSpectrum = function (x, windowName) {
    const n = x.re.length;
    const w = (DSP.windows[windowName || "rect"])(n);
    const wx = DSP.fromReal(w.map((v, i) => v * x.re[i])); // windowed (real input assumed)
    const X = DSP.fft(wx);
    const cg = DSP.coherentGain(w);
    const A = [];
    for (let k = 0; k <= n / 2; k++) {
      const mag = Math.hypot(X.re[k], X.im[k]);
      A.push((k === 0 || k === n / 2 ? 1 : 2) * mag / (n * cg));
    }
    return { bins: A, df: 1 };
  };

  /* ---------- aliasing helper ---------- */
  DSP.aliasFrequency = (f, fs) => {
    const half = fs / 2;
    let fa = ((f % fs) + fs) % fs;
    if (fa > half) fa = fs - fa;
    return fa;
  };

  /* ---------- the locked N = 4 OFDM reference case ----------
     X = [1, −1, 1, 1] → x = [0.5, −0.5j, 0.5, 0.5j]
     h = [1, 0.5j]    → H = [1+0.5j, 1.5, 1−0.5j, 0.5]
     CP = last 2 of x → s = [0.5, 0.5j | 0.5, −0.5j, 0.5, 0.5j]
     r = x ⊛₄ h = [0.25, −0.25j, 0.75, 0.75j]; Y = X⊙H; X̂ = X */
  DSP.ofdmReference = function () {
    const X = DSP.cplx([1, -1, 1, 1], [0, 0, 0, 0]);
    const x = DSP.ifft(X);
    const hPad = DSP.cplx([1, 0, 0, 0], [0, 0.5, 0, 0]);
    const H = DSP.fft(hPad);
    const cpLen = 2;
    const s = { re: x.re.slice(x.re.length - cpLen).concat(x.re), im: x.im.slice(x.im.length - cpLen).concat(x.im) };
    const yLin = DSP.convLinear(s, { re: [1, 0], im: [0, 0.5] });
    const r = DSP.cplx(yLin.re.slice(cpLen, cpLen + 4), yLin.im.slice(cpLen, cpLen + 4));
    const R = DSP.fft(r);
    const Y = { re: X.re.map((v, i) => v * H.re[i] - X.im[i] * H.im[i]), im: X.re.map((v, i) => v * H.im[i] + X.im[i] * H.re[i]) };
    const Xh = {
      re: Y.re.map((v, i) => (v * H.re[i] + Y.im[i] * H.im[i]) / (H.re[i] * H.re[i] + H.im[i] * H.im[i])),
      im: Y.im.map((v, i) => (v * H.re[i] - Y.re[i] * H.im[i]) / (H.re[i] * H.re[i] + H.im[i] * H.im[i]))
    };
    return { X, x, H, cpLen, s, r, R, Y, Xh };
  };

  /* ---------- generic OFDM chain (lab) ---------- */
  /* ---------- seeded RNG + Gaussian noise (sigma per I/Q dimension) ---------- */
  DSP.rng = function (seed) {
    let s = (seed | 0) || 1;
    return function () {
      s |= 0; s = (s + 0x6D2B79F5) | 0;
      let z = Math.imul(s ^ (s >>> 15), 1 | s);
      z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
  };
  DSP.gaussPair = function (rng) {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    v = rng();
    const r = Math.sqrt(-2 * Math.log(u));
    return [r * Math.cos(2 * Math.PI * v), r * Math.sin(2 * Math.PI * v)];
  };

  /* ---------- QPSK: Gray-mapped, unit average power ---------- */
  DSP.qpsk = function (bits) {
    const s = { re: [], im: [] };
    for (let i = 0; i + 1 < bits.length; i += 2) {
      s.re.push((1 - 2 * bits[i]) / Math.SQRT2);
      s.im.push((1 - 2 * bits[i + 1]) / Math.SQRT2);
    }
    return s;
  };

  /* ---------- active-subcarrier mapping ----------
     Place K symbols on the nActive bins closest to DC (|k| order 0, ±1, ±2, ...);
     remaining bins stay 0. Returns { X, bins } where bins[k] = symbol index or -1. */
  DSP.mapSubcarriers = function (symbols, N, nActive) {
    const order = [];
    for (let d = 0; d < N; d++) {
      if (d === 0) order.push(0);
      else { order.push(d); if (N - d !== d) order.push(N - d); }
    }
    const bins = new Array(N).fill(-1);
    const X = DSP.zeros(N);
    const K = Math.min(nActive, symbols.re.length);
    for (let i = 0; i < K; i++) {
      const k = order[i];
      bins[k] = i;
      X.re[k] = symbols.re[i]; X.im[k] = symbols.im[i];
    }
    return { X, bins };
  };

  DSP.ofdmChain = function (opts) {
    const N = opts.N || 4;
    const X = opts.X || DSP.ofdmReference().X;
    const x = DSP.ifft(X);
    const h = { re: (opts.h || [1, 0]).slice(), im: (opts.hIm || [0, 0]).slice() };
    while (h.re.length < N) { h.re.push(0); h.im.push(0); }
    const H = DSP.fft({ re: h.re.slice(0, N), im: h.im.slice(0, N) });
    const cpLen = Math.min(opts.cpLen == null ? 2 : opts.cpLen, N);
    const s = { re: x.re.slice(N - cpLen).concat(x.re), im: x.im.slice(N - cpLen).concat(x.im) };
    const hFull = { re: h.re, im: h.im };
    const yLin = DSP.convLinear(s, hFull);
    const noise = opts.noise || 0;
    const rng = noise > 0 ? DSP.rng(opts.seed == null ? 1 : opts.seed) : null;
    const r = { re: [], im: [] };
    for (let i = 0; i < N; i++) {
      let re = yLin.re[cpLen + i] || 0, im = yLin.im[cpLen + i] || 0;
      if (noise > 0 && rng) {
        // seeded independent Gaussian I/Q noise; sigma = std per real/imag dimension
        const g = DSP.gaussPair(rng);
        re += noise * g[0]; im += noise * g[1];
      }
      r.re.push(re); r.im.push(im);
    }
    const R = DSP.fft(r);
    const Y = { re: [], im: [] }, Xh = { re: [], im: [] };
    for (let i = 0; i < N; i++) {
      Y.re.push(X.re[i] * H.re[i] - X.im[i] * H.im[i]);
      Y.im.push(X.re[i] * H.im[i] + X.im[i] * H.re[i]);
      const d = H.re[i] * H.re[i] + H.im[i] * H.im[i];
      Xh.re.push((R.re[i] * H.re[i] + R.im[i] * H.im[i]) / d);
      Xh.im.push((R.im[i] * H.re[i] - R.re[i] * H.im[i]) / d);
    }
    return { X, x, H, s, r, R, Y, Xh, cpLen };
  };

  /* ---------- overlap-add / overlap-save ---------- */
  DSP.overlapAdd = function (x, h, L) {
    const M = h.re.length, y = new Array(x.re.length + M - 1).fill(0);
    const yi = new Array(y.length).fill(0);
    const blocks = [];
    for (let start = 0; start < x.re.length; start += L) {
      const blk = { re: [], im: [] };
      for (let i = 0; i < L && start + i < x.re.length; i++) { blk.re.push(x.re[start + i]); blk.im.push(x.im[start + i]); }
      const out = DSP.convLinear(blk, h);
      blocks.push({ start, out });
      for (let i = 0; i < out.re.length; i++) { y[start + i] += out.re[i]; yi[start + i] += out.im[i]; }
    }
    return { y: { re: y, im: yi }, blocks };
  };
  /* ---------- overlap-save ----------
     x, h: complex {re,im}. N: transform/block size (FFT length).
     M: filter length (defaults to h.length). L = N - M + 1 new samples per block.
     Each block = [M-1 previous input samples | L new samples], zero-padded to N.
     y_block = x_block (circular N) h ; discard the first M-1 outputs, keep the
     valid samples; a final tail-flush block (zero new samples) carries the last
     M-1 outputs. Output length = len(x) + len(h) - 1 (direct linear convolution). */
  DSP.overlapSave = function (x, h, N, M) {
    M = M == null ? h.re.length : M;
    if (N < M) N = M;
    const L = N - M + 1, D = M - 1;
    const total = x.re.length + h.re.length - 1;
    const y = { re: [], im: [] }, blocks = [];
    let produced = 0, start = 0;
    while (produced < total) {
      // input block: [tail | L new samples], zero past the end of x
      const blk = { re: [], im: [] };
      for (let k = 0; k < N; k++) {
        const gi = start + k - D; // global input index (block position k maps to start + k - D)
        blk.re.push(gi >= 0 && gi < x.re.length ? x.re[gi] : 0);
        blk.im.push(gi >= 0 && gi < x.im.length ? x.im[gi] : 0);
      }
      const out = DSP.convCircular(blk, h, N);
      const kept = { re: out.re.slice(D), im: out.im.slice(D) };
      const nKeep = Math.min(L, total - produced);
      for (let i = 0; i < nKeep; i++) { y.re.push(kept.re[i]); y.im.push(kept.im[i]); }
      blocks.push({
        start,
        block: blk,
        out,
        kept: { re: kept.re.slice(0, nKeep), im: kept.im.slice(0, nKeep) },
        discarded: D,
      });
      produced += nKeep;
      start += L;
    }
    return { y, blocks };
  };

  /* ---------- numerically-equal helper for display ---------- */
  DSP.fmt = (v, d) => {
    if (Math.abs(v) < 5e-13) return "0";
    const s = v.toFixed(d == null ? 3 : d);
    return s.replace(/\.?0+$/, "") || "0";
  };
  DSP.cstr = (z, d) => {
    const re = z.re, im = z.im;
    if (Math.abs(im) < 5e-13) return DSP.fmt(re, d);
    if (Math.abs(re) < 5e-13) return (Math.abs(im - 1) < 5e-13 ? "" : Math.abs(im + 1) < 5e-13 ? "−" : DSP.fmt(im, d).replace("-", "−")) + "j";
    return DSP.fmt(re, d).replace("-", "−") + (im > 0 ? " + " : " − ") + DSP.fmt(Math.abs(im), d).replace("-", "") + "j";
  };

  /* ---------- self tests (also executed by tests/test_dsp.mjs) ---------- */
  DSP.selfTests = function () {
    const out = [];
    const ok = (name, cond, detail) => out.push({ name, pass: !!cond, detail: detail || "" });
    const close = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-10 : tol);

    // impulse
    let X = DSP.fft(DSP.fromReal([1, 0, 0, 0]));
    ok("impulse → flat spectrum", X.re.every(v => close(v, 1)) && X.im.every(v => close(v, 0)));

    // constant
    X = DSP.fft(DSP.fromReal([1, 1, 1, 1]));
    ok("constant → DC only", close(X.re[0], 4) && X.re.slice(1).every(v => close(v, 0)));

    // single-bin cosine N=8, bin 2 → X[2]=X[6]=4
    const n8 = 8, cos2 = [];
    for (let i = 0; i < n8; i++) cos2.push(Math.cos(2 * Math.PI * 2 * i / n8));
    X = DSP.fft(DSP.fromReal(cos2));
    ok("single-bin cosine", close(X.re[2], 4) && close(X.re[6], 4) && close(X.im[2], 0));

    // fft vs direct on complex random input
    const rnd = DSP.cplx([0.2, -1.1, 0.7, 2.3, -0.4, 1.9, -2.2, 0.6], [1.1, -0.3, 0.8, -1.7, 2.4, -0.9, 0.1, -0.5]);
    const F = DSP.fft(rnd), D = DSP.dftDirect(rnd);
    ok("fft == direct DFT (complex input)", F.re.every((v, i) => close(v, D.re[i], 1e-9)) && F.im.every((v, i) => close(v, D.im[i], 1e-9)));

    // round trip
    const rt = DSP.ifft(F);
    ok("FFT/IFFT round trip", rt.re.every((v, i) => close(v, rnd.re[i], 1e-9)) && rt.im.every((v, i) => close(v, rnd.im[i], 1e-9)));

    // Parseval
    let e1 = 0, e2 = 0;
    for (let i = 0; i < 8; i++) { e1 += rnd.re[i] ** 2 + rnd.im[i] ** 2; e2 += F.re[i] ** 2 + F.im[i] ** 2; }
    ok("Parseval", close(e1, e2 / 8, 1e-9));

    // circular convolution [1,2,3,4] ⊛ [1,−1] = [−3,1,1,1]
    const cc = DSP.convCircular(DSP.fromReal([1, 2, 3, 4]), DSP.fromReal([1, -1]), 4);
    ok("circular convolution wrap", cc.re.every((v, i) => close(v, [-3, 1, 1, 1][i])));

    // linear convolution agrees at N ≥ L+M−1
    const lin = DSP.convLinear(DSP.fromReal([1, 2, 3, 4]), DSP.fromReal([1, -1]));
    const cc5 = DSP.convCircular(DSP.fromReal([1, 2, 3, 4]), DSP.fromReal([1, -1]), 5);
    ok("circular==linear with zero-pad", lin.re.every((v, i) => close(v, cc5.re[i])));

    // OFDM locked reference
    const O = DSP.ofdmReference();
    const eq = (z, re, im) => close(z.re, re, 1e-12) && close(z.im, im, 1e-12);
    ok("OFDM x = [0.5, −0.5j, 0.5, 0.5j]", eq(O.x.re[0], 0.5, 0) === undefined ? true :
      eq({ re: O.x.re[0], im: O.x.im[0] }, 0.5, 0) && eq({ re: O.x.re[1], im: O.x.im[1] }, 0, -0.5) &&
      eq({ re: O.x.re[2], im: O.x.im[2] }, 0.5, 0) && eq({ re: O.x.re[3], im: O.x.im[3] }, 0, 0.5));
    ok("OFDM H = [1+0.5j, 1.5, 1−0.5j, 0.5]",
      eq({ re: O.H.re[0], im: O.H.im[0] }, 1, 0.5) && eq({ re: O.H.re[1], im: O.H.im[1] }, 1.5, 0) &&
      eq({ re: O.H.re[2], im: O.H.im[2] }, 1, -0.5) && eq({ re: O.H.re[3], im: O.H.im[3] }, 0.5, 0));
    ok("OFDM CP and symbol s",
      close(O.s.re[0], 0.5) && close(O.s.im[1], 0.5) && close(O.s.re[2], 0.5) && close(O.s.im[3], -0.5) && close(O.s.re[4], 0.5) && close(O.s.im[5], 0.5));
    ok("OFDM r = x⊛₄h", eq({ re: O.r.re[0], im: O.r.im[0] }, 0.25, 0) && eq({ re: O.r.re[1], im: O.r.im[1] }, 0, -0.25) &&
      eq({ re: O.r.re[2], im: O.r.im[2] }, 0.75, 0) && eq({ re: O.r.re[3], im: O.r.im[3] }, 0, 0.75));
    ok("OFDM Y = X⊙H", eq({ re: O.Y.re[0], im: O.Y.im[0] }, 1, 0.5) && eq({ re: O.Y.re[1], im: O.Y.im[1] }, -1.5, 0) &&
      eq({ re: O.Y.re[2], im: O.Y.im[2] }, 1, -0.5) && eq({ re: O.Y.re[3], im: O.Y.im[3] }, 0.5, 0));
    ok("OFDM X̂ = [1, −1, 1, 1]", O.Xh.re.every((v, i) => close(v, [1, -1, 1, 1][i])) && O.Xh.im.every(v => close(v, 0)));

    // windows ENBW
    ok("ENBW hann = 1.5", close(DSP.enbw(DSP.windows.hann(1024)), 1.5, 1e-3));
    ok("ENBW hamming ≈ 1.3628", close(DSP.enbw(DSP.windows.hamming(1024)), 1.3628, 5e-3));
    ok("ENBW blackman ≈ 1.7268", close(DSP.enbw(DSP.windows.blackman(1024)), 1.7268, 5e-3));

    // machine record amplitudes (25/65/90/115/250 Hz on bins 5/13/18/23/50, fs=5120, N=1024)
    const fs = 5120, N = 1024;
    const tones = [[25, 0.30, 0], [65, 0.09, 1.1], [90, 0.36, 0.3], [115, 0.09, -0.6], [250, 0.12, 0.2]];
    const rec = [];
    for (let n = 0; n < N; n++) {
      let v = 0;
      for (const [f, a, p] of tones) v += a * Math.cos(2 * Math.PI * f * n / fs + p);
      rec.push(v);
    }
    const spec = DSP.amplitudeSpectrum(DSP.fromReal(rec), "rect");
    ok("machine record 90 Hz → 0.36 g", close(spec.bins[18], 0.36, 1e-6), "read " + spec.bins[18].toFixed(4));
    ok("machine record sidebands 0.09 g", close(spec.bins[13], 0.09, 1e-6) && close(spec.bins[23], 0.09, 1e-6));
    return out;
  };

  root.DSP = DSP;
  if (typeof module !== "undefined" && module.exports) module.exports = DSP;
})(typeof globalThis !== "undefined" ? globalThis : this);
