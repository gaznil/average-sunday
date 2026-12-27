import { PlaneGeometry } from "three/webgpu";
import type { BufferGeometry, Material, Matrix4 } from "three/webgpu";
import type { Context, Part, SurfaceName } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, cable, cylinder, lathe, matrix, move, paint, quad, random, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { PAVEMENT } from "./placements.ts";

const SHUTTER_TOP = 2.85;
const BAND_TOP = 3.75;
const WINDOW_LOW = 4.55;
const WINDOW_HIGH = 5.95;
const LEDGE = 6.9;
const PARAPET = 7.95;
const HALF = 6.5;
const CHAMFER = 3;
const DETAIL_DEPTH = 15;
const DEPTH = 48;

type Rand = ReturnType<typeof random>;

/** Dirt with a cause: splash at the base, streaks under the band and ledge, black algae on the parapet. */
function grime(x: number, y: number): Tint {
  const streak = 0.5 + 0.5 * Math.sin(x * 5.3) * Math.sin(x * 1.7 + 2);
  let k = 1;
  if (y < 0.7) k = 0.55 + 0.6 * y;
  else if (y > PARAPET - 0.45) k = 0.55 + 0.25 * streak;
  else if (y > LEDGE - 0.9 && y < LEDGE) k = 1 - 0.5 * streak * (1 - (LEDGE - y) / 0.9);
  else if (y > BAND_TOP && y < BAND_TOP + 0.55) k = 0.72 + 0.4 * (y - BAND_TOP) + 0.08 * streak;
  return [k, k * 0.99, k * 0.95];
}

