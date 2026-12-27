import { Group } from "three/webgpu";
import type { BufferGeometry, Matrix4 } from "three/webgpu";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, contact, cylinder, extrudeSide, matrix, move, quad, random } from "./kit.ts";
import type { Tint } from "./kit.ts";
import { autoStand, bus, carrier, cars, scooterRows } from "./placements.ts";
import type { Placement } from "./placements.ts";
import { autoBody, scooterParts } from "./vehicles.ts";

type Add = (name: SurfaceName, g: BufferGeometry, tint?: Tint) => void;

/** A round-enough road wheel with a steel hub, axle along X: 96 triangles. */
function wheel(add: Add, x: number, z: number, radius: number, width: number) {
  add("rubber", move(cylinder(radius, radius, width, 14, [0, -width / 2, 0]), [x, radius, z], 0, 0, Math.PI / 2), 0.7);
  add("metalDark", move(cylinder(radius * 0.58, radius * 0.5, width + 0.03, 10, [0, -(width + 0.03) / 2, 0]), [x, radius, z], 0, 0, Math.PI / 2), 2.6);
}

/** A flat pane on the side of a body: corners as [z, y], mirrored to both sides. */
function panes(add: Add, name: SurfaceName, x: number, corners: [number, number][], tint: Tint = 1) {
  const [a, b, c, d] = corners;
  add(name, quad([x, a[1], a[0]], [x, d[1], d[0]], [x, c[1], c[0]], [x, b[1], b[0]]), tint);
  add(name, quad([-x, a[1], a[0]], [-x, b[1], b[0]], [-x, c[1], c[0]], [-x, d[1], d[0]]), tint);
}

/** Narrows a body towards its nose and tail, and its glass towards the roof, so it is not a slab. */
function shape(g: BufferGeometry, front: number, back: number, from = 1, lean = 0): BufferGeometry {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), end = Math.max(0, z > 0 ? z / front : z / back);
    p.setX(i, p.getX(i) * (1 - 0.16 * end ** 4 - lean * Math.max(0, p.getY(i) - from)));
  }
  g.computeVertexNormals();
  return g;
}

/** Town car, nose towards +Z: a short hatchback or a longer three-box sedan. */
function car(add: Add, sedan: boolean, colour: Tint) {
  const tail = sedan ? -2.15 : -1.75, width = 1.62;
  for (const z of [sedan ? -1.35 : -1.18, 1.2]) for (const x of [-0.72, 0.72]) wheel(add, x, z, 0.3, 0.2);
  // Lower body with wheel arches.
  add("paint", shape(extrudeSide([
    [tail, 0.42], [tail + 0.28, 0.3], [-1.6 + (sedan ? -0.1 : 0.06), 0.55], [-1.0 - (sedan ? 0.12 : 0), 0.58], [-0.75, 0.28], [0.75, 0.28], [0.95, 0.62], [1.48, 0.62],
    [1.66, 0.32], [1.9, 0.36], [1.93, 0.66], [1.72, 0.84], [0.82, 0.98], [tail + 0.55, 1.0], [tail + 0.02, 0.92],
  ], width, 0.14), 1.95, tail), colour);
  // Glass house and its roof.
  const back = sedan ? -1.5 : tail + 0.08, roofBack = sedan ? -0.95 : tail + 0.3;
  add("glass", shape(extrudeSide([[back, 0.96], [0.86, 0.96], [0.25, 1.46], [roofBack, 1.46]], width - 0.12, 0.07), 9, -9, 0.96, 0.24), 1.2);
  add("paint", shape(extrudeSide([[roofBack - 0.04, 1.43], [0.32, 1.43], [0.14, 1.53], [roofBack + 0.12, 1.53]], width - 0.32, 0.05), 9, -9), colour);
  for (const z of [-0.2, roofBack + 0.08]) for (const x of [-1, 1]) add("paint", bar([x * (width / 2 - 0.06), 0.98, z], [x * (width / 2 - 0.165), 1.45, z], 0.07), colour);
  // Bumpers, lamps, plates and mirrors.
  add("rubber", bevelBox(width - 0.1, 0.2, 0.12, [0, 0.42, 1.9], 0.05));
  add("rubber", bevelBox(width - 0.1, 0.2, 0.12, [0, 0.46, tail + 0.06], 0.05));
  for (const x of [-0.48, 0.48]) {
    add("glass", bevelBox(0.3, 0.12, 0.08, [x, 0.7, 1.89], 0.03), 4);
    add("trimRed", box(0.22, 0.2, 0.05, [x * 1.1, 0.8, tail + 0.02]), 1.2);
    add("metalDark", bevelBox(0.16, 0.11, 0.1, [x * 1.62, 1.04, 0.74], 0.03));
  }
  add("metalDark", bevelBox(0.62, 0.14, 0.05, [0, 0.66, 1.925], 0.02), 0.5);
  add("wallWhite", box(0.46, 0.11, 0.02, [0, 0.45, 1.965]), 1.2);
  add("metalYellow", box(0.46, 0.11, 0.02, [0, 0.66, tail - 0.01]), 1.1);
}

