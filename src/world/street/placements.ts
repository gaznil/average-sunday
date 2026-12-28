import { PINK_YAW, pinkPoint } from "../buildings/pinkLayout.ts";

/** The one table that says where everything stands. World metres, +X east, +Z south; yaw turns +Z towards +X. */
export interface Placement { x: number; z: number; y?: number; yaw: number }

/** Top of the pavement in front of the shops; the map's footpath is 1 cm higher. */
export const PAVEMENT = 0.16;

const DEG = Math.PI / 180;

/** Middle of the north wall of OSM way 532550301, facing the circle. */
export const building: Placement = { x: -1.89, z: 39.51, yaw: 148.4 * DEG };

/** A spot given in the corner building's own space (+X to the viewer's right, +Z towards the road). */
export function byBuilding(x: number, z: number, turn = 0, y = PAVEMENT): Placement {
  const c = Math.cos(building.yaw), s = Math.sin(building.yaw);
  return { x: building.x + x * c + z * s, z: building.z - x * s + z * c, y, yaw: building.yaw + turn };
}

export const pillar: Placement = { x: 0, z: 0, yaw: 0 };
/** Solved from the photo: laterite wall, sloping soil strip, black and white kerb ring. */
export const island = { wall: 8, wallTop: 0.75, kerbIn: 9.9, kerbOut: 10.3, soilHigh: 0.22, soilLow: 0.07 };
/** The drum and statue stand off the island's centre. */
export const drum = { x: -3.5, z: -1 };
export const statueYaw = 75 * DEG;
/** Against the wall in the first bay of the corner building. */
export const teaStall: Placement = byBuilding(-4.75, 0);
/** Behind the office wall, reaching over the road: from the circle it must not hide the unfinished tower. */
export const rainTree: Placement = { x: -38.2, z: 21.5, y: 0.1, yaw: 0.6 };

export const signalPole: Placement = byBuilding(9.6, 6.5, -20 * DEG);
export const electricPoles: (Placement & { lean: number })[] = [
  { x: -15.5, z: 33.5, yaw: 148 * DEG, lean: 0.045 },
  { x: 9.5, z: 36, yaw: 190 * DEG, lean: -0.03 },
  { x: 24, z: 22, yaw: 225 * DEG, lean: 0.025 },
  { x: -30, z: 27, yaw: 120 * DEG, lean: -0.04 },
];

export const scooters: Placement[] = [0.2, 1.05, 1.85, 2.75, 3.55, 4.45].map((x) => byBuilding(x, 1.55, Math.PI));
/** Free scooters at the head of the auto queue, the shop row and the bus stop. */
export const freeScooters: Placement[] = [
  { x: 23.1, z: -22.5, y: 0, yaw: -67 * DEG }, { x: -9.8, z: 33.2, y: PAVEMENT, yaw: 158 * DEG }, { x: 54.8, z: -37.42, y: 0.015, yaw: 180 * DEG },
];
export const autorickshaw: Placement = { x: -2, z: 19.1, y: 0, yaw: -100 * DEG };

/** Paving from wall to road on both sides of the corner block, as [x, z]. Its edge lies under the road's footpath. */
export const apron: [number, number][] = [
  [-14, 28], [-10, 24.3], [-6, 21.7], [-2, 20.4], [0, 20], [2, 20.9], [4, 19.9], [8, 23.8],
  [12.4, 30], [14.1, 34], [15.4, 38], [16.7, 42], [17.9, 46], [19, 50], [21.3, 56], [21.6, 60],
  [-36.1, 60], [-34.9, 58], [-32, 54], [-29, 50], [-26.1, 46], [-23.3, 42], [-20.8, 38], [-18.4, 34],
];

