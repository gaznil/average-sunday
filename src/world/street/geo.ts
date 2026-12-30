// What the map says is under a point, so nothing is put on the road or inside a building.
import data from "../../../data/osm-caltex.json" with { type: "json" };
import { buildMap } from "../map/index.ts";
import type { OsmData } from "../map/index.ts";
import { apron } from "./placements.ts";

export const map = buildMap(data as OsmData);
export type Ground = "asphalt" | "kerb" | "footpath" | "soil";
export interface XZ { x: number; z: number }

/** Road triangles filed in 4 m cells, so a lookup only tests its neighbours. */
const CELL = 4;
const cells = new Map<string, [Ground, number[]][]>();
for (const name of ["asphalt", "kerb", "footpath", "soil"] as const) {
  const p = map.surfaces[name].positions;
  for (let i = 0; i < p.length; i += 9) {
    const t = [p[i], p[i + 2], p[i + 3], p[i + 5], p[i + 6], p[i + 8]];
    const x0 = Math.floor(Math.min(t[0], t[2], t[4]) / CELL), x1 = Math.floor(Math.max(t[0], t[2], t[4]) / CELL);
    const z0 = Math.floor(Math.min(t[1], t[3], t[5]) / CELL), z1 = Math.floor(Math.max(t[1], t[3], t[5]) / CELL);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const key = `${x},${z}`;
      (cells.get(key) ?? cells.set(key, []).get(key)!).push([name, t]);
    }
  }
}

function inTriangle(x: number, z: number, t: number[]): boolean {
  const a = (t[2] - t[0]) * (z - t[1]) - (t[3] - t[1]) * (x - t[0]);
  const b = (t[4] - t[2]) * (z - t[3]) - (t[5] - t[3]) * (x - t[2]);
  const c = (t[0] - t[4]) * (z - t[5]) - (t[1] - t[5]) * (x - t[4]);
  return (a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0);
}

/** The road surface at a point, or null on open ground. */
export function surfaceAt(x: number, z: number): Ground | null {
  for (const [name, t] of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) if (inTriangle(x, z, t)) return name;
  return null;
}

/** Height a prop stands on. */
export function groundAt(x: number, z: number): number {
  const s = surfaceAt(x, z);
  return s && s !== "asphalt" ? 0.17 : s ? 0 : inRing(x, z, apron) ? 0.16 : 0.015;
}

export function inRing(x: number, z: number, ring: readonly (readonly number[])[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az)) inside = !inside;
  }
  return inside;
}

export const outlines = map.buildings.map((b) => b.rings[0].map((p) => [p.x, p.z]));

const boxes = outlines.map((r) => {
  const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
});
const inOutline = (x: number, z: number) => boxes.some((b, i) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && inRing(x, z, outlines[i]));

/** Inside a building outline, or closer to one than `margin`. */
export function inBuilding(x: number, z: number, margin = 0): boolean {
  if (inOutline(x, z)) return true;
  if (!margin) return false;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (inOutline(x + Math.cos(a) * margin, z + Math.sin(a) * margin)) return true;
  }
  return false;
}

/** Open ground all round: no road, footpath, apron or building within `r`. */
export function clear(x: number, z: number, r: number): boolean {
  if (surfaceAt(x, z) || inRing(x, z, apron) || inBuilding(x, z, r)) return false;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    for (const k of [r, r / 2]) {
      const px = x + Math.cos(a) * k, pz = z + Math.sin(a) * k;
      if (surfaceAt(px, pz) || inRing(px, pz, apron)) return false;
    }
  }
  return true;
}

/** South-west, where four landmark buildings come later: nothing over 3 m here, 50 to 130 m out. */
export function inViewWedge(x: number, z: number): boolean {
  const d = Math.hypot(x, z);
  if (d < 50 || d > 130) return false;
  // Degrees from south (+Z) towards west, seen from the photo spot and from the origin.
  return [[-7, -15], [0, 0]].some(([ox, oz]) => {
    const a = (Math.atan2(-(x - ox), z - oz) * 180) / Math.PI;
    return a > 10 && a < 43;
  });
}
