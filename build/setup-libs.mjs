// setup-libs.mjs — extract chromium support libs (libnss3 etc.) once per sandbox
import zlib from "zlib"; import fs from "fs"; import { execSync } from "child_process";
if (!fs.existsSync("/tmp/al2lib/lib/libnss3.so")) {
  const buf = zlib.brotliDecompressSync(fs.readFileSync("node_modules/@sparticuz/chromium/bin/al2.tar.br"));
  fs.writeFileSync("/tmp/al2.tar", buf);
  fs.mkdirSync("/tmp/al2lib", { recursive: true });
  execSync("tar xf /tmp/al2.tar -C /tmp/al2lib");
}
process.env.LD_LIBRARY_PATH = "/tmp/al2lib/lib:/tmp";
