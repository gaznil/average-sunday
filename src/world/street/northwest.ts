// What people know the north-west side by: the golden figure on its black pedestal, the red wall with the small
// tiled roof, and the round concrete column in scaffolding. Kept as one part, so its cost can be counted on its own.
import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Mesh, MeshStandardNodeMaterial, ShapeUtils, Vector2 } from "three/webgpu";
import type { Collider, Context, Part } from "../../core/types.ts";
import { Batch, bar, box, contact, cylinder, matrix, prepare, random } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import * as far from "./northwestFar.ts";
import { COLUMN, FRONT, RED, STATUE } from "./northwestLayout.ts";
import * as near from "./northwestNear.ts";

type Rand = ReturnType<typeof random>;
interface Shape { low: number[]; high: number[]; place: string; normal: string; shade: string; index: string }

const GARDEN = 0.62;
const FIGURE = 2.05;
const PLINTH_TOP = 3.45;
const FAR_FROM = 38;

// Tints over the concrete surface, which is a dull grey: above 1 brightens it.
const BRICK: Point3 = [1.75, 0.46, 0.27];
const TILE: Point3 = [1.9, 0.38, 0.24];
const BLACK: Point3 = [0.15, 0.16, 0.17];
const WHITE: Point3 = [4.6, 4.6, 4.4];
const CEMENT: Point3 = [1.95, 1.95, 1.82];
const STEEL: Point3 = [2.1, 2.2, 2.3];
const BAMBOO: Point3 = [1.7, 1.15, 0.55];

const shade = (t: Point3, k: number): Point3 => [t[0] * k, t[1] * k, t[2] * k];

/** Faces of their own, so square and stepped stone keeps its edges. */
function flat(g: BufferGeometry): BufferGeometry {
  const out = g.toNonIndexed();
  out.computeVertexNormals();
  return out;
}

/** Square block standing on `y`, `low` wide at the foot and `high` at the top. */
function taper(low: number, high: number, tall: number, y: number): BufferGeometry {
  return flat(new CylinderGeometry(high / Math.SQRT2, low / Math.SQRT2, tall, 4, 1).rotateY(Math.PI / 4)).translate(0, y + tall / 2, 0);
}

function triangles(points: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.computeVertexNormals();
  return g;
}

/** A flat shape at height `y`, seen from above. */
function floor(ring: readonly (readonly number[])[], y: number): BufferGeometry {
  const list = ring.map(([x, z]) => new Vector2(x, z)), points: number[] = [];
  for (const [a, b, c] of ShapeUtils.triangulateShape(list, [])) {
    const [p, q, r] = [list[a], list[b], list[c]];
    const up = (q.y - p.y) * (r.x - p.x) - (q.x - p.x) * (r.y - p.y) > 0;
    for (const v of up ? [p, q, r] : [p, r, q]) points.push(v.x, y, v.y);
  }
  return triangles(points);
}

/** One blade of a leaf, seen from both sides. */
function blade(points: number[], from: Point3, to: Point3, wide: number): void {
  const dx = to[0] - from[0], dz = to[2] - from[2], l = Math.hypot(dx, dz) || 1;
  const mid: Point3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.03, (from[2] + to[2]) / 2];
  const side = (s: number): Point3 => [mid[0] - (dz / l) * wide * s, mid[1], mid[2] + (dx / l) * wide * s];
  const a = side(1), b = side(-1);
  points.push(...from, ...a, ...to, ...from, ...to, ...b, ...from, ...to, ...a, ...from, ...b, ...to);
}

