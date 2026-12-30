// node tools/fps.mjs "" "mirror=0" "time=overcast" ...  Quick frame rate of the walking view for each setting. A pointer, not a verdict:
// tools/measure.mjs decides.
import { chromium } from "playwright-core";
import { createServer } from "vite";
import {chip} from './chip.mjs'
await chip() // our turn, until this process ends

const server = await createServer({ server: { host: "127.0.0.1", port: 5184, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: !process.env.SHOW, args: ["--window-size=1920,1080",
  "--enable-unsafe-webgpu", "--enable-gpu", "--use-angle=d3d11",
  // UNCAP=1 shows how much time is really left over instead of stopping at 60.
  ...(process.env.UNCAP ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : [])] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const setting of process.argv.slice(2)) {
  const opened = Date.now();
  await page.goto(`http://127.0.0.1:5184/?scale=0.8333&rain=1&time=evening&${setting}`);
  await page.waitForFunction(() => window.__SUNDAY__?.ready || window.__SUNDAY__?.error, null, { timeout: 30000 });
  const ready = (Date.now() - opened) / 1000;
  // Settled: one second in which no frame took longer than a tenth of a second.
  const worst = await page.evaluate(() => new Promise((done, fail) => {
    const start = performance.now();
    let last = start, calm = start, longest = 0;
    const tick = (now) => {
      const gap = now - last;
      last = now;
      longest = Math.max(longest, gap);
      if (gap > 100) calm = now;
      if (now - start > 25000) fail(Error(`Not settled after 25 s, longest frame ${Math.round(longest)} ms`));
      else if (now - calm > 1000) done(longest);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })).catch((e) => e.message.split("\n")[0]);
  const settled = (Date.now() - opened) / 1000 - 1;
  const [frames, seconds, draws, triangles] = await page.evaluate(() => new Promise((done) => {
    let n = 0;
    const start = performance.now();
    const tick = () => {
      n++;
      const passed = performance.now() - start, s = window.__SUNDAY__;
      passed < 3000 ? requestAnimationFrame(tick) : done([n, passed / 1000, s.drawCalls, s.triangles]);
    };
    requestAnimationFrame(tick);
  }));
  const start = `first frame ${ready.toFixed(1)} s, settled ${settled.toFixed(1)} s, longest frame ${typeof worst === "number" ? Math.round(worst) + " ms" : worst}`;
  const chip = await page.evaluate(() => window.__SUNDAY__.backend + " " + window.__SUNDAY__.renderer);
  console.log(`${(frames / seconds).toFixed(1).padStart(5)} fps  ${draws} draws  ${triangles} triangles  ${start}  ${chip}  ${setting || "everything on"}`);
}
await browser.close();
await server.close();
