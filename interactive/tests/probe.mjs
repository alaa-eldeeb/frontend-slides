import { launchChromium } from "./launch.mjs";

const html = process.argv[2] || "prototype.html";
const sceneIdx = parseInt(process.argv[3] || "4", 10);
const browser = await launchChromium();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto("file:///home/user/frontend-slides/interactive/" + html, { waitUntil: "load" });
await page.waitForTimeout(700);
await page.evaluate((i) => window.Engine && window.Engine.goTo(i, true), sceneIdx);
await page.waitForTimeout(500);
const info = await page.evaluate(() => {
  const q = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { tag: el.tagName, cls: (el.className || "").toString().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), display: cs.display, flex: cs.flex };
  };
  const scene = document.querySelector(".scene.active");
  const body = scene.querySelector(".scene-body");
  const lab = scene.querySelector(".lab-root");
  const figs = [...scene.querySelectorAll("figure.fig")].map(q);
  const rows = [...scene.querySelectorAll(".lab-row")].map(q);
  const panes = [...scene.querySelectorAll(".paper-pane")].map(q);
  const canvases = [...scene.querySelectorAll("canvas")].map(q);
  const detail = [...scene.querySelectorAll("figure.fig, .lab-row")].map((el) => {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { tag: el.tagName, cls: el.className, parent: el.parentElement.className.toString().slice(0,30),
      w: Math.round(r.width), h: Math.round(r.height), flex: cs.flex, minH: cs.minHeight,
      firstChild: el.firstElementChild ? el.firstElementChild.tagName + "." + (el.firstElementChild.className||"").toString().slice(0,20) : null };
  });
  const svgs = [...scene.querySelectorAll("svg[data-plot]")].map((s) => {
    const r = s.getBoundingClientRect();
    return { plot: s.getAttribute("data-plot"), kids: s.childElementCount, done: s.dataset.done || null,
      w: Math.round(r.width), h: Math.round(r.height), attrW: s.getAttribute("width"), attrH: s.getAttribute("height") };
  });
  return { scene: q(scene), body: q(body), lab: q(lab), detail, canvases, svgs,
    bodyHTMLlen: (body ? body.innerHTML.length : -1),
    bodyFirstChild: body && body.firstElementChild ? body.firstElementChild.outerHTML.slice(0, 200) : null,
    sceneHTMLlen: scene.innerHTML.length };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
