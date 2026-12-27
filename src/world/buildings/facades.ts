import type { Point } from "../map/parse.ts";
import { SHOP_NAMES } from "./names.ts";
import { interiorFor } from "./interiorArt.ts";
import { addShopInterior } from "./storefront.ts";
import type { makeSignAtlas } from "./signAtlas.ts";
import { cylinder, quad, random } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import { openShop, shopLight } from "../street/openShop.ts";
import { BOX_LEDGE, facade, scaleTint, wallFrame } from "./geometry.ts";
import type { GeometryBatch, WallSurface } from "./geometry.ts";
import type { Wall } from "./shells.ts";
import { walkIns } from "./shells.ts";
import { addGroundWires, bayCountFor, boardDimensions, dressGroundBay, TRADE_BOARD_COLOURS } from "./bays.ts";
import { buildingScheme, hashSeed, SE_CORNER_ID, seededRand, weatheredPlaster } from "./paints.ts";
import type { ColourScheme, Weathering } from "./paints.ts";
import { dressUpperFloor } from "./upper.ts";

/** Golden Dish is owned by the hotel lane and left completely untouched. */
export const GOLDEN_DISH_ID = 1130886743;

export interface Finish {
  surface: WallSurface;
  tint: [number, number, number];
}

export interface WallStyle {
  backdrop?: GeometryBatch;
  finish: Finish;
  floors: number;
  height: number;
  parapet: boolean;
  detail: boolean;
  civil: boolean;
  atlas: ReturnType<typeof makeSignAtlas>;
  signs: { art: number; point?: Point }[];
  baySigns?: Map<number, { art: number; isReal: boolean }>;
  wallIndex?: number;
  near45?: boolean;
  near60?: boolean;
  within100?: boolean;
  scheme?: ColourScheme;
}

