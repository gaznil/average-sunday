import { CanvasTexture, Color, Float32BufferAttribute, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three/webgpu";
import type { BufferGeometry } from "three/webgpu";
import { fitted, light } from "../../core/device.ts";
import { random } from "../street/kit.ts";
import { INTERIOR_TYPES, paintInterior } from "./interiorArt.ts";
import type { Interior } from "./interiorArt.ts";
import { CORNER_SHOP, SHOP_NAMES } from "./names.ts";
import { PLACE_ART, paintPlaceArt } from "./placeArt.ts";
import type { PlaceArt } from "./placeArt.ts";

if (typeof document !== "undefined") {
  const fonts = [
    new FontFace("Baloo Chettan 2", light ? "url(/assets/phone/fonts/BalooChettan2.woff2)" : "url(/assets/fonts/BalooChettan2.ttf)", { weight: "400 800" }),
    new FontFace("Barlow Condensed", light ? "url(/assets/phone/fonts/BarlowCondensed.woff2)" : "url(/assets/fonts/BarlowCondensed.ttf)", { weight: "700" }),
  ];
  // A font that fails to load must not stop the game: the plain fallback is drawn.
  await Promise.allSettled(fonts.map(async font => document.fonts.add(await font.load())));
}

const prefixes = [
  "Rainfern", "West Quay", "Laterite", "Palm Court", "Tideglass", "Forestlane",
  "Coconut Row", "Monsoon Lane", "Copperleaf", "Riverbend", "Pepper Grove", "Kingfisher",
  "Redclay", "Bluebay", "Silverfin", "Coralshade",
  "Banyan", "Cinnamon", "Cardamom", "Nutmeg", "Teakwood", "Cashew",
  "Pebble", "Driftwood", "Sunbeam", "Breezeway", "Seashell", "Mangrove",
  "Terracotta", "Lantern", "Hibiscus", "Jasmine",
  "Jackfruit", "Redfern", "Estuary", "Sandalwood", "Juniper", "Nightjar", "Harbourlight", "Seabreeze",
];
const trades: readonly { label: string; category: string; ml: string }[] = [
  { label: "Textiles", category: "Textiles", ml: "ടെക്സ്റ്റൈൽസ്" },
  { label: "Provisions", category: "Provisions", ml: "പ്രൊവിഷൻസ്" },
  { label: "Fruits", category: "Fruit shop", ml: "ഫ്രൂട്ട്സ്" },
  { label: "Bakery", category: "Bakery", ml: "ബേക്കറി" },
  { label: "Medicals", category: "Pharmacy", ml: "മെഡിക്കൽസ്" },
  { label: "Mobiles", category: "Mobiles", ml: "മൊബൈൽസ്" },
  { label: "Tailors", category: "Tailors", ml: "ടെയിലേഴ്സ്" },
  { label: "Hardware", category: "Hardware", ml: "ഹാർഡ്‌വെയർ" },
  { label: "Saloon", category: "Barber", ml: "സലൂൺ" },
  { label: "Tea Shop", category: "Tea shop", ml: "ടീ ഷോപ്പ്" },
  { label: "Jewellery", category: "Jewellery", ml: "ജ്വല്ലറി" },
  { label: "Stores", category: "Stores", ml: "സ്റ്റോഴ്സ്" },
  { label: "Optics", category: "Optics", ml: "ഒപ്റ്റിക്കൽസ്" },
  { label: "Footwear", category: "Footwear", ml: "ഫുട്ട്‌വെയർ" },
  { label: "Bookstall", category: "Bookshop", ml: "ബുക്ക്സ്റ്റാൾ" },
  { label: "Cycles", category: "Hardware", ml: "സൈക്കിൾസ്" },
];
export const INVENTED_NAMES: readonly { name: string; category: string; malayalam?: string }[] = prefixes.flatMap((prefix, i) =>
  [0, 1, 2, 3].map((row) => {
    const trade = trades[(i * 3 + row * 4) % trades.length];
    return {
      name: `${prefix} ${trade.label}`,
      category: trade.category,
      malayalam: trade.ml,
    };
  }),
);

const signs = [...SHOP_NAMES, CORNER_SHOP, ...INVENTED_NAMES];
export const CORNER_SIGN = SHOP_NAMES.length;
export const ATLAS_SIZE = 2048;
const bleed = 3;
type Cell = { x: number; y: number; w: number; h: number };

function cell(index: number, columns: number, w: number, h: number, top = 0): Cell {
  return { x: index % columns * w, y: top + Math.floor(index / columns) * h, w, h };
}
// 8 interiors in 4 x 2 grid: x = 0..1560, y = 0..656
const interiorCell = (index: number) => cell(index, 4, 390, 328);
// Real signs (0..24): 4 x 6 + 1 at 500 x 132 in y = 656..1580.
// Invented signs: 144 at the bottom and 16 beside the last real sign.
const signCell = (index: number): Cell => {
  if (index <= CORNER_SIGN) return cell(index, 4, 500, 132, 656);
  const k = index - CORNER_SIGN - 1;
  if (k < 144) return cell(k, 16, 128, 51, 1584);
  const extra = k - 144;
  return { x: 776 + (extra % 8) * 146, y: 1456 + Math.floor(extra / 8) * 58, w: 146, h: 58 };
};
const paintChips: Cell = { x: 1952, y: 0, w: 96, h: 96 };
const placeCells: Record<PlaceArt, Cell> = {
  ferry: { x: 1568, y: 104, w: 148, h: 224 }, sunday: { x: 1720, y: 104, w: 148, h: 224 },
  rain: { x: 1872, y: 104, w: 148, h: 224 }, cinema: { x: 1568, y: 332, w: 452, h: 122 },
  terminal: { x: 1568, y: 458, w: 452, h: 90 }, tickets: { x: 1568, y: 552, w: 178, h: 90 },
  bay1: { x: 1750, y: 552, w: 132, h: 90 }, bay2: { x: 1886, y: 552, w: 132, h: 90 },
  showroom: { x: 1568, y: 0, w: 192, h: 100 }, library: { x: 1760, y: 0, w: 192, h: 100 },
  sideAdvert: { x: 508, y: 1448, w: 256, h: 82 },
  shutterTea: { x: 508, y: 1534, w: 126, h: 44 },
  shutterCycles: { x: 638, y: 1534, w: 126, h: 44 },
};

export function signAtlasSlot(u: number, v: number) {
  const x = u * ATLAS_SIZE, y = (1 - v) * ATLAS_SIZE;
  return signs.findIndex((_, index) => {
    const c = signCell(index);
    return x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h;
  });
}

type Finish = "shadow" | "outline" | "band" | "rule";
type Treatment = readonly [ground: string, ink: string, accent: string, finish: Finish, condensed?: boolean];

/** In SHOP_NAMES order, with the bakery last. Each board has its own paint and lettering. */
const treatments: readonly Treatment[] = [
  ["#793d32", "#f2d8a3", "#482d29", "shadow"],
  ["#264e42", "#f1e3be", "#9f9d6b", "rule", true],
  ["#b58b4d", "#292e31", "#e4bf78", "outline", true],
  ["#c3a154", "#2d4841", "#e0bd6e", "band"],
  ["#344a62", "#f4deae", "#202d40", "shadow", true],
  ["#ded3b2", "#58382f", "#b59a71", "band", true],
  ["#62413b", "#ede1bc", "#8f6660", "band", true],
  ["#e1cfaf", "#395447", "#849074", "rule", true],
  ["#ae8a45", "#333c34", "#f3d69a", "shadow"],
  ["#31534c", "#f2dcb4", "#9aa487", "outline"],
  ["#4b5766", "#f4dfab", "#969487", "rule", true],
  ["#d5c085", "#3e4837", "#a58a5c", "band", true],
  ["#89553c", "#f7e4bd", "#49362b", "shadow", true],
  ["#dac8ac", "#513f39", "#c19e83", "outline", true],
  ["#36545b", "#f0d8a2", "#809183", "rule", true],
  ["#646343", "#f4dfb2", "#aba37b", "band"],
  ["#687e53", "#efe1bc", "#394833", "shadow", true],
  ["#87463c", "#f4dfb3", "#b67755", "band", true],
  ["#dcc28a", "#354d47", "#a78655", "rule"],
  ["#32635d", "#edd8a9", "#4b7770", "shadow"],
  ["#ad7150", "#f9dfac", "#744434", "rule"],
  ["#703a37", "#ffedc6", "#4c292b", "shadow"],
  ["#303e54", "#f5e3ae", "#a97b4b", "rule"],
  ["#bd9556", "#283e3e", "#8d5f40", "outline", true],
  ["#344e60", "#f1d696", "#202c36", "shadow"],
];

function boardArt(g: CanvasRenderingContext2D, index: number, { w, h }: Cell, ratio: number) {
  const sign = signs[index];
  if (sign.name === "Indian Coffee House") {
    g.fillStyle = "#b51f22";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fffdf2";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = '700 84px "Barlow Condensed", sans-serif';
    g.fillText("INDIAN COFFEE HOUSE", w * .38, h * .5, w * .70);
    g.fillRect(w * .75, h * .18, 1, h * .64);
    g.font = '700 45px "Barlow Condensed", sans-serif';
    g.fillText("NON VEG.", w * .87, h * .33, w * .19);
    g.fillText("SECTION", w * .87, h * .67, w * .19);
    return;
  }
  const real = index <= CORNER_SIGN;
  const [ground, ink, accent, finish, condensed] = treatments[index % treatments.length];
  const rand = random(index * 907 + 103);
  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);
  if (finish === "band") {
    g.fillStyle = accent;
    g.fillRect(0, h * 0.78, w, h * 0.22);
  } else if (finish === "outline") {
    // Illuminated acrylic look: subtle vertical glow gradient across the board face.
    const glow = g.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, "#ffffff1a");
    glow.addColorStop(0.5, "#ffffff00");
    glow.addColorStop(1, "#00000024");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  }
  const inset = real ? 7 : 4;
  g.strokeStyle = finish === "rule" ? accent : ink + "85";
  g.lineWidth = real ? 2.0 : 1.1;
  g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const baloo = '750 100px "Baloo Chettan 2", sans-serif';
  const barlow = '700 100px "Barlow Condensed", sans-serif';
  const horizontal = (w - 2 * bleed) / (h - 2 * bleed) / ratio;
  const write = (label: string, height: number, y: number, font: string, decorated: boolean) => {
    g.font = font;
    const { width, actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = g.measureText(label);
    const boxH = Math.max(1, ascent + descent);
    const scale = height / boxH;
    const padX = real ? 28 : 14;
    const textWidth = Math.min(scale * horizontal, (w - padX) / Math.max(1, width));
    g.save();
    g.translate(w / 2 + rand(-0.6, 0.6), y);
    g.scale(textWidth, scale);
    const baseline = (ascent - descent) / 2;
    if (decorated && finish === "shadow") {
      g.fillStyle = accent;
      g.fillText(label, 3.1, baseline + 3.6);
    }
    if (decorated && finish === "outline") {
      g.strokeStyle = accent;
      g.lineJoin = "round";
      g.lineWidth = 4.4;
      g.strokeText(label, 0, baseline);
    }
    g.fillStyle = ink;
    g.fillText(label, 0, baseline);
    g.restore();
  };
  const words = sign.name.toLowerCase().split(/[^a-z]+/);
  const hasCategory = !sign.malayalam && !["Building", "Booth"].includes(sign.category)
    && !sign.category.toLowerCase().split(" ").some(word => words.includes(word));
  if (sign.malayalam) {
    if (real) {
      write(sign.name, h * 0.33, h * 0.31, condensed ? barlow : baloo, true);
      write(sign.malayalam, h * 0.27, h * 0.71, baloo, true);
    } else {
      write(sign.name, h * 0.36, h * 0.34, condensed ? barlow : baloo, true);
      write(sign.malayalam, h * 0.28, h * 0.74, baloo, true);
    }
  } else {
    const main = real ? (h - 2 * bleed) * 0.56 : h * 0.44;
    write(sign.name, main, hasCategory ? h * 0.42 : h * 0.49, condensed ? barlow : baloo, true);
    if (hasCategory) write(sign.category, real ? 15 : 8, h * 0.82, barlow, false);
  }
  for (let i = 0; i < (real ? 280 : 54); i++) {
    g.fillStyle = i % 2 ? "#e8dbc134" : "#392a202b";
    g.fillRect(rand(5, w - 7), rand(5, h - 7), rand(0.5, 2.8), rand(0.3, 3.4));
  }
  g.fillStyle = "#3a2f2328";
  for (let i = 0; i < 12; i++) {
    g.fillRect(rand(8, w - 8), rand(4, 9), rand(0.8, 2.8), rand(3, h * 0.22));
  }
}

