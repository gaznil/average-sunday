// The drawn and walked ground: one grid from the edge of the road to beyond the outline of the bare earth.
import { fieldHeight, roadZ } from "../../world/maidan/area.ts";

/** How far the grid goes. The outline itself (EARTH) lies inside it. */
export const SPAN = { west: -497, east: -291, south: 100 };
const STEP = 7, across = Math.round((SPAN.east - SPAN.west) / STEP), along = Math.round((SPAN.south + 104) / STEP);
export const GRID = { across, along };

/** World place of grid corner (i, k). The first row follows the road, just outside its asphalt. */
export function corner(i: number, k: number): [number, number, number] {
  const x = SPAN.west + ((SPAN.east - SPAN.west) * i) / across, north = roadZ(x) + 2.3, z = north + ((SPAN.south - north) * k) / along;
  return [x, fieldHeight(x, z), z];
}

/** Earth under and beside the whole road west, a little below it: the map has none between the carriageways out there. Corners in turn, facing up. */
export const UNDER: [number, number, number][] = [[-520, -0.03, -205], [-520, -0.03, -58], [-108, -0.03, -58], [-108, -0.03, -205]];

/** Loose triangles, facing up. */
export function fieldTriangles(): Float32Array {
  const out = new Float32Array(across * along * 18 + 18);
  let n = 0;
  for (const k of [0, 1, 2, 0, 2, 3]) { out.set(UNDER[k], n); n += 3; }
  for (let i = 0; i < across; i++) for (let k = 0; k < along; k++) {
    const a = corner(i, k), b = corner(i, k + 1), c = corner(i + 1, k + 1), d = corner(i + 1, k);
    for (const p of [a, b, c, a, c, d]) { out.set(p, n); n += 3; }
  }
  return out;
}
