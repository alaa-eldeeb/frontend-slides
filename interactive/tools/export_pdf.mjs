// export_pdf.mjs — export an interactive lecture (?pdf=1 mode) to landscape PDF,
// one 1920x1080 page per scene. Usage: node tools/export_pdf.mjs <html> [out.pdf]
import fs from "fs";
import path from "path";
import { launchChromium } from "../tests/launch.mjs";

const HTML = path.resolve(process.argv[2] || "dist/FFT_Interactive_Lecture.html");
const OUTPUT = path.resolve(process.argv[3] || HTML.replace(/\.html$/, ".pdf"));
const tmp = "/tmp/pdf_scenes";
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

const browser = await launchChromium();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto("file://" + HTML + "?pdf=1", { waitUntil: "load" });
await page.waitForTimeout(1200);
await page.evaluate(() => document.fonts.ready);

const n = await page.evaluate(() => document.querySelectorAll(".scene").length);
console.log("scenes:", n);
const shots = [];
for (let i = 0; i < n; i++) {
  await page.evaluate((idx) => {
    const scenes = document.querySelectorAll(".scene");
    scenes.forEach((s, j) => {
      if (j === idx) {
        s.classList.add("active");
        s.style.position = "relative";
        s.style.display = ""; s.style.opacity = "1"; s.style.visibility = "visible";
      } else { s.classList.remove("active"); s.style.display = "none"; }
    });
  }, i);
  await page.waitForTimeout(90);
  await page.evaluate((idx) => {
    const s = document.querySelectorAll(".scene")[idx];
    if (s) s.querySelectorAll(".reveal").forEach((el) => { el.style.opacity = "1"; el.style.transform = "none"; el.style.visibility = "visible"; });
  }, i);
  await page.waitForTimeout(40);
  const p = path.join(tmp, `scene-${String(i + 1).padStart(3, "0")}.png`);
  await page.screenshot({ path: p });
  shots.push(p);
  if ((i + 1) % 10 === 0 || i === n - 1) console.log("captured", i + 1, "/", n);
}
await browser.close();

const browser2 = await launchChromium();
const pdfPage = await browser2.newPage();
const imagesHtml = shots.map((p) => `<div class="page"><img src="data:image/png;base64,${fs.readFileSync(p).toString("base64")}" /></div>`).join("\n");
await pdfPage.setContent(`<html><head><style>
* { margin: 0; padding: 0; }
@page { size: 1920px 1080px; margin: 0; }
.page { width: 1920px; height: 1080px; page-break-after: always; overflow: hidden; }
img { width: 1920px; height: 1080px; display: block; object-fit: contain; }
</style></head><body>${imagesHtml}</body></html>`, { waitUntil: "load" });
await pdfPage.pdf({ path: OUTPUT, width: "1920px", height: "1080px", printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
await browser2.close();
console.log("PDF saved:", OUTPUT, fs.existsSync(OUTPUT) ? (fs.statSync(OUTPUT).size / 1e6).toFixed(1) + " MB" : "MISSING");
