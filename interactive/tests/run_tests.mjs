// run_tests.mjs — reproducible numerical tests for the interactive DSP lectures.
// Usage: node tests/run_tests.mjs            (exit 0 = all pass)
//        node tests/run_tests.mjs --write    (regenerate tests/expected_output.txt)
// The suite asserts golden values in-code and prints a deterministic report;
// tests/expected_output.txt is the recorded output of a passing run.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mod = await import("../lib/dsp.js");
const api = mod.default || mod;

let pass = 0, fail = 0;
const lines = [];
function ok(name, cond, detail = "") {
  if (cond) pass++; else fail++;
  lines.push(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`);
}
const r = (a) => JSON.stringify((a.re || a).map ? (a.re || a).map((v) => +v.toFixed(9)) : a);
const maxErr = (a, b) => {
  const ar = a.re || a, br = b.re || b;
  const ai = a.im || ar.map(() => 0), bi = b.im || br.map(() => 0);
  let m = 0;
  for (let i = 0; i < Math.max(ar.length, br.length); i++)
    m = Math.max(m, Math.abs((ar[i] || 0) - (br[i] || 0)), Math.abs((ai[i] || 0) - (bi[i] || 0)));
  return m;
};

/* ---------- 1. golden case from the specification ---------- */
{
  const x = api.fromReal([1, 2, 3, 4, 5, 6, 7]), h = api.fromReal([1, 1]);
  const exp = [1, 3, 5, 7, 9, 11, 13, 7];
  const ols = api.overlapSave(x, h, 4, 2);
  ok("OLS spec case x=1..7 h=[1,1] N=4 M=2", maxErr(ols.y, exp) < 1e-9, r(ols.y.re));
  const blocks = ols.blocks.map((b) => r(b.block.re));
  ok("OLS spec block decomposition",
    blocks.join("|") === "[0,1,2,3]|[3,4,5,6]|[6,7,0,0]", blocks.join("|"));
  ok("OLS spec kept slices",
    ols.blocks.map((b) => r(b.kept.re)).join("|") === "[1,3,5]|[7,9,11]|[13,7]",
    ols.blocks.map((b) => r(b.kept.re)).join("|"));
  const x6 = api.fromReal([1, 2, 3, 4, 5, 6]);
  ok("OLS tail-flush block when input ends on boundary",
    maxErr(api.overlapSave(x6, h, 4, 2).y, [1, 3, 5, 7, 9, 11, 6]) < 1e-9,
    r(api.overlapSave(x6, h, 4, 2).y.re));
  ok("OLA spec case", maxErr(api.overlapAdd(x, h, 3).y, exp) < 1e-9, r(api.overlapAdd(x, h, 3).y.re));
}

/* ---------- 2. OLA & OLS vs direct linear convolution, real sweep ---------- */
{
  let worst = 0, cases = 0;
  for (const nx of [1, 2, 3, 4, 5, 6, 7, 8, 11, 16, 17, 31]) {
    for (const mh of [1, 2, 3, 4, 5, 8]) {
      const x = api.fromReal(Array.from({ length: nx }, (_, i) => Math.sin(1.7 * i + 0.3) * (1 + (i % 5))));
      const h = api.fromReal(Array.from({ length: mh }, (_, i) => Math.cos(0.9 * i + 1.1)));
      const lin = api.convLinear(x, h);
      for (const N of [mh, mh + 1, mh + 3, mh + 7]) {
        const e = maxErr(api.overlapSave(x, h, N, mh).y, lin);
        worst = Math.max(worst, e); cases++;
        if (e >= 1e-9) ok(`OLS sweep nx=${nx} mh=${mh} N=${N}`, false, "err " + e);
      }
      for (const L of [1, 2, 3, mh, mh + 2, 2 * mh + 1]) {
        const e = maxErr(api.overlapAdd(x, h, L).y, lin);
        worst = Math.max(worst, e); cases++;
        if (e >= 1e-9) ok(`OLA sweep nx=${nx} mh=${mh} L=${L}`, false, "err " + e);
      }
    }
  }
  ok(`OLS+OLA real sweep (${cases} cases) vs convLinear`, worst < 1e-9, "max err " + worst.toExponential(2));
}

/* ---------- 3. complex-valued sweep (functions accept complex input) ---------- */
{
  const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5)(7);
  let worst = 0, cases = 0;
  for (const nx of [3, 5, 9, 14]) {
    for (const mh of [1, 2, 4, 6]) {
      const x = { re: [], im: [] }, h = { re: [], im: [] };
      for (let i = 0; i < nx; i++) { x.re.push(rnd()); x.im.push(rnd()); }
      for (let i = 0; i < mh; i++) { h.re.push(rnd()); h.im.push(rnd()); }
      const lin = api.convLinear(x, h);
      for (const N of [mh, mh + 2, mh + 5]) {
        worst = Math.max(worst, maxErr(api.overlapSave(x, h, N, mh).y, lin)); cases++;
      }
      for (const L of [1, 3, mh + 1]) {
        worst = Math.max(worst, maxErr(api.overlapAdd(x, h, L).y, lin)); cases++;
      }
    }
  }
  ok(`OLS+OLA complex sweep (${cases} cases) vs convLinear`, worst < 1e-9, "max err " + worst.toExponential(2));
}

/* ---------- 4. DSP self-tests (impulse/constant/single-bin/complex/random/round-trip/circ.conv/OFDM) ---------- */
{
  const res = api.selfTests();
  const bad = res.filter((t) => !t.pass);
  ok(`DSP.selfTests (${res.length} tests)`, bad.length === 0, bad.map((b) => b.name).join(", "));
}

/* ---------- 5. locked OFDM N=4 reference (golden values) ---------- */
{
  const o = api.ofdmReference();
  const str = (z) => { const s = []; for (let i = 0; i < z.re.length; i++) s.push(api.cstr({ re: z.re[i], im: z.im[i] })); return s.join(","); };
  ok("OFDM x = [0.5,-0.5j,0.5,0.5j]", str(o.x) === "0.5,−0.5j,0.5,0.5j", str(o.x));
  ok("OFDM H = [1+0.5j,1.5,1-0.5j,0.5]", str(o.H) === "1 + 0.5j,1.5,1 − 0.5j,0.5", str(o.H));
  ok("OFDM Y = X.*H = [1+0.5j,-1.5,1-0.5j,0.5]", str(o.Y) === "1 + 0.5j,-1.5,1 − 0.5j,0.5", str(o.Y));
  ok("OFDM X\u0302 = [1,-1,1,1]", str(o.Xh) === "1,-1,1,1", str(o.Xh));
  ok("OFDM r = x circ-conv h", str(o.r) === "0.25,−0.25j,0.75,0.75j", str(o.r));
}

/* ---------- 6. leakage/scalloping numbers quoted in the lecture (27.5 Hz example) ---------- */
{
  // fs 5120, N 1024, rect window, tone 27.5 Hz, A 1.0 -> bins 5,6 read 0.60632/0.66429
  const fs = 5120, N = 1024, f0 = 27.5;
  const rec = Array.from({ length: N }, (_, n) => Math.cos(2 * Math.PI * f0 * n / fs));
  const w = api.windows.rect(N);
  const buf = api.fromReal(rec.map((v, i) => v * w[i]));
  const X = api.fft(buf);
  const mag = (k) => 2 * Math.hypot(X.re[k], X.im[k]) / N;
  ok("27.5 Hz bins 5/6 = 0.60632/0.66429", Math.abs(mag(5) - 0.60632) < 5e-4 && Math.abs(mag(6) - 0.66429) < 5e-4,
    mag(5).toFixed(5) + "/" + mag(6).toFixed(5));
  const sincHalf = Math.abs(Math.sin(Math.PI * 0.5) / (Math.PI * 0.5)); // analytic scalloping at Δ=0.5
  ok("scalloping factor |sinc(0.5)| = 0.63662", Math.abs(sincHalf - 0.63662) < 1e-5, sincHalf.toFixed(5));
  ok("27.5 Hz half-bin offset (worst case)", Math.abs((27.5 / (fs / N)) % 1 - 0.5) < 1e-12, ((27.5 / (fs / N)) % 1).toFixed(3));
}

/* ---------- 8. round-trip error growth with N (empirical) ---------- */
{
  let worst = 0, detail = [];
  for (const N of [64, 256, 1024, 4096, 16384]) {
    const rr = api.rng(900 + N);
    const xg = api.zeros(N);
    for (let i = 0; i < N; i++) { xg.re[i] = rr() * 2 - 1; xg.im[i] = rr() * 2 - 1; }
    const yg = api.ifft(api.fft(xg, N), N);
    let e = 0;
    for (let i = 0; i < N; i++) e = Math.max(e, Math.abs(yg.re[i] - xg.re[i]), Math.abs(yg.im[i] - xg.im[i]));
    worst = Math.max(worst, e);
    detail.push(`N=${N}:${e.toExponential(1)}`);
  }
  ok(`round-trip error growth (N=64..16384)`, worst < 1e-12, `machine precision all N (${detail.join(" ")})`);
}

/* ---------- 9. PAPR measurement (numbers quoted in the lecture) ---------- */
{
  const rng2 = api.rng(20240611);
  const paprs = [];
  for (let s = 0; s < 4000; s++) {
    const bits = []; for (let i = 0; i < 64 * 2; i++) bits.push(rng2() < 0.5 ? 0 : 1);
    const syms = api.qpsk(bits);
    const { X } = api.mapSubcarriers(syms, 64, 48);
    const x = api.ifft({ re: X.re, im: X.im }, 64);
    let pk = 0, av = 0;
    for (let n = 0; n < 64; n++) { const p = x.re[n] * x.re[n] + x.im[n] * x.im[n]; pk = Math.max(pk, p); av += p; }
    paprs.push(10 * Math.log10(pk / (av / 64)));
  }
  paprs.sort((a, b) => a - b);
  const mean = paprs.reduce((a, b) => a + b, 0) / paprs.length;
  const p95 = paprs[Math.floor(0.95 * paprs.length)];
  ok(`PAPR measured (N=64, 48 active QPSK, 4000 sym, seed 20240611)`, mean > 5 && mean < 9 && p95 < 11,
    `mean ${mean.toFixed(2)} dB, p95 ${p95.toFixed(2)} dB`);
}

const report = lines.join("\n") + `\n\nTOTAL ${pass} passed, ${fail} failed\n`;
process.stdout.write(report);
if (process.argv.includes("--write")) {
  fs.writeFileSync(path.join(__dirname, "expected_output.txt"), report);
  console.log("wrote tests/expected_output.txt");
}
process.exit(fail ? 1 : 0);
