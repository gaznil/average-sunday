import type { Point } from "../map/parse.ts";

export const PINK_ROW_ID = 1130887114;
export const PINK_ROOF = 8.5;
export const PINK_WEST = 3;
export const PINK_FRONT = 2;
const west = { x: 31, z: -43 };
const east = { x: 75.1, z: -38.6 };
const angle = Math.atan2(east.z - west.z, east.x - west.x);
export const PINK_YAW = -angle;
export const MILMA_OPENING = { left: 3.05, right: 9.35, height: 3.02 };
export const pinkRing: Point[] = [
  { x: 71.5, z: -47.4 }, { x: 77, z: -46 }, east,
  west, { x: 39, z: -60.5 }, { x: 50.5, z: -60.6 }, { x: 73.4, z: -54.8 },
];

export function pinkPoint(u: number, depth = 0): Point {
  return {
    x: west.x + u * Math.cos(angle) - depth * Math.sin(angle),
    z: west.z + u * Math.sin(angle) + depth * Math.cos(angle),
  };
}
