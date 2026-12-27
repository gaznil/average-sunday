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
export const rainTree: Placement = { x: -22, z: 26, y: 0.1, yaw: 0.6 };

export const signalPole: Placement = byBuilding(9.6, 6.5, -20 * DEG);
export const electricPoles: (Placement & { lean: number })[] = [
  { x: -15.5, z: 33.5, yaw: 148 * DEG, lean: 0.045 },
  { x: 9.5, z: 36, yaw: 190 * DEG, lean: -0.03 },
  { x: 24, z: 22, yaw: 225 * DEG, lean: 0.025 },
  { x: -30, z: 27, yaw: 120 * DEG, lean: -0.04 },
];

export const scooters: Placement[] = [0.2, 1.05, 1.85, 2.75, 3.55, 4.45, 5.3].map((x) => byBuilding(x, 1.55, Math.PI));
export const autorickshaw: Placement = { x: -2.5, z: 18.4, y: 0, yaw: -100 * DEG };

/** Paving from wall to road on both sides of the corner block, as [x, z]. Its edge lies under the road's footpath. */
export const apron: [number, number][] = [
  [-14, 28], [-10, 24.3], [-6, 21.7], [-2, 20.4], [0, 20], [2, 20.9], [4, 19.9], [8, 23.8],
  [12.4, 30], [14.1, 34], [15.4, 38], [16.7, 42], [17.9, 46], [19, 50], [21.3, 56], [21.6, 62], [24, 66], [25.2, 70], [27.4, 76],
  [-46.2, 76], [-42.2, 68], [-37.8, 62], [-34.9, 58], [-32, 54], [-29, 50], [-26.1, 46], [-23.3, 42], [-20.8, 38], [-18.4, 34],
];

export const dustbin: Placement = byBuilding(7.3, 0.6);
export const plants: Placement[] = [byBuilding(6.6, 1.4), byBuilding(7.1, -2), byBuilding(7.0, -3.2), byBuilding(-6.9, -5.5), byBuilding(-7, -6.6)];
/** Crows: two on the hoarding frame, one on the road, one on the island wall, one by the stall. */
export const crows: Placement[] = [
  byBuilding(0.1, -2.74, 0.9, 20.76), byBuilding(4.34, -5.39, -1.2, 20.76),
  { x: -4.5, z: 17, y: 0, yaw: 2.2 }, { x: -3, z: 7.25, y: 0.76, yaw: -0.6 }, byBuilding(-2.4, 3.3, 0.4),
];
