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
  const canvases = [...scene.querySelectorAll("canvas")].map(q);
  return { scene: q(scene), body: q(body), lab: q(lab), figs, canvases };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
