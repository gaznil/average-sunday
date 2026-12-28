import type { Matrix4 } from "three/webgpu";
import { cylinder, move, quad } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import { BOX_LEDGE, BOX_OVERHANG, BOX_POST, BOX_STEP, BOX_WALL, scaleTint } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";
import { hashSeed, recessBox, seededRand, weatheredPlaster } from "./paints.ts";
import type { ColourScheme, FrontFacade, Weathering } from "./paints.ts";
import type { makeSignAtlas } from "./signAtlas.ts";

export type UpperType =
  | "balconySteel"
  | "balconyJali"
  | "corridor"
  | "aluminiumBand"
  | "woodShutters"
  | "glassFront"
  | "tinBalcony";

const UPPER_TYPES: readonly UpperType[] = [
  "balconySteel",
  "balconyJali",
  "corridor",
  "aluminiumBand",
  "woodShutters",
  "glassFront",
  "tinBalcony",
];

type Atlas = ReturnType<typeof makeSignAtlas>;

/** Deterministic upper-floor architectural type per building (top floor may differ as a Kerala retrofit). */
export function upperTypeFor(buildingId: number, floor: number, floors: number, civil: boolean): UpperType {
  if (civil) return "corridor";
  const baseIdx = hashSeed(buildingId, 53) % UPPER_TYPES.length;
  if (floors >= 3 && floor === floors - 1 && hashSeed(buildingId, 71) % 4 === 0) {
    return hashSeed(buildingId, 73) % 2 === 0 ? "tinBalcony" : "balconySteel";
  }
  return UPPER_TYPES[baseIdx];
}

export interface UpperFloorInput {
  batch: GeometryBatch;
  front: FrontFacade;
  atlas: Atlas;
  place: Matrix4;
  buildingId: number;
  wallIndex: number;
  floor: number;
  floors: number;
  width: number;
  count: number;
  bay: number;
  bottom: number;
  top: number;
  distanceToRoad: number;
  near45: boolean;
  civil: boolean;
  scheme: ColourScheme;
  weather: Weathering;
  forceType?: UpperType;
  forceLaundry?: boolean;
  advertBay?: number;
}

/** Compact terracotta pot with green leafy plant tuft (~18 tris, <= 45 m only). */
function drawPotPlant(front: FrontFacade, x: number, y: number, z: number, seed: number) {
  front.add("wallWhite", cylinder(0.11, 0.14, 0.24, 5, [x, y, z], true), [0.54, 0.24, 0.12]);
  const green: Point3 = seed % 2 === 0 ? [0.22, 0.46, 0.16] : [0.28, 0.50, 0.18];
  front.part("wallWhite", 0.28, 0.24, 0.20, [x, y + 0.35, z], green, BOX_STEP);
}

/** Clothesline with 2-3 colourful Kerala garments (mundu/sari/shirt) hanging over a balcony. */
function drawLaundry(front: FrontFacade, a: number, b: number, y: number, z: number, seed: number) {
  const w = b - a;
  if (w < 1.35) return;
  const lineY = y + 1.46;
  front.add("metalDark", quad([a + 0.08, lineY - 0.01, z], [b - 0.08, lineY - 0.07, z], [b - 0.08, lineY - 0.05, z], [a + 0.08, lineY + 0.01, z]), 1.1);
  const cloths: readonly Point3[] = [
    [0.92, 0.88, 0.72], // Mundu cream
    [0.86, 0.30, 0.42], // Sari pink-red
    [0.24, 0.58, 0.72], // Teal lungi
    [0.92, 0.70, 0.26], // Ochre cloth
    [0.54, 0.32, 0.62], // Violet cloth
  ];
  const count = w > 2.2 ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const cx = a + 0.24 + ((w - 0.48) * i) / Math.max(1, count - 1);
    const cw = Math.min(0.42, (w - 0.4) / count * 0.72);
    const ch = 0.46 + ((seed + i) % 3) * 0.12;
    const topY = lineY - 0.02 * i;
    const col = cloths[(seed + i * 2) % cloths.length];
    front.add("wallWhite", quad([cx - cw / 2, topY - ch, z + 0.03], [cx + cw / 2, topY - ch, z + 0.03], [cx + cw / 2, topY, z], [cx - cw / 2, topY, z]), col);
    front.add("wallWhite", quad([cx + cw / 2, topY - ch, z + 0.02], [cx - cw / 2, topY - ch, z + 0.02], [cx - cw / 2, topY, z - 0.01], [cx + cw / 2, topY, z - 0.01]), scaleTint(col, 0.72));
  }
}

