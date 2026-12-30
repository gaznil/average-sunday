// Lanes for moving traffic, taken from the map's own one-way roads. Clockwise round the circle, as in India.
import data from "../../../data/osm-caltex.json" with { type: "json" };
import { HORIZON, parseMap } from "../map/parse.ts";
import type { OsmData } from "../map/index.ts";
import { approaches, type Approach } from "./signals.ts";
import { stripes } from "./zebra.ts";

export interface Route {
  from: Approach;
  to: Approach;
  stop: number;
  exitClear: number;
  /** One point per metre: x, z. */
  x: Float32Array;
  z: Float32Array;
  /** Safe speed at each metre, slowed by bends. */
  speed: Float32Array;
  length: number;
  /** Where to wait for the ring, and where the lane has joined it. */
  giveWay: number;
  joins: number;
  /** Last metre on the circle. */
  leaves: number;
}

type P = [number, number];
export const RING = 14.6;
const EDGE = 250;
/** The way west goes on to the end of the built road, past the gate of the Police Maidan. */
const inReach = ([x, z]: P) => Math.hypot(x, z) < EDGE || (z < -75 && x < -200 && x > -494);

const roads = new Map(parseMap(data as OsmData, HORIZON).roads.map((r) => [r.id, r.points.map((p): P => [p.x, p.z])]));
const line = (...ids: number[]): P[] => ids.flatMap((id, i) => roads.get(id)!.slice(i ? 1 : 0));

/** Moves a line sideways; positive is to the driver's left. */
function shift(points: P[], left: number): P[] {
  return points.map(([x, z], i) => {
    const [ax, az] = points[Math.max(0, i - 1)], [bx, bz] = points[Math.min(points.length - 1, i + 1)];
    const n = Math.hypot(bx - ax, bz - az);
    return [x + ((bz - az) / n) * left, z - ((bx - ax) / n) * left];
  });
}

/** The way in, up to the ring, with the metres it keeps to the left of the mapped line. */
const IN: Record<Approach, P[]> = {
  south: shift(line(1041238656, 1041238655), 1),
  west: shift(line(1041210439, 26475642, 1041210443), 0.4),
  northwest: line(1041349663, 1041349667, 1041349665),
  north: line(1041386904, 1041386903, 1041210450),
};
const OUT: Record<Approach, P[]> = {
  west: line(1041210444, 1041366736, 1041366733),
  northwest: line(1041210448, 26331433, 1041349668, 276027356),
  north: shift(line(1041210446, 1041210452, 1041386902), 0.2),
  south: line(1041210451, 1041243213, 1041249008),
};

function resample(points: P[]): P[] {
  const out: P[] = [];
  let left = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], n = Math.hypot(bx - ax, bz - az);
    for (; left < n; left++) out.push([ax + ((bx - ax) * left) / n, az + ((bz - az) * left) / n]);
    left -= n;
  }
  return out;
}

const angle = ([x, z]: P) => Math.atan2(z, x);
const turn = (from: number, to: number) => ((((to - from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));

function build(from: Approach, to: Approach): Route {
  const inside = IN[from].filter((p) => Math.hypot(...p) > 21);
  const outside = OUT[to].filter((p) => Math.hypot(...p) > 21);
  // Slide into the ring a little after the entry's end and out of it a little before the exit's start.
  const start = angle(IN[from].at(-1)!) + 0.12, sweep = turn(start, angle(OUT[to][0]) - 0.05);
  const ring: P[] = [];
  for (let a = 0; a <= sweep; a += 0.07) ring.push([Math.cos(start + a) * RING, Math.sin(start + a) * RING]);
  let p = resample([...inside, ...ring, ...outside]);
  // Drivers cut corners softly.
  for (let round = 0; round < 14; round++) p = p.map((q, i) => (i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q));
  p = resample(p).filter(inReach);
  const speed = p.map((_, i) => {
    const a = p[Math.max(0, i - 4)], b = p[i], c = p[Math.min(p.length - 1, i + 4)];
    const bend = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))) / 4;
    // Keep the junction's pace. On the long straight approaches let drivers
    // cruise at up to 50 km/h, still braking for each mapped bend.
    const cruise = Math.hypot(...b) > 150 ? 50 / 3.6 : 11.5;
    return Math.min(cruise, Math.sqrt(1.9 / (bend + 0.001)));
  });
  // Brake before the bend, not in it.
  for (let i = speed.length - 2; i >= 0; i--) speed[i] = Math.min(speed[i], Math.sqrt(speed[i + 1] ** 2 + 2 * 1.6));
  const joins = p.findIndex((q) => Math.hypot(...q) < RING + 1.6);
  const x = Float32Array.from(p, (q) => q[0]), z = Float32Array.from(p, (q) => q[1]);
  const leaves = p.findLastIndex((q) => Math.hypot(...q) < RING + 1.6);
  // Judge the gap close to the merge, while the nose still leaves room for a passing rider.
  const giveWay = joins - 3;
  const entry = stripes(x.subarray(0, joins), z.subarray(0, joins), from);
  const exit = stripes(x.subarray(leaves), z.subarray(leaves), to);
  return {
    from, to, x, z, speed: Float32Array.from(speed), joins, leaves, giveWay, length: p.length - 1,
    stop: entry ? entry.from - 1 : giveWay - 2,
    exitClear: leaves + (exit?.to ?? 5),
  };
}

export const routes = approaches.flatMap((from) => approaches.filter((to) => to !== from).map((to) => build(from, to)));

export function at(r: Route, s: number, out: { x: number; z: number }): { x: number; z: number } {
  const c = Math.max(0, Math.min(r.length - 0.001, s)), i = Math.floor(c), k = c - i;
  out.x = r.x[i] + (r.x[i + 1] - r.x[i]) * k;
  out.z = r.z[i] + (r.z[i + 1] - r.z[i]) * k;
  return out;
}
