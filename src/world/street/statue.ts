import type { BufferGeometry, Matrix4 } from "three/webgpu";
import { Batch, cylinder, lathe, move, tube } from "./kit.ts";

/** Standing figure in a wrapped cloth and shawl, mid-step, 2.4 m from sole to crown. Faces +Z, feet at y = 0. */
export function addStatue(batch: Batch, place: Matrix4): void {
  const add = (g: BufferGeometry, tint = 1) => batch.add("statue", g, tint, place);
  for (const [side, step] of [[-1, 0.2], [1, -0.14]]) {
    add(tube([[side * 0.13, 1.0, 0], [side * 0.14, 0.56, step * 0.6 + 0.02], [side * 0.14, 0.09, step]], 0.095, 8, 8, 0.6));
    add(move(lathe([[0, 0], [0.085, 0.01], [0.075, 0.07], [0, 0.1]], 8), [side * 0.14, 0, step + 0.06]).scale(1, 1, 1), 0.8);
  }
  // Wrapped lower cloth, waist to knee, flatter front to back.
  add(lathe([[0.17, 0.78], [0.27, 0.86], [0.265, 1.05], [0.22, 1.28], [0.2, 1.36]], 14).scale(1, 1, 0.74), 0.9);
  // Torso, sloping shoulders.
  add(lathe([[0.2, 1.32], [0.2, 1.5], [0.27, 1.78], [0.29, 1.9], [0.2, 1.99], [0.07, 2.04]], 14).scale(1, 1, 0.68));
  // Shawl over the left shoulder and hanging down the back, with folds.
  add(tube([[0.2, 1.3, 0.17], [-0.02, 1.62, 0.21], [-0.2, 1.93, 0.08], [-0.22, 1.9, -0.14], [-0.14, 1.45, -0.2], [-0.12, 1.0, -0.23]], 0.075, 24, 8, 1.25), 0.82);
  add(tube([[0.24, 1.82, 0.08], [0.05, 1.55, 0.19], [-0.17, 1.38, 0.16], [-0.2, 1.3, -0.14], [0.12, 1.28, -0.17]], 0.05, 18, 6), 1.1);
  for (const x of [-0.1, 0.02, 0.13]) add(tube([[x, 1.34, 0.15], [x * 1.3, 1.08, 0.2], [x * 1.5, 0.84, 0.19]], 0.026, 8, 5, 1.6), 0.8);
  // Arms: one by the side, one bent forward.
  add(tube([[0.28, 1.87, 0], [0.37, 1.55, -0.03], [0.36, 1.25, 0.04], [0.33, 1.05, 0.08]], 0.075, 12, 8, 0.55));
  add(tube([[-0.27, 1.87, 0], [-0.36, 1.55, -0.02], [-0.33, 1.42, 0.14], [-0.2, 1.46, 0.3]], 0.075, 12, 8, 0.6));
  add(cylinder(0.065, 0.06, 0.13, 8, [0, 2.0, 0.01]));
  add(move(lathe([[0, 0], [0.07, 0.025], [0.115, 0.11], [0.12, 0.18], [0.095, 0.245], [0, 0.28]], 14), [0, 2.1, 0.02]).scale(1, 1, 1));
  for (const x of [-0.12, 0.12]) add(move(lathe([[0, -0.04], [0.022, 0], [0, 0.04]], 6), [x, 2.24, 0.02]));
  add(move(lathe([[0.028, 0], [0, 0.06]], 6), [0, 2.21, 0.14], 0, 1.5));
}
