// The north-west corner: the statue garden and the unfinished column on its island. World metres; no three.js here,
// so the walls and the plant lots can ask where these places are.
import type { Line } from "./placements.ts";

/** The garden's low front wall, along the footpath, west to east. It takes the place of the tall painted wall there. */
export const FRONT: Line = [[-29, -25.3], [-18.5, -23.8], [-10, -27], [-5, -29.5], [1.5, -34]];
/** The red wall with the tiled top, behind the garden, west to east. */
export const RED: Line = [[-29, -25.3], [-24.6, -29.2], [-18.5, -31], [-12, -31.6], [-7, -32], [-3, -34.2], [0.2, -37]];
export const STATUE = { x: -16, z: -27.7, yaw: (20 * Math.PI) / 180 };
/** Two metres east of where the map puts it, to leave the signal pole and the slip road their room. */
export const COLUMN = { x: -12, z: -19.1, island: 1.75 };

const GARDEN: Line = [...FRONT, ...[...RED].reverse()];

/** Inside the garden or on the column's island, or within `pad` of them: no lot plants or clutter here. */
export function inNorthWest(x: number, z: number, pad = 0.9): boolean {
  if (Math.hypot(x - COLUMN.x, z - COLUMN.z) < COLUMN.island + pad) return true;
  let inside = false;
  for (let i = 0, j = GARDEN.length - 1; i < GARDEN.length; j = i++) {
    const [ax, az] = GARDEN[i], [bx, bz] = GARDEN[j];
    if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az)) inside = !inside;
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < pad) return true;
  }
  return inside;
}
