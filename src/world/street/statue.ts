import { Vector3 } from "three/webgpu";
import type { BufferGeometry, Matrix4 } from "three/webgpu";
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
 * A heavy walking figure with a staff, 2.4 m tall: bald head bent forward, shawl wrapped over the left
 * shoulder, knee-length dhoti, thin legs. Faces +Z (so its left is +X), feet at y = 0.
 */
export function addStatue(batch: Batch, place: Matrix4): void {
  const add = (g: BufferGeometry, tint = 1) => batch.add("statue", g, tint, place);
  // Legs: the right one forward, the left one trailing on its toe.
  for (const [hip, knee, foot] of [
    [[-0.11, 0.95, 0.02], [-0.13, 0.58, 0.19], [-0.14, 0.08, 0.33]],
    [[0.11, 0.95, 0], [0.12, 0.54, -0.06], [0.14, 0.11, -0.27]],
  ] as Point3[][]) {
    add(tube([hip, knee, foot], 0.085, 10, 8, 0.55));
    add(move(lathe([[0, 0], [0.07, 0.01], [0.06, 0.06], [0, 0.085]], 8).scale(1, 1, 1.7), [foot[0], foot[1] - 0.08, foot[2] + 0.05]), 0.8);
  }
  // Dhoti to the knee, deeply pleated, with the pleated end hanging in front.
  add(fold(lathe([[0.2, 0.6], [0.25, 0.68], [0.27, 0.92], [0.25, 1.15], [0.23, 1.34]], 36), 11, 0.09).scale(1.05, 1, 0.82), 0.9);
  add(tube([[0, 1.2, 0.2], [-0.02, 0.9, 0.25], [-0.05, 0.62, 0.27]], 0.04, 8, 5, 2), 0.75);

  // Body, head and arms lean forward from the hips.
  const lean = matrix([0, 0, -0.12], 0, 0.11);
  const upper = (g: BufferGeometry, tint = 1) => add(g.applyMatrix4(lean), tint);
  upper(lathe([[0.22, 1.24], [0.23, 1.45], [0.29, 1.72], [0.31, 1.86], [0.24, 1.98], [0.09, 2.05]], 24).scale(1.05, 1, 0.72), 0.95);
  // The wrapped shawl: one thick mass over the left shoulder and chest, hanging behind, folds running diagonally.
  const shawl = fold(lathe([[0.26, -0.55], [0.3, -0.3], [0.29, 0], [0.27, 0.2], [0.2, 0.31], [0.08, 0.36], [0, 0.37]], 40), 7, 0.08, 16);
  upper(move(shawl.scale(1.02, 1, 0.8), [0.07, 1.66, -0.015], 0, 0, 0.2), 0.82);
  upper(tube([[0.22, 1.99, 0], [0.16, 1.82, 0.22], [-0.03, 1.57, 0.25], [-0.23, 1.38, 0.13], [-0.24, 1.33, -0.1]], 0.075, 18, 7), 1.05);
  upper(tube([[0.22, 1.99, 0], [0.22, 1.7, -0.23], [0.17, 1.3, -0.25], [0.14, 0.95, -0.27]], 0.09, 14, 7, 0.9), 0.78);
  // Left arm wrapped under the cloth; right arm close to the side, hand out to the staff.
  upper(tube([[0.3, 1.86, 0], [0.34, 1.55, 0], [0.31, 1.33, 0.11], [0.18, 1.34, 0.23]], 0.09, 12, 8, 0.6), 0.85);
  upper(tube([[-0.28, 1.87, 0], [-0.31, 1.55, -0.01], [-0.31, 1.35, 0.08], [-0.35, 1.3, 0.27]], 0.08, 12, 8, 0.6));
  upper(move(lathe([[0, -0.06], [0.05, 0], [0, 0.06]], 8), [-0.36, 1.3, 0.29]));
  upper(tube([[0, 1.98, 0], [0, 2.1, 0.1]], 0.075, 4, 10));
  upper(move(lathe([[0, 0], [0.075, 0.02], [0.12, 0.1], [0.135, 0.19], [0.115, 0.27], [0.06, 0.315], [0, 0.325]], 16).scale(1, 1, 1.1), [0, 2.04, 0.13], 0, 0.2));
  for (const x of [-0.13, 0.13]) upper(move(lathe([[0, -0.045], [0.022, 0], [0, 0.045]], 6), [x, 2.2, 0.14]));
  upper(move(lathe([[0.03, 0], [0, 0.07]], 6), [0, 2.17, 0.27], 0, 1.7));
  // Staff from the ground to above the shoulder.
  add(tube([[-0.37, 0, 0.42], [-0.36, 1.3, 0.19], [-0.36, 2.02, 0.07]], 0.027, 8, 6), 0.8);
  add(cylinder(0.04, 0.02, 0.05, 8, [-0.36, 2.01, 0.07]), 0.8);
}
