// The zebra crossing on the south road. People ask, drivers stop at the line, people walk once the stripes are empty.

const X = 18, Z = 25, UX = -0.98013, UZ = 0.19834;
/** Metres either side of the middle line that must stay empty, a little wider than people walk. */
const HALF = 1.75, FROM = -5.6, TO = 10.4;

export interface Zebra {
  /** Somebody waits or walks: drivers stop at the line. */
  wanted: boolean;
  /** People are on the stripes now. */
  walking: boolean;
  /** Nothing is on the stripes and nothing is too close to stop. */
  clear: boolean;
}
export const createZebra = (): Zebra => ({ wanted: false, walking: false, clear: true });

/** `a` metres to the side of the middle line, `t` metres along the walk. */
export const onZebra = (a: number, t: number) => [X + UX * t + UZ * a, Z + UZ * t - UX * a] as const;

/** The part of a lane that lies on the stripes, as metres along it. */
export function stripes(x: ArrayLike<number>, z: ArrayLike<number>): { from: number; to: number } | null {
  let from = -1, to = -1;
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - X, dz = z[i] - Z, t = dx * UX + dz * UZ, a = dx * UZ - dz * UX;
    if (Math.abs(a) > HALF + 0.5 || t < FROM || t > TO) continue;
    if (from < 0) from = i;
    to = i;
  }
  return from < 0 ? null : { from, to };
}
