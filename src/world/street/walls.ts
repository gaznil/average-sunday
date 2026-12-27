import { PlaneGeometry } from "three/webgpu";
import type { Collider, Context, Part } from "../../core/types.ts";
import { groundAt, surfaceAt } from "./geo.ts";
import { Batch, bar, box, contact, matrix, random } from "./kit.ts";
import { lateriteWalls, officeWalls } from "./placements.ts";
import type { Line } from "./placements.ts";

const CELLS = 8;

/** Eight hand-painted panels side by side: white ground, colour blocks and brush shapes, no words. */
function paintings(g: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = random(113);
  const colours = ["#1f4f9a", "#b02a2e", "#2d7a46", "#d19a22", "#23252c", "#7a3a72", "#20788c"];
  const pick = () => colours[Math.floor(rand(0, colours.length))];
  const cw = w / CELLS;
  for (let i = 0; i < CELLS; i++) {
    const x = i * cw;
    g.save();
    g.beginPath();
    g.rect(x, 0, cw, h);
    g.clip();
    g.fillStyle = i % 3 === 2 ? "#c9c6ba" : "#dedbd0";
    g.fillRect(x, 0, cw, h);
    if (rand() < 0.3) {
      g.fillStyle = pick();
      g.fillRect(x + cw * rand(0.05, 0.5), h * rand(0.15, 0.3), cw * rand(0.25, 0.42), h * rand(0.3, 0.55));
    }
    // Two rows of tight, heavy brush marks and two of small ones: lettering from across the road, never words.
    g.lineCap = "square";
    const [head, second] = [pick(), pick()];
    for (const [y, tall, count, colour] of [[0.22, 0.24, 9, head], [0.53, 0.17, 12, second], [0.77, 0.05, 30, "#2a2b30"], [0.86, 0.035, 36, "#2a2b30"]] as const) {
      if (rand() < 0.18) continue;
      g.strokeStyle = colour;
      g.lineWidth = Math.max(2, h * tall * 0.16);
      const step = (cw * 0.86) / count;
      for (let k = 0; k < count; k++) {
        if (rand() < 0.12) continue;
        const px = x + cw * 0.07 + k * step, py = h * y;
        const at = () => [px + step * [0, 0.38, 0.72][Math.floor(rand(0, 3))], py + h * tall * [0, 0.45, 1][Math.floor(rand(0, 3))]] as const;
        g.beginPath();
        g.moveTo(...at());
        for (let j = 0; j < 3; j++) g.quadraticCurveTo(...at(), ...at());
        g.stroke();
      }
    }
    // One broad brush sweep behind or under the lettering.
    if (rand() < 0.25) {
      g.strokeStyle = `${pick()}90`;
      g.lineWidth = h * rand(0.06, 0.14);
      g.beginPath();
      g.moveTo(x + cw * 0.06, h * rand(0.45, 0.95));
      g.quadraticCurveTo(x + cw * 0.5, h * rand(0.3, 1), x + cw * 0.94, h * rand(0.45, 0.95));
      g.stroke();
    }
    // Old paint showing through, peeling, and the joint between panels.
    for (let k = 0; k < 60; k++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? "222,219,206" : "110,104,90"},${rand(0.15, 0.5)})`;
      g.fillRect(x + rand(0, cw), rand(0, h), rand(2, 14), rand(2, 7));
    }
    g.restore();
    g.fillStyle = "rgba(40,36,30,0.55)";
    g.fillRect(x, 0, 3, h);
  }
  // Black algae hanging from the top, green dirt rising from the ground.
  for (let k = 0; k < 900; k++) {
    g.fillStyle = `rgba(24,24,20,${rand(0.05, 0.3)})`;
    g.fillRect(rand(0, w), 0, rand(1, 7), h * rand(0, 1) ** 3 * 0.65);
  }
  for (let k = 0; k < 900; k++) {
    g.fillStyle = `rgba(62,70,38,${rand(0.08, 0.35)})`;
    const tall = h * rand(0, 1) ** 2 * 0.28;
    g.fillRect(rand(0, w), h - tall, rand(2, 12), tall);
  }
}

/** +1 if the road lies on the +Z side of a wall running from a along its own +X, else -1. */
function roadSide(mx: number, mz: number, yaw: number): number {
  for (let d = 1; d < 12; d += 0.5) {
    for (const side of [1, -1]) if (surfaceAt(mx + Math.sin(yaw) * d * side, mz + Math.cos(yaw) * d * side)) return side;
  }
  return 1;
}

/** Cuts each stretch into panels of about `length` and calls back with its placement. */
function panels(line: Line, length: number, draw: (at: ReturnType<typeof matrix>, w: number, mid: [number, number], yaw: number, y: number) => void) {
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const total = Math.hypot(bx - ax, bz - az), count = Math.max(1, Math.round(total / length));
    const yaw = Math.atan2(-(bz - az), bx - ax), w = total / count;
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const y = Math.min(groundAt(x, z), 0.17);
      draw(matrix([x, y, z], yaw), w, [x, z], yaw, y);
    }
  }
}

export function createWalls(ctx: Context): Part {
  const rand = random(109);
  const batch = new Batch();
  const colliders: Collider[] = [];
  const art = ctx.look.sign(paintings, 2048, 256);
  const solid = (mid: [number, number], yaw: number, w: number, h: number, t: number) =>
    colliders.push({ center: [mid[0], h / 2, mid[1]], half: [w / 2, h / 2, t / 2], yaw });

  let cell = 0;
  for (const line of officeWalls) {
    panels(line, 3.1, (at, w, mid, yaw, y) => {
      const side = roadSide(mid[0], mid[1], yaw), high = rand(1.86, 1.96);
      batch.add("concrete", box(w, high, 0.18, [0, high / 2, 0]), rand(0.8, 1), at);
      batch.add("concrete", box(w + 0.02, 0.1, 0.26, [0, high + 0.05, 0]), 0.3, at);
      // A square pier at the joint.
      batch.add("concrete", box(0.3, high + 0.2, 0.3, [-w / 2, (high + 0.2) / 2, 0]), rand(0.45, 0.7), at);
      const face = new PlaneGeometry(w - 0.3, high - 0.06);
      const uv = face.getAttribute("uv"), which = cell++ % CELLS;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + which) / CELLS);
      if (side < 0) face.rotateY(Math.PI);
      batch.add(art, face.translate(0, high / 2 + 0.02, side * 0.096), rand(0.85, 1), at);
      batch.add("contact", contact(w + 0.1, 0.85), 1, at);
      solid(mid, yaw, w, high + 0.1 + y, 0.22);
    });
    // A pier closes each end.
    for (const [x, z] of [line[0], line[line.length - 1]]) {
      const at = matrix([x, groundAt(x, z), z]);
      batch.add("concrete", box(0.42, 2.25, 0.42, [0, 1.12, 0]), 0.6, at);
      batch.add("concrete", box(0.52, 0.12, 0.52, [0, 2.3, 0]), 0.35, at);
      batch.add("contact", contact(0.9, 0.9), 1, at);
    }
  }
  // Iron gates across two of the gaps.
  for (const [a, b] of [[officeWalls[0][3], officeWalls[1][0]], [officeWalls[3][3], officeWalls[4][0]]]) {
    const dx = b[0] - a[0], dz = b[1] - a[1], w = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
    const at = matrix([(a[0] + b[0]) / 2, 0.015, (a[1] + b[1]) / 2], yaw);
    for (let x = -w / 2 + 0.24; x < w / 2 - 0.15; x += 0.14) batch.add("metalDark", box(0.025, 1.55, 0.025, [x, 0.87, 0]), 0.8, at);
    for (const y of [0.22, 1.35]) batch.add("metalDark", box(w - 0.4, 0.06, 0.05, [0, y, 0]), 0.8, at);
    batch.add("metalDark", bar([-w / 2 + 0.25, 0.22, 0], [0, 1.35, 0], 0.035), 0.8, at);
    batch.add("metalDark", bar([0, 1.35, 0], [w / 2 - 0.25, 0.22, 0], 0.035), 0.8, at);
    batch.add("contact", contact(w, 0.4), 1, at);
    solid([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], yaw, w, 1.7, 0.1);
  }

  // Laterite: a solid foot, a row of openings, a coping and a taller pier every few metres.
  const stone = (k: number): [number, number, number] => [0.9 * k, Math.max(0.97, k), 1.1 * k];
  for (const line of lateriteWalls) {
    panels(line, 2.7, (at, w, mid, yaw, y) => {
      batch.add("laterite", box(w, 0.7, 0.32, [0, 0.35, 0]), stone(rand(0.85, 1.05)), at);
      const openings = Math.round(w / 0.45);
      for (let i = 0; i < openings; i++) batch.add("laterite", box(0.24, 0.24, 0.28, [-w / 2 + ((i + 0.5) * w) / openings, 0.82, 0]), stone(rand(0.8, 1.15)), at);
      batch.add("laterite", box(w, 0.12, 0.34, [0, 1.0, 0]), stone(rand(0.9, 1)), at);
      batch.add("concrete", box(w, 0.05, 0.4, [0, 1.085, 0]), 0.35, at);
      batch.add("laterite", box(0.42, 1.35, 0.42, [-w / 2, 0.67, 0]), stone(0.9), at);
      batch.add("concrete", box(0.52, 0.09, 0.52, [-w / 2, 1.39, 0]), 0.4, at);
      batch.add("contact", contact(w + 0.1, 0.95), 1, at);
      solid(mid, yaw, w, 1.1 + y, 0.34);
    });
  }
  return { object: batch.build(ctx.look), colliders };
}
