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
export const statueYaw = 75 * DEG;
export const teaStall: Placement = byBuilding(-6.4, 1.15, -12 * DEG);
export const rainTree: Placement = { x: -21.5, z: 25.5, y: 0.1, yaw: 0.6 };

export const signalPole: Placement = byBuilding(9.6, 6.5, -20 * DEG);
export const electricPoles: (Placement & { lean: number })[] = [
  { x: -15.5, z: 33.5, yaw: 148 * DEG, lean: 0.045 },
  { x: 9.5, z: 36, yaw: 190 * DEG, lean: -0.03 },
  { x: 24, z: 22, yaw: 225 * DEG, lean: 0.025 },
  { x: -30, z: 27, yaw: 120 * DEG, lean: -0.04 },
];

export const scooters: Placement[] = [0.2, 1.05, 1.85, 2.75, 3.55, 4.45, 5.3].map((x) => byBuilding(x, 1.55, Math.PI));
export const autorickshaw: Placement = { x: -2.5, z: 18.4, y: 0, yaw: -100 * DEG };

/** Paving that fills the bare ground between the road's footpath and the shops, as [x, z]. */
export const apron: [number, number][] = [
  [5.8, 22.4], [0, 22.6], [-7.3, 21.8], [-12, 33], [-7.42, 36.11], [3.64, 42.91], [7, 44], [9.5, 36],
];

export const dustbin: Placement = byBuilding(7.3, 0.6);
export const plants: Placement[] = [byBuilding(6.8, 1.9), byBuilding(7.1, -0.6), byBuilding(7.0, -2.4), byBuilding(-6.9, -5.5), byBuilding(-7, -6.6)];
/** Crows: two on the hoarding frame, one on the road, one on the island wall, one by the stall. */
export const crows: Placement[] = [
  byBuilding(-1.6, -0.45, 0.9, 17.62), byBuilding(3.4, -0.45, -1.2, 17.62),
  { x: -4.5, z: 17, y: 0, yaw: 2.2 }, { x: -5, z: 11.95, y: 0.76, yaw: -0.6 }, byBuilding(-5.2, 2.4, 0.4),
];