/** Wall-mounted split-AC outdoor condenser unit (hidden back face omitted, <= 45 m only). */
function drawAcBox(front: FrontFacade, x: number, y: number, tint: Point3) {
  front.part("wallGrey", 0.68, 0.44, 0.24, [x, y, 0.14], scaleTint(tint, 1.05), BOX_WALL);
  front.face("metalDark", x - 0.23, x + 0.08, y - 0.15, y + 0.15, 0.265, 0.42);
  for (const dx of [-0.20, 0.20]) {
    front.add("metalDark", quad([x + dx, y - 0.26, 0.02], [x + dx, y - 0.26, 0.26], [x + dx, y - 0.22, 0.26], [x + dx, y - 0.22, 0.02]), 0.82);
  }
}

/** Compact DTH satellite dish aerial (~18 tris, <= 45 m only). */
function drawDishAerial(front: FrontFacade, x: number, y: number, z: number, seed: number) {
  const yaw = ((seed % 5) - 2) * 0.22;
  front.face("metalDark", x - 0.018, x + 0.018, y, y + 0.24, z, 0.9);
  const disc = move(cylinder(0.25, 0.23, 0.03, 5, [0, -0.015, 0]), [x, y + 0.28, z + 0.12], yaw, 1.18, 0);
  front.add("paint", disc, [0.84, 0.86, 0.88]);
}

/** Upper-floor sagging black cable bundle built from 3 front-facing quads (6 tris per span, <= 45 m only). */
function drawCableBundle(front: FrontFacade, width: number, y: number, seed: number) {
  if (width < 3.0) return;
  const spans = Math.min(2, Math.max(1, Math.floor(width / 5.0)));
  for (let i = 0; i < spans; i++) {
    const x0 = (width * i) / spans + 0.18;
    const x1 = (width * (i + 1)) / spans - 0.18;
    const sag = 0.14 + ((seed + i) % 3) * 0.06;
    const pts: Point3[] = [0, 1 / 3, 2 / 3, 1].map((t) => [
      x0 + (x1 - x0) * t,
      y - sag * 4 * t * (1 - t),
      0.11,
    ]);
    for (let s = 0; s < 3; s++) {
      const p0 = pts[s], p1 = pts[s + 1];
      front.add("metalDark", quad([p0[0], p0[1] - 0.014, p0[2]], [p1[0], p1[1] - 0.014, p1[2]], [p1[0], p1[1] + 0.014, p1[2]], [p0[0], p0[1] + 0.014, p0[2]]), 0.30);
    }
  }
}

