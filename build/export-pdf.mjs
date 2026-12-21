// export-pdf.mjs — export a deck to landscape PDF, one 1920x1080 page per slide
// (adapted from scripts/export-pdf.sh: same capture pipeline, executablePath for sandboxed Chromium)
import { chromium as pw } from "playwright";
import chromium from "@sparticuz/chromium";
import { createServer } from "http";
import { readFileSync, existsSync, mkdirSync, unlinkSync, writeFileSync } from "fs";
import { join, extname, resolve } from "path";

const HTML = resolve(process.argv[2]);
const OUTPUT = resolve(process.argv[3] || HTML.replace(/\.html$/, ".pdf"));
const SERVE_DIR = resolve(HTML, "..");
const NAME = HTML.split("/").pop();

if (!existsSync(HTML)) { console.error("no such file:", HTML); process.exit(1); }

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "application/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff" };
const server = createServer((req, res) => {
  const p = join(SERVE_DIR, decodeURIComponent(req.url) === "/" ? NAME : decodeURIComponent(req.url));
  try { res.writeHead(200, { "Content-Type": MIME[extname(p)] || "text/plain" }); res.end(readFileSync(p)); }
  catch { res.writeHead(404); res.end("Not found"); }
});
const port = await new Promise((r) => server.listen(0, () => r(server.address().port)));

const exec = await chromium.executablePath();
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/al2lib/lib:/home/user/frontend-slides/build/nssbuild/dist/nspr/lib:/home/user/frontend-slides/build/nssbuild/dist/Release/lib:/tmp" };

const browser = await pw.launch({ executablePath: exec, args: chromium.args, env });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`http://localhost:${port}/`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(800);

const slideCount = await page.evaluate(() => document.querySelectorAll(".slide").length);
console.log("slides:", slideCount);

const tmp = resolve(SERVE_DIR, "..", "build", "pdf_tmp");
mkdirSync(tmp, { recursive: true });
const shots = [];
for (let i = 0; i < slideCount; i++) {
  await page.evaluate((idx) => {
    const slides = document.querySelectorAll(".slide");
    slides.forEach((slide, j) => {
      if (j === idx) {
        slide.style.display = ""; slide.style.opacity = "1"; slide.style.visibility = "visible";
        slide.style.position = "relative"; slide.style.transform = "none";
        slide.classList.add("active");
      } else { slide.style.display = "none"; slide.classList.remove("active"); }
    });
  }, i);
  await page.waitForTimeout(120);
  await page.evaluate((idx) => {
    const s = document.querySelectorAll(".slide")[idx];
    if (s) s.querySelectorAll(".reveal").forEach((el) => { el.style.opacity = "1"; el.style.transform = "none"; el.style.visibility = "visible"; });
  }, i);
  await page.waitForTimeout(60);
  const pth = join(tmp, `slide-${String(i + 1).padStart(3, "0")}.png`);
  await page.screenshot({ path: pth });
  shots.push(pth);
  if ((i + 1) % 10 === 0 || i === slideCount - 1) console.log("captured", i + 1, "/", slideCount);
}
await browser.close();

// assemble PDF
const browser2 = await pw.launch({ executablePath: exec, args: chromium.args, env });
const pdfPage = await browser2.newPage();
const imagesHtml = shots.map((p) => {
  const b64 = readFileSync(p).toString("base64");
  return `<div class="page"><img src="data:image/png;base64,${b64}" /></div>`;
}).join("\n");
const pdfHtml = `<!DOCTYPE html><html><head><style>
* { margin: 0; padding: 0; }
@page { size: 1920px 1080px; margin: 0; }
.page { width: 1920px; height: 1080px; page-break-after: always; overflow: hidden; }
.page:last-child { page-break-after: auto; }
img { width: 1920px; height: 1080px; display: block; object-fit: contain; }
</style></head><body>${imagesHtml}</body></html>`;
await pdfPage.setContent(pdfHtml, { waitUntil: "load" });
await pdfPage.pdf({ path: OUTPUT, width: "1920px", height: "1080px", printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
await browser2.close();
shots.forEach((p) => unlinkSync(p));
console.log("PDF saved:", OUTPUT, existsSync(OUTPUT) ? (readFileSync(OUTPUT).length / 1e6).toFixed(1) + " MB" : "MISSING");
server.close();
