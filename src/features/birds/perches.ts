// Verified perch network for Caltex Junction birds: ground/apron/road spots, laterite & office walls,
// electric wires, roofs/hoardings, and the big rain tree crown over the auto stand (x ~ 30, z ~ -20, y 5..14 m).
import {
  byBuilding, electricPoles, island, PAVEMENT, rainTree, roadPoles, teaStall,
} from "../../world/street/placements.ts";

export type PerchKind = "ground" | "wall" | "wire" | "roof" | "tree";

export interface Perch {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly kind: PerchKind;
  readonly roamRadius: number;
}

/** Big rain tree over the auto stand (area marked by the owner in feedback photo 4). */
export const AUTO_TREE = {
  x: 30,
  z: -20,
  radius: 10.5,
  canopyMinY: 5.5,
  canopyMaxY: 13.8,
} as const;

function wirePoint(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  t: number, sag: number,
): { x: number; y: number; z: number; yaw: number } {
  const x = ax + (bx - ax) * t;
  const y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
  const z = az + (bz - az) * t;
  // Face perpendicular to the wire so perched silhouettes read crisply from the street.
  const wireYaw = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
  return { x, y, z, yaw: wireYaw };
}

/** Curated perches for Indian House Crows across road edges, shop apron, walls, wires, roofs and hoarding frames. */
export function buildCrowPerches(): readonly Perch[] {
  const apron1 = byBuilding(-2.4, 3.3, 0.4, PAVEMENT);
  const apron2 = byBuilding(-6.4, 2.7, -0.7, PAVEMENT);
  const apron3 = byBuilding(2.6, 3.8, 2.4, PAVEMENT);
  const roof1 = byBuilding(-4.2, 0.05, 0, 8.06);
  const roof2 = byBuilding(1.8, 0.05, 0, 8.06);
  const roof3 = byBuilding(-6.55, -5.8, -Math.PI / 2, 8.06);

  const p0 = electricPoles[0], p1 = electricPoles[1], p2 = electricPoles[2], p3 = electricPoles[3];
  const w01a = wirePoint(p0.x, 8.4, p0.z, p1.x, 8.4, p1.z, 0.34, 0.55);
  const w01b = wirePoint(p0.x, 8.4, p0.z, p1.x, 8.4, p1.z, 0.66, 0.55);
  const w12a = wirePoint(p1.x, 8.5, p1.z, p2.x, 8.5, p2.z, 0.45, 0.52);
  const w30a = wirePoint(p3.x, 8.5, p3.z, p0.x, 8.4, p0.z, 0.52, 0.48);

  return [
    // Ground / apron / road-edge foraging spots (crows hop, peck & spook when approached within ~4 m)
    { id: "road-circle-s", x: -4.5, y: 0.005, z: 17.0, yaw: 2.2, kind: "ground", roamRadius: 1.5 },
    { id: "apron-stall", x: apron1.x, y: PAVEMENT, z: apron1.z, yaw: apron1.yaw, kind: "ground", roamRadius: 1.9 },
    { id: "apron-east", x: apron2.x, y: PAVEMENT, z: apron2.z, yaw: apron2.yaw, kind: "ground", roamRadius: 1.6 },
    { id: "apron-corner", x: apron3.x, y: PAVEMENT, z: apron3.z, yaw: apron3.yaw, kind: "ground", roamRadius: 1.6 },
    { id: "road-east-kerb", x: 24.5, y: 0.17, z: -20.2, yaw: -1.1, kind: "ground", roamRadius: 1.4 },
    { id: "footpath-west", x: -33.2, y: 0.17, z: 22.8, yaw: 0.9, kind: "ground", roamRadius: 1.5 },
    { id: "bus-stop-kerb", x: 43.2, y: 0.17, z: -34.2, yaw: -2.4, kind: "ground", roamRadius: 1.4 },

    // Central island laterite wall, office compound walls & east laterite walls
    { id: "island-wall-s", x: -3.0, y: island.wallTop + 0.01, z: 7.42, yaw: -0.6, kind: "wall", roamRadius: 0 },
    { id: "island-wall-e", x: 6.2, y: island.wallTop + 0.01, z: 5.05, yaw: 0.9, kind: "wall", roamRadius: 0 },
    { id: "island-wall-n", x: -1.6, y: island.wallTop + 0.01, z: -7.84, yaw: 2.9, kind: "wall", roamRadius: 0 },
    { id: "office-wall-w", x: -35.2, y: 2.02, z: 13.8, yaw: 1.55, kind: "wall", roamRadius: 0 },
    { id: "office-wall-nw", x: -14.2, y: 2.02, z: -25.4, yaw: 2.8, kind: "wall", roamRadius: 0 },
    { id: "laterite-east-1", x: 24.7, y: 1.13, z: 9.4, yaw: -1.5, kind: "wall", roamRadius: 0 },
    { id: "laterite-east-2", x: 29.5, y: 1.13, z: 29.0, yaw: -1.2, kind: "wall", roamRadius: 0 },

    // Electric wires overhead
    { id: "wire-apron-1", ...w01a, kind: "wire", roamRadius: 0 },
    { id: "wire-apron-2", ...w01b, kind: "wire", roamRadius: 0 },
    { id: "wire-east-1", ...w12a, kind: "wire", roamRadius: 0 },
    { id: "wire-west-1", ...w30a, kind: "wire", roamRadius: 0 },

    // Hoarding frames, corner building parapet & stall roofs
    { id: "hoarding-1", x: -5.4, y: 22.2, z: 41.25, yaw: 0.9, kind: "roof", roamRadius: 0 },
    { id: "hoarding-2", x: -7.6, y: 22.2, z: 41.25, yaw: -1.2, kind: "roof", roamRadius: 0 },
    { id: "parapet-1", x: roof1.x, y: roof1.y ?? 8.06, z: roof1.z, yaw: roof1.yaw, kind: "roof", roamRadius: 0 },
    { id: "parapet-2", x: roof2.x, y: roof2.y ?? 8.06, z: roof2.z, yaw: roof2.yaw, kind: "roof", roamRadius: 0 },
    { id: "parapet-east", x: roof3.x, y: roof3.y ?? 8.06, z: roof3.z, yaw: roof3.yaw, kind: "roof", roamRadius: 0 },
    { id: "tea-roof", x: teaStall.x + 0.6, y: 2.52, z: teaStall.z - 0.8, yaw: 2.4, kind: "roof", roamRadius: 0 },
    { id: "bus-roof", x: 47.0, y: 2.66, z: -35.6, yaw: 0.4, kind: "roof", roamRadius: 0 },
  ];
}

