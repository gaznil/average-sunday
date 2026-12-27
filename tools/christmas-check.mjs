// Offline geometry/placement checks + live WebGPU browser verification & captures for Christmas lights (Lane 9).
// Run: node tools/christmas-check.mjs
import assert from "node:assert/strict";
import { InstancedMesh } from "three/webgpu";
import { buildChristmasDecor, CAROL_ROUTE, CRIB_SPOT, isChristmasActive } from "../src/features/christmas/index.ts";
import { groundAt, inBuilding, surfaceAt } from "../src/world/street/geo.ts";
import { byBuilding, rainTree, teaStall } from "../src/world/street/placements.ts";
import { read, run } from "./browser.mjs";

// ---- 1. Offline checks (seasonality, geometry integrity, draw-call budget, placements) ----
assert.equal(isChristmasActive(new Date(2026, 11, 1), ""), true, "1 Dec should be active");
assert.equal(isChristmasActive(new Date(2026, 11, 27), ""), true, "27 Dec should be active");
assert.equal(isChristmasActive(new Date(2027, 0, 6), ""), true, "6 Jan should be active");
assert.equal(isChristmasActive(new Date(2027, 0, 7), ""), false, "7 Jan should be off");
assert.equal(isChristmasActive(new Date(2026, 6, 15), ""), false, "July should be off");
assert.equal(isChristmasActive(new Date(2026, 6, 15), "?festival=christmas"), true, "?festival=christmas enables off-season");
assert.equal(isChristmasActive(new Date(2026, 11, 25), "?festival=off"), false, "?festival=off disables in-season");

const decor = buildChristmasDecor(true);
const info = decor.read();
assert.equal(info.staticMeshes, 3, "Static Christmas decor must be 3 draw calls");
assert(info.stars >= 24, `Expected at least 24 paper stars, got ${info.stars}`);
assert.deepEqual(info.starPoints, [5, 7], "Paper stars must include both 5- and 7-pointed stars");
assert.deepEqual(info.starColours, ["green", "red", "white", "yellow"], "Paper stars must include red, white, yellow and green");
assert(info.treeLights >= 1000, `Expected at least 1000 rain tree lights, got ${info.treeLights}`);
assert(info.stringBulbs >= 220, `Expected at least 220 string lamps, got ${info.stringBulbs}`);
assert(decor.treeLights.mesh instanceof InstancedMesh, "Rain tree lights must be one InstancedMesh");

