// Cuts the band's chenda melam loop out of the recording again.
// Source (CC BY-SA 4.0, Shagil Kannur): https://commons.wikimedia.org/wiki/File:Chendamelam_at_Andaloor_kaavu_by_Shagil_Kannur.wav
// Run: node tools/chenda-loop.mjs <the recording or an excerpt of it> [seconds the excerpt starts at, in the source]
// FFMPEG=<path> if ffmpeg is not on the PATH. The excerpt the numbers below were chosen in has an offset of 0.
import { execFileSync } from "node:child_process";
import { existsSync, statSync, unlinkSync, writeFileSync } from "node:fs";

const [source, offset = "0"] = process.argv.slice(2);
if (!source) throw new Error("Give the recording as the first argument.");
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const RATE = 48000;
/** 32 beats of the steadiest lively part: the same strokes stand three seconds round both ends. */
const START = 121.015 - Number(offset), LENGTH = 23.046, LEAD = 0.5, FADE = 0.06;

const raw = execFileSync(ffmpeg, ["-v", "error", "-ss", String(START - 1), "-t", String(LENGTH + 2), "-i", source,
  "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 1e9 });
const x = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
const n = Math.round(LENGTH * RATE), first = RATE, fade = Math.round(FADE * RATE);
const loop = Float32Array.from(x.subarray(first, first + n));
// The last moment of the loop turns into what stood before its start, so it runs on into the start.
for (let i = 0; i < fade; i++) {
  const t = (i + 1) / fade, k = n - fade + i;
  loop[k] = loop[k] * Math.cos(t * Math.PI / 2) + x[first - fade + i] * Math.sin(t * Math.PI / 2);
}
// A rising end: the last eight beats grow by 4 dB (the joint falls back over the first beat).
const beat = n / 32;
for (let i = 0; i < n; i++) {
  const up = Math.max(0, (i - (n - 8 * beat)) / (8 * beat)), back = Math.max(0, 1 - i / beat);
  loop[i] *= 1 + 0.58 * Math.max(up, back);
}
let peak = 0;
for (const v of loop) peak = Math.max(peak, Math.abs(v));
const lead = Math.round(LEAD * RATE), out = new Float32Array(n + 2 * lead);
for (let i = 0; i < out.length; i++) out[i] = loop[(i - lead + n) % n] * (0.89 / peak);

const folder = existsSync("public/assets/music") ? "public/assets/music" : "../../public/assets/music";
const pcm = `${folder}/chenda-melam.f32`, file = `${folder}/chenda-melam.m4a`;
writeFileSync(pcm, Buffer.from(out.buffer));
execFileSync(ffmpeg, ["-v", "error", "-y", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", pcm,
  "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", file]);
unlinkSync(pcm);
console.log(`${file}: ${(statSync(file).size / 1024).toFixed(0)} KB, loopStart ${LEAD}, loopLength ${LENGTH}, ${(32 * 60 / LENGTH).toFixed(3)} beats a minute.`);