export const dustbin: Placement = byBuilding(7.3, 0.6);
export const plants: Placement[] = [byBuilding(6.6, 1.4), byBuilding(7.1, -2), byBuilding(7.0, -3.2), byBuilding(-6.9, -5.5), byBuilding(-7, -6.6)];
/** Crows: two on the hoarding frame, one on the road, one on the island wall, one by the stall. */
export const crows: Placement[] = [
  { x: -5.4, z: 41.25, y: 22.2, yaw: 0.9 }, { x: -7.6, z: 41.25, y: 22.2, yaw: -1.2 },
  { x: -4.5, z: 17, y: 0, yaw: 2.2 }, { x: -3, z: 7.25, y: 0.76, yaw: -0.6 }, byBuilding(-2.4, 3.3, 0.4),
];

// ---- The rest of the junction (brief 09). ----

export type Line = [number, number][];
/** Painted office walls, about 2 m, along the west and north-west side. A break in a list is a gate. */
export const officeWalls: Line[] = [
  [[-41.8, 37], [-36.4, 30], [-35, 19], [-35.4, 9]],
  [[-36.4, 4.6], [-38.8, 0], [-45.4, -7], [-52, -12.6]],
  [[-55, -14.5], [-66, -23.6], [-90, -42.5]],
  [[16.6, -53], [9, -44], [1.5, -34], [-5, -29.5]],
  [[-10, -27], [-18.5, -23.8], [-29, -25.3], [-42.2, -30], [-60, -44], [-90, -68]],
];
/** Low laterite walls with a pierced top, east of the circle and along the east road. */
export const lateriteWalls: Line[] = [
  [[24.5, 6.4], [24.9, 12.5]],
  [[26.6, 20], [28.2, 26], [31.5, 33], [35.5, 41]],
  [[54, -20.4], [58, -20.6], [76, -21.4]],
];

/** Along the roads: [x, z, size, turn]. */
export const roadTrees: [number, number, number, number][] = [
  [-42.5, 3, 0.7, 2.1], [-44.5, -9.5, 0.8, 4.4], [-65, -18.5, 0.72, 1.1], [-22, -27, 0.62, 3.4], [-50, -38.5, 0.75, 5.6],
  [1, -37, 0.66, 0.4], [62, -19, 0.74, 5], [33.5, 43, 0.72, 1.8], [56, -35.5, 0.6, 4],
];
/** Coconut palms behind walls and buildings: [x, z, height]. */
export const palms: [number, number, number][] = [
  [-43, 4, 9], [-48, 12, 11], [-41, -18, 8.5], [-15, -34, 10], [-36, -38, 9], [-5, -38, 11.5], [43, -65, 10],
  [32, 9, 9.5], [36, 23, 11], [48, 5, 8], [72, -10, 10.5], [39.5, 55, 9], [42, 38, 11.5], [-72, -24, 10],
];
/** Lines of bushes, inside the walls: from, to. */
export const bushRows: [number, number, number, number][] = [
  [-38, 29, -36.6, 11], [-38.5, 4, -51, -11], [-57, -14, -84, -36], [-11, -29, -40, -31.5], [-44, -34, -80, -63],
  [1, -37, 11, -49], [29.5, 26, 36, 40], [55, -19.1, 70, -19.6],
];

export const bus: Placement = { x: 46, z: -29.3, yaw: 89 * DEG };
export const busStop: Placement = { x: 47, z: -35.6, yaw: 0 };
export type Car = Placement & { shape: "hatch" | "sedan"; colour: "white" | "silver" | "red" };
export const cars: Car[] = [
  { x: 58, z: -29, yaw: 88 * DEG, shape: "hatch", colour: "red" },
  { x: 30.5, z: 6, yaw: 4 * DEG, shape: "hatch", colour: "silver" },
];
export const standTree = { x: 27, z: -19.5 };
// Two of the fixed 37 traffic slots move here from the two parked scooter rows.
export const autoStand: Placement[] = [
  { x: 26, z: -22.9, yaw: -94 * DEG }, { x: 29.2, z: -23.15, yaw: -92 * DEG },
  { x: 32.4, z: -23.4, yaw: -95 * DEG }, { x: 35.6, z: -23.6, yaw: -93 * DEG },
  { x: 38.8, z: -23.8, yaw: -91 * DEG },
];
export const carrier: Placement = { x: 47, z: -23.8, yaw: -92 * DEG };
/** Rows of parked scooters: first, step, count, facing. */
export const scooterRows: { x: number; z: number; dx: number; dz: number; count: number; yaw: number }[] = [
  { x: 52.6, z: -17.5, dx: 0, dz: 0.9, count: 3, yaw: -90 * DEG },
  { x: 52, z: -37.3, dx: 0.9, dz: -0.04, count: 2, yaw: 180 * DEG },
];

