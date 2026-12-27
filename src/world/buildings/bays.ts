import type { Matrix4 } from "three/webgpu";
import { bar, box, cylinder, quad } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import { shopLight } from "../street/openShop.ts";
import { scaleTint } from "./geometry.ts";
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

const TRADE_COLOURS: Record<BayKind, { board: Point3; accent: string; ink: string }> = {
  textile: { board: [0.68, 0.16, 0.34], accent: "#f6d88b", ink: "#fff2cc" },
  provision: { board: [0.18, 0.44, 0.24], accent: "#e8c468", ink: "#f7ecd0" },
  fruit: { board: [0.22, 0.50, 0.18], accent: "#f2b838", ink: "#fff6d1" },
  bakery: { board: [0.58, 0.22, 0.16], accent: "#f2d29b", ink: "#fff0cf" },
  medical: { board: [0.16, 0.52, 0.42], accent: "#e8fff4", ink: "#ffffff" },
  mobile: { board: [0.14, 0.34, 0.72], accent: "#f29c2b", ink: "#ffffff" },
  tailor: { board: [0.36, 0.26, 0.48], accent: "#e8cf9c", ink: "#f8ebd2" },
  hardware: { board: [0.26, 0.36, 0.46], accent: "#e4842c", ink: "#f6ead6" },
  barber: { board: [0.20, 0.32, 0.56], accent: "#d94a42", ink: "#fff6e8" },
  tea: { board: [0.52, 0.30, 0.14], accent: "#f5c85c", ink: "#fff4d4" },
  jewellery: { board: [0.38, 0.10, 0.14], accent: "#f2cb63", ink: "#ffe99e" },
  shutter: { board: [0.32, 0.36, 0.40], accent: "#c9c0a8", ink: "#ece4d0" },
  stair: { board: [0.36, 0.35, 0.32], accent: "#b8ae9c", ink: "#e8e0cf" },
};

function kindFromCategory(category: string): BayKind {
  const c = category.toLowerCase();
  if (c.includes("textile") || c.includes("cloth")) return "textile";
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

function interiorForBay(kind: BayKind): Interior {
  switch (kind) {
    case "bakery": return "bakery";
    case "medical": return "pharmacy";
    case "tea": return "cafe";
    case "fruit":
    case "provision": return "dairy";
    case "jewellery": return "bank";
    default: return "office";
  }
}

function signCategory(art: number): string | undefined {
  if (art < SHOP_NAMES.length) return SHOP_NAMES[art].category;
  const inv = INVENTED_NAMES[art - SHOP_NAMES.length - 1];
  return inv?.category;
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
  // Roughly 1 in 4 unsigned bays is a closed steel shutter with painted advert.
  if (h % 4 === 0) return "shutter";
  const pick = (h + bayIndex * 3) % OPEN_KINDS.length;
  const prev = bayIndex > 0 ? (hashSeed(buildingId, wallIndex * 13 + bayIndex - 1, 47) + (bayIndex - 1) * 3) % OPEN_KINDS.length : -1;
  return OPEN_KINDS[pick === prev ? (pick + 1) % OPEN_KINDS.length : pick];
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
  detail: boolean;
  scheme: ColourScheme;
  signArt?: number;
  isRealSign: boolean;
}

/** Sagging wire run built from 3 lightweight non-vertical bar segments. */
function wireSpan(front: FrontFacade, a: Point3, b: Point3, sag: number, thick = 0.014) {
  if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.08) return;
  const pts: Point3[] = [0, 1 / 3, 2 / 3, 1].map((t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ]);
  for (let i = 0; i < 3; i++) {
    front.add("metalDark", bar(pts[i], pts[i + 1], thick), 0.35);
  }
}

/** Tin or tarpaulin awning on thin angled pipes, sized 1.0 to 1.4 m deep at ~2.5 m height. */
function drawAwning(
  front: FrontFacade,
  a: number,
  b: number,
  wallY: number,
  depth: number,
  scheme: ColourScheme,
  baySeed: number,
  detail: boolean,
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

  if (!detail) {
    // Cheap distant awning: 2 triangles top + 2 triangles underside.
    front.add(surface, quad([a, edgeY, depth], [b, edgeY, depth], [b, wallY, 0.04], [a, wallY, 0.04]), baseTint);
    front.add("metalDark", quad([a, wallY - 0.02, 0.04], [b, wallY - 0.02, 0.04], [b, edgeY - 0.02, depth], [a, edgeY - 0.02, depth]), 0.55);
    return;
  }

  const strips = striped ? Math.max(4, Math.min(8, Math.round(w / 0.42))) : 1;
  const cream: Point3 = [0.86, 0.80, 0.66];
  for (let i = 0; i < strips; i++) {
    const l = a + (w * i) / strips;
    const r = a + (w * (i + 1)) / strips;
    const tint: Point3 = striped && i % 2 === 1 ? cream : baseTint;
    // Top sloped sheet (CCW facing up/front)
    front.add(surface, quad([l, edgeY, depth], [r, edgeY, depth], [r, wallY, 0.03], [l, wallY, 0.03]), tint);
    // Underside (visible from eye level)
    front.add("wallGrey", quad([l, wallY - 0.015, 0.03], [r, wallY - 0.015, 0.03], [r, edgeY - 0.015, depth], [l, edgeY - 0.015, depth]), scaleTint(tint, 0.62));
    // Front hanging valance flap
    front.face(surface, l, r, edgeY - 0.16, edgeY, depth, scaleTint(tint, 0.86));
  }
  // Thin angled steel support pipes from wall piers to outer awning bar
  const pipeY = Math.max(1.85, edgeY - 0.34);
  for (const x of [a + 0.12, b - 0.12]) {
    front.add("metalDark", bar([x, pipeY, 0.03], [x, edgeY - 0.01, depth - 0.06], 0.03), 0.95);
  }
  // Front eaves pipe
  front.solid("metalDark", w - 0.08, 0.032, 0.032, [(a + b) / 2, edgeY - 0.01, depth - 0.03], 1.05);
}

