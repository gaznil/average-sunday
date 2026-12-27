import type { Matrix4 } from "three/webgpu";
import { cylinder, quad } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import { shopLight } from "../street/openShop.ts";
import { BOX_LEDGE, BOX_OVERHANG, BOX_POST, BOX_STEP, BOX_WALL, scaleTint } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";
import { interiorFor } from "./interiorArt.ts";
import type { Interior } from "./interiorArt.ts";
import { SHOP_NAMES } from "./names.ts";
import { hashSeed, recessBox, seededRand } from "./paints.ts";
import type { ColourScheme, FrontFacade } from "./paints.ts";
import { INVENTED_NAMES } from "./signAtlas.ts";
import type { makeSignAtlas } from "./signAtlas.ts";
import { addShopInterior } from "./storefront.ts";

export type BayKind =
  | "textile"
  | "provision"
  | "fruit"
  | "bakery"
  | "medical"
  | "mobile"
  | "tailor"
  | "hardware"
  | "barber"
  | "tea"
  | "jewellery"
  | "shutter"
  | "stair";

const OPEN_KINDS: readonly BayKind[] = [
  "textile", "provision", "fruit", "bakery", "medical", "mobile",
  "tailor", "hardware", "barber", "tea", "jewellery",
];

type Atlas = ReturnType<typeof makeSignAtlas>;

export const TRADE_BOARD_COLOURS: readonly Point3[] = [
  [0.68, 0.16, 0.34],
  [0.18, 0.44, 0.24],
  [0.58, 0.22, 0.16],
  [0.16, 0.52, 0.42],
  [0.14, 0.34, 0.72],
  [0.36, 0.26, 0.48],
  [0.26, 0.36, 0.46],
  [0.52, 0.30, 0.14],
  [0.38, 0.10, 0.14],
];

const TRADE_COLOURS: Record<BayKind, { board: Point3; accent: string }> = {
  textile: { board: [0.68, 0.16, 0.34], accent: "#f6d88b" },
  provision: { board: [0.18, 0.44, 0.24], accent: "#e8c468" },
  fruit: { board: [0.22, 0.50, 0.18], accent: "#f2b838" },
  bakery: { board: [0.58, 0.22, 0.16], accent: "#f2d29b" },
  medical: { board: [0.16, 0.52, 0.42], accent: "#e8fff4" },
  mobile: { board: [0.14, 0.34, 0.72], accent: "#f29c2b" },
  tailor: { board: [0.36, 0.26, 0.48], accent: "#e8cf9c" },
  hardware: { board: [0.26, 0.36, 0.46], accent: "#e4842c" },
  barber: { board: [0.20, 0.32, 0.56], accent: "#d94a42" },
  tea: { board: [0.52, 0.30, 0.14], accent: "#f5c85c" },
  jewellery: { board: [0.38, 0.10, 0.14], accent: "#f2cb63" },
  shutter: { board: [0.32, 0.36, 0.40], accent: "#c9c0a8" },
  stair: { board: [0.36, 0.35, 0.32], accent: "#b8ae9c" },
};

function kindFromCategory(category: string): BayKind {
  const c = category.toLowerCase();
  if (c.includes("textile") || c.includes("cloth") || c.includes("foot")) return "textile";
  if (c.includes("provision") || c.includes("store")) return "provision";
  if (c.includes("fruit") || c.includes("juice")) return "fruit";
  if (c.includes("bak")) return "bakery";
  if (c.includes("pharm") || c.includes("medic")) return "medical";
  if (c.includes("mobil") || c.includes("elec") || c.includes("optic")) return "mobile";
  if (c.includes("tailor")) return "tailor";
  if (c.includes("hardw") || c.includes("cycle")) return "hardware";
  if (c.includes("barber") || c.includes("saloon")) return "barber";
  if (c.includes("tea") || c.includes("hotel") || c.includes("rest") || c.includes("dairy") || c.includes("booth")) return "tea";
  if (c.includes("jewel") || c.includes("bank") || c.includes("atm")) return "jewellery";
  return "provision";
}

export function interiorForBay(kind: BayKind): Interior {
  switch (kind) {
    case "textile":
    case "tailor": return "textile";
    case "medical": return "pharmacy";
    case "hardware": return "hardware";
    case "bakery": return "bakery";
    case "mobile": return "mobile";
    case "provision":
    case "fruit": return "provisions";
    case "tea": return "cafe";
    case "jewellery":
    case "barber": return "bank";
    default: return "provisions";
  }
}

function signCategory(art: number): string | undefined {
  if (art < SHOP_NAMES.length) return SHOP_NAMES[art].category;
  const inv = INVENTED_NAMES[art - SHOP_NAMES.length - 1];
  return inv?.category;
}

/** Deterministic bay count shared between sign assignment in index.ts and rendering in facades.ts. */
export function bayCountFor(
  buildingId: number,
  wallIndex: number,
  width: number,
  civil: boolean,
  near45: boolean,
  minCount = 0,
): number {
  if (width < 1.65) return 0;
  const wallRand = seededRand(buildingId, wallIndex, 3);
  const targetBay = civil ? 3.5 : near45 ? wallRand(2.85, 3.40) : wallRand(3.05, 3.65);
  return Math.max(minCount, Math.max(1, Math.round(width / targetBay)));
}

