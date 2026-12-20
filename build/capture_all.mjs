// capture_all.mjs — screenshot EVERY slide of a deck for visual inspection
import { chromium as pw } from "playwright";
import chromium from "@sparticuz/chromium";
import { createServer } from "http";
import { readFileSync, mkdirSync } from "fs";
import { join, extname, resolve } from "path";

const HTML = resolve(process.argv[2]);
const SHOT_DIR = process.argv[3] || "qa_all";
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
await page.goto(`http://localhost:${port}/`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);

mkdirSync(SHOT_DIR, { recursive: true });
const n = await page.evaluate(() => document.querySelectorAll(".slide").length);
for (let i = 1; i <= n; i++) {
  await page.evaluate((idx) => {
    const slides = document.querySelectorAll(".slide");
    slides.forEach((s, j) => {
      if (j === idx - 1) {
        s.style.display = ""; s.style.opacity = "1"; s.style.visibility = "visible"; s.style.position = "relative"; s.style.transform = "none";
        s.classList.add("active", "visible");
        s.querySelectorAll(".reveal").forEach((el) => { el.style.opacity = "1"; el.style.transform = "none"; });
      } else { s.style.display = "none"; s.classList.remove("active", "visible"); }
    });
    // freeze transitions like qa
    document.querySelectorAll(".reveal").forEach((el) => { el.style.transition = "none"; });
  }, i);
  await page.waitForTimeout(60);
  const buf = await page.screenshot({ type: "png" });
  const { writeFileSync } = await import("fs");
  writeFileSync(join(SHOT_DIR, `${String(i).padStart(2, "0")}.png`), buf);
}
console.log(`captured ${n} slides -> ${SHOT_DIR}`);
await browser.close();
server.close();
