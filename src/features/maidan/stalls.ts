// The gate dressed for Christmas and the small stalls between it and the tree: tea, sweets, balloons, toys. All in the plaster batch
// of walls.ts, so they cost no drawing of their own. Places are numbers in place.ts, what stops people follows from them.
import { SphereGeometry, type Matrix4 } from "three/webgpu";
import { GATE } from "../../world/maidan/area.ts";
import { bar, box, cylinder, matrix, random, type Batch, type Tint } from "../../world/street/kit.ts";
import type { Glow } from "./glow.ts";
import { STALLS } from "./place.ts";

const LAMP: Tint = [9, 6.4, 3.4], BAMBOO: Tint = [0.62, 0.46, 0.22];
const PAPER: [number, number, number][] = [[0.85, 0.05, 0.04], [0.95, 0.62, 0.05], [0.05, 0.42, 0.2], [0.06, 0.25, 0.62], [0.9, 0.86, 0.74], [0.75, 0.12, 0.42]];

export function dressGate(b: Batch, evening: boolean, glows: Glow[]) {
  const m: Matrix4 = matrix([GATE.x, 0, GATE.z], GATE.yaw), half = GATE.half + 0.55, top = 4.5;
  const over = (x: number) => top + 0.75 * (1 - (x / half) ** 2);
  for (const s of [-1, 1]) b.add("wallWhite", cylinder(0.075, 0.055, top + 0.1, 6, [s * half, 0, 0]), BAMBOO, m);
  // The bow of bamboo, bulbs along it, and paper flags below.
  const N = 14;
  for (let k = 0; k < N; k++) {
    const x = -half + (2 * half * k) / N, u = -half + (2 * half * (k + 1)) / N;
    b.add("wallWhite", bar([x, over(x), 0], [u, over(u), 0], 0.07), BAMBOO, m);
    b.add("wallWhite", bar([x, over(x) - 0.55, 0], [u, over(u) - 0.55, 0], 0.03), BAMBOO, m);
    const dye = PAPER[k % PAPER.length], bright = evening ? 2.2 : 1;
    b.add("wallWhite", cylinder(0.001, 0.17, 0.36, 3, [(x + u) / 2, over((x + u) / 2) - 0.92, 0]), dye.map((c) => c * bright) as Tint, m);
  }
  for (let k = 0; k <= 34; k++) {
    const x = -half + (2 * half * k) / 34;
    b.add("wallWhite", box(0.09, 0.11, 0.09, [x, over(x) + 0.07, 0]), evening ? LAMP : 1.1, m);
  }
  for (const s of [-1, 1]) for (let y = 0.6; y < top; y += 0.32) b.add("wallWhite", box(0.08, 0.1, 0.08, [s * half, y, 0.1]), evening ? LAMP : 1.1, m);
  if (evening) for (let k = 0; k <= 17; k++) {
    const x = -half + (2 * half * k) / 17;
    glows.push({ at: [GATE.x + Math.cos(GATE.yaw) * x, over(x) + 0.07, GATE.z - Math.sin(GATE.yaw) * x], size: 0.42, colour: [0.8, 0.52, 0.22] });
  }
  glows.push({ at: [GATE.x, 0.09, GATE.z + 1], size: 17, colour: [0.13, 0.082, 0.036], flat: true });
}