/** Original facade path preserved verbatim for Golden Dish (1130886743) and walk-in interiors. */
function dressLegacyWall(batch: GeometryBatch, wall: Wall, style: WallStyle, rand: ReturnType<typeof random>) {
  const { width, place } = wallFrame(wall);
  const { add, face, solid } = facade(batch, place);
  const { detail, floors, height, civil, parapet, atlas, signs } = style;
  const { surface, tint } = style.finish;
  const shade = (n: number) => scaleTint(tint, n);
  const wallTint = rand(0.91, 1.04);
  const windowStyle = Math.abs(Math.round(wall.a.x * 12 + wall.b.z * 9 + wall.buildingId)) % 4;
  const plaster = (a: number, b: number, low: number, high: number, damp = 0, z = 0) => {
    const streak = Math.min(damp, (high - low) * 0.75);
    face(surface, a, b, low, high - streak, z, shade(wallTint));
    if (streak > 0.001) face(surface, a, b, high - streak, high, z,
      (_x, y) => shade(wallTint * (1 - 0.36 * Math.max(0, Math.min(1, (y - (high - streak)) / streak)))));
  };
  const opening = (a: number, b: number, low: number, high: number, depth: number, shutter = false) => {
    face(shutter ? "shutter" : "window", a, b, low, high, -depth, shutter ? shade(0.85) : rand(0.52, 0.93));
    add(surface, quad([a, low, 0], [a, low, -depth], [a, high, -depth], [a, high, 0]), shade(0.63));
    add(surface, quad([b, low, -depth], [b, low, 0], [b, high, 0], [b, high, -depth]), shade(0.66));
    add(surface, quad([a, low, 0], [b, low, 0], [b, low, -depth], [a, low, -depth]), shade(0.82));
    add(surface, quad([a, high, -depth], [b, high, -depth], [b, high, 0], [a, high, 0]), shade(0.49));
  };

  const roofBand = parapet ? Math.min(0.52, height * 0.12) : 0;
  const storey = (height - roofBand) / floors;
  if (detail || civil) plaster(0, width, 0, Math.min(0.18, storey * 0.1));
  const count = width >= 1.65 ? Math.max(1, Math.round(width / (civil ? 3.5 : detail ? rand(2.85, 3.45) : 4.2))) : 0;
  const bay = width / Math.max(1, count);

  const realBays = new Map<number, number>();
  for (const sign of signs) {
    if (!count) continue;
    const along = sign.point ? ((sign.point.x - wall.b.x) * (wall.a.x - wall.b.x)
      + (sign.point.z - wall.b.z) * (wall.a.z - wall.b.z)) / width : bay / 2;
    const slots = Array.from({ length: count }, (_, k) => k).filter(k => !realBays.has(k));
    slots.sort((a, b) => Math.abs((a + 0.5) * bay - along) - Math.abs((b + 0.5) * bay - along));
    const slot = slots[0];
    if (slot === undefined) continue;
    realBays.set(slot, sign.art);
    const w = Math.min(bay - 0.42, 4.1);
    const band = civil ? 0 : Math.min(0.59, storey * 0.2);
    const h = Math.min(band ? band * 0.84 : 0.43, w * 0.31);
    const x = (slot + 0.5) * bay;
    const y = storey - (band ? band / 2 : h / 2 + 0.14);
    batch.add(atlas.material, atlas.board(sign.art, w, h).translate(x, y, 0.19), 1, place);
    if (!sign.point) realBays.delete(slot);
  }
  for (let floor = 0; floor < floors; floor++) {
    const bottom = floor * storey, top = bottom + storey;
    const ground = floor === 0;
    if (ground && !detail && !civil && !realBays.size) {
      plaster(0, width, 0, 0.16);
      plaster(0, width, storey * 0.76, top, 0.27);
      if (!count) face("shutter", 0, width, 0.16, storey * 0.76, 0, 0.53);
      for (let i = 0; i < count; i++) {
        const a = i * bay, b = a + bay;
        plaster(a, a + 0.15, 0.16, storey * 0.76);
        opening(a + 0.15, b - 0.15, 0.16, storey * 0.76, 0.18, true);
        plaster(b - 0.15, b, 0.16, storey * 0.76);
      }
      continue;
    }
    if (!count) {
      plaster(0, width, ground ? 0.18 : bottom, top, 0.32);
      continue;
    }
    const verandah = civil && ground && width > 7;
    const band = ground && !civil ? Math.min(0.59, storey * 0.2) : 0;
    const low = ground ? Math.min(0.18, storey * 0.1) : bottom + storey * (civil ? 0.29 : [0.22, 0.35, 0.29, 0.40][windowStyle]);
    const high = ground ? top - Math.max(band + 0.16, storey * 0.19) : bottom + storey * (civil ? 0.73 : [0.79, 0.75, 0.82, 0.71][windowStyle]);
    plaster(0, width, ground ? low : bottom, low, 0.42);
    plaster(0, width, high, top - band, roofBand && floor === floors - 1 ? 0.47 : 0.28);
    if (band) {
      const accents = [shade(0.63), [0.76, 0.36, 0.26], [0.36, 0.52, 0.56], [0.56, 0.52, 0.32]] as const;
      const colour = accents[Math.floor(rand(0, accents.length))];
      solid("wallWhite", width - 0.02, band, 0.12, [width / 2, top - band / 2, 0.03], [...colour]);
    }
    if ((detail || civil) && (floor < floors - 1 || !parapet)) {
      solid("concrete", width, civil ? 0.17 : 0.11, verandah ? 0.34 : 0.24, [width / 2, top - 0.035, 0.035], verandah ? 0.92 : 0.77);
    }

    for (let i = 0; i < count; i++) {
      const start = i * bay, end = start + bay, x = (start + end) / 2;
      const pier = verandah ? 0.52 : ground ? 0.43 : Math.min(windowStyle === 0 ? 1.16 : 0.84, bay * 0.38);
      const a = start + pier / 2, b = end - pier / 2, w = b - a;
      const art = ground ? realBays.get(i) : undefined;
      const open = verandah || (ground && width >= 2.8 && rand() < 0.42) || art !== undefined;
      const depth = art !== undefined ? 0.62 : verandah && i > 0 && i < count - 1 ? 1.35 : open ? 0.62 : 0.20;
      plaster(start, a, low, high, 0.19);
      plaster(b, end, low, high, 0.19);
      if (art === undefined && ground && walkIns.has(wall.buildingId)) {
        opening(a, b, low, high, .08, true);
        continue;
      }
      if (art === undefined) opening(a, b, low, high, depth, ground && !open);
      else {
        rand(0.52, 0.93);
        shopLight(batch, place, a, b);
        addShopInterior(style.backdrop ?? batch, atlas, place, interiorFor(SHOP_NAMES[art].category), x, w, low, high, depth);
      }
      if (ground) {
        if (detail || verandah) {
          solid(surface, pier * 0.68, high - low, 0.19, [a - pier * 0.24, (low + high) / 2, 0.035], shade(0.88));
          if (art === undefined) solid("concrete", w + 0.03, 0.11, depth + 0.12, [x, low, -depth / 2 + 0.04], 0.75);
        }
        if (art !== undefined) continue;
        if (open) {
          openShop(batch, place, a, b, low, high, depth, rand(0.8, 1.3), false);
        } else if (detail) {
          for (let y = low + 0.09; y < high - 0.08; y += 0.115) {
            face("shutter", a, b, y, y + 0.023, -depth + 0.009, shade(rand(0.50, 0.68)));
          }
          solid("metalDark", w, 0.09, 0.07, [x, low + 0.05, -depth + 0.04], 0.7);
        }
        continue;
      }
      if (!detail && !civil) continue;
      const grille = civil || windowStyle === 1;
      const divisions = grille ? 4 : windowStyle === 3 ? 3 : 2;
      for (let k = 0; k <= divisions; k++) {
        const u = a + 0.044 + (w - 0.088) * k / divisions;
        const colour = grille ? rand(0.78, 1.2) : 1.55;
        face("metalDark", u - 0.022, u + 0.022, low, high, -0.07, colour);
      }
      const bars = grille ? 4 : windowStyle === 3 ? 3 : 1;
      for (let k = 1; k < bars; k++) {
        const y = low + (high - low) * k / bars;
        face("metalDark", a, b, y - 0.014, y + 0.014, -0.058, 0.84);
      }
      solid("concrete", w + 0.18, 0.08, 0.24, [x, low - 0.028, 0.04], 0.83);
      solid("concrete", w + 0.24, 0.095, 0.43, [x, high + 0.12, 0.17], 0.89);
      if (!civil && w > 1.25 && (rand() < 0.17 || (wall.facesRoad && i === 0 && floor === 1))) {
        const u = x + w * 0.25, y = low - 0.38;
        solid("wallGrey", 0.68, 0.40, 0.26, [u, y, 0.15], shade(1.12));
        for (let k = -2; k <= 2; k++) face("metalDark", u - 0.22, u + 0.22, y + k * 0.058, y + k * 0.058 + 0.018, 0.281);
        for (const offset of [-0.22, 0.22]) solid("metalDark", 0.045, 0.06, 0.31, [u + offset, y - 0.21, 0.15]);
      }
    }
  }

  if (roofBand) {
    const runs = detail ? Math.max(1, Math.ceil(width / 2.35)) : 1;
    for (let i = 0; i < runs; i++) {
      const a = width * i / runs, b = width * (i + 1) / runs;
      const coping = detail ? rand(0.06, 0.13) : 0.09;
      const crown = height - (detail && i > 0 ? rand(0.005, 0.06) : 0);
      plaster(a, b, height - roofBand, crown - coping, 0.28);
      add(surface, quad([b, height - roofBand, -0.13], [a, height - roofBand, -0.13],
        [a, crown - coping, -0.13], [b, crown - coping, -0.13]), shade(0.68));
      solid("concrete", b - a, coping, 0.21, [(a + b) / 2, crown - coping / 2, -0.042], rand(0.64, 0.94));
    }
  }
  if ((detail || civil) && width > 3.7) {
    const x = rand() < 0.5 ? 0.17 : width - 0.17;
    add("wallGrey", cylinder(0.045, 0.045, height - 0.38, 5, [x, 0.24, 0.11], true), shade(0.77));
    for (let y = 0.8; y < height - 0.3; y += 1.55) solid("metalDark", 0.115, 0.035, 0.13, [x, y, 0.091]);
  }
}

