// Verification for small life: birds (2 instanced batches, crow spook, rain-tree egrets & pigeons, dropping + what people say)
// and carol song-request prompt & menu. Runs offline geometry checks + one live WebGPU pass under 60 s.
// Usage: node tools/small-life-check.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { InstancedMesh } from "three/webgpu";
import { AUTO_TREE, buildBirdMeshes } from "../src/features/birds/index.ts";
import { read, run } from "./browser.mjs";

// ---- 1. Offline checks (music manifest, README, 2 instanced bird batches, finite attributes <= 8) ----
assert(existsSync("public/assets/music/songs.json"), "public/assets/music/songs.json missing");
assert(existsSync("public/assets/music/README.md"), "public/assets/music/README.md missing");
const songs = JSON.parse(readFileSync("public/assets/music/songs.json", "utf8"));
assert(Array.isArray(songs), "songs.json must be a JSON array");
const readme = readFileSync("public/assets/music/README.md", "utf8");
assert(/right|licence|license/i.test(readme), "music README must explain music rights/licences");

const built = buildBirdMeshes();
const instanced = built.group.children.filter((c) => c instanceof InstancedMesh);
assert.equal(instanced.length, 2, `Expected 2 instanced bird batches, got ${instanced.length}`);
for (const mesh of instanced) {
  const attrs = Object.entries(mesh.geometry.attributes);
  assert(attrs.length <= 8, `${mesh.name} exceeds 8 WebGPU vertex attributes (${attrs.length})`);
  for (const [name, attr] of attrs) {
    assert(Array.from(attr.array).every(Number.isFinite), `Non-finite attribute ${name} on ${mesh.name}`);
  }
}
console.log(
  `Offline ok: 2 instanced bird batches (${built.crowMesh.count} crows, ${built.flockMesh.count} egrets+pigeons), `
  + `songs.json (${songs.length} tracks), music README present.`,
);