/** A low fan palm: stiff round fans on short stalks. */
function fanPalm(batch: Batch, rand: Rand, x: number, z: number, size: number): void {
  for (let f = 0; f < 11; f++) {
    const a = (f / 11) * Math.PI * 2 + rand(-0.25, 0.25), out = rand(0.18, 0.5) * size, up = rand(0.35, 0.95) * size;
    const hub: Point3 = [x + Math.cos(a) * out, GARDEN + up, z + Math.sin(a) * out];
    batch.add("concrete", bar([x, GARDEN, z], hub, 0.025), [0.55, 0.75, 0.25]);
    const points: number[] = [];
    for (let k = -4; k <= 4; k++) {
      const turn = a + k * 0.27, long = rand(0.42, 0.62) * size;
      blade(points, hub, [hub[0] + Math.cos(turn) * long, hub[1] + 0.22 * size - Math.abs(k) * 0.055 + rand(-0.1, 0.06), hub[2] + Math.sin(turn) * long], 0.035 * size);
    }
    batch.add("concrete", triangles(points), shade([0.62, 1.25, 0.3], rand(0.75, 1.15)));
  }
}

/** A round bush of single leaves. */
function shrub(batch: Batch, rand: Rand, x: number, y: number, z: number, r: number, tall: number, tint: Point3, leaves: number): void {
  const lots: number[][] = [[], [], []];
  for (let i = 0; i < leaves; i++) {
    const a = rand(0, Math.PI * 2), d = Math.sqrt(rand()) * r, h = rand(0.05, 1) * tall * (1 - (d / r) * 0.45);
    const from: Point3 = [x + Math.cos(a) * d, y + h, z + Math.sin(a) * d], turn = a + rand(-1.2, 1.2), long = rand(0.14, 0.24);
    blade(lots[i % 3], from, [from[0] + Math.cos(turn) * long, from[1] + rand(-0.08, 0.1), from[2] + Math.sin(turn) * long], long * 0.3);
  }
  lots.forEach((points, i) => batch.add("concrete", triangles(points), shade(tint, [0.65, 1, 1.4][i])));
}

/** Walks each stretch of a line in pieces of about `length`: placement along +X, the road side towards +Z. */
function bays(line: readonly (readonly number[])[], length: number, draw: (at: ReturnType<typeof matrix>, w: number, x: number, z: number, yaw: number, i: number) => void): void {
  let n = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], total = Math.hypot(bx - ax, bz - az);
    const count = Math.max(1, Math.round(total / length)), yaw = Math.atan2(-(bz - az), bx - ax), w = total / count;
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      draw(matrix([x, 0, z], yaw), w, x, z, yaw, n++);
    }
  }
}