/**
 * Cheap, lively Kerala street front for road-facing houses beyond 60 m (~60-85 tris per wall):
 * dark shutter row + coloured boards at street level, lighter glass with frames & sills in 3 window sizes,
 * sun shade line per floor, parapet band in the second colour.
 */
function dressFarRoadWall(
  batch: GeometryBatch,
  wall: Wall,
  width: number,
  place: ReturnType<typeof wallFrame>["place"],
  front: ReturnType<typeof facade>,
  style: WallStyle,
  scheme: ColourScheme,
  weather: Weathering,
  roofBand: number,
  storey: number,
  wallIndex: number,
  baySigns: Map<number, { art: number; isReal: boolean }>,
) {
  const { face, part } = front;
  const { floors, height, civil, atlas } = style;
  const count = bayCountFor(wall.buildingId, wallIndex, width, civil, false, style.signs.length);
  const bay = width / Math.max(1, count);
  const plinthH = Math.min(0.28, storey * 0.10);
  const band = civil ? 0 : Math.min(0.84, Math.max(0.54, storey * 0.24));
  const openHigh = Math.max(plinthH + 1.35, Math.min(plinthH + 2.30, storey - band - 0.08));

  // Single continuous weathered base wall behind ground & upper openings (no hole cutting!)
  face("concrete", 0, width, 0, plinthH, 0.01, scaleTint(scheme.trim, 0.68));
  weatheredPlaster(front, scheme.surface, 0, width, plinthH, height - roofBand, 0, weather, false);

  // Ground floor: dark shutter row with coloured shop boards at street level
  if (band > 0.05) {
    face("wallWhite", 0, width, storey - band, storey, 0.015, scaleTint(scheme.trim, 0.90));
  }
  // Keep front of ledge at z = 0.12 (strictly behind z = 0.20 sign boards so real OSM rays stay clear).
  part("concrete", width, 0.10, 0.14, [width / 2, storey - 0.03, 0.05], 0.76, BOX_LEDGE);

  const pier = Math.min(0.36, Math.max(0.16, bay * 0.11));
  for (let i = 0; i < count; i++) {
    const start = i * bay, end = start + bay;
    const a = start + pier * 0.5, b = end - pier * 0.5;
    const baySeed = hashSeed(wall.buildingId, wallIndex * 31 + i, 17);
    const assigned = baySigns.get(i);

    if (assigned?.isReal) {
      // Preserve real OSM shop signage + interior visibility even beyond 60 m
      const w = b - a, x = (a + b) / 2;
      batch.add(atlas.material, atlas.room(interiorFor(SHOP_NAMES[assigned.art].category), w, openHigh - plinthH)
        .translate(x, (plinthH + openHigh) / 2, 0.025), 0.85, place);
    } else if (baySeed % 3 === 1) {
      // Warm open shop bay accent breaking up the dark shutter row
      face("glass", a, b, plinthH, openHigh, 0.018, [1.08, 0.96, 0.72]);
      face("metalDark", a, b, openHigh - 0.16, openHigh, 0.024, 0.65);
    } else {
      // Dark painted steel shutter at street level
      face("shutter", a, b, plinthH, openHigh, 0.018, scaleTint(scheme.shutter, 0.58));
      face("metalDark", a, b, openHigh - 0.14, openHigh, 0.024, 0.55);
    }

    // Street-level board: real lettered board if assigned, else clean solid coloured shop board (no fake bars!)
    if (assigned !== undefined) {
      const dims = boardDimensions({
        bayIndex: i, bayCount: count, start, end, storey, band, baySeed, isRealSign: assigned.isReal,
      });
      batch.add(atlas.material, atlas.board(assigned.art, dims.w, dims.h).translate(dims.x, dims.y, 0.20), 1, place);
    } else if (!civil && band > 0.05 && baySeed % 4 !== 0) {
      const dims = boardDimensions({
        bayIndex: i, bayCount: count, start, end, storey, band, baySeed, isRealSign: false,
      });
      const col = TRADE_BOARD_COLOURS[(baySeed + i * 3) % TRADE_BOARD_COLOURS.length];
      face("paint", dims.x - dims.w / 2, dims.x + dims.w / 2, dims.y - dims.h / 2, dims.y + dims.h / 2, 0.04, col);
    }
  }

  // Upper floors: 3 distinct window sizes, lighter sky-reflecting glass, frames, sills & sun shade line per floor
  const winSizeKind = hashSeed(wall.buildingId, 41) % 3;
  const winProfiles: readonly [wRatio: number, wMax: number, lowFrac: number, highFrac: number][] = [
    [0.64, 1.95, 0.30, 0.74], // Wide modern sliding window
    [0.44, 1.25, 0.25, 0.77], // Tall classic Kerala twin window
    [0.34, 0.96, 0.35, 0.73], // Compact square house window
  ];
  for (let floor = 1; floor < floors; floor++) {
    const bottom = floor * storey;
    const profile = winProfiles[(winSizeKind + (floor === floors - 1 && hashSeed(wall.buildingId, 59) % 3 === 0 ? 1 : 0)) % 3];
    const [wRatio, wMax, lowFrac, highFrac] = profile;
    const winLow = bottom + storey * lowFrac;
    const winHigh = bottom + storey * highFrac;
    const winW = Math.min(bay * wRatio, wMax);

    // Continuous concrete sun shade (chajja) line running across the floor above window heads
    part("concrete", width + 0.04, 0.09, 0.34, [width / 2, winHigh + 0.09, 0.15], scaleTint(scheme.trim, 0.95), BOX_LEDGE);

    for (let i = 0; i < count; i++) {
      const cx = (i + 0.5) * bay;
      if (winW < 0.45) continue;
      const wa = cx - winW / 2, wb = cx + winW / 2;
      const winSeed = hashSeed(wall.buildingId, floor * 37 + i, 23);
      // Window frame in dark/trim colour
      face("metalDark", wa - 0.05, wb + 0.05, winLow - 0.04, winHigh + 0.04, 0.016, 0.65);
      // Lighter sky-tinted glass (never a black hole!)
      const glassTint: Point3 = winSeed % 4 === 0 ? [1.32, 1.24, 1.02] : [1.12, 1.34, 1.54];
      face("glass", wa, wb, winLow, winHigh, 0.025, glassTint);
      // Center mullion on wider windows
      if (winW > 1.05) {
        face("metalDark", cx - 0.018, cx + 0.018, winLow, winHigh, 0.032, 1.25);
      }
      // Crisp light concrete sill below each window
      face("concrete", wa - 0.09, wb + 0.09, winLow - 0.09, winLow - 0.02, 0.045, 0.88);
    }
  }

  // Parapet band in the second colour (trim) + weathered coping strip
  if (roofBand > 0.04) {
    face("wallWhite", 0, width, height - roofBand, height - 0.08, 0.016, scaleTint(scheme.trim, 0.90));
    face("concrete", 0, width, height - 0.08, height, 0.024, 0.68);
  }
}