// ---- 2. Live WebGPU browser check (birds spook, dropping + 'poop', carol prompt/menu, screenshots) ----
await run(async (page) => {
  await page.waitForTimeout(500);
  const s0 = await read(page);
  const birds0 = s0.features?.birds;
  assert(birds0, "Birds feature missing from window.__SUNDAY__.features");
  assert.equal(birds0.batches, 2, "Birds must report 2 instanced batches");
  assert(birds0.crows >= 10 && birds0.egrets >= 10 && birds0.pigeons >= 8, `Unexpected bird counts: ${JSON.stringify(birds0)}`);

  // Capture 1: Close-up of a ground crow before spooking, then place player within 2.5 m to verify spook & flight!
  const targetCrow = birds0.groundCrows[0];
  assert(targetCrow, "Expected at least one ground crow to inspect & spook");
  await page.evaluate(
    ([eye, target]) => window.__SUNDAY__.spotAt([eye, target, 42]),
    [[targetCrow.x + 2.4, targetCrow.y + 0.9, targetCrow.z + 2.4], [targetCrow.x, targetCrow.y + 0.22, targetCrow.z]],
  );
  await page.waitForTimeout(350);
  await page.screenshot({ path: "captures/birds-crow.png" });
  await page.evaluate(() => window.__SUNDAY__.setCamera(null));

  // Place player beside the ground crow -> must flush with a call within 1.2 s!
  await page.evaluate(([x, z]) => {
    for (const [dx, dz] of [[1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8], [2.4, 1.0]]) {
      if (window.__SUNDAY__.place(x + dx, z + dz, 0)) break;
    }
  }, [targetCrow.x, targetCrow.z]);
  await page.waitForTimeout(900);
  const afterSpook = (await read(page)).features.birds;
  assert(afterSpook.spookedTotal >= 1, `Expected crow to spook when player approached: ${JSON.stringify(afterSpook)}`);

  // Capture 2: View looking up into the big rain tree over the auto stand (x ~ 30, z ~ -20) showing white egrets & pigeons.
  await page.evaluate(
    ([eye, target]) => window.__SUNDAY__.spotAt([eye, target, 54]),
    [[AUTO_TREE.x - 12, 2.2, AUTO_TREE.z - 12], [AUTO_TREE.x, 8.8, AUTO_TREE.z]],
  );
  await page.waitForTimeout(450);
  await page.screenshot({ path: "captures/birds-tree-egrets.png" });
  await page.evaluate(() => window.__SUNDAY__.setCamera(null));

  // Dropping check: listen for the reaction the people near are asked for, stand under the big rain tree for up to 14 s.
  await page.evaluate(() => {
    window.__POOP_EVENTS__ = [];
    window.__SUNDAY__.game.events.addEventListener("street-reaction", (e) => {
      window.__POOP_EVENTS__.push(e.detail);
    });
    for (const [x, z] of [[29.5, -26.5], [31.5, -27.2], [26.5, -24.5], [28.0, -21.0]]) {
      if (window.__SUNDAY__.place(x, z, 180)) break;
    }
  });
  await page.waitForFunction(() => window.__POOP_EVENTS__.length >= 1, null, { timeout: 16000 });
  const poopDetail = await page.evaluate(() => window.__POOP_EVENTS__[0]);
  assert(
    poopDetail.kind === "poop" && Number.isFinite(poopDetail.point.x) && Number.isFinite(poopDetail.point.z),
    `Invalid reaction: ${JSON.stringify(poopDetail)}`,
  );
  const afterDrop = (await read(page)).features.birds.dropping;
  assert(afterDrop.dropCount >= 1, "dropCount must increment after dropping");
  assert(afterDrop.splashRemaining > 20, `splashRemaining should be near 40 s, got ${afterDrop.splashRemaining}`);
  const heard = await page.waitForFunction(() => window.__SUNDAY__.features.social?.line, null, { timeout: 2500 }).then((h) => h.jsonValue(), () => null);
  // Wait for the <= 1.2 s hold to release cleanly.
  await page.waitForTimeout(1400);
  const afterReact = (await read(page)).features.birds.dropping;
  assert.equal(afterReact.holding, false, "Player hold from dropping must release within 1.2 s");
  assert(afterReact.maxHoldObserved <= 1.25, `Dropping hold exceeded 1.2 s: ${afterReact.maxHoldObserved}`);

  // Carol singers check: stand beside the group, verify (E) Ask for a song prompt, open menu, pick Fast beat, then Stop.
  const carolPos = (await read(page)).features.christmas.carol.position;
  await page.evaluate(([cx, , cz]) => {
    for (const [dx, dz] of [[0, -2.4], [2.4, 0], [-2.4, 0], [0, 2.4]]) {
      if (window.__SUNDAY__.place(cx + dx, cz + dz, 0)) break;
    }
  }, carolPos);
  await page.waitForTimeout(450);
  const carolNear = (await read(page)).features.christmas.carol;
  assert.equal(carolNear.promptVisible, true, "Expected 'Ask for a song' prompt beside carol group");

  await page.keyboard.press("e");
  await page.waitForTimeout(300);
  const carolOpen = (await read(page)).features.christmas.carol;
  assert.equal(carolOpen.menuOpen, true, "Pressing E beside carol group must open song menu");
  await page.screenshot({ path: "captures/carol-menu.png" });

  await page.click('#carol-beats button[data-beat="fast"]');
  await page.waitForTimeout(300);
  const carolFast = (await read(page)).features.christmas.carol;
  assert.equal(carolFast.menuOpen, false, "Picking a beat should close the menu");
  assert.equal(carolFast.sound.mode, "fast", "Carol sound mode should switch to fast");

  await page.keyboard.press("e");
  await page.waitForTimeout(200);
  await page.click("#carol-stop");
  await page.waitForTimeout(250);
  const carolStopped = (await read(page)).features.christmas.carol;
  assert.equal(carolStopped.sound.mode, "stopped", "Clicking Stop should silence carol group");

  console.log(
    `Live ok: crows spooked=${afterSpook.spookedTotal}, reaction asked for at (${poopDetail.point.x.toFixed(1)}, ${poopDetail.point.z.toFixed(1)}), first words: ${heard ?? "nobody near"}, `
    + `splash=${afterDrop.splashRemaining}s, hold=${afterReact.maxHoldObserved}s, carol prompt/menu/fast/stop ok.`,
  );
}, { festival: "christmas", time: "evening" });

console.log("Small-life check passed. Pictures: captures/birds-crow.png, captures/birds-tree-egrets.png, captures/carol-menu.png");
