import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type { SurfaceName } from "../../core/types.ts";
import { bar, bevelBox, box, cylinder, lathe, move } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";

type Add = (name: SurfaceName, g: BufferGeometry, tint?: Tint) => void;

/** Smooth value between listed stations, [position, value...], positions falling. */
function between(rows: number[][], at: number): number[] {
  let i = 1;
  while (i < rows.length - 1 && at < rows[i][0]) i++;
  const a = rows[i - 1], b = rows[i], k = Math.max(0, Math.min(1, (a[0] - at) / (a[0] - b[0]))), s = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * s);
}

/** Skin over rings of points. `keep` picks which cells belong to this piece; normals stay smooth across the whole skin. */
function skin(rings: Point3[][], closed: boolean, keep: (row: number, column: number) => boolean = () => true): BufferGeometry {
  const columns = rings[0].length, index: number[] = [], all: number[] = [];
  const cells = closed ? columns : columns - 1;
  for (let r = 0; r < rings.length - 1; r++) for (let c = 0; c < cells; c++) {
    const a = r * columns + c, b = r * columns + ((c + 1) % columns), d = a + columns, e = b + columns;
    all.push(a, b, e, a, e, d);
    if (keep(r, c)) index.push(a, b, e, a, e, d);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(rings.flat(2)), 3));
  g.setIndex(all);
  g.computeVertexNormals();
  g.setIndex(index);
  return g;
}

