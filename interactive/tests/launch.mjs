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
    "/tmp/al2lib",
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
    const binDir = path.join(__dirname, "..", "..", "build", "node_modules", "@sparticuz", "chromium", "bin");
    fs.mkdirSync("/tmp/bsx", { recursive: true });
    fs.mkdirSync("/tmp/al2lib", { recursive: true });
    // 1) the browser binary: chromium.br (or inside al2.tar for older packaging)
    if (fs.existsSync("/tmp/bsx/chromium")) {
      execPath = "/tmp/bsx/chromium";
    } else if (fs.existsSync(path.join(binDir, "chromium.br"))) {
      fs.writeFileSync("/tmp/bsx/chromium", zlib.brotliDecompressSync(fs.readFileSync(path.join(binDir, "chromium.br"))));
      execPath = "/tmp/bsx/chromium";
      fs.chmodSync(execPath, 0o755);
    }
    // 2) shared libraries (NSS etc.) from al2.tar.br
    let brotli = null;
    for (const p of [ALCACHE, path.join(binDir, "al2.tar.br"), path.join(__dirname, "..", "..", "build", "nssbuild", "al2.tar.br")]) {
      if (fs.existsSync(p)) { brotli = p; break; }
    }
    if (brotli && !fs.existsSync("/tmp/al2lib/lib/libnss3.so") && !fs.existsSync("/tmp/al2lib/lib/nss/libnss3.so")) {
      fs.writeFileSync("/tmp/bsx/al2.tar", zlib.brotliDecompressSync(fs.readFileSync(brotli)));
      execSync("tar xf /tmp/bsx/al2.tar -C /tmp/al2lib", { cwd: "/tmp/al2lib" });
    }
    if (!execPath && fs.existsSync("/tmp/al2lib/chromium")) {
      execPath = "/tmp/al2lib/chromium";
      fs.chmodSync(execPath, 0o755);
    }
    if (!execPath) throw new Error("chromium binary not found in @sparticuz/chromium package");
  }
  fs.writeFileSync(EXEC_CACHE, JSON.stringify(execPath));
  process.env.LD_LIBRARY_PATH = [nssLibs(), process.env.LD_LIBRARY_PATH].filter(Boolean).join(":");
  const { chromium } = await import("playwright");
  return chromium.launch({
    executablePath: execPath,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--force-color-profile=srgb", "--font-render-hinting=none", ...extraArgs],
  });
}
