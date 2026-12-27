// Builds the street with stand-in materials, no browser: node tools/street/check.mjs
import { readFileSync } from "node:fs";

// ez-tree creates image elements for its textures as it loads.
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }) };

const { Box3, InstancedMesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } = await import("three/webgpu");
const { createStreet } = await import("../../src/world/street/index.ts");
const { apron } = await import("../../src/world/street/placements.ts");
const { buildMap } = await import("../../src/world/map/index.ts");

const canvas = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
const materials = new Map();
const look = {
  surface: (name) => materials.get(name) ?? materials.set(name, new MeshBasicMaterial({ name })).get(name),
  sign: (draw, w, h) => (draw(canvas, w, h), new MeshBasicMaterial({ name: "sign" })),
};
const ctx = { scene: new Scene(), camera: new PerspectiveCamera(), renderer: null, params: {}, look };
const { parts, replacesBuildings } = await createStreet(ctx);

const failures = [];
const rows = [];
const total = { piece: "TOTAL", triangles: 0, draws: 0, colliders: 0, size: "", NaN: 0 };
for (const part of parts) {
  part.update?.(0.016, 1);
  part.object.updateMatrixWorld(true);
  let triangles = 0, draws = 0, nan = 0;
  const bounds = new Box3();
  part.object.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, instanced = o instanceof InstancedMesh;
    for (const name of ["position", "normal", "uv", "color"]) {
      const a = g.getAttribute(name);
      if (!a) failures.push(`${part.object.name}: ${o.name} has no ${name}`);
      else nan += a.array.reduce((n, v) => n + (Number.isFinite(v) ? 0 : 1), 0);
    }
    if (instanced) nan += o.instanceMatrix.array.reduce((n, v) => n + (Number.isFinite(v) ? 0 : 1), 0);
    triangles += ((g.index?.count ?? g.getAttribute("position").count) / 3) * (instanced ? o.count : 1);
    draws++;
    bounds.expandByObject(o);
  });
  const s = bounds.getSize(new Vector3());
  rows.push({ piece: part.object.name, triangles, draws, colliders: part.colliders?.length ?? 0, size: `${s.x.toFixed(1)} x ${s.y.toFixed(1)} x ${s.z.toFixed(1)}`, NaN: nan });
  total.triangles += triangles;
  total.draws += draws;
  total.colliders += part.colliders?.length ?? 0;
  total.NaN += nan;
}
console.table([...rows, total]);
console.log("replaces", replacesBuildings.join(", "));

if (total.NaN) failures.push("NaN values");
if (total.triangles > 150_000) failures.push("over 150,000 triangles");
if (total.draws > 60) failures.push("over 60 draw calls");
const tree = rows.find((r) => r.piece === "tree");
if (tree.triangles > 8000) failures.push("tree over 8,000 triangles");

// The paving must never cover the road.
const inside = (x, z) => apron.reduce((hit, a, i) => {
  const b = apron[(i + 1) % apron.length];
  return (a[1] > z) !== (b[1] > z) && x < a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) ? !hit : hit;
}, false);
const road = buildMap(JSON.parse(readFileSync(new URL("../../data/osm-caltex.json", import.meta.url)))).surfaces.asphalt.positions;
let covered = 0;
for (let i = 0; i < road.length; i += 9) {
  if (inside((road[i] + road[i + 3] + road[i + 6]) / 3, (road[i + 2] + road[i + 5] + road[i + 8]) / 3)) covered++;
}
if (covered) failures.push(`paving covers ${covered} road triangles`);

for (const f of failures) console.log("FAIL", f);
console.log(failures.length ? "FAILED" : "PASS");
process.exitCode = failures.length ? 1 : 0;
