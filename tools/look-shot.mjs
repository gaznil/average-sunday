// node tools/look-shot.mjs road,corner,top "wet=0" ["rain=1" ...]  Loads the scene once per setting, then moves between the views.
// Needs `npx vite --port 5183`. Saves captures/look/<view>[-setting].png
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const [list = "road", ...given] = process.argv.slice(2);
const views = list.split(","), settings = given.length ? given : [""];
await mkdir("captures/look", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: !process.env.SHOW, args: ["--enable-unsafe-webgpu", "--enable-gpu", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const problems = new Set();
page.on("console", (m) => ["error", "warning"].includes(m.type()) && !m.text().includes("404") && problems.add(m.text().slice(0, 600)));
page.on("response", (r) => r.status() === 404 && !r.url().includes("favicon") && problems.add(`missing: ${r.url()}`));
page.on("pageerror", (e) => problems.add(String(e.stack).slice(0, 600)));
const started = Date.now();
for (const setting of settings) {
  await page.goto(`http://127.0.0.1:5183/look.html?view=${views[0]}&${setting}`);
  for (const [i, view] of views.entries()) {
    if (i > 0) await page.evaluate((name) => window.show(name), view);
    await page.waitForFunction(() => window.ready === true, null, { timeout: 40000 }).catch((e) => problems.add(`${view}: ${e.message}`));
    await page.screenshot({ path: `captures/look/${[view, setting.replace(/[=&]/g, "-")].filter(Boolean).join("-")}.png` });
  }
}
await browser.close();
console.log(`${Math.round((Date.now() - started) / 1000)} s\n` + ([...problems].join("\n---\n") || "no page problems"));
process.exit(problems.size ? 1 : 0);
