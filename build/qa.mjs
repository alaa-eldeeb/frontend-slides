// qa.mjs — load a deck headless, run structural checks, capture sample screenshots
import { chromium as pw } from "playwright";
import chromium from "@sparticuz/chromium";
import { createServer } from "http";
import { readFileSync, mkdirSync, existsSync } from "fs";
import { join, extname, resolve } from "path";

const HTML = resolve(process.argv[2]);
const SHOT_DIR = process.argv[3] || "build/qa_shots";
const SERVE_DIR = resolve(HTML, "..");
const NAME = HTML.split("/").pop();

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "application/javascript", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = createServer((req, res) => {
  const p = join(SERVE_DIR, decodeURIComponent(req.url) === "/" ? NAME : decodeURIComponent(req.url));
  try { res.writeHead(200, { "Content-Type": MIME[extname(p)] || "text/plain" }); res.end(readFileSync(p)); }
  catch { res.writeHead(404); res.end("nf"); }
});
const port = await new Promise((r) => server.listen(0, () => r(server.address().port)));

const browser = await pw.launch({
  executablePath: await chromium.executablePath(),
  args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/home/user/frontend-slides/build/nssbuild/dist/nspr/lib:/home/user/frontend-slides/build/nssbuild/dist/Release/lib" },
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on("console", (m) => { if (m.type() === "error") console.log("PAGE ERROR:", m.text().slice(0, 200)); });
page.on("pageerror", (e) => console.log("PAGE EXCEPTION:", String(e).slice(0, 300)));
await page.goto(`http://localhost:${port}/`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);

const report = await page.evaluate(() => {
  const out = { problems: [], info: {} };
  // normalize reveal transforms before measuring (kill transition so layout settles)
  document.querySelectorAll(".reveal").forEach((el) => {
    el.style.transition = "none"; el.style.opacity = "1"; el.style.transform = "none";
  });
  const slides = [...document.querySelectorAll(".slide")];
  out.info.slides = slides.length;
  out.info.katex = document.querySelectorAll(".katex").length;
  out.info.mathSpans = document.querySelectorAll(".m, .mb").length;
  out.info.katexErrors = document.querySelectorAll(".katex-error, .katex .katex-html .mord.error, .katex-error").length;
  // katex render error check: look for elements with class 'katex-error' style color red text 'Error'
  out.info.renderErrors = [...document.querySelectorAll(".katex")].filter((k) => /Error/.test(k.textContent)).length;
  let noNotes = 0, overflow = [], emptySvg = 0;
  slides.forEach((sl, i) => {
    const hasNotes = [...sl.childNodes].some((n) => n.nodeType === 8 && /NOTES:/.test(n.nodeValue || ""));
    if (!hasNotes) noNotes++;
    const frame = sl.querySelector(".frame");
    if (frame) {
      if (frame.scrollHeight > 1080 + 2) overflow.push(`${i + 1}:frame ${frame.scrollHeight}`);
      const body = sl.querySelector(".s-body");
      if (body && body.scrollHeight > body.clientHeight + 2) overflow.push(`${i + 1}:body ${body.scrollHeight}>${body.clientHeight}`);
      if (body && body.scrollWidth > body.clientWidth + 2) overflow.push(`${i + 1}:bodyW ${body.scrollWidth}>${body.clientWidth}`);
    }
    sl.querySelectorAll("svg[data-plot]").forEach((s) => { if (s.childNodes.length === 0) emptySvg++; });
  });
  out.info.slidesWithoutNotes = noNotes;
  out.info.emptyPlots = emptySvg;
  out.overflow = overflow;
  // navigation test
  return out;
});
console.log(JSON.stringify(report, null, 2));

// navigation test
const nav = await page.evaluate(async () => {
  const before = window.presentation.currentSlide;
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
  const after = window.presentation.currentSlide;
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
  const back = window.presentation.currentSlide;
  return { before, after, back };
});
console.log("NAV:", JSON.stringify(nav));

// screenshots
mkdirSync(SHOT_DIR, { recursive: true });
const n = await page.evaluate(() => document.querySelectorAll(".slide").length);
const picks = new Set([1, 2, 3, 4, 5, 6, 8, 11, 14, 16, 18, 19, 22, 24, 25, 27, 30, 31, 32, 33, 34, 36, 39, 40].filter((i) => i <= n));
for (const i of picks) {
  await page.evaluate((idx) => {
    const slides = document.querySelectorAll(".slide");
    slides.forEach((s, j) => {
      if (j === idx - 1) {
        s.style.display = ""; s.style.opacity = "1"; s.style.visibility = "visible"; s.style.position = "relative"; s.style.transform = "none";
        s.classList.add("active", "visible");
        s.querySelectorAll(".reveal").forEach((el) => { el.style.opacity = "1"; el.style.transform = "none"; });
      } else { s.style.display = "none"; s.classList.remove("active", "visible"); }
    });
  }, i);
  await page.waitForTimeout(80);
  await page.screenshot({ path: join(SHOT_DIR, `${NAME.replace(".html", "")}-${String(i).padStart(2, "0")}.png`) });
}
console.log("screenshots:", picks.size, "->", SHOT_DIR);
await browser.close();
server.close();