export const roadPoles: (Placement & { lean: number })[] = [
  // Each run follows one road outwards.
  { x: 28, z: -33.2, yaw: 0, lean: 0.035 }, { x: 57, z: -35, yaw: 0.05, lean: -0.025 }, { x: 80, z: -35.6, yaw: 0, lean: 0.04 },
  { x: 34.2, z: -52, yaw: 116 * DEG, lean: -0.03 }, { x: 43.5, z: -73, yaw: 116 * DEG, lean: 0.045 }, { x: 55.5, z: -97, yaw: 116 * DEG, lean: -0.02 },
  { x: -23, z: -24.3, yaw: 2 * DEG, lean: -0.04 }, { x: -46, z: -33, yaw: 38 * DEG, lean: 0.03 }, { x: -68, z: -50, yaw: 38 * DEG, lean: -0.025 },
  { x: 33, z: 46, yaw: 72 * DEG, lean: 0.03 }, { x: 50.5, z: 74, yaw: 64 * DEG, lean: -0.035 },
];
/** Which road poles are strung together. */
export const poleRuns = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10]];
/** Legacy furniture slots. The pump feature supplies the working heads. */
export const signals: Placement[] = [];
/** Street lamps: the arm reaches towards +Z of its own space. */
export const lamps: Placement[] = [
  { x: 25.8, z: -5, yaw: -90 * DEG }, { x: 41, z: -33.4, yaw: 0 }, { x: -37, z: -28.4, yaw: 40 * DEG },
  { x: -34.6, z: 24, yaw: 90 * DEG }, { x: 30, z: 37.5, yaw: -108 * DEG }, { x: 68, z: -22.4, yaw: 180 * DEG },
];
/** The lit advertising box on the north island, as in photo c24, and a green direction board on the west one. */
export const adBoard: Placement = { x: 9.6, z: -28.5, yaw: -30 * DEG };
export const roadBoard: Placement = { x: -27.5, z: 7, yaw: 75 * DEG };
export const railings: Line[] = [
  [[24, -20.9], [37, -22]],
  [[30, -32.3], [44, -32.9]],
  [[23.4, 24], [27.8, 34], [31.2, 40]],
];
/** Concrete blocks down the middle of the east and north roads. */
export const dividers: Line[] = [[[37, -27.1], [62, -28.2]]];
export const stalls: (Placement & { tint: "blue" | "tin" })[] = [
  { ...pinkPoint(5.8, 2.05), yaw: PINK_YAW, tint: "blue" },
  { x: 27.4, z: 16.2, yaw: -92 * DEG, tint: "tin" },
];

export const blueKiosk = { x: 42, z: -37.65 };

// Fixtures on the central island in 2026.
export const islandBollards = { start: -45 * DEG, spacing: 0.95, missing: [4, 12, 20] };
export const islandColumn = { x: 2.2, z: -2.6 };
export const islandMasts = [{ x: 3.6, z: 0.8 }, { x: 0.6, z: 3.4 }];
export const islandFrangipani = { x: 4.6, z: -4 };
/** The fuel canopy mapped as a solid building and replaced by the open model on join. */
export const indianOilCanopyId = 1130886714;
export const pumpForecourts: Line[] = [
  [[21, -23], [31, -27], [53, -22.5], [54, 3.7], [25, 3.7], [21, 1.1], [23, -4], [31, -4], [31, -16], [21, -17]],
  [[-42.8, 65], [-36, 61], [-30, 65], [-32, 78], [-43, 79], [-49.5, 74]],
];