/** Deterministic bay kind from building id, wall index and bay index; adjacent bays never repeat. */
export function bayKindFor(
  buildingId: number,
  wallIndex: number,
  bayIndex: number,
  bayCount: number,
  floors: number,
  signArt?: number,
): BayKind {
  if (signArt !== undefined) {
    const cat = signCategory(signArt);
    if (cat) return kindFromCategory(cat);
  }
  // Multi-storey buildings get one narrow stair entrance at an end bay.
  if (floors > 1 && bayCount >= 3 && bayIndex === bayCount - 1 && hashSeed(buildingId, wallIndex, 91) % 3 !== 0) {
    return "stair";
  }
  const h = hashSeed(buildingId, wallIndex * 13 + bayIndex, 47);
  // Roughly 1 in 4 unsigned bays is a closed steel shutter.
  if (h % 4 === 0) return "shutter";
  const pick = (h + bayIndex * 3) % OPEN_KINDS.length;
  const prev = bayIndex > 0 ? (hashSeed(buildingId, wallIndex * 13 + bayIndex - 1, 47) + (bayIndex - 1) * 3) % OPEN_KINDS.length : -1;
  return OPEN_KINDS[pick === prev ? (pick + 1) % OPEN_KINDS.length : pick];
}

/** Exact shop-board local rectangle for both Box3 collision guards and rendering. */
export function boardDimensions(opts: {
  bayIndex: number;
  bayCount: number;
  start: number;
  end: number;
  storey: number;
  band: number;
  baySeed: number;
  isRealSign: boolean;
}) {
  const { bayIndex, bayCount, start, end, storey, band, baySeed, isRealSign } = opts;
  const bayW = end - start;
  const x = (start + end) / 2;
  const atEnd = bayIndex === 0 || bayIndex === bayCount - 1;
  const inset = isRealSign ? 0.44 : atEnd ? (bayCount === 1 ? 0.72 : 0.60) : 0.50;
  const boardW = Math.max(0.45, Math.min(bayW - inset, isRealSign ? 4.1 : 3.9));
  const desiredH = 0.62 + (baySeed % 4) * 0.08;
  const maxH = band > 0.05 ? Math.min(0.86, band * 0.88) : 0.44;
  const boardH = Math.max(0.26, Math.min(maxH, Math.min(desiredH, boardW * 0.34)));
  const y = storey - (band > 0.05 ? band * 0.5 : boardH * 0.5 + 0.14);
  return { x, y, w: boardW, h: boardH };
}

export interface GroundBayInput {
  batch: GeometryBatch;
  backdrop?: GeometryBatch;
  front: FrontFacade;
  atlas: Atlas;
  place: Matrix4;
  buildingId: number;
  wallIndex: number;
  bayIndex: number;
  bayCount: number;
  floors: number;
  start: number;
  end: number;
  storey: number;
  band: number;
  distanceToRoad: number;
  near45: boolean;
  scheme: ColourScheme;
  signArt?: number;
  isRealSign: boolean;
}

/** Sagging wire run built from 3 lightweight front-facing ribbon quads (6 tris total). */
function wireSpan(front: FrontFacade, a: Point3, b: Point3, sag: number, halfH = 0.011) {
  if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.08) return;
  const pts: Point3[] = [0, 1 / 3, 2 / 3, 1].map((t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ]);
  for (let i = 0; i < 3; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    front.add("metalDark", quad(
      [p0[0], p0[1] - halfH, p0[2]],
      [p1[0], p1[1] - halfH, p1[2]],
      [p1[0], p1[1] + halfH, p1[2]],
      [p0[0], p0[1] + halfH, p0[2]],
    ), 0.35);
  }
}