function redWall(batch: Batch, colliders: Collider[], rand: Rand): void {
  bays(RED, 2.3, (at, w, x, z, yaw, i) => {
    // The roof runs in lengths of two bays, each a step higher or lower than its neighbour.
    const high = Math.floor(i / 2) % 2 ? 2.72 : 2.48, tint = shade(BRICK, rand(0.9, 1.06));
    batch.add("concrete", box(w, high, 0.26, [0, high / 2, 0]), tint, at);
    batch.add("concrete", box(w + 0.02, 0.4, 0.34, [0, 0.2, 0]), shade(BRICK, 0.6), at);
    batch.add("concrete", box(0.3, high, 0.36, [-w / 2, high / 2, 0]), shade(tint, 0.82), at);
    batch.add("concrete", box(w - 0.3, 0.09, 0.32, [0, high - 0.24, 0]), shade(tint, 1.2), at);
    // The shallow arch: a shaded panel inside a raised moulding.
    const r = (w - 0.66) / 2, spring = high - 0.55 - r * 0.62, arc: [number, number][] = [];
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * (1 - k / 10);
      arc.push([Math.cos(a) * r, spring + Math.sin(a) * r * 0.62]);
    }
    const panel: number[] = [], z0 = 0.134;
    for (let k = 0; k < 10; k++) {
      const [px, py] = arc[k], [qx, qy] = arc[k + 1];
      panel.push(px, 0.5, z0, qx, 0.5, z0, qx, qy, z0, px, 0.5, z0, qx, qy, z0, px, py, z0);
      batch.add("concrete", bar([px, py, 0.15], [qx, qy, 0.15], 0.075), shade(tint, 1.28), at);
    }
    batch.add("concrete", triangles(panel), shade(tint, 0.72), at);
    for (const s of [-1, 1]) batch.add("concrete", box(0.075, spring - 0.45, 0.06, [s * r, (spring + 0.45) / 2, 0.15]), shade(tint, 1.28), at);
    // Small tiled roof: two slopes, tile ridges down each, a ridge cap.
    const eave = high - 0.02, top = high + 0.36, reach = 0.42, half = w / 2 + 0.02;
    for (const s of [1, -1]) {
      const a: Point3 = [-half, eave, s * reach], b: Point3 = [half, eave, s * reach], c: Point3 = [half, top, 0], d: Point3 = [-half, top, 0];
      const slope = s > 0 ? [...a, ...b, ...c, ...a, ...c, ...d] : [...b, ...a, ...d, ...b, ...d, ...c];
      batch.add("concrete", triangles(slope), shade(TILE, rand(0.72, 0.85)), at);
      const ridges: number[] = [];
      for (let u = -half + 0.1; u < half - 0.05; u += 0.21) {
        const l: Point3 = [u - 0.055, eave, s * (reach + 0.02)], m: Point3 = [u + 0.055, eave, s * (reach + 0.02)];
        const peak: Point3 = [u, eave + 0.06, s * (reach + 0.02)], end: Point3 = [u, top + 0.05, 0];
        ridges.push(...(s > 0 ? [...l, ...peak, ...end, ...peak, ...m, ...end, ...l, ...m, ...peak] : [...peak, ...l, ...end, ...m, ...peak, ...end, ...m, ...l, ...peak]));
      }
      batch.add("concrete", triangles(ridges), shade(TILE, rand(0.95, 1.1)), at);
      batch.add("concrete", box(w, 0.05, 0.05, [0, eave - 0.02, s * (reach - 0.02)]), shade(TILE, 0.55), at);
    }
    batch.add("concrete", box(w + 0.04, 0.09, 0.12, [0, top + 0.04, 0]), shade(TILE, 0.9), at);
    colliders.push({ center: [x, high / 2, z], half: [w / 2, high / 2, 0.18], yaw });
  });
}

/** The garden's raised bed: a low stone wall along the footpath and the soil behind it. */
function bed(batch: Batch, colliders: Collider[], rand: Rand): void {
  batch.add("concrete", floor([...FRONT, ...[...RED].reverse().slice(0, -1)], GARDEN), [0.75, 0.68, 0.36]);
  bays(FRONT, 1.5, (at, w, x, z, yaw) => {
    batch.add("concrete", box(w - 0.012, 0.66, 0.3, [0, 0.33, 0]), shade([0.98, 0.94, 0.8], rand(0.75, 1.1)), at);
    batch.add("concrete", box(w, 0.09, 0.4, [0, 0.7, 0]), shade(CEMENT, rand(0.62, 0.8)), at);
    batch.add("contact", contact(w + 0.05, 0.85, [0, 0.01, 0]), 1, at);
    colliders.push({ center: [x, 0.75, z], half: [w / 2, 0.75, 0.2], yaw });
  });
}

