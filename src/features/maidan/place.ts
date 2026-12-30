// Neutral edges for now, easy to replace: change the numbers here, and both the picture and what stops people follow.
// Walls, ropes, barriers and shells on the way to the maidan and round it, as plain numbers. Drawn by scene.ts, solid from the start.
import type { Collider } from "../../core/types.ts";
import { EARTH, GATE, ROAD_END, TREE, type Spot } from "../../world/maidan/area.ts";
import { stageSolids } from "./stage.ts";

export interface Wall { points: Spot[]; height: number; kind: "wall" | "police" | "barrier" | "edge" }
/** A house behind the walls: middle, width, depth, height, turn, colour. */
export interface Shell {
  at: Spot; w: number; d: number; h: number; yaw: number; tint: [number, number, number]; solid?: boolean;
  kind?: "tower" | "shops" | "traffic" | "school" | "blue" | "medical" | "slate" | "lab";
}

const jamb = GATE.half + 0.4;
/** A place beside the middle of the gate, along the edge of the ground (metres, + east). */
export const beside = (d: number): Spot => [GATE.x + Math.cos(GATE.yaw) * d, GATE.z - Math.sin(GATE.yaw) * d];
/** A place across the road's end, metres from its middle (+ south). */
const across = (d: number): Spot => [ROAD_END.x + Math.cos(ROAD_END.yaw) * d, ROAD_END.z - Math.sin(ROAD_END.yaw) * d];

// One list for each side of the road, from town outwards, and one for the ground. Whoever builds the real road sides
// (docs/briefs/37-maidan-place.md) replaces the numbers of a side here; what stops people follows by itself.
/** Left on the way out: towards the maidan. */
export const SOUTH_SIDE: Wall[] = [
  { kind: "wall", height: 1.7, points: [[-122.3, -69.1], [-133.8, -78.3], [-146.8, -88.7], [-159.7, -99], [-166.2, -99.2]] },
  { kind: "wall", height: 1.55, points: [[-189.2, -107.2], [-192.5, -111.3], [-197, -111.5]] },
  { kind: "police", height: 1.45, points: [[-197, -111.5], [-213, -111.5], [-232, -111.3], [-251, -111.2], [-277, -111.0]] },
  { kind: "police", height: 1.45, points: [[-283, -111.0], [-303, -110.8], [-305, -110.8], [-323, -110.6]] },
  { kind: "police", height: 1.45, points: [[-327, -110.6], [-327.4, -110.6], [-343.1, -109.4], [-356, -106.8], EARTH[2], beside(jamb)] },
  { kind: "police", height: 1.45, points: [beside(-jamb), EARTH[0], across(9.7)] },
];
/** Right on the way out. */
export const NORTH_SIDE: Wall[] = [
  { kind: "wall", height: 1.8, points: [[-112.1, -85.6], [-122.2, -94.2], [-133.3, -103], [-146.4, -114.2]] },
  { kind: "barrier", height: 1.1, points: [[-146.4, -114.2], [-146.4, -128.8]] },
  { kind: "wall", height: 1.8, points: [[-146.4, -128.8], [-161.4, -123.9], [-176.7, -128.8], [-192.5, -128.9]] },
  { kind: "wall", height: 2.05, points: [[-192.5, -128.9], [-232, -128.7], [-269, -128.4]] },
  { kind: "wall", height: 2.05, points: [[-275, -128.4], [-308, -126.9], [-343.6, -125.4], [-381, -123.4]] },
  // The side road opposite the gate, closed for now.
  { kind: "barrier", height: 1.1, points: [[-381, -123.4], [-396.5, -120.2]] },
  { kind: "wall", height: 1.8, points: [[-396.5, -120.2], [-448, -108.2], across(-9.7)] },
];
/** Round the ground, except the edge with the gate, and the police at the road's end between and beside the two booms (world/street/ends.ts). */
export const BOUNDS: Wall[] = [
  { kind: "edge", height: 0.9, points: [...EARTH.slice(2), EARTH[0]] },
  { kind: "barrier", height: 1.1, points: [across(-9.8), across(-6.5)] },
  { kind: "barrier", height: 1.1, points: [across(-1.8), across(1.8)] },
  { kind: "barrier", height: 1.1, points: [across(6.5), across(9.8)] },
];
export const COMPOUNDS: Wall[] = [
  { kind: "wall", height: 2.05, points: [[-248, -128.6], [-248, -186], [-340, -186], [-340, -125.5]] },
  { kind: "police", height: 1.45, points: [[-251, -111.2], [-251, -76], [-305, -76], [-305, -110.8]] },
  { kind: "police", height: 1.45, points: [[-305, -76], EARTH[4]] },
];
export const WALLS: Wall[] = [...SOUTH_SIDE, ...NORTH_SIDE, ...BOUNDS, ...COMPOUNDS];

/** The rope round the trunk, so that nobody leans on the light strings. */
export const RING = 6.4;

