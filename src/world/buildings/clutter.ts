import { Matrix4 } from "three/webgpu";
import type { Look } from "../../core/types.ts";
import { box, contact, cylinder, instances, matrix, move } from "../street/kit.ts";
import type { Point3, Tint } from "../street/kit.ts";
import { apron, PAVEMENT } from "../street/placements.ts";
import { insideRing } from "../map/parse.ts";
import { wallFrame } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";
import type { Shell } from "./shells.ts";

const apronRing = apron.map(([x, z]) => ({ x, z }));
const spots = [
  { id: 1061452991, wall: 3, along: 0.72, set: "produce" },
  { id: 1061452991, wall: 6, along: 0.21, set: "cart" },
  { id: 1130886810, wall: 3, along: 0.72, set: "tea" },
  { id: 796363236, wall: 2, along: 0.24, set: "produce" },
  { id: 1130887114, wall: 2, along: 0.22, set: "seat" },
  { id: 9427627, wall: 0, along: 0.72, set: "tea" },
] as const;

/** All furniture sits in a strip under one metre deep against the frontage. */
export function clutterSpots(shells: readonly Shell[]) {
  return spots.flatMap(spot => {
    const wall = shells.find(shell => shell.buildingId === spot.id)?.walls[spot.wall];
    if (!wall?.facesRoad || wall.distanceToRoad < 3) return [];
    const { width, place } = wallFrame(wall);
    const u = width * spot.along;
    return u < 1.0 || width - u < 1.0 ? [] : [{ ...spot, u, place, wall }];
  });
}

export function buildClutter(look: Look, batch: GeometryBatch, shells: readonly Shell[]) {
  const transforms: Matrix4[] = [], tints: Tint[] = [];
  const timber: Point3 = [0.33, 0.19, 0.095], iron: Point3 = [0.14, 0.15, 0.16];
  for (const { place, u, wall, set } of clutterSpots(shells)) {
    const x = wall.b.x + (wall.a.x - wall.b.x) * u / Math.hypot(wall.a.x - wall.b.x, wall.a.z - wall.b.z);
    const z = wall.b.z + (wall.a.z - wall.b.z) * u / Math.hypot(wall.a.x - wall.b.x, wall.a.z - wall.b.z);
    const ground = insideRing({ x: x + wall.outwardNormal.x * 0.55, z: z + wall.outwardNormal.z * 0.55 }, apronRing)
      ? PAVEMENT : 0;
    const at = place.clone().multiply(matrix([u, ground, 0]));
    const part = (size: Point3, p: Point3, tint: Tint, pitch = 0, roll = 0) => {
      transforms.push(matrix(p, 0, pitch, roll).multiply(new Matrix4().makeScale(...size)).premultiply(at));
      tints.push(tint);
    };
    const foot = (w: number, d: number, p: Point3) => batch.add("contact", contact(w + 0.37, d + 0.35, p), 1, at);
    if (set === "produce") {
      for (const [cx, low, tint] of [[-0.25, 0, [0.21, 0.55, 0.24]], [0.31, 0, [0.74, 0.32, 0.08]], [-0.22, 0.26, [0.45, 0.13, 0.08]]] as const) {
        const colour: Point3 = [...tint];
        part([0.48, 0.035, 0.31], [cx, low + 0.03, 0.50], colour);
        for (const y of [0.075, 0.144, 0.21]) for (const depth of [0.345, 0.655]) {
          part([0.51, 0.046, 0.032], [cx, low + y, depth], colour);
        }
        for (const end of [-0.24, 0.24]) part([0.042, 0.22, 0.35], [cx + end, low + 0.126, 0.50], colour);
      }
      batch.add("wallWhite", cylinder(0.17, 0.125, 0.45, 8, [0.72, 0, 0.47]), [0.64, 0.49, 0.30], at);
      foot(1.55, 0.47, [0.14, 0, 0.46]);
    } else if (set === "cart") {
      for (const rail of [0.24, 0.67]) part([1.38, 0.069, 0.049], [0, 0.48, rail], iron);
      part([1.12, 0.07, 0.48], [-0.09, 0.54, 0.455], timber);
      part([0.04, 0.37, 0.29], [0.58, 0.24, 0.45], iron);
      for (const v of [0.22, 0.70]) batch.add("metalDark", move(cylinder(0.22, 0.22, 0.055, 12, [0, -0.0275, 0]),
        [-0.28, 0.22, v], 0, Math.PI / 2), 0.75, at);
      foot(1.38, 0.56, [0, 0, 0.46]);
    } else {
      const blue: Point3 = set === "tea" ? [0.30, 0.08, 0.39] : [0.11, 0.39, 0.67];
      for (const sx of [-0.17, 0.17]) for (const z of [0.34, 0.69]) {
        part([0.042, 0.43, 0.042], [sx - 0.42, 0.21, z], blue, 0, sx * 0.22);
      }
      part([0.42, 0.05, 0.41], [-0.42, 0.44, 0.52], blue);
      for (const sx of [-0.167, 0.167]) part([0.049, 0.40, 0.043], [sx - 0.42, 0.64, 0.34], blue, -0.12);
      for (const y of [0.65, 0.74, 0.83]) part([0.38, 0.062, 0.041], [-0.42, y, 0.34], blue);
      part([0.25, 0.29, 0.15], [0.57, 0.145, 0.47], [0.18, 0.57, 0.62]);
      part([0.09, 0.06, 0.08], [0.57, 0.31, 0.47], [0.66, 0.62, 0.45]);
      if (set === "tea") {
        const rust: Point3 = [0.42, 0.07, 0.035];
        batch.add("wallWhite", cylinder(0.145, 0.135, 0.43, 10, [0.18, 0, 0.43]), rust, at);
        batch.add("wallWhite", cylinder(0.135, 0.070, 0.10, 10, [0.18, 0.43, 0.43]), rust, at);
        part([0.026, 0.86, 0.024], [0.88, 0.57, 0.28], timber, -0.24);
        part([0.16, 0.22, 0.05], [0.88, 0.13, 0.39], [0.47, 0.32, 0.13], -0.24);
      } else {
        for (const side of [-1, 1]) {
          part([0.34, 0.59, 0.027], [0.25, 0.30, 0.45 + side * 0.057], timber, side * 0.19);
          part([0.29, 0.41, 0.03], [0.25, 0.35, 0.45 + side * 0.063], [0.038, 0.063, 0.046], side * 0.19);
        }
      }
      foot(1.65, 0.50, [0.06, 0, 0.51]);
    }
  }
  if (!transforms.length) return;
  const mesh = instances(box(1, 1, 1), look.surface("paint"), transforms, tints);
  mesh.name = "Shop furniture";
  mesh.castShadow = false;
  return mesh;
}
