import type { Point } from "../map/parse.ts";
import { contact, cylinder, quad, random } from "../street/kit.ts";
import type { Point3, Tint } from "../street/kit.ts";
import { BOX_LEDGE, BOX_OVERHANG, BOX_POST, BOX_STEP, BOX_WALL, facade, scaleTint, wallFrame } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";
import type { Finish } from "./facades.ts";
import { interiorFor } from "./interiorArt.ts";
import { SHOP_NAMES } from "./names.ts";
import { dressSideWall, hashSeed, seededRand, weatheredPlaster, windowPaneTint } from "./paints.ts";
import type { Weathering } from "./paints.ts";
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
  [801580975, { style: "green", paint: [0.33, 0.71, 0.43], trim: [0.17, 0.39, 0.23] }],
  [796363236, { style: "pink", paint: [0.92, 0.52, 0.54], trim: [0.58, 0.23, 0.23] }],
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
  if (b - a < 0.25 || depth < 0.15) return;
  const strips = striped ? Math.min(4, Math.max(2, Math.round((b - a) / 0.55))) : 1;
  const edge = y - depth * 0.29;
  for (let i = 0; i < strips; i++) {
    const l = a + (b - a) * i / strips, r = a + (b - a) * (i + 1) / strips;
    const tint = i % 2 ? [0.79, 0.67, 0.48] as Point3 : colour;
    front.add("wallWhite", quad([l, y, 0.05], [l, edge, depth], [r, edge, depth], [r, y, 0.05]), tint);
    front.face("wallWhite", l, r, edge - 0.16, edge, depth, scaleTint(tint, 0.86));
  }
  front.add("wallGrey", quad([a, edge, depth], [a, y, 0.05], [b, y, 0.05], [b, edge, depth]), scaleTint(colour, 0.62));
  for (const x of [a + 0.10, b - 0.10]) {
    front.add("metalDark", quad([x, y - 0.56, 0.02], [x, edge, depth - 0.09], [x, edge + 0.03, depth - 0.09], [x, y - 0.53, 0.02]), 0.85);
  }
}

const OPENING_CURTAINS: readonly Point3[] = [
  [0.92, 0.84, 0.66],
  [0.84, 0.50, 0.36],
  [0.88, 0.76, 0.46],
  [0.72, 0.82, 0.74],
];

function opening(front: Front, a: number, b: number, y: number, top: number, tone: Tint, panels: number, transom = false, z = 0.014) {
  if (b - a < 0.35 || top - y < 0.30) return;
  const { face, part } = front;
  const winSeed = hashSeed(Math.round(a * 100), Math.round(y * 100), Math.round((b - a) * 100));
  const upper = y >= 2.2;
  const warm = upper && (winSeed % 4 === 0);

  // Visible light frame behind the glass panes forms the outer border and vertical mullions.
  face("wallWhite", a - 0.045, b + 0.045, y - 0.045, top + 0.045, z - 0.006, [0.84, 0.86, 0.88]);

  const paneCount = Math.max(1, panels);
  const gap = paneCount > 1 ? Math.min(0.042, (b - a) * 0.06) : 0;
  const paneW = (b - a - gap * (paneCount - 1)) / paneCount;
  const blueGlass = typeof tone !== "number" && tone[2] > tone[0] * 1.7;
  const warmTone = typeof tone !== "number" && tone[0] > tone[2] * 1.2;

  for (let i = 0; i < paneCount; i++) {
    const pa = a + i * (paneW + gap);
    const pb = pa + paneW;
    const pRand = seededRand(winSeed, i, 157);
    let paneTint: Point3;
    if (warm) {
      paneTint = windowPaneTint(winSeed, i, true);
    } else if (blueGlass) {
      paneTint = [pRand(0.60, 0.78), pRand(0.88, 1.06), pRand(1.16, 1.38)];
    } else if (warmTone && typeof tone !== "number") {
      const k = pRand(0.86, 1.06);
      paneTint = [Math.min(1.25, tone[0] * 0.80 * k), Math.min(1.06, tone[1] * 0.88 * k), Math.min(0.88, tone[2] * 0.94 * k)];
    } else {
      paneTint = windowPaneTint(winSeed, i, false);
    }
    face("window", pa, pb, y, top, z, paneTint);
  }

  if (warm && b - a > 0.45) {
    const cw = (b - a) * (0.28 + (winSeed % 3) * 0.05);
    const onLeft = (winSeed & 1) === 0;
    face("wallWhite", onLeft ? a : b - cw, onLeft ? a + cw : b, y, top, z + 0.004, OPENING_CURTAINS[winSeed % OPENING_CURTAINS.length]);
  }
  if (transom && top - y > 0.85) {
    face("wallWhite", a - 0.03, b + 0.03, top - 0.34, top - 0.295, z + 0.008, [0.80, 0.82, 0.84]);
  }
  part("concrete", b - a + 0.14, 0.065, 0.18, [(a + b) / 2, y - 0.03, z + 0.04], 0.66, BOX_LEDGE);
}

