import { Group, TorusGeometry } from "three/webgpu";
import type { BufferGeometry, Matrix4 } from "three/webgpu";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, cylinder, extrudeSide, instances, lathe, matrix, move, prepare, quad, random, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { autorickshaw, scooters } from "./placements.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Add = (name: SurfaceName, g: BufferGeometry, tint?: Tint) => void;

/** Tyre, hub and hub cap, axle along X. */
function wheel(add: Add, at: Point3, radius: number, width: number, segments: number): void {
  const tyre = new TorusGeometry(radius - width / 2, width / 2, 7, segments);
  add("rubber", move(tyre, at, Math.PI / 2));
  add("metalDark", move(cylinder(radius * 0.55, radius * 0.55, width * 0.6, segments, [0, -width * 0.3, 0]), at, 0, 0, Math.PI / 2), 2.2);
  add("metalDark", move(cylinder(radius * 0.18, radius * 0.18, width * 0.9, 8, [0, -width * 0.45, 0]), at, 0, 0, Math.PI / 2));
}

/** A scooter 1.8 m long, nose towards +Z, split by material so each can be instanced. */
function scooterParts(): Map<SurfaceName, BufferGeometry> {
  const parts = new Map<SurfaceName, BufferGeometry[]>();
  const add: Add = (name, g, tint = 1) => {
    const list = parts.get(name) ?? [];
    list.push(prepare(g, tint));
    parts.set(name, list);
  };
  for (const z of [-0.62, 0.64]) wheel(add, [0, 0.22, z], 0.22, 0.1, 14);
  // Rear body shell, floorboard, front apron, front mudguard, headlamp cowl.
  add("metalBlue", extrudeSide([[-0.9, 0.62], [-0.84, 0.42], [-0.45, 0.32], [-0.08, 0.3], [0, 0.55], [-0.12, 0.72], [-0.55, 0.76], [-0.84, 0.72]], 0.36, 0.06));
  add("metalDark", extrudeSide([[-0.2, 0.22], [0.38, 0.22], [0.42, 0.3], [-0.14, 0.31]], 0.34));
  add("metalBlue", extrudeSide([[0.32, 0.24], [0.45, 0.24], [0.56, 0.55], [0.5, 0.96], [0.4, 0.96], [0.44, 0.6]], 0.38, 0.05));
  add("metalBlue", extrudeSide([[0.4, 0.42], [0.52, 0.5], [0.72, 0.52], [0.86, 0.38], [0.82, 0.36], [0.68, 0.46], [0.52, 0.45]], 0.15, 0.03));
  add("metalBlue", bevelBox(0.26, 0.2, 0.2, [0, 1.0, 0.46], 0.07));
  add("wallWhite", move(lathe([[0.075, 0], [0.05, 0.025], [0, 0.035]], 10), [0, 1.0, 0.56], 0, Math.PI / 2), 1.2);
  add("wallWhite", bevelBox(0.14, 0.08, 0.05, [0, 0.66, -0.89], 0.015), [0.7, 0.1, 0.08]);
  add("wallWhite", box(0.17, 0.11, 0.012, [0, 0.5, -0.9]));
  add("rubber", extrudeSide([[-0.74, 0.74], [-0.1, 0.72], [-0.02, 0.8], [-0.2, 0.83], [-0.66, 0.84]], 0.27, 0.05));
  add("metalDark", tube([[-0.34, 1.02, 0.4], [-0.15, 1.08, 0.42], [0.15, 1.08, 0.42], [0.34, 1.02, 0.4]], 0.018, 10, 6));
  for (const x of [-0.33, 0.33]) {
    add("rubber", bar([x * 1.1, 1.01, 0.39], [x * 0.8, 1.04, 0.41], 0.045));
    add("metalDark", tube([[x * 0.7, 1.07, 0.42], [x * 0.95, 1.17, 0.4]], 0.008, 2, 4));
    add("metalDark", bevelBox(0.11, 0.07, 0.025, [x * 0.98, 1.2, 0.4], 0.012), 2.5);
  }
  for (const x of [-0.07, 0.07]) add("metalDark", bar([x, 0.22, 0.64], [x, 0.9, 0.46], 0.035), 2);
  add("metalDark", tube([[0.14, 0.3, -0.3], [0.17, 0.27, -0.7], [0.18, 0.3, -0.86]], 0.04, 6, 7), 1.4);
  add("metalDark", bar([-0.12, 0.28, -0.1], [-0.25, 0.01, -0.16], 0.03));
  add("metalDark", bar([-0.17, 0.62, -0.84], [0.17, 0.62, -0.84], 0.025));
  return new Map([...parts].map(([name, list]) => [name, mergeGeometries(list)]));
}