export function createStalls(b: Batch, evening: boolean, glows: Glow[]) {
  const rand = random(612), bright = evening ? 2 : 1;
  const dyed = (c: readonly number[], k = 1) => c.map((v) => v * bright * k) as Tint;
  STALLS.forEach(({ at: [x, z], yaw, kind }, i) => {
    const m = matrix([x, 0.03, z], yaw), cloth = PAPER[(i * 2) % PAPER.length], other = PAPER[4];
    for (const sx of [-1.25, 1.25]) for (const sz of [-0.6, 0.75]) b.add("wallWhite", cylinder(0.04, 0.035, sz > 0 ? 2.45 : 2.15, 5, [sx, 0, sz], true), BAMBOO, m);
    // A striped cloth roof, lower at the back, with a hanging edge.
    for (let k = 0; k < 7; k++) {
      const X = -1.29 + k * 0.43, dye = dyed(k % 2 ? other : cloth, 0.8);
      b.add("wallWhite", box(0.43, 0.03, 1.75, [0, 0, 0]), dye, matrix([x, 0.03, z], yaw).multiply(matrix([X, 2.31, 0.07], 0, -0.21)));
      b.add("wallWhite", box(0.43, 0.2, 0.02, [X, 2.4, 0.94]), dye, m);
    }
    b.add("wallWhite", box(2.5, 0.05, 0.85, [0, 0.86, 0.3]), [0.5, 0.36, 0.2], m);
    b.add("wallWhite", box(2.5, 0.8, 0.02, [0, 0.44, 0.71]), dyed(cloth, 0.55), m);
    if (kind === "tea") {
      b.add("wallWhite", cylinder(0.19, 0.17, 0.42, 10, [-0.75, 0.88, 0.25]), [1.5, 1.45, 1.35], m);
      b.add("wallWhite", cylinder(0.06, 0.14, 0.1, 10, [-0.75, 1.3, 0.25]), [1.2, 1.15, 1.05], m);
      for (let k = 0; k < 10; k++) b.add("wallWhite", cylinder(0.03, 0.036, 0.09, 6, [-0.2 + (k % 5) * 0.12, 0.885, 0.4 + Math.floor(k / 5) * 0.13]), dyed([0.75, 0.42, 0.16]), m);
      for (let k = 0; k < 4; k++) b.add("wallWhite", cylinder(0.085, 0.085, 0.22, 8, [0.6 + k * 0.19, 0.885, 0.2]), dyed([[0.8, 0.5, 0.12], [0.6, 0.28, 0.08], [0.85, 0.7, 0.35], [0.45, 0.16, 0.05]][k]), m);
    } else if (kind === "sweets") {
      // Heaps on trays: jalebi, laddu, banana chips, halwa.
      const heap = [[0.95, 0.42, 0.04], [0.95, 0.66, 0.1], [0.92, 0.76, 0.26], [0.55, 0.08, 0.05], [0.9, 0.85, 0.7]];
      heap.forEach((c, k) => {
        b.add("wallWhite", box(0.42, 0.04, 0.6, [-0.98 + k * 0.49, 0.905, 0.34]), [0.7, 0.7, 0.7], m);
        for (let j = 0; j < 7; j++) b.add("wallWhite", box(0.12, 0.07, 0.12, [-0.98 + k * 0.49 + rand(-0.12, 0.12), 0.95 + (j > 4 ? 0.07 : 0), 0.34 + rand(-0.18, 0.18)]), dyed(c, rand(0.8, 1.1)), m);
      });
    } else if (kind === "balloons") {
      for (let k = 0; k < 26; k++) {
        const a = rand(0, 6.283), r = 0.55 * Math.sqrt(rand(0, 1)), y = rand(2.75, 3.75), X = 0.9 + Math.cos(a) * r, Z = 0.95 + Math.sin(a) * r;
        b.add("wallWhite", new SphereGeometry(0.15, 7, 5).scale(1, 1.2, 1).translate(X, y, Z), dyed(PAPER[k % 6]), m);
        b.add("wallWhite", bar([0.9, 1.2, 0.8], [X, y - 0.17, Z], 0.006), 0.8, m);
      }
      b.add("wallWhite", cylinder(0.03, 0.03, 1.3, 5, [0.9, 0, 0.8], true), BAMBOO, m);
    }
    if (kind === "toys" || kind === "balloons") for (let k = 0; k < 16; k++) b.add("wallWhite", box(rand(0.08, 0.17), rand(0.08, 0.2), 0.1, [-1.1 + (k % 8) * 0.31, 0.98, 0.16 + Math.floor(k / 8) * 0.3]), dyed(PAPER[(k * 5 + i) % 6]), m);
    if (kind === "toys") for (let k = 0; k < 7; k++) b.add("wallWhite", box(0.15, 0.24, 0.05, [-1.05 + k * 0.35, 1.85, 0.7]), dyed(PAPER[(k + 2) % 6]), m);
    // One bare bulb under the roof.
    b.add("wallWhite", box(0.07, 0.1, 0.07, [0, 2.02, 0.35]), evening ? LAMP : 1.1, m);
    const c = Math.cos(yaw), s = Math.sin(yaw), out = (f: number): [number, number] => [x + s * f, z + c * f];
    glows.push({ at: [out(0.35)[0], 2.05, out(0.35)[1]], size: 0.95, colour: [0.7, 0.45, 0.2] }, { at: [out(1.2)[0], 0.09, out(1.2)[1]], size: 8, colour: [0.17, 0.105, 0.045], flat: true });
  });
}
