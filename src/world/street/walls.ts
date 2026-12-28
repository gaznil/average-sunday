import { PlaneGeometry } from "three/webgpu";
import type { Collider, Context, Part } from "../../core/types.ts";
import { groundAt, surfaceAt } from "./geo.ts";
import { Batch, bar, box, contact, matrix, random } from "./kit.ts";
import { FRONT } from "./northwestLayout.ts";
import { lateriteWalls, officeWalls } from "./placements.ts";
import type { Line } from "./placements.ts";

const CELLS = 8;

/** Hand-painted wall adverts with invented names: big line, second line, small line, colours of fill and outline. */
const ADVERTS: ([string, string, string, string, string] | null)[] = [
  ["MONSOON", "PAINTS", "Walls that laugh at the rain", "#1f59a8", "#e0a21f"],
  ["SUNDAY", "STORES", "Caltex junction, all days open", "#b3242c", "#2a2b33"],
  null,
  ["GRAND", "CIRCUS", "3 shows daily  -  Town ground", "#1d7a56", "#b3242c"],
  ["COCO", "OIL", "Pressed the same morning", "#c98a12", "#1d6a3c"],
  ["TYPING", "CLASS", "New batch every Monday", "#7a2f6c", "#d8b13a"],
  null,
  ["KAVYA", "CLINIC", "Care close to home", "#167a8c", "#1f3f8a"],
];

/** Fat brush letters, each a little different in height and angle, with a coloured outline as the wall painters do it. */
function lettering(g: CanvasRenderingContext2D, rand: ReturnType<typeof random>, text: string, x: number, y: number, width: number, tall: number, fill: string, edge: string): void {
  g.font = `900 ${tall}px "Arial Black", Impact, sans-serif`;
  g.textBaseline = "alphabetic";
  g.lineJoin = "round";
  const natural = g.measureText(text).width, squeeze = Math.min(1.15, width / natural);
  const spots: [string, number, number, number][] = [];
  let at = x + (width - natural * squeeze) / 2;
  for (const letter of text) {
    spots.push([letter, at, y + rand(-0.03, 0.03) * tall, rand(-0.03, 0.03)]);
    at += g.measureText(letter).width * squeeze;
  }
  for (const [style, line] of [[edge, 0.2], ["#e9e5d8", 0.1], [fill, 0]] as const) {
    for (const [letter, lx, ly, turn] of spots) {
      g.save();
      g.translate(lx, ly);
      g.rotate(turn);
      g.scale(squeeze, 1);
      g.fillStyle = g.strokeStyle = style;
      g.lineWidth = tall * line;
      if (line) g.strokeText(letter, 0, 0);
      else g.fillText(letter, 0, 0);
      g.restore();
    }
  }
}

/** Eight wall panels side by side: bare black-stained plaster on top, whitewash below with an advert on most. */
function paintings(g: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = random(113), cw = w / CELLS;
  for (let i = 0; i < CELLS; i++) {
    const x = i * cw, top = h * 0.27;
    g.save();
    g.beginPath();
    g.rect(x, 0, cw, h);
    g.clip();
    g.fillStyle = "#6d695f";
    g.fillRect(x, 0, cw, h);
    g.fillStyle = i % 3 === 2 ? "#cfccc0" : "#dfdcd1";
    // The painter's upper edge is never straight.
    g.beginPath();
    g.moveTo(x, h);
    for (let k = 0; k <= 12; k++) g.lineTo(x + (cw * k) / 12, top + rand(-0.012, 0.012) * h);
    g.lineTo(x + cw, h);
    g.fill();
    const advert = ADVERTS[i];
    if (advert) {
      const [big, second, small, fill, edge] = advert, left = x + cw * 0.08, wide = cw * 0.84;
      lettering(g, rand, big, left, h * 0.545, wide, h * 0.215, fill, edge);
      lettering(g, rand, second, left + wide * 0.08, h * 0.775, wide * 0.84, h * 0.19, edge, fill);
      g.fillStyle = "#2b2c31";
      g.font = `700 ${h * 0.072}px Arial, sans-serif`;
      g.textAlign = "center";
      g.fillText(small, x + cw / 2, h * 0.885, wide);
      g.textAlign = "left";
    } else {
      // An old advert under new whitewash, and a pasted notice half torn off.
      g.globalAlpha = 0.16;
      lettering(g, rand, i === 2 ? "MEETING" : "OPEN", x + cw * 0.1, h * 0.62, cw * 0.8, h * 0.2, "#3a4a7a", "#b06a5a");
      g.globalAlpha = 1;
      g.fillStyle = "#b9b39d";
      g.fillRect(x + cw * 0.62, h * 0.48, cw * 0.13, h * 0.27);
      g.fillStyle = "#8f3a34";
      g.fillRect(x + cw * 0.63, h * 0.5, cw * 0.11, h * 0.07);
    }
    // Peeling flecks, and the joint between panels.
    for (let k = 0; k < 90; k++) {
      g.fillStyle = `rgba(${rand() < 0.6 ? "214,210,196" : "104,99,87"},${rand(0.2, 0.7)})`;
      g.fillRect(x + rand(0, cw), rand(top, h), rand(1, 9), rand(1, 5));
    }
    g.restore();
    g.fillStyle = "rgba(40,36,30,0.55)";
    g.fillRect(x, 0, 3, h);
  }
  // Black algae hanging from the top, green dirt rising from the ground.
  for (let k = 0; k < 1500; k++) {
    g.fillStyle = `rgba(20,20,17,${rand(0.06, 0.32)})`;
    g.fillRect(rand(0, w), 0, rand(1, 8), h * (0.06 + rand(0, 1) ** 2.4 * 0.36));
  }
  for (let k = 0; k < 900; k++) {
    g.fillStyle = `rgba(62,66,40,${rand(0.08, 0.3)})`;
    const tall = h * rand(0, 1) ** 2 * 0.2;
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
  const art = ctx.look.sign(paintings, 4096, 384);
  const solid = (mid: [number, number], yaw: number, w: number, h: number, t: number) =>
    colliders.push({ center: [mid[0], h / 2, mid[1]], half: [w / 2, h / 2, t / 2], yaw });

  let cell = 0;
  // The statue garden has a low wall and a red one of its own (northwest.ts): no painted panels along its front.
  const same = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1];
  const garden = (from: number[], to: number[]) => FRONT.some((b, i) => i > 0 && ((same(FRONT[i - 1], from) && same(b, to)) || (same(FRONT[i - 1], to) && same(b, from))));
  const painted = officeWalls.flatMap((line) => line.slice(1).reduce<Line[]>((runs, to, i) => {
    const from = line[i], last = runs[runs.length - 1];
    if (garden(from, to)) return runs;
    if (last && last[last.length - 1] === from) last.push(to);
    else runs.push([from, to]);
    return runs;
  }, []));
  for (const line of painted) {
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
  // An iron gate across one of the gaps.
  for (const [a, b] of [[officeWalls[0][3], officeWalls[1][0]]]) {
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