/** Pedestal, plinth, plaque, the white boat-shaped planter and the small stone tablet beside it. */
function pedestal(batch: Batch, colliders: Collider[], rand: Rand): void {
  const at = matrix([STATUE.x, 0, STATUE.z], STATUE.yaw);
  const add = (g: BufferGeometry, tint: Tint) => batch.add("concrete", g, tint, at);
  add(box(2.3, 0.3, 2.3, [0, GARDEN + 0.15, 0]), shade(BLACK, 1.6));
  add(taper(1.95, 1.82, 1.5, GARDEN + 0.3), BLACK);
  add(taper(2.02, 2.02, 0.14, 2.42), shade(BLACK, 1.5));
  add(taper(2.02, 2.3, 0.12, 2.56), BLACK);
  // The stepped cap, widest low down.
  [[3.05, 2.96, 0.17], [2.55, 2.46, 0.15], [2.08, 2.0, 0.14], [1.62, 1.55, 0.14], [1.16, 1.1, 0.14]].reduce((y, [low, high, tall], i) => {
    add(taper(low, high, tall, y), shade(BLACK, i % 2 ? 1.35 : 1.05));
    return y + tall;
  }, 2.68);
  add(box(0.98, 0.07, 0.72, [0, PLINTH_TOP - 0.035, 0]), [3.2, 2.2, 0.7]);
  const face = 0.97;
  add(box(0.92, 0.7, 0.05, [0, 1.75, face]), [2.6, 2.6, 2.5]);
  add(box(0.8, 0.58, 0.02, [0, 1.75, face + 0.03]), shade(BLACK, 1.2));
  for (let k = 0; k < 5; k++) add(box(rand(0.38, 0.66), 0.035, 0.01, [0, 1.95 - k * 0.1, face + 0.042]), [2.4, 2.3, 2]);
  add(box(0.42, 1.25, 0.14, [-1.55, GARDEN + 0.62, 0.55]), shade(BRICK, 0.8));
  add(box(0.3, 0.72, 0.02, [-1.55, GARDEN + 0.72, 0.63]), BLACK);
  colliders.push({ center: [STATUE.x, 1.7, STATUE.z], half: [1.2, 1.7, 1.2], yaw: STATUE.yaw });

  // The planter: long, round-ended, its rim rising a little at both tips like a boat.
  const rim: [number, number, number][] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    rim.push([Math.sign(c) * Math.abs(c) ** 0.75 * 2.75, 1.82 + Math.sign(s) * Math.abs(s) ** 0.8 * 0.5, GARDEN + 0.52 + 0.14 * Math.abs(c) ** 4]);
  }
  const wall: number[] = [], lip: number[] = [], soil: number[] = [];
  for (let i = 0; i < rim.length; i++) {
    const [ax, az, ay] = rim[i], [bx, bz, by] = rim[(i + 1) % rim.length];
    const low = (x: number, z: number): Point3 => [x * 0.93, GARDEN, 1.82 + (z - 1.82) * 0.86];
    const mid = (x: number, z: number, y: number): Point3 => [x * 1.02, (GARDEN + y) / 2 + 0.03, 1.82 + (z - 1.82) * 1.08];
    const inner = (x: number, z: number, y: number): Point3 => [x * 0.93, y, 1.82 + (z - 1.82) * 0.72];
    const bands: Point3[][] = [[low(ax, az), low(bx, bz), mid(bx, bz, by), mid(ax, az, ay)], [mid(ax, az, ay), mid(bx, bz, by), [bx, by, bz], [ax, ay, az]]];
    for (const [p, q, r, s] of bands) wall.push(...p, ...r, ...q, ...p, ...s, ...r);
    const [ix, iy, iz] = inner(ax, az, ay), [jx, jy, jz] = inner(bx, bz, by);
    lip.push(ax, ay, az, ix, iy, iz, jx, jy, jz, ax, ay, az, jx, jy, jz, bx, by, bz);
    soil.push(ix, iy - 0.1, iz, 0, GARDEN + 0.42, 1.82, jx, jy - 0.1, jz);
  }
  add(triangles(wall), WHITE);
  add(triangles(lip), shade(WHITE, 0.9));
  add(triangles(soil), [0.6, 0.42, 0.28]);
  batch.add("contact", contact(6, 1.7, [0, GARDEN, 1.82]), 1, at);
  batch.add("contact", contact(3.1, 3.1, [0, GARDEN, 0]), 1, at);
}

