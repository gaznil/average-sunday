import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { Scene, MeshBasicMaterial } from "three/webgpu";
import feature from "../../src/features/pump/index.ts";
import { surfaceAt } from "../../src/world/street/geo.ts";

const context = new Proxy({}, { get: () => () => {} });
globalThis.document = { createElement: () => ({ getContext: () => context }) };
const plain = new MeshBasicMaterial();
const scene = new Scene(), parts = [];
feature.build({ scene, look: { surface: () => plain, sign: draw => (draw(context, 512, 192), plain) } }, parts);
let draws = 0, triangles = 0, lenses = 0;
for (const { object } of parts) object.traverse(mesh => {
  if (!mesh.isMesh) return;
  draws++;
  const geometry = mesh.geometry;
  assert(geometry.getAttribute("position").array.every(Number.isFinite), mesh.name);
  triangles += (geometry.index?.count ?? geometry.getAttribute("position").count) / 3 * (mesh.count ?? 1);
  if (mesh.name === "junction-lenses") lenses = mesh.count;
});
assert(draws <= 6, "Junction draw budget");
assert.equal(lenses, 26, "Four pairs of three-lamp heads and two pedestrian lamps");
assert.equal(surfaceAt(38, -24.9), "asphalt", "North driveway reaches road grade");
assert.equal(surfaceAt(26, 0.75), "asphalt", "South driveway reaches road grade");
assert.equal(surfaceAt(-43, 70), "asphalt", "Bharat Petroleum driveway reaches road grade");

await R.init();
const world = new R.World({ x: 0, y: 0, z: 0 });
for (const part of parts) for (const { center, half, yaw = 0 } of part.colliders)
  world.createCollider(R.ColliderDesc.cuboid(...half).setTranslation(...center).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }));
world.step();
const scooter = new R.Cuboid(0.36, 0.51, 0.907);
const waypoints = [[38, -24.9], [38, -17.6], [46, -17.6], [46, 0.75], [29, 0.75], [22, 0.75]];
for (let i = 1; i < waypoints.length; i++) {
  const [x, z] = waypoints[i-1], [u, v] = waypoints[i], yaw = Math.atan2(u-x, v-z);
  const forward = { x: 0, y: Math.sin(yaw/2), z: 0, w: Math.cos(yaw/2) };
  const n = Math.ceil(Math.hypot(x-u,z-v) * 4);
  for (let j = 0; j <= n; j++) {
    const p = { x: x + (u-x)*j/n, y: 0.63, z: z + (v-z)*j/n };
    assert(!world.intersectionWithShape(p, forward, scooter), "Station fixtures obstruct the scooter at " + JSON.stringify(p));
  }
}
console.log(`PASS: ${draws} draw batches, ${triangles} triangles, 26 lenses, level driveway joins, clear Indian Oil scooter corridor through the new fixtures`);
