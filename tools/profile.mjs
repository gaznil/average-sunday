// node tools/profile.mjs  Where the processor's time goes in the walking view: the heaviest functions over five seconds.
import { chromium } from "playwright-core";
import { createServer } from "vite";
import {chip} from './chip.mjs'
await chip() // our turn, until this process ends

const server = await createServer({ server: { host: "127.0.0.1", port: 5184, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--window-size=1920,1080", "--enable-unsafe-webgpu", "--enable-gpu", "--use-angle=d3d11", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`http://127.0.0.1:5184/?scale=0.8333&rain=1&time=evening&${process.argv[2] ?? "off=menu&quality=high"}`);
await page.waitForFunction(() => window.__SUNDAY__?.ready || window.__SUNDAY__?.error, null, { timeout: 100000 });
const error = await page.evaluate(() => window.__SUNDAY__.error);
if (error) throw Error(error);
await page.waitForTimeout(3000);
const cdp = await page.context().newCDPSession(page);
await cdp.send("Profiler.enable");
await cdp.send("Profiler.start");
await page.waitForTimeout(5000);
const { profile } = await cdp.send("Profiler.stop");
const time = new Map(), nodes = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const total = new Map();
const label = (n) => `${n.callFrame.functionName || "(anonymous)"} ${n.callFrame.url.split("/").at(-1).split("?")[0]}:${n.callFrame.lineNumber + 1}`;
profile.samples.forEach((id, i) => {
  const d = profile.timeDeltas[i] / 1000, seen = new Set();
  time.set(label(nodes.get(id)), (time.get(label(nodes.get(id))) ?? 0) + d);
  for (let at = id; at; at = parent.get(at)) { const l = label(nodes.get(at)); if (!seen.has(l)) { seen.add(l); total.set(l, (total.get(l) ?? 0) + d); } }
});
const top = (map) => [...map].sort((a, b) => b[1] - a[1]).slice(0, 32).map(([l, ms]) => `${(ms / 50).toFixed(1).padStart(5)}%  ${l}`);
const [own, all] = [top(time), top(total)];
console.log("OWN TIME".padEnd(72) + "WITH EVERYTHING IT CALLS");
own.forEach((l, i) => console.log(l.padEnd(72) + (all[i] ?? "")));
await browser.close();
await server.close();
