// How vehicles move: each follows its lane, keeps its distance, gives way to the circle and stops for people. No drawing here.
import { at, RING, routes } from "./routes.ts";
import type { Route } from "./routes.ts";
import { createZebra, stripes } from "./zebra.ts";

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
}
/** Somebody to stop for. A rider also has a width of his own and a speed, and goes round the circle like the rest. */
export interface Walker { x: number; z: number; r?: number; v?: number; vx?: number; vz?: number }

const crossings = new Map(routes.map((r) => [r, stripes(r.x, r.z)]));

const p = { x: 0, z: 0 }, q = { x: 0, z: 0 };

function settle(a: Vehicle): void {
  const reach = SIZE[a.kind].length * 0.32;
  at(a.route, a.s + reach, p);
  at(a.route, a.s - reach, q);
  a.yaw = Math.atan2(p.x - q.x, p.z - q.z);
  const side = a.mood * (a.kind === "scooter" ? 0.9 : 0.2);
  a.x = (p.x + q.x) / 2 + Math.cos(a.yaw) * side;
  a.z = (p.z + q.z) / 2 - Math.sin(a.yaw) * side;
  // The body as a row of circles.
  const { length, half } = SIZE[a.kind], count = a.spots.length;
  for (let i = 0; i < count; i++) {
    const d = count > 1 ? (i / (count - 1) - 0.5) * (length - 2 * half) : 0;
    a.spots[i].x = a.x + Math.sin(a.yaw) * d;
    a.spots[i].z = a.z + Math.cos(a.yaw) * d;
  }
}

export function createDrive(kinds: Kind[], rand: () => number, zebra = createZebra()) {
  const allowed = (kind: Kind) => (kind === "bus" ? routes.filter((r) => (r.from === "south" && r.to === "north") || (r.from === "north" && r.to === "south")) : routes);
  const pick = (kind: Kind) => allowed(kind)[Math.floor(rand() * allowed(kind).length)];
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
      if (free(a) && Math.hypot(a.x, a.z) > 26) break;
    }
    all.push(a);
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

  /** Metres of clear lane ahead of the nose, up to `look`. */
  function clearAhead(a: Vehicle, look: number, walkers: Iterable<Walker>): number {
    const { length, half } = SIZE[a.kind], nose = a.s + length / 2 - half;
    a.behind = -1;
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    let clear = look;
    const side = a.mood * (a.kind === "scooter" ? 0.9 : 0.2);
    const near: { x: number; z: number; r: number; id: number }[] = [];
    for (const b of all) {
      if (b === a || Math.hypot(b.x - a.x, b.z - a.z) > look + 14 || !minds(a, b)) continue;
      for (const spot of b.spots) if ((spot.x - a.x) * fx + (spot.z - a.z) * fz > 0) near.push({ x: spot.x, z: spot.z, r: SIZE[b.kind].half + 0.25, id: b.id });
    }
    for (const w of walkers) if (Math.hypot(w.x - a.x, w.z - a.z) < look + 14) {
      near.push({ x: w.x, z: w.z, r: w.r ?? 1.2, id: -1 });
      const { vx = 0, vz = 0 } = w, pace = Math.hypot(vx, vz), dx = w.x - a.x, dz = w.z - a.z;
      // Somebody who moves: also mind where he will be. Not for one who comes up from behind in the same direction, he keeps his own distance.
      if (pace < 1 || (dx * fx + dz * fz < length * 0.35 && (vx * fx + vz * fz) / pace > 0.75)) continue;
      for (const t of w.r ? [0.35, 0.7, 1.05, 1.4] : [0.4, 0.8]) near.push({ x: w.x + vx * t, z: w.z + vz * t, r: w.r ?? 1.2, id: -1 });
    }
    if (!near.length) return clear;
    for (let d = 0; d < clear; d += 0.8) {
      at(a.route, nose + d, p);
      const i = Math.min(a.route.length - 1, Math.max(0, Math.floor(nose + d)));
      const dx = a.route.x[i + 1] - a.route.x[i], dz = a.route.z[i + 1] - a.route.z[i], n = Math.hypot(dx, dz) || 1;
      const px = p.x + (dz / n) * side, pz = p.z - (dx / n) * side;
      for (const o of near) if (Math.hypot(o.x - px, o.z - pz) < half + o.r) {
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
      if (b === a || r > RING + 3.4) return false;
      const gap = (((join - Math.atan2(b.z, b.x)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      return gap * RING < 4.5 + (SIZE[a.kind].length + SIZE[b.kind].length) / 2 + b.v * 2 || gap > 2 * Math.PI - (SIZE[b.kind].length / 2 + 3) / RING;
    });
  }

  /** Seconds the people at the zebra have asked without getting an empty road. */
  let asked = 0;
  function step(dt: number, walkers: Iterable<Walker>): void {
    asked = zebra.wanted && !zebra.walking && !zebra.clear ? asked + dt : zebra.walking || asked < 7 ? 0 : asked + dt;
    if (asked > 17) asked = 0;
    // A queue for the circle can stand on the stripes. Then the road opens again for ten seconds, or nobody would move.
    const shut = zebra.walking || (zebra.wanted && asked < 7);
    for (const a of all) {
      if ('borrowed' in a) continue; // The player is driving it.
      const size = SIZE[a.kind], nose = a.s + size.length / 2;
      const look = 5 + a.v * 0.7 + (a.v * a.v) / 4.4;
      let room = clearAhead(a, look, walkers) - 1.4;
      const toLine = a.route.giveWay - nose;
      if (toLine > -0.5 && toLine < look && ringBusy(a, walkers)) room = Math.min(room, toLine);
      const band = shut && crossings.get(a.route);
      // Stop at the line, unless it is too late for that.
      if (band && band.from - nose > -0.1 && band.from - nose >= (a.v * a.v) / 14) room = Math.min(room, band.from - nose - 0.3);
      const limit = a.route.speed[Math.min(a.route.length, Math.max(0, Math.round(a.s)))] * size.pace * (1 + a.mood * 0.08);
      const wanted = room >= look - 1.5 ? limit : Math.min(limit, Math.sqrt(4.4 * Math.max(0, room)));
      const before = a.v;
      a.v = Math.max(0, Math.min(wanted, a.v + 1.7 * dt, Math.max(wanted, 0)) < a.v ? Math.max(wanted, a.v - 7 * dt) : Math.min(wanted, a.v + 1.7 * dt));
      a.push += ((a.v - before) / Math.max(dt, 0.001) - a.push) * Math.min(1, dt * 5);
      a.waited = a.v < 0.5 ? a.waited + dt : 0;
      a.s += a.v * dt;
      if (a.s > a.route.length - size.length / 2) {
        const old = a.route, s = a.s;
        a.route = pick(a.kind);
        a.s = size.length / 2;
        settle(a);
        if (!free(a)) { a.route = old; a.s = s - a.v * dt; a.v = 0; }
      }
      settle(a);
    }
    zebra.clear = shut && all.every((a) => {
      const band = crossings.get(a.route), reach = SIZE[a.kind].length / 2;
      return !band || a.s - reach > band.to || band.from - a.s - reach > (a.v * a.v) / 9 - 0.05;
    });
  }
  return { all, step };
}