/** Tin or tarpaulin awning on thin angled struts, sized 1.0 to 1.4 m deep at ~2.5 m height. */
function drawAwning(
  front: FrontFacade,
  a: number,
  b: number,
  wallY: number,
  depth: number,
  scheme: ColourScheme,
  baySeed: number,
  near45: boolean,
) {
  const w = b - a;
  if (w < 0.8 || depth < 0.45) return;
  const slope = depth * 0.28;
  const edgeY = wallY - slope;
  const tarp = scheme.awningTarp !== ((baySeed % 5) === 0);
  const striped = tarp && (scheme.awningStriped || baySeed % 4 === 1);
  const surface = tarp ? "paint" : "shutter";
  const baseTint: Point3 = tarp
    ? scheme.awning
    : [scheme.awning[0] * 0.7 + 0.65, scheme.awning[1] * 0.7 + 0.65, scheme.awning[2] * 0.7 + 0.65];

  if (!near45) {
    // Mid-range awning (45-60 m): 1 top quad + 1 underside quad + 1 front valance = 6 tris!
    front.add(surface, quad([a, edgeY, depth], [b, edgeY, depth], [b, wallY, 0.04], [a, wallY, 0.04]), baseTint);
    front.add("metalDark", quad([a, wallY - 0.02, 0.04], [b, wallY - 0.02, 0.04], [b, edgeY - 0.02, depth], [a, edgeY - 0.02, depth]), 0.55);
    front.face(surface, a, b, edgeY - 0.14, edgeY, depth, scaleTint(baseTint, 0.86));
    return;
  }

  // Close-up awning (<= 45 m): up to 4 striped top/valance strips + 1 shared underside + 2 thin strut quads.
  const strips = striped ? Math.min(4, Math.max(2, Math.round(w / 0.65))) : 1;
  const cream: Point3 = [0.86, 0.80, 0.66];
  for (let i = 0; i < strips; i++) {
    const l = a + (w * i) / strips;
    const r = a + (w * (i + 1)) / strips;
    const tint: Point3 = striped && i % 2 === 1 ? cream : baseTint;
    front.add(surface, quad([l, edgeY, depth], [r, edgeY, depth], [r, wallY, 0.03], [l, wallY, 0.03]), tint);
    front.face(surface, l, r, edgeY - 0.15, edgeY, depth, scaleTint(tint, 0.86));
  }
  front.add("wallGrey", quad([a, wallY - 0.015, 0.03], [b, wallY - 0.015, 0.03], [b, edgeY - 0.015, depth], [a, edgeY - 0.015, depth]), scaleTint(baseTint, 0.62));
  // Thin angled steel support struts (2 tris each instead of 12-tri bars)
  const pipeY = Math.max(1.85, edgeY - 0.34);
  for (const x of [a + 0.12, b - 0.12]) {
    front.add("metalDark", quad([x, pipeY, 0.03], [x, edgeY - 0.01, depth - 0.06], [x, edgeY + 0.02, depth - 0.06], [x, pipeY + 0.03, 0.03]), 0.95);
  }
  // Front eaves lip (hidden back/top omitted)
  front.part("metalDark", w - 0.08, 0.03, 0.03, [(a + b) / 2, edgeY - 0.01, depth - 0.03], 1.05, BOX_LEDGE);
}

/** Raised 0.3 m plinth with concrete step (steps only within 45 m). */
function drawPlinthAndSteps(
  front: FrontFacade,
  a: number,
  b: number,
  plinthH: number,
  distanceToRoad: number,
  scheme: ColourScheme,
  near45: boolean,
) {
  const w = b - a;
  const x = (a + b) / 2;
  if (w < 0.5) return;
  front.face("concrete", a, b, 0, plinthH, 0.01, scaleTint(scheme.trim, 0.68));
  if (!near45) return;
  if (distanceToRoad >= 1.35) {
    // Upper plinth tread + lower concrete step (hidden back & bottom faces omitted: 16 tris instead of 24)
    front.part("concrete", w + 0.06, plinthH, 0.22, [x, plinthH / 2, 0.11], 0.72, BOX_STEP);
    front.part("concrete", w + 0.12, plinthH * 0.5, 0.18, [x, plinthH * 0.25, 0.31], 0.64, BOX_STEP);
  } else {
    front.part("concrete", w + 0.04, plinthH, 0.12, [x, plinthH / 2, 0.06], 0.70, BOX_STEP);
  }
}

/** Compact rolled steel shutter housing box at top of opening + flat side guide strips (<= 45 m only). */
function drawShutterBox(front: FrontFacade, a: number, b: number, low: number, high: number, depth: number, tint: Point3) {
  const w = b - a;
  const x = (a + b) / 2;
  front.part("metalDark", w + 0.10, 0.22, 0.20, [x, high - 0.08, -0.02], 0.78, BOX_OVERHANG);
  front.face("shutter", a + 0.02, b - 0.02, high - 0.26, high - 0.17, -0.07, tint);
  const gz = -Math.min(0.10, depth * 0.22);
  for (const sx of [a + 0.03, b - 0.03]) {
    front.face("metalDark", sx - 0.025, sx + 0.025, low, high, gz, 0.72);
  }
}

/** Compact glowing ceiling fluorescent tube light (4 tris total, <= 45 m only). */
function drawTubeLight(
  batch: GeometryBatch,
  front: FrontFacade,
  atlas: Atlas,
  place: Matrix4,
  x: number,
  w: number,
  high: number,
  z: number,
) {
  const len = Math.min(1.20, w * 0.52);
  if (len < 0.4) return;
  const y = high - 0.10;
  front.face("metalDark", x - len / 2 - 0.03, x + len / 2 + 0.03, y + 0.01, y + 0.045, z, 1.25);
  batch.add(atlas.material, atlas.solid(
    quad([x - len / 2, y - 0.016, z + 0.012], [x + len / 2, y - 0.016, z + 0.012],
      [x + len / 2, y + 0.016, z + 0.012], [x - len / 2, y + 0.016, z + 0.012]),
    "#fff6de",
  ), 1, place);
}

