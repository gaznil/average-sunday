// node tools/buildings/infill.mjs  Plans shop rows for the empty roadside plots and writes src/world/buildings/infill.ts.
// The open map has only some of Kannur's buildings. These are invented, kept clear of the road, props and real outlines.
import { readFileSync, writeFileSync } from "node:fs";
const target = new URL("../../src/world/buildings/infill.ts", import.meta.url);
const HEAD = `// Written by tools/buildings/infill.mjs. Invented buildings for plots the open map leaves empty, not real places.
/** Corners x, z of each outline and its storeys. */
export const INFILL: { levels: number; ring: [number, number][] }[] = `;
writeFileSync(target, HEAD + "[];\n");
const { clearLayout } = await import("../people/layout.mjs");
const { surfaceAt, inRing, inViewWedge } = await import("../../src/world/street/geo.ts");
const { apron, lateriteWalls, officeWalls, palms, roadTrees, roadPoles } = await import("../../src/world/street/placements.ts");
const { LANDMARKS } = await import("../../src/world/buildings/landmarks.ts");
const { random } = await import("../../src/world/street/kit.ts");
const { parseMap, isPath } = await import("../../src/world/map/parse.ts");

const roads = parseMap(JSON.parse(readFileSync(new URL("../../data/osm-caltex.json", import.meta.url)))).roads.filter((r) => !isPath(r) && !r.roundabout);
const rand = random(41), made = [];
const lines = [...lateriteWalls, ...officeWalls].flatMap((l) => l.slice(1).map((b, i) => [l[i], b]));
const props = [...palms.map(([x, z]) => [x, z, 2]), ...roadTrees.map(([x, z]) => [x, z, 2.4]), ...roadPoles.map((p) => [p.x, p.z, 1]), ...Object.values(LANDMARKS).map((p) => [p.x, p.z, Math.hypot(p.width, p.depth) / 2 + 1.5])];
const beside = (x, z) => props.every(([a, b, r]) => Math.hypot(a - x, b - z) > r) && lines.every(([[a, b], [c, d]]) => {
  const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
  return Math.hypot(x - a - t * u, z - b - t * v) > 0.9;
});
// The AKG garden east of the circle is a real open space.
const garden = (x, z) => x > 20 && x < 52 && z > -17 && z < 34;
const free = (x, z, room) => !garden(x, z) && beside(x, z) && !surfaceAt(x, z) && !inRing(x, z, apron) && clearLayout(x, z) > room
  && !made.some((m) => { const dx = x - m.x, dz = z - m.z; return Math.abs(dx * m.ux + dz * m.uz) < m.w / 2 + m.gap && Math.abs(dx * m.uz - dz * m.ux) < m.d / 2 + 0.8; });

function lot(x, z, ux, uz, w, d) {
  // x, z is the middle of the front; the plot runs away from the road along nx, nz.
  const nx = -uz, nz = ux;
  // Close enough together that no post slips between two samples.
  const across = Math.ceil(w), deep = Math.ceil(d);
  for (let i = 0; i <= across; i++) for (let j = 0; j <= deep; j++) {
    const a = (i / across - 0.5) * w, b = (j / deep) * d;
    if (!free(x + ux * a + nx * b, z + uz * a + nz * b, 0.7)) return false;
  }
  return true;
}
// Close to the kerb first, then a second row behind walls and trees for a full skyline.
for (const [setback, near, far] of [[2.2, 26, 128], [5, 26, 128], [10, 30, 135], [19, 34, 140]]) for (const road of roads) for (const side of [-1, 1]) {
  for (let i = 1; i < road.points.length; i++) {
    const a = road.points[i - 1], b = road.points[i], length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < 3) continue;
    const ux = ((b.x - a.x) / length) * side, uz = ((b.z - a.z) / length) * side;
    for (let s = 2; s < length; s += 1.5) {
      const off = road.width / 2 + setback;
      const x = a.x + ((b.x - a.x) * s) / length - uz * off, z = a.z + ((b.z - a.z) * s) / length + ux * off, r = Math.hypot(x, z);
      if (r < near || r > far) continue;
      for (const w of [rand(11, 17), 9, 6.5]) {
        const d = rand(7, 11);
        if (!lot(x, z, ux, uz, w, d)) continue;
        const levels = inViewWedge(x, z) ? 1 : r > 85 ? 2 + Math.floor(rand(0, 3.2)) : setback > 8 ? 2 + Math.floor(rand(0, 2.4)) : 1 + Math.floor(rand(0, 2.6));
        made.push({ x: x - uz * (d / 2), z: z + ux * (d / 2), ux, uz, w, d, levels, gap: rand() < 0.7 ? 0.25 : 2.5 });
        break;
      }
    }
  }
}
// The surveyed west extension occupies the old invented corner lot.
const { pinkRing } = await import("../../src/world/buildings/pinkLayout.ts");
const n = (v) => +v.toFixed(2);
const rows = made.map((m) => ({ levels: m.levels, ring: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [n(m.x + (m.ux * m.w * i) / 2 - (m.uz * m.d * j) / 2), n(m.z + (m.uz * m.w * i) / 2 + (m.ux * m.d * j) / 2)]) }));
const pinkOutline = pinkRing.map(({x, z}) => [x, z]);
const kept = rows.map(row => row.ring.some(([x, z]) => inRing(x, z, pinkOutline))
  ? { levels: 0, ring: [] } : row);
writeFileSync(target, HEAD + "[\n" + kept.map((r) => "  " + JSON.stringify(r) + ",").join("\n") + "\n];\n");
console.log(`${kept.filter(row => row.ring.length).length} buildings`, made.map((m) => `${m.x.toFixed(0)},${m.z.toFixed(0)}/${m.levels}`).join(" "));