/** Blue private bus, 10.5 x 2.5 x 3.1 m, rounded front towards +Z, door on the left (kerb) side. */
function privateBus(add: Add) {
  const blue: Tint = [0.025, 0.17, 0.62], white: Tint = 0.95;
  const half = 1.25;
  for (const z of [-3.1, 3.2]) for (const x of [-1.08, 1.08]) wheel(add, x, z, 0.5, 0.32);
  // Skirt with arches, waist, pillars and roof.
  add("paint", extrudeSide([[-5.25, 0.55], [-3.75, 0.45], [-3.55, 1.0], [-2.65, 1.0], [-2.45, 0.45], [2.55, 0.45], [2.75, 1.0], [3.65, 1.0], [3.85, 0.45], [5.05, 0.5], [5.25, 0.8], [5.22, 1.55], [-5.25, 1.55]], half * 2, 0.08), blue);
  add("paint", extrudeSide([[-5.25, 2.55], [5.02, 2.55], [4.75, 2.92], [4.2, 3.1], [-4.9, 3.1], [-5.25, 2.85]], half * 2, 0.16), blue);
  add("glass", extrudeSide([[-5.16, 1.55], [5.14, 1.55], [4.98, 2.56], [-5.16, 2.56]], half * 2 - 0.1, 0.05), 2.6);
  for (let z = -5.15; z < 4.4; z += 1.05) add("paint", box(half * 2 - 0.03, 1.02, 0.12, [0, 2.05, z]), blue);
  // Window bars and the painted stripes private buses carry.
  for (const y of [1.8, 2.05]) panes(add, "metalDark", half - 0.02, [[-5.1, y], [4.4, y], [4.4, y + 0.035], [-5.1, y + 0.035]], 1.6);
  panes(add, "paint", half + 0.005, [[-5.18, 1.3], [5.1, 1.3], [5.1, 1.45], [-5.18, 1.45]], white);
  panes(add, "paint", half + 0.006, [[-4.9, 1.1], [3.2, 1.1], [4.6, 1.19], [-4.9, 1.19]], white);
  panes(add, "paint", half + 0.007, [[-5.0, 2.72], [4.4, 2.72], [4.35, 2.82], [-5.0, 2.82]], white);
  // Front door on the kerb side (+X is the left when facing +Z).
  add("glass", box(0.03, 2.0, 0.9, [half + 0.012, 1.52, 3.85]), 0.8);
  for (const z of [3.38, 3.85, 4.32]) add("metalDark", box(0.05, 2.04, 0.05, [half + 0.02, 1.52, z]), 1.8);
  add("metalDark", box(0.2, 0.06, 0.95, [half + 0.05, 0.5, 3.85]), 1.2);
  // Windscreen, destination board, grille, lamps, bumpers, mirrors, roof carrier.
  add("glass", quad([-1.12, 1.55, 5.232], [1.12, 1.55, 5.232], [1.1, 2.52, 5.08], [-1.1, 2.52, 5.08]), 1.3);
  add("metalDark", bar([0, 1.55, 5.24], [0, 2.52, 5.09], 0.05), 1.5);
  add("wallWhite", bevelBox(1.7, 0.28, 0.08, [0, 2.74, 4.98], 0.02), 1.1);
  add("paint", box(2.3, 0.3, 0.05, [0, 1.3, 5.25]), white);
  for (let y = 0.82; y < 1.1; y += 0.07) add("metalDark", box(1.1, 0.025, 0.03, [0, y, 5.25]), 1.4);
  for (const x of [-0.92, 0.92]) {
    add("glass", bevelBox(0.26, 0.18, 0.06, [x, 0.88, 5.23], 0.04), 4);
    add("trimRed", box(0.16, 0.36, 0.05, [x, 1.0, -5.27]), 1.2);
    add("metalDark", bar([x * 1.3, 2.35, 5.0], [x * 1.62, 2.2, 5.3], 0.05));
    add("glass", bevelBox(0.14, 0.4, 0.08, [x * 1.62, 2.02, 5.3], 0.03));
    add("metalDark", bar([x * 0.95, 3.22, -4.4], [x * 0.95, 3.22, 2.0], 0.05), 1.4);
    for (let z = -4.4; z <= 2; z += 1.6) add("metalDark", box(0.05, 0.14, 0.05, [x * 0.95, 3.15, z]), 1.4);
  }
  add("metalDark", bevelBox(2.5, 0.24, 0.16, [0, 0.62, 5.24], 0.05), 1.3);
  add("metalDark", bevelBox(2.5, 0.24, 0.16, [0, 0.65, -5.24], 0.05), 1.3);
  add("glass", box(1.9, 0.7, 0.02, [0, 2.1, -5.27]), 0.9);
}

