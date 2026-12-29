// The shape of the great rain tree, as plain arrays: wood, leaves, the strings of lights and the places of the stars.
// Points are scattered through a low dome and joined one after the other, nearest to the trunk first, each to the branch that gives
// the shortest way home. That is how a crown fills its light, and it forks like a real one. Middle of the trunk is the origin.
import { TREE } from "../../world/maidan/area.ts";
import { random } from "../../world/street/kit.ts";

export type V = [number, number, number];
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const long = (a: V) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V): V => { const n = long(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const R = TREE.reach, FORK = 5.2;

/** The crown is no perfect circle: a slow bulge and five lobes. */
const rim = (a: number) => R * (0.93 + 0.045 * Math.sin(a * 2 + 0.7) + 0.04 * Math.sin(a * 5 + 2) + 0.02 * Math.sin(a * 11));
/** Height of the top of the leaves over a point `t` (0 trunk, 1 rim) in direction `a`, with the soft humps of single boughs. */
export function top(a: number, t: number): number {
  const hump = Math.sin(a * 7 + t * 5) * Math.sin(t * 9 + a * 3) * 1.1 * Math.min(1, t * 2.5);
  return 12.5 + (TREE.height - 14) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.25)), 0.72) + hump * (1 - t * 0.5);
}
const under = (a: number, t: number) => Math.max(8.2, top(a, t) - 6.5 - 3.5 * (1 - t));

export interface Strand { points: V[]; /** 0 along a branch, 1 over the dome, 2 hanging free, 3 round the trunk. */ kind: 0 | 1 | 2 | 3; bright: number }
export interface TreeShape {
  wood: { position: Float32Array; normal: Float32Array; uv: Float32Array; index: Uint32Array };
  leaves: { position: Float32Array; normal: Float32Array; uv: Float32Array; shade: Float32Array };
  strands: Strand[];
  /** Hanging things: where the cord starts, and its length. */
  hooks: { at: V; cord: number; size: number; kind: "star" | "bell" | "top" }[];
}

