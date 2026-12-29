// The shape of the ground: one grid, used for walking and for drawing.
import { FIELD, fieldHeight } from "../../world/maidan/area.ts";

const STEP = 2.7;
const across = Math.round((FIELD.east - FIELD.west) / STEP), along = Math.round((FIELD.south - FIELD.north) / STEP);
export const GRID = { across, along };

/** World place of grid corner (i, k). */
export function corner(i: number, k: number): [number, number, number] {
  const x = FIELD.west + ((FIELD.east - FIELD.west) * i) / across, z = FIELD.north + ((FIELD.south - FIELD.north) * k) / along;
  return [x, fieldHeight(x, z), z];
}

/** Loose triangles, facing up. */
export function fieldTriangles(): Float32Array {
  const out = new Float32Array(across * along * 18);
  let n = 0;
  for (let i = 0; i < across; i++) for (let k = 0; k < along; k++) {
    const a = corner(i, k), b = corner(i, k + 1), c = corner(i + 1, k + 1), d = corner(i + 1, k);
    for (const p of [a, b, c, a, c, d]) { out.set(p, n); n += 3; }
  }
  return out;
}
