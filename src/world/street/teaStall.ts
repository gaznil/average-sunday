import { BufferAttribute, PlaneGeometry, Vector3 } from "three/webgpu";
import type { Context, Part } from "../../core/types.ts";
import { contact, Batch, bar, bevelBox, box, cable, cylinder, lathe, matrix, move, random, tube } from "./kit.ts";

/** Where the bulbs hang, in the stall's own space. */
export const BULBS = new Vector3(0, 2, 1.75);

/** A sheet tied to the wall and two posts: slopes down, sags in the middle, ripples at the front. */
function tarp(w: number, d: number, back: number, front: number) {
  const g = new PlaneGeometry(w, d, 14, 10);
  const p = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), t = 0.5 - p.getY(i) / d;
    const sag = 0.16 * (1 - (2 * x / w) ** 2) * Math.sin(Math.PI * t) + 0.03 * Math.sin(x * 8) * t;
    p.setXYZ(i, x, back + (front - back) * t - sag, t * d);
  }
  g.computeVertexNormals();
  return g;
}

/** A tea shop built against the wall behind it (z = 0), open to +Z. */
export function createTeaStall(ctx: Context): Part {
  const rand = random(37);
  const batch = new Batch();

  // Smoke-dark back wall filling the bay.
  batch.add("wood", box(2.75, 2.75, 0.06, [0, 1.52, -0.27]), 0.22);

  // Masonry counter with a tiled front and a steel top.
  batch.add("concrete", bevelBox(2.6, 0.86, 0.66, [0, 0.43, 1.75], 0.03), 0.9);
  for (let i = 0; i < 9; i++) batch.add("wallWhite", bevelBox(0.27, 0.62, 0.03, [-1.14 + i * 0.285, 0.45, 2.085], 0.008), rand(0.45, 0.7));
  batch.add("paint", bevelBox(2.72, 0.06, 0.76, [0, 0.89, 1.75], 0.015), 0.45);
  const top = 0.92;

  // Four big steel vessels: the boiler, two pots and a milk can.
  const vessel = (profile: [number, number][], x: number, z: number, tint: number) =>
    batch.add("paint", move(lathe(profile, 20), [x, top, z]), tint * 0.22);
  vessel([[0, 0], [0.22, 0], [0.25, 0.07], [0.22, 0.5], [0.25, 0.55], [0.14, 0.66], [0.04, 0.7], [0.055, 0.76], [0, 0.78]], 0.95, 1.7, 0.75);
  vessel([[0, 0], [0.2, 0], [0.25, 0.08], [0.25, 0.34], [0.27, 0.37], [0.2, 0.4], [0.05, 0.45], [0, 0.46]], 0.36, 1.66, 0.55);
  vessel([[0, 0], [0.17, 0], [0.21, 0.06], [0.21, 0.3], [0.23, 0.33], [0.16, 0.36], [0, 0.39]], -0.17, 1.66, 0.65);
  vessel([[0, 0], [0.16, 0], [0.18, 0.05], [0.18, 0.36], [0.1, 0.46], [0.11, 0.54], [0, 0.56]], -0.65, 1.64, 0.5);
  batch.add("paint", tube([[1.17, top + 0.14, 1.7], [1.3, top + 0.18, 1.72], [1.34, top + 0.3, 1.74]], 0.022, 6, 6), 0.6);
  for (let i = 0; i < 3; i++) {
    const x = -1.14 + i * 0.17;
    batch.add("glass", cylinder(0.072, 0.072, 0.2, 12, [x, top, 1.9]), 1.2);
    batch.add("trimRed", cylinder(0.078, 0.068, 0.045, 12, [x, top + 0.2, 1.9]));
  }
  for (let i = 0; i < 11; i++) {
    const at = matrix([-0.45 + (i % 6) * 0.095 + rand(-0.012, 0.012), top, 1.98 + Math.floor(i / 6) * 0.085], rand(0, 6), 0, 0, rand(0.92, 1.08));
    batch.add("glass", lathe([[0, 0.005], [0.028, 0], [0.038, 0.11], [0.033, 0.11], [0.025, 0.012]], 9), rand(0.9, 1.2), at);
  }

  // Gas stove on its own stand, with the cylinder under it.
  batch.add("metalDark", bevelBox(0.72, 0.09, 0.42, [-0.8, 0.8, 0.45], 0.015), 0.8);
  for (const x of [-1.12, -0.48]) for (const z of [0.28, 0.62]) batch.add("metalDark", box(0.04, 0.76, 0.04, [x, 0.38, z]));
  for (const x of [-0.98, -0.62]) {
    batch.add("metalDark", cylinder(0.1, 0.09, 0.035, 12, [x, 0.845, 0.45]), 0.5);
    batch.add("paint", cylinder(0.045, 0.045, 0.05, 10, [x, 0.85, 0.45]), 0.2);
  }
  batch.add("trimRed", lathe([[0, 0], [0.15, 0], [0.17, 0.08], [0.17, 0.42], [0.12, 0.52], [0.05, 0.54], [0.05, 0.6], [0, 0.6]], 16), 0.8, matrix([-0.8, 0, 0.45]));
  batch.add("wire", tube([[-0.8, 0.6, 0.45], [-0.6, 0.66, 0.28], [-0.55, 0.78, 0.36]], 0.012, 8, 4));

  // Shelves of tins and jars.
  for (const y of [1.45, 1.95]) {
    batch.add("wood", bevelBox(2.4, 0.045, 0.3, [0, y, -0.09]), 0.7);
    for (let x = -1.05; x < 1.1; x += 0.21) {
      batch.add("wallGrey", cylinder(0.07, 0.07, rand(0.14, 0.34), 10, [x, y + 0.022, -0.09]), [rand(0.6, 1.3), rand(0.6, 1.1), 0.5]);
    }
  }

  // Tarp sloping from the wall, on two posts.
  for (const x of [-1.42, 1.42]) {
    batch.add("wood", cylinder(0.05, 0.04, 2.3, 8, [x, 0, 3.15]), 0.55);
    batch.add("wood", bar([x, 2.93, 0], [x, 2.3, 3.2], 0.05), 0.55);
  }
  batch.add("wood", bar([-1.5, 2.3, 3.18], [1.5, 2.3, 3.18], 0.05), 0.55);
  const sheet = move(tarp(3.1, 3.3, 2.98, 2.34), [0, 0, 0.02]);
  const under = sheet.clone();
  under.setIndex(Array.from(under.index!.array).reverse());
  under.computeVertexNormals();
  batch.add("tarpBlue", sheet);
  batch.add("tarpBlue", under, 0.7);
  for (let i = 0; i < 19; i++) batch.add("tarpBlue", box(0.15, rand(0.12, 0.2), 0.008, [-1.44 + i * 0.16, 2.24, 3.33]), rand(0.7, 1.1));

  for (const x of [-0.85, -0.3, 0.3, 0.85]) {
    batch.add("wire", cable([x, 2.55, 1.6], [x, 2.07, BULBS.z], 0.02, 0.006));
    batch.add("wire", cylinder(0.028, 0.02, 0.05, 8, [x, 2.02, BULBS.z]));
    batch.add("lampWarm", move(lathe([[0, -0.07], [0.04, -0.055], [0.052, -0.02], [0.028, 0.025], [0.018, 0.04]], 10), [x, 1.99, BULBS.z]));
  }

  batch.add("contact", contact(3.5, 1.6, [0, 0, 1.8]));
  batch.add("contact", contact(3, 1.1, [0, 0.002, 1.75]));
  for (const x of [-1.42, 1.42]) batch.add("contact", contact(0.42, 0.42, [x, 0, 3.15]));
  for (const x of [-1.42, 1.42]) batch.add("contact", contact(0.24, 0.24, [x, 0.002, 3.15]));
  batch.add("contact", contact(1.2, 1, [-0.8, 0, 0.45]));
  // Two stools for customers.
  for (const [x, z] of [[0.55, 2.75], [1.15, 2.55]]) {
    batch.add("contact", contact(0.8, 0.8, [x, 0, z]));
    batch.add("wood", lathe([[0, 0.42], [0.17, 0.42], [0.18, 0.445], [0.17, 0.47], [0, 0.475]], 14), rand(0.7, 1), matrix([x, 0, z]));
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2) + 0.6, s = Math.sin(a), c = Math.cos(a);
      batch.add("contact", contact(0.15, 0.15, [x + s * 0.14, 0.003, z + c * 0.14]));
      batch.add("wood", bar([x + s * 0.14, 0, z + c * 0.14], [x + s * 0.09, 0.43, z + c * 0.09], 0.035), 0.6);
    }
  }

  return {
    object: batch.build(ctx.look),
    colliders: [
      { center: [0, 0.6, 1.75], half: [1.36, 0.6, 0.38] },
      { center: [0, 1.4, -0.2], half: [1.4, 1.4, 0.12] },
      { center: [-0.8, 0.45, 0.45], half: [0.38, 0.45, 0.24] },
    ],
  };
}
