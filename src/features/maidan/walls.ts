// Compound walls, ropes, barriers, lamps, gate and the houses behind the walls, all in the one plaster material.
import { PlaneGeometry, type Matrix4 } from "three/webgpu";
import type { Context } from "../../core/types.ts";
import { GATE, TREE } from "../../world/maidan/area.ts";
import { crown } from "../../world/street/greenery.ts";
import { bar, Batch, box, cylinder, matrix, paint, random, type Point3, type Tint } from "../../world/street/kit.ts";
import type { Glow } from "./glow.ts";
import { createStalls, dressGate } from "./stalls.ts";
import { beside, RING, SHADE, SHELLS, WALLS, type Shell } from "./place.ts";

// Plain on purpose: ground, walls and gate get their real look in a second round. Places and sizes are numbers in place.ts.
const coping: Tint = [0.5, 0.47, 0.42], dark: Tint = [0.04, 0.045, 0.05], yellow: Tint = [1.7, 0.92, 0.05];

/** Pillars every few metres, a plinth, and a cap that throws a line of shade. */
function wall(b: Batch, a: Point3, c: Point3, height: number, tint: Tint, cap: Tint) {
  const long = Math.hypot(c[0] - a[0], c[2] - a[2]), yaw = Math.atan2(a[2] - c[2], c[0] - a[0]), m = matrix([(a[0] + c[0]) / 2, -0.03, (a[2] + c[2]) / 2], yaw);
  b.add("wallWhite", paint(box(long, height, 0.2, [0, height / 2, 0]), (_, y) => y < 0.1 ? 0.45 : 1), tint, m);
  b.add("wallWhite", box(long, 0.09, 0.32, [0, height + 0.04, 0]), cap, m);
  const bays = Math.max(1, Math.round(long / 3.6));
  for (let k = 0; k <= bays; k++) b.add("wallWhite", box(0.34, height + 0.2, 0.34, [-long / 2 + (long * k) / bays, height / 2 + 0.1, 0]), cap, m);
}

function shell(b: Batch, { at: [x, z], w, d, h, yaw, tint }: Shell, evening: boolean, rand: ReturnType<typeof random>) {
  const m = matrix([x, 0, z], yaw), storeys = Math.max(1, Math.round(h / 3.5)), high = h / storeys;
  b.add("wallWhite", box(w, h, d, [0, h / 2, 0]), tint, m);
  b.add("wallWhite", box(w + 0.7, 0.16, d + 0.7, [0, h, 0]), 0.5, m);
  b.add("wallWhite", box(w, 0.7, 0.14, [0, h + 0.4, d / 2 - 0.1]), tint, m);
  b.add("wallWhite", box(w, 0.7, 0.14, [0, h + 0.4, -d / 2 + 0.1]), tint, m);
  // Windows only on the side towards the road or the ground.
  const cos = Math.cos(yaw), sin = Math.sin(yaw), face = (z < -120 ? cos : yaw < -1 ? sin : -cos) >= 0 ? 1 : -1;
  for (let s = 0; s < storeys; s++) {
    // Sun shade over every row of windows.
    b.add("wallWhite", box(w - 0.6, 0.09, 0.62, [0, s * high + 2.55, face * (d / 2 + 0.3)]), 0.62, m);
    const bays = Math.round(w / 3.3);
    for (let k = 0; k < bays; k++) {
      const X = -w / 2 + (w * (k + 0.5)) / bays, on = evening && rand() < 0.36;
      b.add("wallWhite", pane(1.52, 1.52, X, s * high + 1.7, face, d / 2 + 0.02), 0.62, m);
      for (const half of [-0.34, 0.34]) b.add("wallWhite", pane(0.6, 1.3, X + half, s * high + 1.7, face, d / 2 + 0.04), on ? [3.4, 2.3, 1.1] : [0.07, 0.09, 0.1], m);
    }
  }
}
const pane = (w: number, h: number, x: number, y: number, face: number, z: number) => new PlaneGeometry(w, h).rotateY(face > 0 ? 0 : Math.PI).translate(x, y, face * z);

