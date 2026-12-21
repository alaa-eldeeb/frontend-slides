// Headless prototype renderer: per-scene screenshots + console errors + DOM/canvas checks.
// Usage: node tests/render.mjs <html> <outDir>   (from interactive/)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { launchChromium } from "./launch.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const html = process.argv[2] || "prototype.html";
const outDir = path.isAbsolute(process.argv[3] || "") ? process.argv[3] : path.join(__dirname, "..", process.argv[3] || "tests/shots_proto");
fs.mkdirSync(outDir, { recursive: true });

const browser = await launchChromium();
const page = await browser.newPage({
  viewport: {
    width: parseInt(process.env.VW || "1920", 10),
    height: parseInt(process.env.VH || "1080", 10),
  },
});
const consoleErrors = [];
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
page.on("pageerror", (e) => consoleErrors.push("pageerror: " + e.message));

await page.goto("file:///home/user/frontend-slides/interactive/" + html, { waitUntil: "load" });
await page.waitForTimeout(900);

const report = { html, viewport: page.viewportSize(), scenes: 0, errors: [], checks: [] };
try {
  const nScenes = await page.evaluate(() => (window.Engine ? Engine.scenes.length : document.querySelectorAll(".scene").length));
  report.scenes = nScenes;
  for (let i = 0; i < nScenes; i++) {
    await page.evaluate((i) => window.Engine && window.Engine.goTo(i, true), i);
    await page.evaluate((i) => {
      const s = Engine.scenes[i];
      const dur = (s && s.minutes ? s.minutes : 2) * 60;
      Engine.clock = dur * 0.85;
      Engine.drawFrame();
    }, i);
    await page.waitForTimeout(650);
    const shot = path.join(outDir, String(i + 1).padStart(2, "0") + ".png");
    await page.screenshot({ path: shot });
    const check = await page.evaluate((i) => {
      const scene = document.querySelectorAll(".scene")[i];
      const canvases = [...scene.querySelectorAll("canvas")].map((c) => {
        const r = c.getBoundingClientRect();
        let variance = 0;
        try {
          const g = c.getContext("2d");
          const d = g.getImageData(0, 0, c.width, c.height).data;
          let mn = 765, mx = 0;
          for (let p = 0; p < d.length; p += 4 * 97) {
            const v = d[p] + d[p + 1] + d[p + 2];
            if (v < mn) mn = v;
            if (v > mx) mx = v;
          }
          variance = mx - mn;
        } catch (e) { variance = -1; }
        return { w: Math.round(r.width), h: Math.round(r.height), variance };
      });
      const notes = [...scene.childNodes].some((n) => n.nodeType === 8 && /NOTES:/.test(n.textContent || ""));
      return {
        scene: i + 1,
        title: ((scene.querySelector(".h-title") || scene.querySelector(".cover-main h1") || {}).textContent || "cover").slice(0, 46),
        lab: scene.dataset.lab || null,
        canvases: canvases.length,
        drawn: canvases.filter((c) => c.w > 4 && c.h > 4 && c.variance > 12).length,
        geometry: canvases,
        notes,
      };
    }, i);
    report.checks.push(check);
    console.log("scene", i + 1, JSON.stringify(check));
  }
} catch (e) {
  report.fatal = e.message;
}
report.errors = consoleErrors;
fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ scenes: report.scenes, errors: report.errors.slice(0, 5), fatal: report.fatal || null }, null, 1));
await browser.close();