/** Raised 0.3 m plinth with two concrete steps when road clearance allows. */
function drawPlinthAndSteps(
  front: FrontFacade,
  a: number,
  b: number,
  plinthH: number,
  distanceToRoad: number,
  scheme: ColourScheme,
  detail: boolean,
) {
  const w = b - a;
  const x = (a + b) / 2;
  if (w < 0.5) return;
  // Flush painted masonry plinth apron under the opening
  front.face("concrete", a, b, 0, plinthH, 0.01, scaleTint(scheme.trim, 0.68));
  if (!detail) return;
  if (distanceToRoad >= 1.35) {
    // Upper tread (0.30 m high, 0.22 m out) + lower tread (0.15 m high, 0.42 m out)
    front.solid("concrete", w + 0.08, plinthH, 0.22, [x, plinthH / 2, 0.11], 0.72);
    front.solid("concrete", w + 0.14, plinthH * 0.5, 0.20, [x, plinthH * 0.25, 0.32], 0.64);
  } else {
    // Tight kerb: flush single concrete threshold lip
    front.solid("concrete", w + 0.04, plinthH, 0.12, [x, plinthH / 2, 0.06], 0.70);
  }
}

/** Rolled steel shutter housing box at top of opening + side guide channels. */
function drawShutterBox(front: FrontFacade, a: number, b: number, low: number, high: number, depth: number, tint: Point3) {
  const w = b - a;
  const x = (a + b) / 2;
  // Steel roller box projecting slightly from lintel
  front.solid("metalDark", w + 0.12, 0.24, 0.22, [x, high - 0.08, -0.02], 0.78);
  // Folded shutter lip peeking under the box
  front.face("shutter", a + 0.02, b - 0.02, high - 0.27, high - 0.18, -0.07, tint);
  // Side steel U-channels
  for (const sx of [a + 0.03, b - 0.03]) {
    front.solid("metalDark", 0.06, high - low, 0.08, [sx, (low + high) / 2, -Math.min(0.12, depth * 0.25)], 0.72);
  }
}

/** Ceiling-mounted fluorescent tube light inside the shop bay. */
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
  const len = Math.min(1.25, w * 0.55);
  if (len < 0.4) return;
  const y = high - 0.11;
  front.solid("metalDark", len + 0.06, 0.04, 0.07, [x, y + 0.03, z], 1.25);
  batch.add(atlas.material, atlas.solid(box(len, 0.032, 0.045, [x, y, z]), "#fff6de"), 1, place);
}

/** Wall-mounted KSEB electrical meter box with dark glass window and vertical conduit. */
function drawMeterBox(front: FrontFacade, x: number, baseY: number, topY: number) {
  front.solid("wallGrey", 0.24, 0.34, 0.11, [x, baseY, 0.06], 0.88);
  front.face("metalDark", x - 0.07, x + 0.07, baseY - 0.02, baseY + 0.09, 0.12, 0.42);
  const pipeH = Math.max(0.3, topY - (baseY + 0.17));
  front.solid("metalDark", 0.032, pipeH, 0.032, [x, baseY + 0.17 + pipeH / 2, 0.03], 0.65);
}

