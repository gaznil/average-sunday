import { Group, TorusGeometry } from "three/webgpu";
import type { BufferGeometry, Matrix4 } from "three/webgpu";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { contact, Batch, bar, bevelBox, box, cylinder, extrudeSide, instances, lathe, matrix, move, prepare, quad, random, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { autorickshaw, scooters } from "./placements.ts";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

type Add = (name: SurfaceName, g: BufferGeometry, tint?: Tint) => void;

/** Tyre, rim, spokes and hub, axle along X. */
function wheel(add: Add, at: Point3, radius: number, width: number, segments: number): void {
  add("rubber", move(new TorusGeometry(radius - width / 2, width / 2, 7, segments), at, Math.PI / 2), 0.6);
  const rim = radius - width;
  add("metalDark", move(new TorusGeometry(rim, 0.016, 5, segments), at, Math.PI / 2), 3);
  for (let i = 0; i < 3; i++) add("metalDark", move(box(width * 0.3, rim * 2, 0.035), at, 0, (i * Math.PI) / 3), 2.2);
  add("metalDark", move(cylinder(radius * 0.2, radius * 0.2, width * 0.9, 10, [0, -width * 0.45, 0]), at, 0, 0, Math.PI / 2), 1.4);
}

/** A rounded body along Z from [z, radius] points, squashed to the given half width and half height. */
export function pod(profile: [number, number][], y: number, halfWidth: number, halfHeight: number, sides = 16): BufferGeometry {
  const widest = Math.max(...profile.map(([, r]) => r));
  const g = lathe(profile.map(([z, r]) => [r / widest, z]), sides);
  g.rotateX(Math.PI / 2);
  g.scale(halfWidth, halfHeight, 1);
  g.computeVertexNormals();
  return g.translate(0, y, 0);
}

/** The curved front apron: tall, wrapping back at its sides, narrowing towards the handlebar. */
export function apronShield(add: Add): void {
  const rows: [number, number, number][] = [[0.24, 0.38, 0.17], [0.36, 0.5, 0.22], [0.55, 0.58, 0.235], [0.74, 0.57, 0.21], [0.9, 0.51, 0.15], [0.98, 0.46, 0.09]];
  const at = ([y, z, half]: number[], u: number, depth: number): Point3 => [u * half, y, z - 0.11 * u * u - depth];
  // Both faces are curved sheets: joined corners, so the light runs over them without creases.
  for (const depth of [0, 0.06]) {
    const sheet: BufferGeometry[] = [];
    for (let i = 1; i < rows.length; i++) for (let k = -4; k < 4; k++) {
      const [a, b] = depth ? [(k + 1) / 4, k / 4] : [k / 4, (k + 1) / 4];
      sheet.push(quad(at(rows[i - 1], a, depth), at(rows[i - 1], b, depth), at(rows[i], b, depth), at(rows[i], a, depth)).deleteAttribute("normal"));
    }
    const smooth = mergeVertices(mergeGeometries(sheet));
    smooth.computeVertexNormals();
    add("paint", smooth.toNonIndexed());
  }
  for (let i = 1; i < rows.length; i++) {
    for (const u of [-1, 1]) add("paint", quad(at(rows[i - 1], u, u < 0 ? 0.06 : 0), at(rows[i - 1], u, u < 0 ? 0 : 0.06), at(rows[i], u, u < 0 ? 0 : 0.06), at(rows[i], u, u < 0 ? 0.06 : 0)));
  }
}

/** A 110 cc town scooter: 1.8 m long, 0.7 m over the bars, 1.15 m high, 10 inch wheels. Nose towards +Z. */
export function scooterParts(lite = false, half?: "body" | "front"): Map<SurfaceName, BufferGeometry> {
  const parts = new Map<SurfaceName, BufferGeometry[]>();
  const round = (profile: [number, number][], y: number, w: number, h: number) => pod(profile, y, w, h, lite ? 7 : 16);
  const add: Add = (name, g, tint = 1) => {
    const list = parts.get(name) ?? [];
    list.push(prepare(g, tint));
    parts.set(name, list);
  };
  const body = half !== "front", front = half !== "body";
  if (body) wheel(add, [0, 0.215, -0.63], 0.215, 0.095, lite ? 8 : 16);
  if (front) wheel(add, [0, 0.215, 0.65], 0.215, 0.095, lite ? 8 : 16);
  if (body) {
    // Full round tail over the rear wheel, tapering to the lamp.
    add("paint", round([[-0.93, 0], [-0.9, 0.35], [-0.76, 0.7], [-0.52, 0.95], [-0.28, 1], [-0.1, 0.82], [-0.02, 0.45], [0, 0]], 0.57, 0.22, 0.2));
    add("metalDark", round([[-0.6, 0], [-0.52, 0.8], [-0.25, 1], [-0.1, 0.7], [-0.05, 0]], 0.33, 0.13, 0.11));
    // Flat footboard, the trim under it, the apron and the mudguard.
    add("rubber", bevelBox(0.38, 0.035, 0.46, [0, 0.29, 0.12], 0.012), 1.3);
    add("paint", round([[-0.14, 0], [-0.1, 0.9], [0.1, 1], [0.36, 0.85], [0.42, 0]], 0.235, 0.18, 0.055));
    apronShield(add);
    add("glass", round([[0.54, 0], [0.56, 1], [0.6, 0]], 0.8, 0.06, 0.08), 2);
    // Long black seat, grab rail, tail lamp, plate, exhaust and stand.
    add("rubber", round([[-0.76, 0], [-0.72, 0.7], [-0.55, 0.95], [-0.3, 0.85], [-0.08, 0.7], [0.02, 0]], 0.775, 0.155, 0.065), 0.5);
    add("metalDark", tube([[-0.17, 0.75, -0.66], [-0.12, 0.8, -0.9], [0.12, 0.8, -0.9], [0.17, 0.75, -0.66]], 0.016, 12, 5), 1.5);
    add("trimRed", round([[-0.955, 0], [-0.94, 0.9], [-0.9, 1], [-0.88, 0]], 0.62, 0.08, 0.05));
    add("glass", box(0.17, 0.11, 0.012, [0, 0.45, -0.9]), 3);
    add("metalDark", tube([[0.13, 0.3, -0.25], [0.19, 0.25, -0.6], [0.19, 0.31, -0.9]], 0.05, 8, 8), 1.2);
    // Folded up on the ones that are ridden.
    add("metalDark", half ? bar([-0.12, 0.24, -0.1], [-0.16, 0.19, -0.4], 0.03) : bar([-0.12, 0.28, -0.1], [-0.26, 0.01, -0.16], 0.03));
  }
  if (front) {
    const guard = new TorusGeometry(0.25, 0.05, 6, 14, 2.1).rotateZ((Math.PI - 2.1) / 2).scale(1, 1, 1.5).rotateY(-Math.PI / 2);
    add("paint", guard.translate(0, 0.215, 0.65));
    // Handlebar cowl with headlamp, grips and mirrors.
    add("paint", round([[0.32, 0], [0.34, 0.6], [0.41, 1], [0.49, 0.85], [0.54, 0]], 1.01, 0.18, 0.1));
    add("glass", round([[0.49, 0], [0.5, 0.9], [0.535, 0.8], [0.56, 0]], 1.01, 0.07, 0.05), 2);
    for (const x of [-1, 1]) {
      add("metalDark", bar([x * 0.14, 1.02, 0.43], [x * 0.25, 1.02, 0.4], 0.03));
      add("rubber", bar([x * 0.23, 1.02, 0.4], [x * 0.35, 1.01, 0.37], 0.042));
      add("metalDark", tube([[x * 0.15, 1.07, 0.42], [x * 0.24, 1.14, 0.41], [x * 0.29, 1.15, 0.4]], 0.007, 4, 4));
      add("metalDark", move(lathe([[0, -0.012], [0.05, 0], [0, 0.012]], 10).rotateX(Math.PI / 2).scale(1.15, 0.75, 1), [x * 0.3, 1.155, 0.4]));
  }
  for (const x of [-0.07, 0.07]) add("metalDark", bar([x, 0.22, 0.65], [x, 0.9, 0.45], 0.035), 2);
  }
  return new Map([...parts].map(([name, list]) => [name, mergeGeometries(list)]));
}

/** Black and yellow autorickshaw, 2.6 x 1.3 x 1.7 m, nose towards +Z. */
export function autoBody(batch: Batch, place: Matrix4, segments = 16): void {
  const add: Add = (name, g, tint = 1) => batch.add(name, g, tint, place);
  const black = 0.05, yellow: Tint = [1, 0.6, 0.05];
  wheel(add, [0, 0.23, 0.98], 0.23, 0.11, segments);
  for (const x of [-0.56, 0.56]) wheel(add, [x, 0.23, -0.82], 0.23, 0.12, segments);
  // Floor and rear tub with wheel arches.
  add("metalDark", bevelBox(1.18, 0.09, 1.95, [0, 0.33, -0.22], 0.03), 0.6);
  for (const x of [-0.6, 0.6]) {
    add("paint", move(extrudeSide([[-1.28, 0.36], [-1.12, 0.36], [-1.06, 0.52], [-0.82, 0.6], [-0.58, 0.52], [-0.52, 0.34], [-0.16, 0.34], [-0.12, 0.8], [-0.5, 0.86], [-1.24, 0.86], [-1.3, 0.72]], 0.09, 0.025), [x, 0, 0]), black);
    add("paint", bevelBox(0.02, 0.11, 1.1, [x * 1.085, 0.72, -0.71], 0.008), yellow);
  }
  add("paint", bevelBox(1.26, 0.52, 0.1, [0, 0.66, -1.24], 0.04), black);
  add("paint", bevelBox(1.27, 0.11, 0.03, [0, 0.72, -1.295], 0.01), yellow);
  for (let y = 0.48; y < 0.64; y += 0.05) add("metalDark", box(0.55, 0.018, 0.02, [0, y, -1.3]), 0.25);
  for (const x of [-0.5, 0.5]) {
    add("trimRed", bevelBox(0.1, 0.15, 0.05, [x, 0.55, -1.3], 0.02));
    add("glass", bevelBox(0.07, 0.05, 0.03, [x, 0.66, -1.31], 0.01), 2);
  }
  add("wallGrey", box(0.3, 0.13, 0.012, [0, 0.4, -1.3]), 1.4);
  // Nose: rounded front over the single wheel, apron behind it.
  add("paint", extrudeSide([[0.62, 0.34], [0.86, 0.5], [1.14, 0.52], [1.3, 0.44], [1.3, 0.78], [1.14, 1.0], [0.84, 1.06], [0.66, 1.02]], 0.62, 0.13), black);
  add("paint", bevelBox(0.5, 0.09, 0.06, [0, 0.72, 1.28], 0.02), yellow);
  add("paint", extrudeSide([[0.58, 0.32], [0.72, 0.34], [0.72, 1.04], [0.6, 1.04]], 1.16, 0.05), black);
  add("wallGrey", move(lathe([[0.1, 0], [0.075, 0.04], [0, 0.055]], 12), [0, 0.89, 1.24], 0, Math.PI / 2 - 0.25), 1.6);
  add("paint", move(extrudeSide([[0.8, 0.44], [0.98, 0.52], [1.14, 0.44], [1.2, 0.3], [1.14, 0.32], [1.0, 0.46], [0.84, 0.38]], 0.2), [0, 0, 0]), black);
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
    add("paint", bevelBox(0.025, 0.035, 0.5, [x * 1.03, 1.46, -1.0], 0.008), yellow);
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
  batch.add("contact", contact(2, 3.3), 1, matrix([autorickshaw.x, autorickshaw.y ?? 0, autorickshaw.z], autorickshaw.yaw));
  for (const s of scooters) batch.add("contact", contact(0.95, 2.3), 1, matrix([s.x, s.y ?? 0, s.z], s.yaw));
  // Tight and dark where each tyre meets the ground.
  for (const s of scooters) for (const z of [-0.63, 0.65]) batch.add("contact", contact(0.3, 0.55, [0, 0.002, z]), 1, matrix([s.x, s.y ?? 0, s.z], s.yaw));
  batch.build(ctx.look, object);
  colliders.push({ center: [autorickshaw.x, 0.85, autorickshaw.z], half: [0.65, 0.85, 1.32], yaw: autorickshaw.yaw });

  const places = scooters.map((s) => {
    const yaw = s.yaw + rand(-0.12, 0.12);
    const x = s.x + rand(-0.05, 0.05), z = s.z + rand(-0.05, 0.05);
    colliders.push({ center: [x, 0.7, z], half: [0.25, 0.55, 0.9], yaw });
    // Leaning on the side stand.
    return matrix([x, s.y ?? 0, z], yaw, 0, rand(0.07, 0.13), rand(0.94, 1.03));
  });
  // Dark grey, black, white, maroon, black, dull blue, dark grey.
  const paints: Tint[] = [0.13, 0.025, 1.1, [0.3, 0.025, 0.04], 0.03, [0.07, 0.14, 0.3], 0.16];
  for (const [name, g] of scooterParts()) {
    object.add(instances(g, ctx.look.surface(name), places, name === "paint" ? paints : undefined));
  }
  return { object, colliders };
}
