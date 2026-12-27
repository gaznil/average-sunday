// Builds the full map and the playable building set with stand-in materials.
import { readFileSync } from "node:fs";
import { Box3, MeshBasicMaterial, PerspectiveCamera, Scene, ShapeUtils, Vector2, Vector3 } from "three/webgpu";
import { createBuildings } from "../../src/world/buildings/index.ts";
import { buildLandmark, LANDMARKS, PHOTO_CAMERA } from "../../src/world/buildings/landmarks.ts";
import { buildMap } from "../../src/world/map/index.ts";
import { triangles } from "../../src/world/map/mesh.ts";
import { checkNames } from "./names.mjs";
import { apron } from "../../src/world/street/placements.ts";
import { Batch } from "../../src/world/street/kit.ts";

const source = JSON.parse(readFileSync(new URL("../../data/osm-caltex.json", import.meta.url)));
const map = buildMap(source);
const failures = [];
const materials = new Map();
const noop = () => {};
const canvas = new Proxy({ measureText: () => ({ width: 100 }), createRadialGradient: () => ({ addColorStop: noop }) }, { get: (object, key) => object[key] ?? noop });
let signCount = 0;
const look = {
  surface(name) {
    if (!materials.has(name)) materials.set(name, new MeshBasicMaterial({ name, vertexColors: true }));
    return materials.get(name);
  },
  sign(draw, w, h) {
    draw(canvas, w, h);
    signCount++;
    return look.surface(`sign ${signCount}`);
  },
};
const ctx = { scene: new Scene(), camera: new PerspectiveCamera(), renderer: null, params: {}, look };
const replacedCorner = 532550301;

function inspect(label, part, validate = true) {
  part.object.updateMatrixWorld(true);
  const bounds = new Box3();
  const row = { piece: label, triangles: 0, draws: 0, colliders: part.colliders?.length ?? 0, nonFinite: 0, size: "" };
  part.object.traverse(object => {
    if (!object.isMesh) return;
    const geometry = object.geometry;
    const position = geometry.getAttribute("position");
    const normals = geometry.getAttribute("normal");
    const counts = [["position", 3], ["normal", 3], ["uv", 2], ["color", 3]];
    for (const [key, itemSize] of counts) {
      const attribute = geometry.getAttribute(key);
      if (validate && (!attribute || attribute.itemSize !== itemSize || attribute.count !== position?.count)) {
        failures.push(`${label}/${object.name} has invalid ${key}`);
        continue;
      }
      if (attribute) for (const n of attribute.array) if (!Number.isFinite(n)) row.nonFinite++;
    }
    if (validate && normals) for (let i = 0; i < normals.count; i++) {
      if (Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i)) < 0.5) {
        failures.push(`${label}/${object.name} has a degenerate face`);
        break;
      }
    }
    row.triangles += (geometry.index?.count ?? position?.count ?? 0) / 3;
    row.draws += Array.isArray(object.material) ? geometry.groups.length : 1;
    bounds.expandByObject(object);
  });
  row.size = bounds.getSize(new Vector3()).toArray().map(n => n.toFixed(1)).join(" × ");
  if (row.nonFinite) failures.push(`${label} has non-finite attributes`);
  if (!row.draws || !Number.isInteger(row.triangles) || bounds.isEmpty()) failures.push(`${label} has invalid mesh totals`);
  return row;
}

const all = createBuildings(ctx, map.buildings);
const playable = createBuildings(ctx, map.buildings.filter(building => building.buildingId !== replacedCorner));
const rows = [
  inspect(`All ${map.buildings.length} shells + landmarks`, all),
  inspect("Playable buildings", playable, false),
];
for (const row of rows) {
  if (row.triangles > 200_000) failures.push(`${row.piece} exceeds 200,000 triangles`);
  if (row.draws > 30) failures.push(`${row.piece} exceeds 30 draw calls`);
}

const point = ([x, z]) => ({ x, z });
const obstacles = Object.fromEntries(["asphalt", "kerb", "footpath"].map(name => [name, triangles(map.surfaces[name])]));
obstacles.shell = map.buildings.flatMap(shell => triangles(shell.footprint));
obstacles.apron = ShapeUtils.triangulateShape(apron.map(([x, z]) => new Vector2(x, z)), [])
  .map(indices => indices.map(i => point(apron[i])));

