/* engine.js — presentation engine: scenes, navigation, teacher transport,
   timeline, notes overlay, keyboard, KaTeX boot, lab + figure lifecycle. */
(function (root) {
  "use strict";

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };

  const Engine = {
    scenes: [], current: 0,
    playing: false, clock: 0, speed: 1, duration: 8,
    reduced: false, ready: false
  };

  /* ---------------- boot ---------------- */
  function bootExtras() {
    if (typeof location !== "undefined" && /[?&]pdf=1/.test(location.search)) {
      document.body.classList.add("pdf-mode");
    }
    const K = root.katex;
    if (K) {
      document.querySelectorAll(".m").forEach(function (el) {
        if (el.dataset.kx || el.querySelector(".katex")) return;
        try { K.render(el.textContent, el, { throwOnError: false, displayMode: false }); el.dataset.kx = "1"; } catch (e) {}
      });
      document.querySelectorAll(".mb").forEach(function (el) {
        if (el.dataset.kx || el.querySelector(".katex")) return;
        try { K.render(el.textContent, el, { throwOnError: false, displayMode: true }); el.dataset.kx = "1"; } catch (e) {}
      });
    }
    if (root.hydratePlots) { try { root.hydratePlots(document); } catch (e) { console.error(e); } }
    // draw every scene's canvas figures once so static capture sees them
    Engine.scenes.forEach(function (s) {
      if (!s._figs) return;
      s._figs.forEach(function (f) {
        const cv = f.cv;
        const w = cv.clientWidth || cv.parentElement.clientWidth, h = cv.clientHeight || cv.parentElement.clientHeight;
        if (!w || !h) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
        const ctx = cv.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const fn = root.FIGS && root.FIGS[f.name];
        if (fn) fn(ctx, w, h, 1, s.env === "lab" ? "lab" : "paper", f.arg);
      });
    });
    if (root.hydratePlots) { try { root.hydratePlots(document); } catch (e) {} }
  }

  Engine.init = function (opts) {
    Engine.scenes = opts.scenes;
    Engine.title = opts.title || "DSP";
    Engine.lectureId = opts.lectureId || "fft";
    Engine.other = opts.other || null; // {href,label}
    Engine.reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    buildChrome();
    buildTimeline();
    buildScenes();
    buildTransport();
    buildOverlays();
    bootExtras();

    Engine.goTo(opts.start || 0, true);
    Engine.ready = true;
    requestAnimationFrame(loop);
    if (!Engine.reduced) Engine.playing = true;

    // hash deep-link  #s12
    if (location.hash && /^#s\d+$/.test(location.hash)) {
      const i = parseInt(location.hash.slice(2), 10) - 1;
      if (i >= 0 && i < Engine.scenes.length) Engine.goTo(i, true);
    }
    window.addEventListener("hashchange", () => {
      if (/^#s\d+$/.test(location.hash)) {
        const i = parseInt(location.hash.slice(2), 10) - 1;
        if (i >= 0 && i < Engine.scenes.length) Engine.goTo(i, true);
      }
    });
    document.addEventListener("keydown", onKey);
  };

  /* ---------------- chrome ---------------- */
  function buildChrome() {
    const c = el("div", "", "");
    c.id = "chrome";
    c.innerHTML = `
      <div class="lect"><b>${Engine.title}</b></div>
      <div class="lect" id="chromeSec">—</div>
      <div class="spacer"></div>
      <button class="chipbtn" id="btnMenu" title="Scene list (M)">Contents</button>
      <button class="chipbtn" id="btnNotes" title="Instructor notes (N)">Notes</button>
      <button class="chipbtn" id="btnHelp" title="Shortcuts (?)">Keys</button>
      <button class="chipbtn" id="btnFull" title="Fullscreen (F)">Full</button>
      ${Engine.other ? `<a href="${Engine.other.href}">${Engine.other.label}</a>` : ""}`;
    document.body.appendChild(c);
    $("#btnMenu").onclick = () => toggleOverlay("overlayMenu");
    $("#btnNotes").onclick = () => toggleOverlay("overlayNotes");
    $("#btnHelp").onclick = () => toggleOverlay("overlayHelp");
    $("#btnFull").onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    };
  }

  /* ---------------- timeline (110-minute map) ---------------- */
  let totalMinutes = 0;
  function buildTimeline() {
    totalMinutes = Engine.scenes.reduce((a, s) => a + (s.minutes || 0), 0);
    const wrap = el("div", "", ""); wrap.id = "timelineWrap";
    const tl = el("div", "", ""); tl.id = "timeline";
    tl.appendChild(el("div", "done")); tl.appendChild(el("div", "head")); tl.appendChild(el("div", "now"));
    let acc = 0, lastSec = null;
    Engine.scenes.forEach((s, i) => {
      const p0 = acc / totalMinutes; acc += s.minutes || 0;
      const tick = el("div", "tick" + (s.sectionNo !== lastSec ? " sec" : ""));
      tick.style.left = (p0 * 100) + "%";
      tl.appendChild(tick);
      if (s.sectionNo && s.sectionNo !== lastSec) {
        const lab = el("div", "seclab", (s.sectionNo || s.section || "").split(" · ")[0]);
        lab.style.left = (p0 * 100) + "%";
        tl.appendChild(lab);
        lastSec = s.sectionNo;
      }
      tick.style.cursor = "pointer";
      tick.onclick = () => Engine.goTo(i);
    });
    wrap.appendChild(tl);
    document.body.appendChild(wrap);
    // scene list overlay
    const ov = el("div", "overlay"); ov.id = "overlayMenu";
    let list = `<h2>Contents — ${totalMinutes} minutes</h2><table class="tbl">`;
    let m = 0, sec = null;
    Engine.scenes.forEach((s, i) => {
      if (s.section !== sec) { list += `<tr><td colspan="3" style="padding-top:12px"><b>${s.section || ""}</b></td></tr>`; sec = s.section; }
      list += `<tr data-go="${i}" style="cursor:pointer"><td class="num">${String(i + 1).padStart(2, "0")}</td><td>${s.title || ""} ${s.lab ? '<span class="pill info">lab</span>' : ""} ${s.type === "derivation" ? '<span class="pill ok">derivation</span>' : ""}</td><td class="num">${m}–${m + (s.minutes || 0)} min</td></tr>`;
      m += s.minutes || 0;
    });
    list += "</table>";
    ov.innerHTML = `<button class="chipbtn close" onclick="this.parentNode.classList.remove('open')">Close</button>` + list;
    document.body.appendChild(ov);
    ov.addEventListener("click", (e) => {
      const tr = e.target.closest("[data-go]");
      if (tr) { Engine.goTo(parseInt(tr.dataset.go, 10)); ov.classList.remove("open"); }
    });
  }

  /* ---------------- scenes ---------------- */
  function buildScenes() {
    const stage = el("div", "", ""); stage.id = "stage";
    Engine.scenes.forEach((s, i) => {
      const sec = el("section", "slide scene " + (s.env === "lab" ? "env-lab" : "env-paper"));
      sec.id = "scene-" + (i + 1);
      let inner = "";
      if (s.cover) {
        inner = s.html;
      } else {
        const head = `<div class="scene-head"><div class="kicker"><span class="sec">${s.sectionNo || ""}</span><span>${s.kicker || ""}</span></div>
          <h1 class="h-title">${s.title || ""}</h1>${s.sub ? `<div class="h-sub">${s.sub}</div>` : ""}${(s.bare || s.lab) ? "" : '<div class="rule"></div>'}</div>`;
        const bodyHtml = s.html;
        const gridCls = (s.bare || (s.lab && !s.grid)) ? "bare-wrap" : (s.grid || "g-6040");
        inner = head + `<div class="scene-body ${gridCls}">${bodyHtml}</div>`;
      }
      inner += `<div class="scene-foot"><span>${Engine.title}</span><span class="mid">${s.section || ""}</span><span>${i + 1} / ${Engine.scenes.length}</span></div>`;
      sec.innerHTML = inner + `<!-- NOTES: ${s.notes || ""} -->`;
      stage.appendChild(sec);
      s._el = sec;
    });
    document.body.appendChild(stage);
    // figure canvases
    Engine.scenes.forEach((s) => {
      $$("canvas[data-fig]", s._el).forEach((cv) => {
        s._figs = s._figs || [];
        s._figs.push({ cv, name: cv.dataset.fig, arg: cv.dataset.figArg || "" });
      });
    });
  }

  /* ---------------- transport ---------------- */
  function buildTransport() {
    const t = el("div", "", ""); t.id = "transport";
    t.innerHTML = `
      <div class="tbtn" id="tPrev" title="Previous (←)">◀</div>
      <div class="tbtn" id="tPlay" title="Play/Pause (P)">❚❚</div>
      <div class="tbtn" id="tNext" title="Next (→)">▶</div>
      <div class="tbtn" id="tBack" title="Step back (,)">▮◀</div>
      <div class="tbtn" id="tStep" title="Step (.)">▶▮</div>
      <div class="tbtn" id="tReset" title="Reset (R)">↺</div>
      <div class="spd" id="tSpd" title="Speed (S)">1×</div>`;
    document.body.appendChild(t);
    $("#tPrev").onclick = () => Engine.prev();
    $("#tNext").onclick = () => Engine.next();
    $("#tPlay").onclick = () => togglePlay();
    $("#tStep").onclick = () => step(1);
    $("#tBack").onclick = () => step(-1);
    $("#tReset").onclick = () => { Engine.clock = 0; drawFrame(); };
    $("#tSpd").onclick = () => cycleSpeed();
    if (Engine.reduced) $("#tPlay").textContent = "▶";
  }

  function togglePlay() {
    Engine.playing = !Engine.playing;
    $("#tPlay").textContent = Engine.playing ? "❚❚" : "▶";
  }
  function cycleSpeed() {
    const arr = [0.25, 0.5, 1, 1.5, 2];
    Engine.speed = arr[(arr.indexOf(Engine.speed) + 1) % arr.length];
    $("#tSpd").textContent = Engine.speed + "×";
  }
  function step(dir) {
    Engine.playing = false; $("#tPlay").textContent = "▶";
    Engine.clock = Math.max(0, Math.min(Engine.duration, Engine.clock + dir * (Engine.duration / 24)));
    drawFrame();
  }

  /* ---------------- overlays ---------------- */
  function buildOverlays() {
    const notes = el("div", "overlay"); notes.id = "overlayNotes";
    notes.innerHTML = `<button class="chipbtn close" onclick="this.parentNode.classList.remove('open')">Close (N)</button>
      <h2>Instructor notes</h2><div class="body" id="notesBody"></div>`;
    document.body.appendChild(notes);
    const help = el("div", "overlay"); help.id = "overlayHelp";
    help.innerHTML = `<button class="chipbtn close" onclick="this.parentNode.classList.remove('open')">Close (Esc)</button>
      <h2>Keyboard</h2><div class="body"><div id="helpGrid">
      <div><span class="k">→ / Space</span> next scene</div><div><span class="k">←</span> previous scene</div>
      <div><span class="k">P</span> play / pause</div><div><span class="k">R</span> reset animation</div>
      <div><span class="k">. / ,</span> step forward / back</div><div><span class="k">S</span> speed 0.25×–2×</div>
      <div><span class="k">N</span> instructor notes</div><div><span class="k">M</span> contents</div>
      <div><span class="k">F</span> fullscreen</div><div><span class="k">Esc</span> close overlays</div>
      <div><span class="k">1 … 9</span> jump 10 / 20 … %</div><div><span class="k">Home / End</div> first / last</div>
      </div></div>`;
    document.body.appendChild(help);
  }
  function toggleOverlay(id) {
    const ov = document.getElementById(id);
    if (id === "overlayNotes") {
      const s = Engine.scenes[Engine.current];
      $("#notesBody").innerHTML =
        `<p><b>${s.section || ""} · scene ${Engine.current + 1} · ${s.minutes || 0} min${s.lab ? " · interactive lab" : ""}</b></p><p>${(s.notes || "—").replace(/\n/g, "<br>")}</p>`;
    }
    $$(".overlay").forEach((o) => { if (o.id !== id) o.classList.remove("open"); });
    ov.classList.toggle("open");
  }

  /* ---------------- KaTeX ---------------- */
  function katexBoot() {
    if (typeof katex === "undefined") return;
    const render = (n, display) => {
      const src = n.textContent;
      try { katex.render(src, n, { displayMode: display, throwOnError: false, strict: false }); }
      catch (e) { /* leave source text */ }
    };
    $$(".m").forEach((n) => render(n, false));
    $$(".mb, .eq").forEach((n) => render(n, true));
    Engine.scenes.forEach((s) => {
      $$(".m", s._el).length; // noop; already rendered above
    });
  }

  /* ---------------- navigation ---------------- */
  Engine.goTo = function (i, instant) {
    if (i < 0 || i >= Engine.scenes.length) return;
    Engine.scenes.forEach((s, j) => s._el.classList.toggle("active", j === i));
    Engine.current = i;
    Engine.clock = 0;
    const s = Engine.scenes[i];
    $("#chromeSec").textContent = (s.sectionNo ? s.sectionNo + " · " : "") + (s.section || "");
    updateTimeline();
    mountLab(s);
    drawFrame();
    if (instant) Engine.playing = Engine.playing && !Engine.reduced;
  };
  Engine.next = () => Engine.goTo(Engine.current + 1);
  Engine.prev = () => Engine.goTo(Engine.current - 1);

  function updateTimeline() {
    const s = Engine.scenes[Engine.current];
    let acc = 0;
    for (let j = 0; j < Engine.current; j++) acc += Engine.scenes[j].minutes || 0;
    const p = (acc + (Engine.scenes[Engine.current].minutes || 0) * 0.5) / totalMinutes;
    $("#timeline .head").style.left = (p * 100) + "%";
    $("#timeline .done").style.width = (p * 100) + "%";
    const now = $("#timeline .now");
    now.style.left = (p * 100) + "%";
    now.textContent = Math.round(acc) + " min";
  }

  /* ---------------- labs ---------------- */
  function mountLab(s) {
    if (!s.lab) return;
    if (s._lab) return; // mounted once
    const holder = $(".lab-root", s._el);
    if (!holder || !root.LABS || !root.LABS[s.lab]) return;
    s._lab = root.LABS[s.lab](holder, Engine);
    if (s._lab.ready) s._lab.ready();
  }

  /* ---------------- frame loop ---------------- */
  let lastT = 0;
  function loop(ts) {
    const dt = Math.min(0.1, (ts - lastT) / 1000 || 0);
    lastT = ts;
    if (Engine.playing) {
      Engine.clock += dt * Engine.speed;
      if (Engine.clock > Engine.duration) Engine.clock = Engine.duration;
      drawFrame();
    }
    requestAnimationFrame(loop);
  }

  function drawFrame() {
    const s = Engine.scenes[Engine.current];
    const t = Engine.duration > 0 ? Math.min(1, Engine.clock / Engine.duration) : 1;
    if (s._figs) {
      for (const f of s._figs) {
        const cv = f.cv;
        const w = cv.clientWidth, h = cv.clientHeight;
        if (!w || !h) continue;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
        const ctx = cv.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const theme = s.env === "lab" ? "lab" : "paper";
        const fn = root.FIGS && root.FIGS[f.name];
        if (fn) fn(ctx, w, h, t, theme, f.arg);
      }
    }
    if (s._lab && s._lab.tick) s._lab.tick(t);
  }
  Engine.drawFrame = drawFrame;

  /* ---------------- keyboard ---------------- */
  function onKey(e) {
    if (e.target && /input|select|textarea/i.test(e.target.tagName)) return;
    const k = e.key;
    if (k === "Escape") { $$(".overlay").forEach((o) => o.classList.remove("open")); return; }
    if (k === "ArrowRight" || k === " " || k === "PageDown") { e.preventDefault(); Engine.next(); }
    else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); Engine.prev(); }
    else if (k === "Home") Engine.goTo(0);
    else if (k === "End") Engine.goTo(Engine.scenes.length - 1);
    else if (k === "p" || k === "P") togglePlay();
    else if (k === "r" || k === "R") { Engine.clock = 0; drawFrame(); }
    else if (k === ".") step(1);
    else if (k === ",") step(-1);
    else if (k === "s" || k === "S") cycleSpeed();
    else if (k === "n" || k === "N") toggleOverlay("overlayNotes");
    else if (k === "m" || k === "M") toggleOverlay("overlayMenu");
    else if (k === "?") toggleOverlay("overlayHelp");
    else if (k === "f" || k === "F") $("#btnFull").click();
    else if (/^[1-9]$/.test(k)) {
      const idx = Math.floor(Engine.scenes.length * (parseInt(k, 10) / 10));
      Engine.goTo(Math.min(Engine.scenes.length - 1, idx));
    }
  }

  root.Engine = Engine;
})(typeof window !== "undefined" ? window : globalThis);