function plants(batch: Batch, rand: Rand): void {
  fanPalm(batch, rand, -22.3, -26.6, 1.25);
  fanPalm(batch, rand, -20.3, -26.3, 1.05);
  const s = Math.sin(STATUE.yaw), c = Math.cos(STATUE.yaw);
  const local = (x: number, z: number): [number, number] => [STATUE.x + x * c + z * s, STATUE.z - x * s + z * c];
  // Red leaves in front of the white planter, green inside it.
  for (const [x, z, r, tall] of [[-0.35, 2.55, 0.5, 0.75], [0.35, 2.5, 0.4, 0.6]]) {
    const [px, pz] = local(x, z);
    shrub(batch, rand, px, GARDEN, pz, r, tall, [1.15, 0.2, 0.24], 60);
  }
  for (const x of [-1.7, 1.6]) {
    const [px, pz] = local(x, 1.82);
    shrub(batch, rand, px, GARDEN + 0.4, pz, 0.45, 0.4, [0.5, 1.05, 0.26], 35);
  }
  // The planted strip east of the pedestal.
  const row: [number, number, Point3][] = [
    [-12.4, -27.2, [0.55, 1.2, 0.28]], [-11.2, -28.1, [1.1, 0.22, 0.24]], [-10.1, -28.5, [0.7, 1.35, 0.3]],
    [-8.7, -29, [0.45, 0.95, 0.26]], [-7.3, -29.6, [1.05, 1.05, 0.25]], [-5.9, -30.4, [0.55, 1.15, 0.3]],
    [-4.2, -31.5, [0.5, 1, 0.26]], [-24, -26, [0.5, 1.05, 0.27]], [-18.9, -25.6, [1.05, 0.24, 0.25]],
  ];
  for (const [x, z, tint] of row) shrub(batch, rand, x, GARDEN, z, rand(0.55, 0.8), rand(0.55, 1), tint, 55);
}

