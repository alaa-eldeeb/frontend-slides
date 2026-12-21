// doc-pdf.mjs — print a static HTML document to A4 PDF
import { chromium as pw } from "playwright";
import chromium from "@sparticuz/chromium";
import { resolve } from "path";

const HTML = resolve(process.argv[2]);
const OUTPUT = resolve(process.argv[3] || HTML.replace(/\.html$/, ".pdf"));

const browser = await pw.launch({
  executablePath: await chromium.executablePath(),
  args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2lib/lib:/home/user/frontend-slides/build/nssbuild/dist/nspr/lib:/home/user/frontend-slides/build/nssbuild/dist/Release/lib:/tmp" },
});
const page = await browser.newPage();
await page.goto("file://" + HTML, { waitUntil: "networkidle" });
await page.pdf({ path: OUTPUT, format: "A4", margin: { top: "18mm", bottom: "18mm", left: "16mm", right: "16mm" }, printBackground: true });
console.log("PDF saved:", OUTPUT);
await browser.close();
