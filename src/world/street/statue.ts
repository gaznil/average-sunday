import { Matrix4, Vector3 } from "three/webgpu";
import type { BufferGeometry } from "three/webgpu";
import { Batch, cylinder, lathe, matrix, move, tube } from "./kit.ts";
import type { Point3 } from "./kit.ts";

/** Presses upright folds into a turned shape; `slant` leans them across the body. */
function fold(g: BufferGeometry, count: number, depth: number, slant = 0): BufferGeometry {
  const p = g.getAttribute("position"), v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + depth * Math.sin(Math.atan2(v.x, v.z) * count + v.y * slant);
    p.setXYZ(i, v.x * k, v.y, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * A heavy walking figure with a staff: bald head bent forward, broad shawled shoulders, one deep-folded
 * drape to below the knee over thick calves. 2.4 m tall, faces +Z (so its left is +X), feet at y = 0.
 */
export function addStatue(batch: Batch, place: Matrix4): void {
  const broad = new Matrix4().makeScale(1.2, 1, 1.2).premultiply(place);
  const add = (g: BufferGeometry, tint = 1) => batch.add("statue", g, tint, broad);
  // Legs: the right one forward, the left one trailing on its toe.
  for (const [knee, calf, foot] of [
    [[-0.13, 0.62, 0.14], [-0.14, 0.4, 0.2], [-0.14, 0.08, 0.3]],
    [[0.13, 0.6, -0.04], [0.13, 0.4, -0.14], [0.14, 0.11, -0.25]],
  ] as Point3[][]) {
    add(tube([knee, calf], 0.12, 5, 10, 0.95));
    add(tube([calf, foot], 0.115, 6, 10, 0.55));
    add(move(lathe([[0, 0], [0.085, 0.01], [0.075, 0.07], [0, 0.1]], 10).scale(1, 1, 1.7), [foot[0], foot[1] - 0.09, foot[2] + 0.06]), 0.8);
  }
  // One heavy drape from the waist to below the knee, deeply pleated, with the pleated end in front.
  add(fold(lathe([[0.2, 0.44], [0.3, 0.46], [0.32, 0.66], [0.33, 0.92], [0.29, 1.15], [0.25, 1.36]], 48), 9, 0.14, 2.5).scale(1.05, 1, 0.86), 0.9);
  add(tube([[0, 1.22, 0.24], [-0.02, 0.85, 0.32], [-0.05, 0.47, 0.3]], 0.05, 8, 6, 2.2), 0.75);

  // Body, head and arms lean forward from the hips.
  const lean = matrix([0, 0, -0.12], 0, 0.11);
  const upper = (g: BufferGeometry, tint = 1) => add(g.applyMatrix4(lean), tint);
  upper(lathe([[0.25, 1.24], [0.27, 1.45], [0.33, 1.7], [0.37, 1.84], [0.31, 1.97], [0.12, 2.06]], 24).scale(1.08, 1, 0.74), 0.95);
  // The wrapped shawl: one thick mass over the shoulders and chest, hanging behind, folds running diagonally.
  const shawl = fold(lathe([[0.3, -0.6], [0.34, -0.32], [0.34, 0], [0.34, 0.18], [0.26, 0.29], [0.1, 0.36], [0, 0.37]], 48), 7, 0.11, 14);
  upper(move(shawl.scale(1.08, 1, 0.8), [0.05, 1.66, -0.02], 0, 0, 0.16), 0.82);
  upper(tube([[0.26, 2.0, 0], [0.18, 1.82, 0.25], [-0.03, 1.55, 0.29], [-0.27, 1.36, 0.16], [-0.28, 1.3, -0.12]], 0.09, 18, 8), 1.05);
  upper(tube([[0.24, 2.0, 0], [0.24, 1.7, -0.27], [0.19, 1.25, -0.3], [0.16, 0.78, -0.33]], 0.11, 14, 8, 0.9), 0.78);
  // Left arm wrapped under the cloth; right arm close to the side, hand out to the staff.
  upper(tube([[0.34, 1.86, 0], [0.39, 1.55, 0], [0.35, 1.33, 0.12], [0.2, 1.34, 0.26]], 0.1, 12, 8, 0.6), 0.85);
  upper(tube([[-0.33, 1.87, 0], [-0.36, 1.55, -0.01], [-0.35, 1.35, 0.08], [-0.37, 1.3, 0.27]], 0.095, 12, 8, 0.55));
  upper(move(lathe([[0, -0.06], [0.05, 0], [0, 0.06]], 8), [-0.37, 1.3, 0.29]));
  upper(tube([[0, 1.98, 0], [0, 2.1, 0.1]], 0.085, 4, 10));
  upper(move(lathe([[0, 0], [0.075, 0.02], [0.12, 0.1], [0.135, 0.19], [0.115, 0.27], [0.06, 0.315], [0, 0.325]], 16).scale(0.95, 1, 1.1), [0, 2.04, 0.13], 0, 0.2));
  for (const x of [-0.125, 0.125]) upper(move(lathe([[0, -0.045], [0.022, 0], [0, 0.045]], 6), [x, 2.2, 0.14]));
  upper(move(lathe([[0.03, 0], [0, 0.07]], 6), [0, 2.17, 0.27], 0, 1.7));
  // Staff from the ground to above the shoulder.
  add(tube([[-0.38, 0, 0.42], [-0.37, 1.3, 0.19], [-0.37, 2.02, 0.07]], 0.027, 8, 6), 0.8);
  add(cylinder(0.04, 0.02, 0.05, 8, [-0.37, 2.01, 0.07]), 0.8);
}
