// Neutral edges for now, easy to replace: change the numbers here, and both the picture and what stops people follow.
// Walls, ropes, barriers and shells on the way to the maidan and round it, as plain numbers. Drawn by scene.ts, solid from the start.
import type { Collider } from "../../core/types.ts";
import { FIELD, GATE, ROAD_END, TREE, type Spot } from "../../world/maidan/area.ts";

export interface Wall { points: Spot[]; height: number; kind: "wall" | "police" | "barrier" | "rope" }
/** A house behind the walls: middle, width, depth, height, turn, colour. */
export interface Shell { at: Spot; w: number; d: number; h: number; yaw: number; tint: [number, number, number]; solid?: boolean }

const jamb = GATE.half + 0.45;
export const WALLS: Wall[] = [
  // South of the road: garden wall, then the yard of the craft shop, the police yard, and the wall of the ground up to the gate.
  { kind: "wall", height: 1.7, points: [[-122.3, -69.1], [-133.8, -78.3], [-146.8, -88.7], [-159.7, -99], [-166.2, -99.2]] },
  { kind: "wall", height: 1.55, points: [[-189.2, -107.2], [-192.5, -111.3], [-197, -111.5]] },
  { kind: "police", height: 1.45, points: [[-197, -111.5], [-213, -111.5], [-232, -111.3], [-251, -111.2]] },
  { kind: "police", height: 1.45, points: [[-251, -111.2], [GATE.x + jamb + 3, -111.1], [GATE.x + jamb, GATE.z]] },
  { kind: "police", height: 1.45, points: [[GATE.x - jamb, GATE.z], [GATE.x - jamb - 3, -110.9], [-303, -110.8], [-327.4, -110.6], [-343.1, -109.4], [ROAD_END - 1.5, -107.4], [FIELD.west - 1, -107.2]] },
  // East of the ground.
  { kind: "police", height: 1.9, points: [[FIELD.east + 0.6, -111.2], [FIELD.east + 0.6, -78], [FIELD.east + 0.6, -40], [FIELD.east + 0.6, -2], [FIELD.east + 0.6, FIELD.south + 1]] },
  // North of the road, with the side lane closed by the police.
  { kind: "wall", height: 1.8, points: [[-112.1, -85.6], [-122.2, -94.2], [-133.3, -103], [-146.4, -114.2]] },
  { kind: "barrier", height: 1.1, points: [[-146.4, -114.2], [-146.4, -128.8]] },
  { kind: "wall", height: 1.8, points: [[-146.4, -128.8], [-161.4, -123.9], [-176.7, -128.8], [-192.5, -128.9]] },
  { kind: "wall", height: 2.05, points: [[-192.5, -128.9], [-232, -128.7], [-272.3, -128.4], [-308, -126.9], [-343.6, -125.4], [ROAD_END - 1.5, -123.5]] },
  // The road's end: between and beside the two booms (world/street/ends.ts).
  { kind: "barrier", height: 1.1, points: [[ROAD_END, -107.3], [ROAD_END, -109.8]] },
  { kind: "barrier", height: 1.1, points: [[ROAD_END, -114.3], [ROAD_END, -117.5]] },
  { kind: "barrier", height: 1.1, points: [[ROAD_END, -122], [ROAD_END, -123.7]] },
  // Open field goes on beyond these ropes.
  { kind: "rope", height: 1.05, points: [[FIELD.west, -107.2], [FIELD.west, FIELD.south]] },
  { kind: "rope", height: 1.05, points: [[FIELD.west, FIELD.south], [FIELD.east + 0.6, FIELD.south]] },
];

/** The rope round the trunk, so that nobody leans on the light strings. */
export const RING = 6.4;

export const SHELLS: Shell[] = [
  { at: [-178.8, -99.6], w: 25.2, d: 7.4, h: 7.2, yaw: -0.36, tint: [0.98, 0.86, 0.66], solid: true },
  { at: [-225, -99.5], w: 42, d: 9.5, h: 4.4, yaw: 0, tint: [0.92, 0.78, 0.58] },
  { at: [-160, -154], w: 34, d: 13, h: 11, yaw: 0, tint: [0.9, 0.9, 0.86] },
  { at: [-222, -148], w: 40, d: 12, h: 7.4, yaw: 0, tint: [0.96, 0.88, 0.72] },
  { at: [-292, -146], w: 26, d: 11, h: 7.2, yaw: 0, tint: [0.76, 0.86, 0.84] },
  { at: [-243, -62], w: 16, d: 11, h: 7, yaw: -1.57, tint: [0.92, 0.72, 0.6] },
  { at: [-241, 10], w: 24, d: 13, h: 10.4, yaw: -1.57, tint: [0.9, 0.88, 0.8] },
];

/** Shade trees behind the walls: place and size. */
export const SHADE: [x: number, z: number, scale: number][] = [
  [-130, -70, 1.15], [-143, -81, 0.9], [-154, -88, 1.3], [-204, -106.3, 0.8], [-255, -101, 1.05],
  [-119, -100, 1.1], [-134, -110.5, 1.2], [-170, -133.5, 1.15], [-186, -135, 0.95], [-204, -134.5, 1.25], [-243, -134.5, 1.2],
  [-262, -134, 0.9], [-276, -134.6, 1.2], [-312, -133, 1.3], [-330, -132.5, 1], [-349, -131, 1.25],
  [-252, -80, 1.25], [-251, -36, 1.35], [-252, -14, 1.05], [-250, 30, 1.3], [-300, 47, 1.4], [-335, 52, 1.2], [-276, 46, 1.1], [-392, -96, 1.4], [-396, -40, 1.5], [-398, 14, 1.3],
];

function walls(out: Collider[]) {
  for (const { points, height, kind } of WALLS) for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], long = Math.hypot(bx - ax, bz - az);
    // Ropes stop a scooter and a walker alike; higher than they look, so that nobody slips over.
    const tall = Math.max(1.5, height);
    out.push({ center: [(ax + bx) / 2, tall / 2, (az + bz) / 2], half: [long / 2 + 0.06, tall / 2 + 0.05, kind === "rope" ? 0.06 : 0.14], yaw: Math.atan2(az - bz, bx - ax) });
  }
}

export function solids(): Collider[] {
  const out: Collider[] = [];
  walls(out);
  for (const { at: [x, z], w, d, h, yaw, solid } of SHELLS) if (solid) out.push({ center: [x, h / 2, z], half: [w / 2, h / 2, d / 2], yaw });
  for (const side of [-1, 1]) out.push({ center: [GATE.x + side * GATE.half, 1.6, GATE.z], half: [0.42, 1.6, 0.42] });
  // The ring of rope round the trunk: twelve straight pieces.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI, r = RING * Math.cos(Math.PI / 12);
    out.push({ center: [TREE.x + Math.sin(a) * r, 1, TREE.z + Math.cos(a) * r], half: [RING * Math.sin(Math.PI / 12) + 0.05, 0.9, 0.06], yaw: a });
  }
  return out;
}
