// node tools/look-shot.mjs "view=road" "view=pillar&rain=1" ...  Needs `npx vite --port 5183`. Saves captures/look/*.png
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const queries = process.argv.slice(2);
await mkdir("captures/look", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: false, args: ["--enable-unsafe-webgpu", "--window-position=0,0"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const problems = new Set();
page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.add(m.text().slice(0, 600)));
page.on("pageerror", (e) => problems.add(String(e.stack).slice(0, 600)));
for (const query of queries) {
  await page.goto(`http://127.0.0.1:5183/look.html?${query}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 45000 }).catch((e) => problems.add(`${query}: ${e.message}`));
  await page.screenshot({ path: `captures/look/${query.replace(/[=&]/g, "-")}.png` });
}
await browser.close();
console.log([...problems].join("\n---\n") || "no page problems");