let staticTriangles = 0;
for (const child of decor.object.children) {
  const mesh = child;
  for (const [name, attr] of Object.entries(mesh.geometry.attributes)) {
    assert(Array.from(attr.array).every(Number.isFinite), `Non-finite attribute ${name} on ${mesh.name}`);
  }
  const verts = mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.getAttribute("position").count;
  staticTriangles += (verts / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
}
for (const s of decor.stars.placements) {
  assert(s.y >= 2.4, `Star hangs too low at y=${s.y}`);
}
assert(surfaceAt(CRIB_SPOT.x, CRIB_SPOT.z) !== "asphalt", "Crib must not stand on asphalt");
assert(!inBuilding(CRIB_SPOT.x, CRIB_SPOT.z, 0.35), "Crib must not clip into a building");
for (const c of decor.colliders) {
  assert(surfaceAt(c.center[0], c.center[2]) !== "asphalt", "Collider must not lie on asphalt");
}

// Check every sample along the closed carol route stays on paved shop apron, clear of roads, buildings & crib.
assert(CAROL_ROUTE.filter((w) => w.stop).length >= 3, "Carol route should stop at multiple shops");
for (let i = 0; i < CAROL_ROUTE.length; i++) {
  const a = CAROL_ROUTE[i], b = CAROL_ROUTE[(i + 1) % CAROL_ROUTE.length];
  for (let k = 0; k < 10; k++) {
    const t = k / 10;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    assert(surfaceAt(x, z) !== "asphalt", `Carol route enters asphalt near ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert(!inBuilding(x, z, 0.6), `Carol route clips building near ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert(Math.abs(groundAt(x, z) - 0.16) < 0.05, `Carol route leaves shop paving near ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert(Math.hypot(x - CRIB_SPOT.x, z - CRIB_SPOT.z) > 1.8, `Carol route too close to crib at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
}

console.log(
  `Offline ok: ${info.stars} stars (5 & 7 pt, 4 colours), ${info.stringBulbs} string lamps, `
  + `${info.treeLights} rain-tree lights (1 InstancedMesh), crib + bakery cakes, `
  + `${Math.round(staticTriangles)} static triangles in ${info.staticMeshes} draw calls.`,
);

// ---- 2. Live WebGPU browser check & captures ----
async function maxDrawCalls(page) {
  return page.evaluate(
    () => new Promise((resolve) => {
      const samples = [];
      const tick = () => {
        samples.push(window.__SUNDAY__.drawCalls);
        if (samples.length >= 6) resolve(Math.max(...samples));
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }),
  );
}

let callsWith = 0;
let callsWithout = 0;

await run(async (page) => {
  await page.waitForTimeout(450);
  const s0 = await read(page);
  const xmas = s0.features?.christmas;
  assert(xmas && xmas.active === true, "Christmas feature not active in browser");
  assert(xmas.meshes <= 8, `Christmas exceeds 8 draw-call mesh budget: ${xmas.meshes}`);
  assert(xmas.stars >= 24, `Too few stars in live scene: ${xmas.stars}`);
  assert(xmas.treeLights >= 1000, `Too few rain tree lights in live scene: ${xmas.treeLights}`);
  assert(xmas.carol && xmas.carol.count === 5, "Carol group of 5 must be active");
  const carol0 = xmas.carol;

  // Shot 1: Main Caltex evening circle view (stars, parapet & pole strings, corner shops).
  await page.evaluate(() => window.__SUNDAY__.setCamera("circle-2022"));
  await page.waitForTimeout(450);
  callsWith = await maxDrawCalls(page);
  await page.screenshot({ path: "captures/christmas-circle.png" });

  // Shot 2: Tea stall side — crib with straw, clay figures & star + hanging paper stars overhead.
  const cribEye = byBuilding(-5.3, 6.4, 0, 1.72);
  const cribTarget = byBuilding(-6.3, 0.8, 0, 1.55);
  await page.evaluate(
    ([eye, target]) => window.__SUNDAY__.spotAt([eye, target, 54]),
    [[cribEye.x, 1.72, cribEye.z], [cribTarget.x, 1.55, cribTarget.z]],
  );
  await page.waitForTimeout(450);
  await page.screenshot({ path: "captures/christmas-stars-crib.png" });

  // Shot 3: Rain tree by the circle wrapped with glowing lights.
  await page.evaluate(
    ([eye, target]) => window.__SUNDAY__.spotAt([eye, target, 54]),
    [[-23.2, 2.1, 27.8], [rainTree.x, 5.2, rainTree.z]],
  );
  await page.waitForTimeout(450);
  await page.screenshot({ path: "captures/christmas-tree.png" });

  // Shot 4: Close-up dynamically framed on the live carol group of 5 from an unobstructed apron angle.
  await page.waitForTimeout(1600);
  const after = (await read(page)).features.christmas.carol;
  const [cx, cy, cz] = after.position;
  const yaw = after.yaw;
  let camX = cx + Math.sin(yaw + 1.2) * 4.4;
  let camZ = cz + Math.cos(yaw + 1.2) * 4.4;
  for (const offset of [0.65, -0.65, 1.3, -1.3, 2.2, -2.2, Math.PI]) {
    const tx = cx + Math.sin(yaw + offset) * 4.4;
    const tz = cz + Math.cos(yaw + offset) * 4.4;
    if (
      !inBuilding(tx, tz, 1.2)
      && Math.hypot(tx - CRIB_SPOT.x, tz - CRIB_SPOT.z) > 2.2
      && Math.hypot(tx - teaStall.x, tz - teaStall.z) > 3.8
    ) {
      camX = tx;
      camZ = tz;
      break;
    }
  }
  await page.evaluate(
    ([eye, target]) => window.__SUNDAY__.spotAt([eye, target, 48]),
    [[camX, cy + 1.65, camZ], [cx, cy + 1.18, cz]],
  );
  await page.waitForTimeout(450);
  const seen = (await read(page)).features.christmas.carol;
  assert(seen.visible === 5, `Expected all 5 carolers visible in close-up, got ${seen.visible}`);
  assert(
    after.distanceWalked > carol0.distanceWalked
      || after.stopsVisited > carol0.stopsVisited
      || after.state !== carol0.state
      || after.stopTimer < carol0.stopTimer,
    `Carol group did not progress between samples: ${JSON.stringify({ carol0, after })}`,
  );
  await page.screenshot({ path: "captures/christmas-carol.png" });

  console.log(
    `Live ok: ${xmas.meshes} meshes, carol ${carol0.state}->${after.state} `
    + `(walked ${after.distanceWalked} m, stop="${after.stop}"), circle drawCalls=${callsWith}.`,
  );
}, { festival: "christmas", time: "evening" });

// Measure baseline draw calls at the exact same circle-2022 view with Christmas off.
await run(async (page) => {
  await page.evaluate(() => window.__SUNDAY__.setCamera("circle-2022"));
  await page.waitForTimeout(450);
  callsWithout = await maxDrawCalls(page);
}, { off: "menu,christmas", time: "evening" });

const delta = callsWith - callsWithout;
console.log(`Draw-call delta at circle-2022: +${delta} (with=${callsWith}, without=${callsWithout}, budget<=8)`);
assert(delta <= 8, `Christmas draw-call delta exceeded 8: +${delta}`);
console.log("Christmas check passed. Pictures: captures/christmas-{circle,stars-crib,tree,carol}.png");