/** Round shaft, collar, square head with a stepped cap, scaffolding all round and a sagging green net at the foot. */
function column(batch: Batch, net: Batch, netting: MeshStandardNodeMaterial, colliders: Collider[], rand: Rand): void {
  const { x, z, island } = COLUMN, at = matrix([x, 0, z]);
  const add = (g: BufferGeometry, tint: Tint) => batch.add("concrete", g, tint, at);
  // Its own island: a kerb, then grit and rubble.
  const ring = Array.from({ length: 18 }, (_, i): [number, number] => {
    const a = (i / 18) * Math.PI * 2;
    return [Math.cos(a) * island, Math.sin(a) * island];
  });
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    add(triangles([ax, 0, az, bx, 0.19, bz, bx, 0, bz, ax, 0, az, ax, 0.19, az, bx, 0.19, bz]), shade(CEMENT, i % 2 ? 0.55 : 0.75));
  }
  add(floor(ring, 0.19), [0.95, 0.72, 0.52]);
  batch.add("contact", contact(island * 2.4, island * 2.4, [0, 0.19, 0]), 1, at);

  add(box(1.5, 0.45, 1.5, [0, 0.42, 0]), shade(CEMENT, 0.8));
  add(cylinder(0.55, 0.43, 6.9, 18, [0, 0.6, 0], true), CEMENT);
  for (const y of [2.9, 5.2]) add(cylinder(0.56 - (y - 0.6) * 0.0174, 0.555 - (y - 0.6) * 0.0174, 0.04, 18, [0, y, 0], true), shade(CEMENT, 0.7));
  add(cylinder(0.45, 0.72, 0.22, 18, [0, 7.45, 0], true), CEMENT);
  add(cylinder(0.78, 0.78, 0.2, 18, [0, 7.67, 0]), shade(CEMENT, 1.08));
  add(taper(0.95, 1.55, 0.45, 7.87), shade(CEMENT, 0.92));
  add(taper(1.55, 1.25, 1.35, 8.32), CEMENT);
  add(taper(1.55, 1.5, 0.14, 9.67), shade(CEMENT, 1.1));
  add(taper(1.2, 0.95, 0.28, 9.81), shade(CEMENT, 0.9));
  add(taper(0.9, 0.62, 0.28, 10.09), shade(CEMENT, 1.05));
  add(taper(0.55, 0.06, 0.65, 10.37), shade(CEMENT, 0.9));
  add(box(0.07, 0.3, 0.07, [0, 11.1, 0]), shade(CEMENT, 0.6));
  for (const s of [-1, 1]) add(box(0.22, 0.3, 0.03, [s * 0.25, 9, 0.705]), shade(CEMENT, 0.45));

  // Scaffolding: steel uprights, ledgers, braces, a few planks and two bamboo poles.
  const h = 1.22;
  const posts: [number, number, number][] = [[-h, -h, 11.5], [h, -h, 10.9], [h, h, 11.2], [-h, h, 10.6], [0, -h, 9.6], [0, h, 7.2], [-h, 0, 10.2], [h, 0, 8.6]];
  for (const [px, pz, tall] of posts) add(bar([px, 0.19, pz], [px, tall, pz], 0.05), shade(STEEL, rand(0.75, 1.1)));
  const corners: [number, number][] = [[-h, -h], [h, -h], [h, h], [-h, h]];
  for (let level = 0; level < 6; level++) {
    const y = 1.9 + level * 1.68;
    corners.forEach(([ax, az], i) => {
      const [bx, bz] = corners[(i + 1) % 4];
      add(bar([ax * 1.1, y + rand(-0.04, 0.04), az * 1.1], [bx * 1.1, y + rand(-0.04, 0.04), bz * 1.1], 0.04), shade(STEEL, rand(0.7, 1)));
      if ((level + i) % 2 === 0 && level < 5) add(bar([ax, y, az], [bx, y + 1.68, bz], 0.028), shade(STEEL, 0.75));
    });
  }
  for (const [y, side] of [[7.0, 1], [8.68, -1], [10.36, 1], [10.36, -1]]) {
    for (let k = 0; k < 2; k++) add(box(2.3, 0.05, 0.2, [rand(-0.1, 0.1), y + 0.04, side * (h - 0.12 - k * 0.22)]), shade(BAMBOO, rand(0.5, 0.75)));
  }
  add(bar([1.5, 0.19, 0.9], [1.05, 6.4, 0.55], 0.09), shade(BAMBOO, 0.8));
  add(bar([-1.45, 0.19, 1.1], [-1.15, 5.1, 1.3], 0.08), BAMBOO);

  // The green net: a sagging fence on bamboo posts, and one torn piece tied high up.
  const post: [number, number][] = Array.from({ length: 8 }, (_, i): [number, number] => {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    return [Math.cos(a) * (island - 0.12), Math.sin(a) * (island - 0.12)];
  });
  const cloth: number[] = [], hem: [Point3, Point3][] = [];
  const sheet = (from: [number, number], to: [number, number], low: number, high: [number, number], sag: number, steps: number): void => {
    const point = (t: number): Point3 => {
      const belly = Math.sin(Math.PI * t), px = from[0] + (to[0] - from[0]) * t, pz = from[1] + (to[1] - from[1]) * t;
      const out = 1 + 0.07 * Math.sin(t * 9.4) * belly;
      return [px * out, high[0] + (high[1] - high[0]) * t - sag * belly, pz * out];
    };
    for (let k = 0; k < steps; k++) {
      const a = point(k / steps), b = point((k + 1) / steps);
      cloth.push(a[0], low, a[2], b[0], low, b[2], ...b, a[0], low, a[2], ...b, ...a);
      hem.push([a, b]);
    }
  };
  const tops = post.map(() => rand(2.1, 2.55));
  post.forEach((p, i) => {
    const j = (i + 1) % 8;
    add(bar([p[0], 0.19, p[1]], [p[0] * 1.03, tops[i] + 0.25, p[1] * 1.03], 0.07), shade(BAMBOO, rand(0.7, 1)));
    sheet(p, post[j], 0.24, [tops[i], tops[j]], rand(0.25, 0.55), 6);
  });
  sheet([-h - 0.06, h], [-h - 0.06, -h], 7.6, [10.5, 9.8], 0.3, 5);
  sheet([-h, -h - 0.06], [-0.1, -h - 0.06], 9.1, [10.9, 10.2], 0.25, 4);
  net.add(netting, triangles(cloth), 1, at);
  for (const [a, b] of hem) add(bar(a, b, 0.035), [0.3, 1.1, 0.7]);

  // What lies inside the net.
  add(cylinder(0.29, 0.29, 0.86, 12, [-0.95, 0.19, 0.75]), [0.35, 0.95, 2.2]);
  add(cylinder(0.3, 0.3, 0.06, 12, [-0.95, 0.66, 0.75], true), [2.8, 1.9, 0.35]);
  for (let i = 0; i < 9; i++) add(box(0.4, 0.2, 0.2, [0.85 + rand(-0.12, 0.12), 0.29 + Math.floor(i / 3) * 0.2, 0.35 + (i % 3) * 0.24]), shade(WHITE, rand(0.55, 0.75)));
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2), d = rand(0.8, island - 0.25), s = rand(0.07, 0.2);
    add(box(s * 1.5, s * 0.7, s, [Math.cos(a) * d, 0.19 + s * 0.3, Math.sin(a) * d]), shade(i % 3 ? CEMENT : BRICK, rand(0.5, 0.9)));
  }
  colliders.push({ center: [x, 1.3, z], half: [1.35, 1.3, 1.35] });
  colliders.push({ center: [x, 1.3, z], half: [1.35, 1.3, 1.35], yaw: Math.PI / 4 });
}