/** Wall-mounted KSEB electrical meter box with dark window and conduit strip (<= 45 m only). */
function drawMeterBox(front: FrontFacade, x: number, baseY: number, topY: number) {
  front.part("wallGrey", 0.24, 0.34, 0.10, [x, baseY, 0.055], 0.88, BOX_WALL);
  front.face("metalDark", x - 0.07, x + 0.07, baseY - 0.02, baseY + 0.09, 0.11, 0.42);
  if (topY > baseY + 0.25) {
    front.face("metalDark", x - 0.015, x + 0.015, baseY + 0.17, topY, 0.02, 0.65);
  }
}

/** Trade-specific foreground shop fittings and props (low-tri, <= 45 m only). */
function drawShopProps(
  batch: GeometryBatch,
  front: FrontFacade,
  atlas: Atlas,
  place: Matrix4,
  kind: BayKind,
  a: number,
  b: number,
  low: number,
  high: number,
  depth: number,
  baySeed: number,
) {
  const w = b - a;
  const x = (a + b) / 2;
  const frontZ = -depth * 0.36;
  const backZ = -depth + 0.04;

  const counter = (cx: number, cw: number, ch: number, cz: number, bodyTint: Point3, glassTop = false) => {
    if (cw < 0.35) return;
    front.part("wallWhite", cw, ch, 0.34, [cx, low + ch / 2, cz], bodyTint, BOX_STEP);
    front.part("concrete", cw + 0.04, 0.04, 0.38, [cx, low + ch + 0.02, cz], 0.92, BOX_LEDGE);
    if (glassTop) {
      const gh = 0.34;
      front.face("glass", cx - cw / 2 + 0.04, cx + cw / 2 - 0.04, low + ch + 0.04, low + ch + gh, cz + 0.18, [0.95, 1.15, 1.25]);
      front.part("metalDark", cw, 0.026, 0.36, [cx, low + ch + gh, cz], 1.55, BOX_LEDGE);
    }
  };

  if (kind === "textile") {
    const cloths: Point3[] = [[0.86, 0.24, 0.34], [0.94, 0.72, 0.22], [0.18, 0.56, 0.64], [0.74, 0.24, 0.58]];
    for (let i = 0; i < 3; i++) {
      const cx = a + 0.28 + (w - 0.56) * (i / 2);
      front.face("wallWhite", cx - 0.16, cx + 0.16, low + 0.95, high - 0.32, frontZ + 0.06, cloths[(baySeed + i) % cloths.length]);
    }
    // Two stylized display dummies flanking the entrance (5-sided open cylinders)
    for (const side of [-1, 1]) {
      const dx = x + side * Math.min(w * 0.34, 0.85);
      const dress = cloths[(baySeed + (side > 0 ? 1 : 2)) % cloths.length];
      front.add("wallWhite", cylinder(0.14, 0.09, 0.92, 5, [dx, low + 0.16, frontZ + 0.12], true), dress);
      front.add("wallWhite", cylinder(0.10, 0.12, 0.36, 5, [dx, low + 1.08, frontZ + 0.12], true), scaleTint(dress, 1.12));
    }
    return;
  }

  if (kind === "provision") {
    // Two burlap rice sacks + counter + hanging snack packet strings (3 strings x 3 packets)
    const sackTint: Point3 = [0.76, 0.64, 0.44];
    for (let i = 0; i < 2; i++) {
      const sx = a + 0.30 + i * 0.38;
      if (sx > b - 0.25) break;
      const sh = 0.58 + i * 0.10;
      front.add("wallWhite", cylinder(0.17, 0.13, sh, 5, [sx, low, frontZ + 0.14]), scaleTint(sackTint, 0.92 + i * 0.10));
    }
    counter(b - Math.min(w * 0.32, 0.65), Math.min(w * 0.42, 1.05), 0.82, frontZ - 0.06, [0.58, 0.44, 0.28]);
    const packCols: Point3[] = [[0.92, 0.26, 0.18], [0.95, 0.78, 0.18], [0.22, 0.64, 0.28], [0.20, 0.46, 0.86]];
    const strings = Math.min(4, Math.max(2, Math.floor(w / 0.68)));
    for (let s = 0; s < strings; s++) {
      const px = a + 0.30 + ((w - 0.60) * s) / Math.max(1, strings - 1);
      for (let k = 0; k < 3; k++) {
        const py = high - 0.36 - k * 0.18;
        front.face("paint", px - 0.065, px + 0.065, py - 0.11, py, 0.04, packCols[(baySeed + s + k) % packCols.length]);
      }
    }
    return;
  }

  if (kind === "fruit") {
    // Hanging Kerala banana bunches (5-sided tapered clusters) + fruit stand
    const bunches = Math.min(3, Math.max(2, Math.floor(w / 0.82)));
    for (let i = 0; i < bunches; i++) {
      const bx = a + 0.36 + ((w - 0.72) * i) / Math.max(1, bunches - 1);
      const green = (baySeed + i) % 3 === 0;
      const bTint: Point3 = green ? [0.46, 0.68, 0.20] : [0.96, 0.78, 0.18];
      front.face("metalDark", bx - 0.01, bx + 0.01, high - 0.44, high - 0.12, 0.08, 0.55);
      front.add("paint", cylinder(0.08, 0.14, 0.34, 5, [bx, high - 0.78, 0.08]), bTint);
    }
    const sw = Math.min(w - 0.30, 1.9);
    front.part("wallWhite", sw, 0.54, 0.42, [x, low + 0.27, frontZ + 0.06], [0.54, 0.36, 0.20], BOX_STEP);
    const fruits: Point3[] = [[0.92, 0.44, 0.12], [0.76, 0.18, 0.16], [0.34, 0.66, 0.22]];
    for (let i = 0; i < 3; i++) {
      const fx = x - sw * 0.32 + (sw * 0.64 * i) / 2;
      front.part("paint", sw * 0.26, 0.15, 0.32, [fx, low + 0.62, frontZ + 0.08], fruits[(baySeed + i) % fruits.length], BOX_STEP);
    }
    return;
  }

  if (kind === "bakery") {
    const cw = Math.min(w - 0.36, 1.85);
    counter(x - w * 0.05, cw, 0.80, frontZ + 0.04, [0.72, 0.54, 0.36], true);
    if (cw >= 0.40) {
      batch.add(atlas.material, atlas.solid(
        quad([x - w * 0.05 - cw / 2 + 0.08, low + 0.94, frontZ + 0.14], [x - w * 0.05 + cw / 2 - 0.08, low + 0.94, frontZ + 0.14],
          [x - w * 0.05 + cw / 2 - 0.08, low + 1.00, frontZ + 0.14], [x - w * 0.05 - cw / 2 + 0.08, low + 1.00, frontZ + 0.14]),
        "#f0c878",
      ), 1, place);
    }
    for (let i = 0; i < 2; i++) {
      const jx = x - cw * 0.24 + i * 0.36;
      front.add("paint", cylinder(0.075, 0.075, 0.22, 5, [jx, low + 1.16, frontZ + 0.04]), i === 1 ? [0.88, 0.42, 0.22] : [0.88, 0.76, 0.42]);
    }
    return;
  }

  if (kind === "medical") {
    const cw = Math.min(w - 0.28, 1.95);
    counter(x, cw, 0.94, frontZ + 0.04, [0.80, 0.92, 0.88], true);
    const cx = a + 0.24, cy = low + 1.72;
    batch.add(atlas.material, atlas.solid(quad([cx - 0.14, cy - 0.04, 0.03], [cx + 0.14, cy - 0.04, 0.03], [cx + 0.14, cy + 0.04, 0.03], [cx - 0.14, cy + 0.04, 0.03]), "#28b86a"), 1, place);
    batch.add(atlas.material, atlas.solid(quad([cx - 0.04, cy - 0.14, 0.03], [cx + 0.04, cy - 0.14, 0.03], [cx + 0.04, cy + 0.14, 0.03], [cx - 0.04, cy + 0.14, 0.03]), "#28b86a"), 1, place);
    return;
  }

  if (kind === "mobile") {
    counter(x, Math.min(w - 0.36, 1.65), 0.88, frontZ + 0.02, [0.22, 0.46, 0.80], true);
    const bannerCol: Point3 = baySeed % 2 === 0 ? [0.16, 0.44, 0.86] : [0.90, 0.46, 0.14];
    for (const sx of [a + 0.14, b - 0.14]) {
      front.face("paint", sx - 0.10, sx + 0.10, low + 0.40, high - 0.35, 0.025, bannerCol);
    }
    return;
  }

  if (kind === "tailor") {
    counter(x - w * 0.12, Math.min(w * 0.56, 1.35), 0.80, frontZ, [0.58, 0.42, 0.26]);
    const shirts: Point3[] = [[0.86, 0.88, 0.92], [0.56, 0.74, 0.88], [0.88, 0.76, 0.62]];
    for (let i = 0; i < 3; i++) {
      const sx = x - w * 0.06 + i * (w * 0.16);
      front.face("wallWhite", sx - 0.10, sx + 0.10, low + 1.26, low + 1.84, backZ + 0.20, shirts[(baySeed + i) % shirts.length]);
    }
    return;
  }

  if (kind === "hardware") {
    // Upright PVC pipes + 2 colourful buckets
    const pipeCols: Point3[] = [[0.82, 0.84, 0.86], [0.56, 0.64, 0.72], [0.74, 0.74, 0.70]];
    for (let i = 0; i < 3; i++) {
      const px = a + 0.20 + i * 0.095;
      const ph = 1.65 + (i % 2) * 0.24;
      front.add("wallGrey", cylinder(0.032, 0.032, ph, 4, [px, low, frontZ + 0.16], true), pipeCols[i]);
    }
    const buckets: Point3[] = [[0.86, 0.22, 0.20], [0.18, 0.48, 0.82], [0.92, 0.74, 0.16]];
    for (let i = 0; i < 2; i++) {
      const bx = b - 0.28 - i * 0.36;
      if (bx < a + 0.6) break;
      front.add("paint", cylinder(0.11, 0.15, 0.30, 5, [bx, low, frontZ + 0.16], true), buckets[(baySeed + i) % buckets.length]);
    }
    counter(x, Math.min(w * 0.40, 0.95), 0.78, backZ + 0.24, [0.48, 0.44, 0.38]);
    return;
  }

  if (kind === "barber") {
    front.face("wallWhite", a + 0.05, b - 0.05, low + 0.04, low + 1.05, -0.05, [0.84, 0.88, 0.92]);
    front.face("glass", a + 0.05, b - 0.05, low + 1.05, high - 0.28, -0.05, [0.85, 1.05, 1.15]);
    front.face("metalDark", a, b, low + 1.03, low + 1.07, -0.03, 1.45);
    // Compact red-white-blue barber pole on right jamb
    const px = b - 0.12;
    front.add("paint", cylinder(0.055, 0.055, 0.54, 5, [px, low + 1.25, 0.09]), [0.94, 0.94, 0.96]);
    front.add("paint", cylinder(0.058, 0.058, 0.14, 5, [px, low + 1.32, 0.09], true), [0.86, 0.18, 0.18]);
    front.add("paint", cylinder(0.058, 0.058, 0.14, 5, [px, low + 1.56, 0.09], true), [0.16, 0.36, 0.80]);
    return;
  }

  if (kind === "tea") {
    const cw = Math.min(w * 0.62, 1.55);
    const cx = a + 0.16 + cw / 2;
    counter(cx, cw, 0.84, frontZ + 0.08, [0.64, 0.44, 0.24]);
    front.add("paint", cylinder(0.14, 0.13, 0.48, 6, [cx - cw * 0.28, low + 0.86, frontZ + 0.08]), [0.86, 0.68, 0.26]);
    front.face("glass", cx + 0.02, cx + cw * 0.42, low + 0.88, low + 1.28, frontZ + 0.22, [1.25, 1.02, 0.68]);
    const bw = Math.min(w * 0.30, 0.95);
    if (bw >= 0.45) {
      const bx = b - bw / 2 - 0.10;
      front.part("wallWhite", bw, 0.06, 0.28, [bx, low + 0.42, frontZ + 0.12], [0.46, 0.28, 0.14], BOX_STEP);
    }
    return;
  }

  if (kind === "jewellery") {
    front.face("glass", a + 0.04, b - 0.04, low + 0.04, high - 0.26, -0.05, [1.18, 0.96, 0.62]);
    for (const u of [a + 0.04, x, b - 0.04]) {
      front.face("metalDark", u - 0.02, u + 0.02, low + 0.04, high - 0.24, -0.035, 1.75);
    }
    const cw = Math.min(w - 0.44, 1.75);
    front.part("wallWhite", cw, 0.68, 0.32, [x, low + 0.34, frontZ], [0.42, 0.10, 0.12], BOX_STEP);
  }
}

