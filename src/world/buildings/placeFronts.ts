import type { Point } from "../map/parse.ts";
import { bar, contact, cylinder, quad, random } from "../street/kit.ts";
import type { Point3, Tint } from "../street/kit.ts";
import { facade, scaleTint, wallFrame } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";
import type { Finish } from "./facades.ts";
import { interiorFor } from "./interiorArt.ts";
import { SHOP_NAMES } from "./names.ts";
import { CINEMA } from "./placeArt.ts";
import type { PlaceArt } from "./placeArt.ts";
import type { makeSignAtlas } from "./signAtlas.ts";
import type { Wall } from "./shells.ts";

type Style = "civil" | "lattice" | "coffee" | "library" | "bank" | "electronics" | "green" | "pink" | "shops";
interface FrontPlan {
  style: Style;
  paint: Point3;
  trim: Point3;
}
export const PLACE_FRONTS = new Map<number, FrontPlan>([
  [532563629, { style: "civil", paint: [1, 0.83, 0.57], trim: [0.46, 0.14, 0.063] }],
  [9720630, { style: "lattice", paint: [0.91, 0.71, 0.43], trim: [0.43, 0.20, 0.095] }],
  [884260855, { style: "coffee", paint: [1, 0.74, 0.48], trim: [0.53, 0.11, 0.068] }],
  [1130887114, { style: "bank", paint: [0.39, 0.53, 0.64], trim: [0.16, 0.28, 0.37] }],
  [1382333130, { style: "electronics", paint: [0.83, 0.76, 0.6], trim: [0.41, 0.09, 0.046] }],
  [801580975, { style: "green", paint: [0.22, 0.59, 0.31], trim: [0.11, 0.32, 0.19] }],
  [796363236, { style: "pink", paint: [0.96, 0.43, 0.47], trim: [0.61, 0.23, 0.23] }],
  [1061453047, { style: "shops", paint: [0.84, 0.58, 0.30], trim: [0.48, 0.23, 0.11] }],
  [1061453043, { style: "shops", paint: [0.86, 0.55, 0.34], trim: [0.52, 0.16, 0.09] }],
  [1061453040, { style: "bank", paint: [0.68, 0.71, 0.77], trim: [0.25, 0.34, 0.46] }],
  [9142543, { style: "shops", paint: [0.77, 0.85, 0.56], trim: [0.23, 0.42, 0.29] }],
]);
export const CINEMA_FINISH: Finish = { surface: "wallWhite", tint: [0.91, 0.66, 0.40] };

type Sign = { art: number; point?: Point };
type Atlas = ReturnType<typeof makeSignAtlas>;
type Front = ReturnType<typeof facade>;

function awning(front: Front, a: number, b: number, y: number, depth: number, colour: Point3, striped = false) {
  const strips = striped ? Math.max(4, Math.round((b - a) / 0.32)) : 1;
  for (let i = 0; i < strips; i++) {
    const l = a + (b - a) * i / strips, r = a + (b - a) * (i + 1) / strips;
    const tint = i % 2 ? [0.79, 0.67, 0.48] as Point3 : colour;
    const edge = y - depth * 0.29;
    front.add("wallWhite", quad([l, y, 0.05], [l, edge, depth], [r, edge, depth], [r, y, 0.05]), tint);
    front.add("wallGrey", quad([l, edge, depth], [l, y, 0.05], [r, y, 0.05], [r, edge, depth]), tint);
    front.face("wallWhite", l, r, edge - 0.16, edge, depth, scaleTint(tint, 0.86));
  }
  for (const x of [a + 0.10, b - 0.10]) {
    front.add("metalDark", bar([x, y - 0.56, 0.02], [x, y - depth * 0.29, depth - 0.09], 0.035));
  }
}