function balcony(front: Front, a: number, b: number, y: number, colour: Point3, laundry: boolean) {
  if (b - a < 0.25) return;
  const { face, part, add } = front;
  const mid = (a + b) / 2, w = b - a;
  part("concrete", w, 0.14, 0.74, [mid, y - 0.05, 0.36], 0.79, BOX_LEDGE);
  face("wallWhite", a, b, y + 0.01, y + 0.27, 0.74, scaleTint(colour, 0.88));
  part("metalDark", w, 0.05, 0.05, [mid, y + 0.88, 0.73], 1.4, BOX_LEDGE);
  for (let x = a + 0.14; x < b - 0.08; x += 0.30) {
    face("metalDark", x - 0.013, x + 0.013, y + 0.22, y + 0.88, 0.725, 1.4);
  }
  for (const x of [a, b]) {
    add("metalDark", quad([x, y + 0.22, 0], [x, y + 0.22, 0.73], [x, y + 0.88, 0.73], [x, y + 0.88, 0]), 0.85);
  }
  if (!laundry || w < 1.8) return;
  face("metalDark", a + 0.08, b - 0.08, y + 1.38, y + 1.40, 0.58, 1.15);
  const cloths: Point3[] = [[0.81, 0.67, 0.41], [0.37, 0.18, 0.38], [0.38, 0.62, 0.77]];
  for (let i = 0; i < cloths.length; i++) {
    const x = a + w * (0.14 + i * 0.26), span = w * (i === 1 ? 0.17 : 0.20);
    const top = y + 1.38 - 0.02 * i, foot = top - (i === 1 ? 0.39 : 0.56);
    add("wallWhite", quad([x, foot, 0.62], [x + span, foot, 0.62], [x + span, top, 0.58], [x, top, 0.58]), cloths[i]);
    add("wallWhite", quad([x + span, foot, 0.61], [x, foot, 0.61], [x, top, 0.57], [x + span, top, 0.57]), scaleTint(cloths[i], 0.72));
  }
}

function pot(front: Front, x: number, z: number, y = 0) {
  const { add, part } = front;
  if (!y) add("contact", contact(0.74, 0.70, [x, 0.003, z]));
  add("wallWhite", cylinder(0.175, 0.224, 0.32, 6, [x, y, z], true), [0.50, 0.21, 0.10]);
  part("wallWhite", 0.34, 0.24, 0.28, [x, y + 0.42, z], [0.24, 0.45, 0.14], BOX_STEP);
}

