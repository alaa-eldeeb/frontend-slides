import { chromium as pw } from "playwright";
import chromium from "@sparticuz/chromium";
const browser = await pw.launch({ executablePath: await chromium.executablePath(), args: chromium.args });
const page = await browser.newPage();
await page.setContent("<h1 style='font-family:Georgia'>probe ✓</h1>");
console.log("BROWSER OK:", await page.title() === "" ? "rendered" : "rendered");
await browser.close();
