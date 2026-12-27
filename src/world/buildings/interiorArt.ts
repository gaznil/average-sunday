import { random } from "../street/kit.ts";

export const INTERIOR_TYPES = ["bakery", "pharmacy", "cafe", "office", "bank", "dairy"] as const;
export type Interior = typeof INTERIOR_TYPES[number];

export function interiorFor(category: string): Interior {
  switch (category) {
    case "Bakery": return "bakery";
    case "Pharmacy": return "pharmacy";
    case "Restaurant":
    case "Hotel": return "cafe";
    case "Bank":
    case "ATM": return "bank";
    case "Dairy":
    case "Juice shop":
    case "Booth": return "dairy";
    default: return "office";
  }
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

function office({ rect, shape }: Brush) {
  const rand = random(615);
  rect("#786e55", 102, 84, 304, 138);
  for (const y of [126, 166, 206]) {
    rect("#4e554c", 113, y - 32, 282, 33);
    for (let x = 119; x < 389;) {
      const w = rand(6, 16), h = rand(14, 31);
      rect(["#988b66", "#b4a27e", "#b48a63", "#71867e", "#c7b48e"][Math.floor(rand(0, 5))], x, y - h, w, h);
      rect("#dacdb3", x + 1, y - h + 6, w - 2, 4);
      x += w + 2;
    }
    rect("#bcaa7e", 110, y, 292, 4);
  }
  rect("#777b65", 98, 228, 232, 45);
  rect("#535f57", 109, 245, 205, 29);
  shape("#baa882", [95, 226], [112, 212], [306, 212], [340, 226], [340, 232], [95, 232]);
  for (const x of [127, 139, 151]) rect("#ddd0aa", x, 212 - x % 10, 31, 3);
  rect("#4e5955", 263, 194, 24, 24);
  rect("#667b70", 265, 196, 20, 16);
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

function dairy({ rect, oval }: Brush) {
  rect("#a29371", 96, 100, 304, 132);
  for (const y of [141, 177]) {
    rect("#7b7f64", 97, y - 29, 301, 29);
    for (let x = 105; x < 380; x += 27) {
      rect("#e2dbc1", x, y - 20 - x % 4, 21, 20 + x % 4);
      rect(x % 2 ? "#a9a779" : "#91a79a", x + 2, y - 11, 17, 5);
    }
    rect("#cfb891", 92, y, 312, 5);
  }
  for (const [x, y, paint] of [[110, 230, "#927850"], [245, 219, "#76866a"], [281, 192, "#9b704f"]] as const) {
    rect("#4e5649", x, y - 6, 83, 34);
    for (let i = 0; i < 7; i++) {
      const fx = x + 9 + i * 10, fy = y - 6 - i % 4;
      oval(i % 3 ? "#d69945" : "#979c56", fx, fy, 8, 7);
      oval(i % 3 ? "#e6b361" : "#b1b171", fx - 2, fy - 2, 4, 3);
    }
    rect(paint, x - 3, y, 89, 5);
    rect(paint, x - 3, y + 15, 89, 7);
    rect(paint, x - 3, y + 25, 89, 6);
    for (const dx of [0, 40, 78]) rect(paint, x + dx, y, 7, 31);
  }
}

const rooms = { bakery, pharmacy, cafe, office, bank, dairy };
const wallColours = { bakery: "#cea57d", pharmacy: "#c4c7ae", cafe: "#c7ac80",
  office: "#c6ba96", bank: "#ddd6be", dairy: "#c7ba8f" };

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
  light.addColorStop(0, kind === "bank" || kind === "pharmacy" ? "#fff5d856" : "#fff2bd70");
  light.addColorStop(0.45, kind === "bank" ? "#fff1c51d" : "#ffdb9727");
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