/** Trade-specific foreground shop fittings and props (low-tri, readable at eye height). */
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

  // Base counter used by most open shops
  const counter = (cx: number, cw: number, ch: number, cz: number, bodyTint: Point3, glassTop = false) => {
    if (cw < 0.35) return;
    front.solid("wallWhite", cw, ch, 0.36, [cx, low + ch / 2, cz], bodyTint);
    front.solid("concrete", cw + 0.05, 0.045, 0.42, [cx, low + ch + 0.02, cz], 0.92);
    if (glassTop) {
      const gh = 0.36;
      front.face("glass", cx - cw / 2 + 0.04, cx + cw / 2 - 0.04, low + ch + 0.04, low + ch + gh, cz + 0.19, [0.95, 1.15, 1.25]);
      front.solid("metalDark", cw, 0.028, 0.38, [cx, low + ch + gh, cz], 1.55);
      for (const sx of [cx - cw / 2 + 0.02, cx + cw / 2 - 0.02]) {
        front.solid("metalDark", 0.028, gh, 0.028, [sx, low + ch + gh / 2, cz + 0.18], 1.55);
      }
    }
  };

  if (kind === "textile") {
    // Draped cloth bolts & sarees hanging beside the opening + 2 colourful dummies
    const cloths: Point3[] = [[0.86, 0.24, 0.34], [0.94, 0.72, 0.22], [0.18, 0.56, 0.64], [0.74, 0.24, 0.58]];
    for (let i = 0; i < 4; i++) {
      const cx = a + 0.24 + (w - 0.48) * (i / 3);
      const col = cloths[(baySeed + i) % cloths.length];
      front.face("wallWhite", cx - 0.16, cx + 0.16, low + 0.95, high - 0.32, frontZ + 0.06, col);
    }
    // Two stylized display dummies flanking the entrance
    for (const side of [-1, 1]) {
      const dx = x + side * Math.min(w * 0.34, 0.85);
      const dress = cloths[(baySeed + (side > 0 ? 1 : 2)) % cloths.length];
      front.add("wallWhite", cylinder(0.14, 0.09, 0.92, 6, [dx, low + 0.18, frontZ + 0.12]), dress);
      front.add("wallWhite", cylinder(0.10, 0.12, 0.36, 6, [dx, low + 1.10, frontZ + 0.12]), scaleTint(dress, 1.12));
      front.add("metalDark", cylinder(0.02, 0.02, 0.20, 5, [dx, low, frontZ + 0.12]), 1.3);
    }
    return;
  }

  if (kind === "provision") {
    // Plump burlap rice sacks stacked on one side + wooden crate + hanging snack packet strings!
    const sackTint: Point3 = [0.76, 0.64, 0.44];
    for (let i = 0; i < 3; i++) {
      const sx = a + 0.28 + i * 0.34;
      if (sx > b - 0.25) break;
      const sh = 0.58 + (i % 2) * 0.12;
      front.add("wallWhite", cylinder(0.17, 0.13, sh, 6, [sx, low, frontZ + 0.14]), scaleTint(sackTint, 0.92 + (i % 2) * 0.12));
      // Open sack mouth showing white/red rice
      front.add("wallWhite", cylinder(0.11, 0.11, 0.03, 6, [sx, low + sh - 0.01, frontZ + 0.14]), i === 1 ? [0.85, 0.42, 0.22] : [0.95, 0.92, 0.82]);
    }
    counter(b - Math.min(w * 0.32, 0.65), Math.min(w * 0.42, 1.05), 0.82, frontZ - 0.06, [0.58, 0.44, 0.28]);
    // Hanging sachet / chips packets dangling from the lintel
    const packCols: Point3[] = [[0.92, 0.26, 0.18], [0.95, 0.78, 0.18], [0.22, 0.64, 0.28], [0.20, 0.46, 0.86]];
    const strings = Math.min(5, Math.max(3, Math.floor(w / 0.52)));
    for (let s = 0; s < strings; s++) {
      const px = a + 0.26 + ((w - 0.52) * s) / Math.max(1, strings - 1);
      for (let k = 0; k < 4; k++) {
        const py = high - 0.36 - k * 0.17;
        front.face("paint", px - 0.065, px + 0.065, py - 0.11, py, 0.04, packCols[(baySeed + s + k) % packCols.length]);
      }
    }
    return;
  }

  if (kind === "fruit") {
    // Hanging Kerala banana bunches (nendran / palayankodan) on strings from top bar!
    const bunches = Math.min(4, Math.max(2, Math.floor(w / 0.62)));
    for (let i = 0; i < bunches; i++) {
      const bx = a + 0.34 + ((w - 0.68) * i) / Math.max(1, bunches - 1);
      const green = (baySeed + i) % 3 === 0;
      const bTint: Point3 = green ? [0.46, 0.68, 0.20] : [0.96, 0.78, 0.18];
      front.solid("metalDark", 0.015, 0.34, 0.015, [bx, high - 0.28, 0.08], 0.55);
      // Tapered stacked banana cluster
      front.add("paint", cylinder(0.09, 0.15, 0.24, 6, [bx, high - 0.66, 0.08]), bTint);
      front.add("paint", cylinder(0.06, 0.11, 0.22, 6, [bx, high - 0.86, 0.08]), scaleTint(bTint, 0.90));
    }
    // Tiered wooden fruit display stand with bright orange/red/green fruit crates
    const sw = Math.min(w - 0.30, 1.9);
    front.solid("wallWhite", sw, 0.55, 0.44, [x, low + 0.275, frontZ + 0.06], [0.54, 0.36, 0.20]);
    const fruits: Point3[] = [[0.92, 0.44, 0.12], [0.76, 0.18, 0.16], [0.34, 0.66, 0.22], [0.95, 0.76, 0.20]];
    for (let i = 0; i < 4; i++) {
      const fx = x - sw * 0.36 + (sw * 0.72 * i) / 3;
      front.solid("paint", sw * 0.20, 0.16, 0.34, [fx, low + 0.63, frontZ + 0.08], fruits[(baySeed + i) % fruits.length]);
    }
    return;
  }

  if (kind === "bakery") {
    // Glass display showcase counter with pastries + bright warm glass jars on top
    const cw = Math.min(w - 0.36, 1.85);
    counter(x - w * 0.05, cw, 0.80, frontZ + 0.04, [0.72, 0.54, 0.36], true);
    // Warm glowing pastry shelf strip inside showcase
    batch.add(atlas.material, atlas.solid(box(cw - 0.14, 0.05, 0.22, [x - w * 0.05, low + 0.96, frontZ + 0.04]), "#f0c878"), 1, place);
    // Snack jars on top of the counter
    for (let i = 0; i < 3; i++) {
      const jx = x - cw * 0.32 + i * 0.26;
      front.add("paint", cylinder(0.075, 0.075, 0.22, 6, [jx, low + 1.18, frontZ + 0.04]), i === 1 ? [0.88, 0.42, 0.22] : [0.88, 0.76, 0.42]);
    }
    return;
  }

  if (kind === "medical") {
    // High clean white/mint pharmacy counter + illuminated green medical cross on pier
    const cw = Math.min(w - 0.28, 1.95);
    counter(x, cw, 0.94, frontZ + 0.04, [0.80, 0.92, 0.88], true);
    // Green cross sign on left inside jamb
    const cx = a + 0.24, cy = low + 1.72;
    batch.add(atlas.material, atlas.solid(box(0.28, 0.08, 0.03, [cx, cy, 0.02]), "#28b86a"), 1, place);
    batch.add(atlas.material, atlas.solid(box(0.08, 0.28, 0.03, [cx, cy, 0.02]), "#28b86a"), 1, place);
    return;
  }

  if (kind === "mobile") {
    // Bright blue/orange glass counter + vertical promo banners flanking jambs
    counter(x, Math.min(w - 0.36, 1.65), 0.88, frontZ + 0.02, [0.22, 0.46, 0.80], true);
    const bannerCol: Point3 = baySeed % 2 === 0 ? [0.16, 0.44, 0.86] : [0.90, 0.46, 0.14];
    for (const sx of [a + 0.14, b - 0.14]) {
      front.face("paint", sx - 0.10, sx + 0.10, low + 0.40, high - 0.35, 0.025, bannerCol);
    }
    return;
  }

  if (kind === "tailor") {
    // Half-glass wooden frame + sewing table + hanging pressed shirts on rail
    counter(x - w * 0.12, Math.min(w * 0.56, 1.35), 0.80, frontZ, [0.58, 0.42, 0.26]);
    // Horizontal clothes rail with 4 hanging shirts
    front.solid("metalDark", w * 0.55, 0.026, 0.026, [x + w * 0.12, low + 1.88, backZ + 0.22], 1.45);
    const shirts: Point3[] = [[0.86, 0.88, 0.92], [0.56, 0.74, 0.88], [0.88, 0.76, 0.62], [0.42, 0.60, 0.52]];
    for (let i = 0; i < 4; i++) {
      const sx = x - w * 0.10 + i * (w * 0.14);
      front.face("wallWhite", sx - 0.10, sx + 0.10, low + 1.26, low + 1.84, backZ + 0.22, shirts[(baySeed + i) % shirts.length]);
    }
    return;
  }

  if (kind === "hardware") {
    // Upright PVC/GI pipes leaning by the left jamb + stacked colourful buckets on the right!
    const pipeCols: Point3[] = [[0.82, 0.84, 0.86], [0.56, 0.64, 0.72], [0.74, 0.74, 0.70]];
    for (let i = 0; i < 4; i++) {
      const px = a + 0.18 + i * 0.085;
      const ph = 1.65 + (i % 3) * 0.22;
      front.add("wallGrey", cylinder(0.032, 0.032, ph, 5, [px, low, frontZ + 0.16], true), pipeCols[i % pipeCols.length]);
    }
    const buckets: Point3[] = [[0.86, 0.22, 0.20], [0.18, 0.48, 0.82], [0.92, 0.74, 0.16]];
    for (let i = 0; i < 3; i++) {
      const bx = b - 0.28 - i * 0.34;
      if (bx < a + 0.6) break;
      front.add("paint", cylinder(0.11, 0.15, 0.30, 6, [bx, low, frontZ + 0.16]), buckets[(baySeed + i) % buckets.length]);
      // Second stacked bucket
      if (i < 2) front.add("paint", cylinder(0.11, 0.15, 0.24, 6, [bx, low + 0.22, frontZ + 0.16]), buckets[(baySeed + i + 1) % buckets.length]);
    }
    counter(x, Math.min(w * 0.40, 0.95), 0.78, backZ + 0.25, [0.48, 0.44, 0.38]);
    return;
  }

  if (kind === "barber") {
    // Half-frosted glass front + classic red-white-blue barber pole on pier!
    front.face("wallWhite", a + 0.05, b - 0.05, low + 0.04, low + 1.05, -0.05, [0.84, 0.88, 0.92]);
    front.face("glass", a + 0.05, b - 0.05, low + 1.05, high - 0.28, -0.05, [0.85, 1.05, 1.15]);
    front.solid("metalDark", w, 0.035, 0.04, [x, low + 1.05, -0.04], 1.45);
    // Barber pole on right jamb
    const px = b - 0.12;
    front.add("paint", cylinder(0.055, 0.055, 0.56, 6, [px, low + 1.25, 0.09]), [0.94, 0.94, 0.96]);
    front.add("paint", cylinder(0.058, 0.058, 0.14, 6, [px, low + 1.32, 0.09]), [0.86, 0.18, 0.18]);
    front.add("paint", cylinder(0.058, 0.058, 0.14, 6, [px, low + 1.56, 0.09]), [0.16, 0.36, 0.80]);
    front.add("metalDark", cylinder(0.068, 0.068, 0.04, 6, [px, low + 1.23, 0.09]), 1.6);
    front.add("metalDark", cylinder(0.068, 0.068, 0.04, 6, [px, low + 1.81, 0.09]), 1.6);
    return;
  }

  if (kind === "tea") {
    // Open Kerala tea-shop counter with brass/steel samovar boiler, glass snack case & wooden bench
    const cw = Math.min(w * 0.62, 1.55);
    const cx = a + 0.16 + cw / 2;
    counter(cx, cw, 0.84, frontZ + 0.08, [0.64, 0.44, 0.24]);
    // Brass/steel samovar tea boiler
    front.add("paint", cylinder(0.14, 0.13, 0.48, 7, [cx - cw * 0.28, low + 0.86, frontZ + 0.08]), [0.86, 0.68, 0.26]);
    front.add("metalDark", cylinder(0.05, 0.06, 0.14, 6, [cx - cw * 0.28, low + 1.34, frontZ + 0.08]), 1.6);
    // Glass pazhampori / vada display case on counter
    front.face("glass", cx + 0.02, cx + cw * 0.42, low + 0.88, low + 1.28, frontZ + 0.22, [1.25, 1.02, 0.68]);
    front.solid("metalDark", cw * 0.42, 0.024, 0.26, [cx + cw * 0.22, low + 1.28, frontZ + 0.08], 1.4);
    // Wooden bench beside counter
    const bw = Math.min(w * 0.30, 0.95);
    if (bw >= 0.45) {
      const bx = b - bw / 2 - 0.10;
      front.solid("wallWhite", bw, 0.06, 0.30, [bx, low + 0.42, frontZ + 0.12], [0.46, 0.28, 0.14]);
      for (const sx of [bx - bw * 0.38, bx + bw * 0.38]) {
        front.solid("metalDark", 0.04, 0.40, 0.24, [sx, low + 0.20, frontZ + 0.12], 0.85);
      }
    }
    return;
  }

  if (kind === "jewellery") {
    // Sleek dark-framed full glass display with warm golden velvet stands inside
    front.face("glass", a + 0.04, b - 0.04, low + 0.04, high - 0.26, -0.05, [1.18, 0.96, 0.62]);
    for (const u of [a + 0.04, x, b - 0.04]) {
      front.solid("metalDark", 0.045, high - low - 0.24, 0.05, [u, (low + high - 0.22) / 2, -0.04], 1.75);
    }
    const cw = Math.min(w - 0.44, 1.75);
    front.solid("wallWhite", cw, 0.68, 0.34, [x, low + 0.34, frontZ], [0.42, 0.10, 0.12]);
    // Warm golden neck-bust cones
    for (let i = -1; i <= 1; i++) {
      front.add("paint", cylinder(0.09, 0.04, 0.26, 6, [x + i * Math.min(0.42, cw * 0.28), low + 0.68, frontZ]), [0.94, 0.78, 0.34]);
    }
  }
}

