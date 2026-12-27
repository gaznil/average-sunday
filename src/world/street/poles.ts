import { Vector3 } from "three/webgpu";
import type { Collider, Context, Part } from "../../core/types.ts";
import { contact, Batch, bevelBox, box, cable, cylinder, lathe, matrix, move, random, tube } from "./kit.ts";
import type { Point3 } from "./kit.ts";
import type { Placement } from "./placements.ts";
import { byBuilding, electricPoles, PAVEMENT, signalPole } from "./placements.ts";

/** Yellow post with a long arm out over the road (+X of its own space). */
export function signal(batch: Batch, colliders: Collider[], signalPole: Placement): void {
  const place = matrix([signalPole.x, signalPole.y ?? 0, signalPole.z], signalPole.yaw);
  const add = (name: Parameters<Batch["add"]>[0], g: ReturnType<typeof box>, tint = 1) => batch.add(name, g, tint, place);
  add("concrete", bevelBox(0.55, 0.3, 0.55, [0, 0.12, 0], 0.05), 0.8);
  add("contact", contact(1.15, 1.15));
  add("metalYellow", cylinder(0.14, 0.1, 6.9, 12));
  for (let i = 0; i < 4; i++) add("metalDark", cylinder(0.146, 0.146, 0.2, 12, [0, 0.35 + i * 0.4, 0], true), 0.6);
  add("metalYellow", tube([[-0.6, 6.25, 0], [3, 6.32, 0], [7.2, 6.2, 0]], 0.075, 10, 8, 0.7));
  add("metalYellow", tube([[0, 7.15, 0], [3.4, 6.36, 0]], 0.025, 4, 5));
  add("metalYellow", tube([[0, 5.4, 0], [1.1, 6.25, 0]], 0.04, 3, 5));
  const head = (x: number, y: number, across: boolean) => {
    const at = matrix([x, y, 0], across ? 0 : Math.PI / 2).premultiply(place);
    batch.add("metalDark", bevelBox(across ? 1.05 : 0.34, across ? 0.34 : 1.0, 0.28, [0, 0, 0], 0.04), 0.5, at);
    [-1, 0, 1].forEach((k) => {
      const lx = across ? k * 0.32 : 0, ly = across ? 0 : -k * 0.3;
      batch.add(k === -1 ? "trimRed" : "glass", move(lathe([[0.1, 0], [0.07, 0.02], [0, 0.03]], 12), [lx, ly, 0.14], 0, Math.PI / 2), k === -1 ? [1.5, 0.4, 0.3] : 0.6, at);
      batch.add("metalDark", box(0.22, 0.03, 0.16, [lx, ly + 0.12, 0.2]), 0.4, at);
    });
  };
  head(6.6, 6.05, true);
  head(0.26, 3.6, false);
  add("metalDark", bevelBox(0.3, 0.45, 0.25, [-0.2, 1.7, 0], 0.03), 0.8);
  colliders.push({ center: [signalPole.x, 3.4, signalPole.z], half: [0.18, 3.4, 0.18] });
}