/** Small stalls on both sides of the way from the gate to the tree, their fronts to the people walking by. */
export interface Stall { at: Spot; yaw: number; kind: "tea" | "sweets" | "balloons" | "toys" }
const along = Math.hypot(TREE.x - GATE.x, TREE.z - GATE.z), dx = (TREE.x - GATE.x) / along, dz = (TREE.z - GATE.z) / along;
export const STALLS: Stall[] = ([[15, -1, "tea"], [19, 1, "balloons"], [23, -1, "sweets"], [28, 1, "toys"], [33, -1, "tea"]] as const).map(([far, side, kind]) => ({
  at: [GATE.x + dx * far + dz * side * 7.6, GATE.z + dz * far - dx * side * 7.6], yaw: Math.atan2(-dz * side, dx * side), kind }));

export const SHELLS: Shell[] = [
  { at: [-178.8, -99.6], w: 25.2, d: 7.4, h: 7.2, yaw: -0.36, tint: [0.98, 0.86, 0.66], solid: true },
  // 7-floor cream bank & office tower (#DFD9CD)
  { at: [-159, -156], w: 36, d: 34, h: 23, yaw: 0.07, tint: [0.74, 0.69, 0.61], kind: "tower" },
  // Stained grey 2-storey & narrow 4-storey white shop blocks
  { at: [-226, -136], w: 30, d: 10, h: 7.2, yaw: 0.052, tint: [0.29, 0.26, 0.22], kind: "shops" },
  // Traffic Police 2-floor brick office (#914E35)
  { at: [-280, -96], w: 13, d: 12, h: 7.4, yaw: 0, tint: [0.28, 0.08, 0.036], kind: "traffic" },
  // School long charcoal hall & west hall (#55595A)
  { at: [-273, -196], w: 22, d: 56, h: 8, yaw: 0, tint: [0.09, 0.1, 0.1], kind: "school", solid: true },
  { at: [-322, -221], w: 24, d: 35, h: 7.5, yaw: -0.017, tint: [0.1, 0.11, 0.11], kind: "school" },
  // Blue corner block (#7198AD upper over #813C32 base)
  { at: [-371, -147], w: 14, d: 13, h: 7.2, yaw: -0.227, tint: [0.17, 0.31, 0.42], kind: "blue" },
  // Medical shop row
  { at: [-422, -115], w: 23, d: 7, h: 7.2, yaw: 0.227, tint: [0.13, 0.135, 0.135], kind: "medical" },
  // East field building (slate #525B62)
  { at: [-290, -10], w: 18, d: 36, h: 5.2, yaw: 0.052, tint: [0.085, 0.105, 0.12], kind: "slate" },
  // Laboratory (red hip roof #A95C50)
  { at: [-465, -64], w: 37, d: 28, h: 6.5, yaw: 0.192, tint: [0.68, 0.65, 0.58], kind: "lab" },
];

/** Two roadside bus shelters: centre, yaw facing road. */
export const SHELTERS: { at: Spot; yaw: number }[] = [
  { at: [-132.5, -80.2], yaw: -0.68 },
  { at: [-122, -92], yaw: 2.47 },
];

/** Police Maidan perimeter floodlight poles: [x, z, height, yaw facing inward]. */
export const FLOODLIGHTS: [x: number, z: number, h: number, yaw: number][] = [
  // Shorter parking lights along the north lip east of the gate
  [-392, -98, 6.5, 0.15],
  [-372, -100, 6.5, 0.15],
  // Tall ~14 m perimeter masts silhouetted against open sky
  [-432, -88, 14, 0.6],
  [-359, -30, 14, -1.2],
  [-310, -28, 14.5, -1.4],
  [-306, 26, 14.5, -1.55],
  [-306, 82, 14, -2.3],
  [-383, 82, 14, -3.1],
  [-476, 62, 14, 2.2],
  [-478, -24, 14, 1.3],
];

/** Shade trees behind the walls: place and size. */
export const SHADE: [x: number, z: number, scale: number][] = [
  [-130, -70, 1.15], [-143, -81, 0.9], [-154, -88, 1.3], [-204, -106.3, 0.8], [-255, -101, 1.05],
  [-119, -100, 1.1], [-134, -110.5, 1.2], [-170, -133.5, 1.15], [-186, -135, 0.95], [-204, -134.5, 1.25], [-243, -134.5, 1.2],
  [-262, -134, 0.9], [-276, -134.6, 1.2], [-312, -133, 1.3], [-330, -132.5, 1], [-349, -131, 1.25], [-412, -124, 1.2], [-437, -119, 1],
  // Round the ground: thick to the west, single ones by the road, a loose row behind.
  [-405, -99.3, 1.25], [-364, -84, 1.15], [-363, -50, 1.2], [-297, -10, 1.3], [-295, 38, 1.15], [-298, 78, 1.2], [-366, 87, 1.2], [-383, 84, 1.45], [-399, 84, 1.1],
  [-488, 72, 1.3], [-488, 42, 1.7], [-489, 8, 1.4], [-487, -22, 1.3], [-448, -46, 1.4], [-441, -76, 1.2],
];