/**
 * Draws a shop board (0.6 to 0.9 m high) in one of three Kerala styles:
 * flex print on steel frame, painted tin sheet, or illuminated acrylic light-box,
 * plus an optional projecting side board across the footpath.
 */
export function addShopBoard(
  batch: GeometryBatch,
  front: FrontFacade,
  atlas: Atlas,
  place: Matrix4,
  opts: {
    x: number;
    w: number;
    storey: number;
    band: number;
    kind: BayKind;
    signArt?: number;
    isRealSign: boolean;
    detail: boolean;
    distanceToRoad: number;
    baySeed: number;
    pierX: number;
  },
) {
  const { x, w, storey, band, kind, signArt, isRealSign, detail, distanceToRoad, baySeed, pierX } = opts;
  if (kind === "shutter" || kind === "stair") {
    if (signArt === undefined) return { bottom: storey - band };
  }
  const rawW = Math.min(w - 0.46, 4.1);
  if (signArt === undefined && rawW < 0.75) return { bottom: storey - band };
  const boardW = Math.max(0.45, rawW);
  // Real size: 0.6 to 0.9 m high when storey allows; safely clamped on short 1-storey eaves.
  const desiredH = 0.62 + (baySeed % 4) * 0.08;
  const maxH = band > 0.05 ? Math.min(0.88, band * 0.90) : 0.44;
  const boardH = Math.max(0.26, Math.min(maxH, Math.min(desiredH, boardW * 0.34)));
  const y = storey - (band > 0.05 ? band * 0.5 : boardH * 0.5 + 0.14);
  const style = baySeed % 3; // 0: flex print, 1: painted tin, 2: illuminated acrylic box

  if (signArt !== undefined) {
    // Keep the board face at z = 0.20; all backing/frames stay strictly at z <= 0.185 so OSM ray tests never occlude!
    if (detail) {
      if (style === 2) {
        // Illuminated acrylic box (deeper casing + bright glow rim behind face)
        front.solid("metalDark", boardW + 0.08, boardH + 0.08, 0.13, [x, y, 0.105], 0.92);
        batch.add(atlas.material, atlas.solid(box(boardW + 0.04, boardH + 0.04, 0.036, [x, y, 0.165]), "#fff1cc"), 1, place);
      } else if (style === 0) {
        // Flex print in angle-iron frame + overhead tube light bar strictly ABOVE the board
        front.solid("metalDark", boardW + 0.07, boardH + 0.07, 0.065, [x, y, 0.145], 0.75);
        if (!isRealSign && y + boardH / 2 + 0.12 < storey + 0.15) {
          const lightY = y + boardH / 2 + 0.08;
          front.solid("metalDark", boardW * 0.68, 0.03, 0.04, [x, lightY, 0.28], 1.1);
          batch.add(atlas.material, atlas.solid(box(boardW * 0.60, 0.022, 0.026, [x, lightY - 0.02, 0.28]), "#fff4d4"), 1, place);
          for (const sx of [-boardW * 0.26, boardW * 0.26]) {
            front.solid("metalDark", 0.025, 0.025, 0.26, [x + sx, lightY, 0.15], 0.9);
          }
        }
      } else {
        // Painted tin board with subtle dark backing plate
        front.solid("metalDark", boardW + 0.04, boardH + 0.04, 0.04, [x, y, 0.16], 0.64);
      }
    }
    batch.add(atlas.material, atlas.board(signArt, boardW, boardH).translate(x, y, 0.20), 1, place);
  } else {
    // Unsigned open shop: still gets its own trade-coloured flex / tin / acrylic board (uses paintChips, slot === -1).
    const tc = TRADE_COLOURS[kind];
    if (detail) {
      front.solid("metalDark", boardW + 0.07, boardH + 0.07, style === 2 ? 0.13 : 0.06, [x, y, style === 2 ? 0.10 : 0.12], 0.78);
    }
    const faceZ = detail ? 0.175 : 0.10;
    front.face("paint", x - boardW / 2, x + boardW / 2, y - boardH / 2, y + boardH / 2, faceZ, tc.board);
    // Crisp bright title bar + Malayalam subtitle bar on the sign face (unlit acrylic glow on style 2)
    if (style === 2 || detail) {
      const stripW = boardW * (0.58 + (baySeed % 3) * 0.10);
      batch.add(atlas.material, atlas.solid(
        quad(
          [x - stripW / 2, y + boardH * 0.04, faceZ + 0.008],
          [x + stripW / 2, y + boardH * 0.04, faceZ + 0.008],
          [x + stripW / 2, y + boardH * 0.28, faceZ + 0.008],
          [x - stripW / 2, y + boardH * 0.28, faceZ + 0.008],
        ),
        tc.ink,
      ), 1, place);
      batch.add(atlas.material, atlas.solid(
        quad(
          [x - stripW * 0.36, y - boardH * 0.26, faceZ + 0.008],
          [x + stripW * 0.36, y - boardH * 0.26, faceZ + 0.008],
          [x + stripW * 0.36, y - boardH * 0.08, faceZ + 0.008],
          [x - stripW * 0.36, y - boardH * 0.08, faceZ + 0.008],
        ),
        tc.accent,
      ), 1, place);
    }
  }

  // Projecting small side board across the footpath (only near, non-real-sign bays with road clearance)
  if (detail && !isRealSign && distanceToRoad > 1.85 && storey >= 3.0 && baySeed % 3 === 0) {
    const tc = TRADE_COLOURS[kind];
    const sideY = Math.min(storey - 0.42, 2.76);
    const outD = 0.56, sideH = 0.64;
    // Two steel wall brackets
    for (const dy of [-0.22, 0.22]) {
      front.solid("metalDark", 0.03, 0.03, 0.20, [pierX, sideY + dy, 0.10], 0.9);
    }
    // Perpendicular light-box casing + two bright painted sides
    front.solid("metalDark", 0.065, sideH + 0.05, outD + 0.05, [pierX, sideY, 0.18 + outD / 2], 0.85);
    const z0 = 0.20, z1 = 0.18 + outD - 0.02;
    const y0 = sideY - sideH / 2, y1 = sideY + sideH / 2;
    batch.add(atlas.material, atlas.solid(quad([pierX + 0.036, y0, z1], [pierX + 0.036, y0, z0], [pierX + 0.036, y1, z0], [pierX + 0.036, y1, z1]), tc.accent), 1, place);
    batch.add(atlas.material, atlas.solid(quad([pierX - 0.036, y0, z0], [pierX - 0.036, y0, z1], [pierX - 0.036, y1, z1], [pierX - 0.036, y1, z0]), tc.accent), 1, place);
    // Bold trade band across both faces
    const b0 = sideY - 0.10, b1 = sideY + 0.12;
    front.add("paint", quad([pierX + 0.040, b0, z1 - 0.04], [pierX + 0.040, b0, z0 + 0.04], [pierX + 0.040, b1, z0 + 0.04], [pierX + 0.040, b1, z1 - 0.04]), tc.board);
    front.add("paint", quad([pierX - 0.040, b0, z0 + 0.04], [pierX - 0.040, b0, z1 - 0.04], [pierX - 0.040, b1, z1 - 0.04], [pierX - 0.040, b1, z0 + 0.04]), tc.board);
  }

  return { bottom: y - boardH / 2 };
}

