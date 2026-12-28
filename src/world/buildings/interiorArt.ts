import { random } from "../street/kit.ts";

export const INTERIOR_TYPES = [
  "bakery", "pharmacy", "cafe", "textile", "hardware", "mobile", "provisions", "bank",
] as const;
export type Interior = typeof INTERIOR_TYPES[number];

export function interiorFor(category: string): Interior {
  const c = category.toLowerCase();
  if (c.includes("bak")) return "bakery";
  if (c.includes("pharm") || c.includes("medic")) return "pharmacy";
  if (c.includes("rest") || c.includes("hotel") || c.includes("tea") || c.includes("coffee")) return "cafe";
  if (c.includes("textile") || c.includes("cloth") || c.includes("tailor") || c.includes("foot")) return "textile";
  if (c.includes("hardw") || c.includes("cycle") || c.includes("plumb")) return "hardware";
  if (c.includes("mobil") || c.includes("elec") || c.includes("optic") || c === "building") return "mobile";
  if (c.includes("provis") || c.includes("fruit") || c.includes("dairy") || c.includes("juice") || c.includes("booth") || c.includes("store")) return "provisions";
  return "bank";
}

type Brush = ReturnType<typeof brush>;

function brush(g: CanvasRenderingContext2D) {
  return {
    rect(colour: string | CanvasGradient, x: number, y: number, w: number, h: number) {
      g.fillStyle = colour;
      g.fillRect(x, y, w, h);
    },
    shape(colour: string, ...points: [number, number][]) {
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(...points[0]);
      for (const point of points.slice(1)) g.lineTo(...point);
      g.closePath();
      g.fill();
    },
    oval(colour: string, x: number, y: number, w: number, h: number) {
      g.fillStyle = colour;
      g.beginPath();
      g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
      g.fill();
    },
  };
}

function bakery({ rect, shape, oval }: Brush) {
  rect("#9b7759", 115, 96, 290, 111);
  for (const y of [133, 169]) {
    rect("#59483e", 111, y, 298, 7);
    rect("#d6ab7a", 115, y, 290, 3);
    for (let x = 127; x < 390; x += 40) {
      const colour = ["#ad814f", "#a46d4d", "#b5915a"][x % 3];
      rect(colour, x, y - 20, 21, 18);
      oval(colour, x + 10.5, y - 20, 10.5, 4);
      oval("#654f40", x + 10.5, y - 24, 10, 3);
      rect("#f0c688", x + 3, y - 15, 12, 8);
      rect("#edc78f5e", x + 2, y - 20, 3, 17);
      oval(colour, x + 10.5, y - 2, 10.5, 2);
    }
  }
  oval("#514942", 266, 262, 178, 13);
  shape("#515e56", [112, 168], [362, 168], [386, 185], [386, 254], [112, 258]);
  rect("#86a094", 120, 180, 234, 48);
  rect("#71867a", 120, 217, 234, 2);
  for (let x = 144; x < 256; x += 29) {
    oval("#8c5638", x, 215, 11, 5);
    oval("#d79348", x, 211, 11, 6);
    oval("#e9bb71", x - 2, 208, 5, 2);
  }
  for (const x of [261, 301]) {
    oval("#c5af8a", x + 12, 216, 16, 3);
    rect("#925f48", x, 200, 24, 15);
    rect("#e5cda6", x - 1, 198, 26, 6);
    rect("#bd956c", x, 207, 24, 2);
    oval("#aa654f", x + 12, 197, 4, 3);
  }
  shape("#e4eee038", [129, 180], [154, 180], [204, 228], [181, 228]);
  rect("#d8d7b6", 112, 169, 250, 5);
  rect("#bdc3a2", 118, 227, 238, 5);
  rect("#bec6ab", 243, 175, 2, 55);
  rect("#aa9b7c", 117, 234, 240, 20);
}

