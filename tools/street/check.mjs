// Builds the street with stand-in materials, no browser: node tools/street/check.mjs
import { readFileSync } from "node:fs";

const { Box3, InstancedMesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } = await import("three/webgpu");
const { createStreet } = await import("../../src/world/street/index.ts");
const { apron } = await import("../../src/world/street/placements.ts");
const { buildMap } = await import("../../src/world/map/index.ts");

// Any canvas call works and returns another stand-in, so sign drawing runs through.
const stand = () => new Proxy(() => stand(), { get: (t, k) => (k === Symbol.toPrimitive ? () => 1 : k in t ? t[k] : (t[k] = stand())) });
const canvas = stand();
const materials = new Map();
const look = {
  surface: (name) => materials.get(name) ?? materials.set(name, new MeshBasicMaterial({ name })).get(name),
  sign: (draw, w, h) => (draw(canvas, w, h), new MeshBasicMaterial({ name: "sign" })),
};
const ctx = { scene: new Scene(), camera: new PerspectiveCamera(), renderer: null, params: {}, look };
const { parts, replacesBuildings } = await createStreet(ctx);

const failures = [];
// Measure the assembled scooter in metres, excluding mirrors and their stems.
const { fineScooter, LEAN_BACK } = await import("../../src/world/street/scooterFine.ts");
const { scooterParts } = await import("../../src/world/street/vehicles.ts");
const { AXLE, DIAL } = await import("../../src/world/street/scooterSpec.ts");
const fine = fineScooter();
const rolling = [...fine.wheel.values(), fine.chrome.wheel];
const parked = scooterParts(), far = scooterParts(true);
const detailed = [...fine.body.values(), ...fine.front.values(), fine.chrome.body, fine.chrome.front,
  fine.print.front, fine.print.body, fine.mirrors, fine.needle.clone().applyQuaternion(LEAN_BACK).translate(...DIAL.at.toArray()),
  ...rolling.map(g => g.clone().translate(0, AXLE.frontRadius, AXLE.front)),
  ...rolling.map(g => g.clone().scale(1, AXLE.rearRadius / AXLE.frontRadius, AXLE.rearRadius / AXLE.frontRadius)
    .translate(0, AXLE.rearRadius, AXLE.rear))];
