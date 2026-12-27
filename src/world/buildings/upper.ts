import type { Matrix4 } from "three/webgpu";
import { bar, box, cylinder, move, quad } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import { scaleTint } from "./geometry.ts";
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
  // On 3+ storey buildings, occasionally enclose the top balcony with tin or add a different floor style.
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
  detail: boolean;
  civil: boolean;
  scheme: ColourScheme;
  weather: Weathering;
}

/** Compact terracotta pot with green leafy plant tuft (~26 tris). */
function drawPotPlant(front: FrontFacade, x: number, y: number, z: number, seed: number) {
  front.add("wallWhite", cylinder(0.11, 0.14, 0.24, 6, [x, y, z]), [0.54, 0.24, 0.12]);
  const green: Point3 = seed % 2 === 0 ? [0.22, 0.46, 0.16] : [0.28, 0.50, 0.18];
  front.solid("wallWhite", 0.28, 0.22, 0.20, [x, y + 0.34, z], green);
  front.solid("wallWhite", 0.18, 0.26, 0.18, [x + (seed % 2 ? 0.05 : -0.05), y + 0.44, z], scaleTint(green, 1.12));
}

/** Clothesline with 2-3 colourful Kerala garments (mundu/sari/shirt) hanging over a balcony. */
function drawLaundry(front: FrontFacade, a: number, b: number, y: number, z: number, seed: number) {
  const w = b - a;
  if (w < 1.35) return;
  const lineY = y + 1.46;
  front.add("metalDark", bar([a + 0.08, lineY, z], [b - 0.08, lineY - 0.07, z], 0.015), 1.1);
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

/** Wall-mounted split-AC outdoor condenser unit with fan grille and twin L-brackets. */
function drawAcBox(front: FrontFacade, x: number, y: number, tint: Point3) {
  front.solid("wallGrey", 0.70, 0.46, 0.26, [x, y, 0.15], scaleTint(tint, 1.05));
  // Dark fan grille circle / slats on front face
  front.face("metalDark", x - 0.24, x + 0.08, y - 0.16, y + 0.16, 0.286, 0.42);
  front.face("metalDark", x + 0.14, x + 0.28, y - 0.14, y + 0.14, 0.286, 0.62);
  for (const dx of [-0.22, 0.22]) {
    front.solid("metalDark", 0.04, 0.05, 0.30, [x + dx, y - 0.25, 0.15], 0.82);
  }
}

/** Compact DTH satellite dish aerial (~24 tris) mounted on a balcony corner or upper wall. */
function drawDishAerial(front: FrontFacade, x: number, y: number, z: number, seed: number) {
  const yaw = ((seed % 5) - 2) * 0.22;
  // Wall/rail stem + tilted parabolic disc + LNB arm
  front.solid("metalDark", 0.035, 0.24, 0.035, [x, y + 0.12, z], 0.9);
  const disc = move(cylinder(0.26, 0.24, 0.035, 6, [0, -0.018, 0]), [x, y + 0.28, z + 0.12], yaw, 1.18, 0);
  front.add("paint", disc, [0.84, 0.86, 0.88]);
  front.add("metalDark", bar([x, y + 0.24, z + 0.12], [x + Math.sin(yaw) * 0.22, y + 0.34, z + 0.34], 0.022), 0.75);
}

/** Upper-floor sagging black cable bundle running across the wall band. */
function drawCableBundle(front: FrontFacade, width: number, y: number, seed: number) {
  if (width < 3.0) return;
  const spans = Math.min(3, Math.max(1, Math.floor(width / 4.4)));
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
      front.add("metalDark", bar(pts[s], pts[s + 1], 0.018), 0.30);
    }
  }
}