/** Black and yellow autorickshaw, 2.6 x 1.3 x 1.7 m, nose towards +Z. */
function autoBody(batch: Batch, place: Matrix4): void {
  const add: Add = (name, g, tint = 1) => batch.add(name, g, tint, place);
  wheel(add, [0, 0.23, 0.98], 0.23, 0.11, 16);
  for (const x of [-0.56, 0.56]) wheel(add, [x, 0.23, -0.82], 0.23, 0.12, 16);
  // Floor and rear tub with wheel arches.
  add("metalDark", bevelBox(1.18, 0.09, 1.95, [0, 0.33, -0.22], 0.03), 0.6);
  for (const x of [-0.6, 0.6]) {
    add("metalDark", move(extrudeSide([[-1.28, 0.36], [-1.12, 0.36], [-1.06, 0.52], [-0.82, 0.6], [-0.58, 0.52], [-0.52, 0.34], [-0.16, 0.34], [-0.12, 0.8], [-0.5, 0.86], [-1.24, 0.86], [-1.3, 0.72]], 0.09, 0.025), [x, 0, 0]), 0.55);
    add("metalYellow", bevelBox(0.02, 0.11, 1.1, [x * 1.085, 0.72, -0.71], 0.008));
  }
  add("metalDark", bevelBox(1.26, 0.52, 0.1, [0, 0.66, -1.24], 0.04), 0.55);
  add("metalYellow", bevelBox(1.27, 0.11, 0.03, [0, 0.72, -1.295], 0.01));
  for (let y = 0.48; y < 0.64; y += 0.05) add("metalDark", box(0.55, 0.018, 0.02, [0, y, -1.3]), 0.25);
  for (const x of [-0.5, 0.5]) {
    add("trimRed", bevelBox(0.1, 0.15, 0.05, [x, 0.55, -1.3], 0.02));
    add("lampWarm", bevelBox(0.07, 0.05, 0.03, [x, 0.66, -1.31], 0.01), 0.6);
  }
  add("wallGrey", box(0.3, 0.13, 0.012, [0, 0.4, -1.3]), 1.4);
  // Nose: rounded front over the single wheel, apron behind it.
  add("metalDark", extrudeSide([[0.62, 0.34], [0.86, 0.5], [1.14, 0.52], [1.3, 0.44], [1.3, 0.78], [1.14, 1.0], [0.84, 1.06], [0.66, 1.02]], 0.62, 0.13), 0.55);
  add("metalYellow", bevelBox(0.5, 0.09, 0.06, [0, 0.72, 1.28], 0.02));
  add("metalDark", extrudeSide([[0.58, 0.32], [0.72, 0.34], [0.72, 1.04], [0.6, 1.04]], 1.16, 0.05), 0.5);
  add("wallGrey", move(lathe([[0.1, 0], [0.075, 0.04], [0, 0.055]], 12), [0, 0.89, 1.24], 0, Math.PI / 2 - 0.25), 1.6);
  add("metalDark", move(extrudeSide([[0.8, 0.44], [0.98, 0.52], [1.14, 0.44], [1.2, 0.3], [1.14, 0.32], [1.0, 0.46], [0.84, 0.38]], 0.2), [0, 0, 0]), 0.6);
  // Windscreen: frame, glass, wiper.
  for (const x of [-0.56, 0.56]) add("metalDark", bar([x, 1.02, 0.72], [x * 0.95, 1.58, 0.58], 0.055), 0.5);
  add("metalDark", bar([-0.57, 1.04, 0.72], [0.57, 1.04, 0.72], 0.05), 0.5);
  add("glass", quad([-0.53, 1.06, 0.715], [0.53, 1.06, 0.715], [0.51, 1.55, 0.59], [-0.51, 1.55, 0.59]), 1.2);
  add("metalDark", bar([-0.05, 1.08, 0.73], [0.22, 1.33, 0.67], 0.015));
  // Rounded canvas hood, open at the sides.
  add("rubber", extrudeSide([[-1.3, 1.4], [-1.22, 1.62], [-0.98, 1.7], [0.3, 1.7], [0.62, 1.62], [0.66, 1.55], [0.3, 1.6], [-0.95, 1.6], [-1.18, 1.52], [-1.24, 1.38]], 1.3, 0.09), 1.2);
  add("rubber", move(extrudeSide([[-1.27, 0.86], [-1.2, 0.86], [-1.18, 1.48], [-1.28, 1.44]], 1.24, 0.03), [0, 0, 0]), 1.1);
  add("glass", box(0.5, 0.2, 0.01, [0, 1.22, -1.285]), 0.5);
  for (const x of [-0.6, 0.6]) {
    add("rubber", extrudeSide([[-1.24, 0.86], [-0.82, 0.86], [-0.9, 1.2], [-0.82, 1.6], [-1.18, 1.58]], 0.05, 0.015).translate(x, 0, 0), 1.1);
    add("metalDark", bar([x, 0.82, -0.18], [x, 1.62, -0.14], 0.035));
    add("metalYellow", bevelBox(0.025, 0.035, 0.5, [x * 1.03, 1.46, -1.0], 0.008));
    add("metalDark", tube([[x * 0.95, 1.04, 0.72], [x * 1.14, 1.16, 0.74], [x * 1.13, 1.26, 0.74]], 0.012, 6, 4));
    add("glass", bevelBox(0.07, 0.11, 0.025, [x * 1.13, 1.3, 0.74], 0.012));
  }
  // Seats, driver's handlebar.
  add("trimRed", bevelBox(1.05, 0.14, 0.45, [0, 0.66, -0.94], 0.06), 0.45);
  add("trimRed", bevelBox(1.05, 0.48, 0.12, [0, 0.96, -1.13], 0.05), 0.45);
  add("metalDark", bevelBox(1.05, 0.26, 0.4, [0, 0.49, -0.94], 0.03), 0.5);
  add("rubber", bevelBox(0.44, 0.12, 0.36, [0, 0.68, 0.0], 0.05));
  add("metalDark", bevelBox(0.3, 0.28, 0.24, [0, 0.49, 0.0], 0.02), 0.5);
  add("metalDark", bar([0, 0.4, 0.62], [0, 0.98, 0.45], 0.06));
  add("metalDark", tube([[-0.34, 0.98, 0.38], [0, 1.0, 0.47], [0.34, 0.98, 0.38]], 0.018, 8, 6));
}

