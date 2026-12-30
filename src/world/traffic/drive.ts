// How vehicles move: each follows its lane, keeps its distance, gives way to the circle and stops for people. No drawing here.
import { at, RING, routes } from "./routes.ts";
import type { Route } from "./routes.ts";
import { createZebra, stripes } from "./zebra.ts";
import { createSignals, type Approach } from "./signals.ts";
import type { Shape } from "../../core/ride.ts";

export type Kind = "auto" | "car" | "scooter" | "bus" | "carrier";
export const SIZE: Record<Kind, { length: number; half: number; pace: number }> = {
  auto: { length: 2.6, half: 0.65, pace: 0.85 }, car: { length: 3.9, half: 0.82, pace: 1 }, scooter: { length: 1.8, half: 0.36, pace: 0.95 },
  bus: { length: 10.5, half: 1.25, pace: 0.88 }, carrier: { length: 3.75, half: 0.78, pace: 0.85 },
};

export interface Vehicle {
  id: number;
  kind: Kind;
  route: Route;
  /** Metres along the route, at the middle of the vehicle. */
  s: number;
  v: number;
  /** Last change of speed, for the nose dipping under braking. */
  push: number;
  x: number;
  z: number;
  yaw: number;
  /** This driver's own hurry and place in the lane. */
  mood: number;
  waited: number;
  /** Who holds it up right now. */
  behind: number;
  spots: { x: number; z: number }[];
  model?: VehicleModel;
  y?: number;
  parked?: boolean;
  occupied?: boolean;
  borrowed?: boolean;
  /** Another player drives it. */
  guest?: boolean;
  /** Seats of the people of the street that players sit on now (their number in the vehicle's own list). */
  seated?: number[];
  yielding?: boolean;
  /** Just crashed into: it stands where it was thrown, off its route, until it drives on. */
  struck?: boolean;
  left?: number;
  queued?: boolean;
  wheels?: { steer: number; spin: number; rearSpin: number; pitch: number; lean: number };
}

export interface VehicleModel {
  drive: Shape;
  height: number;
  door: number;
  eye: [number, number, number];
}

export function footprint(a: Vehicle): void {
  const size = a.model?.drive.half, {length,half} = SIZE[a.kind];
  const span = size ? 2 * (size.z - size.x) : length - 2 * half;
  const count = a.spots.length;
  for (let i = 0; i < count; i++) {
    const d = count > 1 ? (i / (count - 1) - 0.5) * span : 0;
    a.spots[i].x = a.x + Math.sin(a.yaw) * d;
    a.spots[i].z = a.z + Math.cos(a.yaw) * d;
  }
}

const offRoute = (v: Vehicle) => v.parked || v.borrowed || v.struck || v.left !== undefined;
/** Somebody to stop for. A rider also has a width of his own and a speed, and goes round the circle like the rest. */
export interface Walker { x: number; z: number; r?: number; v?: number; vx?: number; vz?: number }

const controllers = new WeakMap<Vehicle, ReturnType<typeof createSignals>>();
export const signalsFor = (vehicles: readonly Vehicle[]) => controllers.get(vehicles[0]);

const southCrossings = new Map(routes.map(r => [r, stripes(r.x, r.z)]));

const p = { x: 0, z: 0 }, q = { x: 0, z: 0 };

function settle(a: Vehicle): void {
  const reach = SIZE[a.kind].length * 0.32;
  at(a.route, a.s + reach, p);
  at(a.route, a.s - reach, q);
  a.yaw = Math.atan2(p.x - q.x, p.z - q.z);
  const side = a.mood * (a.kind === "scooter" ? 0.9 : 0.2);
  a.x = (p.x + q.x) / 2 + Math.cos(a.yaw) * side;
  a.z = (p.z + q.z) / 2 - Math.sin(a.yaw) * side;
  footprint(a);
}