/** Renders one complete upper floor in one of 7 Kerala architectural types. */
export function dressUpperFloor(input: UpperFloorInput): void {
  const {
    batch, front, atlas, place, buildingId, wallIndex, floor, floors,
    width, count, bay, bottom, top, distanceToRoad, detail, civil, scheme, weather,
  } = input;

  const storey = top - bottom;
  const floorType = upperTypeFor(buildingId, floor, floors, civil);
  const floorSeed = hashSeed(buildingId, wallIndex * 19 + floor, 83);
  const rand = seededRand(buildingId, wallIndex * 19 + floor, 97);
  const proj = Math.min(0.78, Math.max(0.28, distanceToRoad - 0.75));
  const railH = 0.95; // Real size: balcony rail 0.95 m

  // --- TYPE 6: Blue or green reflective glass curtain front ---
  if (floorType === "glassFront") {
    const greenGlass = hashSeed(buildingId, 101) % 2 === 0;
    const glassTint: Point3 = greenGlass ? [0.40, 1.48, 1.16] : [0.46, 1.24, 2.22];
    const spandrelH = Math.min(0.68, storey * 0.22);
    const bandTop = top - 0.20;
    const bandLow = bottom + spandrelH;
    // Two-colour spandrel band below the glass
    front.face("paint", 0, width, bottom, bandLow, 0.02, scaleTint(scheme.trim, 0.96));
    front.face("paint", 0, width, bandTop, top, 0.02, scaleTint(scheme.trim, 0.85));
    // Continuous reflective blue/green curtain wall
    const edgePad = Math.min(0.28, width * 0.05);
    front.face(scheme.surface, 0, edgePad, bandLow, bandTop, 0, scaleTint(scheme.primary, 0.90));
    front.face(scheme.surface, width - edgePad, width, bandLow, bandTop, 0, scaleTint(scheme.primary, 0.90));
    front.face("glass", edgePad, width - edgePad, bandLow, bandTop, 0.025, glassTint);
    if (detail) {
      const panes = Math.max(2, Math.round((width - 2 * edgePad) / 1.15));
      for (let k = 0; k <= panes; k++) {
        const u = edgePad + ((width - 2 * edgePad) * k) / panes;
        front.solid("metalDark", 0.048, bandTop - bandLow + 0.04, 0.06, [u, (bandLow + bandTop) / 2, 0.035], 1.55);
      }
      front.solid("metalDark", width - 2 * edgePad, 0.045, 0.05, [width / 2, bandLow + (bandTop - bandLow) * 0.56, 0.038], 1.55);
      // Horizontal floor mullion bar
      front.solid("concrete", width, 0.12, 0.18, [width / 2, top - 0.06, 0.04], 0.78);
    }
    return;
  }

  // --- TYPE 3: Long shared corridor with doors ---
  if (floorType === "corridor") {
    const backZ = -0.34;
    const corrTop = top - 0.22;
    // Recessed back corridor wall
    weatheredPlaster(front, scheme.surface, 0, width, bottom, corrTop, backZ, { ...weather, base: scaleTint(scheme.primary, 0.72) }, detail);
    // Projecting floor slab & ceiling soffit
    front.solid("concrete", width, 0.14, proj + 0.36, [width / 2, bottom + 0.07, (proj - 0.34) / 2], 0.78);
    front.solid("concrete", width, 0.16, proj + 0.36, [width / 2, top - 0.08, (proj - 0.34) / 2], 0.74);
    // Continuous 0.95 m corridor parapet / steel rail
    const railLow = bottom + 0.14;
    const railTop = bottom + railH;
    const solidParapet = hashSeed(buildingId, 107) % 2 === 0;
    if (solidParapet || !detail) {
      front.face(scheme.surface, 0, width, railLow, railTop - 0.08, proj, scaleTint(scheme.primary, 0.88));
      front.solid("concrete", width + 0.04, 0.08, 0.16, [width / 2, railTop - 0.04, proj - 0.04], scaleTint(scheme.trim, 0.95));
    } else {
      // Half masonry knee wall + upper steel rail bars to 0.95 m
      front.face(scheme.surface, 0, width, railLow, bottom + 0.42, proj, scaleTint(scheme.primary, 0.86));
      front.solid("metalDark", width, 0.045, 0.05, [width / 2, railTop, proj - 0.02], 1.4);
      front.solid("metalDark", width, 0.032, 0.035, [width / 2, bottom + 0.68, proj - 0.02], 1.3);
      const bars = Math.min(36, Math.max(4, Math.floor(width / 0.34)));
      for (let k = 0; k <= bars; k++) {
        const u = 0.08 + ((width - 0.16) * k) / bars;
        front.face("metalDark", u - 0.012, u + 0.012, bottom + 0.42, railTop, proj - 0.015, 1.35);
      }
    }
    // Corridor structural columns & back doors
    for (let i = 0; i <= count; i++) {
      const cx = Math.min(width - 0.11, Math.max(0.11, i * bay));
      front.solid(scheme.surface, 0.22, corrTop - railLow, 0.22, [cx, (railLow + corrTop) / 2, proj - 0.11], scaleTint(scheme.trim, 0.92));
    }
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * bay;
      const doorW = Math.min(0.92, bay * 0.34);
      const winW = Math.min(0.95, bay * 0.32);
      // Recessed corridor room door
      front.face("wallWhite", x - bay * 0.22 - doorW / 2, x - bay * 0.22 + doorW / 2, railLow, Math.min(corrTop - 0.15, bottom + 2.15), backZ + 0.015, [0.40, 0.24, 0.14]);
      // Window beside the door
      if (bay > 2.2) {
        front.face("window", x + bay * 0.20 - winW / 2, x + bay * 0.20 + winW / 2, bottom + 0.95, Math.min(corrTop - 0.22, bottom + 2.08), backZ + 0.015, rand(0.60, 0.92));
      }
      if (detail) {
        // Warm corridor ceiling tube strip in alternate bays
        if ((i + floor) % 2 === 0) {
          batch.add(atlas.material, atlas.solid(box(0.76, 0.028, 0.04, [x, corrTop - 0.06, proj * 0.45]), "#ffefc8"), 1, place);
        }
        if ((floorSeed + i) % 4 === 1) drawPotPlant(front, i * bay + 0.34, railLow, proj - 0.18, floorSeed + i);
      }
    }
    if (detail && floor === 1 && floorSeed % 3 === 0) drawCableBundle(front, width, bottom + 0.04, floorSeed);
    return;
  }

  // --- TYPE 4: Sliding aluminium windows in a continuous band with sun shade (chajja) ---
  if (floorType === "aluminiumBand") {
    const sillY = bottom + storey * 0.30;
    const headY = bottom + storey * 0.78;
    weatheredPlaster(front, scheme.surface, 0, width, bottom, sillY, 0, weather, detail);
    weatheredPlaster(front, scheme.surface, 0, width, headY, top, 0, weather, detail);
    const pad = Math.min(0.32, width * 0.06);
    weatheredPlaster(front, scheme.surface, 0, pad, sillY, headY, 0, weather, false);
    weatheredPlaster(front, scheme.surface, width - pad, width, sillY, headY, 0, weather, false);

    const depth = detail ? 0.18 : 0.08;
    recessBox(front, scheme.surface, pad, width - pad, sillY, headY, depth, scheme.primary);
    front.face("window", pad, width - pad, sillY, headY, -depth, rand(0.65, 0.95));
    // Projecting concrete sunshade (chajja) & sill running across the band
    front.solid("concrete", width - 2 * pad + 0.28, 0.10, detail ? 0.56 : 0.34, [width / 2, headY + 0.09, detail ? 0.24 : 0.14], scaleTint(scheme.trim, 0.92));
    front.solid("concrete", width - 2 * pad + 0.18, 0.075, 0.22, [width / 2, sillY - 0.035, 0.06], 0.80);

    if (detail) {
      const panels = Math.max(2, Math.round((width - 2 * pad) / 0.85));
      for (let k = 0; k <= panels; k++) {
        const u = pad + ((width - 2 * pad) * k) / panels;
        front.face("metalDark", u - 0.02, u + 0.02, sillY, headY, -depth + 0.035, 1.65);
      }
      // Horizontal aluminium sliding track + transom
      front.face("metalDark", pad, width - pad, headY - 0.32, headY - 0.28, -depth + 0.04, 1.55);
      // Chajja side cheek brackets
      for (const sx of [pad - 0.10, width - pad + 0.10]) {
        front.solid("concrete", 0.07, 0.28, 0.34, [sx, headY - 0.04, 0.15], 0.72);
      }
      if (width > 3.2 && (floorSeed % 2 === 0)) {
        drawAcBox(front, width - pad - 0.55, sillY - 0.42, scheme.primary);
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

  // Continuous horizontal plaster bands below sills and above heads
  weatheredPlaster(front, scheme.surface, 0, width, bottom, sillY, 0, weather, detail);
  weatheredPlaster(front, scheme.surface, 0, width, headY, top, 0, weather, detail);
  // Floor trim band
  if (detail || floor === floors - 1) {
    front.solid("concrete", width, 0.11, 0.22, [width / 2, top - 0.04, 0.05], scaleTint(scheme.trim, 0.90));
  }

  for (let i = 0; i < count; i++) {
    const start = i * bay, end = start + bay, x = (start + end) / 2;
    const baySeed = hashSeed(buildingId, wallIndex * 29 + floor * 11 + i, 61);
    const pier = Math.min(isBalconyType ? 0.48 : 0.76, bay * 0.28);
    const a = start + pier / 2, b = end - pier / 2, w = b - a;
    weatheredPlaster(front, scheme.surface, start, a, sillY, headY, 0, weather, false);
    weatheredPlaster(front, scheme.surface, b, end, sillY, headY, 0, weather, false);
    if (w < 0.65) continue;

    // --- TYPE 5: Wooden shutters ---
    if (floorType === "woodShutters") {
      const depth = detail ? 0.20 : 0.08;
      recessBox(front, scheme.surface, a, b, sillY, headY, depth, scheme.primary);
      front.face("window", a, b, sillY, headY, -depth, rand(0.55, 0.88));
      const woodTint: Point3 = baySeed % 3 === 0 ? [0.24, 0.46, 0.48] : baySeed % 3 === 1 ? [0.46, 0.26, 0.14] : [0.36, 0.22, 0.13];
      const leafW = Math.min(0.42, w * 0.34);
      // Left and right wooden shutter leaves (some partly closed over the window, some folded open on the wall)
      const closed = baySeed % 4 === 0;
      if (closed) {
        front.face("wallWhite", a + 0.02, x - 0.02, sillY + 0.02, headY - 0.02, -depth + 0.04, woodTint);
        front.face("wallWhite", x + 0.02, b - 0.02, sillY + 0.02, headY - 0.02, -depth + 0.04, scaleTint(woodTint, 0.94));
      } else {
        // Open shutter leaves flanking the window
        front.face("wallWhite", Math.max(start + 0.04, a - leafW), a + 0.02, sillY, headY, 0.025, woodTint);
        front.face("wallWhite", b - 0.02, Math.min(end - 0.04, b + leafW), sillY, headY, 0.025, scaleTint(woodTint, 0.94));
        if (detail) {
          // Horizontal iron window security bars
          for (let k = 1; k <= 3; k++) {
            const by = sillY + ((headY - sillY) * k) / 4;
            front.face("metalDark", a, b, by - 0.012, by + 0.012, -depth + 0.05, 0.85);
          }
          // Shutter louvered horizontal strips
          for (let k = 1; k <= 3; k++) {
            const ly = sillY + ((headY - sillY) * k) / 4;
            front.face("metalDark", Math.max(start + 0.06, a - leafW + 0.04), a - 0.02, ly - 0.01, ly + 0.01, 0.032, 0.55);
            front.face("metalDark", b + 0.02, Math.min(end - 0.06, b + leafW - 0.04), ly - 0.01, ly + 0.01, 0.032, 0.55);
          }
        }
      }
      // Concrete chajja sunshade & sill
      front.solid("concrete", w + 0.26, 0.09, detail ? 0.44 : 0.26, [x, headY + 0.09, detail ? 0.18 : 0.10], scaleTint(scheme.trim, 0.90));
      front.solid("concrete", w + 0.14, 0.07, 0.20, [x, sillY - 0.03, 0.05], 0.80);
      if (detail && baySeed % 5 === 0) drawAcBox(front, x + w * 0.22, sillY - 0.36, scheme.primary);
      continue;
    }

    // --- BALCONY TYPES (balconySteel, balconyJali, tinBalcony) ---
    const hasBayBalcony = (baySeed % 4 !== 0) || count === 1;
    if (!hasBayBalcony) {
      // Alternate non-balcony bay gets a neat barred window + chajja so the rhythm breathes
      const winLow = bottom + storey * 0.30;
      weatheredPlaster(front, scheme.surface, a, b, sillY, winLow, 0, weather, false);
      recessBox(front, scheme.surface, a, b, winLow, headY, detail ? 0.18 : 0.08, scheme.primary);
      front.face("window", a, b, winLow, headY, detail ? -0.18 : -0.08, rand(0.58, 0.90));
      front.solid("concrete", w + 0.22, 0.085, detail ? 0.42 : 0.24, [x, headY + 0.09, detail ? 0.17 : 0.09], 0.84);
      if (detail && baySeed % 3 === 1) drawAcBox(front, x, winLow - 0.38, scheme.primary);
      continue;
    }

    const depth = detail ? 0.22 : 0.09;
    recessBox(front, scheme.surface, a, b, sillY, headY, depth, scheme.primary);
    front.face("window", a, b, sillY, headY, -depth, rand(0.56, 0.88));
    // Projecting concrete balcony floor slab
    const balW = w + 0.22;
    const ba = x - balW / 2, bb = x + balW / 2;
    front.solid("concrete", balW, 0.13, proj, [x, bottom + 0.09, proj / 2], 0.80);
    const slabTop = bottom + 0.155;
    const railTop = bottom + railH;

    // --- TYPE 7: Closed-in balcony with corrugated tin sheet ---
    if (floorType === "tinBalcony") {
      const tinTint: Point3 = baySeed % 3 === 0 ? [0.68, 0.94, 1.30] : baySeed % 3 === 1 ? [0.66, 1.08, 0.88] : [1.05, 1.02, 0.96];
      const encTop = top - 0.18;
      // Front corrugated tin enclosure sheet + side returns
      const winA = ba + balW * 0.22, winB = bb - balW * 0.22;
      const winLow = slabTop + 0.88;
      const winHigh = Math.min(encTop - 0.24, winLow + 1.12);
      if (winHigh > winLow + 0.2) {
        front.face("shutter", ba, bb, slabTop, winLow, proj, tinTint);
        front.face("shutter", ba, winA, winLow, winHigh, proj, tinTint);
        front.face("shutter", winB, bb, winLow, winHigh, proj, tinTint);
        front.face("shutter", ba, bb, winHigh, encTop, proj, scaleTint(tinTint, 0.92));
        // Cutout dark vent window inside the tin enclosure
        front.face("window", winA, winB, winLow, winHigh, proj - 0.05, 0.65);
      } else {
        front.face("shutter", ba, bb, slabTop, encTop, proj, tinTint);
      }
      // Tin side walls
      front.add("shutter", quad([ba, slabTop, 0], [ba, slabTop, proj], [ba, encTop, proj], [ba, encTop, 0]), scaleTint(tinTint, 0.78));
      front.add("shutter", quad([bb, slabTop, proj], [bb, slabTop, 0], [bb, encTop, 0], [bb, encTop, proj]), scaleTint(tinTint, 0.82));
      if (detail) {
        // Thin steel corner angle posts & sloped tin rain hood over the cutout
        for (const sx of [ba + 0.02, bb - 0.02]) {
          front.solid("metalDark", 0.04, encTop - slabTop, 0.04, [sx, (slabTop + encTop) / 2, proj], 0.95);
        }
        if (winHigh > winLow + 0.2) {
          front.add("shutter", quad([winA - 0.08, winHigh + 0.02, proj + 0.34], [winB + 0.08, winHigh + 0.02, proj + 0.34], [winB + 0.08, winHigh + 0.16, proj], [winA - 0.08, winHigh + 0.16, proj]), scaleTint(tinTint, 1.05));
        }
      }
      continue;
    }

    // --- TYPE 2: Balcony with pierced concrete (jali) railing (0.95 m) ---
    if (floorType === "balconyJali") {
      if (!detail) {
        front.face(scheme.surface, ba, bb, slabTop, railTop, proj, scaleTint(scheme.primary, 0.90));
        front.solid("concrete", balW + 0.04, 0.07, 0.14, [x, railTop, proj - 0.03], scaleTint(scheme.trim, 0.95));
      } else {
        const kneeTop = slabTop + 0.26;
        const capBot = railTop - 0.08;
        // Solid lower plinth + concrete top coping
        front.face(scheme.surface, ba, bb, slabTop, kneeTop, proj, scaleTint(scheme.primary, 0.88));
        front.solid("concrete", balW + 0.04, 0.08, 0.16, [x, railTop - 0.04, proj - 0.04], scaleTint(scheme.trim, 0.96));
        // Side returns
        for (const sx of [ba + 0.04, bb - 0.04]) {
          front.solid(scheme.surface, 0.08, railTop - slabTop, proj, [sx, (slabTop + railTop) / 2, proj / 2], scaleTint(scheme.primary, 0.82));
        }
        // Pierced concrete jali lattice (vertical fins + mid horizontal rail leaving open slots)
        const slots = Math.max(3, Math.min(8, Math.round(balW / 0.32)));
        for (let k = 0; k <= slots; k++) {
          const u = ba + (balW * k) / slots;
          front.solid("concrete", 0.08, capBot - kneeTop, 0.09, [u, (kneeTop + capBot) / 2, proj - 0.04], scaleTint(scheme.primary, 0.92));
        }
        front.solid("concrete", balW, 0.065, 0.09, [x, (kneeTop + capBot) / 2, proj - 0.04], scaleTint(scheme.primary, 0.88));
        // Potted plants & occasional dish aerial
        if (baySeed % 2 === 0) drawPotPlant(front, ba + 0.24, slabTop, proj - 0.22, baySeed);
        if (baySeed % 5 === 1) drawLaundry(front, ba, bb, bottom, proj - 0.16, baySeed);
        if (floor === floors - 1 && i === count - 1 && baySeed % 3 === 0) {
          drawDishAerial(front, bb - 0.16, railTop, proj - 0.06, baySeed);
        }
      }
      continue;
    }

    // --- TYPE 1: Balcony with steel railing (0.95 m) ---
    if (!detail) {
      front.face(scheme.surface, ba, bb, slabTop, slabTop + 0.22, proj, scaleTint(scheme.trim, 0.88));
      front.solid("metalDark", balW, 0.05, 0.05, [x, railTop, proj - 0.02], 1.4);
      front.face("metalDark", ba, bb, slabTop + 0.22, railTop, proj - 0.02, 0.72);
    } else {
      front.face(scheme.surface, ba, bb, slabTop, slabTop + 0.22, proj, scaleTint(scheme.trim, 0.90));
      front.solid("metalDark", balW, 0.05, 0.05, [x, railTop, proj - 0.02], 1.45);
      front.solid("metalDark", balW, 0.03, 0.03, [x, slabTop + 0.26, proj - 0.02], 1.35);
      // Steel side frames
      for (const sx of [ba + 0.02, bb - 0.02]) {
        front.solid("metalDark", 0.04, railTop - slabTop, 0.04, [sx, (slabTop + railTop) / 2, proj - 0.02], 1.35);
        front.solid("metalDark", 0.035, 0.04, proj, [sx, railTop, proj / 2], 1.35);
      }
      // Vertical steel balusters
      const step = 0.24;
      for (let u = ba + 0.18; u < bb - 0.12; u += step) {
        front.face("metalDark", u - 0.011, u + 0.011, slabTop + 0.22, railTop, proj - 0.02, 1.4);
      }
      // Laundry line, potted plants, AC box, or DTH dish aerial
      if (baySeed % 2 === 0) drawLaundry(front, ba, bb, bottom, proj - 0.18, baySeed);
      if (baySeed % 3 === 1) drawPotPlant(front, bb - 0.24, slabTop, proj - 0.22, baySeed);
      if (baySeed % 4 === 2 && w > 1.5) drawAcBox(front, ba + 0.42, headY - 0.28, scheme.primary);
      if (floor === floors - 1 && i === 0 && baySeed % 3 === 2) {
        drawDishAerial(front, ba + 0.18, railTop, proj - 0.06, baySeed);
      }
    }
  }

  // Cable bundle looping below the 1st-floor ledge on detailed fronts
  if (detail && floor === 1 && floorSeed % 3 !== 0) {
    drawCableBundle(front, width, bottom + 0.05, floorSeed);
  }
}