export function createVehicles(ctx: Context): Part {
  const rand = random(61);
  const object = new Group();
  const colliders: Collider[] = [];

  const batch = new Batch();
  autoBody(batch, matrix([autorickshaw.x, autorickshaw.y ?? 0, autorickshaw.z], autorickshaw.yaw));
  batch.build(ctx.look, object);
  colliders.push({ center: [autorickshaw.x, 0.85, autorickshaw.z], half: [0.65, 0.85, 1.32], yaw: autorickshaw.yaw });

  const places = scooters.map((s) => {
    const yaw = s.yaw + rand(-0.12, 0.12);
    const x = s.x + rand(-0.05, 0.05), z = s.z + rand(-0.05, 0.05);
    colliders.push({ center: [x, 0.7, z], half: [0.25, 0.55, 0.9], yaw });
    // Leaning on the side stand.
    return matrix([x, s.y ?? 0, z], yaw, 0, rand(0.07, 0.13), rand(0.94, 1.03));
  });
  const paints: Tint[] = [1, [0.35, 0.4, 0.5], [2.4, 0.5, 0.4], 0.6, [1.8, 1.8, 1.7], [0.3, 0.3, 0.35], [1.2, 0.9, 0.7]];
  for (const [name, g] of scooterParts()) {
    object.add(instances(g, ctx.look.surface(name), places, name === "metalBlue" ? paints : undefined));
  }
  return { object, colliders };
}
