import { BufferAttribute, PlaneGeometry, PointLight } from "three/webgpu";
import type { Context, Part } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, cable, cylinder, lathe, matrix, move, random } from "./kit.ts";

/** A sheet tied at the corners: sags in the middle, ripples towards the front edge. */
function tarp(w: number, d: number, back: number, front: number) {
  const g = new PlaneGeometry(w, d, 14, 8);
  const p = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), t = 0.5 - p.getY(i) / d;
    const sag = 0.13 * (1 - (2 * x / w) ** 2) * Math.sin(Math.PI * t) + 0.025 * Math.sin(x * 9) * t;
    p.setXYZ(i, x, back + (front - back) * t - sag, (t - 0.5) * d);
  }
  g.computeVertexNormals();
  return g;
}

export function createTeaStall(ctx: Context): Part {
  const rand = random(37);
  const batch = new Batch();

  // Counter of planks with a metal top.
  for (let i = 0; i < 10; i++) batch.add("wood", bevelBox(0.19, 0.8, 0.05, [-0.86 + i * 0.191, 0.46, 0.34], 0.012), rand(0.6, 1.1));
  for (const x of [-0.93, 0.93]) batch.add("wood", bevelBox(0.07, 0.84, 0.7, [x, 0.42, 0]), 0.7);
  batch.add("wallGrey", bevelBox(2.05, 0.06, 0.82, [0, 0.9, 0.02]), 0.8);

  // Kettle boiler, pots and a ladle.
  batch.add("wallGrey", move(lathe([[0, 0], [0.19, 0], [0.21, 0.05], [0.18, 0.42], [0.2, 0.46], [0.11, 0.55], [0.03, 0.58], [0.045, 0.63], [0, 0.65]], 18), [0.6, 0.93, -0.05]), 1.15);
  batch.add("wallGrey", bar([0.79, 1.05, -0.05], [0.95, 1.02, 0.02], 0.035));
  for (const [x, z, r] of [[0.15, -0.1, 0.16], [-0.22, -0.14, 0.13], [0.02, 0.2, 0.08]]) {
    batch.add("wallGrey", move(lathe([[0, 0], [r * 0.85, 0], [r, r * 0.3], [r, r * 1.3], [r * 1.1, r * 1.4], [r * 0.9, r * 1.42], [0, r * 1.5]], 16), [x, 0.93, z]), rand(0.8, 1.2));
  }
  // Snack jars with red lids.
  for (let i = 0; i < 3; i++) {
    const x = -0.88 + i * 0.22;
    batch.add("glass", cylinder(0.085, 0.085, 0.24, 12, [x, 0.93, 0.2]), 1.2);
    batch.add("trimRed", cylinder(0.092, 0.08, 0.05, 12, [x, 1.17, 0.2]));
  }

  // Frame, sheet, back shelf.
  for (const x of [-1.35, 1.35]) {
    batch.add("wood", cylinder(0.045, 0.035, 2.25, 8, [x, 0, 0.95]), 0.6);
    batch.add("wood", cylinder(0.045, 0.035, 2.6, 8, [x, 0, -0.75]), 0.6);
    batch.add("wood", bar([x, 2.55, -0.75], [x, 2.2, 0.95], 0.05), 0.6);
  }
  // Seen from above and from underneath.
  const sheet = move(tarp(2.95, 2.05, 2.62, 2.24), [0, 0, 0.13]);
  const under = sheet.clone();
  under.setIndex(Array.from(under.index!.array).reverse());
  under.computeVertexNormals();
  batch.add("tarpBlue", sheet);
  batch.add("tarpBlue", under, 0.7);
  for (let i = 0; i < 18; i++) batch.add("tarpBlue", box(0.13, rand(0.11, 0.17), 0.008, [-1.36 + i * 0.16, 2.15, 1.155]), rand(0.75, 1.1));
  for (const y of [1.2, 1.65]) {
    batch.add("wood", bevelBox(2.2, 0.04, 0.24, [0, y, -0.68]), 0.8);
    for (let x = -0.95; x < 1; x += 0.21) {
      batch.add("wallGrey", cylinder(0.06, 0.06, rand(0.12, 0.3), 8, [x, y + 0.02, -0.68]), [rand(0.6, 1.3), rand(0.6, 1.1), 0.5]);
    }
  }
  batch.add("wood", box(2.4, 2.1, 0.05, [0, 1.05, -0.85]), 0.35);

  for (const x of [-0.95, -0.45, 0.1, 0.65]) {
    batch.add("wire", cable([x, 2.5, 0.2], [x, 1.98, 0.55], 0.02, 0.006));
    batch.add("wire", cylinder(0.028, 0.02, 0.05, 8, [x, 1.95, 0.55]));
    batch.add("lampWarm", move(lathe([[0, -0.07], [0.04, -0.055], [0.052, -0.02], [0.028, 0.025], [0.018, 0.04]], 10), [x, 1.92, 0.55]));
  }

  // Bench beside the counter.
  for (const z of [-0.09, 0.09]) batch.add("wood", bevelBox(1.25, 0.05, 0.16, [1.75, 0.46, 0.75 + z]), rand(0.7, 1));
  for (const x of [1.22, 2.28]) for (const z of [0.62, 0.88]) batch.add("wood", bevelBox(0.07, 0.45, 0.07, [x, 0.22, z]), 0.6);

  // Tea glasses in two uneven rows.
  for (let i = 0; i < 11; i++) {
    const at = matrix([-0.6 + (i % 6) * 0.095 + rand(-0.012, 0.012), 0.93, 0.27 + Math.floor(i / 6) * 0.1], rand(0, 6), 0, 0, rand(0.92, 1.08));
    batch.add("glass", lathe([[0, 0.005], [0.028, 0], [0.038, 0.11], [0.033, 0.11], [0.025, 0.012]], 9), rand(0.9, 1.2), at);
  }

  const object = batch.build(ctx.look);
  if (ctx.params.time === "evening") {
    const glow = new PointLight("#ff9d4d", 14, 9, 2);
    glow.position.set(0, 1.85, 0.45);
    object.add(glow);
  }
  return {
    object,
    colliders: [
      { center: [0, 0.6, 0], half: [1.03, 0.6, 0.42] },
      { center: [1.75, 0.25, 0.75], half: [0.63, 0.25, 0.18] },
      { center: [0, 1.1, -0.8], half: [1.35, 1.1, 0.08] },
    ],
  };
}