/** Kerala street facades: two-colour schemes, 13 ground shop kinds, 7 upper floor types, weathered plaster. */
export function dressWall(batch: GeometryBatch, wall: Wall, style: WallStyle, rand: ReturnType<typeof random>) {
  if (wall.buildingId === GOLDEN_DISH_ID || walkIns.has(wall.buildingId)) {
    dressLegacyWall(batch, wall, style, rand);
    return;
  }

  const { width, place } = wallFrame(wall);
  const front = facade(batch, place);
  const { add, face, part } = front;
  const { floors, height, civil, parapet, atlas, signs } = style;
  const wallIndex = style.wallIndex ?? 0;
  const isSeCornerSide = wall.buildingId === SE_CORNER_ID && wallIndex === 2;
  const isSeCornerFront = wall.buildingId === SE_CORNER_ID && wallIndex === 3;
  const near45 = (style.near45 ?? style.detail) || isSeCornerSide || isSeCornerFront;
  const near60 = (style.near60 ?? style.detail) || isSeCornerSide || isSeCornerFront;
  const scheme = style.scheme ?? buildingScheme(wall.buildingId, civil);
  const wallRand = seededRand(wall.buildingId, wallIndex, 3);

  const roofBand = parapet ? Math.min(0.52, height * 0.12) : 0;
  const storey = (height - roofBand) / floors;
  const ledges: number[] = [];
  for (let f = 1; f <= floors; f++) ledges.push(f * storey);
  const weather: Weathering = {
    base: scaleTint(scheme.primary, wallRand(0.94, 1.04)),
    age: scheme.age,
    seed: hashSeed(wall.buildingId, wallIndex, 5),
    ledges,
    parapetLow: height - roofBand - 0.10,
  };

  const streetFront = wall.facesRoad || signs.length > 0 || isSeCornerSide;

  // Non-road walls (and short return walls < 1.65 m): zero extra detail geometry — clean weathered plaster + second-colour parapet!
  if (!streetFront || width < 1.65) {
    weatheredPlaster(front, scheme.surface, 0, width, 0, height - roofBand, 0, weather, false);
    if (roofBand > 0.04) {
      face("wallWhite", 0, width, height - roofBand, height, 0, scaleTint(scheme.trim, 0.88));
    }
    return;
  }

  const count = bayCountFor(wall.buildingId, wallIndex, width, civil, near45, signs.length);
  const bay = width / Math.max(1, count);

  // Use pre-assigned baySigns from index.ts if supplied, otherwise match real & invented signs deterministically.
  let baySigns = style.baySigns;
  if (!baySigns) {
    baySigns = new Map<number, { art: number; isReal: boolean }>();
    const realSigns = signs.filter(s => s.point !== undefined);
    const inventedSigns = signs.filter(s => s.point === undefined);
    for (const sign of realSigns) {
      const along = ((sign.point!.x - wall.b.x) * (wall.a.x - wall.b.x)
        + (sign.point!.z - wall.b.z) * (wall.a.z - wall.b.z)) / width;
      const slots = Array.from({ length: count }, (_, k) => k).filter(k => !baySigns!.has(k));
      slots.sort((p, q) => Math.abs((p + 0.5) * bay - along) - Math.abs((q + 0.5) * bay - along));
      if (slots[0] !== undefined) baySigns.set(slots[0], { art: sign.art, isReal: true });
    }
    for (const sign of inventedSigns) {
      const slots = Array.from({ length: count }, (_, k) => k).filter(k => !baySigns!.has(k));
      if (!slots.length) continue;
      const mid = (count - 1) / 2;
      slots.sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid));
      baySigns.set(slots[0], { art: sign.art, isReal: false });
    }
  }

  // Road-facing houses beyond 60 m: cheap, crisp Kerala facade (no blank blocks, no black holes).
  if (!near60) {
    dressFarRoadWall(batch, wall, width, place, front, style, scheme, weather, roofBand, storey, wallIndex, baySigns);
    return;
  }

  const hasRealSign = signs.some(s => s.point !== undefined);

  // --- GROUND FLOOR (0 to storey) for near (<= 45 m) & mid (45-60 m) street fronts ---
  const plinthH = Math.min(0.30, storey * 0.11);
  const band = civil ? 0 : Math.min(0.84, Math.max(0.54, storey * 0.24));
  const openHigh = Math.max(plinthH + 1.4, Math.min(plinthH + 2.40, storey - Math.max(band + 0.08, 0.24)));
  const pier = Math.min(0.38, Math.max(0.18, bay * 0.11));

  weatheredPlaster(front, scheme.surface, 0, width, openHigh, storey - band, 0, weather, near45);
  if (band > 0.05) {
    part("wallWhite", width - 0.02, band, 0.10, [width / 2, storey - band / 2, 0.03], scheme.trim, BOX_LEDGE);
  }
  if (near45 || civil || floors > 1) {
    part("concrete", width, civil ? 0.16 : 0.11, near45 ? 0.24 : 0.16, [width / 2, storey - 0.035, 0.04], 0.78, BOX_LEDGE);
  }

  for (let i = 0; i < count; i++) {
    const start = i * bay, end = start + bay;
    const a = start + pier * 0.5, b = end - pier * 0.5;
    weatheredPlaster(front, scheme.surface, start, a, plinthH, openHigh, 0, weather, false);
    weatheredPlaster(front, scheme.surface, b, end, plinthH, openHigh, 0, weather, false);
    const assigned = baySigns.get(i);
    dressGroundBay({
      batch,
      backdrop: style.backdrop,
      front,
      atlas,
      place,
      buildingId: wall.buildingId,
      wallIndex,
      bayIndex: i,
      bayCount: count,
      floors,
      start,
      end,
      storey,
      band,
      distanceToRoad: isSeCornerSide ? Math.max(2.5, wall.distanceToRoad) : wall.distanceToRoad,
      near45,
      scheme,
      signArt: assigned?.art,
      isRealSign: assigned?.isReal ?? false,
    });
  }
  if (near45) addGroundWires(front, width, storey, wall.buildingId, wallIndex, hasRealSign);

  // --- UPPER FLOORS (1 .. floors - 1) ---
  for (let floor = 1; floor < floors; floor++) {
    const bottom = floor * storey, top = bottom + storey;
    dressUpperFloor({
      batch,
      front,
      atlas,
      place,
      buildingId: wall.buildingId,
      wallIndex,
      floor,
      floors,
      width,
      count,
      bay,
      bottom,
      top,
      distanceToRoad: isSeCornerSide ? Math.max(2.5, wall.distanceToRoad) : wall.distanceToRoad,
      near45,
      civil,
      scheme,
      weather,
      forceType: (isSeCornerSide || isSeCornerFront) ? "balconySteel" : undefined,
      forceLaundry: isSeCornerSide || isSeCornerFront,
      advertBay: isSeCornerSide && count >= 3 && floor === 1 ? count - 1 : undefined,
    });
  }

  // --- PARAPET WITH SECOND-COLOUR BAND & MONSOON ALGAE ---
  if (roofBand > 0.04) {
    const runs = near45 ? Math.min(3, Math.max(1, Math.ceil(width / 3.8))) : 1;
    face("wallWhite", 0, width, height - roofBand, height - roofBand + 0.12, 0.02, scaleTint(scheme.trim, 0.90));
    for (let i = 0; i < runs; i++) {
      const a = (width * i) / runs, b = (width * (i + 1)) / runs;
      const coping = near45 ? wallRand(0.06, 0.11) : 0.09;
      const crown = height - (near45 && i > 0 ? wallRand(0.005, 0.045) : 0);
      weatheredPlaster(front, scheme.surface, a, b, height - roofBand + 0.10, crown - coping, 0, weather, near45);
      part("concrete", b - a, coping, 0.19, [(a + b) / 2, crown - coping / 2, -0.035], wallRand(0.54, 0.82), BOX_LEDGE);
    }
  }

  // --- VERTICAL WATER DOWNPIPE ONLY WITHIN 45 M ---
  if (near45 && width > 3.6 && !hasRealSign) {
    const x = hashSeed(wall.buildingId, wallIndex, 211) % 2 === 0 ? 0.16 : width - 0.16;
    add("wallGrey", cylinder(0.042, 0.042, height - 0.36, 4, [x, 0.22, 0.10], true), scaleTint(scheme.primary, 0.72));
    for (let y = 1.0; y < height - 0.4; y += 2.1) {
      face("metalDark", x - 0.055, x + 0.055, y - 0.016, y + 0.016, 0.145, 0.82);
    }
  }
}
