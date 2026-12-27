// Zebra footprint, stop-line reference and the pedestrian handshake shared with existing routines.
import { createSignals, type Approach } from "./signals.ts";

export const zebras = {
  south: { x: 18, z: 25, ux: -0.98013, uz: 0.19834, from: -5.6, to: 10.4 },
  west: { x: -20.2, z: 22.8, ux: 0.866, uz: 0.5, from: -8, to: 9 },
  northwest: { x: -25, z: -12.6, ux: -0.27, uz: 0.96286, from: -5, to: 15 },
  north: { x: 15.3, z: -20, ux: 0.984, uz: 0.17817, from: -18, to: 6 },
} satisfies Record<Approach, { x: number; z: number; ux: number; uz: number; from: number; to: number }>;

export interface Zebra {
  wanted: boolean;
  walking: boolean;
  /** The walk indication is open to new pedestrians, and the stripes are empty. */
  clear: boolean;
  signals?: ReturnType<typeof createSignals>;
}
export const createZebra = (): Zebra => ({ wanted: false, walking: false, clear: false, signals: createSignals() });

/** a metres along the road, t across it. */
export function onZebra(a: number, t: number, id: Approach = "south") {
  const { x, z, ux, uz } = zebras[id];
  return [x + ux * t + uz * a, z + uz * t - ux * a] as const;
}

/** First and last route samples in a crossing, inflated to cover between samples. */
export function stripes(x: ArrayLike<number>, z: ArrayLike<number>, id: Approach = "south") {
  const { x: cx, z: cz, ux, uz, from: start, to: end } = zebras[id];
  let from = -1, to = -1;
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - cx, dz = z[i] - cz, t = dx * ux + dz * uz, a = dx * uz - dz * ux;
    if (Math.abs(a) > 2.05 || t < start - 0.5 || t > end + 0.5) continue;
    if (from < 0) from = i;
    to = i;
  }
  return from < 0 ? null : { from: from - 0.5, to: to + 0.5 };
}