/** One painted concrete pole with its crossarms; returns the four points wires hang from. */
export function electricPole(batch: Batch, colliders: Collider[], pole: Placement & { lean: number }, rand: ReturnType<typeof random>, foot: number, round = 7): Point3[] {
  const height = rand(8.2, 9);
  const place = matrix([pole.x, 0, pole.z], pole.yaw, 0, pole.lean);
  batch.add("concrete", cylinder(0.24, 0.22, 0.25, 10), 0.6, place);
  // The last pole stands in the road, the others on the paving.
  batch.add("contact", contact(1, 1), 1, matrix([pole.x, foot, pole.z]));
  // Painted in bands, blue below, white, blue again.
  const bands: [number, number, "metalBlue" | "wallWhite" | "concrete"][] = [[0, 1.5, "metalBlue"], [1.5, 2.3, "wallWhite"], [2.3, 2.8, "metalBlue"], [2.8, height, "concrete"]];
  for (const [a, b, name] of bands) {
    const r = (y: number) => 0.15 - (0.06 * y) / height;
    batch.add(name, cylinder(r(a), r(b), b - a, 10, [0, a, 0], b < height), rand(0.75, 0.95), place);
  }
  for (const [y, w] of [[height - 0.1, 1.5], [height - 0.65, 1.1]]) {
    batch.add("metalDark", box(w, 0.08, 0.08, [0, y, 0]), 0.8, place);
    for (const x of [-w / 2 + 0.08, -w / 4, w / 4, w / 2 - 0.08]) {
      batch.add("wallWhite", lathe([[0.02, 0], [0.05, 0.03], [0.03, 0.07], [0.045, 0.09], [0, 0.13]], round), 1, matrix([x, y + 0.04, 0]).premultiply(place));
    }
  }
  batch.add("metalDark", bevelBox(0.34, 0.45, 0.2, [0, 3.6, 0.16], 0.03), 0.9, place);
  for (let i = 0; i < 3; i++) batch.add("wire", tube([[0.1 - i * 0.08, height - 0.7, 0.1], [0.22 - i * 0.1, 6, 0.18], [0.05, 3.85, 0.2]], 0.012, 10, 3), 1, place);
  batch.add("wire", lathe([[0.2, 0], [0.24, 0.05], [0.2, 0.1]], 12), 1, matrix([0.05, 5.4 + rand(0, 0.6), 0.1], 0, rand(1.2, 1.9)).premultiply(place));
  const top: Point3[] = [-0.67, -0.3, 0.3, 0.67].map((x) => new Vector3(x, height, 0).applyMatrix4(place).toArray());
  colliders.push({ center: [pole.x, height / 2, pole.z], half: [0.17, height / 2, 0.17] });
  return top;
}

export function createPoles(ctx: Context): Part {
  const rand = random(53);
  const batch = new Batch();
  const colliders: Collider[] = [];
  const tops: Point3[][] = [];
  signal(batch, colliders, signalPole);

  for (const pole of electricPoles) tops.push(electricPole(batch, colliders, pole, rand, pole.x < -28 ? 0 : PAVEMENT));

  // Lines between the poles and away down the roads, each with its own sag.
  const links: [number, number][] = [[3, 0], [0, 1], [1, 2]];
  for (const [a, b] of links) for (let k = 0; k < 4; k++) batch.add("wire", cable(tops[a][k], tops[b][3 - k], rand(0.15, 0.9)));
  const away: [number, Point3][] = [[3, [-62, 8.4, 20]], [2, [52, 8.8, 8]], [0, [-34, 9.5, 74]], [1, [14, 9, 68]]];
  for (const [i, end] of away) for (let k = 0; k < 2; k++) batch.add("wire", cable(tops[i][k * 2], [end[0], end[1] - k * 0.6, end[2]], rand(0.4, 1.3)));
  // Every line ends on a pole, never in the air.
  for (const [, [x, y, z]] of away) batch.add("concrete", cylinder(0.15, 0.1, y + 0.3, 10, [x, 0, z]), 0.8);
  batch.add("concrete", cylinder(0.17, 0.1, 13.3, 10, [-36.5, 0, -34]), 0.8);
  // Service drops to the corner building.
  for (const [i, x, y] of [[0, 6.4, 6.5], [1, -5, 4.2], [1, -4.6, 6.8]]) {
    const end = byBuilding(x, x > 6 ? -3.6 : 0.12), hook = byBuilding(x, x > 6 ? -3.6 : 0.05);
    batch.add("wire", cable(tops[i][1], [end.x, y, end.z], rand(0.25, 0.8)));
    // A bracket and insulator on the wall, so the line ends on something.
    batch.add("metalDark", box(0.12, 0.3, 0.2, [0, 0, 0]), 0.7, matrix([hook.x, y, hook.z], hook.yaw));
  }
  batch.add("wire", cable(tops[3][0], [-37, 13, -34], 1.6, 0.014));
  batch.add("wire", cable(tops[3][3], [-36, 12, -34], 2.1, 0.014));

  return { object: batch.build(ctx.look), colliders };
}
