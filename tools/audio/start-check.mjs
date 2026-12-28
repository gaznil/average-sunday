// Renders the first 12 s of the morning start soundscape vs 12 s of the live street (no GPU, port 5192).
// Compares loudness and share of energy above 4 kHz (start may not be thinner than the street) and checks smooth crossfade + bird/splat cues.
// Usage: node tools/audio/start-check.mjs
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";

// A worktree has a public/ of its own without the downloaded sounds, which are in the main folder's.
const publicDir = existsSync("public/assets/sound") ? "public" : "../../public";
const server = await createServer({ publicDir, server: { host: "127.0.0.1", port: 5192, strictPort: true }, logLevel: "error" });
const errors = [];
let browser;
let data;

try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--disable-gpu"] });
  const page = await browser.newPage();
  page.setDefaultTimeout(45000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") errors.push(m.text()); });
  await page.goto("http://127.0.0.1:5192/tools/audio/check.html");
  await page.waitForFunction(() => window.parts?.startCompare);
  data = await page.evaluate(() => window.parts.startCompare());
} finally {
  await browser?.close();
  await server.close();
}

mkdirSync("captures/audio", { recursive: true });
const pcm = Buffer.from(data.wav, "base64");
const head = Buffer.alloc(44);
head.write("RIFF");
head.writeUInt32LE(36 + pcm.length, 4);
head.write("WAVEfmt ", 8);
head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20);
head.writeUInt16LE(2, 22);
head.writeUInt32LE(32000, 24);
head.writeUInt32LE(128000, 28);
head.writeUInt16LE(4, 32);
head.writeUInt16LE(16, 34);
head.write("data", 36);
head.writeUInt32LE(pcm.length, 40);
writeFileSync("captures/audio/start.wav", Buffer.concat([head, pcm]));

const fails = [...errors];
const must = (ok, msg) => { if (!ok) fails.push(msg); };

const s = data.start;
const st = data.street;
const cf = data.crossfade;
const bc = data.birdCues;

console.log(
  `start (12 s):  ${s.rmsDb.toFixed(1)} dBFS, peak ${(20 * Math.log10(s.peak || 1e-9)).toFixed(1)} dB, `
  + `>4 kHz share ${(s.hfShare * 100).toFixed(2)}%`,
);
console.log(
  `street (12 s): ${st.rmsDb.toFixed(1)} dBFS, peak ${(20 * Math.log10(st.peak || 1e-9)).toFixed(1)} dB, `
  + `>4 kHz share ${(st.hfShare * 100).toFixed(2)}%`,
);
console.log(
  `crossfade: before ${cf.beforeDb.toFixed(1)} dBFS -> after ${cf.afterDb.toFixed(1)} dBFS, max sample jump ${cf.maxJump.toFixed(4)}`,
);
console.log(`bird cues: crow ${bc.crow.toFixed(1)} dB, splat ${bc.splat.toFixed(1)} dB`);

must(s.rmsDb > -30 && s.rmsDb < -12, `start loudness out of warm range: ${s.rmsDb.toFixed(1)} dBFS`);
must(s.rmsDb >= st.rmsDb - 4.5, `start too quiet compared to street (${s.rmsDb.toFixed(1)} vs ${st.rmsDb.toFixed(1)} dBFS)`);
must(s.peak < 0.92, `start peak too high: ${s.peak.toFixed(3)}`);
must(s.quietest > -48, `start has silent drop-out: ${s.quietest.toFixed(1)} dBFS`);
must(s.hfShare <= st.hfShare + 0.005, `start thinner than street (>4 kHz ${(s.hfShare * 100).toFixed(2)}% > ${(st.hfShare * 100).toFixed(2)}%)`);
must(s.hfShare < 0.10, `start has too much >4 kHz hiss: ${(s.hfShare * 100).toFixed(2)}%`);
must(cf.maxJump < 0.14, `crossfade has click/jump: ${cf.maxJump.toFixed(4)}`);
must(bc.crow > -38, `crow cue too quiet: ${bc.crow.toFixed(1)} dB`);
must(bc.splat > -38, `splat cue too quiet: ${bc.splat.toFixed(1)} dB`);

console.log(fails.length ? `FAIL\n${fails.join("\n")}` : "PASS (captures/audio/start.wav)");
process.exitCode = fails.length ? 1 : 0;