for (const [level, parts, limit] of [["fine", detailed, 14000], ["parked", [...parked.values()], Infinity],
  ["far", [...far.values()], 900]]) {
  const bounds = new Box3(), front = new Box3(), rear = new Box3(), v = new Vector3();
  let triangles = 0, seat = 0, clearance = Infinity;
  for (const g of parts) {
    const tyre = level === "fine" ? detailed.indexOf(g) >= detailed.length - 2 * rolling.length
      : g === (level === "far" ? far : parked).get("rubber");
    const pos = g.getAttribute("position");
    triangles += (g.index?.count ?? pos.count) / 3;
    for (let i=0; i<pos.count; i++) {
      v.fromBufferAttribute(pos,i);
      const {x,y,z} = v;
      if (y < 1.19 || Math.abs(x) < .19) bounds.expandByPoint(v);
      if (Math.abs(z + .35) < .005 && Math.abs(x) < .03) seat = Math.max(seat,y);
      if (Math.abs(z) < .15 && Math.abs(x) < .18) clearance = Math.min(clearance,y);
      // Extremes of the tyre at axle height, clear of the mudguard and drivetrain.
      if (tyre && Math.abs(x) < .05 && Math.abs(y - .225) < .019 && Math.abs(z) > .37) (z > 0 ? front : rear).expandByPoint(v);
    }
  }
  const size = bounds.getSize(new Vector3());
  const metrics = {length:size.z, width:size.x, height:bounds.max.y, seat, clearance,
    base:front.getCenter(new Vector3()).z-rear.getCenter(new Vector3()).z,
    frontRadius:front.getSize(new Vector3()).z/2, rearRadius:rear.getSize(new Vector3()).z/2};
  const target = {length:1.833,width:.677,height:1.165,seat:.765,clearance:.162,base:1.26,frontRadius:.233,rearRadius:.217};
  console.log(level, triangles, "triangles, mm", Object.fromEntries(Object.entries(metrics).map(([k,v])=>[k,Math.round(v*1000)])));
  if (triangles > limit) failures.push(level+" scooter over "+limit+" triangles");
  for (const [key,want] of Object.entries(target)) {
    if (!(Math.abs(metrics[key]/want-1) <= .03)) failures.push(level+" scooter "+key+" outside 3%");
  }
}
const rows = [];
const total = { piece: "TOTAL", triangles: 0, draws: 0, colliders: 0, size: "", NaN: 0 };
for (const part of parts) {
  part.update?.(0.016, 1);
  part.object.updateMatrixWorld(true);
  let triangles = 0, draws = 0, nan = 0;
  const bounds = new Box3();
  part.object.traverse((o) => {
    // The plants along the edges are thinned with distance and have their own limit below.
    if (!o.isMesh || o.name === "verge") return;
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
// The corner (brief 06) and the rest of the street (brief 09) each have their own allowance.
const ADDED = ["ground", "walls", "greenery", "fleet", "furniture"];
const added = rows.filter((r) => ADDED.includes(r.piece));
const sum = (list, key) => list.reduce((n, r) => n + r[key], 0);
console.log("street additions:", sum(added, "triangles"), "triangles,", sum(added, "draws"), "draw calls");
if (sum(added, "triangles") > 132_000) failures.push("additions over 132,000 triangles");
if (sum(added, "draws") > 45) failures.push("additions over 45 draw calls");
// 500 more since 29 December 2026: the shop openings got sides and tops, so that nobody sees through a wall.
if (total.triangles > 170_000 + 132_500) failures.push("over 300,000 triangles");
if (total.draws > 64 + 45) failures.push("over 109 draw calls");
const tree = rows.find((r) => r.piece === "tree");
if (tree.triangles > 14_000) failures.push("tree over 14,000 triangles");

// Grass, weeds and leaves: what is drawn around the player, before anything behind the camera is left out.
const ground = parts.find((p) => p.object.name === "ground"), verge = [];
ground.object.traverse((o) => { if (o.name === "verge" && o.isMesh) verge.push(o); });
const all = verge.reduce((n, m) => n + m.geometry.index.count / 3, 0);
let most = 0, squares = 0, where = "";
for (let x = -60; x <= 60; x += 10) for (let z = -60; z <= 60; z += 10) {
  ctx.camera.position.set(x, 1.7, z);
  ground.update(0.016, 1);
  const seen = verge.filter((m) => m.visible), count = seen.reduce((n, m) => n + m.geometry.drawRange.count / 3, 0);
  if (count > most) [most, where] = [count, `${x}, ${z}`];
  squares = Math.max(squares, seen.length);
}
console.log("edge plants:", all, "triangles in all, at most", most, "around the player at", where + ",", squares, "draw calls");
if (!verge.length || all > 240_000) failures.push("edge plants: none, or over 240,000 triangles in all");
if (most > 70_000) failures.push("edge plants over 70,000 triangles around the player");
if (squares > 30) failures.push("edge plants over 30 draw calls");

// The paving must never cover the road.
const inside = (x, z) => apron.reduce((hit, a, i) => {
  const b = apron[(i + 1) % apron.length];
  return (a[1] > z) !== (b[1] > z) && x < a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) ? !hit : hit;
}, false);
const road = buildMap(JSON.parse(readFileSync(new URL("../../data/osm-caltex.json", import.meta.url)))).surfaces.asphalt.positions;
let covered = 0;
for (let i = 0; i < road.length; i += 9) {
  // Points spread over each road triangle, so long ones are not missed.
  const n = 12;
  let hit = false;
  for (let a = 1; a < n && !hit; a++) for (let b = 1; a + b < n && !hit; b++) {
    const c = n - a - b;
    hit = inside((road[i] * a + road[i + 3] * b + road[i + 6] * c) / n, (road[i + 2] * a + road[i + 5] * b + road[i + 8] * c) / n);
  }
  if (hit) covered++;
}
if (covered) failures.push(`paving covers ${covered} road triangles`);

// Solid additions stay off the ring lane, out of buildings, off the road unless they belong there,
// and only low things stand in the south-west wedge that the landmark buildings will fill.
const geo = await import("../../src/world/street/geo.ts");
const bad = { ring: 0, building: 0, road: 0 };
for (const part of parts.filter((p) => ADDED.includes(p.object.name))) {
  for (const { center: [x, y, z], half } of part.colliders ?? []) {
    if (Math.hypot(x, z) < 24) bad.ring++;
    if (geo.inBuilding(x, z)) bad.building++;
    if (["walls", "greenery"].includes(part.object.name) && geo.surfaceAt(x, z) === "asphalt") bad.road++;
    if (y + half[1] > 3 && geo.inViewWedge(x, z)) failures.push(`tall ${part.object.name} at ${x.toFixed(0)}, ${z.toFixed(0)} blocks the south-west view`);
  }
}
if (bad.ring) failures.push(`${bad.ring} solids in the ring lane`);
if (bad.building) failures.push(`${bad.building} solids inside buildings`);
if (bad.road) failures.push(`${bad.road} walls or trunks on asphalt`);

// The new paving, soil and grass never lie on the road or kerb (grass may sit on the soil islands).
for (const mesh of parts.find((p) => p.object.name === "ground").object.children) {
  if (!mesh.name.startsWith("ground-")) continue;
  const p = mesh.geometry.getAttribute("position").array;
  let on = 0;
  for (let i = 0; i < p.length; i += 9) {
    for (const [a, b] of [[1 / 3, 1 / 3], [0.9, 0.05], [0.05, 0.9], [0.05, 0.05], [0.47, 0.47]]) {
      const x = p[i] * a + p[i + 3] * b + p[i + 6] * (1 - a - b), z = p[i + 2] * a + p[i + 5] * b + p[i + 8] * (1 - a - b);
      const s = geo.surfaceAt(x, z);
      const deep = s && [[0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]].every(([dx, dz]) => geo.surfaceAt(x + dx, z + dz));
      if (deep && !(s === "soil" && p[i + 1] > 0.17)) { on++; if (process.env.WHERE) console.log(mesh.name, x.toFixed(2), z.toFixed(2), s); break; }
    }
  }
  console.log(`${mesh.name}: ${p.length / 9} triangles, ${on} touching the road`);
  if (on > 0) failures.push(`${mesh.name} covers the road in ${on} triangles`);
}

for (const f of failures) console.log("FAIL", f);
console.log(failures.length ? "FAILED" : "PASS");
process.exitCode = failures.length ? 1 : 0;