/** Small yellow goods carrier: a flat-faced cab and an open slatted bed. */
function goods(add: Add) {
  const yellow: Tint = [0.95, 0.55, 0.03];
  for (const z of [-1.05, 1.2]) for (const x of [-0.66, 0.66]) wheel(add, x, z, 0.27, 0.18);
  add("metalDark", bevelBox(1.3, 0.14, 3.6, [0, 0.5, -0.05], 0.03), 0.7);
  add("paint", extrudeSide([[0.55, 0.52], [1.0, 0.5], [1.2, 0.68], [1.45, 0.52], [1.85, 0.55], [1.9, 1.02], [1.7, 1.78], [1.5, 1.9], [0.6, 1.9], [0.55, 1.75]], 1.5, 0.09), yellow);
  add("glass", quad([-0.64, 1.16, 1.885], [0.64, 1.16, 1.885], [0.63, 1.7, 1.745], [-0.63, 1.7, 1.745]), 1.3);
  panes(add, "glass", 0.752, [[0.72, 1.15], [1.7, 1.15], [1.55, 1.7], [0.72, 1.7]]);
  for (const x of [-0.5, 0.5]) add("glass", box(0.22, 0.13, 0.04, [x, 0.82, 1.9]), 4);
  add("metalDark", box(1.4, 0.16, 0.12, [0, 0.55, 1.88]), 1.2);
  add("paint", box(1.52, 0.08, 2.15, [0, 0.82, -0.68]), yellow);
  for (const x of [-0.74, 0.74]) {
    add("paint", box(0.05, 0.3, 2.15, [x, 1.0, -0.68]), yellow);
    for (let z = -1.7; z <= 0.4; z += 0.42) add("metalDark", box(0.05, 0.42, 0.05, [x, 1.35, z]), 1.5);
    add("metalDark", box(0.06, 0.07, 2.2, [x, 1.58, -0.68]), 1.5);
  }
  add("paint", box(1.52, 0.42, 0.05, [0, 1.05, -1.75]), yellow);
}

export function createFleet(ctx: Context): Part {
  const rand = random(107);
  const object = new Group();
  const colliders: Collider[] = [];
  const batch = new Batch();
  const stand = (p: Placement, w: number, l: number, h: number): Matrix4 => {
    const at = matrix([p.x, p.y ?? 0, p.z], p.yaw);
    batch.add("contact", contact(w + 0.5, l + 0.5), 1, at);
    colliders.push({ center: [p.x, (p.y ?? 0) + h / 2, p.z], half: [w / 2, h / 2, l / 2], yaw: p.yaw });
    return at;
  };
  const tyres = (at: Matrix4, xs: number[], zs: number[], w: number) => {
    for (const x of xs) for (const z of zs) batch.add("contact", contact(w, w * 2, [x, 0.002, z]), 1, at);
  };
  const into = (at: Matrix4): Add => (name, g, tint = 1) => batch.add(name, g, tint, at);

  const busAt = stand(bus, 2.5, 10.5, 3.1);
  privateBus(into(busAt));
  tyres(busAt, [-1.08, 1.08], [-3.1, 3.2], 0.55);

  const colours: Record<string, Tint> = { white: 1.05, silver: [0.42, 0.45, 0.48], red: [0.3, 0.02, 0.025] };
  for (const c of cars) {
    const sedan = c.shape === "sedan", at = stand(c, 1.62, sedan ? 4.1 : 3.7, 1.55);
    car(into(at), sedan, colours[c.colour]);
    tyres(at, [-0.72, 0.72], [sedan ? -1.35 : -1.18, 1.2], 0.35);
  }
  for (const p of autoStand) {
    const at = stand(p, 1.3, 2.6, 1.7);
    autoBody(batch, at, 9);
  }
  const loadAt = stand(carrier, 1.55, 3.75, 1.9);
  goods(into(loadAt));
  tyres(loadAt, [-0.66, 0.66], [-1.05, 1.2], 0.32);

  // More scooters in rows: a lighter copy of the corner's scooter, merged with the other vehicles.
  const scooter = scooterParts(true);
  const paints: Tint[] = [0.025, 0.9, 0.13, [0.3, 0.025, 0.04], 0.03, [0.07, 0.14, 0.3]];
  let parked = 0;
  for (const row of scooterRows) {
    for (let i = 0; i < row.count; i++) {
      const x = row.x + row.dx * i + rand(-0.06, 0.06), z = row.z + row.dz * i + rand(-0.06, 0.06), yaw = row.yaw + rand(-0.13, 0.13);
      const at = matrix([x, 0.015, z], yaw, 0, rand(0.07, 0.13), rand(0.94, 1.03)), colour = paints[parked++ % paints.length];
      for (const [name, g] of scooter) batch.add(name, g.clone(), name === "paint" ? colour : 1, at);
      batch.add("contact", contact(0.95, 2.2), 1, matrix([x, 0.015, z], yaw));
      colliders.push({ center: [x, 0.7, z], half: [0.25, 0.55, 0.9], yaw });
    }
  }
  batch.build(ctx.look, object);
  return { object, colliders };
}
