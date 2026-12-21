/* labs3.js — prototype labs for the art-directed lecture scenes.
   Every drawn value comes from dsp.js. Visual language: laboratory
   instruments (oscilloscope, complex-plane stage, engineering schematic).
   API: LABS[name] = (rootEl, engine) => ({ tick(t), destroy() })
*/
(function (root) {
  const LABS = root.LABS = root.LABS || {};
  const D = () => root.DSP_API || root.DSP;
  const TAU = Math.PI * 2;

  /* ---------- shared instrument kit ---------- */
  function fitCanvas(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth || 800, h = cv.clientHeight || 400;
    if (cv.width !== w * dpr || cv.height !== h * dpr) {
      cv.width = w * dpr; cv.height = h * dpr;
    }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }
  function scopeFrame(ctx, w, h, label) {
    // instrument housing: deep panel + graticule + corner ticks
    ctx.fillStyle = "#0d1a23"; ctx.fillRect(0, 0, w, h);
    const g = 28;
    ctx.strokeStyle = "rgba(120,170,190,0.10)"; ctx.lineWidth = 1;
    for (let x = g; x < w - g; x += g) { ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x, h - 12); ctx.stroke(); }
    for (let y = g; y < h - 12; y += g) { ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(w - 12, y); ctx.stroke(); }
    ctx.strokeStyle = "rgba(120,170,190,0.28)";
    ctx.beginPath(); ctx.moveTo(w / 2, 12); ctx.lineTo(w / 2, h - 12); ctx.moveTo(12, h / 2); ctx.lineTo(w - 12, h / 2); ctx.stroke();
    // corner ticks
    ctx.strokeStyle = "#e8a33d"; ctx.lineWidth = 2;
    const c = 14;
    [[12, 12, 1, 1], [w - 12, 12, -1, 1], [12, h - 12, 1, -1], [w - 12, h - 12, -1, -1]].forEach(([x, y, sx, sy]) => {
      ctx.beginPath(); ctx.moveTo(x, y + sy * c); ctx.lineTo(x, y); ctx.lineTo(x + sx * c, y); ctx.stroke();
    });
    ctx.fillStyle = "#8fb8c8"; ctx.font = "11px 'JetBrains Mono', Consolas, monospace";
    ctx.fillText(label, 20, 26);
  }
  function mono(ctx, txt, x, y, size, color, align) {
    ctx.fillStyle = color || "#cfe3ea";
    ctx.font = `${size || 12}px 'JetBrains Mono', Consolas, monospace`;
    ctx.textAlign = align || "left";
    ctx.fillText(txt, x, y);
    ctx.textAlign = "left";
  }
  function serif(ctx, txt, x, y, size, color, align) {
    ctx.fillStyle = color || "#f0e8d8";
    ctx.font = `${size || 20}px Georgia, 'Times New Roman', serif`;
    ctx.textAlign = align || "left";
    ctx.fillText(txt, x, y);
    ctx.textAlign = "left";
  }
  function readouts(host, items) {
    const dl = document.createElement("div"); dl.className = "inst-readouts";
    items.forEach(([k, v, cls]) => {
      const d = document.createElement("div"); d.className = "ir " + (cls || "");
      d.innerHTML = `<span class="irk">${k}</span><span class="irv">${v}</span>`;
      dl.appendChild(d);
    });
    host.appendChild(dl);
    return dl.querySelectorAll(".irv");
  }
  function slider2(host, label, min, max, step0, val, onInput) {
    const w = document.createElement("div"); w.className = "inst-slider";
    w.innerHTML = `<label>${label}</label><input type="range" min="${min}" max="${max}" step="${step0}" value="${val}"><span class="sval">${val}</span>`;
    host.appendChild(w);
    const input = w.querySelector("input"), sval = w.querySelector(".sval");
    input.addEventListener("input", () => { sval.textContent = input.value; onInput(parseFloat(input.value)); });
    return { el: w, input, set(v) { input.value = v; sval.textContent = v; } };
  }

  /* ================= 1. COVER — rotating constellation flower ================= */
  LABS["proto-cover"] = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const cv = document.createElement("canvas");
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    rootEl.appendChild(cv);
    // three on-bin tones -> spectrum -> time (real values throughout)
    const N = 64, fs = 64;
    const bins = [3, 8, 13], amps = [1.0, 0.55, 0.32], phis = [0, 1.1, -0.6];
    const X = D().zeros(N);
    bins.forEach((k, i) => {
      X.re[k] = amps[i] * N * Math.cos(phis[i]) / 2;
      X.im[k] = -amps[i] * N * Math.sin(phis[i]) / 2;
      X.re[N - k] = X.re[k]; X.im[N - k] = -X.im[k];
    });
    const x = D().ifft(X, N);
    return {
      tick(t) {
        const { ctx, w, h } = fitCanvas(cv);
        ctx.fillStyle = "#0b1520"; ctx.fillRect(0, 0, w, h);
        const cx = w * 0.68, cy = h * 0.52, R = Math.min(w, h) * 0.34;
        // radial grid
        ctx.strokeStyle = "rgba(120,170,190,0.12)";
        for (let r = R / 3; r <= R; r += R / 3) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(cx - R * 1.12, cy); ctx.lineTo(cx + R * 1.12, cy);
        ctx.moveTo(cx, cy - R * 1.12); ctx.lineTo(cx, cy + R * 1.12); ctx.stroke();
        // rotating sample constellation (real + imag of x[n])
        const rot = t * 0.22;
        const pts = [];
        for (let n = 0; n < N; n++) {
          const a = rot + TAU * n / N;
          const px = cx + x.re[n] / 2.2 * R * Math.cos(a) + x.im[n] / 2.2 * R * Math.sin(a);
          const py = cy + x.re[n] / 2.2 * R * Math.sin(a) - x.im[n] / 2.2 * R * Math.cos(a);
          pts.push([px, py]);
        }
        ctx.beginPath();
        pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.closePath();
        ctx.strokeStyle = "rgba(83,200,216,0.5)"; ctx.lineWidth = 1.2; ctx.stroke();
        pts.forEach((p, i) => {
          ctx.fillStyle = i % 8 === Math.floor((t * 6) % 8) ? "#e8a33d" : "#53c8d8";
          ctx.beginPath(); ctx.arc(p[0], p[1], i % 8 === Math.floor((t * 6) % 8) ? 4.5 : 2.4, 0, TAU); ctx.fill();
        });
        // spectrum hairlines at the rim
        bins.forEach((k, i) => {
          const a = -Math.PI / 2 + TAU * k / N + rot * 0.4;
          ctx.strokeStyle = ["#e8a33d", "#d8607a", "#9ad17c"][i]; ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * R * 1.02, cy + Math.sin(a) * R * 1.02);
          ctx.lineTo(cx + Math.cos(a) * R * (1.02 + amps[i] * 0.22), cy + Math.sin(a) * R * (1.02 + amps[i] * 0.22));
          ctx.stroke();
        });
        serif(ctx, "x[n]  =  \u03a3 X[k] \u00b7 e^(+j 2\u03c0 k n / N)", w * 0.08, h * 0.72, Math.min(32, w * 0.024), "#e9e2d4");
        mono(ctx, "N = 64 \u00b7 tones at bins " + bins.join(", ") + " \u00b7 ifft(x) drives the trace", w * 0.08, h * 0.78, 13, "#8fb8c8");
      }
    };
  };

  /* ================= 2. ALIASING — oscilloscope ================= */
  LABS["proto-aliasing"] = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = { f0: 620, fs: 400 };
    const panel = document.createElement("div"); panel.className = "inst-panel";
    const cv = document.createElement("canvas"); cv.className = "inst-canvas";
    const fig = document.createElement("figure"); fig.className = "inst-fig";
    rootEl.append(panel, cv, fig);
    const V = readouts(panel, [["f\u2080", "620 Hz"], ["fs", "400 Hz"], ["f alias", "220 Hz"], ["fold", "fs \u2212 f\u2080"]]);
    slider2(panel, "f\u2080 (Hz)", 20, 1200, 1, 620, (v) => { st.f0 = v; engine.drawFrame(); });
    slider2(panel, "fs (Hz)", 120, 2000, 1, 400, (v) => { st.fs = v; engine.drawFrame(); });
    return {
      tick() {
        const f0 = st.f0, fs = st.fs;
        const ratio = f0 / fs;
        const nFold = Math.round(ratio);
        const fA = Math.abs(f0 - nFold * fs);
        V[0].textContent = f0 + " Hz"; V[1].textContent = fs + " Hz";
        const delta = f0 - nFold * fs; // signed fold: the alias sinusoid is sin(2\u03c0 \u00b7 delta \u00b7 t)
        V[2].textContent = fA.toFixed(1) + " Hz";
        V[3].textContent = f0 >= fs / 2 ? ("f\u2080 \u2212 " + nFold + "\u00b7fs = " + delta.toFixed(0) + " Hz") : "below Nyquist";
        const { ctx, w, h } = fitCanvas(cv);
        const midY = h / 2, amp = h * 0.30, tWin = 10 / fs;
        scopeFrame(ctx, w, h, "SCOPE A \u00b7 continuous vs sampled \u00b7 window " + (tWin * 1000).toFixed(1) + " ms");
        // true signal (amber)
        ctx.beginPath();
        for (let i = 0; i <= 600; i++) {
          const t = i / 600 * tWin;
          const y = midY - amp * Math.sin(TAU * f0 * t);
          i ? ctx.lineTo(40 + i / 600 * (w - 80), y) : ctx.moveTo(40, y);
        }
        ctx.strokeStyle = "#e8a33d"; ctx.lineWidth = 1.6; ctx.stroke();
        // alias (cyan dashed) \u2014 the unique slow sinusoid through the samples
        ctx.setLineDash([7, 5]); ctx.beginPath();
        for (let i = 0; i <= 600; i++) {
          const t = i / 600 * tWin;
          const y = midY - amp * Math.sin(TAU * delta * t);
          i ? ctx.lineTo(40 + i / 600 * (w - 80), y) : ctx.moveTo(40, y);
        }
        ctx.strokeStyle = "#53c8d8"; ctx.lineWidth = 1.8; ctx.stroke(); ctx.setLineDash([]);
        // sample impulses (white stems)
        const nS = 10;
        for (let n = 0; n <= nS; n++) {
          const t = n / fs, px = 40 + t / tWin * (w - 80);
          const y = midY - amp * Math.sin(TAU * f0 * t);
          ctx.strokeStyle = "#e9e2d4"; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(px, midY); ctx.lineTo(px, y); ctx.stroke();
          ctx.fillStyle = "#e9e2d4"; ctx.beginPath(); ctx.arc(px, y, 2.6, 0, TAU); ctx.fill();
        }
        mono(ctx, "amber: sin(2\u03c0 f\u2080 t)   dots: the " + nS + " samples the machine receives   cyan dashed: sin(2\u03c0 f alias t) through those dots", 40, h - 16, 12, "#8fb8c8");
      }
    };
  };

  /* ================= 3. DFT PHASORS — complex-plane stage ================= */
  LABS["proto-phasors"] = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const N = 16;
    const st = { k: 3 };
    const panel = document.createElement("div"); panel.className = "inst-panel";
    const cv = document.createElement("canvas"); cv.className = "inst-canvas";
    const fig = document.createElement("figure"); fig.className = "inst-fig";
    rootEl.append(panel, cv, fig);
    const V = readouts(panel, [["k", "3"], ["X[k] re", "0"], ["X[k] im", "0"], ["|X[k]|", "0"]]);
    slider2(panel, "bin k", 0, N - 1, 1, 3, (v) => { st.k = v; engine.drawFrame(); });
    // x[n]: two tones + DC (fixed, real)
    const x = D().zeros(N);
    for (let n = 0; n < N; n++) x.re[n] = 1 + 1.4 * Math.cos(TAU * 3 * n / N) + 0.7 * Math.cos(TAU * 5 * n / N + 0.7);
    const Xall = D().fft(x, N);
    return {
      tick(t) {
        const k = st.k;
        // full sums for the readouts (truth), partial sums only for the draw
        let arAll = 0, aiAll = 0;
        for (let n = 0; n < N; n++) {
          const th = -TAU * k * n / N;
          arAll += x.re[n] * Math.cos(th); aiAll += x.re[n] * Math.sin(th);
        }
        const prog = Math.min(1, t * 0.20); // accumulation 0..1
        const shown = Math.max(1, Math.ceil(prog * N));
        let ar = 0, ai = 0;
        const { ctx, w, h } = fitCanvas(cv);
        scopeFrame(ctx, w, h, "COMPLEX PLANE \u00b7 X[" + k + "] = \u03a3 x[n] e\u02c7\u02b7\u1d40\u207b\u1d5b\u1d57\u207f\u2071\u1d43 \u00b7 N = " + N);
        const cx = w * 0.5, cy = h * 0.52, S = Math.min(w, h) * 0.028;
        // grid
        ctx.strokeStyle = "rgba(120,170,190,0.16)";
        for (let g = -6; g <= 6; g++) {
          ctx.beginPath(); ctx.moveTo(cx + g * S * 2, cy - h); ctx.lineTo(cx + g * S * 2, cy + h); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx - w, cy + g * S * 2); ctx.lineTo(cx + w, cy + g * S * 2); ctx.stroke();
        }
        ctx.strokeStyle = "rgba(120,170,190,0.4)";
        ctx.beginPath(); ctx.moveTo(cx - w, cy); ctx.lineTo(cx + w, cy); ctx.moveTo(cx, cy - h); ctx.lineTo(cx, cy + h); ctx.stroke();
        mono(ctx, "Re", cx + w / 2 - 30, cy - 10, 12, "#8fb8c8");
        mono(ctx, "Im", cx + 10, cy - h / 2 + 30, 12, "#8fb8c8");
        // phasor chain
        let px = cx, py = cy;
        ctx.lineWidth = 2;
        for (let n = 0; n < shown; n++) {
          const th = -TAU * k * n / N;
          const dx = x.re[n] * Math.cos(th) * S, dy = x.re[n] * Math.sin(th) * S;
          const hue = n / N;
          const col = `hsl(${190 + hue * 130} 70% ${52 + 12 * Math.sin(hue * 6)}%)`;
          ctx.strokeStyle = col; ctx.fillStyle = col;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + dx, py - dy); ctx.stroke();
          ctx.beginPath(); ctx.arc(px + dx, py - dy, 3, 0, TAU); ctx.fill();
          ar += x.re[n] * Math.cos(th); ai += x.re[n] * Math.sin(th);
          px += dx; py -= dy;
        }
        // resultant
        if (shown >= N) {
          ctx.strokeStyle = "#e8a33d"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + ar * S, cy - ai * S); ctx.stroke();
          ctx.fillStyle = "#e8a33d"; ctx.beginPath();
          ctx.arc(cx + ar * S, cy - ai * S, 5, 0, TAU); ctx.fill();
        }
        V[0].textContent = k;
        V[1].textContent = arAll.toFixed(2) + (shown >= N ? "" : "  \u2026");
        V[2].textContent = aiAll.toFixed(2) + (shown >= N ? "" : "  \u2026");
        V[3].textContent = Math.hypot(arAll, aiAll).toFixed(2) + "  (= fft truth " + Math.hypot(Xall.re[k], Xall.im[k]).toFixed(2) + ")";
      }
    };
  };

  /* ================= 4. BUTTERFLY — animated DIT network ================= */
  LABS["proto-butterfly"] = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const N = 8;
    const x0 = [3, 1, -2, 4, 0, 2, -1, 5];
    // in-place radix-2 DIT with bit reversal, capturing stage snapshots
    const rev = (i) => { let r = 0; for (let b = 0; b < 3; b++) r |= ((i >> b) & 1) << (2 - b); return r; };
    const stages = [];
    let re = [], im = [];
    for (let i = 0; i < N; i++) { re.push(x0[rev(i)]); im.push(0); }
    stages.push({ re: re.slice(), im: im.slice(), label: "bit-reversed input" });
    for (let s = 1; s <= 3; s++) {
      const half = 1 << (s - 1), step = 1 << s;
      for (let j = 0; j < N; j += step) {
        for (let m = 0; m < half; m++) {
          const wr = Math.cos(-TAU * m / step), wi = Math.sin(-TAU * m / step);
          const p = j + m, q = j + m + half;
          const tr = re[q] * wr - im[q] * wi, ti = re[q] * wi + im[q] * wr;
          const pr = re[p], pi = im[p];
          re[p] = pr + tr; im[p] = pi + ti;
          re[q] = pr - tr; im[q] = pi - ti;
        }
      }
      stages.push({ re: re.slice(), im: im.slice(), label: "after stage " + s });
    }
    // verify against dsp.js
    const truth = D().fft(D().fromReal(x0), N);
    const truthOK = truth.re.every((v, i) => Math.abs(v - re[i]) < 1e-9 && Math.abs(truth.im[i] - im[i]) < 1e-9);
    const st = { stage: 0 };
    const panel = document.createElement("div"); panel.className = "inst-panel";
    const cv = document.createElement("canvas"); cv.className = "inst-canvas";
    const fig = document.createElement("figure"); fig.className = "inst-fig";
    rootEl.append(panel, cv, fig);
    const V = readouts(panel, [["stage", "0 / 3"], ["matches dsp.fft", truthOK ? "yes" : "NO"], ["x\u2080", "3"], ["X[0]", stages[3].re[0].toFixed(1)]]);
    let manualStage = false;
    const sSel = slider2(panel, "stage", 0, 3, 1, 0, (v) => { manualStage = true; st.stage = v; engine.drawFrame(); });
    return {
      tick(t) {
        // auto-advance stages until the instructor takes over with the slider
        const autoStage = Math.floor(t / 1.4) % 4;
        if (!manualStage) { st.stage = autoStage; sSel.set(autoStage); }
        const stage = st.stage;
        const snap = stages[stage];
        const { ctx, w, h } = fitCanvas(cv);
        scopeFrame(ctx, w, h, "RADIX-2 DIT \u00b7 N = 8 \u00b7 " + snap.label);
        // network
        const cx0 = w * 0.12, cx1 = w * 0.88, top = h * 0.16, gap = (h * 0.68) / (N - 1);
        const nodeX = (s) => cx0 + (cx1 - cx0) * s / 3;
        // wires
        ctx.lineWidth = 1;
        for (let s = 0; s < 3; s++) {
          const half = 1 << s, step = 1 << (s + 1);
          for (let j = 0; j < N; j += step) {
            for (let m = 0; m < half; m++) {
              const p = j + m, q = j + m + half;
              const x1 = nodeX(s), x2 = nodeX(s + 1);
              ctx.strokeStyle = stage > s ? "rgba(83,200,216,0.5)" : "rgba(120,170,190,0.18)";
              ctx.beginPath(); ctx.moveTo(x1, top + p * gap); ctx.lineTo(x2, top + p * gap); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(x1, top + q * gap); ctx.lineTo(x2, top + q * gap); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(x1, top + p * gap); ctx.lineTo(x2, top + q * gap); ctx.stroke();
              // twiddle on the cross wire
              const tm = (m / step);
              if (m > 0) {
                const wx = x1 + (x2 - x1) * 0.62, wy = top + q * gap - (q - p) * gap * 0.38;
                ctx.fillStyle = "#d8607a";
                ctx.beginPath(); ctx.arc(wx, wy, 3, 0, TAU); ctx.fill();
              }
            }
          }
        }
        // moving dots along wires at the active stage
        if (stage < 3) {
          const u = (t * 1.4) % 1;
          const x1 = nodeX(stage), x2 = nodeX(stage + 1);
          ctx.fillStyle = "#e8a33d";
          for (let p = 0; p < N; p += 2) {
            const px = x1 + (x2 - x1) * u;
            const py = top + (p + (u > 0.5 ? 1 : 0)) * gap;
            ctx.beginPath(); ctx.arc(px, py, 3.2, 0, TAU); ctx.fill();
          }
        }
        // nodes
        for (let s = 0; s <= 3; s++) {
          const cur = stages[Math.min(s, stage)];
          for (let n = 0; n < N; n++) {
            const nx = nodeX(s), ny = top + n * gap;
            ctx.fillStyle = s === stage ? "#e8a33d" : "#22323e";
            ctx.strokeStyle = "#8fb8c8"; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(nx, ny, 6, 0, TAU); ctx.fill(); ctx.stroke();
            if (s === stage) mono(ctx, cur.re[n].toFixed(0), nx + 9, ny + 4, 12, "#f0e8d8");
          }
        }
        // labels
        for (let s = 0; s <= 3; s++) mono(ctx, s === 0 ? "x" : "s" + s, nodeX(s), h * 0.12, 13, "#8fb8c8", "center");
        mono(ctx, "final (right) = X[k] in bit-reversed order \u00b7 computed by the same arithmetic as dsp.fft", 24, h - 14, 11, "#8fb8c8");
        V[0].textContent = stage + " / 3";
      }
    };
  };

  /* ================= 5. RECONSTRUCTION — IFFT bins building samples ================= */
  LABS["proto-reconstruct"] = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const N = 128;
    const st = { bins: 1 };
    const x = D().zeros(N);
    for (let n = 0; n < N; n++) {
      x.re[n] = Math.cos(TAU * 3 * n / N) + 0.6 * Math.cos(TAU * 11 * n / N + 0.5) + 0.35 * Math.cos(TAU * 17 * n / N - 1.1);
    }
    const X = D().fft(x, N);
    const panel = document.createElement("div"); panel.className = "inst-panel";
    const cv = document.createElement("canvas"); cv.className = "inst-canvas";
    rootEl.append(panel, cv);
    const V = readouts(panel, [["bins kept", "1"], ["RMS error", "\u2014"], ["energy", "\u2014"]]);
    slider2(panel, "Hermitian bin pairs kept", 1, 32, 1, 1, (v) => { st.bins = v; engine.drawFrame(); });
    return {
      tick() {
        const K = st.bins;
        const { ctx, w, h } = fitCanvas(cv);
        scopeFrame(ctx, w, h, "IFFT RECONSTRUCTION \u00b7 x[n] = (1/N) \u03a3 X[k] e\u1d40\u1d57\u207f\u1d43\u02e3\u207b\u02b7\u1d49\u207f\u2096 \u00b7 Hermitian pairs kept: " + K);
        // spectrum strip (top)
        const sy = h * 0.14, sh = h * 0.18;
        const binW = (w - 80) / (N / 2);
        for (let k = 0; k <= N / 2; k++) {
          const mag = Math.hypot(X.re[k], X.im[k]) * 2 / N;
          const kept = k <= K;
          ctx.fillStyle = kept ? "#e8a33d" : "rgba(140,170,190,0.25)";
          ctx.fillRect(40 + k * binW, sy + sh - mag * sh, Math.max(1.5, binW - 1.5), mag * sh);
        }
        mono(ctx, "|X[k]|", 8, sy + 12, 11, "#8fb8c8");
        // reconstruction
        const rec = D().zeros(N);
        for (let k = 0; k <= K; k++) {
          for (let n = 0; n < N; n++) {
            const th = TAU * k * n / N;
            const term = X.re[k] * Math.cos(th) - X.im[k] * Math.sin(th);
            rec.re[n] += (k > 0 && 2 * k !== N) ? 2 * term : term;
          }
        }
        for (let n = 0; n < N; n++) rec.re[n] /= N;
        let err = 0;
        for (let n = 0; n < N; n++) err += (rec.re[n] - x.re[n]) ** 2;
        const rms = Math.sqrt(err / N);
        V[0].textContent = K;
        V[1].textContent = rms < 1e-9 ? "0 (exact)" : rms.toFixed(4);
        V[2].textContent = (1 - rms).toFixed(3) + " of 1.000";
        // traces
        const mid = h * 0.62, amp = h * 0.16;
        const px = (n) => 40 + n / (N - 1) * (w - 80);
        ctx.beginPath();
        for (let n = 0; n < N; n++) { const y = mid - x.re[n] / 2 * amp; n ? ctx.lineTo(px(n), y) : ctx.moveTo(px(n), y); }
        ctx.strokeStyle = "#e8a33d"; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.beginPath();
        for (let n = 0; n < N; n++) { const y = mid - rec.re[n] / 2 * amp; n ? ctx.lineTo(px(n), y) : ctx.moveTo(px(n), y); }
        ctx.strokeStyle = "#53c8d8"; ctx.lineWidth = 1.8; ctx.stroke();
        mono(ctx, "amber: target x[n]   cyan: partial sum of " + K + " bin pair" + (K > 1 ? "s" : ""), 40, h - 14, 12, "#8fb8c8");
      }
    };
  };

  /* ================= 6. OFDM — full-chain schematic + instruments ================= */
  LABS["proto-ofdm"] = function (rootEl, engine) {
    rootEl.innerHTML = "";
    const st = { N: 4, nActive: 4, cp: 1, snr: 0.06, seed: 20240611 };
    const panel = document.createElement("div"); panel.className = "inst-panel";
    const cv = document.createElement("canvas"); cv.className = "inst-canvas";
    const fig = document.createElement("figure"); fig.className = "inst-fig";
    rootEl.append(panel, cv, fig);
    const V = readouts(panel, [["X[0..3]", "\u2014"], ["EVM", "0"], ["bits in/out", "\u2014"], ["CP used", "\u2014"]]);
    const sN = slider2(panel, "N", 4, 64, 4, 4, (v) => { st.N = v; if (st.nActive > v) st.nActive = v; engine.drawFrame(); });
    slider2(panel, "active carriers", 2, 64, 1, 4, (v) => { st.nActive = Math.min(v, st.N); engine.drawFrame(); });
    slider2(panel, "CP samples", 0, 8, 1, 1, (v) => { st.cp = v; engine.drawFrame(); });
    slider2(panel, "noise \u03c3 (per I/Q)", 0, 0.4, 0.005, 0.06, (v) => { st.snr = v; engine.drawFrame(); });
    const btn = document.createElement("div"); btn.className = "inst-btn";
    btn.textContent = "new random bits"; panel.appendChild(btn);
    let bits = null;
    btn.onclick = () => { st.seed = (st.seed * 1103515245 + 12345) >>> 0; bits = null; engine.drawFrame(); };
    function run() {
      const DSP = D();
      const rng = DSP.rng(st.seed);
      if (!bits) { bits = []; for (let i = 0; i < st.N * 2; i++) bits.push(rng() < 0.5 ? 0 : 1); }
      const syms = DSP.qpsk(bits);
      const map = DSP.mapSubcarriers(syms, st.N, st.nActive);
      // map.bins is indexed by bin: bins[bin] = symbol index (or -1)
      const activeBins = [];
      for (let k = 0; k < st.N; k++) if (map.bins[k] >= 0) activeBins[map.bins[k]] = k;
      const ch = DSP.ofdmChain({
        X: map.X, N: st.N, cpLen: st.cp,
        h: [1, 0.5], hIm: [0, 0.2],
        noise: st.snr, seed: st.seed + 7,
      });
      return { map, ch, activeBins };
    }
    return {
      tick() {
        const { map, ch, activeBins } = run();
        const { ctx, w, h } = fitCanvas(cv);
        scopeFrame(ctx, w, h, "OFDM CHAIN \u00b7 N = " + st.N + " \u00b7 " + st.nActive + " active \u00b7 seeded Gaussian noise");
        // schematic strip
        const stages = ["BITS", "QPSK MAP", "IFFT", "+CP", "CHANNEL", "\u2212CP", "FFT", "1/H EQ", "BITS"];
        const sx0 = 30, sw = (w - 60) / stages.length, sy = 26, sh = 34;
        stages.forEach((s, i) => {
          const x = sx0 + i * sw;
          ctx.strokeStyle = "#8fb8c8"; ctx.lineWidth = 1.2;
          ctx.strokeRect(x + 6, sy, sw - 12, sh);
          mono(ctx, s, x + sw / 2, sy + 22, 11, "#cfe3ea", "center");
          if (i < stages.length - 1) {
            ctx.strokeStyle = "#e8a33d";
            ctx.beginPath(); ctx.moveTo(x + sw - 6, sy + sh / 2); ctx.lineTo(x + sw + 4, sy + sh / 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x + sw + 1, sy + sh / 2 - 3); ctx.lineTo(x + sw + 5, sy + sh / 2); ctx.lineTo(x + sw + 1, sy + sh / 2 + 3); ctx.stroke();
          }
        });
        // constellation tx / rx
        const drawConst = (X, cx, cy, R, col, label) => {
          ctx.strokeStyle = "rgba(120,170,190,0.3)";
          ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
          mono(ctx, label, cx, cy - R - 8, 11, col, "center");
          activeBins.forEach((b) => {
            const px = cx + X.re[b] / 1.6 * R * 0.8, py = cy - X.im[b] / 1.6 * R * 0.8;
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.arc(px, py, 3.4, 0, TAU); ctx.fill();
          });
        };
        drawConst(map.X, w * 0.22, h * 0.45, h * 0.16, "#53c8d8", "TX constellation (mapped QPSK)");
        drawConst(ch.Xh, w * 0.52, h * 0.45, h * 0.16, "#e8a33d", "RX after equalisation");
        // spectrum of transmitted block
        const cx0 = w * 0.78, cy0 = h * 0.45, R = h * 0.16;
        ctx.strokeStyle = "rgba(120,170,190,0.3)";
        ctx.beginPath(); ctx.arc(cx0, cy0, R, 0, TAU); ctx.stroke();
        mono(ctx, "time samples s[n]", cx0, cy0 - R - 8, 11, "#9ad17c", "center");
        for (let n = 0; n < st.N; n++) {
          const px = cx0 + ch.s.re[n] / 1.4 * R * 0.8, py = cy0 - ch.s.im[n] / 1.4 * R * 0.8;
          ctx.fillStyle = "#9ad17c";
          ctx.beginPath(); ctx.arc(px, py, 3.2, 0, TAU); ctx.fill();
        }
        // readouts (all computed here from chain output)
        const str = (c) => c.re.map((v, i) => v.toFixed(2) + (Math.abs(c.im[i]) > 1e-12 ? (c.im[i] < 0 ? "\u2212" : "+") + Math.abs(c.im[i]).toFixed(2) + "j" : "")).join(",");
        let en = 0, ee = 0;
        activeBins.forEach((b) => {
          const dr = ch.Xh.re[b] - ch.X.re[b], di = ch.Xh.im[b] - ch.X.im[b];
          ee += dr * dr + di * di; en += ch.X.re[b] ** 2 + ch.X.im[b] ** 2;
        });
        V[0].textContent = str(map.X).slice(0, 60);
        V[1].textContent = en > 0 ? (Math.sqrt(ee / en) * 100).toFixed(2) + "%" : "\u2014";
        V[2].textContent = bits.slice(0, 8).join("") + " \u2192 " + activeBins.slice(0, 4).map((b) => {
          return (ch.Xh.re[b] < 0 ? 1 : 0) + "" + (ch.Xh.im[b] < 0 ? 1 : 0);
        }).join("").slice(0, 8) + (st.nActive > 4 ? "\u2026" : "");
        V[3].textContent = ch.cpLen + " of " + st.cp + " requested";
      }
    };
  };

})(window);
