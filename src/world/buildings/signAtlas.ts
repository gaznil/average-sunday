import { MeshBasicMaterial, PlaneGeometry } from "three/webgpu";
import type { Context } from "../../core/types.ts";
import { random } from "../street/kit.ts";
import { SHOP_NAMES } from "./names.ts";

if (typeof document !== "undefined") {
  const font = new FontFace("Manjari", "url(/assets/fonts/Manjari-Regular.ttf)");
  document.fonts.add(await font.load());
}

const prefixes = ["Rainfern", "West Quay", "Laterite", "Palm Court", "Tideglass", "Forestlane",
  "Coconut Row", "Monsoon Lane", "Copperleaf", "Riverbend", "Pepper Grove", "Kingfisher"];
const trades = ["Textiles", "Stores", "Hardware", "Bakery", "Optics", "Tailors", "Stationery",
  "Bookshop", "Provisions", "Footwear", "Cycles", "Florist"];
export const INVENTED_NAMES = prefixes.flatMap((prefix, i) => trades.map((_, j) => ({
  name: prefix + " " + trades[(i + j) % trades.length],
  category: trades[(i + j) % trades.length],
  malayalam: undefined,
})));

const columns = 8, cellWidth = 256, cellHeight = 96, bleed = 4;
const palettes = [
  ["#d8be93", "#45352b", "#855d47"], ["#465e54", "#f5e4c4", "#cdb98c"],
  ["#78554b", "#f2ddba", "#d7b995"], ["#dfd3b7", "#3b514c", "#79714d"],
  ["#555367", "#f1e7ce", "#c4b49c"], ["#cbbfa4", "#4e4640", "#806955"],
];

export function makeSignAtlas(look: Context["look"]) {
  const signs = [...SHOP_NAMES, ...INVENTED_NAMES];
  const rows = Math.ceil(signs.length / columns);
  const width = columns * cellWidth, height = rows * cellHeight;
  const proportions = new Map<number, number>();
  const material = new MeshBasicMaterial();
  const paint = () => look.sign((g) => {
    for (const [index, sign] of signs.entries()) {
      const ratio = proportions.get(index);
      if (!ratio) continue;
      const rand = random(index * 907 + 103);
      const [ground, ink, rule] = palettes[index % palettes.length];
      g.save();
      g.translate((index % columns) * cellWidth, Math.floor(index / columns) * cellHeight);
      g.fillStyle = ground;
      g.fillRect(0, 0, cellWidth, cellHeight);
      g.strokeStyle = rule;
      g.lineWidth = 1.1;
      g.strokeRect(9, 9, cellWidth - 18, cellHeight - 18);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = ink;
      const write = (label: string, size: number, y: number, family: string) => {
        const horizontal = (cellWidth - 2 * bleed) / (cellHeight - 2 * bleed) / ratio;
        g.save();
        g.translate(cellWidth / 2 + rand(-1, 1), y);
        g.scale(horizontal, 1);
        const font = (px: number) => `${px}px ${family}`;
        g.font = font(size);
        const measured = g.measureText(label).width;
        g.font = font(Math.min(size, size * 222 / (measured * horizontal)));
        g.fillText(label, 0, 0);
        g.restore();
      };
      g.translate(0, rand(-0.7, 0.7));
      write(sign.name, sign.malayalam ? 30 : 36, sign.malayalam ? 30 : 37, index % 3 === 0 ? "Georgia" : "sans-serif");
      if (sign.malayalam) write(sign.malayalam, 23, 53, "Manjari");
      write(sign.category, 13, sign.malayalam ? 74 : 67, "sans-serif");
      for (let i = 0; i < 18; i++) {
        g.fillStyle = i % 2 ? "#e8dbc118" : "#392a2015";
        g.fillRect(rand(10, 246), 10, rand(0.7, 2.2), rand(3, 16));
      }
      g.restore();
    }
  }, width, height);

  return {
    material, paint,
    board(index: number, w: number, h: number) {
      proportions.set(index, w / h);
      const geometry = new PlaneGeometry(w, h);
      const uv = geometry.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i,
          ((index % columns) * cellWidth + bleed + uv.getX(i) * (cellWidth - 2 * bleed)) / width,
          1 - (Math.floor(index / columns) * cellHeight + bleed + (1 - uv.getY(i)) * (cellHeight - 2 * bleed)) / height);
      }
      return geometry;
    },
  };
}
