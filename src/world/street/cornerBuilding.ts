import { openShop } from "./openShop.ts";
import { LatheGeometry, PlaneGeometry, Vector2 } from "three/webgpu";
import type { BufferGeometry, Material, Matrix4 } from "three/webgpu";
import type { Context, Part, SurfaceName } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, cable, cylinder, lathe, matrix, move, paint, quad, random, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { building, PAVEMENT } from "./placements.ts";
import { CORNER_SHOP } from "../buildings/names.ts";
import { CORNER_SIGN } from "../buildings/signAtlas.ts";
import type { makeSignAtlas } from "../buildings/signAtlas.ts";
import { addShopInterior } from "../buildings/storefront.ts";
import { hoarding } from "./signs.ts";

const SHUTTER_TOP = 2.85;
const BAND_TOP = 3.75;
const WINDOW_LOW = 4.55;
const WINDOW_HIGH = 5.95;
const LEDGE = 6.9;
const PARAPET = 7.95;
const HALF = 6.5;
/** The rounded corner towards the circle. */
const CURVE = 3.5;
const CURVE_X = HALF - CURVE;
const DETAIL_DEPTH = 15;
const SIDE_BAYS = 4;
const BAKERY_BAY = 2;
const DEPTH = 48;

type Rand = ReturnType<typeof random>;

/** Dirt with a cause: splash at the base, streaks under the band and ledge, black algae on the parapet. */
function grime(x: number, y: number, _z = 0, sills: number[][] = []): Tint {
  const streak = 0.5 + 0.5 * Math.sin(x * 5.3) * Math.sin(x * 1.7 + 2);
  let k = 1;
  if (y < 0.7) k = 0.55 + 0.6 * y;
  else if (y > PARAPET - 0.45) k = 0.55 + 0.25 * streak;
  else if (y > LEDGE - 0.9 && y < LEDGE) k = 1 - 0.5 * streak * (1 - (LEDGE - y) / 0.9);
  else if (y > BAND_TOP && y < BAND_TOP + 0.55) k = 0.72 + 0.4 * (y - BAND_TOP) + 0.08 * streak;
  // Rain runs off the ends and front of each sill and leaves a dark beard below it.
  for (const [a, b, low] of sills) {
    const under = low - y;
    if (under > -0.01 && under < 0.65 && x > a - 0.2 && x < b + 0.2) k *= 1 - 0.4 * (1 - under / 0.65) * (0.6 + 0.4 * streak);
  }
  return [k, k * 0.99, k * 0.95];
}