/** Renders one complete upper floor in one of 7 Kerala architectural types. */
export function dressUpperFloor(input: UpperFloorInput): void {
  const {
    batch, front, atlas, place, buildingId, wallIndex, floor, floors,
    width, count, bay, bottom, top, distanceToRoad, near45, civil, scheme, weather,
    forceType, forceLaundry, advertBay,
  } = input;

  const storey = top - bottom;
  const floorType = forceType ?? upperTypeFor(buildingId, floor, floors, civil);
  const floorSeed = hashSeed(buildingId, wallIndex * 19 + floor, 83);
  const rand = seededRand(buildingId, wallIndex * 19 + floor, 97);
  const proj = Math.min(0.76, Math.max(0.32, distanceToRoad - 0.75));
  const railH = Math.min(0.95, storey * 0.30);

  // --- TYPE 6: Blue or green reflective glass curtain front ---
  if (floorType === "glassFront") {
    const greenGlass = hashSeed(buildingId, 101) % 2 === 0;
    const glassTint: Point3 = greenGlass ? [0.44, 1.38, 1.12] : [0.48, 1.24, 2.15];
    const spandrelH = Math.min(0.68, storey * 0.22);
    const bandTop = top - 0.20;
    const bandLow = bottom + spandrelH;
    front.face("paint", 0, width, bottom, bandLow, 0.02, scaleTint(scheme.trim, 0.96));
    front.face("paint", 0, width, bandTop, top, 0.02, scaleTint(scheme.trim, 0.85));
    const edgePad = Math.min(0.28, width * 0.05);
    front.face(scheme.surface, 0, edgePad, bandLow, bandTop, 0, scaleTint(scheme.primary, 0.90));
    front.face(scheme.surface, width - edgePad, width, bandLow, bandTop, 0, scaleTint(scheme.primary, 0.90));
    front.face("glass", edgePad, width - edgePad, bandLow, bandTop, 0.025, glassTint);
    if (near45) {
      const panes = Math.max(2, Math.round((width - 2 * edgePad) / 1.35));
      for (let k = 0; k <= panes; k++) {
        const u = edgePad + ((width - 2 * edgePad) * k) / panes;
        front.face("metalDark", u - 0.022, u + 0.022, bandLow, bandTop, 0.036, 1.55);
      }
      front.face("metalDark", edgePad, width - edgePad, bandLow + (bandTop - bandLow) * 0.54, bandLow + (bandTop - bandLow) * 0.58, 0.038, 1.55);
    }
    front.part("concrete", width, 0.11, 0.16, [width / 2, top - 0.055, 0.04], 0.78, BOX_LEDGE);
    return;
  }

  // --- TYPE 3: Long shared corridor with doors ---
  if (floorType === "corridor") {
    const backZ = -0.32;
    const corrTop = top - 0.20;
    weatheredPlaster(front, scheme.surface, 0, width, bottom, corrTop, backZ, { ...weather, base: scaleTint(scheme.primary, 0.72) }, near45);
    front.part("concrete", width, 0.13, proj + 0.34, [width / 2, bottom + 0.065, (proj - 0.32) / 2], 0.78, BOX_LEDGE);
    front.part("concrete", width, 0.14, proj + 0.34, [width / 2, top - 0.07, (proj - 0.32) / 2], 0.74, BOX_LEDGE);
    const railLow = bottom + 0.13;
    const railTop = bottom + railH;
    const solidParapet = hashSeed(buildingId, 107) % 2 === 0;
    if (solidParapet || !near45) {
      front.face(scheme.surface, 0, width, railLow, railTop - 0.07, proj, scaleTint(scheme.primary, 0.88));
      front.part("concrete", width + 0.04, 0.07, 0.14, [width / 2, railTop - 0.035, proj - 0.04], scaleTint(scheme.trim, 0.95), BOX_LEDGE);
    } else {
      front.face(scheme.surface, 0, width, railLow, bottom + 0.40, proj, scaleTint(scheme.primary, 0.86));
      front.part("metalDark", width, 0.042, 0.045, [width / 2, railTop, proj - 0.02], 1.4, BOX_LEDGE);
      front.face("metalDark", 0.06, width - 0.06, bottom + 0.66, bottom + 0.69, proj - 0.02, 1.3);
      const bars = Math.min(20, Math.max(4, Math.floor(width / 0.55)));
      for (let k = 0; k <= bars; k++) {
        const u = 0.08 + ((width - 0.16) * k) / bars;
        front.face("metalDark", u - 0.012, u + 0.012, bottom + 0.40, railTop, proj - 0.015, 1.35);
      }
    }
    for (let i = 0; i <= count; i++) {
      const cx = Math.min(width - 0.11, Math.max(0.11, i * bay));
      front.part(scheme.surface, 0.20, corrTop - railLow, 0.20, [cx, (railLow + corrTop) / 2, proj - 0.10], scaleTint(scheme.trim, 0.92), BOX_POST);
    }
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * bay;
      const doorW = Math.min(0.92, bay * 0.34);
      const winW = Math.min(0.95, bay * 0.32);
      front.face("wallWhite", x - bay * 0.22 - doorW / 2, x - bay * 0.22 + doorW / 2, railLow, Math.min(corrTop - 0.15, bottom + 2.15), backZ + 0.015, [0.40, 0.24, 0.14]);
      if (bay > 2.2) {
        front.face("glass", x + bay * 0.20 - winW / 2, x + bay * 0.20 + winW / 2, bottom + 0.95, Math.min(corrTop - 0.22, bottom + 2.05), backZ + 0.015, [0.95, 1.15, 1.30]);
      }
      if (near45 && (floorSeed + i) % 4 === 1) {
        drawPotPlant(front, i * bay + 0.34, railLow, proj - 0.18, floorSeed + i);
      }
    }
    if (near45 && floor === 1 && floorSeed % 3 === 0) drawCableBundle(front, width, bottom + 0.04, floorSeed);
    return;
  }

  // --- TYPE 4: Sliding aluminium windows in a continuous band with sun shade (chajja) ---
  if (floorType === "aluminiumBand") {
    const sillY = bottom + storey * 0.30;
    const headY = bottom + storey * 0.78;
    weatheredPlaster(front, scheme.surface, 0, width, bottom, sillY, 0, weather, near45);
    weatheredPlaster(front, scheme.surface, 0, width, headY, top, 0, weather, near45);
    const pad = Math.min(0.32, width * 0.06);
    weatheredPlaster(front, scheme.surface, 0, pad, sillY, headY, 0, weather, false);
    weatheredPlaster(front, scheme.surface, width - pad, width, sillY, headY, 0, weather, false);

    const depth = near45 ? 0.16 : 0.08;
    recessBox(front, scheme.surface, pad, width - pad, sillY, headY, depth, scheme.primary);
    front.face("glass", pad, width - pad, sillY, headY, -depth, [0.95, 1.16, 1.32]);
    front.part("concrete", width - 2 * pad + 0.26, 0.095, near45 ? 0.52 : 0.34, [width / 2, headY + 0.09, near45 ? 0.22 : 0.14], scaleTint(scheme.trim, 0.92), BOX_LEDGE);
    front.part("concrete", width - 2 * pad + 0.16, 0.07, 0.20, [width / 2, sillY - 0.035, 0.06], 0.80, BOX_LEDGE);

    const panels = Math.max(2, Math.round((width - 2 * pad) / (near45 ? 0.95 : 1.35)));
    for (let k = 1; k < panels; k++) {
      const u = pad + ((width - 2 * pad) * k) / panels;
      front.face("metalDark", u - 0.02, u + 0.02, sillY, headY, -depth + 0.03, 1.65);
    }
    front.face("metalDark", pad, width - pad, headY - 0.30, headY - 0.26, -depth + 0.035, 1.55);
    if (near45) {
      if (width > 3.2 && (floorSeed % 2 === 0)) {
        drawAcBox(front, width - pad - 0.55, sillY - 0.40, scheme.primary);
      }
      if (floor === floors - 1 && floorSeed % 3 === 1) {
        drawDishAerial(front, pad + 0.35, headY + 0.14, 0.18, floorSeed);
      }
      if (floor === 1 && floorSeed % 2 === 1) drawCableBundle(front, width, bottom + 0.08, floorSeed);
    }
    return;
  }

  // --- BAY-BY-BAY TYPES: balconySteel, balconyJali, woodShutters, tinBalcony ---
  const isBalconyType = floorType === "balconySteel" || floorType === "balconyJali" || floorType === "tinBalcony";
  const sillY = bottom + (isBalconyType ? 0.16 : storey * 0.28);
  const headY = bottom + (isBalconyType ? storey * 0.82 : storey * 0.76);

  weatheredPlaster(front, scheme.surface, 0, width, bottom, sillY, 0, weather, near45);
  weatheredPlaster(front, scheme.surface, 0, width, headY, top, 0, weather, near45);
  if (near45 || floor === floors - 1) {
    front.part("concrete", width, 0.10, 0.20, [width / 2, top - 0.04, 0.05], scaleTint(scheme.trim, 0.90), BOX_LEDGE);
  }

  for (let i = 0; i < count; i++) {
    const start = i * bay, end = start + bay, x = (start + end) / 2;
    const baySeed = hashSeed(buildingId, wallIndex * 29 + floor * 11 + i, 61);

    // Optional painted Kerala advert on a solid masonry side-wall bay (e.g. SE corner building)
    if (advertBay !== undefined && i === advertBay) {
      weatheredPlaster(front, scheme.surface, start, end, sillY, headY, 0, weather, near45);
      const adW = Math.min(bay - 0.36, 3.2);
      const adH = Math.min((top - bottom) * 0.66, adW * 0.62);
      const adY = bottom + (top - bottom) * 0.50;
      if (adW > 1.0 && adH > 0.7) {
        front.face("wallWhite", x - adW / 2 - 0.06, x + adW / 2 + 0.06, adY - adH / 2 - 0.06, adY + adH / 2 + 0.06, 0.018, scaleTint(scheme.trim, 0.92));
        batch.add(atlas.material, atlas.placeArt("sideAdvert", adW, adH).translate(x, adY, 0.032), 1, place);
      }
      continue;
    }

    const pier = Math.min(isBalconyType ? 0.48 : 0.76, bay * 0.28);
    const a = start + pier / 2, b = end - pier / 2, w = b - a;
    weatheredPlaster(front, scheme.surface, start, a, sillY, headY, 0, weather, false);
    weatheredPlaster(front, scheme.surface, b, end, sillY, headY, 0, weather, false);
    if (w < 0.65) continue;

    // --- TYPE 5: Wooden shutters ---
    if (floorType === "woodShutters") {
      const depth = near45 ? 0.18 : 0.08;
      recessBox(front, scheme.surface, a, b, sillY, headY, depth, scheme.primary);
      if (baySeed % 2 === 0) {
        front.face("glass", a, b, sillY, headY, -depth, [0.98, 1.18, 1.34]);
      } else {
        front.face("window", a, b, sillY, headY, -depth, rand(0.65, 0.92));
      }
      const woodTint: Point3 = baySeed % 3 === 0 ? [0.24, 0.46, 0.48] : baySeed % 3 === 1 ? [0.46, 0.26, 0.14] : [0.36, 0.22, 0.13];
      const leafW = Math.min(0.42, w * 0.34);
      const closed = baySeed % 4 === 0;
      if (closed) {
        front.face("wallWhite", a + 0.02, x - 0.02, sillY + 0.02, headY - 0.02, -depth + 0.04, woodTint);
        front.face("wallWhite", x + 0.02, b - 0.02, sillY + 0.02, headY - 0.02, -depth + 0.04, scaleTint(woodTint, 0.94));
      } else {
        front.face("wallWhite", Math.max(start + 0.04, a - leafW), a + 0.02, sillY, headY, 0.025, woodTint);
        front.face("wallWhite", b - 0.02, Math.min(end - 0.04, b + leafW), sillY, headY, 0.025, scaleTint(woodTint, 0.94));
        if (near45) {
          for (let k = 1; k <= 2; k++) {
            const by = sillY + ((headY - sillY) * k) / 3;
            front.face("metalDark", a, b, by - 0.012, by + 0.012, -depth + 0.05, 0.85);
          }
        }
      }
      front.part("concrete", w + 0.24, 0.085, near45 ? 0.42 : 0.26, [x, headY + 0.085, near45 ? 0.18 : 0.10], scaleTint(scheme.trim, 0.90), BOX_LEDGE);
      front.part("concrete", w + 0.14, 0.065, 0.18, [x, sillY - 0.03, 0.05], 0.80, BOX_LEDGE);
      if (near45 && baySeed % 5 === 0) drawAcBox(front, x + w * 0.22, sillY - 0.36, scheme.primary);
      continue;
    }

    // --- BALCONY TYPES (balconySteel, balconyJali, tinBalcony) ---
    const hasBayBalcony = forceType !== undefined || (baySeed % 4 !== 0) || count === 1;
    if (!hasBayBalcony) {
      const winLow = bottom + storey * 0.30;
      weatheredPlaster(front, scheme.surface, a, b, sillY, winLow, 0, weather, false);
      recessBox(front, scheme.surface, a, b, winLow, headY, near45 ? 0.16 : 0.08, scheme.primary);
      front.face("glass", a, b, winLow, headY, near45 ? -0.16 : -0.08, [0.96, 1.16, 1.32]);
      front.part("concrete", w + 0.22, 0.085, near45 ? 0.42 : 0.24, [x, headY + 0.09, near45 ? 0.17 : 0.09], 0.84, BOX_LEDGE);
      if (near45 && baySeed % 3 === 1) drawAcBox(front, x, winLow - 0.38, scheme.primary);
      continue;
    }

    const depth = near45 ? 0.20 : 0.09;
    recessBox(front, scheme.surface, a, b, sillY, headY, depth, scheme.primary);
    front.face("glass", a, b, sillY, headY, -depth, [0.92, 1.12, 1.28]);
    // Concrete sunshade (chajja) over every balcony opening
    front.part("concrete", w + 0.24, 0.085, near45 ? 0.44 : 0.28, [x, headY + 0.09, near45 ? 0.19 : 0.11], scaleTint(scheme.trim, 0.92), BOX_OVERHANG);

    const balW = w + 0.22;
    const ba = x - balW / 2, bb = x + balW / 2;
    front.part("concrete", balW, 0.12, proj, [x, bottom + 0.09, proj / 2], 0.80, BOX_LEDGE);
    const slabTop = bottom + 0.15;
    const railTop = bottom + railH;

    // --- TYPE 7: Closed-in balcony with corrugated tin sheet ---
    if (floorType === "tinBalcony") {
      const tinTint: Point3 = baySeed % 3 === 0 ? [0.68, 0.94, 1.30] : baySeed % 3 === 1 ? [0.66, 1.08, 0.88] : [1.05, 1.02, 0.96];
      const encTop = top - 0.18;
      const winA = ba + balW * 0.22, winB = bb - balW * 0.22;
      const winLow = slabTop + 0.86;
      const winHigh = Math.min(encTop - 0.24, winLow + 1.08);
      if (winHigh > winLow + 0.2) {
        front.face("shutter", ba, bb, slabTop, winLow, proj, tinTint);
        front.face("shutter", ba, winA, winLow, winHigh, proj, tinTint);
        front.face("shutter", winB, bb, winLow, winHigh, proj, tinTint);
        front.face("shutter", ba, bb, winHigh, encTop, proj, scaleTint(tinTint, 0.92));
        front.face("glass", winA, winB, winLow, winHigh, proj - 0.05, [0.90, 1.10, 1.26]);
      } else {
        front.face("shutter", ba, bb, slabTop, encTop, proj, tinTint);
      }
      front.add("shutter", quad([ba, slabTop, 0], [ba, slabTop, proj], [ba, encTop, proj], [ba, encTop, 0]), scaleTint(tinTint, 0.78));
      front.add("shutter", quad([bb, slabTop, proj], [bb, slabTop, 0], [bb, encTop, 0], [bb, encTop, proj]), scaleTint(tinTint, 0.82));
      if (near45 && winHigh > winLow + 0.2) {
        front.add("shutter", quad([winA - 0.08, winHigh + 0.02, proj + 0.32], [winB + 0.08, winHigh + 0.02, proj + 0.32], [winB + 0.08, winHigh + 0.15, proj], [winA - 0.08, winHigh + 0.15, proj]), scaleTint(tinTint, 1.05));
      }
      continue;
    }

    // --- TYPE 2: Balcony with pierced concrete (jali) railing (0.95 m) ---
    if (floorType === "balconyJali") {
      const kneeTop = slabTop + 0.25;
      const capBot = railTop - 0.08;
      front.face(scheme.surface, ba, bb, slabTop, kneeTop, proj, scaleTint(scheme.primary, 0.88));
      front.part("concrete", balW + 0.04, 0.08, 0.14, [x, railTop - 0.04, proj - 0.04], scaleTint(scheme.trim, 0.96), BOX_LEDGE);
      if (near45) {
        // Side returns (2 quads) + cheap front-face jali fins (saves ~80 tris per bay vs solid boxes)
        front.add(scheme.surface, quad([ba, slabTop, 0], [ba, slabTop, proj], [ba, railTop, proj], [ba, railTop, 0]), scaleTint(scheme.primary, 0.80));
        front.add(scheme.surface, quad([bb, slabTop, proj], [bb, slabTop, 0], [bb, railTop, 0], [bb, railTop, proj]), scaleTint(scheme.primary, 0.84));
        const slots = Math.max(3, Math.min(5, Math.round(balW / 0.48)));
        for (let k = 0; k <= slots; k++) {
          const u = ba + (balW * k) / slots;
          front.face("concrete", u - 0.04, u + 0.04, kneeTop, capBot, proj - 0.02, scaleTint(scheme.primary, 0.92));
        }
        front.face("concrete", ba, bb, (kneeTop + capBot) / 2 - 0.032, (kneeTop + capBot) / 2 + 0.032, proj - 0.02, scaleTint(scheme.primary, 0.88));
        if (baySeed % 2 === 0) drawPotPlant(front, ba + 0.24, slabTop, proj - 0.22, baySeed);
        if (baySeed % 5 === 1) drawLaundry(front, ba, bb, bottom, proj - 0.16, baySeed);
        if (floor === floors - 1 && i === count - 1 && baySeed % 3 === 0) {
          drawDishAerial(front, bb - 0.16, railTop, proj - 0.06, baySeed);
        }
      } else {
        front.face("concrete", ba, bb, kneeTop, capBot, proj - 0.02, scaleTint(scheme.primary, 0.80));
      }
      continue;
    }

    // --- TYPE 1: Balcony with steel railing (0.95 m) ---
    front.face(scheme.surface, ba, bb, slabTop, slabTop + 0.22, proj, scaleTint(scheme.trim, 0.90));
    front.part("metalDark", balW, 0.048, 0.048, [x, railTop, proj - 0.02], 1.45, BOX_LEDGE);
    if (!near45) {
      front.face("metalDark", ba, bb, slabTop + 0.45, slabTop + 0.49, proj - 0.02, 1.25);
      for (let k = 0; k <= 3; k++) {
        const u = ba + (balW * k) / 3;
        front.face("metalDark", u - 0.015, u + 0.015, slabTop + 0.22, railTop, proj - 0.02, 1.35);
      }
      if (forceLaundry && i % 2 === 0) drawLaundry(front, ba, bb, bottom, proj - 0.18, baySeed);
    } else {
      front.face("metalDark", ba, bb, slabTop + 0.24, slabTop + 0.27, proj - 0.02, 1.35);
      // Lightweight side rail bars (1 quad per side instead of 2 boxes)
      front.add("metalDark", quad([ba, railTop - 0.03, 0], [ba, railTop - 0.03, proj], [ba, railTop + 0.02, proj], [ba, railTop + 0.02, 0]), 1.35);
      front.add("metalDark", quad([bb, railTop - 0.03, proj], [bb, railTop - 0.03, 0], [bb, railTop + 0.02, 0], [bb, railTop + 0.02, proj]), 1.35);
      // Vertical steel balusters spaced cleanly (0.36 m)
      for (let u = ba + 0.16; u < bb - 0.10; u += 0.36) {
        front.face("metalDark", u - 0.012, u + 0.012, slabTop + 0.22, railTop, proj - 0.02, 1.4);
      }
      if (forceLaundry ? i % 2 === 0 : baySeed % 2 === 0) drawLaundry(front, ba, bb, bottom, proj - 0.18, baySeed);
      if (baySeed % 3 === 1) drawPotPlant(front, bb - 0.24, slabTop, proj - 0.22, baySeed);
      if (baySeed % 4 === 2 && w > 1.5) drawAcBox(front, ba + 0.42, headY - 0.28, scheme.primary);
      if (floor === floors - 1 && i === 0 && baySeed % 3 === 2) {
        drawDishAerial(front, ba + 0.18, railTop, proj - 0.06, baySeed);
      }
    }
  }

  if (near45 && floor === 1 && floorSeed % 3 !== 0) {
    drawCableBundle(front, width, bottom + 0.05, floorSeed);
  }
}