export function createDrive(kinds: Kind[], rand: () => number, zebra = createZebra()) {
  const signals = zebra.signals ??= createSignals();
  const busRoutes = routes.filter((r) => (r.from === "south" && r.to === "north") || (r.from === "north" && r.to === "south"));
  const pick = (kind: Kind) => {
    const options = kind === "bus" ? busRoutes : routes;
    return options[Math.floor(rand() * options.length)];
  };
  const all: Vehicle[] = [];
  const free = (a: Vehicle) => all.every((b) => b === a || Math.hypot(a.x - b.x, a.z - b.z) > (SIZE[a.kind].length + SIZE[b.kind].length) / 2 + 5);
  kinds.forEach((kind, id) => {
    const { length, half } = SIZE[kind];
    const a: Vehicle = { id, kind, route: pick(kind), s: 0, v: 5, push: 0, x: 0, z: 0, yaw: 0, mood: rand() * 2 - 1, waited: 0, behind: -1,
      spots: Array.from({ length: Math.max(2, Math.ceil(length / half / 1.6)) }, () => ({ x: 0, z: 0 })) };
    for (let tries = 0; tries < 60; tries++) {
      a.route = pick(kind);
      a.s = 6 + rand() * (a.route.length - 12);
      settle(a);
      if (free(a) && (a.s + length / 2 < a.route.stop - 10 || a.s - length / 2 > a.route.exitClear + 2)) break;
    }
    all.push(a);
    controllers.set(a, signals);
  });

  /** 0 still outside the give-way line, 1 on the circle, 2 on the way out. */
  function stage(v: Vehicle): number {
    return v.s > v.route.leaves ? 2 : v.s + SIZE[v.kind].length / 2 > v.route.giveWay + 0.5 ? 1 : 0;
  }
  /**
   * Does `a` have to mind `b`? One strict order for everybody, so two can never wait for each other:
   * leaving goes before circling, circling before entering, and whoever is in front goes before whoever is behind.
   */
  function minds(a: Vehicle, b: Vehicle): boolean {
    const i = stage(a), j = stage(b);
    if (i !== j) return i < j;
    if (i === 1) return (Math.atan2(b.z, b.x) - Math.atan2(a.z, a.x) + 4 * Math.PI) % (2 * Math.PI) < Math.PI;
    const ra = Math.hypot(a.x, a.z), rb = Math.hypot(b.x, b.z);
    return i === 0 ? a.route.from === b.route.from && rb < ra : a.route.to === b.route.to && rb > ra;
  }

  const near: { x: number; z: number; r: number; id: number }[] = [];
  let nearby = 0;
  function obstacle(x: number, z: number, r: number, id: number) {
    const o = near[nearby] ??= { x: 0, z: 0, r: 0, id: -1 };
    nearby++;
    o.x = x; o.z = z; o.r = r; o.id = id;
  }

  /** Metres of clear lane ahead of the nose, up to `look`. */
  function clearAhead(a: Vehicle, look: number, walkers: Iterable<Walker>): number {
    const { length, half } = SIZE[a.kind], nose = a.s + length / 2 - half;
    a.behind = -1;
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    const clear = look;
    const side = a.mood * (a.kind === "scooter" ? 0.9 : 0.2);
    nearby = 0;
    for (const b of all) {
      if (b === a || Math.hypot(b.x - a.x, b.z - a.z) > look + 14 || !offRoute(b) && !minds(a, b)) continue;
      for (const spot of b.spots) if ((spot.x - a.x) * fx + (spot.z - a.z) * fz > 0)
        obstacle(spot.x, spot.z, (b.model?.drive.half.x ?? SIZE[b.kind].half) + 0.25, b.id);
    }
    for (const w of walkers) if (Math.hypot(w.x - a.x, w.z - a.z) < look + 14) {
      obstacle(w.x, w.z, w.r ?? 1.2, -1);
      const { vx = 0, vz = 0 } = w, pace = Math.hypot(vx, vz), dx = w.x - a.x, dz = w.z - a.z;
      // Somebody who moves: also mind where he will be. Not for one who comes up from behind in the same direction, he keeps his own distance.
      if (pace < 1 || (dx * fx + dz * fz < length * 0.35 && (vx * fx + vz * fz) / pace > 0.75)) continue;
      const interval = w.r ? 0.35 : 0.4, samples = w.r ? 4 : 2;
      for (let i = 1; i <= samples; i++) obstacle(w.x + vx * i * interval, w.z + vz * i * interval, w.r ?? 1.2, -1);
    }
    if (!nearby) return clear;
    for (let d = 0; d < clear; d += 0.8) {
      at(a.route, nose + d, p);
      const i = Math.min(a.route.length - 1, Math.max(0, Math.floor(nose + d)));
      const dx = a.route.x[i + 1] - a.route.x[i], dz = a.route.z[i + 1] - a.route.z[i], n = Math.hypot(dx, dz) || 1;
      const px = p.x + (dz / n) * side, pz = p.z - (dx / n) * side;
      for (let i = 0; i < nearby; i++) {
        const o = near[i], reach = half + o.r;
        if ((o.x - px) ** 2 + (o.z - pz) ** 2 >= reach ** 2) continue;
        a.behind = o.id;
        return d;
      }
    }
    return clear;
  }

  /** Is somebody on the ring about to pass the place where this one wants to join? */
  function ringBusy(a: Vehicle, walkers: Iterable<Walker>): boolean {
    const j = a.route.joins, join = Math.atan2(a.route.z[j], a.route.x[j]);
    // A rider who stands still does not hold up the entries, or everybody would wait for him for ever.
    for (const w of walkers) if ((w.v ?? 0) > 1.5 && Math.hypot(w.x, w.z) < RING + 4.4) {
      const gap = (((join - Math.atan2(w.z, w.x)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      if (gap * RING < 4.5 + (SIZE[a.kind].length + 1.8) / 2 + w.v! * 1.5) return true;
    }
    return all.some((b) => {
      const r = Math.hypot(b.x, b.z);
      if (b === a || offRoute(b) && Math.abs(b.v) < 1.5 || r > RING + 3.4) return false;
      const gap = (((join - Math.atan2(b.z, b.x)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      return gap * RING < 4.5 + (SIZE[a.kind].length + SIZE[b.kind].length) / 2 + b.v * 2 || gap > 2 * Math.PI - (SIZE[b.kind].length / 2 + 3) / RING;
    });
  }

  const demand: Record<Approach, number> = { south: 0, west: 0, northwest: 0, north: 0 };
  const reserve = SIZE.bus.length + 2;

  /** Reserve a bus-length beyond the exit stripes and bound occupancy on the ring. */
  function exitRoom(a: Vehicle): boolean {
    let gap = a.route.length - a.route.exitClear, reserved = 0, occupied = 0;
    for (const b of all) {
      if (a === b || offRoute(b)) continue;
      const length = SIZE[b.kind].length;
      if (b.s + length / 2 <= b.route.stop) continue;
      if (b.s - length / 2 < b.route.leaves) occupied += length + 4.6;
      if (a.route.to !== b.route.to) continue;
      if (b.s - length / 2 <= b.route.exitClear) reserved += length + 2;
      else gap = Math.min(gap, b.s - length / 2 - b.route.exitClear);
    }
    return occupied + SIZE[a.kind].length + 4.6 < 0.65 * 2 * Math.PI * RING && gap >= reserved + reserve;
  }

  function step(dt: number, walkers: Iterable<Walker>): void {
    demand.south = demand.west = demand.northwest = demand.north = 0;
    let empty = true;
    for (const a of all) {
      if (offRoute(a)) continue;
      const half = SIZE[a.kind].length / 2, toStop = a.route.stop - a.s - half;
      if (toStop >= 0 && toStop < 30) demand[a.route.from] = Math.max(demand[a.route.from], a.waited + 1);
      // The current pedestrian group uses the south crossing. Other traffic may
      // finish clearing the ring while they cross, provided its path misses it.
      const band = southCrossings.get(a.route);
      if (band && toStop < 0 && a.s - half <= band.to) empty = false;
    }
    signals.step(dt, demand, zebra.wanted, zebra.walking, empty);
    zebra.clear = empty && signals.pedestrian === "green";

    for (const a of all) {
      if (offRoute(a)) continue;
      const size = SIZE[a.kind], nose = a.s + size.length / 2;
      const look = 5 + a.v * 0.7 + (a.v * a.v) / 4.4;
      let room = clearAhead(a, look, walkers) - 1.4;
      const toLine = a.route.giveWay - nose;
      if (toLine > -0.5 && toLine < look && ringBusy(a, walkers)) room = Math.min(room, toLine);
      const toStop = a.route.stop - nose;
      const held = toStop >= 0 && toStop < look && (signals.aspect(a.route.from) !== "green" || !exitRoom(a));
      if (held) room = Math.min(room, toStop - 0.25);
      const limit = a.route.speed[Math.min(a.route.length, Math.max(0, Math.round(a.s)))] * size.pace * (1 + a.mood * 0.08);
      const wanted = a.yielding ? 0 : room >= look - 1.5 ? limit : Math.min(limit, Math.sqrt(4.4 * Math.max(0, room)));
      const before = a.v;
      a.v = Math.max(wanted < before ? Math.max(wanted, before - 7 * dt) : Math.min(wanted, before + 1.7 * dt), 0);
      const travel = held ? Math.min(a.v * dt, Math.max(0, toStop - 0.05)) : a.v * dt;
      if (travel < a.v * dt) a.v = travel / dt;
      a.push += ((a.v - before) / Math.max(dt, 0.001) - a.push) * Math.min(1, dt * 5);
      a.waited = a.v < 0.5 ? a.waited + dt : 0;
      a.s += travel;
      if (a.s > a.route.length - size.length / 2) {
        const old = a.route, s = a.s;
        a.route = pick(a.kind);
        a.s = size.length / 2;
        settle(a);
        if (!free(a)) { a.route = old; a.s = s - travel; a.v = 0; }
      }
      settle(a);
    }
    for (const a of all) {
      if (a.left === undefined) continue;
      a.left += dt;
      a.queued ||= all.some(b => !offRoute(b) && b.behind === a.id && b.v < .7);
    }
  }
  return { all, step, signals };
}
