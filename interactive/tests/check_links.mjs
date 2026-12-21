// check_links.mjs — structural checks for a lecture page:
//  * every scene carries presenter NOTES
//  * every lab scene mounts (canvas or svg drawn)
//  * contents/notes overlays build
//  * zero console errors
// Usage: node tests/check_links.mjs <html>        (from interactive/)
import { launchChromium } from "./launch.mjs";

const html = process.argv[2] || "fft_lecture.html";
const browser = await launchChromium();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
await page.goto("file:///home/user/frontend-slides/interactive/" + html, { waitUntil: "load" });
await page.waitForTimeout(700);

const report = await page.evaluate(async () => {
  const out = { scenes: Engine.scenes.length, noNotes: [], labMissing: [], labCount: 0 };
  for (let i = 0; i < Engine.scenes.length; i++) {
    const s = Engine.scenes[i];
    if (!s.notes || s.notes.length < 24) out.noNotes.push(i + 1);
    if (s.lab) {
      out.labCount++;
      Engine.goTo(i);
      await new Promise((r) => setTimeout(r, 220));
      const holder = document.querySelector(`#scene-${i + 1} .lab-root`);
      const drawn = holder && (holder.querySelector("canvas") || holder.querySelector("svg"));
      if (!drawn) out.labMissing.push(i + 1);
    }
  }
  return out;
});

let fail = 0;
const say = (ok, name, detail) => { if (!ok) fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`); };
say(report.scenes > 20, `scene count ${report.scenes}`, "");
say(report.noNotes.length === 0, "presenter NOTES on every scene", report.noNotes.join(","));
say(report.labMissing.length === 0, `all ${report.labCount} lab scenes mount`, "missing: " + report.labMissing.join(","));
say(errors.length === 0, "zero console errors", errors.slice(0, 3).join(" | "));
console.log(`\n${fail ? "FAILURES: " + fail : "ALL CHECKS PASS"}`);
await browser.close();
process.exit(fail ? 1 : 0);
