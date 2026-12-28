import { CircleGeometry, Color, PlaneGeometry } from "three/webgpu";
import { box, bar, quad, random } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import { slab, wallFrame } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";
import { MILMA_OPENING, PINK_FRONT, PINK_ROOF, PINK_WEST, pinkPoint, pinkRing } from "./pinkLayout.ts";
import type { Shell } from "./shells.ts";
import type { makeSignAtlas } from "./signAtlas.ts";

export function dressPinkRow(batch: GeometryBatch, shell: Shell, atlas: ReturnType<typeof makeSignAtlas>, bankSign: number) {
  const rand = random(shell.buildingId);
  const colours = new Map<string, Point3>();
  const tint = (hex: string) => {
    let rgb = colours.get(hex);
    if (!rgb) {
      const c = new Color(hex);
      rgb = [c.r, c.g, c.b];
      colours.set(hex, rgb);
    }
    return rgb;
  };
  batch.add("wallWhite", slab(shell.footprint, PINK_ROOF), tint("#776e64"));
  const westFront = pinkRing[PINK_WEST], westBack = pinkRing[PINK_WEST + 1];
  const eastFront = pinkPoint(MILMA_OPENING.left);
  const eastBack = { x: westBack.x + MILMA_OPENING.left, z: westBack.z + .30 };
  const top = 10.5;
  const roofPoint = ({ x, z }: { x: number; z: number }): Point3 => [x, top, z];
  batch.add("wallWhite", quad(roofPoint(westFront), roofPoint(eastFront), roofPoint(eastBack), roofPoint(westBack)), tint("#66717a"));
  for (const [a, b] of [[eastFront, eastBack], [eastBack, westBack]]) {
    batch.add("wallWhite", quad([a.x, PINK_ROOF, a.z], [b.x, PINK_ROOF, b.z], roofPoint(b), roofPoint(a)), tint("#77828a"));
  }

  for (const [index, wall] of shell.walls.entries()) {
    const { width, place } = wallFrame(wall);
    const add = (g: ReturnType<typeof box>, c: string) => batch.add("wallWhite", g, tint(c), place);
    const block = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) =>
      add(box(w, h, d, [x, y, z]), c);
    const face = (w: number, h: number, x: number, y: number, z: number, c: string) =>
      add(new PlaneGeometry(w, h).translate(x, y, z), c);

    function glass(x: number, y: number, w: number, h: number, z: number, frame: string, panes: number) {
      block(w + .11, h + .10, .095, x, y, z, "#544b45");
      face(w, h, x, y, z + .051, frame);
      for (let k = 0; k < panes; k++) {
        const step = w / panes;
        const u = x - w / 2 + step * (k + .5);
        const shade = ["#333d3a", "#53625d", "#40494b", "#586564"][Math.floor(rand(0, 4))];
        face(step - .059, h - .091, u, y, z + .054, shade);
        add(quad([u - step * .4, y + h * .12, z + .055], [u + step * .4, y - h * .02, z + .055],
          [u + step * .4, y + h * .45, z + .055], [u - step * .4, y + h * .45, z + .055]), "#606e68");
      }
      block(w + .15, .069, .18, x, y - h / 2, z + .03, frame);
    }

    if (index !== PINK_WEST && index !== PINK_FRONT) {
      face(width, PINK_ROOF, width / 2, PINK_ROOF / 2, 0, "#987b73");
      block(width, .32, .15, width / 2, 8.55, 0, "#6c6256");
      continue;
    }

    const corner = index === PINK_WEST ? width : MILMA_OPENING.left;
    const columns = Math.ceil(corner / 1.65);
    face(corner, 10.35, corner / 2, 5.175, 0, "#6d7980");
    for (let floor = 0; floor < 4; floor++) {
      const low = [0, 2.96, 5.39, 7.83][floor];
      const high = [2.96, 5.39, 7.83, 10.35][floor];
      const h = high - low;
      for (let c = 0; c < columns; c++) {
        const step = corner / columns, x = (c + .5) * step;
        const panel = c === columns - 1 ? "#aab2ae" : ["#737f8b", "#87939c", "#9ba6ac"][c % 3];
        block(step - .025, h - .10, .065, x, low + h / 2, .08, panel);
        if (index === PINK_WEST && floor > 0 && c < columns - 1)
          glass(x, low + h * .59, step - .16, h * .46, .12, "#788c91", 2);
        if (index === PINK_FRONT && floor > 0) {
          const panel = floor % 2 ? "#b4b9b5" : "#8699a6";
          face(step - .064, h - .29, x, low + h * .51, .12, panel);
        }
        if (floor === 0) {
          block(step - .14, 2.14, .085, x, 1.2, .13, c % 3 ? "#4d5151" : "#646c66");
          for (let l = 0; l < 19; l++) block(step - .16, .019, .021, x, .22 + l * .105, .18, "#454b47");
        }
      }
      block(corner, .12, .13, corner / 2, high - .07, .115, "#495765");
    }
    block(corner, .38, .34, corner / 2, 10.31, .08, "#667d90");
    if (index === PINK_WEST) {
      const x = width * .25;
      block(5.7, .62, .12, x, 3.48, .22, "#354b63");
      batch.add(atlas.material, atlas.board(bankSign, 5.55, .52).translate(x, 3.48, .288), 1, place);
      continue;
    }

    const row = width - corner;
    for (const x of [.055, corner - .055]) block(.078, 7.12, .092, x, 6.41, .157, "#c9cbc2");
    block(corner - .05, .53, .12, corner / 2, 2.93, .20, "#383b37");
    add(new CircleGeometry(.205, 24).translate(corner * .57, 2.93, .266), "#d5b85b");
    add(new CircleGeometry(.14, 20).translate(corner * .57, 2.93, .268), "#ac923e");
    for (let i = 0; i < 5; i++) face(.29, .038, corner - .21, 2.75 + i * .08, .269, "#a96d63");
    block(corner, .19, .88, corner / 2, 2.54, .41, "#3c3d33");
    for (let i = 0; i < 9; i++) {
      const step = corner / 9;
      block(step, .032, .89, (i + .5) * step, 2.429, .43, i % 3 ? "#99958a" : "#d2c8ad");
    }
    face(row, 2.72, corner + row / 2, 4.40, -.23, "#aa7077");
    block(row, .20, .54, corner + row / 2, 3.10, -.04, "#c7aba0");
    block(row, .16, .42, corner + row / 2, 5.77, -.03, "#8d8278");

    // A single worn sheet strip casts a continuous shadow over the first-floor windows.
    for (let x = corner; x < width; x += .16) {
      const end = Math.min(x + .16, width);
      add(quad([x, 5.72, .43], [end, 5.72, .43], [end, 5.89, -.2], [x, 5.89, -.2]),
        Math.floor((x - corner) / .16) % 3 ? "#a6aaa2" : "#c2c5ba");
    }

    block(row, .068, .078, corner + row / 2, 5.721, .439, "#b2b6ab");

    const bays = 16, step = row / bays;
    const firstShutter = corner + Math.ceil((MILMA_OPENING.right - corner) / step) * step;
    const pier = firstShutter - MILMA_OPENING.right;
    block(pier + .05, 3.02, .53, MILMA_OPENING.right + pier / 2, 1.51, -.18, "#ac8d83");
    for (let i = 0; i < bays; i++) {
      const start = corner + i * step, x = start + step / 2;
      const pink = ["#ba8990", "#c2989c", "#af7f85", "#b9868b"][i % 4];
      face(step - .026, 2.16, x, 4.42, -.211, pink);
      block(.083, 2.35, .28, start + .03, 4.50, -.12, "#84595d");
      glass(x + (i % 4 === 0 ? -.36 : .05), 4.49, i % 5 === 1 ? 1.22 : .85, 1.26, -.19, "#c1b0a6", 2);
      // Shallow scallop in each balcony panel between square uprights.
      for (let k = 0; k < 8; k++) {
        const a = k / 8, b = (k + 1) / 8;
        const top = (t: number) => 3.86 - .20 * Math.sin(Math.PI * t);
        add(quad([start + a * step, 3.31, .162], [start + b * step, 3.31, .162],
          [start + b * step, top(b), .162], [start + a * step, top(a), .162]), i % 4 === 2 ? "#b78d94" : "#c39ba0");
      }
      block(.115, .65, .21, start, 3.57, .15, "#c49496");
      if (start >= MILMA_OPENING.right - .001) {
        block(.17, 3.01, .31, start + .07, 1.50, -.015, pink);
        face(step - .16, 2.71, x + .06, 1.46, -.28, i % 4 === 0 ? "#69544d" : "#4d4642");
        for (let k = 0; k < 18; k++) face(step - .23, .016, x + .06, .23 + .132 * k, -.276, "#6f6359");
        if (i % 3 === 1) block(step - .15, .09, .69, x, 2.68, .28, "#a6a298");
      }

      // The top storey is a sheltered gallery behind a failing rendered parapet.
      face(step, 2.70, x, 7.13, -1.09, "#757067");
      glass(x, 7.19 + (i % 3) * .048, step - .26 - (i % 4 === 0 ? .40 : 0), .89 + (i % 3) * .085, -1.04, "#b4b0a2", 3);
      block(.14, 2.68, .15, start + .045, 7.15, -.19, "#847468");
      block(step, .53, .16, x, 6.15 + rand(-.04, .06), .06, i % 2 ? "#b39c87" : "#ac9179");
      block(step * rand(.68, .89), .18, .12, x - .043, 6.54 + rand(-.13, .065), .083, "#aa866a");
      block(step, .08, .18, x, 6.43, .079, "#8d6a50");
      block(.083, 1.04, .079, start + .04, 6.69, .108, "#765343");
      add(bar([start, 6.73, .12], [start + step, 6.69 + rand(-.10, .11), .12], .033), "#80604a");
      for (let k = 0; k < 12; k++) {
        face(rand(.04, .16), rand(.09, .37), x + rand(-.94, .94), rand(6.02, 6.26), .148 + .0002 * k,
          ["#78685a", "#87664f", "#b2987f", "#67594b"][k % 4]);
      }
      if ([0, 2, 3, 6, 9, 10, 13, 15].includes(i)) {
        const root = x + rand(-.85, .85);
        for (let k = 0; k < 42; k++) {
          const u = root + rand(-.68, .68), y = 6.51 + rand(-.48, .51), z = rand(.13, .36);
          const w = rand(.075, .24), h = rand(.046, .108);
          add(quad([u - w, y, z], [u, y - h, z + .03], [u + w, y + .033, z], [u, y + h, z - .025]),
            ["#42492d", "#666943", "#77804f", "#575d38"][k % 4]);
        }
      }
    }

    // Roof rooms break up the skyline behind the open edge.
    for (const [x, w, d, h, c] of [[1.7, 3.0, 3.6, 2.6, "#a49987"], [11.9, 5.0, 4.2, 1.38, "#a67475"],
      [26.6, 4.2, 3.5, 1.1, "#997d72"]] as const) {
      block(w, h, d, x, PINK_ROOF + h / 2, -3.22, c);
      block(w + .51, .16, d + .44, x, PINK_ROOF + h, -3.22, "#57534d");
    }
    block(row, .22, 1.05, corner + row / 2, 8.45, -.47, "#7b7065");
  }
}