function pharmacy({ rect }: Brush) {
  const rand = random(44);
  const boxes = ["#e5dbc0", "#dad0b2", "#c2d4be", "#e8d8bf", "#bfcbd1"];
  const bands = ["#8c8d64", "#9f746c", "#7f97a0", "#ae935e", "#768b78"];
  rect("#655e50", 71, 91, 370, 153);
  for (const y of [130, 163, 196, 229]) {
    rect("#b4a98d", 81, y - 29, 350, 28);
    for (let x = 84; x < 418;) {
      const w = rand(12, 30), h = rand(12, 25), i = Math.floor(rand(0, boxes.length));
      rect(boxes[i], x, y - h, w, h);
      rect(bands[i], x + 1, y - h * 0.46, w - 2, 4);
      rect("#68675539", x + w - 3, y - h, 3, h);
      x += w + rand(2, 5);
    }
    rect("#e6d7b4", 74, y, 364, 4);
    rect("#494e49", 74, y + 4, 364, 3);
  }
  for (const x of [71, 191, 314, 435]) rect("#ded2b1", x, 92, 7, 148);
  // Green medical cross emblem on upper side wall
  rect("#2d9d62", 86, 56, 26, 8);
  rect("#2d9d62", 95, 47, 8, 26);
  rect("#a2ad9f", 90, 248, 335, 27);
  rect("#e5d7b9", 82, 241, 349, 7);
}

function cafe({ rect, shape, oval }: Brush) {
  rect("#4d5e52", 277, 77, 111, 63);
  rect("#a68961", 273, 73, 119, 5);
  rect("#a68961", 273, 139, 119, 5);
  for (const y of [93, 107, 121]) {
    rect("#bcb697", 291, y, 44 - y % 7, 2);
    rect("#a99877", 350, y, 21, 2);
  }
  rect("#a5ad9a", 66, 153, 91, 68);
  for (const x of [66, 96, 126, 156]) rect("#dbd2b7", x, 153, 1, 68);
  rect("#64695d", 112, 162, 4, 20);
  rect("#aab3a2", 112, 162, 12, 4);
  oval("#7e8b81", 113, 185, 31, 9);
  oval("#e0d7be", 113, 181, 31, 7);
  rect("#767d68", 110, 187, 7, 30);
  for (const [x, y, s] of [[233, 205, 0.73], [363, 214, 0.85], [168, 249, 1.08]]) {
    const chair = (dx: number, dy: number) => {
      rect("#674e41", x + dx, y + dy, 6 * s, 55 * s);
      rect("#8e5b42", x + dx, y + dy, 31 * s, 15 * s);
      rect("#664b3e", x + dx + 25 * s, y + dy + 20 * s, 5 * s, 32 * s);
      oval("#a37251", x + dx + 16 * s, y + dy + 29 * s, 17 * s, 4 * s);
    };
    chair(34 * s, -34 * s);
    oval("#51483d", x, y + 46 * s, 49 * s, 7 * s);
    shape("#5c5547", [x - 4 * s, y], [x + 5 * s, y], [x + 7 * s, y + 43 * s], [x - 6 * s, y + 43 * s]);
    oval("#60463b", x, y + 4 * s, 42 * s, 10 * s);
    oval("#be875e", x, y, 42 * s, 10 * s);
    oval("#e2d5b0", x + 8 * s, y - 2 * s, 10 * s, 3 * s);
    rect("#ded0a8", x + 3 * s, y - 10 * s, 9 * s, 7 * s);
    chair(-55 * s, 2 * s);
  }
}