/** Use the mapped opening line, and change the massing, materials and shop fittings around it. */
export function dressPlaceFront(
  batch: GeometryBatch,
  wall: Wall,
  index: number,
  height: number,
  signs: Sign[],
  atlas: Atlas,
  side?: { within130: boolean; closeNeighbour: boolean },
): boolean {
  const plan = PLACE_FRONTS.get(wall.buildingId);
  if (!plan && wall.buildingId !== CINEMA.osmId) return false;
  if (plan?.style === "civil" && index !== 22) return false;
  if (plan?.style === "shops" && !signs.some(sign => sign.point)) return false;
  const { width, place } = wallFrame(wall);
  const front = facade(batch, place);
  const { add, face, solid, part } = front;
  const art = (kind: PlaceArt, w: number, h: number, x: number, y: number, z: number) =>
    batch.add(atlas.material, atlas.placeArt(kind, w, h).translate(x, y, z), 1, place);

  if (!plan) {
    const cream = CINEMA_FINISH.tint, oxblood: Point3 = [0.48, 0.13, 0.065];
    face("wallWhite", 0, width, 0, height, 0, (_x, y) => scaleTint(cream, y < 0.3 ? 0.55 : 0.98));
    part("wallWhite", width, 0.42, 0.18, [width / 2, height - 0.23, 0.026], oxblood, BOX_LEDGE);
    part("wallWhite", width, 0.16, 0.24, [width / 2, 5.16, 0.03], scaleTint(cream, 0.77), BOX_LEDGE);
    if (index !== 0) {
      if (!wall.facesRoad) return true;
      for (let x = 1.2; x < width - 1.0; x += 4.15) {
        part("wallWhite", 0.13, height - 0.52, 0.15, [x, (height - 0.52) / 2, 0.038], scaleTint(cream, 0.77), BOX_POST);
        face("metalDark", x + 0.34, Math.min(x + 2.65, width - 0.3), 6.77, 7.03, 0.014, 0.88);
      }
      return true;
    }
    const mid = width / 2;
    part("wallWhite", width - 0.34, 0.29, 1.85, [mid, 3.46, 0.82], oxblood, BOX_WALL);
    part("concrete", width - 0.32, 0.10, 1.77, [mid, 3.25, 0.78], 0.75, BOX_OVERHANG);
    part("wallWhite", 7.6, 2.25, 0.22, [mid, 6.7, 0.058], oxblood, BOX_WALL);
    art("cinema", 5.5, 1.4, mid, 6.80, 0.177);
    for (const side of [-1, 1]) {
      part("wallWhite", 0.42, 7.28, 0.30, [mid + side * 4.2, 3.64, 0.09], oxblood, BOX_POST);
      for (const dx of [4.58, 4.83, 5.08]) {
        part("wallWhite", 0.095, 2.42 - (dx - 4.58) * 2, 0.17, [mid + side * dx, 6.62, 0.09], oxblood, BOX_POST);
      }
    }
    part("concrete", width - 0.60, 0.15, 1.51, [mid, 0.075, 0.57], 0.67, BOX_STEP);
    part("concrete", width - 0.95, 0.20, 1.02, [mid, 0.10, 0.31], 0.76, BOX_STEP);
    for (const x of [mid - 2.65, mid - 0.88, mid + 0.88]) {
      opening(front, x - 0.70, x + 0.70, 0.2, 2.68, [0.58, 0.46, 0.43], 2, true);
      face("metalDark", x - 0.09, x + 0.15, 1.14, 1.18, 0.063, 2);
    }
    const ticket = mid + 2.86;
    opening(front, ticket - 0.72, ticket + 0.72, 1.05, 2.16, [0.91, 0.66, 0.33], 3);
    face("metalDark", ticket - 0.24, ticket + 0.24, 1.11, 1.28, 0.040, 0.63);
    part("concrete", 1.65, 0.11, 0.34, [ticket, 1.02, 0.11], 0.73, BOX_LEDGE);
    art("tickets", 1.27, 0.36, ticket, 2.43, 0.04);
    for (const [n, kind] of (["ferry", "sunday", "rain"] as const).entries()) {
      const x = n === 2 ? width - 1.76 : 1.14 + n * 1.48;
      part("metalDark", 1.20, 1.79, 0.095, [x, 1.68, 0.061], 1.5, BOX_WALL);
      art(kind, 1.08, 1.66, x, 1.68, 0.114);
    }
    for (const x of [mid - 4.8, mid, mid + 4.8]) {
      part("metalDark", 0.44, 0.06, 0.18, [x, 3.15, 0.88], 1, BOX_OVERHANG);
      batch.add(atlas.material, atlas.solid(quad([x - 0.18, 3.115, 0.81], [x + 0.18, 3.115, 0.81],
        [x + 0.18, 3.115, 0.94], [x - 0.18, 3.115, 0.94]), "#ffe3ab"), 1, place);
    }
    for (const x of [0.66, width - 0.72]) pot(front, x, 0.86, 0.15);
    return true;
  }

  const { paint, trim } = plan;
  const library = plan.style === "coffee" && index === 2;
  const style = library ? "library" : plan.style;
  const plaster: Point3 = library ? [0.87, 0.78, 0.57] : paint;
  const accent: Point3 = library ? [0.17, 0.34, 0.32] : trim;

  // Non-road walls on place fronts: cheap side windows within 130 m (width > 2.5 m, no close neighbour).
  const isVisibleGreen = style === "green" && (wall.facesRoad || wall.distanceToRoad < 38);
  if (!wall.facesRoad && signs.length === 0 && !isVisibleGreen) {
    const parapetH = Math.min(0.45, height * 0.12);
    if (width > 2.5 && side?.within130 && !side.closeNeighbour) {
      const pfFloors = Math.max(1, Math.round(height / 3.4));
      const pfStep = (height - parapetH) / pfFloors;
      const pfLedges: number[] = [];
      for (let l = 1; l <= pfFloors; l++) pfLedges.push(l * pfStep);
      dressSideWall(front, {
        buildingId: wall.buildingId,
        wallIndex: index,
        width,
        height,
        floors: pfFloors,
        roofBand: parapetH,
        surface: "wallWhite",
        primary: plaster,
        trim: accent,
        weather: {
          base: plaster,
          age: style === "green" ? 0.76 : 0.52,
          seed: hashSeed(wall.buildingId, index, 19),
          ledges: pfLedges,
          parapetLow: height - parapetH - 0.10,
        },
      });
      return true;
    }
    face("wallWhite", 0, width, 0, height - parapetH, 0, (_x, y) => scaleTint(plaster, y < 0.4 ? 0.72 : 0.95));
    face("wallWhite", 0, width, height - parapetH, height, 0, scaleTint(accent, 0.92));
    return true;
  }

  const glassWall = style === "bank" || style === "electronics";
  const retail = style === "pink" || style === "green" || style === "shops";
  const publicFront = (wall.facesRoad && (wall.distanceToRoad < 35 || signs.length > 0)) || isVisibleGreen;
  const floors = Math.max(1, Math.round(height / 3.4));
  const step = height / floors;
  const mid = width / 2;
  const bays = Math.max(1, Math.round(width / (style === "lattice" ? 2.1 : style === "bank" ? 1.85 : 3.25)));
  const bay = width / bays;
  const rand = random(wall.buildingId + index * 1217);

  // Weathering for the tall green block so it looks weathered and grounded rather than flat plastic.
  const ledges: number[] = [];
  for (let l = 1; l <= floors; l++) ledges.push(l * step);
  const weather: Weathering = {
    base: plaster,
    age: style === "green" ? 0.76 : 0.52,
    seed: hashSeed(wall.buildingId, index, 19),
    ledges,
    parapetLow: height - Math.min(0.48, step * 0.16),
  };

  face("wallWhite", 0, width, 0, 0.30, 0, scaleTint(accent, 0.72));
  for (let level = 0; level < floors; level++) {
    const y = level * step;
    if (style === "green") {
      weatheredPlaster(front, "wallWhite", 0, width, Math.max(0.30, y), y + step - 0.22, 0, weather, true);
    } else {
      face("wallWhite", 0, width, Math.max(0.30, y), y + step - 0.24, 0,
        (x, h) => scaleTint(plaster, (0.90 + 0.09 * x / width) * (h > y + step - 0.3 ? 0.79 : 1.03)));
    }
    part("wallWhite", width, 0.22, 0.16, [mid, y + step - 0.12, 0.02], level === floors - 1 ? accent : scaleTint(plaster, 0.78), BOX_LEDGE);
  }
  if (width < 1.55) return true;

  const at = (point: Point) => ((point.x - wall.b.x) * (wall.a.x - wall.b.x)
    + (point.z - wall.b.z) * (wall.a.z - wall.b.z)) / width;
  const boards = signs.map(sign => {
    const size = Math.min(width - 0.64, glassWall ? 6.65 : style === "civil" || style === "lattice" ? 5.9 : 4.55);
    const x = Math.min(width - size / 2 - 0.24, Math.max(size / 2 + 0.24, sign.point ? at(sign.point) : mid));
    return { ...sign, size, x };
  });
  // Scale sign band & ground height to actual storey height so measured heights never occlude OSM signs!
  const signH = style === "electronics" ? Math.min(0.76, step * 0.24) : Math.min(0.60, step * 0.20);
  const band = style === "civil" ? 2.55 : Math.min(2.96, step - signH * 0.5 - 0.14);
  const groundTop = Math.min(2.54, Math.max(1.85, band - signH * 0.5 - 0.12));
  for (const { art: signArt, x, size } of boards) {
    part("wallWhite", size + 0.12, signH + 0.10, 0.08, [x, band, 0.115], accent, BOX_WALL);
    batch.add(atlas.material, atlas.board(signArt, size, signH).translate(x, band, 0.168), 1, place);
  }

  if (style === "lattice" && publicFront) {
    for (let level = 1; level < floors; level++) {
      const bottom = level * step + step * 0.12;
      const openH = Math.min(2.37, step * 0.70);
      opening(front, 0.40, width - 0.40, bottom, bottom + openH, [0.33, 0.42, 0.40], 3);
      const columns = Math.max(4, Math.round((width - 0.78) / 0.58));
      for (let k = 0; k <= columns; k++) {
        const x = 0.39 + (width - 0.78) * k / columns;
        part("wallWhite", 0.084, openH, 0.20, [x, bottom + openH / 2, 0.15], scaleTint(plaster, k % 3 ? 0.81 : 1.0), BOX_POST);
      }
      for (let k = 0; k <= 4; k++) {
        part("wallWhite", width - 0.72, 0.08, 0.20, [mid, bottom + openH * k / 4, 0.16], scaleTint(plaster, 0.83), BOX_LEDGE);
      }
    }
  }
  for (let floor = 1; floor < floors; floor++) {
    if (style === "lattice" && publicFront) continue;
    const y = floor * step, top = y + step;

    // Continuous weathered horizontal balcony lines across the tall green block!
    if (style === "green") {
      const balDepth = 0.56;
      const railTop = y + Math.min(0.95, step * 0.30);
      const kneeTop = y + Math.min(0.38, step * 0.13);
      const headY = top - Math.min(0.46, step * 0.14);
      // Projecting floor slab + cream-sage balcony parapet line + continuous dark handrail
      part("concrete", width + 0.08, 0.14, balDepth, [mid, y + 0.05, balDepth / 2], 0.76, BOX_LEDGE);
      face("wallWhite", 0.06, width - 0.06, y + 0.12, kneeTop, balDepth, [0.52, 0.77, 0.52]);
      part("metalDark", width - 0.08, 0.045, 0.045, [mid, railTop, balDepth - 0.02], 1.25, BOX_LEDGE);
      face("metalDark", 0.06, width - 0.06, (kneeTop + railTop) / 2 - 0.015, (kneeTop + railTop) / 2 + 0.015, balDepth - 0.02, 1.15);
      // Vertical steel railing posts across the balcony
      const posts = Math.max(4, Math.min(18, Math.round(width / 0.95)));
      for (let k = 0; k <= posts; k++) {
        const px = 0.10 + ((width - 0.20) * k) / posts;
        face("metalDark", px - 0.014, px + 0.014, kneeTop, railTop, balDepth - 0.02, 1.25);
      }
      // Continuous concrete sunshade (chajja) line under the floor above
      part("concrete", width + 0.06, 0.09, 0.42, [mid, headY + 0.08, 0.19], scaleTint(accent, 1.15), BOX_LEDGE);
      // Recessed lighter-glass doors/windows behind the balcony line
      for (let i = 0; i < bays; i++) {
        const a = i * bay + 0.36, b = (i + 1) * bay - 0.36;
        if (b - a < 0.55) continue;
        const left = a + (i % 2 ? 0.16 : 0.04), right = b - (i % 2 ? 0.07 : 0.24);
        opening(front, left, right, y + 0.22, headY, [0.62, 1.01, 1.13], 2, true);
        if (publicFront && (floor + i) % 3 === 1) {
          face("wallWhite", left, left + (right - left) * 0.33, y + 0.28, headY - 0.08, 0.029, [0.23, 0.43, 0.28]);
        }
      }
      continue;
    }

    for (let i = 0; i < bays; i++) {
      const a = i * bay, b = a + bay, x = (a + b) / 2;
      if (style === "bank" || style === "electronics") {
        if (!publicFront && i % 2) continue;
        const margin = style === "bank" ? 0.062 : 0.22;
        const winLow = y + Math.min(0.28, step * 0.10);
        const winHigh = top - Math.min(0.42, step * 0.14);
        opening(front, a + margin, b - margin, winLow, winHigh,
          [rand(0.52, 0.95), rand(1.35, 1.69), rand(2.0, 2.60)], style === "bank" ? 1 : 2, style === "bank");
        if (style === "bank") face("wallWhite", a + margin, b - margin, winLow, winLow + Math.min(0.42, step * 0.14), 0.03, [0.26, 0.43, 0.58]);
        if (style === "bank" && i % 5 === 0) part("wallWhite", 0.095, step - 0.32, 0.16, [a + margin, y + step * 0.48, 0.03], accent, BOX_POST);
        continue;
      }
      const hasBalcony = publicFront && retail && bay > 2 && (style === "pink" ? (i + floor) % 3 !== 0 : (2 * i + floor) % 3 === 1);
      const sill = y + (hasBalcony ? 0.26 : style === "library" ? step * 0.30 : step * 0.27);
      const gap = style === "library" ? 0.34 : i % 3 === 0 && retail ? 0.71 : 0.48;
      const high = top - (i % 3 === 0 && retail ? step * 0.22 : step * 0.19);
      const tone: Point3 = style === "coffee" ? [1.47, 1.03, 0.70] : [0.82, 1.04, 1.22];
      opening(front, a + gap, b - gap, sill, high, scaleTint(tone, rand(0.66, 1.32)), style === "library" ? 4 : i % 2 + 2, true);
      if (style === "coffee" && bay > 2) {
        face("wallWhite", a + gap, b - gap, sill + 0.10, sill + 0.58, 0.038, scaleTint(accent, 0.68));
        part("wallWhite", b - a - gap, 0.14, 0.40, [x, high + 0.09, 0.12], accent, BOX_LEDGE);
      }
      if (style === "civil") {
        part("wallWhite", 0.23, step - 0.21, 0.18, [a + 0.13, y + step / 2, 0.05], scaleTint(plaster, 0.80), BOX_POST);
        part("wallWhite", b - a - 0.47, 0.15, 0.28, [x, high + 0.09, 0.09], accent, BOX_LEDGE);
      }
      if (hasBalcony) balcony(front, a + 0.19, b - 0.19, y + 0.24, plaster, (i + floor) % 2 === 0);
      else if (publicFront && retail) {
        part("concrete", b - a - 0.64, 0.09, 0.42, [x, high + 0.09, 0.18], 0.75, BOX_LEDGE);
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
        part("metalDark", b - a + 0.10, groundTop - 0.18, 0.07, [x, (groundTop + 0.20) / 2, 0.043], 0.74, BOX_WALL);
        batch.add(atlas.material, atlas.room(interiorFor(SHOP_NAMES[sign.art].category), b - a, groundTop - 0.24)
          .translate(x, (groundTop + 0.20) / 2, 0.081), 0.91, place);
        for (const u of [a, x, b]) face("metalDark", u - 0.022, u + 0.022, 0.20, groundTop, 0.087, 1.20);
      } else if (retail && (i % 3 === 1 || !publicFront)) {
        const colours: Point3[] = [[0.75, 0.87, 1.22], [1.29, 0.70, 0.40], [0.57, 0.93, 0.82]];
        face("shutter", a, b, 0.23, groundTop, 0.016, colours[(index + i) % 3]);
        part("metalDark", b - a, 0.08, 0.08, [x, 0.24, 0.05], 1.0, BOX_LEDGE);
      } else {
        const isDoor = Math.abs(x - entry) <= bay * 0.56;
        const low = isDoor || glassWall ? 0.21 : 0.7;
        opening(front, a, b, low, groundTop, glassWall ? [0.81, 1.53, 2.30] : [1.55, 1.06, 0.59], glassWall ? 2 : 3, true);
        if (publicFront && !isDoor && (style === "coffee" || style === "library" || style === "electronics")) {
          const displayWidth = b - a - 0.11, displayHeight = Math.max(0.4, groundTop - 0.14 - low);
          const y = low + displayHeight / 2;
          const display = style === "coffee" ? atlas.room("cafe", displayWidth, displayHeight)
            : atlas.placeArt(style === "library" ? "library" : "showroom", displayWidth, displayHeight);
          batch.add(atlas.material, display.translate(x, y, 0.028), style === "electronics" ? 0.74 : 0.67, place);
          for (const dx of [-0.34, 0.34]) face("metalDark", x + dx - 0.026, x + dx + 0.026, low, groundTop - 0.11, 0.039, 1.6);
        }
        if (style === "library" && !isDoor) {
          for (let k = 0; k < 4; k++) face("metalDark", a + 0.13, b - 0.13, 0.84 + k * 0.32, 0.866 + k * 0.32, 0.039, 1.45);
        }
      }
      // Keep awnings clear of real OSM sign sightlines when storey is low
      const awningY = Math.min(2.62, groundTop + 0.06);
      const safeAwning = !sign || (band - signH * 0.5 >= awningY + 0.12 && step >= 3.15);
      if (publicFront && retail && safeAwning && wall.distanceToRoad >= 0.55 && (i % 2 === 0 || sign)) {
        awning(front, a, b, awningY, 0.62 + rand(0.02, 0.30), accent, i % 3 !== 2);
      }
    }
  } else {
    const half = Math.min(1.34, width * 0.18);
    opening(front, entry - half, entry + half, 0.23, Math.min(2.14, groundTop), [0.67, 0.87, 1.01], 3, true);
    if (style === "civil") {
      const pier = Math.min(width * 0.12, 1.0);
      for (const x of [entry - half - 0.55, entry + half + 0.55]) {
        part("wallWhite", pier, 2.47, 0.62, [x, 1.235, 0.34], plaster, BOX_POST);
        part("wallWhite", pier + 0.16, 0.35, 0.68, [x, 0.18, 0.34], accent, BOX_STEP);
      }
      part("wallWhite", Math.min(width - 0.3, 5.9), 0.23, 1.15, [entry, 3.02, 0.34], accent, BOX_WALL);
    } else if (publicFront && width > 3.7 && !boards.length) {
      part("wallWhite", width - 0.39, 0.22, 0.68, [mid, Math.min(3.43, step - 0.05), 0.19], accent, BOX_LEDGE);
    }
  }
  const coffeeAwningSafe = !boards.length || (band - signH * 0.5 >= 2.50 && step >= 3.15);
  if (publicFront && style === "coffee" && width > 4 && coffeeAwningSafe) {
    awning(front, 0.28, width - 0.28, Math.min(2.60, groundTop + 0.06), 0.60, accent, true);
  }
  if (publicFront && width > 3.7 && wall.distanceToRoad > 1.7) {
    const lip = style === "civil" ? 1.08 : style === "coffee" ? 0.84 : 0.49;
    part("concrete", width - 0.32, 0.16, lip, [mid, 0.08, lip / 2 - 0.02], 0.71, BOX_STEP);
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
