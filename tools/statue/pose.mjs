// Saves the posed body that sculpt.py starts from. Needs the dev server: PORT=5183 node tools/statue/pose.mjs <out.json>
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${process.env.PORT ?? 5173}/tools/statue/pose.html?body=Male_Adult_14.mid&clip=idle&time=1`);
await page.waitForFunction(() => window.posed, null, { timeout: 20000 });
writeFileSync(process.argv[2], await page.evaluate(() => window.posed));
await browser.close();