/** Kerala cloth / textile shop: folded saree & fabric cubbies, hanging draped sarees and kasavu mundus. */
function textile({ rect, shape }: Brush) {
  // Warm teakwood cubby frame across back wall
  rect("#6a462c", 74, 72, 364, 154);
  const fabrics = [
    "#b83242", "#d89c2e", "#226c6a", "#8a2c5a", "#e6d8b4",
    "#325288", "#c85630", "#3a7a4a", "#d67a8a", "#e4c268",
  ];
  // 4 rows x 5 cubbies of neat horizontal folded cloth stacks (distinct from vertical books!)
  for (let row = 0; row < 4; row++) {
    const y0 = 78 + row * 36;
    for (let col = 0; col < 5; col++) {
      const x0 = 82 + col * 70;
      rect("#4a301e", x0, y0, 62, 30);
      // 4 horizontal folded saree layers per cubby with gold zari borders
      for (let k = 0; k < 4; k++) {
        const cloth = fabrics[(row * 5 + col * 3 + k) % fabrics.length];
        const fy = y0 + 2 + k * 7;
        rect(cloth, x0 + 3, fy, 56, 6);
        if ((col + k) % 2 === 0) rect("#e8c86a", x0 + 3, fy + 4, 56, 1.5);
      }
    }
    rect("#9e7248", 74, y0 + 30, 364, 5);
  }
  // Draped hanging sarees on flanking display rails
  for (const [hx, col, zari] of [
    [98, "#c42e3e", "#f0cf70"],
    [134, "#1e6e72", "#e8c86a"],
    [376, "#e8dcc0", "#d8a836"],
    [412, "#8e2d5c", "#f0cf70"],
  ] as const) {
    shape(col, [hx - 14, 86], [hx + 14, 86], [hx + 18, 206], [hx - 16, 206]);
    rect(zari, hx - 16, 188, 34, 8);
    rect("#ffffff28", hx - 4, 88, 6, 114);
  }
  // Wide cloth-measuring counter with an unrolled silk bolt
  rect("#8a623c", 96, 224, 320, 48);
  rect("#d6ba8c", 90, 218, 332, 8);
  shape("#c93848", [180, 218], [268, 218], [282, 238], [168, 238]);
  rect("#ecc866", 174, 231, 102, 4);
  // Subtle lighting variation
  for (let i = 0; i < 6; i++) rect("#543620", 80 + i * 70, 72, 4, 154);
}

/** Kerala hardware shop: tool pegboard, coiled hoses, PVC pipes, paint tins & stacked plastic buckets. */
function hardware({ rect, oval }: Brush) {
  // Steel pegboard panel with hanging wrenches, saws & coiled rope/hose
  rect("#5c6368", 82, 74, 236, 118);
  rect("#3b4146", 88, 80, 224, 106);
  // Tool silhouettes hanging neatly on the pegboard
  for (let i = 0; i < 7; i++) {
    const tx = 102 + i * 28;
    rect("#b8bec2", tx, 94, 5, 34 + (i % 3) * 8);
    oval("#b8bec2", tx + 2.5, 92, 6, 4);
    rect("#d45c2c", tx - 1, 126 + (i % 2) * 4, 7, 14);
  }
  // Coiled orange and blue garden hoses hanging on hooks
  for (const [cx, cy, col] of [[246, 134, "#d46c26"], [286, 138, "#2a6ea8"]] as const) {
    oval(col, cx, cy, 18, 22);
    oval("#3b4146", cx, cy, 10, 14);
    oval(col, cx, cy + 2, 14, 18);
    oval("#3b4146", cx, cy + 2, 8, 11);
  }
  // Standing grey PVC & GI pipes bundled on the right wall
  for (let i = 0; i < 6; i++) {
    const px = 342 + i * 14;
    rect(i % 2 ? "#adb6bc" : "#89949c", px, 64 + (i % 3) * 14, 9, 178 - (i % 3) * 14);
    rect("#d8dfe355", px + 2, 64 + (i % 3) * 14, 2, 160);
  }
  // Shelves of paint tins (red, yellow, blue, green)
  rect("#725842", 82, 198, 236, 6);
  const tins = ["#c9362c", "#e0b02c", "#2c68a4", "#2e7a48", "#d86e28", "#dcd6c6"];
  for (let i = 0; i < 8; i++) {
    const tx = 92 + i * 28;
    rect(tins[i % tins.length], tx, 172, 22, 26);
    rect("#dfe2e0", tx, 170, 22, 3);
    rect("#f2ece0", tx + 3, 179, 16, 10);
  }
  // Stacked colourful plastic buckets on floor left & counter center
  for (const [bx, col] of [[104, "#c8362e"], [144, "#2466a8"], [184, "#dfb028"]] as const) {
    rect(col, bx, 222, 28, 34);
    rect("#ffffff38", bx + 4, 226, 5, 26);
    rect("#2e3032", bx - 2, 220, 32, 4);
  }
  rect("#6a5b48", 224, 222, 186, 48);
  rect("#9e8e74", 218, 216, 198, 7);
}