export function makeSignAtlas() {
  const proportions = new Map<number, number>();
  const material = new MeshBasicMaterial({ vertexColors: true });

  function putUV(geometry: BufferGeometry, { x, y, w, h }: Cell) {
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x + bleed + uv.getX(i) * (w - 2 * bleed)) / ATLAS_SIZE,
        1 - (y + bleed + (1 - uv.getY(i)) * (h - 2 * bleed)) / ATLAS_SIZE);
    }
    return geometry;
  }

  return {
    material,
    finish() {
      if (typeof document === "undefined") return;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = ATLAS_SIZE;
      const g = canvas.getContext("2d")!;
      for (const [kindIndex, kind] of INTERIOR_TYPES.entries()) {
        const { x, y, w, h } = interiorCell(kindIndex);
        g.save();
        g.translate(x, y);
        g.scale(w / 512, h / 320);
        paintInterior(g, kind);
        g.restore();
      }
      for (const [index, ratio] of proportions) {
        const cell = signCell(index);
        g.save();
        g.translate(cell.x, cell.y);
        boardArt(g, index, cell, ratio);
        g.restore();
      }
      for (const kind of PLACE_ART) {
        const { x, y, w, h } = placeCells[kind];
        g.save();
        g.translate(x, y);
        paintPlaceArt(g, kind, w, h);
        g.restore();
      }
      g.fillStyle = "#ffffff";
      g.fillRect(paintChips.x, paintChips.y, paintChips.w, paintChips.h);
      const texture = new CanvasTexture(fitted(canvas));
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 8;
      material.map = texture;
      material.needsUpdate = true;
    },
    board(index: number, w: number, h: number) {
      proportions.set(index, w / h);
      return putUV(new PlaneGeometry(w, h), signCell(index));
    },
    placeArt(kind: PlaceArt, w: number, h: number) {
      return putUV(new PlaneGeometry(w, h), placeCells[kind]);
    },
    room(kind: Interior, w: number, h: number) {
      return putUV(new PlaneGeometry(w, h), interiorCell(INTERIOR_TYPES.indexOf(kind)));
    },
    solid(geometry: BufferGeometry, colour: string) {
      const u = (paintChips.x + paintChips.w / 2) / ATLAS_SIZE;
      const v = 1 - (paintChips.y + paintChips.h / 2) / ATLAS_SIZE;
      if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
      const normal = geometry.getAttribute("normal");
      const uv = new Float32BufferAttribute(new Float32Array(normal.count * 2), 2);
      geometry.setAttribute("uv", uv);
      const ink = new Color(colour);
      const colours = new Float32BufferAttribute(new Float32Array(normal.count * 3), 3);
      geometry.setAttribute("color", colours);
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, u, v);
        const light = normal.getY(i) > 0.5 ? 1 : normal.getZ(i) > 0.5 ? 0.82 : 0.66;
        colours.setXYZ(i, ink.r * light, ink.g * light, ink.b * light);
      }
      return geometry;
    },
  };
}