/** Flat wall from y0 to y1 with rectangular openings, cut into small cells so grime can vary. */
function wall(x0: number, x1: number, y0: number, y1: number, holes: [number, number, number, number][]): BufferGeometry[] {
  const cuts = (a: number, b: number, extra: number[], size: number) => {
    const all = [a, b, ...extra.filter((v) => v > a && v < b)];
    for (let v = a + size; v < b; v += size) all.push(v);
    return [...new Set(all.map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
  };
  const xs = cuts(x0, x1, holes.flatMap((h) => [h[0], h[1]]), 0.5);
  const ys = cuts(y0, y1, holes.flatMap((h) => [h[2], h[3]]), 0.3);
  const out: BufferGeometry[] = [];
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) {
    const cx = (xs[i - 1] + xs[i]) / 2, cy = (ys[j - 1] + ys[j]) / 2;
    if (holes.some(([a, b, c, d]) => cx > a && cx < b && cy > c && cy < d)) continue;
    out.push(paint(quad([xs[i - 1], ys[j - 1], 0], [xs[i], ys[j - 1], 0], [xs[i], ys[j], 0], [xs[i - 1], ys[j], 0]), (x, y, z) => grime(x, y, z, holes)));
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

interface Face {
  /** A facet of the round corner: its band, ledges and coping are turned in one piece elsewhere. */
  curved?: boolean;
  /** Which bay has no shutter, because the tea stall stands in it. */
  open?: number;
  shop?: number;
}

/** One street face, `length` long and centred on x = 0, front towards +Z. */
function facade(batch: Batch, place: Matrix4, length: number, bays: number, windows: number, rand: Rand, face: Face = {}): void {
  const add = (name: SurfaceName, g: BufferGeometry, tint: Tint = 1) => batch.add(name, g, tint, place);
  const half = length / 2, bay = (length - 0.4) / bays;

  for (let i = 0; i <= bays; i++) {
    const x = -half + 0.2 + i * bay;
    add("wallWhite", paint(bevelBox(0.4, SHUTTER_TOP + 0.1, 0.4, [x, (SHUTTER_TOP + 0.1) / 2, -0.2], 0.035), grime), rand(0.8, 0.95));
    add("concrete", bevelBox(0.5, 0.3, 0.5, [x, PAVEMENT + 0.1, -0.2], 0.04), 0.7);
  }
  for (let i = 0; i < bays; i++) {
    const x = -half + 0.2 + (i + 0.5) * bay, w = bay - 0.4;
    if (i === face.open) continue;
    const slats = shutter(w, SHUTTER_TOP - 0.25 - PAVEMENT, rand);
    if (i === face.shop) continue;
    if (i % 3 === 1) {
      openShop(batch, place, x - w / 2, x + w / 2, PAVEMENT + 0.04, SHUTTER_TOP - 0.2, 0.34, 1);
      add("metalDark", bevelBox(w, 0.25, 0.12, [x, SHUTTER_TOP - 0.11, -0.28]), 0.8);
      continue;
    }
    for (const g of slats) add("shutter", move(g, [x, PAVEMENT + 0.04, -0.32]));
    add("metalDark", bevelBox(w, 0.25, 0.12, [x, SHUTTER_TOP - 0.11, -0.28]), 0.8);
    add("metalDark", box(w, 0.07, 0.07, [x, PAVEMENT + 0.04, -0.29]), 0.6);
    for (const sx of [-1, 1]) add("metalDark", box(0.07, SHUTTER_TOP - PAVEMENT, 0.09, [x + sx * (w / 2 - 0.02), (SHUTTER_TOP + PAVEMENT) / 2, -0.27]), 0.7);
    for (const sx of [-1, 1]) add("metalDark", box(0.09, 0.09, 0.05, [x + sx * w * 0.3, PAVEMENT + 0.2, -0.26]), 0.5);
  }
  add("concrete", box(length, PAVEMENT + 0.06, 0.4, [0, (PAVEMENT + 0.06) / 2, -0.45]), 0.55);
  add("wallWhite", box(length, 0.15, 0.4, [0, SHUTTER_TOP + 0.05, -0.2]), 0.5);

  // Red shop band, proud of the wall, under a deep ledge.
  if (!face.curved) {
    add("trimRed", bevelBox(length, BAND_TOP - SHUTTER_TOP - 0.1, 0.2, [0, (BAND_TOP + SHUTTER_TOP + 0.1) / 2, 0.02], 0.03), 0.9);
    add("concrete", bevelBox(length, 0.14, 0.72, [0, BAND_TOP + 0.05, 0.24], 0.04), 0.75);
  }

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
    // Set deep and leaning out at the top, so it mirrors the street and not the bright sky.
    add("window", quad([a, WINDOW_LOW, -0.24], [b, WINDOW_LOW, -0.24], [b, WINDOW_HIGH, -0.13], [a, WINDOW_HIGH, -0.13]), rand(0.3, 0.7));
    for (const [y, side] of [[WINDOW_LOW, 1], [WINDOW_HIGH, -1]]) add("wallWhite", box(wide, 0.05, 0.25, [x, y + side * 0.025, -0.125]), 0.45);
    for (const ex of [a + 0.025, b - 0.025]) add("wallWhite", box(0.05, high, 0.25, [ex, midY, -0.125]), 0.5);
    for (let k = 0; k <= 4; k++) add("metalDark", box(0.055, high, 0.05, [a + (k * wide) / 4, midY, -0.07]), 0.8);
    for (let k = 1; k < 5; k++) add("metalDark", box(wide, 0.03, 0.03, [x, WINDOW_LOW + (k * high) / 5, -0.04]), 0.7);
    add("concrete", bevelBox(wide + 0.24, 0.09, 0.22, [x, WINDOW_LOW - 0.04, 0.05]), 0.8);
    // Sloped hood with a cheek at each end.
    add("concrete", move(bevelBox(wide + 0.36, 0.09, 0.58, [0, 0, 0], 0.025), [x, WINDOW_HIGH + 0.17, 0.25], 0, 0.3), rand(0.6, 0.75));
    for (const sx of [-1, 1]) add("concrete", box(0.07, 0.26, 0.24, [x + sx * (wide / 2 + 0.13), WINDOW_HIGH + 0.04, 0.12]), 0.6);
  }
  for (let i = 0; i <= windows; i++) {
    add("wallWhite", paint(box(0.24, LEDGE - BAND_TOP, 0.09, [Math.max(-half + 0.12, Math.min(half - 0.12, -half + i * spacing)), (LEDGE + BAND_TOP) / 2, 0.04]), grime), 0.95);
  }

  if (!face.curved) add("concrete", bevelBox(length + 0.1, 0.16, 0.55, [0, LEDGE + 0.08, 0.08], 0.03), 0.85);
  // Parapet in uneven runs, with bites out of its top and lost coping.
  for (let x = -half; x < half - 0.01; ) {
    let end = x + rand(0.35, 1.1);
    if (end > half - 0.35) end = half;
    const bitten = rand() < 0.2;
    const top = bitten ? PARAPET - rand(0.2, 0.55) : PARAPET + rand(-0.04, 0.04);
    for (const g of wall(x, end, LEDGE + 0.16, top, [])) add("wallWhite", g);
    if (!bitten && !face.curved) add("concrete", bevelBox(end - x, 0.12, 0.26, [(x + end) / 2, top + 0.05, -0.05]), rand(0.5, 0.7));
    x = end;
  }
}

/** Band, ledges and coping turned round the corner in one sweep. */
function curvedTrim(batch: Batch): void {
  const sweep = (name: SurfaceName, profile: [number, number][], tint: number) => {
    const g = new LatheGeometry(profile.map(([out, y]) => new Vector2(CURVE + out, y)), 12, 0, Math.PI / 2);
    g.deleteAttribute("uv");
    batch.add(name, g, tint, matrix([CURVE_X, 0, -CURVE]));
  };
  const slab = (name: SurfaceName, y: number, thick: number, out: number, tint: number) =>
    sweep(name, [[-0.15, y - thick / 2], [out, y - thick / 2], [out, y + thick / 2], [-0.15, y + thick / 2]], tint);
  slab("trimRed", (BAND_TOP + SHUTTER_TOP + 0.1) / 2, BAND_TOP - SHUTTER_TOP - 0.1, 0.12, 0.9);
  slab("concrete", BAND_TOP + 0.05, 0.14, 0.6, 0.75);
  slab("concrete", LEDGE + 0.08, 0.16, 0.36, 0.85);
  slab("concrete", PARAPET + 0.05, 0.12, 0.09, 0.6);
}

interface Bay {
  /** Shop shutters below, or plain windows. */
  shops: number;
  windows: number;
  /** Window width and height upstairs. */
  size: [number, number];
  tint: Tint;
  /** Top of its parapet. */
  top: number;
  band?: SurfaceName;
  /** A tin awning over the shops. */
  awning?: boolean;
}

const BAYS: Bay[] = [
  { shops: 2, windows: 3, size: [1.5, 1.35], tint: [0.9, 0.87, 0.78], top: 7.75, band: "trimRed", awning: true },
  { shops: 3, windows: 2, size: [2.3, 1.2], tint: [0.7, 0.78, 0.76], top: 7.2 },
  { shops: 0, windows: 4, size: [0.95, 1.5], tint: [0.88, 0.76, 0.58], top: 8.05, band: "concrete" },
  { shops: 2, windows: 2, size: [1.7, 1.3], tint: [0.78, 0.77, 0.74], top: 7.4, awning: true },
];

/** One bay of the rear wing, front towards +Z. */
function rearBay(batch: Batch, place: Matrix4, length: number, bay: Bay, rand: Rand): void {
  const add = (name: SurfaceName, g: BufferGeometry, tint: Tint = 1) => batch.add(name, g, tint, place);
  const half = length / 2, holes: [number, number, number, number][] = [];
  const row = (count: number, w: number, low: number, high: number) => {
    for (let i = 0; i < count; i++) {
      const x = -half + ((i + 0.5) * length) / count;
      holes.push([x - w / 2, x + w / 2, low, high]);
    }
  };
  row(bay.windows, bay.size[0], 4.6, 4.6 + bay.size[1]);
  const upstairs = holes.length;
  if (bay.shops) row(bay.shops, length / bay.shops - 0.55, 0, 2.7);
  else row(3, 1.1, 1.1, 2.3);
  const [r, g, b] = bay.tint as [number, number, number];
  for (const part of wall(-half, half, 0, bay.top, holes)) add("wallWhite", part, [r, g, b]);
  holes.forEach(([a, c, low, high], i) => {
    const x = (a + c) / 2, w = c - a;
    if (bay.shops && i >= upstairs) {
      // Wider than its opening, so no slanted look slips past the edge.
      const slats = shutter(w + 0.5, high - 0.06, rand);
      if ((i - upstairs) % 2 === 0) openShop(batch, place, a, c, 0.1, high, 0.2, 1);
      else for (const part of slats) add("shutter", move(part, [x, 0.1, -0.2]));
      add("metalDark", box(w, 0.2, 0.1, [x, high - 0.08, -0.12]), 0.8);
      return;
    }
    add("window", quad([a - 0.2, low - 0.1, -0.2], [c + 0.2, low - 0.1, -0.2], [c + 0.2, high + 0.1, -0.13], [a - 0.2, high + 0.1, -0.13]), rand(0.3, 0.7));
    for (const y of [low, high]) add("concrete", box(w + 0.1, 0.08, 0.26, [x, y, -0.1]), 0.6);
    const bars = Math.max(2, Math.round(w / 0.45));
    for (let k = 0; k <= bars; k++) add("metalDark", box(0.05, high - low, 0.05, [a + (k * w) / bars, (low + high) / 2, -0.07]), 0.8);
    add("concrete", box(w + 0.4, 0.1, 0.45, [x, high + 0.18, 0.18]), 0.7);
  });
  // Pilasters where one bay ends, a floor band and a coping.
  for (const sx of [-1, 1]) add("wallWhite", paint(box(0.28, bay.top, 0.14, [sx * (half - 0.14), bay.top / 2, 0.05]), grime), [r * 0.9, g * 0.9, b * 0.9]);
  add(bay.band ?? "concrete", box(length - 0.3, bay.band === "trimRed" ? 0.6 : 0.22, 0.16, [0, 3.4, 0.05]), 0.85);
  add("concrete", box(length, 0.12, 0.3, [0, bay.top + 0.05, -0.05]), 0.6);
  if (bay.awning) {
    add("shutter", quad([-half + 0.3, 2.82, 1.15], [half - 0.3, 2.82, 1.15], [half - 0.3, 3.2, 0.06], [-half + 0.3, 3.2, 0.06]), 1.2);
    add("metalDark", quad([half - 0.3, 2.8, 1.15], [-half + 0.3, 2.8, 1.15], [-half + 0.3, 3.18, 0.06], [half - 0.3, 3.18, 0.06]), 0.6);
    for (const x of [-half + 0.4, 0, half - 0.4]) add("metalDark", bar([x, 2.45, 0.05], [x, 2.84, 1.1], 0.04));
  }
}

function board(batch: Batch, material: Material, w: number, h: number, place: Matrix4): void {
  batch.add(material, new PlaneGeometry(w, h), 1, place);
  batch.add("metalDark", box(w, h, 0.05, [0, 0, -0.05]), 0.8, place);
  for (const sy of [-1, 1]) batch.add("metalDark", box(w + 0.12, 0.09, 0.14, [0, sy * (h / 2 + 0.04), 0]), 1, place);
  for (const sx of [-1, 1]) batch.add("metalDark", box(0.09, h, 0.14, [sx * (w / 2 + 0.04), 0, 0]), 1, place);
}

/** Where the hoarding frame stands on the roof, turned towards the circle. */
export const HOARDING = { x: 1.8, z: -3.8, yaw: (32 * Math.PI) / 180 };

/** Roof steelwork, the two stacked hoardings, the board behind them and their lamps. */
function roofSteel(batch: Batch, ctx: Context): void {
  const turned = matrix([HOARDING.x, 0, HOARDING.z], HOARDING.yaw);
  const add = (name: SurfaceName, g: BufferGeometry, tint: Tint = 1) => batch.add(name, g, tint, turned);
  const steel = (from: Point3, to: Point3, thick = 0.09) => add("metalDark", bar(from, to, thick), 0.9);
  const xs = [-6, -3, 0, 3, 6], levels = [LEDGE, 8.55, 11.8, 15.2, 18, 20.6];
  for (const x of xs) {
    for (const z of [-0.25, -1.8]) steel([x, LEDGE, z], [x, 20.6, z], 0.12);
    for (let i = 1; i < levels.length; i++) {
      steel([x, levels[i], -0.25], [x, levels[i], -1.8], 0.07);
      steel([x, levels[i - 1], -1.8], [x, levels[i], -0.25], 0.06);
    }
  }
  for (let i = 1; i < levels.length; i++) {
    for (const z of [-0.25, -1.8]) steel([-7, levels[i], z], [7, levels[i], z], 0.09);
    for (let k = 1; k < xs.length; k++) steel([xs[k - 1], levels[i - 1], -1.8], [xs[k], levels[i], -1.8], 0.06);
  }
  // Catwalk under the lower board.
  add("metalDark", box(15.4, 0.07, 0.8, [0, 8.4, 0.05]), 0.7);
  for (let x = -7.5; x <= 7.6; x += 0.94) steel([x, 8.4, 0.42], [x, 9, 0.42], 0.035);
  steel([-7.6, 8.98, 0.42], [7.6, 8.98, 0.42], 0.04);

  const red = hoarding("Kavya Family Clinic", "Care close to home, open all week", "#a34a42", [
    { x: 0.93, y: 0.62, r: 0.33, colour: "#d9c3a8" }, { x: 0.86, y: 0.42, r: 0.22, colour: "#d9c3a8" }, { x: 0.9, y: 0.82, r: 0.27, colour: "#d4b296" },
  ], 3);
  const green = hoarding("Monsoon Paints", "Walls that laugh at the rain", "#4d7c48", [
    { x: 0.68, y: 0.44, r: 0.25, colour: "#c4b23c" }, { x: 0.85, y: 0.46, r: 0.27, colour: "#bd7a32" },
  ], 5);
  board(batch, ctx.look.sign(red, 1024, 410), 15.8, 6.3, matrix([0, 12.0, 0]).premultiply(turned));
  board(batch, ctx.look.sign(green, 1024, 390), 13.9, 5.3, matrix([0, 18.05, 0]).premultiply(turned));
  // An older board on the east side, half hidden behind.
  board(batch, ctx.look.sign(hoarding("Sunday Mobiles", "Sales and service", "#3d527c", [], 8), 512, 512), 5, 4.8, matrix([-6.4, 11.4, -5.6]));
  for (const x of [-8.2, -4.6]) {
    for (const y of [9.6, 13.2]) batch.add("metalDark", bar([x, y, -5.7], [x + 1.8, y, -7], 0.08), 0.9);
    batch.add("metalDark", bar([x, 9, -5.7], [-6.2, LEDGE, -6.5], 0.1), 0.9);
  }

  const lamp = (x: number, y: number) => {
    add("metalDark", tube([[x, y - 0.1, -0.45], [x, y + 0.35, -0.05], [x + 0.05, y + 0.32, 0.65]], 0.028, 8, 5));
    add("metalDark", move(lathe([[0.17, 0], [0.12, 0.11], [0.03, 0.17]], 10), [x + 0.05, y + 0.19, 0.65], 0, 0.5));
    add("lampWarm", move(lathe([[0, 0], [0.1, 0.02]], 8), [x + 0.05, y + 0.21, 0.66], 0, 0.5));
  };
  for (const x of [-5.2, 0.2, 5.6]) lamp(x, 20.75);
  lamp(8, 15.1);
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
  for (const [x, z] of [[CURVE_X, 0.16], [-3.27, 0.16], [-6.35, 0.16], [6.66, -3.7], [6.66, -9.3]]) {
    batch.add("wallGrey", tube([[x, PARAPET - 0.2, z], [x, LEDGE, z + 0.18], [x, 6, z], [x, 0.5, z], [x + 0.12, 0.25, z + 0.18]], 0.07, 26, 6), rand(0.5, 0.75));
    for (let y = 1; y < 7; y += 1.4) batch.add("metalDark", box(0.16, 0.05, 0.14, [x, y, z - 0.04]));
  }
  // Meter boxes on the right-hand pillar and side wall.
  for (let i = 0; i < 4; i++) {
    const z = -5.2 - i * 0.02, y = 1.45 + (i % 2) * 0.45, x = 6.55, dz = -Math.floor(i / 2) * 0.36;
    batch.add("wallGrey", bevelBox(0.14, 0.38, 0.3, [x, y, z + dz + 0.75], 0.015), rand(0.45, 0.8));
    batch.add("metalDark", box(0.01, 0.12, 0.16, [x + 0.08, y + 0.05, z + dz + 0.75]), 0.6);
    batch.add("wire", cable([x, y + 0.2, z + dz + 0.75], [6.6, 3, -3.6], -0.1, 0.01));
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
    [[-6.3, 4.4, 0.05], [-1, 4.4, 0.05], 0.22], [[-3.3, 4.3, 0.05], [3, 4.4, 0.05], 0.25], [[-1, 4.4, 0.05], [3, 6.4, 0.1], 0.3],
    [[-6.3, 4.4, 0.05], [-6.6, 4.4, -3], 0.05], [[6.6, 6.6, -3.6], [6.62, 3.9, -9], 0.5],
  ];
  for (const [a, b, sag] of runs) batch.add("wire", cable(a, b, sag));
  // Water tank and stair room on the far roof.
  batch.add("metalDark", cylinder(0.75, 0.72, 1.3, 16, [3, LEDGE + 0.3, -17]), 0.7);
  batch.add("wallWhite", paint(bevelBox(4, 2.3, 3.4, [-3, LEDGE + 1.15, -22], 0.05), 0.75));
}

/** Batched in world space with the other storefronts. The next bay remains open by the tea stall. */
export function addCornerShop(batch: Batch, atlas: ReturnType<typeof makeSignAtlas>) {
  const world = matrix([building.x, 0, building.z], building.yaw);
  const [x, y, z] = CORNER_SHOP.local;
  const board = matrix([x, y, z], -Math.PI / 2).premultiply(world);
  batch.add(atlas.material, atlas.board(CORNER_SIGN, 3.05, 0.66), 1, board);
  const bay = matrix([-HALF, 0, z], -Math.PI / 2).premultiply(world);
  addShopInterior(batch, atlas, bay, "bakery", 0, (DETAIL_DEPTH - 0.4) / SIDE_BAYS - 0.4,
    PAVEMENT + 0.04, SHUTTER_TOP - 0.025, 1.65);
}

export function createCornerBuilding(ctx: Context): Part {
  const rand = random(23);
  const batch = new Batch();
  const straight = HALF + CURVE_X;
  const eastLength = DETAIL_DEPTH, westLength = DETAIL_DEPTH - CURVE;

  facade(batch, matrix([CURVE_X - straight / 2, 0, 0]), straight, 3, 4, rand, { open: 0 });
  const step = Math.PI / 6, reach = CURVE * Math.cos(step / 2), chord = 2 * CURVE * Math.sin(step / 2);
  for (let i = 0; i < 3; i++) {
    const a = (i + 0.5) * step;
    facade(batch, matrix([CURVE_X + Math.sin(a) * reach, 0, -CURVE + Math.cos(a) * reach], a), chord, 1, 1, rand, { curved: true });
  }
  curvedTrim(batch);
  facade(batch, matrix([-HALF, 0, -eastLength / 2], -Math.PI / 2), eastLength, SIDE_BAYS, 5, rand, { open: 3, shop: BAKERY_BAY });
  facade(batch, matrix([HALF, 0, -CURVE - westLength / 2], Math.PI / 2), westLength, 4, 4, rand);
  signBox(batch, matrix([-3.9, 0, -0.05]));

  // The long rear wing, in four bays built and kept up by different people.
  const rear = DEPTH - DETAIL_DEPTH, wide = rear / BAYS.length;
  for (const side of [-1, 1]) for (const [i, bay] of BAYS.entries()) {
    // The same end of the wing carries the same bay on both sides.
    const place = matrix([side * HALF, 0, -DETAIL_DEPTH - (i + 0.5) * wide], (side * Math.PI) / 2);
    rearBay(batch, place, wide, bay, rand);
  }
  for (const g of wall(-HALF, HALF, 0, LEDGE, [])) batch.add("wallWhite", g, 0.8, matrix([0, 0, -DEPTH], Math.PI));

  // Roof, round at the corner.
  const y = LEDGE + 0.12;
  batch.add("concrete", quad([-HALF, y, -CURVE], [-HALF, y, 0], [CURVE_X, y, 0], [CURVE_X, y, -CURVE]), 0.6);
  for (let i = 0; i < 6; i++) {
    const at = (k: number): Point3 => [CURVE_X + Math.sin((k * Math.PI) / 12) * CURVE, y, -CURVE + Math.cos((k * Math.PI) / 12) * CURVE];
    batch.add("concrete", quad([CURVE_X, y, -CURVE], at(i), at(i + 1), [CURVE_X, y, -CURVE]), 0.6);
  }
  batch.add("concrete", quad([-HALF, y, -DEPTH], [-HALF, y, -CURVE], [HALF, y, -CURVE], [HALF, y, -DEPTH]), 0.55);

  roofSteel(batch, ctx);
  services(batch, rand);

  const block = (x0: number, x1: number, z0: number, z1: number) => ({
    center: [(x0 + x1) / 2, PARAPET / 2, (z0 + z1) / 2] as Point3, half: [(x1 - x0) / 2, PARAPET / 2, (z1 - z0) / 2] as Point3,
  });
  return {
    object: batch.build(ctx.look),
    colliders: [
      block(-HALF, HALF, -DEPTH, -CURVE),
      block(-HALF, CURVE_X, -CURVE, 0),
      { center: [4.1, PARAPET / 2, -2.4], half: [1.55, PARAPET / 2, 1.55], yaw: Math.PI / 4 },
    ],
  };
}