export async function growTree(pause: () => Promise<void>): Promise<TreeShape> {
  const rand = random(3601);
  // ---- Where the crown wants to reach.
  const goals: V[] = [];
  const golden = 2.39996;
  for (let i = 0; i < 560; i++) { // the roof
    const t = Math.sqrt((i + 0.5) / 560), a = i * golden + rand(-0.12, 0.12), r = rim(a) * t * 0.97;
    goals.push([Math.sin(a) * r, top(a, t) - rand(0.7, 2), Math.cos(a) * r]);
  }
  for (let i = 0; i < 260; i++) { // the airy floor below it
    const t = Math.sqrt(rand(0.07, 0.95)), a = rand(0, 6.283), r = rim(a) * t;
    goals.push([Math.sin(a) * r, under(a, t) + rand(-0.3, 2.6), Math.cos(a) * r]);
  }
  // ---- Trunk and seven heavy limbs, laid by hand: low, wide and bent.
  const at: V[] = [[0, -0.3, 0], [0.05, 0.9, 0.02], [0.12, 2.4, -0.05], [0.1, 3.9, 0.05], [0, FORK, 0]], parent = [-1, 0, 1, 2, 3], way = [0, 1.2, 2.7, 4.2, 5.5];
  for (let k = 0; k < 7; k++) {
    let a = k * 0.8976 + rand(-0.2, 0.2), from = 4, p: V = at[4];
    const lift = [0.52, 0.75, 0.46, 0.9, 0.55, 0.7, 0.48][k];
    for (let s = 1; s <= 6; s++) {
      a += rand(-0.2, 0.2);
      const step = 2.7, rise = lift * step * (s < 2 ? 1.25 : 1 - s * 0.1) + rand(-0.25, 0.25);
      p = [p[0] + Math.sin(a) * step, p[1] + rise, p[2] + Math.cos(a) * step];
      at.push(p); parent.push(from); way.push(way[from] + long(sub(p, at[from]))); from = at.length - 1;
    }
  }
  const first = at.length;
  // ---- Join every goal to the crown, the nearest first.
  goals.sort((a, b) => Math.hypot(a[0], (a[1] - FORK) * 0.8, a[2]) - Math.hypot(b[0], (b[1] - FORK) * 0.8, b[2]));
  for (const [n, goal] of goals.entries()) {
    let best = 0, cost = Infinity;
    for (let i = 4; i < at.length; i++) {
      const d = sub(goal, at[i]), l = long(d);
      // Growing back towards the trunk is dear, and so is a sharp corner.
      const out = parent[i] < 0 ? 1 : dot(unit(d), unit(sub(at[i], at[parent[i]])));
      const c = l * (1.55 - 0.55 * out) + way[i] * 0.34;
      if (c < cost) { cost = c; best = i; }
    }
    const from = at[best], far = long(sub(goal, from)), pieces = Math.max(1, Math.round(far / 2.6));
    let last = best;
    for (let s = 1; s <= pieces; s++) {
      const t = s / pieces, wild = s < pieces ? far * 0.05 : 0;
      // Branches leave their bough low and rise to the light.
      const p: V = [from[0] + (goal[0] - from[0]) * t + rand(-wild, wild), from[1] + (goal[1] - from[1]) * t - Math.sin(t * Math.PI) * far * 0.07 + rand(-wild, wild), from[2] + (goal[2] - from[2]) * t + rand(-wild, wild)];
      at.push(p); parent.push(last); way.push(way[last] + long(sub(p, at[last]))); last = at.length - 1;
    }
    if (n % 200 === 199) await pause();
  }
  // ---- How thick: as much wood as the ends it carries.
  const ends = at.map(() => 0), children: number[][] = at.map(() => []);
  for (let i = at.length - 1; i > 0; i--) { if (!children[i].length) ends[i] = 1; ends[parent[i]] += ends[i]; children[parent[i]].push(i); }
  // Old wood has no sharp corners: every joint moves towards the middle of its neighbours. The tips stay.
  for (let round = 0; round < 4; round++) for (let i = 5; i < at.length; i++) {
    if (!children[i].length) continue;
    const next = children[i].reduce((a, b) => (ends[b] > ends[a] ? b : a)), a = at[parent[i]], b = at[next];
    at[i] = at[i].map((v, j) => v * 0.5 + (a[j] + b[j]) * 0.25) as V;
  }
  const all = ends[0], radius = ends.map((e) => 0.022 + 1.62 * Math.pow(e / all, 0.56));
  for (let i = 0; i < 5; i++) radius[i] = 1.7 - i * 0.05;
  await pause();

  // ---- Tubes. The heaviest child carries the line on.
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const strands: Strand[] = [], tips: { at: V; out: V }[] = [];
  function chain(start: number, from: number) {
    const ids = from >= 0 ? [from, start] : [start];
    for (let i = start; children[i].length;) {
      const [heavy, ...rest] = children[i].slice().sort((a, b) => ends[b] - ends[a]);
      for (const r of rest) chain(r, i);
      ids.push(heavy); i = heavy;
    }
    const base = radius[ids[from >= 0 ? 1 : 0]], thick = base > 0.3, sides = from < 0 ? 18 : base > 0.5 ? 9 : base > 0.2 ? 5 : 3;
    // Smooth the line: a point between every two of the thick ones.
    const line: { p: V; r: number }[] = [];
    const P = (k: number) => at[ids[Math.max(0, Math.min(ids.length - 1, k))]], rr = (k: number) => k === 0 && from >= 0 ? Math.min(radius[ids[0]], base * 1.35) : radius[ids[k]];
    const cuts = thick ? 2 : 1;
    for (let k = 0; k < ids.length - 1; k++) for (let c = 0; c < cuts; c++) {
      const t = c / cuts, a = P(k - 1), b = P(k), d = P(k + 1), e = P(k + 2);
      const p = [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t * t * t)) as V;
      line.push({ p, r: rr(k) + (rr(k + 1) - rr(k)) * t });
    }
    line.push({ p: P(ids.length - 1), r: rr(ids.length - 1) });
    let u: V = [1, 0, 0], run = 0;
    const begin = position.length / 3;
    line.forEach(({ p, r }, k) => {
      const dir = unit(sub(line[Math.min(line.length - 1, k + 1)].p, line[Math.max(0, k - 1)].p));
      u = unit(sub(u, dir.map((v) => v * dot(u, dir)) as V));
      if (!Number.isFinite(u[0]) || long(u) < 0.5) u = unit(cross(dir, [0.3, 0.2, 1]));
      const v = cross(dir, u);
      if (k) run += long(sub(p, line[k - 1].p));
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * 2 * Math.PI, c = Math.cos(a), n = Math.sin(a);
        const N: V = [u[0] * c + v[0] * n, u[1] * c + v[1] * n, u[2] * c + v[2] * n];
        // The foot of the trunk spreads into roots; its flanks are fluted.
        const foot = from < 0 ? Math.exp(-Math.max(0, p[1] + 0.3) / 0.85) : 0;
        const wide = r * (from < 0 ? 1 + 0.05 * Math.sin(a * 5 + p[1] * 0.4) + foot * (0.75 + 0.55 * Math.pow(Math.abs(Math.sin(a * 3.5)), 0.7)) + (k < 9 ? Math.max(0, p[1] - 3.4) * 0.09 : 0) : 1);
        position.push(p[0] + N[0] * wide, p[1] + N[1] * wide, p[2] + N[2] * wide);
        normal.push(...N);
        uv.push((s / sides) * Math.max(1, Math.round(2 * Math.PI * base)), run);
      }
      if (k) for (let s = 0; s < sides; s++) {
        const a = begin + (k - 1) * (sides + 1) + s, b = a + sides + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    });
    tips.push({ at: line.at(-1)!.p, out: unit(sub(line.at(-1)!.p, line[Math.max(0, line.length - 2)].p)) });
    // The seven limbs laid by hand get their own close wrap below, as far as they were laid.
    const own = line.slice(Math.max(0, ids.findIndex((id, k) => id >= first && (k > 0 || from < 0)) - 1) * cuts);
    if (own.length > 2 && base > 0.05) {
      // The string winds loosely along the branch.
      let turn = rand(0, 6.28);
      const thickest = own[0].r, close = thickest > 0.42 ? 13 : thickest > 0.26 ? 4 : 1, bend = thickest > 0.42 ? 0.72 : close > 1 ? 1.05 : 1.9, points: V[] = [];
      own.forEach(({ p, r }, k) => {
        const next = own[Math.min(own.length - 1, k + 1)], dir = unit(sub(next.p, own[Math.max(0, k - 1)].p)), side = unit(cross(dir, [0, 1, 0.01])), up = cross(side, dir);
        // Close turns while the branch is thick, a loose spiral where it is thin.
        for (let s = 0; s < (k === own.length - 1 ? 1 : close); s++) {
          const t = s / close, R = (r + (next.r - r) * t + 0.04) / (close > 1 ? Math.cos(bend / 2) : 1);
          turn += bend;
          points.push(add(add(add(p, sub(next.p, p), t), side, Math.cos(turn) * R), up, Math.sin(turn) * R));
        }
      });
      strands.push({ kind: 0, bright: rand(0.75, 1.1), points });
    }
  }
  chain(0, -1);
  await pause();

  // ---- Leaves: flat pads at the ends, laid like tiles over the dome.
  const L = { position: [] as number[], normal: [] as number[], uv: [] as number[], shade: [] as number[] };
  function card(c: V, size: number, face: V, light: number) {
    const spin = rand(0, 6.283);
    let x = unit(cross(face, [Math.sin(spin), 0.13, Math.cos(spin)]));
    if (!Number.isFinite(x[0])) x = [1, 0, 0];
    const y = cross(face, x), h = size / 2, a = Math.atan2(c[0], c[2]), flat = Math.hypot(c[0], c[2]) / R;
    const n = unit([Math.sin(a) * flat * 1.15, 0.95 - flat * 0.35, Math.cos(a) * flat * 1.15]);
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      L.position.push(c[0] + (x[0] * s + y[0] * t) * h, c[1] + (x[1] * s + y[1] * t) * h, c[2] + (x[2] * s + y[2] * t) * h);
      L.normal.push(...n); L.uv.push((s + 1) / 2, (t + 1) / 2); L.shade.push(light);
    }
  }
  for (const [i, tip] of tips.entries()) {
    const r = Math.hypot(tip.at[0], tip.at[2]) / R, inner = tip.at[1] < top(Math.atan2(tip.at[0], tip.at[2]), Math.min(1, r)) - 4.5;
    const pads = inner ? 7 : 22, light = rand(0.72, 1.12) * (inner ? 0.75 : 1);
    for (let k = 0; k < pads; k++) {
      const a = rand(0, 6.283), out = Math.sqrt(rand(0, 1)) * (inner ? 1.4 : 2.35), a2 = Math.atan2(tip.at[0], tip.at[2]);
      const c: V = [tip.at[0] + Math.sin(a) * out, tip.at[1] + rand(-0.35, 0.75) - out * 0.16, tip.at[2] + Math.cos(a) * out];
      const lean = rand(0.1, 0.65) * (r + 0.25);
      card(c, rand(1.7, 2.9), unit([Math.sin(a2) * lean + rand(-0.35, 0.35), 1, Math.cos(a2) * lean + rand(-0.35, 0.35)]), light * rand(0.85, 1.12));
    }
    if (i % 250 === 249) await pause();
  }
  // Loose hems along the rim, so that the edge is never a clean line.
  for (let i = 0; i < 520; i++) {
    const a = (i / 520) * 6.283 + rand(-0.01, 0.01), t = rand(0.9, 1.01), r = rim(a) * t;
    const face = unit([Math.sin(a), rand(0.15, 0.9), Math.cos(a)]);
    card([Math.sin(a) * r, top(a, Math.min(0.985, t)) - rand(0.4, 2.8), Math.cos(a) * r], rand(1.6, 2.5), face, rand(0.7, 1.05));
  }

  // ---- Strings thrown over the dome: each finds its own way down from bough to bough. No two alike, or the crown looks like an umbrella.
  const RADIALS = 104;
  for (let k = 0; k < RADIALS; k++) {
    const a0 = (k / RADIALS) * 6.283, points: V[] = [], start = k % 7 === 0 ? 0.03 : rand(0.12, 0.72), drift = rand(-0.42, 0.42), swing = rand(0.05, 0.15), beat = rand(4, 9);
    for (let t = start; t < 1.001; t += 0.058) {
      const a = a0 + drift * (t - start) + (Math.sin(t * beat + k * 2.1) * swing) / (0.4 + t), r = rim(a) * t * 1.004;
      points.push([Math.sin(a) * r, top(a, Math.min(0.992, t)) + 0.05 + Math.sin(t * 21 + k) * 0.3, Math.cos(a) * r]);
    }
    // At the rim the string lets go and hangs.
    const end = points.at(-1)!, drop = rand(2.4, 5.8);
    for (let s = 1; s <= 3; s++) points.push([end[0] * (1 + 0.004 * s), end[1] - (drop * s) / 3, end[2] * (1 + 0.004 * s)]);
    strands.push({ kind: 1, bright: rand(0.8, 1.15), points });
  }
  // ---- Curtains: strings hanging free under the crown, thickest towards the rim.
  for (let k = 0; k < 330; k++) {
    const a = k * golden, t = Math.sqrt(rand(0.12, 1)), r = rim(a) * t * 0.985, y = Math.max(under(a, t) + rand(1, 3), top(a, Math.min(0.98, t)) - 6 * (1 - t) - rand(0.9, 2)), end = Math.max(4.3, y - rand(2.2, 6) * (0.55 + t * 0.45));
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    strands.push({ kind: 2, bright: rand(0.6, 1), points: [[x, y, z], [x, (y + end) / 2, z], [x, end, z]] });
  }
  // ---- Trunk and the roots of the limbs, wrapped close.
  const wrap: V[] = [];
  for (let k = 0; k <= 26 * 18; k++) {
    const a = (k / 18) * 6.283, y = 0.16 + (k / (26 * 18)) * 5.19;
    const foot = Math.exp(-(y + 0.3) / 0.85), r = (1.7 - y * 0.03) * (1 + 0.05 + foot * (0.75 + 0.55 * Math.pow(Math.abs(Math.sin(a * 3.5)), 0.7)) + Math.max(0, y - 3.4) * 0.09) + 0.07;
    wrap.push([Math.cos(a) * r + 0.08, y, -Math.sin(a) * r]);
  }
  strands.push({ kind: 3, bright: 1, points: wrap });
  for (let limb = 0; limb < 7; limb++) {
    const ids = [4, ...Array.from({ length: 6 }, (_, s) => 5 + limb * 6 + s)], points: V[] = [];
    let turn = 0;
    for (let k = 0; k < 6; k++) {
      const a = at[ids[k]], b = at[ids[k + 1]], dir = unit(sub(b, a)), side = unit(cross(dir, [0, 1, 0.01])), up = cross(side, dir);
      for (let s = 0; s < 34; s++) {
        const t = s / 34, r = (k ? radius[ids[k]] : radius[ids[1]] * 1.1) * (1 - t) + radius[ids[k + 1]] * t + 0.09;
        turn += 6.283 / 8;
        const p = add(a, sub(b, a), t);
        points.push(add(add(p, side, Math.cos(turn) * r), up, Math.sin(turn) * r));
      }
    }
    strands.push({ kind: 3, bright: 0.85, points });
  }
  await pause();

  // ---- Stars and bells under the crown, and the great star on top.
  const hooks: TreeShape["hooks"] = [{ at: [0, TREE.height + 4.4, 0], cord: 0, size: 2.8, kind: "top" }];
  for (let k = 0; k < 74; k++) {
    const a = k * golden + 0.4, t = Math.sqrt(0.05 + (k / 74) * 0.88), r = rim(a) * t;
    const y = under(a, t) + 1.2, cord = rand(1.6, 4.6), bell = k % 4 === 3;
    hooks.push({ at: [Math.sin(a) * r, Math.max(y, 6.4 + cord), Math.cos(a) * r], cord, size: bell ? rand(0.55, 0.8) : rand(0.7, 1.25), kind: bell ? "bell" : "star" });
  }
  return {
    wood: { position: new Float32Array(position), normal: new Float32Array(normal), uv: new Float32Array(uv), index: new Uint32Array(index) },
    leaves: { position: new Float32Array(L.position), normal: new Float32Array(L.normal), uv: new Float32Array(L.uv), shade: new Float32Array(L.shade) },
    strands, hooks,
  };
}