/**
 * Draws a lettered shop board (0.6 to 0.9 m high) in flex print, painted tin, or illuminated acrylic light-box.
 * Never draws bars-only boards: every readable board gets a real name from SHOP_NAMES or INVENTED_NAMES.
 */
export function addShopBoard(
  batch: GeometryBatch,
  front: FrontFacade,
  atlas: Atlas,
  place: Matrix4,
  opts: {
    bayIndex: number;
    bayCount: number;
    start: number;
    end: number;
    storey: number;
    band: number;
    kind: BayKind;
    signArt?: number;
    isRealSign: boolean;
    near45: boolean;
    distanceToRoad: number;
    baySeed: number;
    pierX: number;
  },
) {
  const { bayIndex, bayCount, start, end, storey, band, kind, signArt, isRealSign, near45, distanceToRoad, baySeed, pierX } = opts;
  if ((kind === "shutter" || kind === "stair") && signArt === undefined) {
    return { bottom: storey - band };
  }
  const { x, y, w: boardW, h: boardH } = boardDimensions({
    bayIndex, bayCount, start, end, storey, band, baySeed, isRealSign,
  });
  const style = baySeed % 3; // 0: flex print, 1: painted tin, 2: illuminated acrylic box

  if (signArt !== undefined) {
    // Keep the board face at z = 0.20; backing/frames stay strictly at z <= 0.185 so OSM ray tests never occlude.
    if (near45) {
      if (style === 2) {
        front.part("metalDark", boardW + 0.08, boardH + 0.08, 0.12, [x, y, 0.11], 0.92, BOX_WALL);
        batch.add(atlas.material, atlas.solid(
          quad([x - boardW / 2 - 0.02, y - boardH / 2 - 0.02, 0.182], [x + boardW / 2 + 0.02, y - boardH / 2 - 0.02, 0.182],
            [x + boardW / 2 + 0.02, y + boardH / 2 + 0.02, 0.182], [x - boardW / 2 - 0.02, y + boardH / 2 + 0.02, 0.182]),
          "#fff1cc",
        ), 1, place);
      } else if (style === 0) {
        front.part("metalDark", boardW + 0.06, boardH + 0.06, 0.06, [x, y, 0.145], 0.75, BOX_WALL);
        if (!isRealSign && y + boardH / 2 + 0.12 < storey + 0.15) {
          const lightY = y + boardH / 2 + 0.08;
          front.part("metalDark", boardW * 0.62, 0.03, 0.05, [x, lightY, 0.26], 1.1, BOX_OVERHANG);
          batch.add(atlas.material, atlas.solid(
            quad([x - boardW * 0.28, lightY - 0.018, 0.27], [x + boardW * 0.28, lightY - 0.018, 0.27],
              [x + boardW * 0.28, lightY + 0.008, 0.27], [x - boardW * 0.28, lightY + 0.008, 0.27]),
            "#fff4d4",
          ), 1, place);
        }
      } else {
        front.part("metalDark", boardW + 0.04, boardH + 0.04, 0.04, [x, y, 0.16], 0.64, BOX_WALL);
      }
    }
    batch.add(atlas.material, atlas.board(signArt, boardW, boardH).translate(x, y, 0.20), 1, place);
  } else {
    // Distant fallback (only outside the 128-name pool): clean solid trade-coloured board, NEVER fake bars.
    const tc = TRADE_COLOURS[kind];
    front.face("paint", x - boardW / 2, x + boardW / 2, y - boardH / 2, y + boardH / 2, 0.11, tc.board);
  }

  // Projecting small side board across the footpath (only <= 45 m, non-real-sign bays with road clearance)
  if (near45 && !isRealSign && distanceToRoad > 1.85 && storey >= 3.0 && baySeed % 5 === 0) {
    const tc = TRADE_COLOURS[kind];
    const sideY = Math.min(storey - 0.42, 2.76);
    const outD = 0.52, sideH = 0.60;
    front.part("metalDark", 0.06, sideH + 0.04, outD + 0.04, [pierX, sideY, 0.16 + outD / 2], 0.85, BOX_WALL);
    const z0 = 0.18, z1 = 0.16 + outD - 0.02;
    const y0 = sideY - sideH / 2, y1 = sideY + sideH / 2;
    front.add("paint", quad([pierX + 0.034, y0, z1], [pierX + 0.034, y0, z0], [pierX + 0.034, y1, z0], [pierX + 0.034, y1, z1]), tc.board);
    front.add("paint", quad([pierX - 0.034, y0, z0], [pierX - 0.034, y0, z1], [pierX - 0.034, y1, z1], [pierX - 0.034, y1, z0]), tc.board);
  }

  return { bottom: y - boardH / 2 };
}

