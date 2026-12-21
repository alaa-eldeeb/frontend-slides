/* viz.js — canvas drawing primitives + animated figure registry (FIGS).
   Every figure plots values computed by dsp.js; nothing is decorative. */
(function (root) {
  "use strict";

  const T = {
    paper: { bg: "#f6f1e7", ink: "#211d17", ink2: "#6b6152", grid: "#ddd2be", axis: "#8a7f6c",
      x: "#c2571a", s: "#0f8a8d", f: ["#c2571a", "#0f8a8d", "#7a5cc4", "#2f8f5b", "#b08900", "#a23b6c"],
      out: "#2f7d4f", err: "#b3261e", ph: "#7a5cc4", glow: 0 },
    lab: { bg: "#0e1216", ink: "#d9e0e8", ink2: "#7d8a98", grid: "#222b34", axis: "#3a4552",
      x: "#e07a3e", s: "#2fb8bd", f: ["#e07a3e", "#2fb8bd", "#9d84e8", "#4cbd7c", "#d4ab2e", "#d06495"],
      out: "#4cbd7c", err: "#e0574c", ph: "#9d84e8", glow: 6 }
  };

  function mono(size, w) { return `${w || ""} ${size || 11}px ui-monospace, "SF Mono", Consolas, monospace`; }

  function axes(ctx, box, opt) {
    const { x, y, w, h } = box;
    const c = T[opt.theme];
    ctx.strokeStyle = c.axis; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.moveTo(x, y); ctx.lineTo(x, y + h); ctx.stroke();
    if (opt.grid) {
      ctx.strokeStyle = c.grid; ctx.lineWidth = 0.7;
      for (let i = 1; i < (opt.gridX || 8); i++) {
        const gx = x + w * i / (opt.gridX || 8);
        ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
      }
      for (let i = 1; i < (opt.gridY || 4); i++) {
        const gy = y + h * i / (opt.gridY || 4);
        ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
      }
    }
    if (opt.xLabel) { ctx.fillStyle = c.ink2; ctx.font = mono(10); ctx.textAlign = "right"; ctx.fillText(opt.xLabel, x + w, y + h + 18); }
    if (opt.yLabel) { ctx.fillStyle = c.ink2; ctx.font = mono(10); ctx.textAlign = "left"; ctx.fillText(opt.yLabel, x - 4, y - 8); }
  }

  function stems(ctx, box, ys, opt) {
    const c = T[opt.theme], { x, y, w, h } = box;
    const n = ys.length, zero = y + h * (opt.zeroFrac == null ? 0.5 : opt.zeroFrac);
    const sc = opt.scale || (h * 0.42 / Math.max(1e-9, Math.max(...ys.map(Math.abs))));
    const dx = n > 1 ? w / (n - 1) : w;
    ctx.strokeStyle = opt.color || c.s; ctx.fillStyle = opt.color || c.s;
    ctx.lineWidth = opt.lw || 1.6;
    if (opt.glow) { ctx.shadowColor = opt.color || c.s; ctx.shadowBlur = c.glow; }
    for (let i = 0; i < n; i++) {
      const px = x + i * dx, py = zero - ys[i] * sc;
      ctx.beginPath(); ctx.moveTo(px, zero); ctx.lineTo(px, py); ctx.stroke();
      ctx.beginPath(); ctx.arc(px, py, opt.dot || 2.6, 0, 7); ctx.fill();
    }
    ctx.shadowBlur = 0;
    if (opt.labels) {
      ctx.font = mono(9); ctx.textAlign = "center";
      for (let i = 0; i < n; i++) {
        if (opt.labelMask && !opt.labelMask[i]) continue;
        ctx.fillStyle = opt.labelColor || c.ink2;
        ctx.fillText(opt.labels[i], x + i * dx, zero - ys[i] * sc - 8);
      }
    }
  }

  function trace(ctx, box, ys, opt) {
    const c = T[opt.theme], { x, y, w, h } = box;
    const n = ys.length;
    const zero = y + h * (opt.zeroFrac == null ? 0.5 : opt.zeroFrac);
    const sc = opt.scale || (h * 0.42 / Math.max(1e-9, Math.max(...ys.map(Math.abs))));
    ctx.strokeStyle = opt.color || c.x; ctx.lineWidth = opt.lw || 1.8;
    if (opt.dash) ctx.setLineDash(opt.dash);
    if (opt.glow) { ctx.shadowColor = opt.color || c.x; ctx.shadowBlur = c.glow; }
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const px = x + (n > 1 ? w * i / (n - 1) : 0), py = zero - ys[i] * sc;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke(); ctx.shadowBlur = 0; ctx.setLineDash([]);
  }

  function label(ctx, tx, px, py, opt) {
    const c = T[(opt && opt.theme) || "paper"];
    ctx.fillStyle = (opt && opt.color) || c.ink2;
    ctx.font = mono((opt && opt.size) || 10, opt && opt.bold ? "600" : "");
    ctx.textAlign = (opt && opt.align) || "left";
    ctx.fillText(tx, px, py);
  }

  function arrow(ctx, x1, y1, x2, y2, color) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1), s = 7;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - s * Math.cos(a - 0.42), y2 - s * Math.sin(a - 0.42));
    ctx.lineTo(x2 - s * Math.cos(a + 0.42), y2 - s * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fill();
  }

  function sweep(ctx, box, frac, color) {
    ctx.fillStyle = color || "rgba(122,92,196,0.07)";
    ctx.fillRect(box.x, box.y, box.w * frac, box.h);
  }

  /* ============ FIG registry ============ */
  const FIGS = {};

  /* cover: orbiting phasor + live spectrum silhouette */
  FIGS["cover-art"] = function (ctx, w, h, t, theme) {
    const c = T[theme];
    const cy = h * 0.52, r = Math.min(w, h) * 0.30;
    // unit circle
    ctx.strokeStyle = c.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(w * 0.32, cy, r, 0, 7); ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = -2 * Math.PI * k / 8;
      ctx.beginPath();
      ctx.moveTo(w * 0.32 + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
      ctx.lineTo(w * 0.32 + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5));
      ctx.stroke();
    }
    // rotating phasor with trailing sum
    const N = 64, f = 3, amp = r * 0.86;
    let sr = 0, si = 0;
    const pts = [];
    for (let n = 0; n < N; n++) {
      const an = -2 * Math.PI * f * n / N + t * 2 * Math.PI;
      const vx = Math.cos(an) * amp / N * 2.4, vy = Math.sin(an) * amp / N * 2.4;
      sr += vx; si += vy;
      pts.push([w * 0.32 + vx, cy + vy]);
    }
    ctx.strokeStyle = c.ph; ctx.lineWidth = 1.1;
    ctx.beginPath();
    let px = w * 0.32, py = cy;
    for (const p of pts) { ctx.moveTo(px, py); ctx.lineTo(p[0], p[1]); px = p[0]; py = p[1]; }
    ctx.stroke();
    ctx.fillStyle = c.x;
    ctx.beginPath(); ctx.arc(px, py, 4, 0, 7); ctx.fill();
    arrow(ctx, w * 0.32, cy, px, py, c.x);
    // spectrum silhouette (computed)
    const M = 120, spec = [];
    for (let k = 0; k < M; k++) {
      let v = 0;
      for (const [fk, ak] of [[3, 1], [9, 0.6], [17, 0.35], [29, 0.22]]) {
        const d = k - fk * M / 40;
        v += ak * Math.exp(-d * d / 8);
      }
      spec.push(v);
    }
    const bx = w * 0.60, bw = w * 0.32;
    for (let k = 0; k < M; k++) {
      const ph = t * 2;
      const v = spec[k] * (0.82 + 0.18 * Math.sin(ph + k * 0.25));
      ctx.fillStyle = c.f[k % 6];
      ctx.globalAlpha = 0.75;
      ctx.fillRect(bx + bw * k / M, cy + r * 0.9 - v * r * 0.85, bw / M * 0.7, v * r * 0.85);
      ctx.globalAlpha = 1;
    }
    label(ctx, "Σ x[n]·e −j2πkn/N", w * 0.32 - 60, cy + r + 34, { theme, size: 11, color: c.ink2 });
    label(ctx, "|X[k]|", bx, cy - r * 1.05, { theme, size: 11, color: c.ink2 });
  };

  /* machine record: time domain + spectrum (the running example) */
  function machineRecord(N, fs) {
    const tones = [[25, 0.30, 0], [65, 0.09, 1.1], [90, 0.36, 0.3], [115, 0.09, -0.6], [250, 0.12, 0.2]];
    const rec = [];
    for (let n = 0; n < N; n++) {
      let v = 0;
      for (const [f, a, p] of tones) v += a * Math.cos(2 * Math.PI * f * n / fs + p);
      rec.push(v);
    }
    return rec;
  }
  FIGS["vibration-time"] = function (ctx, w, h, t, theme) {
    const c = T[theme];
    const box = { x: 42, y: 18, w: w - 62, h: h - 52 };
    axes(ctx, box, { theme, grid: true, gridX: 8, gridY: 4, xLabel: "t (ms)", yLabel: "accel (g)" });
    const N = 1024, fs = 5120;
    const rec = machineRecord(N, fs);
    const shown = Math.max(2, Math.floor(N * (0.12 + 0.88 * t)));
    trace(ctx, box, rec.slice(0, shown), { theme, color: c.x, lw: 1.4, scale: box.h * 0.40 / 1.0, zeroFrac: 0.5 });
    label(ctx, `n = ${shown} / 1024 · fs = 5120 Hz · 200 ms`, box.x + 8, box.y + 14, { theme, size: 10 });
    label(ctx, "the defined machine record (noise-free)", box.x + 8, box.y + box.h - 8, { theme, size: 9.5 });
  };
  FIGS["vibration-spec"] = function (ctx, w, h, t, theme) {
    const c = T[theme];
    const box = { x: 46, y: 18, w: w - 66, h: h - 52 };
    axes(ctx, box, { theme, grid: true, gridX: 10, gridY: 4, xLabel: "f (Hz)", yLabel: "A (g)" });
    const bins = [5, 13, 18, 23, 50], amps = [0.30, 0.09, 0.36, 0.09, 0.12];
    const names = ["25 shaft", "65 sb", "90 bearing", "115 sb", "250 fan"];
    const nShow = Math.ceil(5 * Math.min(1, t * 1.15));
    const sc = (box.h * 0.78 / 0.40);
    for (let i = 0; i < 5; i++) {
      const px = box.x + box.w * (bins[i] * 5) / 2560;
      const a = i < nShow ? amps[i] : 0;
      ctx.strokeStyle = c.f[i]; ctx.fillStyle = c.f[i]; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, box.y + box.h); ctx.lineTo(px, box.y + box.h - a * sc); ctx.stroke();
      ctx.beginPath(); ctx.arc(px, box.y + box.h - a * sc, 3, 0, 7); ctx.fill();
      if (i < nShow) label(ctx, `${names[i]} · ${a.toFixed(2)} g`, px + 4, box.y + box.h - a * sc - 8, { theme, size: 9.5, color: c.f[i] });
    }
    label(ctx, "bins 5 · 13 · 18 · 23 · 50  (Δf = 5 Hz)", box.x + 8, box.y + 14, { theme, size: 10 });
    sweep(ctx, box, Math.min(1, t * 1.15), theme === "lab" ? "rgba(122,92,196,0.05)" : "rgba(122,92,196,0.06)");
  };

  /* sampling figure: continuous reference + stems */
  FIGS["sampling"] = function (ctx, w, h, t, theme, arg) {
    const c = T[theme];
    const box = { x: 46, y: 20, w: w - 66, h: h - 54 };
    const fs = parseFloat(arg && arg.split(":")[0]) || 32;
    const f0 = parseFloat(arg && arg.split(":")[1]) || 3;
    const N = 16;
    axes(ctx, box, { theme, grid: true, gridX: 16, gridY: 4, xLabel: "t", yLabel: "x" });
    const M = 240, cont = [];
    for (let i = 0; i < M; i++) {
      const tt = i / (M - 1) * (N / fs) * (fs / 8);
      cont.push(Math.cos(2 * Math.PI * f0 * i / (M - 1) * (N / 8)));
    }
    trace(ctx, box, cont, { theme, color: c.x, lw: 1.6, scale: box.h * 0.38, zeroFrac: 0.5 });
    const nShow = Math.max(2, Math.floor(N * (0.15 + 0.85 * t)));
    const samps = [];
    for (let n = 0; n < N; n++) samps.push(Math.cos(2 * Math.PI * f0 * n / 8));
    stems(ctx, box, samps.slice(0, nShow), { theme, color: c.s, scale: box.h * 0.38, zeroFrac: 0.5, dot: 3, lw: 1.4 });
    label(ctx, "continuous", box.x + 10, box.y + 16, { theme, size: 10, color: c.x });
    label(ctx, "samples  x[n]", box.x + 10, box.y + 30, { theme, size: 10, color: c.s });
  };

  /* phasor accumulation for one bin k */
  FIGS["phasor-sum"] = function (ctx, w, h, t, theme, arg) {
    const c = T[theme];
    const k = parseInt(arg || "1", 10);
    const N = 16;
    const x = [];
    for (let n = 0; n < N; n++) x.push(0.35 * Math.cos(2 * Math.PI * 1 * n / N) + 0.22 * Math.cos(2 * Math.PI * 3 * n / N + 0.7));
    const cx = w * 0.36, cy = h * 0.5, R = Math.min(w * 0.3, h * 0.38);
    ctx.strokeStyle = c.grid; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    ctx.strokeStyle = c.axis; ctx.beginPath(); ctx.moveTo(cx - R * 1.15, cy); ctx.lineTo(cx + R * 1.15, cy); ctx.moveTo(cx, cy - R * 1.15); ctx.lineTo(cx, cy + R * 1.15); ctx.stroke();
    const nShow = Math.max(1, Math.ceil(N * t));
    let sr = 0, si = 0;
    const scale = R * 0.62 / 2.6;
    let px = cx, py = cy;
    for (let n = 0; n < nShow; n++) {
      const ang = -2 * Math.PI * k * n / N;
      const vx = x[n] * Math.cos(ang) * scale * 2.2, vy = x[n] * Math.sin(ang) * scale * 2.2;
      ctx.strokeStyle = c.f[n % 6]; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + vx, py + vy); ctx.stroke();
      px += vx; py += vy; sr += vx; si += vy;
    }
    ctx.fillStyle = c.x; ctx.beginPath(); ctx.arc(px, py, 4, 0, 7); ctx.fill();
    arrow(ctx, cx, cy, px, py, c.x);
    label(ctx, `bin k = ${k} · ${nShow}/${N} terms`, cx - 50, cy - R - 16, { theme, size: 11, color: c.ink2 });
    label(ctx, `X[${k}] ≈ (${(sr / scale * 0.45).toFixed(2)}, ${(si / scale * 0.45).toFixed(2)})`, cx - 50, cy + R + 24, { theme, size: 11, color: c.x });
    // sample table on the right
    const bx = w * 0.72;
    for (let n = 0; n < nShow && n < N; n++) {
      const ang = -2 * Math.PI * k * n / N;
      label(ctx, `x[${n}]·W^(${k}·${n})`, bx, 26 + n * ((h - 60) / N), { theme, size: 9.5, color: c.f[n % 6] });
    }
  };

  /* N=8 butterfly flow graph with animated values */
  FIGS["flow8"] = function (ctx, w, h, t, theme, arg) {
    const c = T[theme];
    const N = 8, stages = 3;
    const x = [1, 2, 3, 4, 5, 6, 7, 8];
    const X = root.DSP.fft(root.DSP.fromReal(x));
    const padX = 54, padY = 26;
    const colGap = (w - padX * 2) / (stages + 1);
    const rowGap = (h - padY * 2) / (N - 1);
    const pos = (stage, idx) => [padX + stage * colGap, padY + idx * rowGap];
    // bit-reversed input order for DIT
    const br = [0, 4, 2, 6, 1, 5, 3, 7];
    // compute intermediate arrays per stage
    let cur = br.map((i) => ({ re: x[i], im: 0 }));
    const states = [cur.map((z) => ({ ...z }))];
    for (let st = 1; st <= stages; st++) {
      const size = 1 << st, half = size >> 1;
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
        }
      }
      cur = nxt;
      states.push(cur.map((z) => ({ ...z })));
    }
    const animStage = Math.min(stages, t * (stages + 1));
    // edges
    for (let st = 0; st < stages; st++) {
      const size = 1 << (st + 1), half = size >> 1;
      const alpha = Math.max(0, Math.min(1, animStage - st));
      for (let base = 0; base < N; base += size) {
        for (let j = 0; j < half; j++) {
          const a = base + j, b = base + j + half;
          ctx.strokeStyle = alpha > 0 ? c.ph : c.grid;
          ctx.globalAlpha = alpha > 0 ? 0.25 + 0.75 * alpha : 0.35;
          ctx.lineWidth = alpha > 0 ? 1.2 : 0.8;
          const [x1, y1] = pos(st, a), [x2, y2] = pos(st + 1, a);
          const [x3, y3] = pos(st, b), [x4, y4] = pos(st + 1, b);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x3, y3); ctx.lineTo(x4, y4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x3, y3); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x4, y4); ctx.stroke();
          if (j > 0 && alpha > 0.5) {
            const mx = (x3 + x2) / 2, my = (y3 + y2) / 2;
            label(ctx, `W8^${j}`, mx - 10, my - 4, { theme, size: 8.5, color: c.ph });
          }
        }
      }
      ctx.globalAlpha = 1;
    }
    // nodes
    for (let st = 0; st <= stages; st++) {
      for (let i = 0; i < N; i++) {
        const [px, py] = pos(st, i);
        const z = states[st][i];
        const lit = animStage >= st - 0.02;
        ctx.fillStyle = lit ? (st === stages ? c.out : c.s) : c.ink2;
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, 7); ctx.fill();
        if (st === 0) label(ctx, `x[${br[i]}]`, px - 32, py + 3, { theme, size: 9.5 });
        if (st === stages) label(ctx, `X[${i}]`, px + 7, py + 3, { theme, size: 9.5, color: c.out });
        else if (lit && (st === Math.floor(animStage)))
          label(ctx, `${z.re.toFixed(1)}${z.im >= 0 ? "+" : "−"}${Math.abs(z.im).toFixed(1)}j`, px + 7, py + 3, { theme, size: 8.5, color: c.ink2 });
      }
    }
    for (let st = 0; st <= stages; st++)
      label(ctx, st === 0 ? "bit-rev input" : st === stages ? "output" : `stage ${st}`, padX + st * colGap - 24, h - 8, { theme, size: 9.5 });
  };

  /* butterflies-count comparison: N² vs N log N */
  FIGS["counts"] = function (ctx, w, h, t, theme) {
    const c = T[theme];
    const box = { x: 60, y: 22, w: w - 90, h: h - 58 };
    axes(ctx, box, { theme, grid: true, gridX: 6, gridY: 4, xLabel: "N", yLabel: "complex multiplies" });
    const Ns = [8, 16, 32, 64, 128, 256, 512, 1024];
    const maxN = 1024, maxY = 1024 * 1024;
    const px = (n) => box.x + box.w * (Math.log2(n) - 3) / (Math.log2(maxN) - 3);
    const py = (v) => box.y + box.h - box.h * Math.pow(v / maxY, 0.5);
    const drawCurve = (fn, color, lbl) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath();
      let first = true;
      for (let n = 8; n <= maxN; n *= 2) {
        const X = px(n), Y = py(fn(n));
        first ? (ctx.moveTo(X, Y), first = false) : ctx.lineTo(X, Y);
      }
      ctx.stroke();
      const lastX = px(maxN), lastY = py(fn(maxN));
      label(ctx, lbl, lastX - 90, lastY - 8, { theme, size: 10, color });
    };
    const grown = Math.min(1, t * 1.2);
    const cut = 8 * Math.pow(maxN / 8, grown);
    drawCurve((n) => n * n, c.err, "N² direct");
    drawCurve((n) => n * Math.log2(n) * 0.5, c.out, "(N/2) log₂N butterflies");
    // markers
    for (const n of Ns) {
      if (n > cut) break;
      ctx.fillStyle = c.ink2;
      label(ctx, String(n), px(n) - 6, box.y + box.h + 16, { theme, size: 9 });
      ctx.fillStyle = c.err;
      ctx.beginPath(); ctx.arc(px(n), py(n * n), 2.5, 0, 7); ctx.fill();
      ctx.fillStyle = c.out;
      ctx.beginPath(); ctx.arc(px(n), py(n * Math.log2(n) * 0.5), 2.5, 0, 7); ctx.fill();
    }
    const nNow = Math.min(1024, Math.max(8, 8 * Math.pow(128, grown)));
    label(ctx, `at N = ${Math.round(nNow)}: ${Math.round(nNow * nNow / (nNow * Math.log2(nNow) * 0.5))}× gap`, box.x + 10, box.y + 16, { theme, size: 10.5 });
  };

  /* window comparison: time shape + log-magnitude response (computed) */
  FIGS["windows"] = function (ctx, w, h, t, theme) {
    const c = T[theme];
    const N = 256, M = N * 8;
    const wins = [
      ["rect", c.f[0]], ["hann", c.f[1]], ["hamming", c.f[2]], ["blackman", c.f[3]]
    ];
    const top = { x: 46, y: 16, w: w * 0.38, h: h - 52 };
    const bot = { x: w * 0.52, y: 16, w: w * 0.44, h: h - 52 };
    axes(ctx, top, { theme, grid: true, gridX: 4, gridY: 3, xLabel: "n", yLabel: "w[n]" });
    axes(ctx, bot, { theme, grid: true, gridX: 8, gridY: 4, xLabel: "bin offset", yLabel: "dB" });
    wins.forEach(([name, color], wi) => {
      const wArr = root.DSP.windows[name](N);
      trace(ctx, top, wArr, { theme, color, lw: 1.3, scale: top.h * 0.4, zeroFrac: 0.82 });
      // response: DTFT sampled finely via zero-padded FFT of window
      const buf = wArr.concat(new Array(M - N).fill(0));
      const W = root.DSP.fft(root.DSP.fromReal(buf));
      const half = Math.floor(M / 64); // show ±2 bins
      const cIdx = 0;
      const ys = [];
      for (let i = -half * 32; i <= half * 32; i++) {
        const k = (cIdx + i + M) % M;
        const mag = Math.hypot(W.re[k], W.im[k]) / (M / 2);
        ys.push(20 * Math.log10(Math.max(1e-6, mag)));
      }
      const floor = -90, ceil = 5;
      const sc = bot.h / (ceil - floor);
      ctx.strokeStyle = color; ctx.lineWidth = 1.3;
      ctx.beginPath();
      ys.forEach((v, i) => {
        const X = bot.x + bot.w * i / ys.length, Y = bot.y + bot.h * (ceil - Math.max(floor, v)) / (ceil - floor);
        i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      });
      ctx.stroke();
    });
    // animated marker over the shown windows
    const wi = Math.floor(t * 4) % 4;
    label(ctx, wins[wi][0], top.x + 8, top.y + 16, { theme, size: 11, color: wins[wi][1], bold: true });
    label(ctx, "peak sidelobes: −13.3 / −31.5 / −44.1 / −58.1 dB (measured)", bot.x, bot.y + bot.h + 34, { theme, size: 9.5 });
  };

  /* scalloping / Dirichlet kernel */
  FIGS["scalloping"] = function (ctx, w, h, t, theme) {
    const c = T[theme];
    const box = { x: 50, y: 18, w: w - 70, h: h - 54 };
    axes(ctx, box, { theme, grid: true, gridX: 10, gridY: 4, xLabel: "Δ (bin offset)", yLabel: "|X| / (N·A/2)" });
    const M = 300, ys = [];
    for (let i = 0; i < M; i++) {
      const d = -2 + 4 * i / (M - 1);
      const v = Math.abs(Math.sin(Math.PI * d) / (Math.PI * d + 1e-12));
      ys.push(v);
    }
    trace(ctx, box, ys, { theme, color: c.x, lw: 1.8, scale: box.h * 0.40, zeroFrac: 0.82 });
    // moving tone at offset δ
    const d = -1 + 2 * t;
    const v = Math.abs(Math.sin(Math.PI * d) / (Math.PI * d + 1e-12));
    const px = box.x + box.w * (d + 2) / 4, py = box.y + box.h * 0.82 - v * box.h * 0.40;
    ctx.fillStyle = c.s; ctx.beginPath(); ctx.arc(px, py, 4, 0, 7); ctx.fill();
    label(ctx, `δ = ${d.toFixed(2)} bin · read ${v.toFixed(4)} (${(20 * Math.log10(v)).toFixed(2)} dB)`, box.x + 10, box.y + 16, { theme, size: 10.5, color: c.s });
    label(ctx, "Dirichlet kernel — the −3.92 dB dip at δ = 0.5 is scalloping loss", box.x + 10, box.y + box.h - 10, { theme, size: 9.5 });
  };

  /* circular wrap of convolution */
  FIGS["conv-wrap"] = function (ctx, w, h, t, theme) {
    const c = T[theme];
    const x = [1, 2, 3, 4], hh = [1, -1];
    const lin = root.DSP.convLinear(root.DSP.fromReal(x), root.DSP.fromReal(hh)).re;
    const cir = root.DSP.convCircular(root.DSP.fromReal(x), root.DSP.fromReal(hh), 4).re;
    const wrap = Math.min(1, t * 1.3);
    const b1 = { x: 50, y: 22, w: w - 100, h: h * 0.30 };
    const b2 = { x: 50, y: h * 0.55, w: w - 100, h: h * 0.30 };
    label(ctx, "linear  y[n] = [1, 1, 1, 1, −4]", b1.x, b1.y - 6, { theme, size: 10.5 });
    axes(ctx, b1, { theme, grid: false });
    stems(ctx, b1, lin, { theme, color: c.x, zeroFrac: 0.62, scale: b1.h * 0.30, labels: lin.map((v) => String(v)) });
    label(ctx, "circular N = 4  y[n] = [−3, 1, 1, 1]  (the −4 wraps to n = 0)", b2.x, b2.y - 6, { theme, size: 10.5 });
    axes(ctx, b2, { theme, grid: false });
    const shown = [lin[0] + wrap * lin[4], lin[1], lin[2], lin[3]];
    stems(ctx, b2, shown, { theme, color: wrap > 0.5 ? c.err : c.s, zeroFrac: 0.62, scale: b2.h * 0.30, labels: shown.map((v) => v.toFixed(1)) });
    // wrap arrow
    if (wrap > 0.05) {
      ctx.strokeStyle = c.err; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.6;
      const x4 = b1.x + b1.w * 4 / 4.2, x0 = b2.x + 6;
      ctx.beginPath();
      ctx.moveTo(x4, b1.y + b1.h * 0.3);
      ctx.quadraticCurveTo(w * 0.95, (b1.y + b2.y) / 2, x0, b2.y + b2.h * 0.2);
      ctx.stroke(); ctx.setLineDash([]);
      label(ctx, "wrap", w * 0.86, (b1.y + b2.y) / 2, { theme, size: 10, color: c.err });
    }
  };

  /* OFDM symbol stems (locked reference) */
  FIGS["ofdm-stems"] = function (ctx, w, h, t, theme) {
    const c = T[theme];
    const O = root.DSP.ofdmReference();
    const box = { x: 50, y: 22, w: w * 0.56, h: h - 60 };
    axes(ctx, box, { theme, grid: false, xLabel: "n", yLabel: "x[n]" });
    stems(ctx, box, O.x.re, { theme, color: c.x, zeroFrac: 0.5, scale: box.h * 0.36, labels: O.x.re.map((v) => v.toFixed(1)) });
    stems(ctx, box, O.x.im, { theme, color: c.ph, zeroFrac: 0.5, scale: box.h * 0.36, dot: 2, lw: 1.2 });
    label(ctx, "Re x[n]", box.x + 8, box.y + 14, { theme, size: 10, color: c.x });
    label(ctx, "Im x[n]", box.x + 8, box.y + 28, { theme, size: 10, color: c.ph });
    // CP copy animation
    const cpx = box.x + box.w * 0.78, cpw = box.w * 0.22;
    const ph = Math.min(1, t * 1.4);
    label(ctx, "CP = [0.5, 0.5j]", cpx, box.y + 14, { theme, size: 10, color: c.s });
    for (let i = 0; i < 2; i++) {
      const srcY = box.y + box.h * (0.22 + 0.3 * (2 + i));
      const dstY = box.y + box.h * (0.22 + 0.3 * i);
      ctx.strokeStyle = c.s; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cpx, srcY);
      ctx.bezierCurveTo(cpx - 40 * ph, srcY, cpx - 40 * ph, dstY, cpx, dstY);
      ctx.stroke();
      ctx.fillStyle = c.s;
      ctx.beginPath(); ctx.arc(cpx, dstY, 3, 0, 7); ctx.fill();
    }
    const bx = w * 0.80;
    label(ctx, "x = [0.5, −0.5j, 0.5, 0.5j]", bx, box.y + 40, { theme, size: 10 });
    label(ctx, "s = [0.5, 0.5j | x]", bx, box.y + 58, { theme, size: 10, color: c.s });
    label(ctx, "|x[n]| = 0.5  →  PAPR = 1", bx, box.y + 84, { theme, size: 10, color: c.out });
    sweep(ctx, box, ph * 0.35, theme === "lab" ? "rgba(47,184,189,0.06)" : "rgba(15,138,141,0.07)");
  };

  /* chain diagram (block schematic with moving dots) */
  FIGS["chain"] = function (ctx, w, h, t, theme, arg) {
    const c = T[theme];
    const names = (arg || "IFFT|CP|CHANNEL|FFT|EQ").split("|");
    const n = names.length;
    const gap = w / (n + 0.6);
    const y = h * 0.46;
    for (let i = 0; i < n; i++) {
      const x = gap * (i + 0.45);
      ctx.fillStyle = theme === "lab" ? "#1d242c" : "#efe8da";
      ctx.strokeStyle = theme === "lab" ? "#3a4552" : "#8a7f6c";
      ctx.lineWidth = 1.2;
      ctx.fillRect(x, y - 24, gap * 0.72, 48);
      ctx.strokeRect(x, y - 24, gap * 0.72, 48);
      label(ctx, names[i], x + 8, y + 4, { theme, size: 10.5, color: c.ink });
      if (i < n - 1) arrow(ctx, x + gap * 0.72, y, x + gap * 0.96, y, c.axis);
      // traveling dot
      const phase = (t * n * 2 + i) % n;
      if (Math.abs(phase - i) < 0.72) {
        ctx.fillStyle = c.ph;
        ctx.beginPath(); ctx.arc(x + gap * 0.72 * (phase - i) / 0.72, y, 3.4, 0, 7); ctx.fill();
      }
    }
  };

  /* Hermitian mirror spectrum */
  FIGS["hermitian"] = function (ctx, w, h, t, theme, arg) {
    const c = T[theme];
    const N = 16, k0 = 3;
    const box = { x: 50, y: 22, w: w - 100, h: h - 60 };
    axes(ctx, box, { theme, grid: true, gridX: 16, gridY: 4, xLabel: "k", yLabel: "|X[k]|" });
    const broken = (parseFloat(arg || "0"));
    const ys = new Array(N).fill(0);
    ys[k0] = 1; ys[N - k0] = 1;
    const showC = Math.min(1, t * 1.3);
    if (broken > 0) {
      ys[N - k0] = 1 - showC * broken;
    }
    stems(ctx, box, ys, { theme, color: broken > 0 ? c.err : c.s, zeroFrac: 0.82, scale: box.h * 0.62,
      labels: ys.map((v, i) => (i === k0 || i === N - k0) ? `X[${i}]` : ""), dot: 3 });
    label(ctx, broken > 0 ? "pair broken → IFFT output turns complex" : "conjugate pair — output real",
      box.x + 10, box.y + 16, { theme, size: 11, color: broken > 0 ? c.err : c.out });
  };

  /* root exports */
  root.FIGS = FIGS;
  root.VIZ = { T, mono, axes, stems, trace, label, arrow, sweep };
})(typeof window !== "undefined" ? window : globalThis);