/** Town car, nose towards +Z: a short hatchback or a longer three-box sedan. */
export function car(add: Add, sedan: boolean, colour: Tint): void {
  const tail = sedan ? -2.15 : -1.78, nose = 1.92, axles = [sedan ? -1.32 : -1.2, 1.22];

  // Lower body: z, half width, sill height, top height.
  const plan = [
    [nose, 0.52, 0.34, 0.6], [nose - 0.05, 0.64, 0.27, 0.7], [nose - 0.2, 0.75, 0.24, 0.8], [1.3, 0.8, 0.24, 0.89], [0.8, 0.815, 0.24, 0.97], [0, 0.82, 0.24, 0.98],
    ...(sedan ? [[-1.3, 0.81, 0.24, 1.0], [-1.95, 0.76, 0.27, 0.99]] : [[-1.2, 0.81, 0.24, 1.0], [-1.6, 0.77, 0.27, 1.0]]), [tail + 0.06, 0.69, 0.3, 0.95], [tail, 0.6, 0.36, 0.84],
  ];
  const rings: Point3[][] = [];
  for (let i = 0; i <= 26; i++) {
    const z = nose + (tail - nose) * (0.5 - 0.5 * Math.cos((i / 26) * Math.PI)), [w, low, top] = between(plan, z);
    const h = top - low;
    const half: [number, number][] = [[0, low], [w * 0.82, low], [w * 0.95, low + h * 0.08], [w * 0.985, low + h * 0.25], [w, low + h * 0.5], [w * 0.99, low + h * 0.68], [w * 0.965, low + h * 0.86], [w * 0.9, low + h * 0.96], [w * 0.74, top], [0, top + 0.015]];
    rings.push([...half.map(([x, y]): Point3 => [-x, y, z]), ...half.slice(1, -1).reverse().map(([x, y]): Point3 => [x, y, z])]);
  }
  add("paint", skin(rings, true), colour);
  for (const end of [rings[0], rings.at(-1)!]) {
    const centre: Point3 = [0, (end[0][1] + end[9][1]) / 2, end[0][2]];
    add("paint", skin(end === rings[0] ? [end.map(() => centre), end] : [end, end.map(() => centre)], true), colour);
  }

  // Cabin: rounded outlines at rising heights. y, half width, front, back.
  const back = sedan ? -1.52 : tail + 0.05, roofBack = sedan ? -0.98 : tail + 0.32;
  const levels = [[0.95, 0.755, 0.98, back], [1.02, 0.735, 0.87, back + 0.03], [1.38, 0.615, 0.31, roofBack - 0.03], [1.44, 0.575, 0.19, roofBack + 0.03], [1.49, 0.48, 0.02, roofBack + 0.16], [1.505, 0.25, -0.25, roofBack + 0.4], [1.507, 0, -0.5, -0.5]];
  const N = 40;
  const cabin = levels.map(([y, w, front, rear]) => Array.from({ length: N }, (_, i): Point3 => {
    const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = 0.42;
    return [Math.sign(s) * Math.abs(s) ** n * w, y, (front + rear) / 2 + Math.sign(c) * Math.abs(c) ** n * ((front - rear) / 2)];
  }));
  // Pillars: at the four corners and between the doors, everything else at window height is glass.
  const pillar = (c: number) => {
    const m = cabin[1][c], n = cabin[1][(c + 1) % N], x = Math.abs(m[0] + n[0]) / 2, z = (m[2] + n[2]) / 2;
    const corner = x > 0.6 && (z > 0.7 || z < back + 0.22);
    return corner || (x > 0.7 && Math.abs(z + 0.28) < 0.09);
  };
  add("glass", skin(cabin, true, (r, c) => r === 1 && !pillar(c)), 1.2);
  add("paint", skin(cabin, true, (r, c) => r !== 1 || pillar(c)), colour);

  for (const side of [-1, 1]) {
    const x = side * 0.817;
    for (const z of axles) {
      // Dark arch, tyre and a steel wheel flush with the body.
      add("rubber", move(cylinder(0.355, 0.355, 0.03, 18, [0, -0.015, 0]), [side * 0.812, 0.32, z], 0, 0, Math.PI / 2), 0.35);
      add("rubber", move(lathe([[0.19, -0.1], [0.285, -0.095], [0.3, -0.06], [0.3, 0.06], [0.285, 0.095], [0.19, 0.1]], 18), [side * 0.735, 0.3, z], 0, 0, Math.PI / 2), 0.9);
      add("metalDark", move(lathe([[0.195, 0.095], [0.17, 0.07], [0.09, 0.055], [0.06, 0.08], [0, 0.085]], 14), [side * 0.748, 0.3, z], 0, 0, -side * Math.PI / 2), 4.5);
      for (let i = 0; i < 6; i++) add("rubber", move(box(0.035, 0.012, 0.05, [0, 0.13, 0]), [side * 0.829, 0.3, z], 0, (i / 6) * Math.PI * 2), 0.4);
    }
    // Door gaps, handles, rubbing strip, sill.
    for (const z of [0.72, -0.28, -1.0]) add("rubber", box(0.006, 0.6, 0.012, [x, 0.62, z]), 0.4);
    for (const z of [-0.12, -0.86]) add("metalDark", bevelBox(0.03, 0.03, 0.15, [x, 0.83, z], 0.01), 1.5);
    add("rubber", bevelBox(0.03, 0.05, axles[1] - axles[0] - 0.8, [side * 0.822, 0.52, (axles[0] + axles[1]) / 2], 0.01), 1.2);
    // Mirror.
    add("metalDark", bar([side * 0.74, 1.0, 0.72], [side * 0.86, 1.03, 0.7], 0.03));
    add("paint", bevelBox(0.15, 0.11, 0.08, [side * 0.92, 1.06, 0.69], 0.035), colour);
    // Lamps, moulded into the corners.
    add("glass", move(lathe([[0, -0.1], [0.075, -0.07], [0.09, 0], [0.075, 0.07], [0, 0.1]], 10).rotateZ(Math.PI / 2).scale(1.7, 0.85, 0.75), [side * 0.52, 0.69, nose - 0.075], side * 0.35), 6);
    add("trimRed", bevelBox(0.13, sedan ? 0.16 : 0.3, 0.1, [side * 0.61, sedan ? 0.8 : 0.82, tail + 0.055], 0.035), 1.5);
    add("rubber", bevelBox(0.16, 0.07, 0.05, [side * 0.52, 0.42, nose - 0.035], 0.02), 0.6);
  }
  add("rubber", bevelBox(1.02, 0.13, 0.09, [0, 0.36, nose - 0.02], 0.04), 0.9);
  add("rubber", bevelBox(1.12, 0.15, 0.09, [0, 0.42, tail + 0.0], 0.04), 0.9);
  add("rubber", bevelBox(0.62, 0.1, 0.05, [0, 0.61, nose - 0.005], 0.02), 0.5);
  add("metalDark", box(0.6, 0.012, 0.02, [0, 0.61, nose + 0.022]), 4);
  add("wallWhite", box(0.46, 0.1, 0.015, [0, 0.45, nose + 0.03]), 1.2);
  add("wallWhite", box(0.46, 0.1, 0.015, [0, 0.62, tail - 0.012]), 1.2);
  for (const x of [-0.28, 0.2]) add("rubber", bar([x, 0.985, 0.98], [x + 0.32, 1.07, 0.82], 0.014), 0.5);
}
