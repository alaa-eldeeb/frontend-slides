/* labs2.js — interactive DSP experiments (part 2): spectrum analyser (+generator),
   circular/linear convolution, overlap-add/save, full OFDM chain, audio bench. */
(function (root) {
  "use strict";
  const DSP = () => root.DSP;
  const VIZ = () => root.VIZ;
  const LABS = root.LABS = root.LABS || {};

  const h = (html) => { const d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstElementChild; };
  function slider(label, min, max, step, val, onInput, unit) {
    const s = h(`<div class="ctl"><label>${label}</label>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${val}">
      <span class="val">${val}${unit || ""}</span></div>`);
    const inp = s.querySelector("input"), out = s.querySelector(".val");
    inp.addEventListener("input", () => { out.textContent = inp.value + (unit || ""); onInput(parseFloat(inp.value)); });
    return { el: s, input: inp, set(v) { inp.value = v; out.textContent = v + (unit || ""); onInput(parseFloat(v)); } };
  }
  function select(label, options, val, onChange) {
    const s = h(`<div class="ctl"><label>${label}</label><select>${options.map((o) => `<option ${o[0] == val ? "selected" : ""} value="${o[0]}">${o[1]}</option>`).join("")}</select></div>`);
    s.querySelector("select").addEventListener("change", (e) => onChange(e.target.value));
    return s;
  }
  function readout(items) {
    return h(`<div class="readout">${items.map((it) => `<div class="item"><span class="k">${it[0]}</span><span class="v ${it[2] || ""}">${it[1]}</span></div>`).join("")}</div>`);
  }
  function canvas(id, flex) {
    return h(`<figure class="fig" style="${flex ? "flex:" + flex : ""}"><div class="canvas-wrap"><canvas id="${id}"></canvas></div></figure>`);
  }
  function drawOn(cv, fn) {
    if (cv.tagName !== "CANVAS") cv = cv.querySelector("canvas");
    const w = cv.clientWidth, hh = cv.clientHeight;
    if (!w || !hh) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hh);
    fn(ctx, w, hh);
  }

  /* ================= 6. SPECTRUM ANALYSER + GENERATOR ================= */
  LABS.spectrum = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = {
      tones: [{ f: 25, a: 0.30, p: 0 }, { f: 90, a: 0.36, p: 0.3 }, { f: 250, a: 0.12, p: 0.2 }],
      fs: 5120, N: 1024, win: "rect", pad: 1, sel: 0
    };
    const rack = h(`<div class="rack"></div>`);
    rack.append(select("tone", [[0, "tone 1"], [1, "tone 2"], [2, "tone 3"]], 0, (v) => { st.sel = +v; engine.drawFrame(); }));
    const sF = slider("frequency", 5, 800, 1, 25, (v) => { st.tones[st.sel].f = v; engine.drawFrame(); }, " Hz");
    const sA = slider("amplitude", 0.01, 1, 0.01, 0.30, (v) => { st.tones[st.sel].a = v; engine.drawFrame(); }, " g");
    const sP = slider("phase", 0, 6.28, 0.05, 0, (v) => { st.tones[st.sel].p = v; engine.drawFrame(); }, " rad");
    rack.append(sF.el, sA.el, sP.el);
    rack.append(select("window", [["rect", "rectangular"], ["hann", "Hann"], ["hamming", "Hamming"], ["blackman", "Blackman"]], "rect", (v) => { st.win = v; engine.drawFrame(); }));
    rack.append(select("fₛ", [[5120, "5120 Hz"], [2048, "2048 Hz"], [1024, "1024 Hz"]], 5120, (v) => { st.fs = +v; engine.drawFrame(); }));
    rack.append(select("N", [[256, "256"], [512, "512"], [1024, "1024"]], 1024, (v) => { st.N = +v; engine.drawFrame(); }));
    rack.append(select("zero-pad", [[1, "none"], [2, "2×"], [4, "4×"]], 1, (v) => { st.pad = +v; engine.drawFrame(); }));
    const out = readout([["Δf", "—"], ["bin of tone 1", "—", "c-x"], ["read A₁", "—", "c-s"], ["scalloping loss", "—"], ["ENBW", "—"], ["verdict", "—", "c-o"]]);
    const cv1 = canvas("lab-spec-w", 1);
    const cv2 = canvas("lab-spec-s", 1);
    const fig = h(`<figure class="fig"><figcaption><b class="fig-n">Fig. E</b> Left: the generated record. Right: one-sided amplitude spectrum with the bin grid. Zero-padding interpolates the curve (the dots) but never adds resolution — Δf stays fₛ/N.</figcaption></figure>`);
    const row = h(`<div class="lab-row"></div>`);
    row.append(cv1, cv2);
    rootEl.append(rack, out, row, fig);
    const items = out.querySelectorAll(".v");
    return {
      tick(t) {
        const N = st.N, fs = st.fs;
        const rec = [];
        for (let n = 0; n < N; n++) {
          let v = 0;
          for (const tn of st.tones) v += tn.a * Math.cos(2 * Math.PI * tn.f * n / fs + tn.p);
          rec.push(v);
        }
        const wArr = DSP().windows[st.win](N);
        const cg = DSP().coherentGain(wArr);
        const M = N * st.pad;
        const buf = rec.map((v, i) => v * wArr[i]).concat(new Array(M - N).fill(0));
        const X = DSP().fft(DSP().fromReal(buf));
        const spec = [];
        for (let k = 0; k <= M / 2; k++) {
          const mag = Math.hypot(X.re[k], X.im[k]);
          spec.push((k === 0 ? 1 : 2) * mag / (M * cg));
        }
        const df = fs / N;
        drawOn(cv1, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 40, y: 16, w: w - 56, h: hh - 42 };
          V.axes(ctx, A, { theme, grid: true, gridX: 8, gridY: 4, xLabel: "n", yLabel: "x[n] (g)" });
          const nShow = Math.max(4, Math.floor(N * (0.15 + 0.85 * t)));
          V.trace(ctx, A, rec.slice(0, nShow), { theme, color: V.T[theme].x, lw: 1.3, scale: A.h * 0.36 / 0.8, zeroFrac: 0.5 });
          V.stems(ctx, A, rec.slice(0, Math.min(nShow, Math.floor(N / 8))).map((v, i) => (i % (Math.floor(N / 512) + 1) === 0 ? v : 0)),
            { theme, color: V.T[theme].s, scale: A.h * 0.36 / 0.8, zeroFrac: 0.5, dot: 1.2, lw: 0.8 });
          V.label(ctx, `${N} samples · fₛ = ${fs} Hz · ${st.win}`, A.x + 8, A.y + 14, { theme, size: 10 });
        });
        drawOn(cv2, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 44, y: 16, w: w - 60, h: hh - 42 };
          const fMax = Math.min(fs / 2, Math.max(100, 4 * Math.max(...st.tones.map((tt) => tt.f), 25)));
          V.axes(ctx, A, { theme, grid: true, gridX: 10, gridY: 4, xLabel: `f (Hz) — band 0–${fMax}`, yLabel: "A (g)" });
          const nPts = Math.max(2, Math.round((spec.length - 1) * fMax / (fs / 2)) + 1);
          const specVis = spec.slice(0, nPts);
          const maxA = Math.max(0.4, ...specVis) * 1.15;
          V.trace(ctx, A, specVis, { theme, color: V.T[theme].ph, lw: 1.4, scale: A.h * 0.80 / maxA, zeroFrac: 0.88 });
          // bin grid
          ctx.strokeStyle = V.T[theme].grid; ctx.lineWidth = 0.6;
          const binsShown = Math.min(48, Math.ceil(fMax / df));
          for (let k = 0; k <= binsShown; k++) {
            const px = A.x + A.w * (k * df) / fMax;
            ctx.beginPath(); ctx.moveTo(px, A.y); ctx.lineTo(px, A.y + A.h); ctx.stroke();
          }
          // true tone markers + measured peaks
          st.tones.forEach((tn, i) => {
            const px = A.x + A.w * tn.f / fMax;
            ctx.strokeStyle = V.T[theme].f[i]; ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.moveTo(px, A.y); ctx.lineTo(px, A.y + A.h); ctx.stroke(); ctx.setLineDash([]);
            V.label(ctx, `${tn.f} Hz`, px + 3, A.y + 12 + i * 13, { theme, size: 9, color: V.T[theme].f[i] });
          });
          V.label(ctx, `Δf = ${df.toFixed(2)} Hz${st.pad > 1 ? ` · displayed on ${M / 2} interpolated points (Δf unchanged)` : ""}`, A.x + 8, A.y + A.h - 8, { theme, size: 9.5 });
        });
        // readouts
        const k1 = st.tones[0].f / df;
        const ki = Math.round(k1);
        const read = spec[ki] || 0;
        const dOff = k1 - ki;
        const dirichlet = Math.abs(dOff) < 1e-9 ? 1 : Math.abs(Math.sin(Math.PI * dOff) / (Math.PI * dOff));
        items[0].textContent = df.toFixed(2) + " Hz";
        items[1].textContent = k1.toFixed(2) + (Math.abs(dOff) < 0.01 ? " (on-bin)" : ` (off-bin δ = ${dOff.toFixed(2)})`);
        items[2].textContent = read.toFixed(4) + " vs " + st.tones[0].a.toFixed(2);
        items[3].textContent = (20 * Math.log10(Math.max(1e-6, dirichlet))).toFixed(2) + " dB";
        items[4].textContent = DSP().enbw(wArr).toFixed(3);
        const err = Math.abs(read - st.tones[0].a) / st.tones[0].a;
        items[5].textContent = err < 0.02 ? "amplitude recovered ✓" : (Math.abs(dOff) > 0.01 ? "scalloping + image → read low" : "check window correction");
        items[5].className = "v " + (err < 0.02 ? "c-o" : "");
      }
    };
  };

  /* ================= 7. CIRCULAR vs LINEAR CONVOLUTION ================= */
  LABS.conv = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = { N: 4, pad: false };
    const rack = h(`<div class="rack"></div>`);
    rack.append(slider("transform size N", 4, 9, 1, 4, (v) => { st.N = v; engine.drawFrame(); }).el);
    rack.append(h(`<button class="btn pri" id="cv-pad">zero-pad to N ≥ L+M−1 = 5</button>`));
    const out = readout([["x", "[1, 2, 3, 4]"], ["h", "[1, −1]"], ["linear", "—", "c-x"], ["circular N", "—", "c-e"], ["agree?", "—", "c-o"]]);
    const cv = canvas("lab-conv");
    const fig = h(`<figure class="fig"><figcaption><b class="fig-n">Fig. F</b> The tail of the linear convolution (red) wraps onto n = 0 unless N ≥ L+M−1. The animation shows the wrap as it happens.</figcaption></figure>`);
    rootEl.append(rack, out, cv, fig);
    rootEl.querySelector("#cv-pad").onclick = () => { st.N = 5; engine.drawFrame(); };
    const items = out.querySelectorAll(".v");
    return {
      tick(t) {
        const x = DSP().fromReal([1, 2, 3, 4]), hh = DSP().fromReal([1, -1]);
        const lin = DSP().convLinear(x, hh).re;
        const cir = DSP().convCircular(x, hh, st.N).re;
        drawOn(cv, (ctx, w, h2) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 46, y: 18, w: w - 80, h: h2 * 0.30 };
          const B = { x: 46, y: h2 * 0.56, w: w - 80, h: h2 * 0.30 };
          V.label(ctx, "linear result", A.x, A.y - 4, { theme, size: 10, color: V.T[theme].x });
          V.axes(ctx, A, { theme });
          V.stems(ctx, A, lin, { theme, color: V.T[theme].x, zeroFrac: 0.62, scale: A.h * 0.26, labels: lin.map(String) });
          V.label(ctx, `circular N = ${st.N}`, B.x, B.y - 4, { theme, size: 10, color: V.T[theme].err });
          V.axes(ctx, B, { theme });
          const wrapPh = Math.min(1, t * 1.4);
          const shown = cir.slice();
          if (st.N < 5 && lin.length > st.N) {
            // animate wrapped tail appearing at front
            shown[0] = lin[0] + (lin[st.N] || 0) * wrapPh;
            for (let i = 1; i < st.N; i++) shown[i] = lin[i];
          }
          V.stems(ctx, B, shown, { theme, color: st.N >= 5 ? V.T[theme].out : V.T[theme].err, zeroFrac: 0.62, scale: B.h * 0.26,
            labels: shown.map((v) => v.toFixed(1)) });
          if (st.N < 5 && wrapPh > 0.1) {
            V.label(ctx, `wrap: y[${st.N}] = ${lin[st.N]} → lands on n = 0`, B.x + 200, B.y + 12, { theme, size: 10, color: V.T[theme].err });
          }
          if (st.N >= 5) V.label(ctx, "N ≥ L+M−1 — circular == linear ✓", B.x + 200, B.y + 12, { theme, size: 10, color: V.T[theme].out });
        });
        items[2].textContent = "[" + lin.join(", ") + "]";
        items[3].textContent = "[" + cir.map((v) => v.toFixed(1)).join(", ") + "]";
        const agree = st.N >= 5;
        items[4].textContent = agree ? "yes ✓" : "no — time aliasing";
        items[4].className = "v " + (agree ? "c-o" : "c-e");
      }
    };
  };

  /* ================= 8. OVERLAP-ADD / OVERLAP-SAVE ================= */
  LABS.olaols = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = { N: 4, M: 2 };
    const rack = h(`<div class="rack"></div>`);
    const sN = slider("transform size N", 3, 9, 1, 4, (v) => { st.N = Math.max(v, st.M); engine.drawFrame(); });
    const sM = slider("filter length M", 1, 4, 1, 2, (v) => { st.M = v; if (st.N < v) { st.N = v; sN.set(v); } engine.drawFrame(); });
    rack.append(sN.el, sM.el);
    rack.append(h(`<div class="ctl"><label>signals</label><span class="val" style="min-width:300px">x = [1,2,3,4,5,6,7] &middot; h = [1,1] &middot; L = N &minus; M + 1</span></div>`));
    const out = readout([
      ["OLA y (linear)", "\u2014", "c-o"], ["OLS y (linear)", "\u2014", "c-s"],
      ["L", "\u2014"], ["OLS input blocks", "\u2014", "c-x"], ["discarded per block", "\u2014", "c-e"]
    ]);
    const cv = canvas("lab-ola");
    const fig = h(`<figure class="fig"><figcaption><b class="fig-n">Fig. G</b> Overlap-add: each block is convolved linearly and the tails (green) are summed into the next block. Overlap-save: each block carries the previous M\u22121 samples, the first M\u22121 outputs of the circular convolution (red) are discarded, and a final tail-flush block delivers the last M\u22121 outputs. Both rows equal the direct linear convolution.</figcaption></figure>`);
    rootEl.append(rack, out, cv, fig);
    const items = out.querySelectorAll(".v");
    return {
      tick(t) {
        const DSPM = DSP();
        const x = DSPM.fromReal([1, 2, 3, 4, 5, 6, 7]), hh = DSPM.fromReal([1, 1]);
        const N = Math.max(st.N, st.M), M = st.M, L = N - M + 1;
        const ola = DSPM.overlapAdd(x, hh, L);
        const ols = DSPM.overlapSave(x, hh, N, M);
        drawOn(cv, (ctx, w, h2) => {
          const V = VIZ(), theme = "lab";
          const n = 11, pad = 46;
          const dx = (w - 2 * pad) / n;
          const rowY = (r) => 30 + r * (h2 - 80) / 5.2;
          const drawSeq = (vals, y, color, label2) => {
            vals.forEach((v, i) => {
              const px = pad + i * dx, py = y;
              ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.5;
              ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - v * 3); ctx.stroke();
              ctx.beginPath(); ctx.arc(px, py - v * 3, 2, 0, 7); ctx.fill();
            });
            V.label(ctx, label2, 2, y + 4, { theme, size: 9.5, color });
          };
          drawSeq(x.re, rowY(0), V.T[theme].x, "x[n]");
          const ph = Math.min(1, t * 1.3);
          // OLA row
          ola.blocks.forEach((b, bi) => {
            const active = ph > bi / ola.blocks.length;
            const x0 = pad + b.start * dx;
            ctx.strokeStyle = active ? V.T[theme].out : V.T[theme].grid;
            ctx.setLineDash([3, 3]);
            ctx.strokeRect(x0, rowY(1) - 44, L * dx, 52);
            ctx.setLineDash([]);
            if (active) {
              if (b.out.re.length > L) {
                ctx.fillStyle = "rgba(76,189,124,0.14)";
                ctx.fillRect(x0 + L * dx, rowY(1) - 44, (b.out.re.length - L) * dx, 52);
              }
              b.out.re.forEach((v, i) => {
                const px = pad + (b.start + i) * dx;
                ctx.fillStyle = V.T[theme].out;
                ctx.beginPath(); ctx.arc(px, rowY(1) - v * 3, 2.2, 0, 7); ctx.fill();
              });
            }
          });
          V.label(ctx, "OLA: linear blocks, green tails summed", 2, rowY(1) + 4, { theme, size: 9.5, color: V.T[theme].out });
          // OLS row: blocks overlap by M-1 input samples
          ols.blocks.forEach((b, bi) => {
            const active = ph > bi / ols.blocks.length;
            const gi = b.start - (M - 1); // global index of block position 0
            const x0 = pad + gi * dx;
            if (active && M > 1) {
              ctx.fillStyle = "rgba(224,87,76,0.14)";
              ctx.fillRect(x0, rowY(2) - 44, (M - 1) * dx, 52);
            }
            ctx.strokeStyle = active ? V.T[theme].s : V.T[theme].grid;
            ctx.setLineDash([3, 3]);
            ctx.strokeRect(x0, rowY(2) - 44, N * dx, 52);
            ctx.setLineDash([]);
            if (active) {
              b.kept.re.forEach((v, i) => {
                const px = pad + (b.start + i) * dx;
                ctx.fillStyle = V.T[theme].s;
                ctx.beginPath(); ctx.arc(px, rowY(2) - v * 3, 2.2, 0, 7); ctx.fill();
              });
            }
          });
          V.label(ctx, `OLS: N = ${N} blocks, red heads (M\u22121 = ${M - 1}) discarded`, 2, rowY(2) + 4, { theme, size: 9.5, color: V.T[theme].s });
          drawSeq(ola.y.re, rowY(3.4), V.T[theme].out, "OLA y");
          drawSeq(ols.y.re, rowY(4.6), V.T[theme].s, "OLS y");
        });
        items[0].textContent = "[" + ola.y.re.join(", ") + "]";
        items[1].textContent = "[" + ols.y.re.join(", ") + "]";
        items[2].textContent = `${L} = ${N} \u2212 ${M} + 1`;
        items[3].textContent = ols.blocks.map((b) => "[" + b.block.re.join(",") + "]").join(" | ");
        items[4].textContent = `${M - 1} of ${N}`;
      }
    };
  };

  /* ================= 9. FULL OFDM CHAIN ================= */
  /* bits -> QPSK (Gray, unit power) -> active-subcarrier map -> IFFT -> CP ->
     multipath channel -> CP removal -> FFT -> one-tap equalisation.
     N = 4 locked case keeps the reference X = [1, -1, 1, 1] teaching example.
     Noise: seeded Gaussian I/Q, sigma = std per real/imag dimension. */
  LABS.ofdm = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = { N: 4, cp: 2, h: [1, 0], hIm: [0, 0.5], sigma: 0, active: 4, seed: 7, locked: true };
    const DSPM = DSP();
    const bits = () => {
      const rng = DSPM.rng(st.seed * 7919 + 13);
      const b = [];
      for (let i = 0; i < 2 * st.N; i++) b.push(rng() < 0.5 ? 0 : 1);
      return b;
    };
    const rack = h(`<div class="rack"></div>`);
    const sCP = slider("CP length", 0, 32, 1, 2, (v) => { st.cp = v; engine.drawFrame(); });
    const sAct = slider("active subcarriers", 1, 64, 1, 4, (v) => { st.active = v; engine.drawFrame(); });
    const sTapR = slider("channel tap 2 Re", -1, 1, 0.05, 0, (v) => { st.h[1] = v; engine.drawFrame(); });
    const sTapI = slider("channel tap 2 Im", -1, 1, 0.05, 0.5, (v) => { st.hIm[1] = v; engine.drawFrame(); });
    const sSig = slider("noise \u03c3 (per I/Q dim)", 0, 0.5, 0.01, 0, (v) => { st.sigma = v; engine.drawFrame(); });
    rack.append(
      select("FFT size N", [[4, "N = 4 (locked case)"], [8, "N = 8"], [16, "N = 16"], [64, "N = 64"]], 4,
        (v) => {
          st.N = +v; st.locked = +v === 4;
          st.cp = Math.min(st.cp, st.N); sCP.set(st.cp);
          st.active = Math.min(st.active, st.N); sAct.set(st.active);
          engine.drawFrame();
        }),
      sAct.el, sCP.el, sTapR.el, sTapI.el, sSig.el,
      h(`<button class="btn" id="ofdm-bits">new random bits</button>`),
      h(`<button class="btn ok" id="ofdm-lock">restore locked N = 4 case</button>`)
    );
    const out = readout([
      ["case", "locked reference", "c-o"], ["bits in", "\u2014"], ["X (mapped)", "\u2014", "c-x"],
      ["x = IFFT(X)", "\u2014", "c-x"], ["H", "\u2014", "c-s"], ["Y = X\u2299H", "\u2014"],
      ["X\u0302", "\u2014", "c-o"], ["EVM", "\u2014"], ["CP used", "\u2014"]
    ]);
    const cvT = canvas("lab-ofdm-t", 1);
    const cvC = canvas("lab-ofdm-c", 1);
    const cvS = canvas("lab-ofdm-s", 1);
    const fig = h(`<figure class="fig"><figcaption><b class="fig-n">Fig. H</b> Top: transmitted frame with cyclic prefix (teal) and received samples (amber). Middle: constellation \u2014 transmitted (teal), received before equalisation (red), recovered (green). Bottom: |Y[k]| = |X[k]\u00b7H[k]| and |H[k]|. QPSK symbols on the active subcarriers; the N = 4 case is the locked reference.</figcaption></figure>`);
    const row = h(`<div class="lab-row"></div>`);
    row.append(cvT, cvC, cvS);
    rootEl.append(rack, out, row, fig);
    rootEl.querySelector("#ofdm-lock").onclick = () => {
      st.N = 4; st.cp = 2; st.h = [1, 0]; st.hIm = [0, 0.5]; st.sigma = 0; st.active = 4; st.locked = true;
      sCP.set(2); sAct.set(4); sTapR.set(0); sTapI.set(0.5); sSig.set(0);
      engine.drawFrame();
    };
    rootEl.querySelector("#ofdm-bits").onclick = () => {
      st.seed = (st.seed * 16807 + 11) % 2147483647; st.locked = false; engine.drawFrame();
    };
    const items = out.querySelectorAll(".v");
    return {
      tick(t) {
        const N = st.N, cpReq = st.cp;
        let X, bitStr;
        if (st.locked && N === 4) {
          X = DSPM.cplx([1, -1, 1, 1], [0, 0, 0, 0]);
          bitStr = "reference X = [1, \u22121, 1, 1]";
        } else {
          const b = bits();
          const sym = DSPM.qpsk(b);
          const mapped = DSPM.mapSubcarriers(sym, N, Math.min(st.active, N));
          X = mapped.X;
          bitStr = b.slice(0, 8).join("") + (b.length > 8 ? "\u2026" : "") + " \u2192 QPSK, " + Math.min(st.active, N) + "/" + N + " bins";
        }
        const chain = DSPM.ofdmChain({
          N, X, h: [st.h[0], st.h[1]], hIm: [st.hIm[0], st.hIm[1]],
          cpLen: cpReq, noise: st.sigma, seed: st.seed,
        });
        const cpUsed = chain.cpLen;
        drawOn(cvT, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 42, y: 16, w: w - 58, h: hh - 40 };
          V.axes(ctx, A, { theme, grid: true, gridX: 8, gridY: 3, xLabel: "n", yLabel: "s[n], r[n]" });
          // CP region shading
          const dx = A.w / (N + cpUsed);
          ctx.fillStyle = "rgba(74,222,128,0.10)";
          ctx.fillRect(A.x, A.y, dx * cpUsed, A.h);
          const cpShown = Math.round(cpUsed * Math.min(1, t * 1.3));
          const sDisp = chain.s.re.map((v, i) => (i < cpShown ? v * 0.72 : v));
          V.stems(ctx, A, sDisp, { theme, color: V.T[theme].s, zeroFrac: 0.5, scale: A.h * 0.30, dot: 2.6, lw: 1.5, labels: chain.s.re.map((v) => v.toFixed(2)) });
          V.stems(ctx, A, chain.r.re, { theme, color: V.T[theme].x, zeroFrac: 0.5, scale: A.h * 0.30, dot: 2.2, lw: 1.2 });
          V.label(ctx, `s[n] + CP (teal, CP shaded ${cpUsed}) \u00b7 r[n] received (amber)`, A.x + 8, A.y + 14, { theme, size: 9.5 });
        });
        drawOn(cvC, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 42, y: 14, w: w - 58, h: hh - 36 };
          V.axes(ctx, A, { theme, grid: true, gridX: 8, gridY: 8, xLabel: "Re", yLabel: "Im" });
          const cx = A.x + A.w / 2, cy = A.y + A.h / 2, sc = Math.min(A.w, A.h) * 0.30;
          ctx.strokeStyle = V.T[theme].grid;
          ctx.beginPath(); ctx.moveTo(A.x, cy); ctx.lineTo(A.x + A.w, cy); ctx.moveTo(cx, A.y); ctx.lineTo(cx, A.y + A.h); ctx.stroke();
          const ph = Math.min(1, t * 1.4);
          for (let k = 0; k < N; k++) {
            ctx.fillStyle = V.T[theme].s;
            ctx.beginPath(); ctx.arc(cx + chain.X.re[k] * sc, cy - chain.X.im[k] * sc, 3.2, 0, 7); ctx.fill();
            const rr = chain.R.re[k], ri = chain.R.im[k];
            const d = chain.H.re[k] ** 2 + chain.H.im[k] ** 2;
            ctx.fillStyle = V.T[theme].err;
            ctx.beginPath(); ctx.arc(cx + rr * sc / Math.sqrt(d || 1), cy - ri * sc / Math.sqrt(d || 1), 2.6, 0, 7); ctx.fill();
            ctx.fillStyle = V.T[theme].out;
            const er = chain.Xh.re[k], ei = chain.Xh.im[k];
            ctx.beginPath(); ctx.arc(cx + (chain.X.re[k] + (er - chain.X.re[k]) * ph) * sc, cy - (chain.X.im[k] + (ei - chain.X.im[k]) * ph) * sc, 3.4, 0, 7); ctx.fill();
          }
          V.label(ctx, "tx (teal) \u00b7 rx/|H| (red) \u00b7 equalised (green)", A.x + 6, A.y + 12, { theme, size: 9 });
        });
        drawOn(cvS, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 42, y: 16, w: w - 58, h: hh - 40 };
          V.axes(ctx, A, { theme, grid: true, gridX: 8, gridY: 3, xLabel: "k", yLabel: "|Y[k]|" });
          const mags = chain.Y.re.map((v, i) => Math.hypot(v, chain.Y.im[i]));
          V.stems(ctx, A, mags, { theme, color: V.T[theme].ph, zeroFrac: 0.84, scale: A.h * 0.62, dot: 3, labels: mags.map((v) => v.toFixed(2)) });
          const hm = chain.H.re.map((v, i) => Math.hypot(v, chain.H.im[i]));
          V.stems(ctx, A, hm, { theme, color: V.T[theme].f[5], zeroFrac: 0.84, scale: A.h * 0.62, dot: 2, lw: 1 });
          V.label(ctx, "|Y[k]| = |X[k]\u00b7H[k]| (magenta) \u00b7 |H[k]| (pink)", A.x + 8, A.y + 14, { theme, size: 9.5 });
        });
        // readouts
        const isLocked = st.locked && N === 4 && cpReq === 2 && st.sigma === 0;
        items[0].textContent = isLocked ? "locked reference (exact)" : "custom parameters";
        items[0].className = "v " + (isLocked ? "c-o" : "");
        items[1].textContent = bitStr;
        items[2].textContent = "[" + chain.X.re.map((v, i) => DSPM.cstr({ re: v, im: chain.X.im[i] }, 2)).join(", ") + "]";
        items[3].textContent = "[" + chain.x.re.map((v, i) => DSPM.cstr({ re: v, im: chain.x.im[i] }, 2)).join(", ") + "]";
        items[4].textContent = "[" + chain.H.re.map((v, i) => DSPM.cstr({ re: v, im: chain.H.im[i] }, 2)).join(", ") + "]";
        items[5].textContent = "[" + chain.Y.re.map((v, i) => DSPM.cstr({ re: v, im: chain.Y.im[i] }, 2)).join(", ") + "]";
        items[6].textContent = "[" + chain.Xh.re.map((v, i) => DSPM.cstr({ re: v, im: chain.Xh.im[i] }, 2)).join(", ") + "]";
        let evm = 0, nAct = 0;
        for (let k = 0; k < N; k++) {
          if (Math.abs(chain.X.re[k]) < 1e-12 && Math.abs(chain.X.im[k]) < 1e-12) continue;
          nAct++;
          evm += (chain.Xh.re[k] - chain.X.re[k]) ** 2 + (chain.Xh.im[k] - chain.X.im[k]) ** 2;
        }
        evm = Math.sqrt(evm / Math.max(1, nAct));
        items[7].textContent = evm < 1e-9 ? "0 (exact \u2713)" : evm.toFixed(4);
        items[7].className = "v " + (evm < 1e-9 ? "c-o" : "c-e");
        items[8].textContent = cpUsed + " of " + cpReq + " requested" + (cpUsed !== cpReq ? " (clamped to N)" : "");
      }
    };
  };

  /* ================= 10. AUDIO BENCH ================= */
  LABS.audio = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = { buf: null, fs: 5120, name: "built-in: machine record", analyser: null, ctx: null, micOn: false, spec: null };
    // built-in sample: the machine record (4096 samples)
    const N = 4096;
    const builtIn = new Float32Array(N);
    for (let n = 0; n < N; n++) {
      let v = 0;
      for (const [f, a, p] of [[25, 0.30, 0], [65, 0.09, 1.1], [90, 0.36, 0.3], [115, 0.09, -0.6], [250, 0.12, 0.2]])
        v += a * Math.cos(2 * Math.PI * f * n / 5120 + p);
      builtIn[n] = v * 0.5;
    }
    st.buf = builtIn;
    const rack = h(`<div class="rack"></div>`);
    rack.append(
      h(`<button class="btn pri" id="au-builtin">built-in sample</button>`),
      h(`<label class="btn" style="cursor:pointer">load WAV<input type="file" accept=".wav" style="display:none" id="au-file"></label>`),
      h(`<button class="btn" id="au-mic">microphone (asks permission)</button>`),
      h(`<button class="btn danger" id="au-stop" disabled>stop</button>`)
    );
    const out = readout([["source", "built-in: machine record"], ["fs", "5120 Hz"], ["peak", "—", "c-x"], ["dominant", "—", "c-s"], ["status", "all processing local", "c-o"]]);
    const cvW = canvas("lab-audio-w", 1);
    const cvS = canvas("lab-audio-s", 1);
    const cvG = canvas("lab-audio-g", 1);
    const fig = h(`<figure class="fig"><figcaption><b class="fig-n">Fig. I</b> Waveform, one-sided amplitude spectrum (Hann-corrected), and a scrolling spectrogram. Everything runs in this browser tab — no data leaves the machine.</figcaption></figure>`);
    const row = h(`<div class="lab-row"></div>`);
    row.append(cvW, cvS, cvG);
    rootEl.append(rack, out, row, fig);
    const items = out.querySelectorAll(".v");
    st.spec = new Array(80).fill(null);

    function stopAll() {
      if (st.stream) st.stream.getTracks().forEach((tr) => tr.stop());
      if (st.ctx && st.ctx.state !== "closed") st.ctx.close && st.ctx.close();
      st.stream = null; st.micOn = false;
      rootEl.querySelector("#au-stop").disabled = true;
      items[4].textContent = "stopped";
    }
    rootEl.querySelector("#au-builtin").onclick = () => {
      stopAll(); st.buf = builtIn; st.fs = 5120; st.name = "built-in: machine record";
      items[0].textContent = st.name; items[1].textContent = "5120 Hz"; engine.drawFrame();
    };
    rootEl.querySelector("#au-file").onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      stopAll();
      const ab = await f.arrayBuffer();
      const AC = window.AudioContext || window.webkitAudioContext;
      st.ctx = new AC();
      const audio = await st.ctx.decodeAudioData(ab);
      st.buf = audio.getChannelData(0);
      st.fs = audio.sampleRate;
      st.name = f.name;
      items[0].textContent = f.name; items[1].textContent = audio.sampleRate + " Hz";
      engine.drawFrame();
    };
    rootEl.querySelector("#au-mic").onclick = async () => {
      try {
        stopAll();
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        st.stream = stream; st.micOn = true;
        const AC = window.AudioContext || window.webkitAudioContext;
        st.ctx = new AC();
        const src = st.ctx.createMediaStreamSource(stream);
        const an = st.ctx.createAnalyser();
        an.fftSize = 2048;
        src.connect(an);
        st.analyser = an;
        items[0].textContent = "microphone (live)";
        items[1].textContent = st.ctx.sampleRate + " Hz";
        items[4].textContent = "live — permission granted";
        rootEl.querySelector("#au-stop").disabled = false;
      } catch (err) {
        items[4].textContent = "mic unavailable — use built-in sample";
      }
    };
    rootEl.querySelector("#au-stop").onclick = stopAll;

    return {
      tick(t) {
        let data;
        if (st.micOn && st.analyser) {
          data = new Float32Array(st.analyser.fftSize);
          st.analyser.getFloatTimeDomainData(data);
        } else {
          data = st.buf;
        }
        if (!data) return;
        const N2 = Math.min(2048, data.length);
        const seg = data.slice(0, N2);
        // spectrum
        const wArr = DSP().windows.hann(N2);
        const cg = DSP().coherentGain(wArr);
        const buf = Array.from(seg).map((v, i) => v * wArr[i]);
        const X = DSP().fft(DSP().fromReal(buf));
        const spec = [];
        for (let k = 0; k <= N2 / 2; k++) spec.push(2 * Math.hypot(X.re[k], X.im[k]) / (N2 * cg));
        if (st.micOn) st.spec.push(spec.slice(0, 128)); else st.spec.push(spec.slice(0, 128));
        if (st.spec.length > 80) st.spec.shift();
        drawOn(cvW, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 40, y: 14, w: w - 56, h: hh - 36 };
          V.axes(ctx, A, { theme, grid: true, gridX: 8, gridY: 3, xLabel: "n", yLabel: "x" });
          const step = Math.max(1, Math.floor(N2 / 1024));
          const shown = seg.filter((_, i) => i % step === 0);
          V.trace(ctx, A, shown, { theme, color: V.T[theme].x, lw: 1.1, scale: A.h * 0.40, zeroFrac: 0.5 });
        });
        drawOn(cvS, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 42, y: 14, w: w - 58, h: hh - 36 };
          V.axes(ctx, A, { theme, grid: true, gridX: 8, gridY: 3, xLabel: "f (Hz)", yLabel: "A" });
          const maxA = Math.max(0.05, ...spec) * 1.15;
          V.trace(ctx, A, spec, { theme, color: V.T[theme].ph, lw: 1.4, scale: A.h * 0.80 / maxA, zeroFrac: 0.88 });
        });
        drawOn(cvG, (ctx, w, hh) => {
          const cols = st.spec.length;
          const cw = w / 80, ch = hh / 128;
          st.spec.forEach((row, ci) => {
            if (!row) return;
            row.forEach((v, ri) => {
              const mag = Math.min(1, Math.log10(1 + v * 40) / 1.6);
              ctx.fillStyle = `rgb(${Math.round(20 + 190 * mag)}, ${Math.round(24 + 120 * mag * (1 - mag * 0.5))}, ${Math.round(30 + 200 * (1 - mag))})`;
              ctx.fillRect(ci * cw, hh - (ri + 1) * ch, cw + 0.5, ch + 0.5);
            });
          });
        });
        let peak = 0, pk = 0;
        spec.forEach((v, k) => { if (v > peak) { peak = v; pk = k; } });
        items[2].textContent = peak.toFixed(3);
        items[3].textContent = (pk * st.fs / N2).toFixed(1) + " Hz";
        if (!st.micOn) items[4].textContent = "all processing local";
      }
    };
  };

})(typeof window !== "undefined" ? window : globalThis);