/** Builds one ground-floor bay (0 to storey) for near (<= 45 m) and mid (45-60 m) street fronts. */
export function dressGroundBay(input: GroundBayInput): void {
  const {
    batch, backdrop, front, atlas, place, buildingId, wallIndex, bayIndex, bayCount,
    floors, start, end, storey, band, distanceToRoad, near45, scheme, signArt, isRealSign,
  } = input;

  const bayW = end - start;
  const baySeed = hashSeed(buildingId, wallIndex * 31 + bayIndex, 7);
  const rand = seededRand(buildingId, wallIndex * 31 + bayIndex, 13);
  const kind = bayKindFor(buildingId, wallIndex, bayIndex, bayCount, floors, signArt);
  const plinthH = Math.min(0.30, storey * 0.11);
  const pier = Math.min(0.38, Math.max(0.18, bayW * 0.11));
  const a = start + pier * 0.5;
  const b = end - pier * 0.5;
  const w = b - a;
  const x = (a + b) / 2;

  const maxOpenHigh = storey - Math.max(band + 0.08, 0.24);
  const high = Math.max(plinthH + 1.4, Math.min(plinthH + 2.40, maxOpenHigh));
  const low = plinthH;

  const { bottom: boardBottom } = addShopBoard(batch, front, atlas, place, {
    bayIndex, bayCount, start, end, storey, band, kind, signArt, isRealSign, near45, distanceToRoad, baySeed, pierX: start + pier * 0.25,
  });

  drawPlinthAndSteps(front, start, end, plinthH, distanceToRoad, scheme, near45 && kind !== "shutter");

  // Stair door to upper floor
  if (kind === "stair" && signArt === undefined) {
    const doorW = Math.min(1.28, w * 0.54);
    const da = x - doorW / 2, db = x + doorW / 2;
    const doorHigh = Math.min(high, low + 2.15);
    front.face(scheme.surface, a, da, low, high, 0, scaleTint(scheme.primary, 0.90));
    front.face(scheme.surface, db, b, low, high, 0, scaleTint(scheme.primary, 0.90));
    front.face(scheme.surface, da, db, doorHigh, high, 0, scaleTint(scheme.primary, 0.86));
    const depth = near45 ? 0.34 : 0.14;
    recessBox(front, scheme.surface, da, db, low, doorHigh, depth, scheme.primary);
    front.face("wallWhite", da, db, low, doorHigh, -depth, [0.36, 0.22, 0.14]);
    if (near45) {
      front.face("metalDark", da + 0.12, db - 0.12, low + 1.15, doorHigh - 0.14, -depth + 0.015, 0.52);
      for (let k = 1; k < 3; k++) {
        const u = da + 0.12 + ((doorW - 0.24) * k) / 3;
        front.face("metalDark", u - 0.014, u + 0.014, low + 1.15, doorHigh - 0.14, -depth + 0.025, 1.35);
      }
      if (db + 0.34 < b) drawMeterBox(front, (db + b) / 2, 1.48, high);
    }
    return;
  }

  // Closed steel shutter (cheap: 1 shutter quad + optional painted band + bottom lock strip)
  if (kind === "shutter" && signArt === undefined) {
    const depth = near45 ? 0.20 : 0.10;
    recessBox(front, scheme.surface, a, b, low, high, depth, scheme.primary);
    const shutterCol = scaleTint(scheme.shutter, rand(0.88, 1.10));
    front.face("shutter", a, b, low, high, -depth, shutterCol);
    const adCols: Point3[] = [[0.82, 0.24, 0.18], [0.16, 0.42, 0.78], [0.90, 0.70, 0.20], [0.18, 0.54, 0.34]];
    const adLow = low + (high - low) * 0.36;
    const adHigh = low + (high - low) * 0.64;
    front.face("paint", a + 0.12, b - 0.12, adLow, adHigh, -depth + 0.012, scaleTint(adCols[baySeed % adCols.length], 0.85));
    if (near45) {
      drawShutterBox(front, a, b, low, high, depth, shutterCol);
      front.face("metalDark", a, b, low, low + 0.08, -depth + 0.025, 0.72);
      if (baySeed % 4 === 0) drawMeterBox(front, start + pier * 0.25, 1.46, high);
    }
    return;
  }

  // Open / glazed shop bay with trade-matched room picture (no repeating bookshelves!)
  const depth = isRealSign ? 0.64 : near45 ? 0.68 : 0.24;
  recessBox(front, scheme.surface, a, b, low, high, depth, scheme.primary);
  if (isRealSign && signArt !== undefined) {
    shopLight(batch, place, a, b);
    addShopInterior(backdrop ?? batch, atlas, place, interiorFor(SHOP_NAMES[signArt].category), x, w, low, high, depth);
  } else {
    // Trade-matched interior room picture (cloth, medicine, hardware, bakery, mobile, provisions, cafe, bank)
    batch.add(atlas.material, atlas.room(interiorForBay(kind), w, high - low).translate(x, (low + high) / 2, -depth + 0.003), 1, place);
    if (near45) {
      shopLight(batch, place, a, b);
    } else {
      // Mid-range slim frame mullions
      for (const k of [0.34, 0.66]) {
        const u = a + w * k;
        front.face("metalDark", u - 0.018, u + 0.018, low, high, -depth + 0.02, 1.25);
      }
    }
  }

  if (near45) {
    front.part(scheme.surface, pier * 0.56, high - low, 0.10, [start + pier * 0.25, (low + high) / 2, 0.035], scaleTint(scheme.primary, 0.88), BOX_POST);
    drawShutterBox(front, a, b, low, high, depth, scheme.shutter);
    drawTubeLight(batch, front, atlas, place, x, w, high, -depth * 0.24);
    if (!isRealSign) {
      drawShopProps(batch, front, atlas, place, kind, a, b, low, high, depth, baySeed);
    }
    if (!isRealSign && baySeed % 4 === 1 && pier >= 0.24) {
      drawMeterBox(front, end - pier * 0.25, 1.50, high);
    }
  }

  // Awning: 1.0 to 1.4 m deep at ~2.5 m height, safely clamped for road clearance & real-sign ray visibility.
  const wantsAwning = kind !== "jewellery" && (near45 ? (baySeed % 5 !== 0) : (baySeed % 2 === 0));
  if (wantsAwning && distanceToRoad > 1.15) {
    const rawDepth = rand(1.0, 1.4);
    const maxRoadDepth = Math.max(0.55, distanceToRoad - 0.72);
    const awningDepth = Math.min(rawDepth, maxRoadDepth);
    const awningWallY = Math.min(2.54, high - 0.02);
    const rayAtTip = 1.6 + (boardBottom - 1.6) * ((8.0 - awningDepth) / 7.79);
    const tipY = awningWallY - awningDepth * 0.28;
    const safeForSign = !isRealSign || (awningWallY <= boardBottom - 0.16 && tipY <= rayAtTip - 0.16 && storey >= 3.15);
    if (safeForSign && awningWallY >= 2.15) {
      drawAwning(front, a - 0.04, b + 0.04, awningWallY, awningDepth, scheme, baySeed, near45);
    }
  }
}

/** Sagging overhead shop wires along the ground fascia (<= 45 m only, clear of real OSM signs). */
export function addGroundWires(
  front: FrontFacade,
  width: number,
  storey: number,
  buildingId: number,
  wallIndex: number,
  hasRealSign: boolean,
) {
  if (width < 3.4 || hasRealSign) return;
  const h = hashSeed(buildingId, wallIndex, 173);
  if (h % 3 === 0) return;
  const y = Math.min(storey - 0.12, 3.24);
  const runs = Math.min(2, Math.max(1, Math.floor(width / 4.8)));
  for (let i = 0; i < runs; i++) {
    const x0 = (width * i) / runs + 0.20;
    const x1 = (width * (i + 1)) / runs - 0.20;
    wireSpan(front, [x0, y, 0.12], [x1, y - 0.04 * (i % 2), 0.12], 0.16 + (i % 2) * 0.09);
  }
}