export function createWalls({ look, params }: Context, glows: Glow[]) {
  const evening = params.time === "evening", b = new Batch(), leaves = new Batch(), rand = random(88);
  for (const { points, height, kind } of WALLS) for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], long = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(az - bz, bx - ax), m = matrix([(ax + bx) / 2, 0, (az + bz) / 2], yaw);
    if (kind === "wall" || kind === "police") wall(b, [ax, 0, az], [bx, 0, bz], height, kind === "police" ? [0.6, 0.65, 0.65] : [0.8, 0.79, 0.74], kind === "police" ? coping : 0.46);
    else if (kind === "barrier") {
      const bays = Math.max(1, Math.round(long / 1.9)), w = long / bays;
      for (let k = 0; k < bays; k++) {
        const X = -long / 2 + w * (k + 0.5);
        for (const s of [-1, 1]) { b.add("wallWhite", box(0.06, height, 0.06, [X + s * (w / 2 - 0.12), height / 2, 0]), yellow, m); b.add("wallWhite", box(0.07, 0.05, 0.7, [X + s * (w / 2 - 0.12), 0.05, 0]), dark, m); }
        b.add("wallWhite", box(w - 0.18, 0.42, 0.04, [X, height - 0.24, 0]), k % 2 ? [0.9, 0.86, 0.72] : yellow, m);
        b.add("wallWhite", box(w - 0.18, 0.07, 0.045, [X, height - 0.6, 0]), [0.85, 0.03, 0.02], m);
      }
    } else {
      // The outline of the earth: a plain low bank of laterite, nothing more for now.
      b.add("wallWhite", box(long + 0.3, height, 0.34, [0, height / 2, 0]), [0.52, 0.27, 0.17], m);
      b.add("wallWhite", box(long + 0.36, 0.08, 0.46, [0, height + 0.02, 0]), [0.36, 0.2, 0.14], m);
    }
  }
  // Rope round the trunk, on bamboo posts.
  for (let i = 0; i < 24; i++) {
    const p = (k: number): [number, number] => { const a = (k / 24) * 2 * Math.PI; return [TREE.x + Math.sin(a) * RING, TREE.z + Math.cos(a) * RING]; };
    rope(b, p(i), p(i + 1), 1, 2.4, 0.2);
  }
  for (const s of SHELLS) shell(b, s, evening, rand);
  gate(b, evening, glows); dressGate(b, evening, glows); createStalls(b, evening, glows);

  // Shade trees behind the walls: from the street one sees only their crowns.
  const leaf = crown(random(9), 40, 4.1, 2.7, 0, 3.5);
  for (const [x, z, scale] of SHADE) {
    const m = matrix([x, 0, z], rand(0, 6.28), 0, 0, scale);
    b.add("wallWhite", cylinder(0.36, 0.22, 5.6, 5, [0, -0.05, 0], true), [0.15, 0.11, 0.08], m);
    for (const k of [-1, 1]) b.add("wallWhite", bar([0, 2.6, 0], [k * 2.5, 6.2, k], 0.28), 0.12, m);
    leaves.add("leaves", leaf.clone(), [rand(0.6, 1), rand(0.7, 1), 0.57], matrix([x, 6.7 * scale, z], rand(0, 6.28), 0, 0, scale));
  }
  // The street lamps stand on the poles of the outer roads (world/street/ends.ts); by evening they shine.
  return { walls: b.build(look), trees: leaves.build(look) };
}

function rope(b: Batch, a: [number, number], c: [number, number], height: number, every = 3.1, ground = 0.05) {
  const long = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(long / every));
  const at = (t: number): [number, number] => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  for (let k = 0; k < n; k++) {
    const [x, z] = at(k / n), [u, w] = at((k + 1) / n), [mx, mz] = at((k + 0.5) / n);
    b.add("wallWhite", cylinder(0.045, 0.04, height + 0.12, 4, [x, ground - 0.1, z], true), [0.5, 0.36, 0.17]);
    for (const h of [height, height * 0.55]) {
      const sag = 0.09, y = ground + h;
      b.add("wallWhite", bar([x, y, z], [mx, y - sag, mz], 0.026), [0.72, 0.62, 0.42]);
      b.add("wallWhite", bar([mx, y - sag, mz], [u, y, w], 0.026), [0.72, 0.62, 0.42]);
    }
  }
}

/** Plain for now: two square posts with a lamp on each. The open iron leaves and the rest come with the road sides (brief 37). */
function gate(b: Batch, evening: boolean, glows: Glow[]) {
  for (const s of [-1, 1]) {
    const [x, z] = beside(s * GATE.half), m: Matrix4 = matrix([x, 0, z], GATE.yaw);
    b.add("wallWhite", box(0.58, 2, 0.58, [0, 0.97, 0]), [0.58, 0.64, 0.64], m);
    b.add("wallWhite", box(0.72, 0.1, 0.72, [0, 2, 0]), 0.5, m);
    b.add("wallWhite", box(0.26, 0.3, 0.26, [0, 2.2, 0]), evening ? [9, 6.4, 3.4] : 1.1, m);
    glows.push({ at: [x, 2.2, z], size: 1.3, colour: [0.7, 0.43, 0.19] }, { at: [x, 0.09, z], size: 11, colour: [0.11, 0.068, 0.03], flat: true });
  }
}
