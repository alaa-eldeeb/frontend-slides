// Shared chromium launcher: /tmp cache -> workspace brotli -> npm-registry download.
import fs from "fs";
import zlib from "zlib";
import { execSync, execFileSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXEC_CACHE = "/tmp/sparticuz_exec.json";
const ALCACHE = "/tmp/al2.tar.br";

export function nssLibs() {
  const cands = [
    "/tmp/al2lib/lib",
    path.join(__dirname, "..", "..", "build", "nssbuild", "dist", "nspr", "lib"),
    "/tmp/lib",
    "/tmp",
  ];
  return cands.filter((p) => fs.existsSync(p)).join(":");
}

export async function launchChromium(extraArgs = []) {
  let execPath = null;
  for (const cand of ["/tmp/chromium", "/tmp/bsx/chromium"]) {
    if (fs.existsSync(cand)) { execPath = cand; break; }
  }
  if (!execPath && fs.existsSync(EXEC_CACHE)) {
    execPath = JSON.parse(fs.readFileSync(EXEC_CACHE, "utf8"));
    if (!fs.existsSync(execPath)) execPath = null;
  }
  if (!execPath) {
    let brotli = null;
    for (const p of [ALCACHE, path.join(__dirname, "..", "..", "build", "nssbuild", "al2.tar.br")]) {
      if (fs.existsSync(p)) { brotli = p; break; }
    }
    if (!brotli) {
      console.error("[launch] downloading al2.tar.br from npm registry mirror...");
      execFileSync("curl", ["-fsSL", "--max-time", "240", "-o", ALCACHE,
        "https://registry.npmmirror.com/@sparticuz/chromium/131.0.1/files/bin/al2.tar.br"], { stdio: "inherit" });
      brotli = ALCACHE;
    }
    fs.mkdirSync("/tmp/bsx", { recursive: true });
    fs.writeFileSync("/tmp/bsx/al2.tar", zlib.brotliDecompressSync(fs.readFileSync(brotli)));
    execSync("tar xf /tmp/bsx/al2.tar -C /tmp/bsx", { cwd: "/tmp/bsx" });
    execPath = "/tmp/bsx/chromium";
    fs.chmodSync(execPath, 0o755);
  }
  fs.writeFileSync(EXEC_CACHE, JSON.stringify(execPath));
  process.env.LD_LIBRARY_PATH = [nssLibs(), process.env.LD_LIBRARY_PATH].filter(Boolean).join(":");
  const { chromium } = await import("playwright");
  return chromium.launch({
    executablePath: execPath,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--force-color-profile=srgb", "--font-render-hinting=none", ...extraArgs],
  });
}