/** Kerala mobile & electronics shop: cool backlit blue/white display wall, phone boxes & glass counter. */
function mobile({ rect, shape }: Brush) {
  // Crisp light wall with bright blue & orange telecom header band
  rect("#1b4f96", 72, 66, 368, 28);
  rect("#e67c22", 310, 66, 130, 28);
  rect("#eef4fa", 90, 76, 160, 8);
  rect("#fff2d8", 328, 76, 92, 8);
  // Left & right backlit glass showcase cabinets with smartphone boxes
  for (const sx of [82, 266]) {
    rect("#42586c", sx, 102, 164, 118);
    rect("#dce8f2", sx + 6, 108, 152, 106);
    for (const sy of [142, 176, 208]) {
      rect("#8fa6b8", sx + 6, sy, 152, 3);
      for (let k = 0; k < 5; k++) {
        const bx = sx + 14 + k * 28;
        const boxCol = ["#223446", "#e8eef4", "#2864a8", "#d96e26", "#2c3238"][(k + sy) % 5];
        rect(boxCol, bx, sy - 24, 20, 22);
        rect("#92c4ea", bx + 3, sy - 20, 14, 10);
      }
    }
    shape("#ffffff3a", [sx + 10, 108], [sx + 46, 108], [sx + 110, 214], [sx + 74, 214]);
  }
  // Sleek blue & glass front service counter
  rect("#1e5498", 94, 228, 324, 46);
  rect("#b6d4ec", 104, 214, 304, 16);
  rect("#e8f2fa", 90, 210, 332, 5);
  // Phone demo stands on glass top
  for (let i = 0; i < 5; i++) {
    rect("#222830", 136 + i * 54, 200, 12, 14);
    rect("#5cb8f0", 138 + i * 54, 202, 8, 10);
  }
}

/** Kerala provision / grocery & fruit store: burlap rice sacks, hanging snack packets, bananas & jars. */
function provisions({ rect, oval }: Brush) {
  const rand = random(523);
  // Rustic grocery shelving with jars, oil tins & spice boxes
  rect("#785c42", 80, 92, 352, 118);
  const goods = ["#c9402e", "#e0b02c", "#2e7e46", "#3068a4", "#e4dac0", "#c86c28"];
  for (const y of [130, 166, 202]) {
    rect("#4e3e30", 86, y - 30, 340, 30);
    for (let x = 92; x < 414;) {
      const w = rand(14, 26), h = rand(16, 26);
      const col = goods[Math.floor(rand(0, goods.length))];
      rect(col, x, y - h, w, h);
      rect("#f4ecd6", x + 2, y - h + 5, w - 4, 6);
      x += w + rand(4, 8);
    }
    rect("#b49064", 80, y, 352, 5);
  }
  // Hanging colourful masala/chips sachet strips across upper front
  const sachets = ["#d63228", "#ecc024", "#288642", "#2862b4"];
  for (let s = 0; s < 5; s++) {
    const sx = 104 + s * 64;
    for (let k = 0; k < 4; k++) {
      rect(sachets[(s + k) % sachets.length], sx, 56 + k * 24, 20, 18);
      rect("#fff4d0", sx + 4, 62 + k * 24, 12, 5);
    }
  }
  // Hanging yellow/green Kerala banana bunches on right
  for (const [bx, col] of [[368, "#e6b828"], [408, "#7aa434"]] as const) {
    rect("#4a4238", bx, 46, 3, 30);
    oval(col, bx + 1, 90, 18, 16);
    oval(col, bx + 1, 112, 14, 15);
    oval("#5c4420", bx + 1, 126, 6, 4);
  }
  // Plump burlap rice & dal sacks standing across the floor
  for (let i = 0; i < 4; i++) {
    const sx = 112 + i * 72;
    oval("#b89c6c", sx, 246, 28, 30);
    oval("#9c8256", sx, 256, 26, 22);
    oval(i % 2 ? "#f0ead8" : "#c86834", sx, 224, 18, 8);
  }
}