/** Flat wall from y0 to y1 with rectangular openings, cut into small cells so grime can vary. */
function wall(x0: number, x1: number, y0: number, y1: number, holes: [number, number, number, number][]): BufferGeometry[] {
  const cuts = (a: number, b: number, extra: number[], size: number) => {
    const all = [a, b, ...extra.filter((v) => v > a && v < b)];
    for (let v = a + size; v < b; v += size) all.push(v);
    return [...new Set(all.map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
  };
  const xs = cuts(x0, x1, holes.flatMap((h) => [h[0], h[1]]), 0.7);
  const ys = cuts(y0, y1, holes.flatMap((h) => [h[2], h[3]]), 0.45);
  const out: BufferGeometry[] = [];
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) {
    const cx = (xs[i - 1] + xs[i]) / 2, cy = (ys[j - 1] + ys[j]) / 2;
    if (holes.some(([a, b, c, d]) => cx > a && cx < b && cy > c && cy < d)) continue;
    out.push(paint(quad([xs[i - 1], ys[j - 1], 0], [xs[i], ys[j - 1], 0], [xs[i], ys[j], 0], [xs[i - 1], ys[j], 0]), grime));
  }
  return out;
}

/** Ridged roller shutter filling w by h, standing on y = 0. */
function shutter(w: number, h: number, rand: Rand): BufferGeometry[] {
  const pitch = 0.11, rows = Math.floor(h / pitch), out: BufferGeometry[] = [];
  const base = rand(0.7, 1.1);
  for (let i = 0; i < rows; i++) {
    const y = (i * h) / rows, step = h / rows, dust = y < 0.5 ? 0.7 + y * 0.6 : 1;
    const tint = base * dust * rand(0.93, 1.05);
    out.push(paint(quad([-w / 2, y, 0], [w / 2, y, 0], [w / 2, y + step * 0.65, 0.035], [-w / 2, y + step * 0.65, 0.035]), tint));
    out.push(paint(quad([-w / 2, y + step * 0.65, 0.035], [w / 2, y + step * 0.65, 0.035], [w / 2, y + step, 0], [-w / 2, y + step, 0]), tint * 0.75));
  }
  return out;
}

/** One street face, `length` long and centred on x = 0, front towards +Z. */
function facade(batch: Batch, place: Matrix4, length: number, bays: number, windows: number, rand: Rand): void {
  const add = (name: SurfaceName, g: BufferGeometry, tint: Tint = 1) => batch.add(name, g, tint, place);
  const half = length / 2, bay = (length - 0.4) / bays;

  for (let i = 0; i <= bays; i++) {
    const x = -half + 0.2 + i * bay;
    add("wallWhite", paint(bevelBox(0.4, SHUTTER_TOP + 0.1, 0.4, [x, (SHUTTER_TOP + 0.1) / 2, -0.2], 0.035), grime), rand(0.8, 0.95));
    add("concrete", bevelBox(0.5, 0.3, 0.5, [x, PAVEMENT + 0.1, -0.2], 0.04), 0.7);
  }
  for (let i = 0; i < bays; i++) {
    const x = -half + 0.2 + (i + 0.5) * bay, w = bay - 0.4;
    for (const g of shutter(w, SHUTTER_TOP - 0.25 - PAVEMENT, rand)) add("shutter", move(g, [x, PAVEMENT + 0.04, -0.32]));
    add("metalDark", bevelBox(w, 0.25, 0.12, [x, SHUTTER_TOP - 0.11, -0.28]), 0.8);
    add("metalDark", box(w, 0.07, 0.07, [x, PAVEMENT + 0.04, -0.29]), 0.6);
    for (const sx of [-1, 1]) add("metalDark", box(0.07, SHUTTER_TOP - PAVEMENT, 0.09, [x + sx * (w / 2 - 0.02), (SHUTTER_TOP + PAVEMENT) / 2, -0.27]), 0.7);
    for (const sx of [-1, 1]) add("metalDark", box(0.09, 0.09, 0.05, [x + sx * w * 0.3, PAVEMENT + 0.2, -0.26]), 0.5);
  }
  add("concrete", box(length, PAVEMENT + 0.06, 0.4, [0, (PAVEMENT + 0.06) / 2, -0.45]), 0.55);
  add("wallWhite", box(length, 0.15, 0.4, [0, SHUTTER_TOP + 0.05, -0.2]), 0.5);

  // Red shop band, proud of the wall.
  add("trimRed", bevelBox(length, BAND_TOP - SHUTTER_TOP - 0.1, 0.2, [0, (BAND_TOP + SHUTTER_TOP + 0.1) / 2, 0.02], 0.03), 0.9);
  add("concrete", bevelBox(length, 0.07, 0.32, [0, BAND_TOP + 0.02, 0.06]), 0.75);

  const spacing = length / windows, wide = Math.min(1.75, spacing - 0.55);
  const holes: [number, number, number, number][] = [];
  for (let i = 0; i < windows; i++) {
    const x = -half + (i + 0.5) * spacing;
    holes.push([x - wide / 2, x + wide / 2, WINDOW_LOW, WINDOW_HIGH]);
  }
  for (const g of wall(-half, half, BAND_TOP, LEDGE, holes)) add("wallWhite", g);
  const midY = (WINDOW_LOW + WINDOW_HIGH) / 2, high = WINDOW_HIGH - WINDOW_LOW;
  for (const [a, b] of holes) {
    const x = (a + b) / 2;
    add("glass", quad([a, WINDOW_LOW, -0.16], [b, WINDOW_LOW, -0.16], [b, WINDOW_HIGH, -0.16], [a, WINDOW_HIGH, -0.16]), rand(0.45, 0.9));
    for (const [y, side] of [[WINDOW_LOW, 1], [WINDOW_HIGH, -1]]) add("wallWhite", box(wide, 0.05, 0.17, [x, y + side * 0.025, -0.085]), 0.6);
    for (const ex of [a + 0.025, b - 0.025]) add("wallWhite", box(0.05, high, 0.17, [ex, midY, -0.085]), 0.65);
    for (let k = 0; k <= 4; k++) add("metalDark", box(0.045, high, 0.05, [a + (k * wide) / 4, midY, -0.12]), 0.8);
    for (let k = 1; k < 5; k++) add("metalDark", box(wide, 0.025, 0.03, [x, WINDOW_LOW + (k * high) / 5, -0.09]), 0.7);
    add("concrete", bevelBox(wide + 0.24, 0.09, 0.22, [x, WINDOW_LOW - 0.04, 0.05]), 0.8);
    add("concrete", bevelBox(wide + 0.3, 0.1, 0.42, [x, WINDOW_HIGH + 0.2, 0.12]), 0.72);
  }
  for (let i = 0; i <= windows; i++) {
    add("wallWhite", paint(box(0.24, LEDGE - BAND_TOP, 0.09, [Math.max(-half + 0.12, Math.min(half - 0.12, -half + i * spacing)), (LEDGE + BAND_TOP) / 2, 0.04]), grime), 0.95);
  }

  add("concrete", bevelBox(length + 0.1, 0.16, 0.55, [0, LEDGE + 0.08, 0.08], 0.03), 0.85);
  for (const g of wall(-half, half, LEDGE + 0.16, PARAPET, [])) add("wallWhite", g);
  add("concrete", bevelBox(length + 0.06, 0.12, 0.26, [0, PARAPET + 0.05, -0.05]), 0.6);
}

function hoarding(title: string, line: string, ground: string, ink: string, seed: number) {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    const rand = random(seed);
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#e7e3d8";
    g.fillRect(0, 0, w, h * 0.2);
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.fillStyle = "#3a3a42";
    g.font = `bold ${h * 0.12}px sans-serif`;
    g.fillText(title, w * 0.04, h * 0.105, w * 0.6);
    g.fillStyle = ink;
    g.font = `bold ${h * 0.19}px sans-serif`;
    g.fillText(line, w * 0.05, h * 0.46, w * 0.66);
    g.font = `${h * 0.11}px sans-serif`;
    g.fillText("Open every day. Near the circle.", w * 0.05, h * 0.72, w * 0.62);
    for (const [r, colour] of [[0.27, "#e8d9a0"], [0.17, "#d6813a"], [0.08, "#7c3425"]] as const) {
      g.fillStyle = colour;
      g.beginPath();
      g.arc(w * 0.84, h * 0.6, h * r, 0, Math.PI * 2);
      g.fill();
    }
    // Sun-faded streaks and seams between flex sheets.
    for (let i = 0; i < 140; i++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? "230,226,214" : "40,34,28"},${rand(0.03, 0.09)})`;
      g.fillRect(rand(0, w), rand(0, h * 0.6), rand(2, 12), rand(h * 0.1, h * 0.6));
    }
    g.fillStyle = "rgba(0,0,0,0.12)";
    for (let i = 1; i < 4; i++) g.fillRect((w * i) / 4, 0, 2, h);
  };
}

function board(batch: Batch, material: Material, w: number, h: number, place: Matrix4): void {
  batch.add(material, new PlaneGeometry(w, h), 1, place);
  batch.add("metalDark", box(w, h, 0.05, [0, 0, -0.05]), 0.8, place);
  for (const sy of [-1, 1]) batch.add("metalDark", box(w + 0.12, 0.09, 0.14, [0, sy * (h / 2 + 0.04), 0]), 1, place);
  for (const sx of [-1, 1]) batch.add("metalDark", box(0.09, h, 0.14, [sx * (w / 2 + 0.04), 0, 0]), 1, place);
}

/** Roof steelwork, the two stacked hoardings, the side board and their lamps. */
function roofSteel(batch: Batch, ctx: Context): void {
  const steel = (from: Point3, to: Point3, thick = 0.09) => batch.add("metalDark", bar(from, to, thick), 0.9);
  const xs = [-5, -2.5, 0, 2.5, 5], levels = [LEDGE, 8.7, 11, 13.45, 15.5, 17.45];
  for (const x of xs) {
    for (const z of [-0.55, -2.1]) steel([x, LEDGE, z], [x, 17.5, z], 0.11);
    for (let i = 1; i < levels.length; i++) {
      steel([x, levels[i], -0.55], [x, levels[i], -2.1], 0.07);
      steel([x, levels[i - 1], -2.1], [x, levels[i], -0.55], 0.06);
    }
  }
  for (let i = 1; i < levels.length; i++) {
    for (const z of [-0.55, -2.1]) steel([-5.5, levels[i], z], [5.5, levels[i], z], 0.08);
    for (let k = 1; k < xs.length; k++) steel([xs[k - 1], levels[i - 1], -2.1], [xs[k], levels[i], -2.1], 0.05);
  }
  // Catwalk under the lower board.
  batch.add("metalDark", box(11.4, 0.06, 0.7, [0.4, 8.45, -0.25]), 0.7);
  for (let x = -5.2; x <= 6; x += 0.8) steel([x, 8.45, 0.08], [x, 9, 0.08], 0.035);
  steel([-5.3, 8.95, 0.08], [6, 8.95, 0.08], 0.04);

  board(batch, ctx.look.sign(hoarding("Kavya Family Clinic", "CARE CLOSE TO HOME", "#a9363a", "#f4ece0", 3), 1024, 406), 11.7, 4.65, matrix([0.45, 11.35, -0.3]));
  board(batch, ctx.look.sign(hoarding("Monsoon Paints", "COLOUR THAT STAYS", "#3f8a45", "#f1f0e2", 5), 1024, 390), 10.3, 3.9, matrix([0.05, 15.75, -0.32]));
  board(batch, ctx.look.sign(hoarding("Sunday Mobiles", "SALES AND REPAIR", "#2d4f86", "#e8ecf4", 8), 640, 512), 5, 4, matrix([-6.1, 10.9, -4.4], -Math.PI / 2));
  for (const z of [-2.2, -6.6]) for (const y of [8.9, 12.9]) steel([-6, y, z], [-4.8, y, z]);
  for (const z of [-2.2, -6.6]) steel([-5.9, LEDGE, z], [-5.9, 13, z]);

  const lamp = (x: number, y: number) => {
    batch.add("metalDark", tube([[x, y - 0.1, -0.45], [x, y + 0.35, -0.05], [x + 0.05, y + 0.32, 0.55]], 0.025, 8, 5));
    batch.add("metalDark", move(lathe([[0.15, 0], [0.11, 0.1], [0.03, 0.15]], 10), [x + 0.05, y + 0.2, 0.55], 0, 0.5));
    batch.add("lampWarm", move(lathe([[0, 0], [0.09, 0.02]], 8), [x + 0.05, y + 0.22, 0.56], 0, 0.5));
  };
  for (const x of [-3.9, 0.2, 4.2]) lamp(x, 17.65);
  lamp(6.1, 13.45);
}

/** Black sign box with a red frame, high on the face towards the circle. */
function signBox(batch: Batch, place: Matrix4): void {
  const add = (name: SurfaceName, g: BufferGeometry, tint: Tint = 1) => batch.add(name, g, tint, place);
  add("metalDark", bevelBox(2.3, 2.1, 0.4, [0, 6.25, 0.42], 0.03), 0.35);
  for (const sy of [-1, 1]) add("trimRed", bevelBox(2.48, 0.14, 0.46, [0, 6.25 + sy * 1.08, 0.44]));
  for (const sx of [-1, 1]) add("trimRed", bevelBox(0.14, 2.1, 0.46, [sx * 1.17, 6.25, 0.44]));
  for (const x of [-0.8, 0.8]) add("metalDark", box(0.09, 0.09, 0.5, [x, 5.4, 0.1]));
}

function services(batch: Batch, rand: Rand): void {
  // Drain pipes with brackets and the damp they leave.
  for (const [x, z] of [[6.32, 0.16], [-3.45, 0.16], [6.66, -9.3]]) {
    batch.add("wallGrey", tube([[x, PARAPET - 0.2, z], [x, LEDGE, z + 0.18], [x, 6, z], [x, 0.5, z], [x + 0.12, 0.25, z + 0.18]], 0.055, 26, 6), 0.65);
    for (let y = 1; y < 7; y += 1.4) batch.add("metalDark", box(0.16, 0.05, 0.14, [x, y, z - 0.04]));
  }
  // Meter boxes on the right-hand pillar and side wall.
  for (let i = 0; i < 4; i++) {
    const z = -0.9 - i * 0.02, y = 1.45 + (i % 2) * 0.45, x = 6.55, dz = -Math.floor(i / 2) * 0.36;
    batch.add("wallGrey", bevelBox(0.14, 0.38, 0.3, [x, y, z + dz + 0.75], 0.015), rand(0.45, 0.8));
    batch.add("glass", box(0.01, 0.12, 0.16, [x + 0.08, y + 0.05, z + dz + 0.75]), 0.6);
    batch.add("wire", cable([x, y + 0.2, z + dz + 0.75], [6.6, 3, -0.2], -0.1, 0.01));
  }
  // Air conditioner outdoor units.
  for (const [x, z, y] of [[6.72, -4.1, 4.2], [6.72, -11.6, 4.3], [-6.72, -8.4, 4.15]]) {
    const out = Math.sign(x);
    batch.add("wallGrey", bevelBox(0.34, 0.6, 0.85, [x, y, z], 0.03), rand(0.75, 1));
    for (let k = -2; k <= 2; k++) batch.add("metalDark", box(0.02, 0.025, 0.5, [x + out * 0.18, y + k * 0.09, z - 0.1]), 0.7);
    for (const dz of [-0.3, 0.3]) batch.add("metalDark", box(0.4, 0.05, 0.05, [x, y - 0.33, z + dz]));
    batch.add("wire", cable([x, y - 0.2, z + 0.4], [6.5 * out, 3.8, z + 1.3], 0.1, 0.015));
  }
  // Cables that nobody tidied.
  const runs: [Point3, Point3, number][] = [
    [[-3.5, 3.95, 0.2], [2.4, 4.25, 0.18], 0.22], [[-3.5, 3.9, 0.22], [6.4, 3.85, 0.2], 0.4], [[2.4, 4.25, 0.18], [6.5, 6.4, 0.2], 0.3],
    [[-3.5, 4.0, 0.2], [-6.6, 4.4, -3], 0.3], [[0.8, 4.2, 0.18], [1, 3.0, 0.2], 0.05], [[6.5, 6.6, 0.2], [6.62, 3.2, -6], 0.5],
  ];
  for (const [a, b, sag] of runs) batch.add("wire", cable(a, b, sag));
  // Water tank and stair room on the far roof.
  batch.add("metalDark", cylinder(0.75, 0.72, 1.3, 16, [3, LEDGE + 0.3, -17]), 0.7);
  batch.add("wallWhite", paint(bevelBox(4, 2.3, 3.4, [-3, LEDGE + 1.15, -22], 0.05), 0.75));
}

export function createCornerBuilding(ctx: Context): Part {
  const rand = random(23);
  const batch = new Batch();
  const chamfer = CHAMFER * Math.SQRT2;
  const right = HALF + HALF - CHAMFER;
  const front = matrix([HALF - right / 2, 0, 0]);
  const corner = matrix([-HALF + CHAMFER / 2, 0, -CHAMFER / 2], -Math.PI / 4);
  const eastLength = DETAIL_DEPTH - CHAMFER;

  facade(batch, front, right, 3, 4, rand);
  facade(batch, corner, chamfer, 1, 2, rand);
  facade(batch, matrix([-HALF, 0, -CHAMFER - eastLength / 2], -Math.PI / 2), eastLength, 4, 4, rand);
  facade(batch, matrix([HALF, 0, -DETAIL_DEPTH / 2], Math.PI / 2), DETAIL_DEPTH, 4, 5, rand);
  signBox(batch, matrix([-2.4, 0, -0.05]));

  const sign = ctx.look.sign((g, w, h) => {
    g.fillStyle = "#9d3034";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#f2e9da";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `bold ${h * 0.6}px sans-serif`;
    g.fillText("SUNDAY STORES", w / 2, h * 0.52, w * 0.92);
  }, 1024, 128);
  batch.add(sign, new PlaneGeometry(5.2, 0.62), 1, matrix([3.2, 3.32, 0.135]));

  // The long rear wing: plain, seen only at a glance.
  const rear = DEPTH - DETAIL_DEPTH;
  for (const side of [-1, 1]) {
    const place = matrix([side * HALF, 0, -DETAIL_DEPTH - rear / 2], (side * Math.PI) / 2);
    for (const g of wall(-rear / 2, rear / 2, 0, LEDGE, [])) batch.add("wallWhite", g, rand(0.85, 0.9), place);
    for (let i = 0; i < 10; i++) {
      const x = -rear / 2 + 1.6 + i * 3.25;
      for (const y of [1.6, 5.2]) batch.add("glass", box(1.4, 1.2, 0.04, [x, y + rand(-0.04, 0.04), 0.02]), rand(0.4, 0.8), place);
      batch.add("concrete", box(1.7, 0.1, 0.4, [x, 6, 0.15]), 0.7, place);
    }
    batch.add("concrete", box(rear, 0.16, 0.3, [0, LEDGE + 0.08, 0]), 0.6, place);
  }
  for (const g of wall(-HALF, HALF, 0, LEDGE, [])) batch.add("wallWhite", g, 0.8, matrix([0, 0, -DEPTH], Math.PI));

  // Roof, open at the chamfered corner.
  const y = LEDGE + 0.12;
  batch.add("concrete", quad([-HALF, y, -CHAMFER], [-HALF + CHAMFER, y, 0], [HALF, y, 0], [HALF, y, -CHAMFER]), 0.6);
  batch.add("concrete", quad([-HALF, y, -DEPTH], [-HALF, y, -CHAMFER], [HALF, y, -CHAMFER], [HALF, y, -DEPTH]), 0.55);

  roofSteel(batch, ctx);
  services(batch, rand);

  return {
    object: batch.build(ctx.look),
    colliders: [
      { center: [0, PARAPET / 2, -DEPTH / 2 - 1.5], half: [HALF, PARAPET / 2, DEPTH / 2 - 1.5] },
      { center: [1.5, PARAPET / 2, -1.5], half: [5, PARAPET / 2, 1.5] },
      { center: [-4.25, PARAPET / 2, -2.25], half: [chamfer / 2, PARAPET / 2, 1.05], yaw: -Math.PI / 4 },
    ],
  };
}
