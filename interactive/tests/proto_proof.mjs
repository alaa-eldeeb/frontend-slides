// proto_proof.mjs — interaction proof for the art-directed prototype.
// Drives every control of the six prototype scenes in a real browser and
// asserts the recomputed readouts against dsp.js truth. Also exercises the
// transport (play/pause/step/reset/keyboard).
// Usage: node tests/proto_proof.mjs            (from interactive/)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { launchChromium } from "./launch.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "..", "tests", "shots_proto");
fs.mkdirSync(outDir, { recursive: true });

const results = [];
const say = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`);
};

const browser = await launchChromium();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const consoleErrors = [];
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
page.on("pageerror", (e) => consoleErrors.push("pageerror: " + e.message));
await page.goto("file:///home/user/frontend-slides/interactive/prototype.html", { waitUntil: "load" });
await page.waitForTimeout(700);

const nScenes = await page.evaluate(() => Engine.scenes.length);
say("engine loads 6 prototype scenes", nScenes === 6, `scenes=${nScenes}`);

async function goScene(i) {
  await page.evaluate((n) => Engine.goTo(n), i);
  await page.waitForTimeout(250);
}
async function readouts(i) {
  return page.evaluate((n) => {
    const sec = document.querySelector(`#scene-${n + 1} .lab-root`);
    return Array.from(sec.querySelectorAll(".irv")).map((v) => v.textContent.trim());
  }, i);
}
async function setSlider(i, which, val) {
  await page.evaluate(([n, w, v]) => {
    const inputs = document.querySelectorAll(`#scene-${n + 1} .lab-root .inst-slider input`);
    const inp = inputs[w];
    inp.value = v;
    inp.dispatchEvent(new Event("input", { bubbles: true }));
  }, [i, which, val]);
  await page.waitForTimeout(250);
}
const approx = (a, b, tol) => Math.abs(a - b) <= tol;

/* ---- scene 2: aliasing lab ---- */
await goScene(1);
let r = await readouts(1);
say("aliasing defaults", r[0] === "620 Hz" && r[1] === "400 Hz" && approx(parseFloat(r[2]), 180, 0.5), r.join(" | "));
await setSlider(1, 0, 1000);            // f0 = 1000
r = await readouts(1);
say("aliasing f0 slider recomputes alias", r[0] === "1000 Hz" && approx(parseFloat(r[2]), 200, 0.5), r.join(" | "));
await setSlider(1, 1, 800);             // fs = 800 -> alias |1000-800| = 200
r = await readouts(1);
say("aliasing fs slider recomputes alias", approx(parseFloat(r[2]), 200, 0.5), r.join(" | "));
await page.screenshot({ path: path.join(outDir, "proof_aliasing.png") });

/* ---- scene 3: DFT phasors ---- */
await goScene(2);
await setSlider(2, 0, 0);
r = await readouts(2);
// X[0] = sum x[n] = N*1 = 16 exactly (tones sum to ~0 over the record)
say("phasors k=0 gives X[0]=sum x[n]=16", approx(parseFloat(r[3]), 16, 0.02), r.join(" | "));
await setSlider(2, 0, 3);
r = await readouts(2);
// x includes 1.4*cos(2π3n/N): X[3] = 1.4*N/2 = 11.2
say("phasors k=3 gives |X[3]|=11.2 (computed vs fft truth shown)", approx(parseFloat(r[3]), 11.2, 0.02), r.join(" | "));
await page.screenshot({ path: path.join(outDir, "proof_phasors.png") });

/* ---- scene 4: butterfly ---- */
await goScene(3);
r = await readouts(3);
say("butterfly self-checks against dsp.fft", r[1] === "yes", r.join(" | "));
await setSlider(3, 0, 3);
r = await readouts(3);
// X[0] of x0=[3,1,-2,4,0,2,-1,5] is the sum = 12
say("butterfly stage 3 exposes X[0]=12", r[0] === "3 / 3" && approx(parseFloat(r[3]), 12, 0.01), r.join(" | "));
await page.screenshot({ path: path.join(outDir, "proof_butterfly.png") });

/* ---- scene 5: reconstruction ---- */
await goScene(4);
await setSlider(4, 0, 1);
r = await readouts(4);
const rms1 = parseFloat(r[1]);
say("reconstruction with 1 bin pair is approximate", rms1 > 0.1, r.join(" | "));
await setSlider(4, 0, 17);
r = await readouts(4);
// the signal's tones sit at bins 3, 11 and 17: exact once bin 17 is included
say("reconstruction exact when the last tone's bin is included", r[1] === "0 (exact)", r.join(" | "));
await page.screenshot({ path: path.join(outDir, "proof_reconstruction.png") });

/* ---- scene 6: OFDM ---- */
await goScene(5);
await setSlider(5, 3, 0);               // noise off: the verified chain is exact
r = await readouts(5);
say("ofdm sigma=0 recovers the constellation exactly (EVM 0)", r[1] === "0.00%" && /of \d+ requested/.test(r[3]), r.join(" | "));
await setSlider(5, 3, 0.06);
r = await readouts(5);
const evm0 = parseFloat(r[1]);
await setSlider(5, 3, 0.25);            // noise sigma
r = await readouts(5);
const evm1 = parseFloat(r[1]);
say("ofdm noise sigma raises EVM", evm1 > evm0 + 1, `evm ${evm0}% -> ${evm1}%`);
const bitsBefore = r[2];
await page.click(`#scene-6 .lab-root .inst-btn`);
await page.waitForTimeout(250);
r = await readouts(5);
say("ofdm new-random-bits changes the record", r[2] !== bitsBefore, `${bitsBefore} -> ${r[2]}`);
await setSlider(5, 0, 64);              // N = 64
r = await readouts(5);
say("ofdm runs at N=64", r[1] !== "" && /%$/.test(r[1]), r.join(" | "));
await page.screenshot({ path: path.join(outDir, "proof_ofdm.png") });

/* ---- transport: play / pause / step / reset / keyboard ---- */
await goScene(1);
const clock0 = await page.evaluate(() => { Engine.playing = false; Engine.clock = 0; return Engine.clock; });
await page.keyboard.press("p");                       // play
await page.waitForTimeout(500);
const clock1 = await page.evaluate(() => { Engine.playing = false; return Engine.clock; });
say("keyboard P starts playback (clock advances)", clock1 > clock0, `clock ${clock0} -> ${clock1.toFixed(2)}`);
await page.keyboard.press("r");                       // reset
const clock2 = await page.evaluate(() => Engine.clock);
say("keyboard R resets the animation", clock2 === 0, `clock=${clock2}`);
await page.keyboard.press(".");                       // step
const clock3 = await page.evaluate(() => Engine.clock);
say("keyboard . steps the animation", clock3 > 0, `clock=${clock3.toFixed(2)}`);
await page.keyboard.press("ArrowRight");
const idx = await page.evaluate(() => Engine.current);
say("keyboard ArrowRight advances the scene", idx === 2, `current=${idx}`);

/* ---- console ---- */
say("no console errors during the whole proof", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));

const passed = results.filter((x) => x.ok).length;
fs.writeFileSync(path.join(__dirname, "prototype_proof.json"),
  JSON.stringify({ passed, failed: results.length - passed, results }, null, 2));
console.log(`\nTOTAL ${passed} passed, ${results.length - passed} failed`);
await browser.close();
process.exit(passed === results.length ? 0 : 1);
