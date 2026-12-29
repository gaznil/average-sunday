// The way west and the near part of the Police Maidan, as plain numbers: the server reads this file too, so nothing here may build or load anything.
// Road and outline of the ground come from OpenStreetMap; walls, gate and the tree are ours (docs/briefs/35-police-maidan.md).
export type Spot = [number, number];

/** How far one gets round the junction itself, metres from the middle of the circle. */
export const TOWN = 146;
/** Middle of the trunk, and the size of the crown. */
export const TREE = { x: -315, z: -20, height: 36, reach: 37 };
/** Middle of the gate, in the north wall of the ground. */
export const GATE = { x: -270, z: -108.3, half: 5.2 };
/** Where the built part of the ground ends: ropes, and beyond them open field. */
export const FIELD = { west: -364, east: -258, north: -108.3, south: 34 };
/** The road west ends for the player at this x, at a police barrier. */
export const ROAD_END = -357;

/** Everything on the way west. Wider than the walls, which do the real stopping. */
const OPEN: Spot[] = [
  [-72, -32], [-160, -78], [-245, -90], [-245, 44], [-374, 44], [-374, -140], [-140, -140], [-72, -92],
];

function inside(x: number, z: number, ring: readonly Spot[]): boolean {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az)) within = !within;
  }
  return within;
}

/** On the road west or on the ground. */
export const onWay = (x: number, z: number): boolean => x < -72 && inside(x, z, OPEN);
/** On the ground itself, inside its walls. */
export const onField = (x: number, z: number): boolean => x > FIELD.west && x < FIELD.east && z > FIELD.north && z < FIELD.south;
/** May somebody be here at all? */
export const reachable = (x: number, z: number, slack = 0): boolean => Math.hypot(x, z) <= TOWN + slack || onWay(x, z);

const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** 0 at the junction, 1 on the ground: how far out somebody is on the way west. */
export const outward = (x: number, z: number): number => x > -100 ? 0 : ease((Math.hypot(x, z) - 150) / 125);

/** Height of the ground, metres above the road. Even at the gate and along the walls, a low rise round the trunk. */
export function fieldHeight(x: number, z: number): number {
  const wall = ease(Math.min(x - FIELD.west, FIELD.east - x, z - FIELD.north, FIELD.south - z) / 9);
  const waves = Math.sin(x * 0.21 + 1.3) * Math.sin(z * 0.17 - 0.6) * 0.055 + Math.sin(x * 0.083 - z * 0.061) * 0.05 + Math.sin(x * 0.53 + z * 0.39) * 0.012;
  const trunk = Math.exp(-((x - TREE.x) ** 2 + (z - TREE.z) ** 2) / 60) * 0.32;
  return 0.012 + wall * (0.075 + waves) + trunk;
}
