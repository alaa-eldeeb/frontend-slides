/* labs.js — interactive DSP experiments (part 1).
   Every lab computes its displayed values with dsp.js. Controls appear only
   in lab scenes (the engine shows the rack inside the scene). */
(function (root) {
  "use strict";
  const DSP = () => root.DSP;
  const VIZ = () => root.VIZ;
  const LABS = root.LABS = root.LABS || {};

  const h = (html) => { const d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstElementChild; };
  const fmt = (v, d) => (Math.abs(v) < 5e-13 ? "0" : v.toFixed(d == null ? 3 : d));

  function slider(label, min, max, step, val, onInput, unit) {
    const s = h(`<div class="ctl"><label>${label}</label>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${val}">
      <span class="val">${val}${unit || ""}</span></div>`);
    const inp = s.querySelector("input"), out = s.querySelector(".val");
    inp.addEventListener("input", () => {
      out.textContent = inp.value + (unit || "");
      onInput(parseFloat(inp.value));
    });
    return { el: s, input: inp, set: (v) => { inp.value = v; out.textContent = v + (unit || ""); } };
  }
  function select(label, options, val, onChange) {
    const s = h(`<div class="ctl"><label>${label}</label><select>${options.map((o) => `<option ${o[0] == val ? "selected" : ""} value="${o[0]}">${o[1]}</option>`).join("")}</select></div>`);
    s.querySelector("select").addEventListener("change", (e) => onChange(e.target.value));
    return s;
  }
  function readout(items) {
    return h(`<div class="readout">${items.map((it) => `<div class="item"><span class="k">${it[0]}</span><span class="v ${it[2] || ""}">${it[1]}</span></div>`).join("")}</div>`);
  }
  function canvas(id, ratio) {
    return h(`<figure class="fig" style="height:${ratio || "100%"}"><div class="canvas-wrap"><canvas id="${id}"></canvas></div></figure>`);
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
  const themeOf = (engine) => "lab";

  /* ================= 1. ALIASING ================= */
  LABS.aliasing = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = { f0: 5, fs: 12, t: 0 };
    const rack = h(`<div class="rack"></div>`);
    const sF = slider("tone f₀", 0.5, 24, 0.5, st.f0, (v) => { st.f0 = v; engine.drawFrame(); }, " Hz");
    const sFs = slider("sampling fₛ", 2, 48, 0.5, st.fs, (v) => { st.fs = v; engine.drawFrame(); }, " Hz");
    rack.append(sF.el, sFs.el);
    const out = readout([
      ["Nyquist fₛ/2", "—", "c-s"], ["alias fₐ", "—", "c-e"], ["ratio f₀/fₛ", "—"]
    ]);
    const cv = canvas("lab-alias");
    const fig = h(`<figure class="fig"><figcaption><b class="fig-n">Fig. A</b> Continuous reference (amber) and its samples (teal). When f₀ exceeds fₛ/2 the samples cannot tell the true tone from its alias.</figcaption></figure>`);
    rootEl.append(rack, out, cv, fig);
    const items = out.querySelectorAll(".v");
    return {
      tick(t) {
        st.t = t;
        drawOn(cv, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 40, y: 16, w: w - 60, h: hh * 0.52 };
          const B = { x: 40, y: hh * 0.72, w: w - 60, h: hh * 0.22 };
          // continuous over 8 "record" seconds
          const M = 500, ys = [];
          for (let i = 0; i < M; i++) ys.push(Math.cos(2 * Math.PI * st.f0 * (i / M) * 8));
          V.axes(ctx, A, { theme, grid: true, gridX: 8, gridY: 4, xLabel: "t (s)", yLabel: "x(t)" });
          V.trace(ctx, A, ys, { theme, color: V.T[theme].x, lw: 1.6, scale: A.h * 0.36, zeroFrac: 0.5 });
          const N = Math.round(st.fs * 8);
          const nShow = Math.max(2, Math.floor(N * (0.2 + 0.8 * t)));
          const samps = [];
          for (let n = 0; n < N; n++) samps.push(Math.cos(2 * Math.PI * st.f0 * n / st.fs));
          V.stems(ctx, A, samps.slice(0, nShow), { theme, color: V.T[theme].s, scale: A.h * 0.36, zeroFrac: 0.5, dot: 2, lw: 1.2 });
          // spectrum of samples (alias peaks)
          const K = 128;
          const spec = [];
          for (let k = 0; k <= K; k++) {
            const f = k / K * (st.fs / 2);
            let v = 0;
            // analytic sinc-kernel sum: |Σ cos| approximation via DFT of samples
            const n = nShow, NN = nShow;
            let re = 0, im = 0;
            for (let m = 0; m < NN; m++) {
              const x = samps[m];
              re += x * Math.cos(-2 * Math.PI * f * m / st.fs);
              im += x * Math.sin(-2 * Math.PI * f * m / st.fs);
            }
            v = Math.hypot(re, im) * 2 / NN;
            spec.push(v);
          }
          V.axes(ctx, B, { theme, grid: true, gridX: 8, gridY: 2, xLabel: "f (Hz) — sampled spectrum", yLabel: "|" });
          const pk = Math.max(...spec, 1e-9);
          V.trace(ctx, B, spec, { theme, color: V.T[theme].ph, lw: 1.5, scale: B.h * 0.68 / pk, zeroFrac: 0.88 });
          V.label(ctx, `peak |X| = ${pk.toFixed(3)} (norm.)`, B.x + B.w - 180, B.y + 14, { theme, size: 10, color: V.T[theme].ph });
          const fa = DSP().aliasFrequency(st.f0, st.fs);
          const px = B.x + B.w * fa / (st.fs / 2);
          ctx.strokeStyle = V.T[theme].err; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(px, B.y); ctx.lineTo(px, B.y + B.h); ctx.stroke(); ctx.setLineDash([]);
          V.label(ctx, `fₐ = ${fa.toFixed(2)} Hz`, px + 5, B.y + 14, { theme, size: 10, color: V.T[theme].err });
        });
        const fa = DSP().aliasFrequency(st.f0, st.fs);
        items[0].textContent = (st.fs / 2).toFixed(1) + " Hz";
        items[1].textContent = fa.toFixed(2) + " Hz" + (st.f0 > st.fs / 2 ? "  ← aliasing" : "");
        items[2].textContent = (st.f0 / st.fs).toFixed(3);
      }
    };
  };

  /* ================= 2. PHASORS (DFT geometry) ================= */
  LABS.phasors = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = { k: 1, N: 16 };
    const rack = h(`<div class="rack"></div>`);
    const sK = slider("bin k", 0, 15, 1, st.k, (v) => { st.k = v; engine.drawFrame(); });
    rack.append(sK.el, h(`<div class="ctl"><label>record</label><span class="val" style="min-width:220px">x[n] = 0.35 cos(2πn/16) + 0.22 cos(6πn/16 + 0.7)</span></div>`));
    const out = readout([["k", "1"], ["X[k] real", "—", "c-x"], ["X[k] imag", "—", "c-x"], ["|X[k]|", "—", "c-s"], ["terms shown", "—"]]);
    const cv = canvas("lab-phasor");
    const fig = h(`<figure class="fig"><figcaption><b class="fig-n">Fig. B</b> Each sample contributes a vector x[n]·Wₙ^{kn}; the sum is the bin value. Change k and watch which frequency the vectors “tune” to.</figcaption></figure>`);
    rootEl.append(rack, out, cv, fig);
    const items = out.querySelectorAll(".v");
    return {
      tick(t) {
        const N = st.N, x = [];
        for (let n = 0; n < N; n++) x.push(0.35 * Math.cos(2 * Math.PI * 1 * n / N) + 0.22 * Math.cos(2 * Math.PI * 3 * n / N + 0.7));
        const X = DSP().dftBin({ re: x, im: new Array(N).fill(0) }, st.k);
        drawOn(cv, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const cx = w * 0.42, cy = hh * 0.5, R = Math.min(w * 0.30, hh * 0.38);
          ctx.strokeStyle = V.T[theme].grid; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
          ctx.strokeStyle = V.T[theme].axis;
          ctx.beginPath(); ctx.moveTo(cx - R * 1.2, cy); ctx.lineTo(cx + R * 1.2, cy);
          ctx.moveTo(cx, cy - R * 1.2); ctx.lineTo(cx, cy + R * 1.2); ctx.stroke();
          const nShow = Math.max(1, Math.ceil(N * t));
          const scale = R * 0.60 / 1.6;
          let px = cx, py = cy;
          for (let n = 0; n < nShow; n++) {
            const ang = -2 * Math.PI * st.k * n / N;
            const vx = x[n] * Math.cos(ang) * scale * 3.2, vy = x[n] * Math.sin(ang) * scale * 3.2;
            ctx.strokeStyle = V.T[theme].f[n % 6]; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + vx, py + vy); ctx.stroke();
            ctx.fillStyle = V.T[theme].f[n % 6];
            ctx.beginPath(); ctx.arc(px + vx, py + vy, 2, 0, 7); ctx.fill();
            px += vx; py += vy;
          }
          ctx.fillStyle = V.T[theme].x;
          ctx.beginPath(); ctx.arc(px, py, 4.5, 0, 7); ctx.fill();
          V.arrow(ctx, cx, cy, px, py, V.T[theme].x);
          V.label(ctx, `X[${st.k}] = ${DSP().cstr(X, 3)}`, cx - 60, cy - R - 18, { theme, size: 12, color: V.T[theme].x });
          // right: phasor dial for current n
          const dx = w * 0.82, dy = hh * 0.30, dr = Math.min(w * 0.10, hh * 0.22);
          ctx.strokeStyle = V.T[theme].grid;
          ctx.beginPath(); ctx.arc(dx, dy, dr, 0, 7); ctx.stroke();
          const n = (nShow - 1) % N, ang = -2 * Math.PI * st.k * n / N;
          V.arrow(ctx, dx, dy, dx + Math.cos(ang) * dr, dy + Math.sin(ang) * dr, V.T[theme].ph);
          V.label(ctx, `W^{${st.k}·${n}}`, dx - 20, dy + dr + 18, { theme, size: 10, color: V.T[theme].ph });
          // accumulation bar
          const by = hh * 0.82, bw = w * 0.5;
          const frac = Math.hypot(X.re, X.im) / 2.2;
          ctx.fillStyle = V.T[theme].grid; ctx.fillRect(w * 0.25, by, bw, 10);
          ctx.fillStyle = V.T[theme].x; ctx.fillRect(w * 0.25, by, bw * Math.min(1, frac * (0.2 + 0.8 * t)), 10);
          V.label(ctx, "accumulated |Σ|", w * 0.25, by - 6, { theme, size: 9.5 });
        });
        items[0].textContent = st.k;
        items[1].textContent = fmt(X.re);
        items[2].textContent = fmt(X.im);
        items[3].textContent = fmt(Math.hypot(X.re, X.im));
        items[4].textContent = Math.max(1, Math.ceil(st.N * t)) + "/" + st.N;
      }
    };
  };

  /* ================= 3. FFT BUTTERFLY ================= */
  LABS.butterfly = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = { N: 8, mode: "DIT", input: "ramp", stage: -1, sub: 0 };
    const rack = h(`<div class="rack"></div>`);
    rack.append(
      select("size N", [[8, "N = 8"], [16, "N = 16"]], st.N, (v) => { st.N = +v; engine.drawFrame(); }),
      select("flow", [["DIT", "decimation in time"], ["DIF", "decimation in frequency"]], st.mode, (v) => { st.mode = v; engine.drawFrame(); }),
      select("input", [["ramp", "x = 1…N"], ["anchor", "x = [2,0,−2,0]"], ["impulse", "x = [1,0,0…]"]], st.input, (v) => { st.input = v; engine.drawFrame(); }),
      h(`<button class="btn" id="bf-prev">◀ butterfly</button>`),
      h(`<button class="btn pri" id="bf-next">butterfly ▶</button>`),
      h(`<button class="btn" id="bf-stage">next stage</button>`)
    );
    const out = readout([["flow", "DIT"], ["stage", "0"], ["butterfly", "0"], ["op", "—"], ["result check", "—", "c-o"]]);
    const cv = canvas("lab-bf");
    const tbl = h(`<div id="bf-table" class="tblwrap"></div>`);
    rootEl.append(rack, out, cv, tbl);
    const items = out.querySelectorAll(".v");
    const D = DSP();

    function compute() {
      const N = st.N;
      let x;
      if (st.input === "ramp") x = Array.from({ length: N }, (_, i) => i + 1);
      else if (st.input === "impulse") x = Array.from({ length: N }, (_, i) => (i === 0 ? 1 : 0));
      else x = [2, 0, -2, 0].concat(new Array(Math.max(0, N - 4)).fill(0)).slice(0, N);
      // DIT with bit reversal
      const br = [];
      const bits = Math.log2(N);
      for (let i = 0; i < N; i++) {
        let r = 0;
        for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
        br.push(r);
      }
      let cur = br.map((i) => ({ re: x[i], im: 0 }));
      const states = [cur.map((z) => ({ ...z }))];
      const ops = [];
      const stages = bits;
      for (let stg = 1; stg <= stages; stg++) {
        const size = 1 << stg, half = size >> 1;
        const nxt = cur.map((z) => ({ ...z }));
        for (let base = 0; base < N; base += size) {
          for (let j = 0; j < half; j++) {
            const ang = -2 * Math.PI * j / size;
            const wr = Math.cos(ang), wi = Math.sin(ang);
            const l = base + j + half;
            const tr = cur[l].re * wr - cur[l].im * wi;
            const ti = cur[l].re * wi + cur[l].im * wr;
            nxt[base + j] = { re: cur[base + j].re + tr, im: cur[base + j].im + ti };
            nxt[l] = { re: cur[base + j].re - tr, im: cur[base + j].im - ti };
            ops.push({ stg, a: base + j, b: l, w: j, tr, ti, outA: nxt[base + j], outB: nxt[l] });
          }
        }
        cur = nxt;
        states.push(cur.map((z) => ({ ...z })));
      }
      return { x, states, ops, br, stages, N, ref: D.fft(D.fromReal(x)) };
    }
    let M = compute();
    function refreshTable() {
      const rows = M.states.map((s, stg) => {
        const vals = s.map((z) => DSP().cstr(z, 2)).map((v) => `<td class="n">${v}</td>`).join("");
        return `<tr class="${Math.min(M.stages, Math.max(0, st.stage)) === stg ? "hi" : ""}"><td>${stg === 0 ? "input (bit-rev)" : "stage " + stg}</td>${vals}</tr>`;
      }).join("");
      tbl.innerHTML = `<table class="tbl"><tr><th>state</th>${M.states[0].map((_, i) => `<th class="n">[${i}]</th>`).join("")}</tr>${rows}</table>`;
    }
    rootEl.querySelector("#bf-prev").onclick = () => { st.sub = Math.max(0, st.sub - 1); engine.drawFrame(); };
    rootEl.querySelector("#bf-next").onclick = () => { st.sub = Math.min(M.ops.length - 1, st.sub + 1); st.stage = M.ops[st.sub].stg; engine.drawFrame(); };
    rootEl.querySelector("#bf-stage").onclick = () => { st.stage = Math.min(M.stages, (st.stage + 1)); st.sub = Math.max(0, M.ops.findIndex((o) => o.stg === st.stage)); engine.drawFrame(); };

    return {
      tick(t) {
        M = compute();
        if (st.stage < 0) st.stage = Math.min(M.stages, Math.floor(t * (M.stages + 1)));
        const opIdx = st.sub < 0 ? 0 : st.sub;
        const op = M.ops[Math.min(opIdx, M.ops.length - 1)];
        drawOn(cv, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const N = M.N, stages = M.stages;
          const padX = 46, padY = 18;
          const colGap = (w - padX * 2) / (stages + 1);
          const rowGap = (hh - padY * 2 - 16) / (N - 1);
          const pos = (stg, idx) => [padX + stg * colGap, padY + idx * rowGap];
          const animStage = st.stage;
          for (let stg = 1; stg <= stages; stg++) {
            const size = 1 << stg, half = size >> 1;
            const alpha = animStage >= stg ? 1 : 0.18;
            for (let base = 0; base < N; base += size) {
              for (let j = 0; j < half; j++) {
                const a = base + j, b = base + j + half;
                const isCur = op && op.stg === stg && op.a === a;
                ctx.strokeStyle = isCur ? V.T[theme].x : V.T[theme].ph;
                ctx.globalAlpha = isCur ? 1 : alpha * 0.5;
                ctx.lineWidth = isCur ? 2.2 : 0.9;
                const [x1, y1] = pos(stg - 1, a), [x2, y2] = pos(stg, a);
                const [x3, y3] = pos(stg - 1, b), [x4, y4] = pos(stg, b);
                ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x3, y3); ctx.lineTo(x4, y4); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x3, y3); ctx.lineTo(x2, y2); ctx.stroke();
                if (j > 0 && (isCur || animStage >= stg)) {
                  V.label(ctx, `W${N}^${j}`, (x3 + x2) / 2 - 8, (y3 + y2) / 2 - 2, { theme, size: 8, color: isCur ? V.T[theme].x : V.T[theme].ph });
                }
                if (isCur) {
                  // travelling values
                  const ph = (t * 2) % 1;
                  ctx.fillStyle = V.T[theme].x;
                  ctx.beginPath(); ctx.arc(x1 + (x2 - x1) * ph, y1 + (y2 - y1) * ph, 3, 0, 7); ctx.fill();
                  ctx.fillStyle = V.T[theme].s;
                  ctx.beginPath(); ctx.arc(x3 + (x2 - x3) * ph, y3 + (y2 - y3) * ph, 3, 0, 7); ctx.fill();
                }
              }
            }
            ctx.globalAlpha = 1;
          }
          for (let stg = 0; stg <= stages; stg++) {
            for (let i = 0; i < N; i++) {
              const [px, py] = pos(stg, i);
              const z = M.states[stg][i];
              const lit = animStage >= stg;
              ctx.fillStyle = lit ? (stg === stages ? V.T[theme].out : V.T[theme].s) : V.T[theme].ink2;
              ctx.beginPath(); ctx.arc(px, py, 3, 0, 7); ctx.fill();
              if (N <= 8 || i % 2 === 0 || stg === stages) {
                V.label(ctx, stg === 0 ? `${M.x[M.br[i]]}` : DSP().cstr(z, 1),
                  px + (stg === stages ? 7 : -30), py + 3, { theme, size: 8.5, color: lit ? V.T[theme].ink : V.T[theme].ink2 });
              }
            }
          }
          V.label(ctx, `${st.mode === "DIT" ? "decimation in time" : "decimation in frequency"} · N = ${N}`, padX, hh - 6, { theme, size: 9.5 });
        });
        items[0].textContent = st.mode;
        items[1].textContent = `${st.stage} / ${M.stages}`;
        items[2].textContent = `${Math.min(opIdx + 1, M.ops.length)} / ${M.ops.length}`;
        items[3].textContent = op ? `a=${op.a} b=${op.b} · twiddle W${M.N}^${op.w}` : "—";
        const ref = M.ref, got = M.states[M.stages];
        const ok = got.every((z, i) => Math.abs(z.re - ref.re[i]) < 1e-8 && Math.abs(z.im - ref.im[i]) < 1e-8);
        items[4].textContent = ok ? "✓ matches direct DFT" : "…";
        items[4].className = "v " + (ok ? "c-o" : "");
        refreshTable();
      }
    };
  };

  /* ================= 4. IFFT RECONSTRUCTION ================= */
  LABS.reconstruct = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const N = 8;
    const st = { bins: [], sel: 0 };
    for (let k = 0; k < N; k++) st.bins.push({ on: k === 1 || k === 7, mag: 0.5, ph: 0 });
    const rack = h(`<div class="rack"></div>`);
    rack.append(
      select("edit bin", Array.from({ length: N }, (_, i) => [i, "bin " + i]), st.sel, (v) => { st.sel = +v; engine.drawFrame(); }),
      h(`<button class="btn" id="rc-toggle">toggle bin</button>`)
    );
    const sMag = slider("magnitude", 0, 1, 0.05, 0.5, (v) => { st.bins[st.sel].mag = v; engine.drawFrame(); });
    const sPh = slider("phase", 0, 6.28, 0.05, 0, (v) => { st.bins[st.sel].ph = v; engine.drawFrame(); }, " rad");
    rack.append(sMag.el, sPh.el);
    const out = readout([["active bins", "—"], ["output", "—"], ["max |Im|", "—", "c-e"], ["PAPR", "—", "c-o"]]);
    const cv = canvas("lab-rc");
    const fig = h(`<figure class="fig"><figcaption><b class="fig-n">Fig. C</b> Each enabled bin contributes a rotating complex exponential; their scaled sum (green) is the time record. Magenta stems show each term's contribution at n = 0…N−1.</figcaption></figure>`);
    rootEl.append(rack, out, cv, fig);
    rootEl.querySelector("#rc-toggle").onclick = () => {
      st.bins[st.sel].on = !st.bins[st.sel].on; engine.drawFrame();
    };
    const items = out.querySelectorAll(".v");
    return {
      tick(t) {
        const X = DSP().zeros(N);
        for (let k = 0; k < N; k++) {
          if (!st.bins[k].on) continue;
          // real cosine pair keeps output real when k and N−k both on with conj phase
          X.re[k] += st.bins[k].mag * Math.cos(st.bins[k].ph);
          X.im[k] += st.bins[k].mag * Math.sin(st.bins[k].ph);
        }
        const x = DSP().ifft(X);
        drawOn(cv, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 40, y: 20, w: w - 60, h: hh * 0.55 };
          V.axes(ctx, A, { theme, grid: true, gridX: 8, gridY: 4, xLabel: "n", yLabel: "x[n]" });
          // contribution stack
          const contribs = [];
          for (let k = 0; k < N; k++) {
            if (!st.bins[k].on) continue;
            const row = [];
            for (let n = 0; n < N; n++) {
              const ang = 2 * Math.PI * k * n / N + st.bins[k].ph;
              row.push(st.bins[k].mag * Math.cos(ang) / N * 2);
            }
            contribs.push({ k, row });
          }
          const nShow = Math.max(1, Math.ceil(N * t));
          const mx = Math.max(0.25, ...x.re.map(Math.abs), ...x.im.map(Math.abs), ...contribs.flatMap((cc) => cc.row.map(Math.abs)));
          const scale = A.h * 0.36 / mx;
          contribs.forEach((cc, i) => V.stems(ctx, A, cc.row, { theme, color: V.T[theme].f[i % 6], zeroFrac: 0.5, scale, dot: 1.8, lw: 1 }));
          V.stems(ctx, A, x.re.map((v, i) => (i < nShow ? v : 0)), { theme, color: V.T[theme].out, zeroFrac: 0.5, scale, dot: 3.4, lw: 2, labels: x.re.map((v) => v.toFixed(2)) });
          V.stems(ctx, A, x.im.map((v, i) => (i < nShow ? v : 0)), { theme, color: V.T[theme].err, zeroFrac: 0.5, scale, dot: 2.2, lw: 1.2 });
          V.label(ctx, "Re x[n] (green) · Im x[n] (red — nonzero means complex record)", A.x + 8, A.y + 14, { theme, size: 10 });
          // bin strip
          const B = { x: 40, y: hh * 0.82, w: w - 60, h: hh * 0.12 };
          for (let k = 0; k < N; k++) {
            const bx = B.x + B.w * k / N + 4, bw = B.w / N - 8;
            ctx.fillStyle = st.bins[k].on ? V.T[theme].f[k % 6] : V.T[theme].grid;
            const bh = st.bins[k].on ? (12 + 28 * st.bins[k].mag) : 8;
            ctx.fillRect(bx, B.y + 40 - bh, bw, bh);
            V.label(ctx, `X[${k}]`, bx + 2, B.y + 56, { theme, size: 8.5, color: st.bins[k].on ? V.T[theme].ink : V.T[theme].ink2 });
          }
        });
        const on = st.bins.map((b, i) => b.on ? i : null).filter((v) => v != null);
        items[0].textContent = on.length ? on.join(", ") : "none";
        items[1].textContent = "[" + x.re.map((v) => v.toFixed(2)).join(", ") + "]";
        const maxIm = Math.max(...x.im.map(Math.abs));
        items[2].textContent = maxIm.toFixed(3) + (maxIm > 1e-9 ? "  (complex!)" : "  (real ✓)");
        items[2].className = "v " + (maxIm > 1e-9 ? "c-e" : "c-o");
        const papr = Math.max(...x.re.map((v) => v * v)) / (x.re.reduce((a, v) => a + v * v, 0) / N || 1);
        items[3].textContent = papr.toFixed(2);
      }
    };
  };

  /* ================= 5. HERMITIAN SYMMETRY ================= */
  LABS.hermitian = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const N = 16, k0 = 3;
    const st = { breakAmt: 0, phase: 0 };
    const rack = h(`<div class="rack"></div>`);
    rack.append(slider("break X[N−k] pair", 0, 1, 0.05, 0, (v) => { st.breakAmt = v; engine.drawFrame(); }).el);
    rack.append(slider("common phase", 0, 6.28, 0.05, 0, (v) => { st.phase = v; engine.drawFrame(); }, " rad").el);
    const out = readout([["pair", "X[3] ↔ X[13]"], ["Hermitian?", "—", "c-o"], ["max |Im x|", "—", "c-e"], ["diagnosis", "—"]]);
    const cv = canvas("lab-herm");
    const fig = h(`<figure class="fig"><figcaption><b class="fig-n">Fig. D</b> X[0] and X[N/2] are self-conjugate; every other bin needs its mirror. Break the mirror and the inverse turns complex — the two red stems are the tell-tale.</figcaption></figure>`);
    rootEl.append(rack, out, cv, fig);
    const items = out.querySelectorAll(".v");
    return {
      tick(t) {
        const X = DSP().zeros(N);
        X.re[k0] = Math.cos(st.phase); X.im[k0] = Math.sin(st.phase);
        const amt = 1 - st.breakAmt;
        X.re[N - k0] = Math.cos(st.phase) * amt; X.im[N - k0] = -Math.sin(st.phase) * amt;
        const x = DSP().ifft(X);
        drawOn(cv, (ctx, w, hh) => {
          const V = VIZ(), theme = "lab";
          const A = { x: 44, y: 18, w: w - 64, h: hh * 0.42 };
          const B = { x: 44, y: hh * 0.60, w: w - 64, h: hh * 0.34 };
          V.axes(ctx, A, { theme, grid: true, gridX: 16, gridY: 3, xLabel: "k", yLabel: "|X[k]|" });
          const mags = X.re.map((v, i) => Math.hypot(v, X.im[i]));
          V.stems(ctx, A, mags, { theme, color: st.breakAmt > 0 ? V.T[theme].err : V.T[theme].s, zeroFrac: 0.85, scale: A.h * 0.66, dot: 3,
            labels: mags.map((v, i) => v > 0.01 ? `X[${i}]` : "") });
          V.axes(ctx, B, { theme, grid: true, gridX: 8, gridY: 3, xLabel: "n", yLabel: "x[n]" });
          V.stems(ctx, B, x.re, { theme, color: V.T[theme].out, zeroFrac: 0.5, scale: B.h * 0.34, dot: 3, lw: 1.8 });
          V.stems(ctx, B, x.im, { theme, color: V.T[theme].err, zeroFrac: 0.5, scale: B.h * 0.34, dot: 2.4, lw: 1.3 });
          V.label(ctx, "green Re x[n] · red Im x[n]", B.x + 8, B.y + 14, { theme, size: 9.5 });
        });
        const maxIm = Math.max(...x.im.map(Math.abs));
        items[1].textContent = st.breakAmt === 0 ? "yes ✓" : "no — mirror weakened";
        items[1].className = "v " + (st.breakAmt === 0 ? "c-o" : "c-e");
        items[2].textContent = maxIm.toFixed(3);
        items[3].textContent = st.breakAmt === 0 ? "output real" : "output complex — analytic component";
      }
    };
  };

})(typeof window !== "undefined" ? window : globalThis);