function walls(out: Collider[]) {
  for (const { points, height } of WALLS) for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], long = Math.hypot(bx - ax, bz - az);
    // Higher than they look, so that nobody slips over.
    const tall = Math.max(1.5, height);
    out.push({ center: [(ax + bx) / 2, tall / 2, (az + bz) / 2], half: [long / 2 + 0.06, tall / 2 + 0.05, 0.14], yaw: Math.atan2(az - bz, bx - ax) });
  }
}

export function solids(): Collider[] {
  const out: Collider[] = [];
  walls(out);
  for (const { at: [x, z], w, d, h, yaw, solid } of SHELLS) if (solid) out.push({ center: [x, h / 2, z], half: [w / 2, h / 2, d / 2], yaw });
  for (const side of [-1, 1]) out.push({ center: [beside(side * GATE.half)[0], 1, beside(side * GATE.half)[1]], half: [0.32, 1, 0.32], yaw: GATE.yaw });
  // The stalls, and the two bamboo poles of the bow over the gate.
  for (const { at: [x, z], yaw } of STALLS) out.push({ center: [x + Math.sin(yaw) * 0.1, 0.75, z + Math.cos(yaw) * 0.1], half: [1.3, 0.75, 0.75], yaw });
  for (const side of [-1, 1]) out.push({ center: [beside(side * (GATE.half + 0.55))[0], 1, beside(side * (GATE.half + 0.55))[1]], half: [0.09, 1, 0.09], yaw: GATE.yaw });
  // The ring of rope round the trunk: twelve straight pieces.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI, r = RING * Math.cos(Math.PI / 12);
    out.push({ center: [TREE.x + Math.sin(a) * r, 1, TREE.z + Math.cos(a) * r], half: [RING * Math.sin(Math.PI / 12) + 0.05, 0.9, 0.06], yaw: a });
  }
  // School gateway piers (leaving 5.25 m doorway open), classroom walls (leaving 3.4 m doorway at (-273, -156) open), and furniture.
  for (const sx of [-275, -269]) out.push({ center: [sx, 1.3, -128], half: [0.38, 1.3, 0.38], yaw: 0 });
  out.push({ center: [-273, 2.1, -168], half: [11.1, 2.1, 0.16], yaw: 0 });
  out.push({ center: [-284, 2.1, -162], half: [0.16, 2.1, 6.1], yaw: 0 });
  out.push({ center: [-262, 2.1, -162], half: [0.16, 2.1, 6.1], yaw: 0 });
  out.push({ center: [-279.35, 2.1, -156], half: [4.65, 2.1, 0.16], yaw: 0 });
  out.push({ center: [-266.65, 2.1, -156], half: [4.65, 2.1, 0.16], yaw: 0 });
  out.push({ center: [-279.2, 0.5, -152.8], half: [4.0, 0.5, 0.16], yaw: 0 });
  out.push({ center: [-266.8, 0.5, -152.8], half: [4.0, 0.5, 0.16], yaw: 0 });
  // Traffic Police gate piers (6 m driveway open), building walls (leaving 2.8 m doorway at (-280, -102) open), and turf gate posts.
  for (const sx of [-277, -283]) out.push({ center: [sx, 1.1, -111.0], half: [0.3, 1.1, 0.3], yaw: 0 });
  out.push({ center: [-280, 1.8, -90], half: [6.5, 1.8, 0.16], yaw: 0 });
  out.push({ center: [-286.5, 1.8, -96], half: [0.16, 1.8, 6.0], yaw: 0 });
  out.push({ center: [-273.5, 1.8, -96], half: [0.16, 1.8, 6.0], yaw: 0 });
  out.push({ center: [-283.95, 1.8, -102], half: [2.55, 1.8, 0.16], yaw: 0 });
  out.push({ center: [-276.05, 1.8, -102], half: [2.55, 1.8, 0.16], yaw: 0 });
  for (const sx of [-323, -327]) out.push({ center: [sx, 1.0, -110.6], half: [0.24, 1.0, 0.24], yaw: 0 });
  for (const { at: [x, z], yaw } of SHELTERS) out.push({ center: [x, 1.8, z], half: [2.5, 1.8, 0.9], yaw });
  for (const [x, z] of FLOODLIGHTS) out.push({ center: [x, 2, z], half: [0.22, 2, 0.22], yaw: 0 });
  // Turf net-cage perimeter colliders with a 3 m walk-in gap on the north-west side (lx = -18..-15).
  const tc = Math.cos(0.105), ts = Math.sin(0.105);
  const turfAt = (lx: number, lz: number): [number, number, number] => [-336 + lx * tc + lz * ts, 1.5, -65 - lx * ts + lz * tc];
  out.push({ center: turfAt(22.5, 0), half: [0.2, 1.5, 30.5], yaw: 0.105 });
  out.push({ center: turfAt(-22.5, 0), half: [0.2, 1.5, 30.5], yaw: 0.105 });
  out.push({ center: turfAt(0, 30.5), half: [22.5, 1.5, 0.2], yaw: 0.105 });
  out.push({ center: turfAt(-20.25, -30.5), half: [2.25, 1.5, 0.2], yaw: 0.105 });
  out.push({ center: turfAt(3.75, -30.5), half: [18.75, 1.5, 0.2], yaw: 0.105 });
  out.push(...stageSolids());
  return out;
}