/** Roosting perches for white Cattle Egrets in the big rain tree over the auto stand (+ a few on the west rain tree). */
export function buildEgretPerches(): readonly Perch[] {
  const cx = AUTO_TREE.x, cz = AUTO_TREE.z;
  // Spread naturally across the umbrella dome (radius 2.2..9.4 m, height 6.4..13.5 m) so white silhouettes stand out clearly.
  const canopyOffsets: readonly [number, number, number, number][] = [
    [-6.2, 8.8, -3.4, 0.8],
    [-4.1, 10.6, -5.8, -0.5],
    [-1.4, 12.4, -4.2, 1.4],
    [2.3, 13.2, -3.0, -1.2],
    [5.8, 11.1, -4.6, 2.2],
    [7.6, 8.6, -1.8, -2.1],
    [4.4, 9.8, 2.6, 0.3],
    [0.8, 11.8, 3.8, -0.9],
    [-3.2, 9.4, 4.1, 1.8],
    [-7.4, 7.6, 1.2, 2.6],
    [-2.0, 7.2, -7.6, -0.2],
    [1.6, 8.2, -8.2, 0.5],
    [6.1, 7.4, -7.1, -1.6],
    [-5.1, 11.4, -0.4, 1.1],
    [3.5, 12.1, 0.4, -2.5],
  ];
  const perches: Perch[] = canopyOffsets.map(([dx, y, dz, yaw], i) => ({
    id: `egret-auto-tree-${i}`,
    x: cx + dx,
    y,
    z: cz + dz,
    yaw,
    kind: "tree",
    roamRadius: 0,
  }));

  // 3 perches on the west rain tree so egrets occasionally glide across the junction.
  perches.push(
    { id: "egret-west-tree-0", x: rainTree.x + 2.4, y: 8.6, z: rainTree.z - 2.1, yaw: 1.2, kind: "tree", roamRadius: 0 },
    { id: "egret-west-tree-1", x: rainTree.x - 1.8, y: 9.8, z: rainTree.z + 2.6, yaw: -0.7, kind: "tree", roamRadius: 0 },
    { id: "egret-west-tree-2", x: rainTree.x + 4.1, y: 7.9, z: rainTree.z + 1.4, yaw: 2.3, kind: "tree", roamRadius: 0 },
  );
  return perches;
}

/** Perches for Rock Pigeons: inside the big rain tree crown and lined up along nearby overhead electric wires. */
export function buildPigeonPerches(): readonly Perch[] {
  const cx = AUTO_TREE.x, cz = AUTO_TREE.z;
  const rp0 = roadPoles[0], rp1 = roadPoles[1];
  const ep1 = electricPoles[1], ep2 = electricPoles[2];
  const perches: Perch[] = [];

  // 6 mid-canopy branch perches in the big rain tree over the auto stand (y 5.5..9.8 m)
  const treeSpots: readonly [number, number, number, number][] = [
    [-3.6, 6.4, -2.5, 0.4],
    [0.5, 6.8, -5.2, -1.1],
    [3.9, 6.2, -3.1, 2.0],
    [-1.2, 7.9, 1.6, -0.6],
    [2.4, 8.6, -0.8, 1.5],
    [-4.8, 5.9, -5.4, 0.9],
  ];
  treeSpots.forEach(([dx, y, dz, yaw], i) => {
    perches.push({
      id: `pigeon-tree-${i}`,
      x: cx + dx,
      y,
      z: cz + dz,
      yaw,
      kind: "tree",
      roamRadius: 0,
    });
  });

  // 6 wire perches along the east road (right beside the auto stand & big rain tree!)
  const eastFracs = [0.14, 0.21, 0.30, 0.41, 0.53, 0.66];
  eastFracs.forEach((t, i) => {
    const pt = wirePoint(rp0.x, 8.4, rp0.z, rp1.x, 8.4, rp1.z, t, 0.68);
    perches.push({ id: `pigeon-east-wire-${i}`, ...pt, kind: "wire", roamRadius: 0 });
  });

  // 4 wire perches along the south-east electric poles near the circle
  const seFracs = [0.24, 0.36, 0.58, 0.72];
  seFracs.forEach((t, i) => {
    const pt = wirePoint(ep1.x, 8.3, ep1.z, ep2.x, 8.3, ep2.z, t, 0.55);
    perches.push({ id: `pigeon-se-wire-${i}`, ...pt, kind: "wire", roamRadius: 0 });
  });

  return perches;
}