function bank({ rect, shape }: Brush) {
  rect("#c8c7b3", 64, 70, 384, 158);
  rect("#9ea99b", 65, 147, 382, 7);
  rect("#778e86", 305, 82, 113, 169);
  rect("#a9bcb0", 311, 89, 101, 154);
  shape("#d5e3cc8c", [312, 107], [349, 89], [373, 89], [311, 133]);
  shape("#d5e3cc75", [312, 170], [412, 112], [412, 130], [311, 188]);
  rect("#697a70", 310, 162, 103, 5);
  rect("#e1dbc6", 394, 158, 7, 31);
  rect("#626e67", 151, 122, 105, 132);
  shape("#a1ada0", [136, 131], [151, 122], [151, 254], [136, 265]);
  rect("#d8d3ba", 151, 122, 94, 30);
  rect("#444e4c", 169, 156, 65, 39);
  rect("#788f85", 176, 161, 50, 26);
  rect("#c2bca5", 158, 195, 87, 27);
  rect("#4b5954", 210, 202, 26, 4);
  rect("#505f58", 172, 202, 25, 9);
  rect("#96a398", 160, 225, 77, 24);
}

const rooms: Record<Interior, (b: Brush) => void> = {
  bakery, pharmacy, cafe, textile, hardware, mobile, provisions, bank,
};
const wallColours: Record<Interior, string> = {
  bakery: "#cea57d", pharmacy: "#c4c7ae", cafe: "#c7ac80",
  textile: "#d4be96", hardware: "#b8b4a4", mobile: "#cfdce4",
  provisions: "#cbb88c", bank: "#ddd6be",
};

/** Painted perspective from street eye height. Real recess geometry surrounds this view. */
export function paintInterior(g: CanvasRenderingContext2D, kind: Interior) {
  const { rect, shape, oval } = brush(g);
  rect("#888879", 0, 0, 512, 320);
  rect(wallColours[kind], 62, 44, 388, 196);
  shape("#a59c80", [0, 0], [512, 0], [450, 44], [62, 44]);
  shape("#8a8871", [0, 0], [62, 44], [62, 240], [0, 320]);
  shape("#92917b", [512, 0], [450, 44], [450, 240], [512, 320]);
  shape("#9b927b", [62, 226], [450, 226], [512, 320], [0, 320]);
  for (const x of [60, 170, 265, 363, 466]) {
    shape("#827d69", [256 + (x - 256) * 0.64, 227], [x, 320], [x + 2, 320], [257 + (x - 256) * 0.64, 227]);
  }
  for (const y of [247, 276, 311]) rect("#887f6a", 0, y, 512, 1);
  oval("#c5a67831", 258, 207, 193, 58);
  rooms[kind](brush(g));

  const light = g.createRadialGradient(256, 35, 11, 256, 74, 238);
  light.addColorStop(0, kind === "bank" || kind === "pharmacy" || kind === "mobile" ? "#fff5d856" : "#fff2bd70");
  light.addColorStop(0.45, kind === "bank" || kind === "mobile" ? "#fff1c51d" : "#ffdb9727");
  light.addColorStop(1, "#ffdb9700");
  rect(light, 0, 0, 512, 320);
  rect("#626458", 135, 29, 242, 7);
  rect("#fff0c8", 145, 35, 222, 5);
  const shade = g.createRadialGradient(256, 107, 125, 256, 115, 290);
  shade.addColorStop(0, "#292e2900");
  shade.addColorStop(1, "#272d25b5");
  g.fillStyle = shade;
  g.fillRect(0, 0, 512, 320);

  const rand = random(876);
  for (let i = 0; i < 580; i++) {
    rect(i % 2 ? "#ffe4ac12" : "#4d463018", rand(0, 512), rand(0, 320), rand(1, 7), rand(0.4, 2.3));
  }
}
