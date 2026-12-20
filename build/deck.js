/* ============================================================
   DECK ENGINE — controller, math, notes, editing, figures
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- KaTeX rendering ---------------- */
  function renderMath() {
    if (typeof katex === "undefined") return;
    document.querySelectorAll(".m").forEach(function (el) {
      try { katex.render(el.textContent, el, { throwOnError: false, displayMode: false }); }
      catch (e) { el.classList.add("katex-error"); }
    });
    document.querySelectorAll(".mb").forEach(function (el) {
      try { katex.render(el.textContent, el, { throwOnError: false, displayMode: true }); }
      catch (e) { el.classList.add("katex-error"); }
    });
  }

  /* ---------------- SVG helpers ---------------- */
  var NS = "http://www.w3.org/2000/svg";
  function E(tag, attrs, parent) {
    var el = document.createElementNS(NS, tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  function clear(svg) { while (svg.firstChild) svg.removeChild(svg.firstChild); }
  function txt(p, x, y, s, attrs) {
    var a = Object.assign({ x: x, y: y, "font-size": 15, fill: "#55606b" }, attrs || {});
    var t = E("text", a, p); t.textContent = s; return t;
  }
  function poly(p, pts, attrs) {
    var d = pts.map(function (q, i) { return (i ? "L" : "M") + q[0].toFixed(2) + " " + q[1].toFixed(2); }).join(" ");
    return E("path", Object.assign({ d: d, fill: "none" }, attrs || {}), p);
  }
  var C = {
    ink: "#242a30", ink2: "#55606b", ink3: "#8a939c", line: "#d9d1be",
    accent: "#1f4a6d", ox: "#8c3a24", teal: "#2e6259", gold: "#97762c",
    grid: "rgba(31,74,109,0.14)", plotBg: "transparent"
  };
  function deckAccent() {
    return document.body.getAttribute("data-deck") === "ifft" ? "#1c5a52" : "#1f4a6d";
  }

  /* axes frame: data -> pixel mapping */
  function frame(svg, opt) {
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    var m = Object.assign({ l: 62, r: 18, t: 18, b: 42 }, opt.margin || {});
    var f = {
      W: W, H: H, m: m,
      x0: m.l, x1: W - m.r, y0: H - m.b, y1: m.t,
      xd: opt.x, yd: opt.y
    };
    f.px = function (x) { return f.x0 + (x - f.xd[0]) / (f.xd[1] - f.xd[0]) * (f.x1 - f.x0); };
    f.py = function (y) { return f.y0 + (y - f.yd[0]) / (f.yd[1] - f.yd[0]) * (f.y1 - f.y0); };
    return f;
  }
  function axes(svg, f, opt) {
    opt = opt || {};
    var g = E("g", {}, svg);
    (opt.xticks || []).forEach(function (t) {
      var x = f.px(t.v);
      if (opt.grid !== false) E("line", { x1: x, y1: f.y1, x2: x, y2: f.y0, stroke: C.grid, "stroke-width": 1 }, g);
      txt(g, x, f.y0 + 22, t.l, { "text-anchor": "middle", "font-size": t.fs || 14, fill: C.ink2 });
    });
    (opt.yticks || []).forEach(function (t) {
      var y = f.py(t.v);
      if (opt.grid !== false) E("line", { x1: f.x0, y1: y, x2: f.x1, y2: y, stroke: C.grid, "stroke-width": 1 }, g);
      txt(g, f.x0 - 8, y + 5, t.l, { "text-anchor": "end", "font-size": t.fs || 14, fill: C.ink2 });
    });
    E("line", { x1: f.x0, y1: f.y0, x2: f.x1, y2: f.y0, stroke: C.ink2, "stroke-width": 1.6 }, g);
    E("line", { x1: f.x0, y1: f.y1, x2: f.x0, y2: f.y0, stroke: C.ink2, "stroke-width": 1.6 }, g);
    if (opt.xlabel) txt(g, (f.x0 + f.x1) / 2, f.H - 6, opt.xlabel, { "text-anchor": "middle", "font-size": 15, fill: C.ink });
    if (opt.ylabel) txt(g, 14, (f.y1 + f.y0) / 2, opt.ylabel, { "text-anchor": "middle", "font-size": 15, fill: C.ink, transform: "rotate(-90 14 " + ((f.y1 + f.y0) / 2) + ")" });
    return g;
  }
  function stems(g, f, xs, ys, opt) {
    opt = opt || {};
    var col = opt.color || deckAccent();
    ys.forEach(function (y, i) {
      var X = f.px(xs[i]), Y = f.py(y), Y0 = f.py(opt.base !== undefined ? opt.base : f.yd[0]);
      E("line", { x1: X, y1: Y0, x2: X, y2: Y, stroke: col, "stroke-width": opt.w || 2.2, opacity: opt.op || 1 }, g);
      E("circle", { cx: X, cy: Y, r: opt.r || 3.6, fill: opt.hollow ? "#fcfaf4" : col, stroke: col, "stroke-width": 1.6 }, g);
    });
  }

  /* deterministic pseudo-noise */
  function prng(seed) {
    var s = seed || 42;
    return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 * 2 - 1; };
  }

  /* ---------------- flow graph (radix-2 DIT / DIF) ---------------- */
  function drawFlow(svg, mode) {
    clear(svg);
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    var rows = 8, g = E("g", {}, svg);
    var yRow = function (i) { return 42 + i * ((H - 110) / 7); };
    var xs = [W * 0.135, W * 0.39, W * 0.645, W * 0.855];
    var pairsByStage = mode === "dif"
      ? [[[0, 4], [1, 5], [2, 6], [3, 7]], [[0, 2], [1, 3], [4, 6], [5, 7]], [[0, 1], [2, 3], [4, 5], [6, 7]]]
      : [[[0, 1], [2, 3], [4, 5], [6, 7]], [[0, 2], [1, 3], [4, 6], [5, 7]], [[0, 4], [1, 5], [2, 6], [3, 7]]];
    var twExp = mode === "dif"
      ? [[0, 1, 2, 3], [0, 2, 0, 2], [null, null, null, null]]
      : [[null, null, null, null], [0, 2, 0, 2], [0, 1, 2, 3]];
    var twLabel = ["1", "W_8^{1}", "-j", "W_8^{3}"];
    function labelFor(exp, stage, idx) {
      if (exp === null || exp === undefined) return "";
      if (stage === 1 && (exp === 0)) return "";
      if (exp === 0) return "";
      if (exp === 2) return "−j";
      return "W₈" + (exp === 1 ? "¹" : exp === 3 ? "³" : "");
    }
    for (var s = 0; s < 3; s++) {
      pairsByStage[s].forEach(function (pr, pi) {
        var a = pr[0], b = pr[1];
        var xL = xs[s], xR = xs[s + 1], yA = yRow(a), yB = yRow(b);
        // a-top straight & diagonal, b-bottom straight & diagonal
        poly(g, [[xL, yA], [xR, yA]], { stroke: C.ink2, "stroke-width": 1.7 });
        poly(g, [[xL, yA], [xR, yB]], { stroke: C.ink2, "stroke-width": 1.7 });
        poly(g, [[xL, yB], [xR, yB]], { stroke: C.ink2, "stroke-width": 1.7 });
        poly(g, [[xL, yB], [xR, yA]], { stroke: C.ink2, "stroke-width": 1.7 });
        var exp = twExp[s][pi];
        // DIT: twiddle on lower input leg (before junction); DIF: on lower output leg (after subtract)
        if (exp !== null && exp !== undefined) {
          var lab = labelFor(exp, s, pi);
          if (lab) {
            var tx, ty;
            if (mode === "dif") { tx = xL + (xR - xL) * 0.72; ty = yB - (yB - yA) * 0.28; }
            else { tx = xL + (xR - xL) * 0.26; ty = yB - (yB - yA) * 0.26; }
            E("rect", { x: tx - 26, y: ty - 15, width: 52, height: 22, rx: 4, fill: "#fcfaf4", stroke: C.ox, "stroke-width": 1 }, g);
            txt(g, tx, ty + 1, lab, { "text-anchor": "middle", "font-size": 15, fill: C.ox, "font-weight": 600 });
          }
        }
        // +/− at outputs
        txt(g, xR - 16, yA - 8, "+", { "text-anchor": "middle", "font-size": 17, fill: deckAccent(), "font-weight": 700 });
        txt(g, xR - 16, yB + 22, "−", { "text-anchor": "middle", "font-size": 17, fill: C.ox, "font-weight": 700 });
      });
      // stage column nodes
      for (var i = 0; i < rows; i++) E("circle", { cx: xs[s + 1], cy: yRow(i), r: 3.2, fill: C.ink }, g);
    }
    for (var j = 0; j < rows; j++) E("circle", { cx: xs[0], cy: yRow(j), r: 3.2, fill: C.ink }, g);
    // labels
    var inLab = mode === "dif" ? ["x[0]", "x[1]", "x[2]", "x[3]", "x[4]", "x[5]", "x[6]", "x[7]"]
      : ["x[0]", "x[4]", "x[2]", "x[6]", "x[1]", "x[5]", "x[3]", "x[7]"];
    var outLab = mode === "dif" ? ["X[0]", "X[4]", "X[2]", "X[6]", "X[1]", "X[5]", "X[3]", "X[7]"]
      : ["X[0]", "X[1]", "X[2]", "X[3]", "X[4]", "X[5]", "X[6]", "X[7]"];
    for (var k = 0; k < rows; k++) {
      txt(g, xs[0] - 14, yRow(k) + 5, inLab[k], { "text-anchor": "end", "font-size": 16, fill: C.ink, "font-weight": 600 });
      txt(g, xs[3] + 14, yRow(k) + 5, outLab[k], { "text-anchor": "start", "font-size": 16, fill: deckAccent(), "font-weight": 600 });
    }
    ["stage 1 · 2-point", "stage 2 · 4-point", "stage 3 · 8-point"].forEach(function (sname, si) {
      txt(g, (xs[si] + xs[si + 1]) / 2, H - 10, sname, { "text-anchor": "middle", "font-size": 15, fill: C.ink2 });
    });
    txt(g, 12, 22, mode === "dif" ? "natural in" : "bit-reversed in", { "text-anchor": "start", "font-size": 15, fill: C.ink3 });
    txt(g, W - 12, 22, mode === "dif" ? "bit-reversed out" : "natural out", { "text-anchor": "end", "font-size": 15, fill: C.ink3 });
  }

  /* ---------------- PLOT LIBRARY ---------------- */
  var PLOTS = {};

  PLOTS["vibration-time"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [0, 0.2], y: [-1.2, 1.2] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 0.05, l: "50" }, { v: 0.1, l: "100" }, { v: 0.15, l: "150" }, { v: 0.2, l: "200" }],
      yticks: [{ v: -1, l: "−1" }, { v: 0, l: "0" }, { v: 1, l: "1" }],
      xlabel: "t  [ms]", ylabel: "a  [g]"
    });
    var pts = [];
    for (var i = 0; i <= 1200; i++) {
      var t = i / 1200 * 0.2;
      var y = 0.30 * Math.cos(2 * Math.PI * 25 * t) + 0.09 * Math.cos(2 * Math.PI * 65 * t + 1.1)
        + 0.36 * Math.cos(2 * Math.PI * 90 * t + 0.3) + 0.09 * Math.cos(2 * Math.PI * 115 * t - 0.6)
        + 0.12 * Math.cos(2 * Math.PI * 250 * t + 0.2);
      pts.push([f.px(t), f.py(y)]);
    }
    poly(svg, pts, { stroke: deckAccent(), "stroke-width": 1.3, opacity: 0.9 });
    txt(svg, f.x0 + 14, f.y1 + 22, "1024 samples · 5 120 Hz · 200 ms · the defined record", { "font-size": 15, fill: C.ink2 });
  };

  PLOTS["vibration-spec"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [0, 300], y: [0, 0.45] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 90, l: "90" }, { v: 180, l: "180" }, { v: 270, l: "270" }],
      yticks: [{ v: 0, l: "0" }, { v: 0.2, l: "0.2" }, { v: 0.4, l: "0.4" }],
      xlabel: "f  [Hz]", ylabel: "A = 2|X[k]|/N  [g]"
    });
    var xs = [25, 65, 90, 115, 250], ys = [0.30, 0.09, 0.36, 0.09, 0.12];
    stems(svg, f, xs, ys, { color: deckAccent(), w: 2.6 });
    txt(svg, f.px(90), f.py(0.36) - 12, "0.36 g", { "text-anchor": "middle", "font-size": 15, fill: C.ox, "font-weight": 700 });
    txt(svg, f.px(25), f.py(0.30) - 12, "0.30", { "text-anchor": "middle", "font-size": 14, fill: C.ink2 });
    txt(svg, f.px(65), f.py(0.09) - 12, "0.09", { "text-anchor": "middle", "font-size": 14, fill: C.ink2 });
    txt(svg, f.px(115), f.py(0.09) - 12, "0.09", { "text-anchor": "middle", "font-size": 14, fill: C.ink2 });
    txt(svg, f.px(250), f.py(0.12) - 12, "0.12", { "text-anchor": "middle", "font-size": 14, fill: C.ink2 });
  };

  PLOTS["comb-spec"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [0, 1800], y: [0, 1] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 500, l: "500" }, { v: 1000, l: "1 000" }, { v: 1500, l: "1 500" }],
      yticks: [{ v: 0, l: "0" }, { v: 1, l: "1" }],
      xlabel: "f  [Hz]", ylabel: "rel. amplitude"
    });
    var env = function (fr) {
      return 0.72 * Math.exp(-Math.pow((fr - 250) / 190, 2)) + 0.86 * Math.exp(-Math.pow((fr - 1000) / 260, 2)) + 0.12;
    };
    var pts = [];
    for (var fr = 0; fr <= 1800; fr += 12) pts.push([f.px(fr), f.py(env(fr))]);
    poly(svg, pts, { stroke: C.gold, "stroke-width": 2, "stroke-dasharray": "7 5" });
    for (var k = 1; k <= 14; k++) {
      var fq = k * 125, a = env(fq) * 0.92;
      E("line", { x1: f.px(fq), y1: f.py(0), x2: f.px(fq), y2: f.py(a), stroke: deckAccent(), "stroke-width": 2.2 }, svg);
      E("circle", { cx: f.px(fq), cy: f.py(a), r: 3.2, fill: deckAccent() }, svg);
    }
    txt(svg, f.px(250), f.py(0.86), "formant 1", { "text-anchor": "middle", "font-size": 15, fill: C.gold, "font-weight": 700 });
    txt(svg, f.px(1000), f.py(0.98) + 14, "formant 2", { "text-anchor": "middle", "font-size": 15, fill: C.gold, "font-weight": 700 });
    txt(svg, f.px(125), f.py(0.12) - 10, "125 Hz", { "text-anchor": "middle", "font-size": 14, fill: C.ink2 });
    txt(svg, f.px(250), f.py(0.12) - 10, "250", { "text-anchor": "middle", "font-size": 14, fill: C.ink2 });
    txt(svg, f.px(375), f.py(0.12) - 10, "375", { "text-anchor": "middle", "font-size": 14, fill: C.ink2 });
    txt(svg, f.px(500), f.py(0.12) - 10, "500", { "text-anchor": "middle", "font-size": 14, fill: C.ink2 });
  };

  PLOTS["aliasing"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [0, 0.012], y: [-1.3, 1.3] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 0.004, l: "4" }, { v: 0.008, l: "8" }, { v: 0.012, l: "12" }],
      yticks: [{ v: -1, l: "−1" }, { v: 0, l: "0" }, { v: 1, l: "1" }],
      xlabel: "t  [ms]", ylabel: "x"
    });
    var pts1 = [], pts2 = [], i, t;
    for (i = 0; i <= 900; i++) {
      t = i / 900 * 0.012;
      pts1.push([f.px(t), f.py(Math.cos(2 * Math.PI * 100 * t))]);
      pts2.push([f.px(t), f.py(Math.cos(2 * Math.PI * 900 * t))]);
    }
    poly(svg, pts1, { stroke: deckAccent(), "stroke-width": 2 });
    poly(svg, pts2, { stroke: C.ox, "stroke-width": 1.6, "stroke-dasharray": "6 4", opacity: 0.85 });
    for (i = 0; i <= 12; i++) {
      t = i * 0.001;
      var yv = Math.cos(2 * Math.PI * 100 * t);
      E("circle", { cx: f.px(t), cy: f.py(yv), r: 4.6, fill: "#fcfaf4", stroke: C.ink, "stroke-width": 2 }, svg);
    }
    txt(svg, f.x0 + 16, f.y1 + 24, "solid: 100 Hz   dashed: 900 Hz   rings: f_s = 1 000 Hz samples", { "font-size": 15, fill: C.ink2 });
  };

  PLOTS["roots8"] = function (svg) {
    clear(svg);
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    var cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.36;
    var g = E("g", {}, svg);
    E("circle", { cx: cx, cy: cy, r: R, fill: "none", stroke: C.ink3, "stroke-width": 1.6, "stroke-dasharray": "5 5" }, g);
    E("line", { x1: cx - R * 1.25, y1: cy, x2: cx + R * 1.25, y2: cy, stroke: C.ink3, "stroke-width": 1 }, g);
    E("line", { x1: cx, y1: cy - R * 1.25, x2: cx, y2: cy + R * 1.25, stroke: C.ink3, "stroke-width": 1 }, g);
    var names = ["1", "W₈¹", "−j", "W₈³", "−1", "W₈⁵", "j", "W₈⁷"];
    for (var k = 0; k < 8; k++) {
      var ang = -2 * Math.PI * k / 8;
      var x = cx + R * Math.cos(ang), y = cy + R * Math.sin(ang);
      var trivial = (k % 2 === 0);
      var col = trivial ? C.ox : deckAccent();
      poly(g, [[cx, cy], [x, y]], { stroke: col, "stroke-width": trivial ? 2.6 : 1.8, opacity: trivial ? 1 : 0.75 });
      E("circle", { cx: x, cy: y, r: 6, fill: col }, g);
      var lx = cx + R * 1.18 * Math.cos(ang), ly = cy + R * 1.18 * Math.sin(ang) + 6;
      txt(g, lx, ly, names[k], { "text-anchor": "middle", "font-size": 19, fill: col, "font-weight": 700 });
    }
    E("circle", { cx: cx, cy: cy, r: 3.5, fill: C.ink }, g);
    txt(g, cx + R * 1.34, cy - 10, "Re", { "font-size": 15, fill: C.ink2 });
    txt(g, cx + 10, cy - R * 1.34, "Im", { "font-size": 15, fill: C.ink2 });
    txt(g, 16, H - 14, "heavy rays: ±1, ±j — no real multiplications", { "font-size": 15, fill: C.ink2 });
  };

  PLOTS["logcost"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [1.04, 4.9], y: [1.4, 7.4] });
    axes(svg, f, {
      xticks: [{ v: 1.301, l: "20" }, { v: 2, l: "100" }, { v: 3, l: "1 000" }, { v: 4, l: "10 000" }, { v: 4.813, l: "65 536" }],
      yticks: [{ v: 2, l: "10²" }, { v: 3, l: "10³" }, { v: 4, l: "10⁴" }, { v: 5, l: "10⁵" }, { v: 6, l: "10⁶" }, { v: 7, l: "10⁷" }],
      xlabel: "N   (log scale)", ylabel: "operations (log scale)"
    });
    function curve(fn, col, dash) {
      var pts = [];
      for (var lg = 1.04; lg <= 4.813; lg += 0.02) {
        var N = Math.pow(10, lg), v = fn(N);
        pts.push([f.px(lg), f.py(Math.log(v) / Math.LN10)]);
      }
      poly(svg, pts, { stroke: col, "stroke-width": 2.8, "stroke-dasharray": dash || "" });
    }
    curve(function (N) { return N * N; }, C.ox);
    curve(function (N) { return (N / 2) * Math.log(N) / Math.LN10 * 2; }, deckAccent());
    var xa = f.px(3.2), ya = f.py(6.0);
    txt(svg, xa + 16, ya, "N²   direct DFT", { "font-size": 16, fill: C.ox, "font-weight": 700 });
    txt(svg, f.px(3.0), f.py(3.6), "(N/2) log₂ N   radix-2 FFT", { "font-size": 16, fill: deckAccent(), "font-weight": 700 });
    // marker at N = 1024
    E("line", { x1: f.px(3.01), y1: f.y1, x2: f.px(3.01), y2: f.y0, stroke: C.gold, "stroke-width": 1.4, "stroke-dasharray": "6 5" }, svg);
    txt(svg, f.px(3.01) + 8, f.y1 + 22, "N = 1 024", { "font-size": 15, fill: C.gold, "font-weight": 700 });
  };

  PLOTS["leakage"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [0, 12], y: [0, 1.08] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 2, l: "2" }, { v: 4, l: "4" }, { v: 5, l: "5" }, { v: 6, l: "6" }, { v: 8, l: "8" }, { v: 10, l: "10" }, { v: 12, l: "12" }],
      yticks: [{ v: 0, l: "0" }, { v: 0.5, l: "0.5" }, { v: 1, l: "1" }],
      xlabel: "bin index k", ylabel: "|W(f)|  (normalised)"
    });
    function dirichlet(x) {
      var num = Math.sin(Math.PI * x), den = Math.sin(Math.PI * x / 1024);
      if (Math.abs(x) < 1e-9) return 1;
      if (Math.abs(den) < 1e-9) return 1024 / 1024;
      return Math.abs(num / (1024 * den));
    }
    var pts = [];
    for (var x = 0; x <= 12; x += 0.01) pts.push([f.px(x), f.py(dirichlet(x - 5.5))]);
    poly(svg, pts, { stroke: deckAccent(), "stroke-width": 2.4 });
    // stems at integer bins
    for (var k = 0; k <= 12; k++) {
      var v = dirichlet(k - 5.5);
      E("line", { x1: f.px(k), y1: f.py(0), x2: f.px(k), y2: f.py(v), stroke: C.ox, "stroke-width": 2.2, opacity: 0.85 }, svg);
      E("circle", { cx: f.px(k), cy: f.py(v), r: 3.2, fill: C.ox }, svg);
    }
    E("line", { x1: f.px(5.5), y1: f.py(0), x2: f.px(5.5), y2: f.py(1), stroke: C.gold, "stroke-width": 1.6, "stroke-dasharray": "6 4" }, svg);
    txt(svg, f.px(5.5) + 10, f.py(1) + 26, "tone at bin 5.5", { "font-size": 15, fill: C.gold, "font-weight": 700 });
    txt(svg, f.px(5) - 12, f.py(0.6366) - 12, "0.637", { "text-anchor": "end", "font-size": 15, fill: C.ox, "font-weight": 700 });
    txt(svg, f.px(6) + 12, f.py(0.6366) - 12, "0.637", { "font-size": 15, fill: C.ox, "font-weight": 700 });
    txt(svg, f.x0 + 12, f.y1 + 20, "rectangular window · N = 1 024 · offset Δ = 0.5 bin", { "font-size": 15, fill: C.ink2 });
  };

  PLOTS["scalloping"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [0, 0.5], y: [0, 1.1] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 0.25, l: "0.25" }, { v: 0.5, l: "0.5" }],
      yticks: [{ v: 0, l: "0" }, { v: 0.5, l: "0.5" }, { v: 1, l: "1" }],
      xlabel: "Δ  [bins off the nearest bin centre]", ylabel: "|sinc Δ|"
    });
    var pts = [];
    for (var x = 0; x <= 0.5; x += 0.002) pts.push([f.px(x), f.py(Math.abs(Math.sin(Math.PI * x) / (Math.PI * x) || 1))]);
    poly(svg, pts, { stroke: deckAccent(), "stroke-width": 3 });
    [[0.25, 0.9003, "0.9003  (−0.91 dB)"], [0.5, 0.6366, "0.6366  (−3.92 dB)"]].forEach(function (p) {
      E("line", { x1: f.px(p[0]), y1: f.py(0), x2: f.px(p[0]), y2: f.py(p[1]), stroke: C.ox, "stroke-width": 1.6, "stroke-dasharray": "5 4" }, svg);
      E("line", { x1: f.x0, y1: f.py(p[1]), x2: f.px(p[0]), y2: f.py(p[1]), stroke: C.ox, "stroke-width": 1.6, "stroke-dasharray": "5 4" }, svg);
      E("circle", { cx: f.px(p[0]), cy: f.py(p[1]), r: 5, fill: C.ox }, svg);
      txt(svg, f.px(p[0]) + (p[0] > 0.4 ? -10 : 12), f.py(p[1]) - 12, p[2], { "text-anchor": p[0] > 0.4 ? "end" : "start", "font-size": 16, fill: C.ox, "font-weight": 700 });
    });
  };

  PLOTS["windows"] = function (svg) {
    clear(svg);
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    var mid = W / 2 + 20;
    // left: time shapes
    var fl = frame(svg, { x: [0, 1], y: [-0.06, 1.1], margin: { l: 52, r: 20, t: 16, b: 40 } });
    fl.x1 = mid - 40;
    fl.px = function (x) { return fl.x0 + (x - fl.xd[0]) / (fl.xd[1] - fl.xd[0]) * (fl.x1 - fl.x0); };
    axes(svg, fl, {
      xticks: [{ v: 0, l: "0" }, { v: 0.5, l: "N/2" }, { v: 1, l: "N−1" }],
      yticks: [{ v: 0, l: "0" }, { v: 1, l: "1" }], xlabel: "n", ylabel: "w[n]"
    });
    function shape(fn, col, dash) {
      var pts = [];
      for (var i = 0; i <= 200; i++) pts.push([fl.px(i / 200), fl.py(fn(i / 200))]);
      poly(svg, pts, { stroke: col, "stroke-width": 2.4, "stroke-dasharray": dash || "" });
    }
    shape(function () { return 1; }, C.ink3);
    shape(function (u) { return 0.5 - 0.5 * Math.cos(2 * Math.PI * u); }, deckAccent());
    shape(function (u) { return 0.54 - 0.46 * Math.cos(2 * Math.PI * u); }, C.ox, "7 4");
    txt(svg, fl.px(0.08), fl.py(1.02), "rect", { "font-size": 15, fill: C.ink3 });
    txt(svg, fl.px(0.40), fl.py(0.62), "Hann", { "font-size": 15, fill: deckAccent(), "font-weight": 700 });
    txt(svg, fl.px(0.62), fl.py(0.30), "Hamming", { "font-size": 15, fill: C.ox, "font-weight": 700 });
    // right: |W(f)| dB
    var fr = {
      W: W, H: H, x0: mid + 46, x1: W - 20, y0: H - 40, y1: 16,
      xd: [0, 8], yd: [-80, 3]
    };
    fr.px = function (x) { return fr.x0 + (x - 0) / 8 * (fr.x1 - fr.x0); };
    fr.py = function (y) { return fr.y0 + (y + 80) / 83 * (fr.y1 - fr.y0); };
    axes(svg, fr, {
      xticks: [{ v: 0, l: "0" }, { v: 2, l: "2" }, { v: 4, l: "4" }, { v: 6, l: "6" }, { v: 8, l: "8" }],
      yticks: [{ v: 0, l: "0" }, { v: -20, l: "−20" }, { v: -40, l: "−40" }, { v: -60, l: "−60" }, { v: -80, l: "−80" }],
      xlabel: "bin offset", ylabel: "|W(f)|  [dB]"
    });
    function dbspec(fn, col, dash) {
      var pts = [];
      for (var x = 0.02; x <= 8; x += 0.02) {
        var v = Math.abs(fn(x));
        var db = 20 * Math.log(Math.max(v, 1e-5)) / Math.LN10;
        pts.push([fr.px(x), fr.py(Math.max(db, -80))]);
      }
      poly(svg, pts, { stroke: col, "stroke-width": 2.2, "stroke-dasharray": dash || "" });
    }
    function asymp(A) { // rough window spectra
      return A;
    }
    // rect: sinc(x); Hann: 0.5 sinc(x) + 0.25[sinc(x-1)+sinc(x+1)]; approximations good enough for illustration
    function sinc(x) { return Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x); }
    dbspec(function (x) { return sinc(x); }, C.ink3);
    dbspec(function (x) { return 0.5 * sinc(x) + 0.25 * sinc(x - 1) + 0.25 * sinc(x + 1); }, deckAccent());
    dbspec(function (x) { return 0.54 * sinc(x) + 0.23 * sinc(x - 1) + 0.23 * sinc(x + 1); }, C.ox, "7 4");
    txt(svg, fr.px(4.6), fr.py(-16), "Hann −31.5 dB", { "font-size": 15, fill: deckAccent(), "font-weight": 700 });
    txt(svg, fr.px(4.6), fr.py(-44), "Hamming ≈ −43 dB", { "font-size": 15, fill: C.ox, "font-weight": 700 });
    txt(svg, fr.px(2.2), fr.py(-16), "rect −13.3 dB", { "font-size": 15, fill: C.ink2 });
  };

  PLOTS["zeropad"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [0, 1], y: [0, 1.12] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 0.25, l: "0.25" }, { v: 0.5, l: "0.5" }, { v: 0.75, l: "0.75" }, { v: 1, l: "1" }],
      yticks: [{ v: 0, l: "0" }, { v: 1, l: "1" }],
      xlabel: "normalised frequency  f / f_s", ylabel: "|X|"
    });
    function spec(x) { // |DTFT| of 8-sample one-sided lobe, illustrative
      return Math.abs(Math.sin(Math.PI * 8 * (x - 0.2)) / (8 * Math.sin(Math.PI * (x - 0.2)) || 1e-9)) + 0.02;
    }
    var pts = [];
    for (var x = 0.002; x <= 1; x += 0.002) pts.push([f.px(x), f.py(Math.min(spec(x), 1.1))]);
    poly(svg, pts, { stroke: C.ink3, "stroke-width": 2 });
    // N = 8 samples
    for (var k = 0; k < 8; k++) {
      var xv = k / 8, yv = Math.min(spec(xv), 1.1);
      E("circle", { cx: f.px(xv), cy: f.py(yv), r: 6, fill: "#fcfaf4", stroke: C.ox, "stroke-width": 2.4 }, svg);
    }
    for (var k2 = 0; k2 < 32; k2++) {
      var xv2 = k2 / 32, yv2 = Math.min(spec(xv2), 1.1);
      E("circle", { cx: f.px(xv2), cy: f.py(yv2), r: 2.6, fill: deckAccent() }, svg);
    }
    txt(svg, f.x0 + 14, f.y1 + 24, "rings: N = 8 bins · dots: zero-padded to 32 · curve unchanged", { "font-size": 15, fill: C.ink2 });
  };

  PLOTS["case-spectra"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [40, 140], y: [0, 0.42] });
    axes(svg, f, {
      xticks: [{ v: 40, l: "40" }, { v: 65, l: "65" }, { v: 90, l: "90" }, { v: 115, l: "115" }, { v: 130, l: "130" }],
      yticks: [{ v: 0, l: "0" }, { v: 0.2, l: "0.2" }, { v: 0.4, l: "0.4" }],
      xlabel: "f  [Hz]", ylabel: "A  [g]"
    });
    // baseline (grey), current (accent) — from the defined record
    var base = [[65, 0.012], [90, 0.032], [115, 0.012]];
    var curr = [[65, 0.09], [90, 0.36], [115, 0.09]];
    base.forEach(function (p) {
      E("line", { x1: f.px(p[0]) - 7, y1: f.py(0), x2: f.px(p[0]) - 7, y2: f.py(p[1]), stroke: C.ink3, "stroke-width": 2.4 }, svg);
      E("circle", { cx: f.px(p[0]) - 7, cy: f.py(p[1]), r: 3.4, fill: C.ink3 }, svg);
    });
    curr.forEach(function (p) {
      E("line", { x1: f.px(p[0]) + 7, y1: f.py(0), x2: f.px(p[0]) + 7, y2: f.py(p[1]), stroke: deckAccent(), "stroke-width": 2.8 }, svg);
      E("circle", { cx: f.px(p[0]) + 7, cy: f.py(p[1]), r: 4, fill: deckAccent() }, svg);
    });
    txt(svg, f.px(90) + 16, f.py(0.36), "0.36 g", { "font-size": 16, fill: deckAccent(), "font-weight": 700 });
    txt(svg, f.px(90) - 20, f.py(0.07), "0.032 g baseline", { "text-anchor": "end", "font-size": 15, fill: C.ink2 });
    txt(svg, f.px(65) + 14, f.py(0.22), "+21.0 dB at 90 Hz", { "font-size": 15, fill: C.ox, "font-weight": 700 });
  };

  PLOTS["flow8"] = function (svg) {
    drawFlow(svg, svg.getAttribute("data-mode") || "dit");
  };

  PLOTS["interp"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [-0.5, 7.5], y: [-1.35, 1.35] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 2, l: "2" }, { v: 4, l: "4" }, { v: 6, l: "6" }],
      yticks: [{ v: -1, l: "−1" }, { v: 0, l: "0" }, { v: 1, l: "1" }],
      xlabel: "m", ylabel: "x′[m]"
    });
    var orig = [1, 0, -1, 0];
    for (var m = 0; m < 8; m++) {
      var v = Math.cos(Math.PI * m / 4);
      var isEven = m % 2 === 0;
      stems(svg, f, [m], [v], { color: isEven ? C.ox : deckAccent(), w: isEven ? 2.8 : 2.2 });
    }
    txt(svg, f.px(0.2), f.py(1.28), "even m: the original record", { "font-size": 15, fill: C.ox });
    txt(svg, f.px(3.2), f.py(-1.22), "odd m: interpolated by the zero-padded spectrum", { "font-size": 15, fill: deckAccent() });
  };

  PLOTS["hermitian"] = function (svg) {
    clear(svg);
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    // two panels: |X[k]| and phase
    function panel(x0, x1, vals, labs, colr, title, zeroSym) {
      var f = {
        x0: x0, x1: x1, y0: H - 40, y1: 22,
        xd: [-0.7, 7.7], yd: [Math.min.apply(null, vals.concat([0])) * 1.2, Math.max.apply(null, vals) * 1.35]
      };
      if (f.yd[0] === f.yd[1]) f.yd = [-1, 1];
      f.px = function (x) { return f.x0 + (x + 0.7) / 8.4 * (f.x1 - f.x0); };
      f.py = function (y) { return f.y0 + (y - f.yd[0]) / (f.yd[1] - f.yd[0]) * (f.y1 - f.y0); };
      axes(svg, f, {
        xticks: [0, 2, 4, 6, 8].map(function (k) { return { v: Math.min(k, 7), l: String(Math.min(k, 7)) }; }),
        yticks: [{ v: 0, l: "0" }], xlabel: "k"
      });
      stems(svg, f, [0, 1, 2, 3, 4, 5, 6, 7], vals, { color: colr });
      txt(svg, (f.x0 + f.x1) / 2, 16, title, { "text-anchor": "middle", "font-size": 16, fill: C.ink, "font-weight": 700 });
    }
    panel(64, W / 2 - 26, [4, 2.2, 1.1, 0.8, 0.5, 0.8, 1.1, 2.2], null, deckAccent(), "|X[k]| — symmetric about N/2", true);
    panel(W / 2 + 42, W - 24, [0, 1.0, 0.5, -0.7, 0, 0.7, -0.5, -1.0], null, C.ox, "∠X[k] — equal and opposite", true);
  };

  PLOTS["broken-sym"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [-0.7, 3.7], y: [-1.4, 4.4] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 1, l: "1" }, { v: 2, l: "2" }, { v: 3, l: "3" }],
      yticks: [{ v: -1, l: "−1" }, { v: 0, l: "0" }, { v: 1, l: "1" }, { v: 2, l: "2" }, { v: 3, l: "3" }, { v: 4, l: "4" }],
      xlabel: "n", ylabel: "y[n]"
    });
    var re = [1.5, 2.5, 2.5, 3.5], im = [-0.5, 0.5, 0.5, -0.5];
    stems(svg, f, [0, 1, 2, 3], re, { color: deckAccent(), w: 2.8 });
    stems(svg, f, [0, 1, 2, 3], im, { color: C.ox, w: 2.8, r: 3.4 });
    txt(svg, f.px(0.06), f.py(4.1), "bars: Re y[n]   ·   small: Im y[n] = ±0.5 — the quadrature no sensor measured", { "font-size": 15, fill: C.ink2 });
    txt(svg, f.px(1), f.py(2.5) - 14, "X[1] zeroed, X[3] left alone", { "text-anchor": "middle", "font-size": 15, fill: C.ox, "font-weight": 700 });
  };

  PLOTS["ringing"] = function (svg) {
    clear(svg);
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    // panel 1: notch mask kernel
    var f1 = { x0: 56, x1: W / 2 - 30, y0: H - 42, y1: 22, xd: [-20, 20], yd: [-0.35, 1.1] };
    f1.px = function (x) { return f1.x0 + (x + 20) / 40 * (f1.x1 - f1.x0); };
    f1.py = function (y) { return f1.y0 + (y + 0.35) / 1.45 * (f1.y1 - f1.y0); };
    axes(svg, f1, {
      xticks: [{ v: -20, l: "−20" }, { v: 0, l: "0" }, { v: 20, l: "20" }],
      yticks: [{ v: 0, l: "0" }, { v: 1, l: "1" }], xlabel: "n", ylabel: "m[n]"
    });
    var pts = [];
    for (var n = -20; n <= 20; n += 0.25) {
      var v = n === 0 ? 1 : Math.sin(Math.PI * n / 4) / (4 * Math.tan(Math.PI * n / 32));
      v = Math.sin(Math.PI * n * 8 / 32) / (32 * Math.sin(Math.PI * n / 32) + 1e-9) * 32 / 8 * 0.78;
      if (Math.abs(n) < 1e-9) v = 1 - 8 / 32;
      pts.push([f1.px(n), f1.py(Math.max(Math.min(v, 1.05), -0.32))]);
    }
    poly(svg, pts, { stroke: deckAccent(), "stroke-width": 2.2 });
    txt(svg, (f1.x0 + f1.x1) / 2, 16, "IDFT of a hard notch — a long Dirichlet kernel", { "text-anchor": "middle", "font-size": 16, fill: C.ink, "font-weight": 700 });
    // panel 2: transient with ringing
    var f2 = { x0: W / 2 + 42, x1: W - 24, y0: H - 42, y1: 22, xd: [0, 96], yd: [-1.5, 1.7] };
    f2.px = function (x) { return f2.x0 + x / 96 * (f2.x1 - f2.x0); };
    f2.py = function (y) { return f2.y0 + (y + 1.5) / 3.2 * (f2.y1 - f2.y0); };
    axes(svg, f2, {
      xticks: [{ v: 0, l: "0" }, { v: 48, l: "48" }, { v: 96, l: "96" }],
      yticks: [{ v: -1, l: "−1" }, { v: 0, l: "0" }, { v: 1, l: "1" }],
      xlabel: "n", ylabel: "amplitude"
    });
    var orig = [], out = [];
    for (var i = 0; i <= 96; i += 0.5) {
      var burst = Math.exp(-Math.pow((i - 28) / 8, 2)) * Math.cos(0.9 * i) + 0.55 * Math.exp(-Math.pow((i - 62) / 7, 2)) * Math.cos(0.35 * i + 0.8);
      orig.push([f2.px(i), f2.py(burst)]);
      var ring = burst + 0.22 * Math.sin(0.79 * (i - 28)) * Math.exp(-Math.pow((i - 28) / 26, 2)) + 0.12 * Math.sin(0.79 * (i - 62)) * Math.exp(-Math.pow((i - 62) / 30, 2));
      out.push([f2.px(i), f2.py(ring)]);
    }
    poly(svg, orig, { stroke: C.ink3, "stroke-width": 1.8, "stroke-dasharray": "6 4" });
    poly(svg, out, { stroke: C.ox, "stroke-width": 2.1 });
    txt(svg, (f2.x0 + f2.x1) / 2, 16, "transient through the notch: the kernel rings", { "text-anchor": "middle", "font-size": 16, fill: C.ink, "font-weight": 700 });
  };

  PLOTS["shift-stems"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [-0.7, 3.7], y: [-0.6, 4.6] });
    axes(svg, f, {
      xticks: [{ v: 0, l: "0" }, { v: 1, l: "1" }, { v: 2, l: "2" }, { v: 3, l: "3" }],
      yticks: [{ v: 0, l: "0" }, { v: 1, l: "1" }, { v: 2, l: "2" }, { v: 3, l: "3" }, { v: 4, l: "4" }],
      xlabel: "n", ylabel: "x"
    });
    stems(svg, f, [0, 1, 2, 3], [1, 2, 3, 4], { color: C.ink3, w: 2.6, r: 3.2, hollow: true });
    stems(svg, f, [0, 1, 2, 3], [4, 1, 2, 3], { color: deckAccent(), w: 2.6, r: 3.6 });
    txt(svg, f.px(2.6), f.py(4.2), "x′ = circular shift by +1", { "text-anchor": "end", "font-size": 15, fill: deckAccent(), "font-weight": 700 });
    txt(svg, f.px(0.1), f.py(1.35), "x", { "font-size": 15, fill: C.ink2 });
  };

  PLOTS["wrap-fig"] = function (svg) {
    clear(svg);
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    function mini(x0, x1, title, ys, wrap) {
      var f = { x0: x0, x1: x1, y0: H - 60, y1: 40, xd: [-0.8, 4.8], yd: [-4.8, 1.9] };
      f.px = function (x) { return f.x0 + (x + 0.8) / 5.6 * (f.x1 - f.x0); };
      f.py = function (y) { return f.y0 + (y + 4.8) / 6.7 * (f.y1 - f.y0); };
      axes(svg, f, {
        xticks: ys.map(function (_, i) { return { v: i, l: String(i) }; }),
        yticks: [{ v: -4, l: "−4" }, { v: 0, l: "0" }, { v: 1, l: "1" }], xlabel: "n"
      });
      stems(svg, f, ys.map(function (_, i) { return i; }), ys, { color: wrap ? C.ox : deckAccent(), w: 2.8 });
      txt(svg, (f.x0 + f.x1) / 2, 24, title, { "text-anchor": "middle", "font-size": 16, fill: C.ink, "font-weight": 700 });
    }
    mini(64, W / 2 - 30, "linear — 5 outputs", [1, 1, 1, 1, -4], false);
    mini(W / 2 + 42, W - 24, "circular N = 4 — the −4 wrapped to n = 0", [-3, 1, 1, 1], true);
  };

  PLOTS["ofdm-stems"] = function (svg) {
    clear(svg);
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    function mini(x0, x1, title, vals, colr) {
      var f = { x0: x0, x1: x1, y0: H - 52, y1: 38, xd: [-0.8, 3.8], yd: [-1.2, 1.4] };
      f.px = function (x) { return f.x0 + (x + 0.8) / 4.6 * (f.x1 - f.x0); };
      f.py = function (y) { return f.y0 + (y + 1.2) / 2.6 * (f.y1 - f.y0); };
      axes(svg, f, {
        xticks: [0, 1, 2, 3].map(function (i) { return { v: i, l: String(i) }; }),
        yticks: [{ v: -1, l: "−1" }, { v: 0, l: "0" }, { v: 1, l: "1" }], xlabel: "index"
      });
      stems(svg, f, vals.map(function (_, i) { return i; }), vals, { color: colr, w: 2.5 });
      txt(svg, (f.x0 + f.x1) / 2, 22, title, { "text-anchor": "middle", "font-size": 16, fill: C.ink, "font-weight": 700 });
    }
    mini(46, W / 2 - 26, "subcarrier symbols X[k]", [1, -1, 1, 1], deckAccent());
    mini(W / 2 + 34, W - 20, "Re x[n] after the IFFT  (÷N)", [0.5, 0, 0.5, 0], C.ox);
  };

  PLOTS["roundtrip-err"] = function (svg) {
    clear(svg);
    var f = frame(svg, { x: [5, 15], y: [-18, -2] });
    axes(svg, f, {
      xticks: [{ v: 6, l: "64" }, { v: 9, l: "512" }, { v: 12, l: "4 096" }, { v: 15, l: "32 768" }],
      yticks: [{ v: -2, l: "10⁻²" }, { v: -4, l: "10⁻⁴" }, { v: -7, l: "10⁻⁷" }, { v: -12, l: "10⁻¹²" }, { v: -15, l: "10⁻¹⁵" }],
      xlabel: "N  (log scale)", ylabel: "relative round-trip error"
    });
    function curve(y0, slope, col, dash, lab) {
      var pts = [];
      for (var x = 5; x <= 15; x += 0.2) pts.push([f.px(x), f.py(Math.max(y0 + slope * (x - 5), -17.5))]);
      poly(svg, pts, { stroke: col, "stroke-width": 2.6, "stroke-dasharray": dash || "" });
      txt(svg, f.px(13.4), f.py(y0 + slope * 8.4) - 12, lab, { "text-anchor": "middle", "font-size": 15, fill: col, "font-weight": 700 });
    }
    curve(-15, -0.04, deckAccent(), "", "double");
    curve(-7, 0.12, C.ink3, "7 4", "single");
    curve(-3, 0.28, C.ox, "2 4", "16-bit block float");
  };

  PLOTS["vector-sum"] = function (svg) {
    clear(svg);
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    var cx = W * 0.36, cy = H * 0.56, S = Math.min(W, H) * 0.062;
    var g = E("g", {}, svg);
    var mags = [2, 1.55, 1.15, 0.85, 0.55, 0.85, 1.15, 1.55];
    var x = 0, y = 0;
    for (var k = 0; k < 8; k++) {
      var ang = 2 * Math.PI * k * 1 / 8 * 2; // varied rotations
      ang = (k === 0 ? 0 : 2 * Math.PI * k / 8 * 1.5) - 0.5;
      var dx = mags[k] * S * Math.cos(ang), dy = -mags[k] * S * Math.sin(ang);
      poly(g, [[cx + x * S, cy + y * S], [cx + (x * S + dx), cy + (y * S + dy)]], {
        stroke: k === 0 ? C.ox : deckAccent(), "stroke-width": 2.4, opacity: 0.45 + 0.55 * (1 - k / 10),
        "marker-end": "url(#arrowV)"
      });
      x += dx / S; y += dy / S;
    }
    var defs = E("defs", {}, svg);
    var mk = E("marker", { id: "arrowV", markerWidth: 8, markerHeight: 8, refX: 6, refY: 3, orient: "auto" }, defs);
    E("path", { d: "M0 0 L7 3 L0 6 z", fill: deckAccent() }, mk);
    poly(g, [[cx, cy], [cx + x * S, cy + y * S]], { stroke: C.ox, "stroke-width": 4 });
    E("circle", { cx: cx + x * S, cy: cy + y * S, r: 6, fill: C.ox }, g);
    txt(g, cx + x * S + 14, cy + y * S + 6, "= x[n]", { "font-size": 19, fill: C.ox, "font-weight": 700 });
    E("line", { x1: cx - 2, y1: cy - H * 0.42, x2: cx - 2, y2: cy + H * 0.42, stroke: C.ink3, "stroke-width": 1 }, g);
    txt(g, 24, 30, "eight contributions X[k]/N, each rotated by +2πkn/N", { "font-size": 16, fill: C.ink2 });
  };

  PLOTS["n4-inverse"] = function (svg) {
    clear(svg);
    var W = +svg.getAttribute("width"), H = +svg.getAttribute("height");
    var f = { x0: 60, x1: W - 30, y0: H - 46, y1: 26, xd: [-0.8, 3.8], yd: [-0.4, 4.6] };
    f.px = function (x) { return f.x0 + (x + 0.8) / 4.6 * (f.x1 - f.x0); };
    f.py = function (y) { return f.y0 + (y + 0.4) / 5.0 * (f.y1 - f.y0); };
    axes(svg, f, {
      xticks: [0, 1, 2, 3].map(function (i) { return { v: i, l: String(i) }; }),
      yticks: [{ v: 0, l: "0" }, { v: 1, l: "1" }, { v: 2, l: "2" }, { v: 3, l: "3" }, { v: 4, l: "4" }],
      xlabel: "n", ylabel: "x[n]"
    });
    stems(svg, f, [0, 1, 2, 3], [1, 2, 3, 4], { color: deckAccent(), w: 3 });
    // arrows annotation: sums 4, 8, 12, 16 -> /4
    [0, 1, 2, 3].forEach(function (n) {
      txt(svg, f.px(n), f.py(n + 1) - 16, ["Σ=4", "Σ=8", "Σ=12", "Σ=16"][n], { "text-anchor": "middle", "font-size": 14, fill: C.ink2 });
    });
    txt(svg, f.x0 + 12, f.y1 + 20, "row sums of the four rotated terms ÷ 4", { "font-size": 15, fill: C.ink2 });
  };

  /* ---------------- NOTES ---------------- */
  function extractNotes() {
    return Array.prototype.map.call(document.querySelectorAll(".slide"), function (sl) {
      for (var i = 0; i < sl.childNodes.length; i++) {
        var nd = sl.childNodes[i];
        if (nd.nodeType === 8 && /NOTES:/.test(nd.nodeValue)) {
          return nd.nodeValue.replace(/^\s*NOTES:\s*/, "").trim();
        }
      }
      return "";
    });
  }

  /* ---------------- EDIT MODE ---------------- */
  var editing = false;
  var EDIT_SEL = "p, li, h2, h3, td, th, .kv .v, figcaption, .s-sub, .t-desc, .q, .a, .dnote";
  function deckKey() { return document.title.replace(/\s+/g, "-"); }
  function editPath(el, slideIdx) {
    var arr = [];
    while (el && !el.classList.contains("slide")) { arr.unshift(el.tagName); el = el.parentElement; }
    return deckKey() + ":" + slideIdx + ":" + arr.join(">");
  }
  function applyEditState() {
    var slide = document.querySelectorAll(".slide")[deck.currentSlide];
    slide.querySelectorAll(EDIT_SEL).forEach(function (el) {
      if (el.closest(".m, .mb, .noedit")) return;
      el.setAttribute("contenteditable", editing ? "true" : "false");
      if (editing) {
        var k = editPath(el, deck.currentSlide);
        var saved = localStorage.getItem(k);
        if (saved !== null) el.innerHTML = saved;
        el.addEventListener("input", function () {
          localStorage.setItem(editPath(el, deck.currentSlide), el.innerHTML);
        });
      }
    });
  }
  function toggleEdit() {
    editing = !editing;
    document.body.classList.toggle("editing", editing);
    var btn = document.getElementById("editToggle");
    if (btn) btn.classList.toggle("active", editing);
    applyEditState();
    if (editing) toast("Edit mode — click text to edit · Ctrl+S saves · E to exit");
    else toast("Edit mode off");
  }
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "toast";
      t.style.cssText = "position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:3000;background:#14202a;color:#f1ecdf;font-family:var(--f-mono);font-size:15px;padding:10px 18px;border-radius:8px;opacity:0;transition:opacity .3s;letter-spacing:.08em";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.style.opacity = "0"; }, 2400);
  }

  /* ---------------- PRESENTATION ---------------- */
  var deck = {
    slides: [],
    currentSlide: 0
  };
  function showSlide(index) {
    deck.currentSlide = Math.max(0, Math.min(index, deck.slides.length - 1));
    deck.slides.forEach(function (sl, i) {
      sl.classList.toggle("active", i === deck.currentSlide);
      sl.classList.toggle("visible", i === deck.currentSlide);
    });
    var fill = document.querySelector(".progress-rail .fill");
    if (fill) fill.style.width = ((deck.currentSlide + 1) / deck.slides.length * 100) + "%";
    var count = document.getElementById("slideCount");
    if (count) count.textContent = (deck.currentSlide + 1) + " / " + deck.slides.length;
    var sec = document.getElementById("sectionName");
    if (sec) {
      var k = deck.slides[deck.currentSlide].querySelector(".kicker");
      sec.textContent = k ? k.textContent.trim().slice(0, 42) : "";
    }
    var nb = document.getElementById("notesBody");
    if (nb) nb.textContent = deck.notes[deck.currentSlide] || "(no notes on this slide)";
    var ns = document.getElementById("notesSlide");
    if (ns) ns.textContent = (deck.currentSlide + 1) + " / " + deck.slides.length;
    if (editing) applyEditState();
    if (location.hash !== "#" + (deck.currentSlide + 1)) {
      history.replaceState(null, "", "#" + (deck.currentSlide + 1));
    }
    window.scrollTo(0, 0);
  }
  function next() { showSlide(deck.currentSlide + 1); }
  function prev() { showSlide(deck.currentSlide - 1); }

  function setupStageScale() {
    var stage = document.getElementById("deckStage");
    var scale = function () {
      var factor = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      var x = (window.innerWidth - 1920 * factor) / 2;
      var y = (window.innerHeight - 1080 * factor) / 2;
      stage.style.transform = "translate(" + x + "px," + y + "px) scale(" + factor + ")";
      // export mode: exact 1920x1080 window => hide chrome
      var exportMode = (window.innerWidth === 1920 && window.innerHeight === 1080);
      document.body.classList.toggle("export-mode", exportMode);
    };
    scale();
    window.addEventListener("resize", scale);
  }

  function bindUI() {
    var typingBuf = "", typingTimer = null;
    document.addEventListener("keydown", function (e) {
      var editable = e.target.getAttribute && e.target.getAttribute("contenteditable") === "true";
      if (editable) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          toast("Saved to this browser's storage");
        }
        if (e.key === "Escape") { e.target.blur(); }
        return;
      }
      switch (e.key) {
        case "ArrowRight": case "PageDown": case " ": e.preventDefault(); next(); break;
        case "ArrowLeft": case "PageUp": e.preventDefault(); prev(); break;
        case "Home": e.preventDefault(); showSlide(0); break;
        case "End": e.preventDefault(); showSlide(deck.slides.length - 1); break;
        case "n": case "N":
          var dr = document.getElementById("notesDrawer");
          dr.classList.toggle("open");
          break;
        case "e": case "E": toggleEdit(); break;
        case "?": case "h": case "H":
          document.getElementById("helpOverlay").classList.toggle("open");
          break;
        case "Escape":
          document.getElementById("helpOverlay").classList.remove("open");
          document.getElementById("notesDrawer").classList.remove("open");
          break;
        case "Enter":
          if (typingBuf) {
            var n = parseInt(typingBuf, 10);
            if (n >= 1 && n <= deck.slides.length) showSlide(n - 1);
            typingBuf = "";
            var tt = document.getElementById("typeTo");
            if (tt) tt.style.display = "none";
          }
          break;
        default:
          if (/^[0-9]$/.test(e.key)) {
            typingBuf += e.key;
            var tt2 = document.getElementById("typeTo");
            if (tt2) { tt2.style.display = "block"; tt2.textContent = "go to › " + typingBuf; }
            clearTimeout(typingTimer);
            typingTimer = setTimeout(function () {
              typingBuf = "";
              if (tt2) tt2.style.display = "none";
            }, 1400);
          }
      }
    });

    // click / swipe / wheel
    var sx = 0, sy = 0;
    document.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    document.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? next() : prev());
    }, { passive: true });
    var wheelLock = 0;
    document.addEventListener("wheel", function (e) {
      var now = Date.now();
      if (now - wheelLock < 420) return;
      if (Math.abs(e.deltaY) < 24) return;
      wheelLock = now;
      (e.deltaY > 0 ? next() : prev());
    }, { passive: true });

    document.getElementById("btnPrev").addEventListener("click", prev);
    document.getElementById("btnNext").addEventListener("click", next);
    document.getElementById("btnNotes").addEventListener("click", function () {
      document.getElementById("notesDrawer").classList.toggle("open");
    });

    // idle hide controls
    var idleTimer = null;
    var controls = document.querySelector(".deck-controls");
    function wake() {
      controls.classList.remove("idle");
      clearTimeout(idleTimer);
      idleTimer = setTimeout(function () { controls.classList.add("idle"); }, 5000);
    }
    document.addEventListener("mousemove", wake);
    wake();

    // edit hotzone
    var hot = document.querySelector(".edit-hotzone");
    var toggle = document.getElementById("editToggle");
    var hideT = null;
    hot.addEventListener("mouseenter", function () { clearTimeout(hideT); toggle.classList.add("show"); });
    hot.addEventListener("mouseleave", function () {
      hideT = setTimeout(function () { if (!editing) toggle.classList.remove("show"); }, 400);
    });
    hot.addEventListener("click", toggleEdit);
    toggle.addEventListener("mouseenter", function () { clearTimeout(hideT); });
    toggle.addEventListener("mouseleave", function () {
      hideT = setTimeout(function () { if (!editing) toggle.classList.remove("show"); }, 400);
    });
    toggle.addEventListener("click", toggleEdit);

    window.addEventListener("hashchange", function () {
      var n = parseInt(location.hash.slice(1), 10);
      if (n >= 1 && n <= deck.slides.length) showSlide(n - 1);
    });
  }

  function drawAll() {
    document.querySelectorAll("svg[data-plot]").forEach(function (svg) {
      var fn = PLOTS[svg.getAttribute("data-plot")];
      if (fn) {
        try { fn(svg); } catch (err) {
          var g = E("g", {}, svg);
          txt(g, 20, 30, "plot error: " + err.message, { fill: "#8c3a24", "font-size": 18 });
        }
      }
    });
  }

  function boot() {
    renderMath();
    drawAll();
    deck.slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
    deck.notes = extractNotes();
    var total = deck.slides.length;
    document.querySelectorAll(".pn").forEach(function (el, i) {
      el.textContent = (i + 1) + " / " + total;
    });
    setupStageScale();
    bindUI();
    var n = parseInt(location.hash.slice(1), 10);
    showSlide(n >= 1 && n <= deck.slides.length ? n - 1 : 0);
    window.presentation = deck;
    deck.goToSlide = function (i) { showSlide(i); };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