/** The sculpt of tools/statue/akg.py in worn gold, scaled to size. */
function figure(shape: Shape, gold: MeshStandardNodeMaterial): Mesh {
  const read = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
  const packed = new Uint16Array(read(shape.place)), turned = new Int8Array(read(shape.normal)), dirt = new Uint8Array(read(shape.shade));
  const count = dirt.length, scale = FIGURE / near.high[1];
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = (shape.low[k] + (packed[i * 3 + k] / 65535) * (shape.high[k] - shape.low[k])) * scale;
      normal[i * 3 + k] = turned[i * 3 + k] / 127;
    }
    const [x, y, z] = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
    // Weather: broad dull patches, darker in the folds.
    const patch = Math.sin(x * 9.1 + y * 4.3) * Math.sin(y * 7.7 - z * 8.9);
    const light = (dirt[i] / 100) ** 1.3 * (1 + 0.14 * patch);
    color.set([light, light * (0.97 + 0.03 * patch), light * (0.95 - 0.12 * patch)], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(position, 3));
  g.setAttribute("normal", new BufferAttribute(normal, 3));
  g.setAttribute("color", new BufferAttribute(color, 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(count * 2), 2));
  g.setIndex(new BufferAttribute(new Uint16Array(read(shape.index)), 1));
  const mesh = new Mesh(prepare(g), gold);
  mesh.position.set(STATUE.x, PLINTH_TOP, STATUE.z);
  mesh.rotation.y = STATUE.yaw;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function createNorthwest(ctx: Context): Part {
  const rand = random(523);
  const batch = new Batch(), net = new Batch();
  const colliders: Collider[] = [];
  const netting = new MeshStandardNodeMaterial({ color: "#2f8f66", roughness: 0.85, transparent: true, opacity: 0.8, side: DoubleSide, depthWrite: false });
  netting.name = "net";
  const gold = new MeshStandardNodeMaterial({ color: "#e0a63a", roughness: 0.46, metalness: 0.55, vertexColors: true });
  gold.name = "gold";

  bed(batch, colliders, rand);
  redWall(batch, colliders, rand);
  pedestal(batch, colliders, rand);
  plants(batch, rand);
  column(batch, net, netting, colliders, rand);

  const object = batch.build(ctx.look);
  net.build(ctx.look, object);
  const fine = figure(near, gold), coarse = figure(far, gold);
  coarse.visible = false;
  object.add(fine, coarse);
  return {
    object,
    colliders,
    update() {
      const away = Math.hypot(ctx.camera.position.x - STATUE.x, ctx.camera.position.z - STATUE.z);
      const distant = away > FAR_FROM + (coarse.visible ? -2 : 2);
      coarse.visible = distant;
      fine.visible = !distant;
    },
  };
}