function opening(front: Front, a: number, b: number, y: number, top: number, tone: Tint, panels: number, transom = false, z = 0.014) {
  if (b - a < 0.35 || top - y < 0.30) return;
  const { face, solid } = front;
  face("metalDark", a - 0.035, b + 0.035, y - 0.035, top + 0.035, z - 0.008, 0.57);
  face("glass", a, b, y, top, z, (_x, h) =>
    typeof tone === "number" ? tone * (h < y + 0.05 ? 0.60 : 1.22) : scaleTint(tone, h < y + 0.05 ? 0.60 : 1.25));
  for (let i = 0; i <= panels; i++) {
    const x = a + (b - a) * i / panels;
    face("metalDark", x - 0.022, x + 0.022, y, top, z + 0.010, 1.25);
  }
  if (transom) face("metalDark", a, b, top - 0.34, top - 0.295, z + 0.012, 1.19);
  solid("concrete", b - a + 0.14, 0.065, 0.20, [(a + b) / 2, y - 0.03, z + 0.045], 0.66);
}

function balcony(front: Front, a: number, b: number, y: number, colour: Point3, laundry: boolean) {
  const { face, solid, add } = front;
  const mid = (a + b) / 2, w = b - a;
  solid("concrete", w, 0.14, 0.79, [mid, y - 0.05, 0.38], 0.79);
  face("wallWhite", a, b, y + 0.01, y + 0.27, 0.77, scaleTint(colour, 0.88));
  solid("metalDark", w, 0.053, 0.056, [mid, y + 0.89, 0.76], 1.4);
  for (let x = a + 0.10; x < b; x += 0.18) {
    face("metalDark", x - 0.013, x + 0.013, y + 0.22, y + 0.88, 0.755, 1.4);
  }
  for (const x of [a, b]) solid("metalDark", 0.042, 0.88, 0.76, [x, y + 0.44, 0.39], 0.76);
  if (!laundry || w < 1.8) return;
  add("metalDark", bar([a + 0.08, y + 1.45, 0.60], [b - 0.08, y + 1.35, 0.60], 0.017), 1.15);
  const cloths: Point3[] = [[0.81, 0.67, 0.41], [0.37, 0.18, 0.38], [0.38, 0.62, 0.77]];
  for (let i = 0; i < cloths.length; i++) {
    const x = a + w * (0.12 + i * 0.26), span = w * (i === 1 ? 0.17 : 0.21);
    const top = y + 1.44 - 0.026 * i, foot = top - (i === 1 ? 0.39 : 0.61);
    for (let j = 0; j < 3; j++) {
      const l = x + span * j / 3, r = l + span / 3;
      const a: Point3 = [l, foot + 0.025 * j, 0.64 - 0.016 * j];
      const b: Point3 = [r, foot + 0.025 * (j + 1), 0.64 - 0.016 * (j + 1)];
      const c: Point3 = [r, top - 0.012 * (j + 1), 0.602];
      const d: Point3 = [l, top - 0.012 * j, 0.602];
      add("wallWhite", quad(a, b, c, d), scaleTint(cloths[i], j % 2 ? 0.73 : 1));
      add("wallWhite", quad(d, c, b, a), scaleTint(cloths[i], 0.70));
    }
  }
}

function pot(front: Front, x: number, z: number, y = 0) {
  const { add, solid } = front;
  if (!y) add("contact", contact(0.74, 0.70, [x, 0.003, z]));
  add("wallWhite", cylinder(0.175, 0.224, 0.32, 9, [x, y, z]), [0.50, 0.21, 0.10]);
  add("metalDark", cylinder(0.206, 0.206, 0.02, 9, [x, y + 0.31, z]), 0.48);
  for (const [dx, dz, h] of [[-0.10, 0.06, 0.33], [0.15, -0.08, 0.44], [0.02, 0.12, 0.54]]) {
    add("wallWhite", bar([x, y + 0.30, z], [x + dx, y + 0.32 + h, z + dz], 0.018), [0.21, 0.43, 0.12]);
    solid("wallWhite", 0.22, 0.09, 0.14, [x + dx, y + 0.30 + h, z + dz], [0.26, 0.45, 0.16]);
  }
}