/** Builds one ground-floor bay (0 to storey) with real depth near, cheap non-blank look outside 60 m. */
export function dressGroundBay(input: GroundBayInput): void {
  const {
    batch, backdrop, front, atlas, place, buildingId, wallIndex, bayIndex, bayCount,
    floors, start, end, storey, band, distanceToRoad, detail, scheme, signArt, isRealSign,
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

  // Shutter opening: 2.4 m high (0.30 to 2.70 m), capped below fascia band.
  const maxOpenHigh = storey - Math.max(band + 0.08, 0.24);
  const high = Math.max(plinthH + 1.4, Math.min(plinthH + 2.40, maxOpenHigh));
  const low = plinthH;

  // Board placed first so we know its exact bottom edge and never occlude an OSM sign ray.
  const { bottom: boardBottom } = addShopBoard(batch, front, atlas, place, {
    x, w: bayW, storey, band, kind, signArt, isRealSign, detail, distanceToRoad, baySeed, pierX: start + pier * 0.25,
  });

  // Painted masonry plinth + concrete steps
  drawPlinthAndSteps(front, start, end, plinthH, distanceToRoad, scheme, detail && kind !== "shutter");

  // Stair door to upper floor
  if (kind === "stair" && signArt === undefined) {
    const doorW = Math.min(1.28, w * 0.54);
    const da = x - doorW / 2, db = x + doorW / 2;
    const doorHigh = Math.min(high, low + 2.15);
    front.face(scheme.surface, a, da, low, high, 0, scaleTint(scheme.primary, 0.90));
    front.face(scheme.surface, db, b, low, high, 0, scaleTint(scheme.primary, 0.90));
    front.face(scheme.surface, da, db, doorHigh, high, 0, scaleTint(scheme.primary, 0.86));
    const depth = detail ? 0.38 : 0.16;
    recessBox(front, scheme.surface, da, db, low, doorHigh, depth, scheme.primary);
    // Wooden/grill stair entrance door recessed inside
    front.face("wallWhite", da, db, low, doorHigh, -depth, [0.36, 0.22, 0.14]);
    if (detail) {
      // Grill bars on upper half of stair door
      front.face("metalDark", da + 0.12, db - 0.12, low + 1.15, doorHigh - 0.14, -depth + 0.015, 0.52);
      for (let k = 1; k < 4; k++) {
        const u = da + 0.12 + ((doorW - 0.24) * k) / 4;
        front.face("metalDark", u - 0.014, u + 0.014, low + 1.15, doorHigh - 0.14, -depth + 0.025, 1.35);
      }
      // Cluster of KSEB meter boxes on the flanking wall
      if (db + 0.34 < b) drawMeterBox(front, (db + b) / 2, 1.48, high);
      if (da - 0.34 > a) drawMeterBox(front, (a + da) / 2, 1.56, high);
    }
    return;
  }

  // Closed steel shutter with painted advert
  if (kind === "shutter" && signArt === undefined) {
    const depth = detail ? 0.22 : 0.12;
    recessBox(front, scheme.surface, a, b, low, high, depth, scheme.primary);
    const shutterCol = scaleTint(scheme.shutter, rand(0.88, 1.10));
    front.face("shutter", a, b, low, high, -depth, shutterCol);
    // Painted advert band across middle of the closed shutter (blue/red/yellow/green)
    const adCols: Point3[] = [[0.82, 0.24, 0.18], [0.16, 0.42, 0.78], [0.92, 0.72, 0.18], [0.18, 0.54, 0.34]];
    const adCol = adCols[baySeed % adCols.length];
    const adLow = low + (high - low) * 0.34;
    const adHigh = low + (high - low) * 0.68;
    front.face("paint", a + 0.10, b - 0.10, adLow, adHigh, -depth + 0.012, adCol);
    front.face("wallWhite", a + 0.24, b - 0.24, adLow + 0.16, adHigh - 0.16, -depth + 0.018, [0.96, 0.92, 0.80]);
    if (detail) {
      drawShutterBox(front, a, b, low, high, depth, shutterCol);
      // Bottom lock bar + twin padlock tabs
      front.solid("metalDark", w, 0.08, 0.07, [x, low + 0.04, -depth + 0.04], 0.72);
      for (const sx of [-w * 0.30, w * 0.30]) {
        front.solid("metalDark", 0.08, 0.10, 0.05, [x + sx, low + 0.12, -depth + 0.05], 1.25);
      }
      if (baySeed % 3 === 0) drawMeterBox(front, start + pier * 0.25, 1.46, high);
    }
    return;
  }

  // Open / glazed shop bay with real depth
  const depth = isRealSign ? 0.64 : detail ? 0.72 : 0.22;
  if (isRealSign && signArt !== undefined) {
    recessBox(front, scheme.surface, a, b, low, high, depth, scheme.primary);
    shopLight(batch, place, a, b);
    addShopInterior(backdrop ?? batch, atlas, place, interiorFor(SHOP_NAMES[signArt].category), x, w, low, high, depth);
  } else if (detail && (kind === "bakery" || kind === "medical" || kind === "tea") && baySeed % 2 === 0) {
    // Real recessed interior room using the shared signAtlas room art (zero new draw calls!)
    recessBox(front, scheme.surface, a, b, low, high, depth, scheme.primary);
    addShopInterior(batch, atlas, place, interiorForBay(kind), x, w, low, high, depth);
    shopLight(batch, place, a, b);
  } else {
    // Parallax ray-marched room depth via `window` (fRoom shader in rooms.ts) + recessed jambs & soffit!
    recessBox(front, scheme.surface, a, b, low, high, depth, scheme.primary);
    front.face("window", a, b, low, high, -depth, rand(0.75, 1.0));
    if (detail) {
      // Slim aluminium mullions framing the back glass/opening
      for (const k of [0.33, 0.67]) {
        const u = a + w * k;
        front.face("metalDark", u - 0.02, u + 0.02, low, high, -depth + 0.02, 1.35);
      }
      shopLight(batch, place, a, b);
    }
  }

  if (detail) {
    // Raised pilaster trim on the left pier
    front.solid(scheme.surface, pier * 0.56, high - low, 0.12, [start + pier * 0.25, (low + high) / 2, 0.04], scaleTint(scheme.primary, 0.88));
    // Rolled steel shutter in its box at top of opening
    drawShutterBox(front, a, b, low, high, depth, scheme.shutter);
    // Glowing ceiling tube light
    drawTubeLight(batch, front, atlas, place, x, w, high, -depth * 0.24);
    // Trade-specific fittings & props (only when not conflicting with a real OSM sign's addShopInterior counter)
    if (!isRealSign) {
      drawShopProps(batch, front, atlas, place, kind, a, b, low, high, depth, baySeed);
    } else if (kind === "fruit" || kind === "provision") {
      // Light upper hanging decor near jambs that stays well below the sign
      front.solid("wallWhite", 0.28, 0.42, 0.28, [a + 0.22, low + 0.21, -0.20], [0.76, 0.64, 0.44]);
    }
    // Meter box on roughly 1 in 3 piers
    if (!isRealSign && baySeed % 3 === 1 && pier >= 0.24) {
      drawMeterBox(front, end - pier * 0.25, 1.50, high);
    }
  } else {
    // Cheap distant bay: subtle foreground counter strip so eye-height silhouettes stay rich
    front.face("wallWhite", a + w * 0.08, b - w * 0.08, low, low + 0.78, -depth + 0.04, TRADE_COLOURS[kind].board);
  }

  // Awning: 1.0 to 1.4 m deep at ~2.5 m height, safely clamped for road clearance & real-sign ray visibility!
  const wantsAwning = kind !== "jewellery" && (detail ? (baySeed % 5 !== 0) : (baySeed % 2 === 0));
  if (wantsAwning && distanceToRoad > 1.15) {
    const rawDepth = rand(1.0, 1.4);
    const maxRoadDepth = Math.max(0.55, distanceToRoad - 0.72);
    const awningDepth = Math.min(rawDepth, maxRoadDepth);
    const awningWallY = Math.min(2.54, high - 0.02);
    // Strict ray check for real OSM signs: ray from (z = 8, y = 1.6) to (z = 0.21, y = boardBottom)
    const rayAtTip = 1.6 + (boardBottom - 1.6) * ((8.0 - awningDepth) / 7.79);
    const tipY = awningWallY - awningDepth * 0.28;
    const safeForSign = !isRealSign || (awningWallY <= boardBottom - 0.16 && tipY <= rayAtTip - 0.16 && storey >= 3.15);
    if (safeForSign && awningWallY >= 2.15) {
      drawAwning(front, a - 0.04, b + 0.04, awningWallY, awningDepth, scheme, baySeed, detail);
    }
  }
}

/** Sagging overhead shop wires along the ground fascia (kept clear of real OSM signs). */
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
  const runs = Math.min(3, Math.max(1, Math.floor(width / 4.2)));
  for (let i = 0; i < runs; i++) {
    const x0 = (width * i) / runs + 0.20;
    const x1 = (width * (i + 1)) / runs - 0.20;
    wireSpan(front, [x0, y, 0.12], [x1, y - 0.04 * (i % 2), 0.12], 0.16 + (i % 2) * 0.09, 0.014);
  }
}
