import assert from "node:assert/strict";
import { run } from "../browser.mjs";

await run(async page => {
  // Preview the lead's three assembly changes without editing files owned by other lanes.
  if (process.env.JOIN_PREVIEW === "1") {
    const previews = [
      ["world/street/index.ts", /replacesBuildings:\s*\[532550301\]/, "replacesBuildings: [532550301, 1130886714]"],
      ["world/street/poles.ts", /^[ \t]+signal\(batch, colliders, signalPole\);?[ \t]*$/m, ""],
      ["world/buildings/index.ts", /Object\.keys\(LANDMARKS\)/, 'Object.keys(LANDMARKS).filter(name => name !== "canopy")'],
    ];
    const applied = new Set();
    for (const [path, expression, change] of previews) await page.route(url => url.pathname.endsWith("/src/" + path), async route => {
      const response = await route.fetch();
      const source = await response.text();
      if (expression.test(source)) applied.add(path);
      await route.fulfill({ response, body: source.replace(expression, change) });
    });
    await page.reload();
    await page.waitForFunction(() => window.__SUNDAY__?.ready || window.__SUNDAY__?.error);
    assert.equal(applied.size, previews.length, "The join preview must apply all three changes");
  }
  await page.evaluate(() => window.__SUNDAY__.spotAt([[29, 3.7, -5], [43, 2.6, -9]]));
  await page.screenshot({ path: process.env.JOIN_PREVIEW ? "captures/junction-pump-preview.jpg" : "captures/junction-pump.jpg", type: "jpeg", quality: 88 });
  const ready = await page.evaluate(() => window.__SUNDAY__.features.pump);
  assert.equal(ready.aspects.length, 4);
  assert(ready.aspects.filter(a => a === "green").length <= 1);
  await page.waitForFunction(() => window.__SUNDAY__.features.pump.aspects.includes("amber"), null, { timeout: 40000 });
  const mounted = await page.evaluate(() => {
    const s = window.__SUNDAY__;
    s.setCamera(null);
    const { x, z } = s.game.ride.scooters[0];
    for (let a = 0; a < Math.PI * 2; a += 0.3)
      if (s.place(x + 1.35 * Math.sin(a), z + 1.35 * Math.cos(a))) return true;
    return false;
  });
  assert(mounted, "No room beside the test scooter");
  await page.waitForTimeout(200);
  await page.keyboard.press("e");
  await page.waitForFunction(() => window.__SUNDAY__.phase === "riding");
  const sweep = await page.evaluate(() => {
    const { ride, world } = window.__SUNDAY__.game;
    const s = ride.mine, hits = [];
    const waypoints = [[38, -24.9], [38, -17.6], [46, -17.6], [46, 0.75], [29, 0.75], [22, 0.75]];
    for (let i = 1; i < waypoints.length; i++) {
      const [x, z] = waypoints[i - 1], [u, v] = waypoints[i];
      const yaw = Math.atan2(u - x, v - z), n = Math.ceil(4 * Math.hypot(x - u, z - v));
      for (let j = 0; j <= n; j++) {
        Object.assign(s, { x: x + (u - x) * j / n, z: z + (v - z) * j / n, y: 0, yaw, v: 0 });
        s.body.setTranslation({ x:s.x, y:s.y + 0.8, z:s.z });
        s.body.setRotation({ x:0, y:Math.sin(yaw / 2), z:0, w:Math.cos(yaw / 2) });
        world.step();
        if (ride.touching()) hits.push([+s.x.toFixed(2), +s.z.toFixed(2)]);
      }
    }
    return hits;
  });
  assert.equal(sweep.length, 0, "Indian Oil scooter clearance failed at " + JSON.stringify(sweep.slice(0, 8)));
  console.log("PASS: four signal heads cycle and both Indian Oil driveways clear a moving scooter envelope");
}, { online: "0" });