/** Use the mapped opening line, and change the massing, materials and shop fittings around it. */
export function dressPlaceFront(
  batch: GeometryBatch, wall: Wall, index: number, height: number, signs: Sign[], atlas: Atlas,
): boolean {
  const plan = PLACE_FRONTS.get(wall.buildingId);
  if (!plan && wall.buildingId !== CINEMA.osmId) return false;
  if (plan?.style === "civil" && index !== 22) return false;
  if (plan?.style === "shops" && !signs.some(sign => sign.point)) return false;
  const { width, place } = wallFrame(wall);
  const front = facade(batch, place);
  const { add, face, solid } = front;
  const art = (kind: PlaceArt, w: number, h: number, x: number, y: number, z: number) =>
    batch.add(atlas.material, atlas.placeArt(kind, w, h).translate(x, y, z), 1, place);

  if (!plan) {
    const cream = CINEMA_FINISH.tint, oxblood: Point3 = [0.48, 0.13, 0.065];
    face("wallWhite", 0, width, 0, height, 0, (_x, y) => scaleTint(cream, y < 0.3 ? 0.55 : 0.98));
    solid("wallWhite", width, 0.42, 0.18, [width / 2, height - 0.23, 0.026], oxblood);
    solid("wallWhite", width, 0.16, 0.24, [width / 2, 5.16, 0.03], scaleTint(cream, 0.77));
    if (index !== 0) {
      for (let x = 1.2; x < width - 1.0; x += 4.15) {
        solid("wallWhite", 0.13, height - 0.52, 0.15, [x, (height - 0.52) / 2, 0.038], scaleTint(cream, 0.77));
        face("metalDark", x + 0.34, Math.min(x + 2.65, width - 0.3), 6.77, 7.03, 0.014, 0.88);
      }
      return true;
    }
    const mid = width / 2;
    solid("wallWhite", width - 0.34, 0.29, 1.85, [mid, 3.46, 0.82], oxblood);
    solid("concrete", width - 0.32, 0.10, 1.77, [mid, 3.25, 0.78], 0.75);
    solid("wallWhite", 7.6, 2.25, 0.22, [mid, 6.7, 0.058], oxblood);
    art("cinema", 5.5, 1.4, mid, 6.80, 0.177);
    for (const side of [-1, 1]) {
      solid("wallWhite", 0.42, 7.28, 0.30, [mid + side * 4.2, 3.64, 0.09], oxblood);
      for (const dx of [4.58, 4.83, 5.08]) {
        solid("wallWhite", 0.095, 2.42 - (dx - 4.58) * 2, 0.17, [mid + side * dx, 6.62, 0.09], oxblood);
      }
    }
    solid("concrete", width - 0.60, 0.15, 1.51, [mid, 0.075, 0.57], 0.67);
    solid("concrete", width - 0.95, 0.20, 1.02, [mid, 0.10, 0.31], 0.76);
    for (const x of [mid - 2.65, mid - 0.88, mid + 0.88]) {
      opening(front, x - 0.70, x + 0.70, 0.2, 2.68, [0.58, 0.46, 0.43], 2, true);
      solid("metalDark", 0.24, 0.04, 0.07, [x + 0.03, 1.16, 0.063], 2);
    }
    const ticket = mid + 2.86;
    opening(front, ticket - 0.72, ticket + 0.72, 1.05, 2.16, [0.91, 0.66, 0.33], 3);
    face("metalDark", ticket - 0.24, ticket + 0.24, 1.11, 1.28, 0.040, 0.63);
    solid("concrete", 1.65, 0.11, 0.34, [ticket, 1.02, 0.11], 0.73);
    art("tickets", 1.27, 0.36, ticket, 2.43, 0.04);
    for (const [n, kind] of (["ferry", "sunday", "rain"] as const).entries()) {
      const x = n === 2 ? width - 1.76 : 1.14 + n * 1.48;
      solid("metalDark", 1.20, 1.79, 0.095, [x, 1.68, 0.061], 1.5);
      art(kind, 1.08, 1.66, x, 1.68, 0.114);
    }
    for (const x of [mid - 4.8, mid, mid + 4.8]) {
      solid("metalDark", 0.44, 0.06, 0.18, [x, 3.15, 0.88], 1);
      batch.add(atlas.material, atlas.solid(quad([x - 0.18, 3.115, 0.81], [x + 0.18, 3.115, 0.81],
        [x + 0.18, 3.115, 0.94], [x - 0.18, 3.115, 0.94]), "#ffe3ab"), 1, place);
    }
    for (const x of [0.66, width - 0.72]) pot(front, x, 0.86, 0.15);
    return true;
  }

  const { paint, trim } = plan;
  const library = plan.style === "coffee" && index === 2;
  const style = library ? "library" : plan.style;
  const glassWall = style === "bank" || style === "electronics";
  const retail = style === "pink" || style === "green" || style === "shops";
  const publicFront = wall.facesRoad && (wall.distanceToRoad < 35 || signs.length > 0);
  const plaster: Point3 = library ? [0.87, 0.78, 0.57] : paint;
  const accent: Point3 = library ? [0.17, 0.34, 0.32] : trim;
  const floors = Math.max(1, Math.round(height / 3.4));
  const step = height / floors;
  const mid = width / 2;
  const bays = Math.max(1, Math.round(width / (style === "lattice" ? 2.1 : style === "bank" ? 1.65 : 3.25)));
  const bay = width / bays;
  const rand = random(wall.buildingId + index * 1217);
  face("wallWhite", 0, width, 0, 0.30, 0, scaleTint(accent, 0.72));
  for (let level = 0; level < floors; level++) {
    const y = level * step;
    face("wallWhite", 0, width, Math.max(0.30, y), y + step - 0.24, 0,
      (x, h) => scaleTint(plaster, (0.90 + 0.09 * x / width) * (h > y + step - 0.3 ? 0.79 : 1.03)));
    solid("wallWhite", width, 0.23, 0.19, [mid, y + step - 0.13, 0.022], level === floors - 1 ? accent : scaleTint(plaster, 0.81));
  }
  if (width < 1.55) return true;
  const at = (point: Point) => ((point.x - wall.b.x) * (wall.a.x - wall.b.x)
    + (point.z - wall.b.z) * (wall.a.z - wall.b.z)) / width;
  const boards = signs.map(sign => {
    const size = Math.min(width - 0.64, glassWall ? 6.65 : style === "civil" || style === "lattice" ? 5.9 : 4.55);
    const x = Math.min(width - size / 2 - 0.24, Math.max(size / 2 + 0.24, sign.point ? at(sign.point) : mid));
    return { ...sign, size, x };
  });
  const band = style === "civil" ? 2.55 : 2.98;
  for (const { art, x, size } of boards) {
    const h = style === "electronics" ? 0.84 : 0.61;
    solid("wallWhite", size + 0.12, h + 0.10, 0.09, [x, band, 0.09], accent);
    batch.add(atlas.material, atlas.board(art, size, h).translate(x, band, 0.143), 1, place);
  }

  if (style === "lattice" && publicFront) {
    for (let level = 1; level < floors; level++) {
      const bottom = level * step + 0.42;
      opening(front, 0.40, width - 0.40, bottom, bottom + 2.37, [0.33, 0.42, 0.40], 3);
      const columns = Math.max(4, Math.round((width - 0.78) / 0.39));
      for (let k = 0; k <= columns; k++) {
        const x = 0.39 + (width - 0.78) * k / columns;
        solid("wallWhite", 0.084, 2.38, 0.22, [x, bottom + 1.19, 0.16], scaleTint(plaster, k % 3 ? 0.81 : 1.0));
      }
      for (let k = 0; k <= 6; k++) solid("wallWhite", width - 0.72, 0.084, 0.22,
        [mid, bottom + 2.36 * k / 6, 0.17], scaleTint(plaster, 0.83));
    }
  }
  for (let floor = 1; floor < floors; floor++) {
    if (style === "lattice" && publicFront) continue;
    const y = floor * step, top = y + step;
    for (let i = 0; i < bays; i++) {
      const a = i * bay, b = a + bay, x = (a + b) / 2;
      if (style === "bank" || style === "electronics") {
        if (!publicFront && i % 2) continue;
        const margin = style === "bank" ? 0.062 : 0.22;
        opening(front, a + margin, b - margin, y + 0.27, top - 0.42,
          [rand(0.52, 0.95), rand(1.35, 1.69), rand(2.0, 2.60)], style === "bank" ? 1 : 2, style === "bank");
        if (style === "bank") face("wallWhite", a + margin, b - margin, y + 0.28, y + 0.70, 0.03, [0.26, 0.43, 0.58]);
        if (style === "bank" && i % 5 === 0) solid("wallWhite", 0.095, step - 0.32, 0.19, [a + margin, y + step * 0.48, 0.035], accent);
        continue;
      }
      const hasBalcony = publicFront && retail && bay > 2 && (style === "pink" ? (i + floor) % 3 !== 0 : (2 * i + floor) % 3 === 1);
      const sill = y + (hasBalcony ? 0.28 : style === "library" ? 1.02 : 0.91);
      const gap = style === "library" ? 0.34 : i % 3 === 0 && retail ? 0.71 : 0.48;
      const high = top - (i % 3 === 0 && retail ? 0.77 : 0.63);
      const tone: Point3 = style === "coffee" ? [1.47, 1.03, 0.70] : [0.77, 0.99, 1.18];
      opening(front, a + gap, b - gap, sill, high, scaleTint(tone, rand(0.62, 1.37)), style === "library" ? 4 : i % 2 + 2, true);
      if (style === "coffee" && bay > 2) {
        face("wallWhite", a + gap, b - gap, sill + 0.12, sill + 0.65, 0.038, scaleTint(accent, 0.68));
        solid("wallWhite", b - a - gap, 0.15, 0.44, [x, high + 0.10, 0.12], accent);
      }
      if (style === "civil") {
        solid("wallWhite", 0.23, step - 0.21, 0.20, [a + 0.13, y + step / 2, 0.05], scaleTint(plaster, 0.80));
        solid("wallWhite", b - a - 0.47, 0.16, 0.30, [x, high + 0.10, 0.09], accent);
      }
      if (hasBalcony) balcony(front, a + 0.19, b - 0.19, y + 0.25, plaster, (i + floor) % 2 === 0);
      else if (publicFront && retail) {
        solid("concrete", b - a - 0.64, 0.095, 0.46, [x, high + 0.10, 0.19], 0.75);
        if ((i + floor) % 3 === 1) {
          const edge = i % 2 ? a + gap : b - gap;
          face("wallWhite", edge - 0.21, edge + 0.21, sill, high, 0.04, scaleTint(accent, 0.72));
        }
      }
    }
  }

  const entry = boards[0]?.x ?? mid;
  if (retail || style === "coffee" || style === "library" || glassWall) {
    for (let i = 0; i < bays; i++) {
      const a = i * bay + 0.16, b = (i + 1) * bay - 0.16, x = (a + b) / 2;
      const sign = boards.find(board => board.point && board.x >= i * bay && board.x <= (i + 1) * bay);
      if (b - a < 0.6) continue;
      if (retail && sign) {
        solid("metalDark", b - a + 0.10, 2.35, 0.07, [x, 1.365, 0.043], 0.74);
        batch.add(atlas.material, atlas.room(interiorFor(SHOP_NAMES[sign.art].category), b - a, 2.28)
          .translate(x, 1.34, 0.081), 0.91, place);
        for (const u of [a, x, b]) face("metalDark", u - 0.022, u + 0.022, 0.20, 2.52, 0.087, 1.20);
      } else if (retail && (i % 3 === 1 || !publicFront)) {
        const colours: Point3[] = [[0.75, 0.87, 1.22], [1.29, 0.70, 0.40], [0.57, 0.93, 0.82]];
        face("shutter", a, b, 0.23, 2.55, 0.016, colours[(index + i) % 3]);
        solid("metalDark", b - a, 0.092, 0.095, [x, 0.24, 0.06], 1.0);
      } else {
        const isDoor = Math.abs(x - entry) <= bay * 0.56;
        const low = isDoor || glassWall ? 0.21 : 0.7;
        opening(front, a, b, low, 2.54, glassWall ? [0.81, 1.53, 2.30] : [1.55, 1.06, 0.59], glassWall ? 2 : 3, true);
        if (publicFront && !isDoor && (style === "coffee" || style === "library" || style === "electronics")) {
          const displayWidth = b - a - 0.11, displayHeight = 2.40 - low;
          const y = low + displayHeight / 2;
          const display = style === "coffee" ? atlas.room("cafe", displayWidth, displayHeight)
            : atlas.placeArt(style === "library" ? "library" : "showroom", displayWidth, displayHeight);
          batch.add(atlas.material, display.translate(x, y, 0.028), style === "electronics" ? 0.74 : 0.67, place);
          for (const dx of [-0.34, 0.34]) face("metalDark", x + dx - 0.026, x + dx + 0.026, low, 2.43, 0.039, 1.6);
        }
        if (style === "library" && !isDoor) {
          for (let k = 0; k < 5; k++) face("metalDark", a + 0.13, b - 0.13, 0.84 + k * 0.29, 0.866 + k * 0.29, 0.039, 1.45);
        }
      }
      if (publicFront && retail && wall.distanceToRoad >= 0.55 && (i % 2 === 0 || sign)) awning(front, a, b, 2.66, 0.62 + rand(0.02, 0.33), accent, i % 3 !== 2);
    }
  } else {
    const half = Math.min(1.34, width * 0.18);
    opening(front, entry - half, entry + half, 0.23, 2.14, [0.67, 0.87, 1.01], 3, true);
    if (style === "civil") {
      const pier = Math.min(width * 0.12, 1.0);
      for (const x of [entry - half - 0.55, entry + half + 0.55]) {
        solid("wallWhite", pier, 2.47, 0.62, [x, 1.235, 0.34], plaster);
        solid("wallWhite", pier + 0.16, 0.35, 0.68, [x, 0.18, 0.34], accent);
      }
      solid("wallWhite", Math.min(width - 0.3, 5.9), 0.23, 1.15, [entry, 3.02, 0.34], accent);
    } else if (publicFront && width > 3.7) {
      solid("wallWhite", width - 0.39, 0.22, 0.68, [mid, 3.43, 0.19], accent);
    }
  }
  if (publicFront && style === "coffee" && width > 4) awning(front, 0.28, width - 0.28, 2.66, 0.60, accent, true);
  if (publicFront && width > 3.7 && wall.distanceToRoad > 1.7) {
    const lip = style === "civil" ? 1.08 : style === "coffee" ? 0.84 : 0.49;
    solid("concrete", width - 0.32, 0.16, lip, [mid, 0.08, lip / 2 - 0.02], 0.71);
    if (boards.length || retail) {
      const x = Math.min(width - 0.39, Math.max(0.38, entry + (entry < mid ? -1.49 : 1.49)));
      pot(front, x, 0.63, 0.03);
      if (style === "library" || style === "civil") {
        const bench = Math.min(width - 1.0, 1.60);
        const placeX = entry > mid ? width * 0.22 : width * 0.79;
        solid("wallWhite", bench, 0.095, 0.35, [placeX, 0.43, 0.55], accent);
        for (const offset of [-0.60, 0.60]) solid("metalDark", 0.055, 0.4, 0.28, [placeX + offset, 0.23, 0.55], 1.05);
        add("contact", contact(bench + 0.4, 0.75, [placeX, 0.003, 0.55]));
      }
    }
  }
  return true;
}
