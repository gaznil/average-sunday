// node tools/startup.mjs ["mirror=0" ...]  Where the first visit's loading time goes. Each setting gets a fresh browser with empty caches.
import { chromium } from "playwright-core";
import { createServer } from "vite";
import {chip} from './chip.mjs'
await chip() // our turn, until this process ends

const server = await createServer({ server: { host: "127.0.0.1", port: 5185, strictPort: true }, logLevel: "error" });
await server.listen();
await server.warmupRequest("/src/core/main.ts");
const settings = process.argv.slice(2);
for (const setting of settings.length ? settings : [""]) {
  const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-gpu", "--use-angle=d3d11"] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(() => {
    const log = (window.__log = { frames: [], pipelines: 0, sync: 0, syncMs: 0 });
    const wrap = (name, sync) => {
      const old = GPUDevice.prototype[name];
      GPUDevice.prototype[name] = function (...a) {
        log.pipelines++;
        const t = performance.now(), r = old.apply(this, a);
        if (sync) { log.sync++; log.syncMs += performance.now() - t; }
        return r;
      };
    };
    wrap("createRenderPipeline", true);
    wrap("createRenderPipelineAsync", false);
    let last = 0;
    const tick = (t) => { if (t - last > 150) log.frames.push([Math.round(last), Math.round(t - last)]); last = t; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await page.goto(`http://127.0.0.1:5185/?scale=0.8333&rain=1&time=evening&${setting}`);
  await page.waitForFunction(() => window.__SUNDAY__?.ready || window.__SUNDAY__?.error, null, { timeout: 40000 });
  const { log, now, bytes } = await page.evaluate(() => ({ log: window.__log, now: performance.now(),
    bytes: performance.getEntriesByType("resource").filter((r) => r.name.includes("/assets/")).map((r) => [Math.round(r.responseEnd), r.name.split("/").pop()]).sort((a, b) => b[0] - a[0])[0] }));
  console.log(setting || "everything on", `| ready ${(now / 1000).toFixed(1)} s | last asset ${bytes} | pipelines ${log.pipelines}, blocking ${log.sync} (${Math.round(log.syncMs)} ms)`);
  console.log("  stalls [at ms, length ms]:", JSON.stringify(log.frames));
  await browser.close();
}
await server.close();
