// The way west and the Police Maidan, as plain numbers: the server reads this file too, so nothing here may build or load anything.
// Road from OpenStreetMap; place and outline of the bare ground measured in docs/briefs/37-maidan-place.md (plus or minus 3 to 8 m).
export type Spot = [number, number];

/** How far one gets round the junction itself, metres from the middle of the circle. */
export const TOWN = 146;
/** Middle of the trunk, and the size of the crown. */
export const TREE = { x: -399, z: 12, height: 36, reach: 37 };
/** Middle of the gate in the north edge of the ground, half its opening, and how it stands to the road. */
export const GATE = { x: -414, z: -95, half: 3.4, yaw: 0.15 };
/** The bare earth. The gate lies on the second edge's beginning. */
export const EARTH: Spot[] = [
  [-434, -89], [-414, -95], [-366, -99], [-359, -30], [-308, -33], [-304, 85], [-480, 66], [-481, -29], [-439, -30], [-432, -51],
];
/** Middle of the road's end, and the way the road runs there (radians, out of town). */
export const ROAD_END = { x: -455, z: -97.2, yaw: -1.342 };
/** Middle of the carriageway out of town, from the bend to beyond the end, for everything that stands beside it. */
export const ROAD_OUT: Spot[] = [[-272, -115.5], [-327, -115], [-344, -114], [-359, -112], [-393, -107], [-447, -95], [-550, -71]];

/** Everything on the way west. Wider than the walls, which do the real stopping. */
const OPEN: Spot[] = [
  [-72, -32], [-160, -78], [-245, -100], [-248, -30], [-305, -30], [-300, 89], [-483, 70], [-485, -33],
  [-442, -34], [-436, -52], [-438, -86],
  [-461, -82], [-461, -118], [-380, -135], [-346, -135], [-346, -192], [-244, -192], [-244, -138], [-140, -140], [-72, -92],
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
/** On the bare earth. */
export const onField = (x: number, z: number): boolean => inside(x, z, EARTH);
/** May somebody be here at all? */
export const reachable = (x: number, z: number, slack = 0): boolean => Math.hypot(x, z) <= TOWN + slack || onWay(x, z);

const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** 0 at the junction, 1 on the ground: how far out somebody is on the way west. */
export const outward = (x: number, z: number): number => x > -100 ? 0 : ease((Math.hypot(x, z) - 150) / 125);

/** z of the carriageway out of town at x. */
export function roadZ(x: number): number {
  const k = Math.max(1, ROAD_OUT.findIndex((p) => p[0] <= x)), [ax, az] = ROAD_OUT[k - 1], [bx, bz] = ROAD_OUT[k];
  return az + ((bz - az) * (x - ax)) / (bx - ax);
}
/** Height of the earth, metres above the road: level, with a few centimetres of relief. */
export function fieldHeight(x: number, z: number): number {
  const waves = Math.sin(x * 0.21 + 1.3) * Math.sin(z * 0.17 - 0.6) * 0.012 + Math.sin(x * 0.083 - z * 0.061) * 0.018;
  return 0.014 + ease((z + 95) / 12) * (0.03 + waves);
}