const bounds2 = points => ({
  minX: Math.min(...points.map(p => p.x)), maxX: Math.max(...points.map(p => p.x)),
  minZ: Math.min(...points.map(p => p.z)), maxZ: Math.max(...points.map(p => p.z)),
});
const separate = (a, b) => a.maxX < b.minX || b.maxX < a.minX || a.maxZ < b.minZ || b.maxZ < a.minZ;
function overlaps(a, b) {
  if (separate(bounds2(a), bounds2(b))) return false;
  // Separating axes also catch touching edges and projected vertical kerb faces.
  return [a, b].every(polygon => polygon.every((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const x = q.z - p.z, z = p.x - q.x;
    const aAlong = a.map(p => p.x * x + p.z * z), bAlong = b.map(p => p.x * x + p.z * z);
    return Math.max(...aAlong) >= Math.min(...bAlong) && Math.max(...bAlong) >= Math.min(...aAlong);
  }));
}

const degrees = angle => angle * 180 / Math.PI;
const { eye: [eyeX, eyeY, eyeZ], target: [targetX, , targetZ] } = PHOTO_CAMERA;
const heading = Math.atan2(targetX - eyeX, targetZ - eyeZ);
const bearing = ({ x, z }) => degrees(heading - Math.atan2(x - eyeX, z - eyeZ));
const stand = [];
const footprints = [];
for (const [name, layout] of Object.entries(LANDMARKS)) {
  const { x, z, yaw, width, depth, height } = layout;
  const w = width / 2, d = depth / 2;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (u, v) => ({ x: x + c * u + s * v, z: z - s * u + c * v });
  const footprint = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => local(u, v));
  const pad = [[-w - 0.2, -d - 0.2], [w + 0.2, -d - 0.2], [w + 0.2, d + 0.2], [-w - 0.2, d + 0.2]]
    .map(([u, v]) => local(u, v));
  for (const [surface, polys] of Object.entries(obstacles)) {
    if (polys.some(poly => overlaps(pad, poly))) failures.push(`${name} touches ${surface}`);
  }
  for (const [other, polygon] of footprints) {
    if (overlaps(pad, polygon)) failures.push(`${name} touches ${other}`);
  }
  footprints.push([name, pad]);

  const batch = new Batch();
  const colliders = buildLandmark(batch, name);
  const object = batch.build(look);
  rows.push(inspect(name, { object, colliders }));
  if (!colliders.length || colliders.some(box => [...box.center, ...box.half, box.yaw ?? 0].some(n => !Number.isFinite(n)) ||
    box.half.some(n => n <= 0))) failures.push(`${name} has invalid colliders`);
  let top = 0;
  for (const mesh of object.children) {
    if (mesh.name === "contact") continue;
    const p = mesh.geometry.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const dx = p.getX(i) - x, dz = p.getZ(i) - z;
      const u = dx * c - dz * s, v = dx * s + dz * c;
      const y = p.getY(i);
      top = Math.max(top, y);
      if (Math.abs(u) > w + 0.005 || Math.abs(v) > d + 0.005 || y > height + 0.005 || y < -0.005) {
        failures.push(`${name}/${mesh.name} leaves its envelope`);
        break;
      }
    }
  }
  if (height - top > 0.21) failures.push(`${name} is shorter than its envelope`);
  const distance = Math.hypot(x - eyeX, z - eyeZ);
  const elevation = degrees(Math.atan2(top - eyeY, distance));
  if (distance < 55 || distance > 130) failures.push(`${name} is outside the camera distance range`);
  if (name === "tower" && Math.abs(elevation - 11) > 0.6) failures.push("tower top misses the 11° skyline");
  const angles = footprint.map(bearing);
  stand.push({
    landmark: name, x, z, metres: distance.toFixed(1), bearing: bearing(layout).toFixed(1),
    span: `${Math.min(...angles).toFixed(1)}° to ${Math.max(...angles).toFixed(1)}°`, top: `${elevation.toFixed(1)}°`,
  });
}
if (playable.colliders.length !== rows.slice(2).reduce((sum, row) => sum + row.colliders, 0)) {
  failures.push("the building part lost landmark colliders");
}
if (all.object.children.filter(mesh => mesh.name === "sign").length !== 1) {
  failures.push("expected one shared sign and interior draw in full building set");
}
checkNames(source, map, playable, ctx, failures);
console.table(rows);
console.table(stand);
for (const failure of failures) console.error("FAIL", failure);
console.log(failures.length ? "FAILED" : "PASS — footprints clear and attributes, sizes and budgets valid");
process.exitCode = failures.length ? 1 : 0;
