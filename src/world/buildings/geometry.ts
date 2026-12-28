import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Batch, Tint, Point3 } from "../street/kit.ts";
import { matrix, move, quad, box, paint } from "../street/kit.ts";
import type { SurfaceName } from "../../core/types.ts";
import type { MeshData } from "../map/index.ts";
import type { Wall } from "./shells.ts";

export type WallSurface = "wallWhite" | "wallGrey" | "concrete";
export type GeometryBatch = Pick<Batch, "add">;

export const FACE_FRONT = 1;
export const FACE_BACK = 2;
export const FACE_RIGHT = 4;
export const FACE_LEFT = 8;
export const FACE_TOP = 16;
export const FACE_BOTTOM = 32;

/** Wall-mounted box with hidden back face omitted (10 tris). */
export const BOX_WALL = FACE_FRONT | FACE_RIGHT | FACE_LEFT | FACE_TOP | FACE_BOTTOM;
/** Horizontal ledge/band across a wall: front + top + bottom (6 tris). */
export const BOX_LEDGE = FACE_FRONT | FACE_TOP | FACE_BOTTOM;
/** Ground step/plinth: front + top + sides, no back or bottom (8 tris). */
export const BOX_STEP = FACE_FRONT | FACE_RIGHT | FACE_LEFT | FACE_TOP;
/** High overhang/chajja: front + bottom + sides, no back or top (8 tris). */
export const BOX_OVERHANG = FACE_FRONT | FACE_RIGHT | FACE_LEFT | FACE_BOTTOM;
/** Vertical post/pilaster against a wall: front + sides (6 tris). */
export const BOX_POST = FACE_FRONT | FACE_RIGHT | FACE_LEFT;

/** Box emitting only the visible faces in `mask`, saving hidden triangles. */
export function slabBox(w: number, h: number, d: number, at: Point3 = [0, 0, 0], mask = BOX_WALL): BufferGeometry {
  const x = w / 2, y = h / 2, z = d / 2;
  const faces: BufferGeometry[] = [];
  if (mask & FACE_FRONT) faces.push(quad([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]));
  if (mask & FACE_BACK) faces.push(quad([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]));
  if (mask & FACE_RIGHT) faces.push(quad([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]));
  if (mask & FACE_LEFT) faces.push(quad([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]));
  if (mask & FACE_TOP) faces.push(quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]));
  if (mask & FACE_BOTTOM) faces.push(quad([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]));
  return move(faces.length === 1 ? faces[0] : mergeGeometries(faces), at);
}

/** Local X runs from b to a and +Z points outside. */
export function wallFrame(wall: Wall) {
  const width = Math.hypot(wall.b.x - wall.a.x, wall.b.z - wall.a.z);
  const place = matrix([wall.b.x, 0, wall.b.z], Math.atan2(wall.outwardNormal.x, wall.outwardNormal.z));
  return { width, place };
}

export function slab(data: MeshData, y: number) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(data.positions.slice(), 3));
  geometry.setAttribute("uv", new BufferAttribute(data.uvs, 2));
  return geometry.translate(0, y, 0);
}

export function scaleTint([r, g, b]: [number, number, number], shade: number): [number, number, number] {
  return [r * shade, g * shade, b * shade];
}

export function facade(batch: GeometryBatch, place: ReturnType<typeof matrix>) {
  const add = (name: SurfaceName, geometry: BufferGeometry, tint: Tint = 1) => batch.add(name, geometry, tint, place);
  const face = (name: SurfaceName, a: number, b: number, low: number, high: number, z: number, tint: Parameters<typeof paint>[1] = 1) => {
    if (b - a < 0.001 || high - low < 0.001) return;
    const geometry = quad([a, low, z], [b, low, z], [b, high, z], [a, high, z]);
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array([a, low, b, low, b, high, a, low, b, high, a, high]), 2));
    add(name, paint(geometry, tint));
  };
  const solid = (name: SurfaceName, w: number, h: number, d: number, at: Point3, tint: Tint = 1) =>
    add(name, box(w, h, d, at), tint);
  const part = (name: SurfaceName, w: number, h: number, d: number, at: Point3, tint: Tint = 1, mask = BOX_WALL) => {
    if (w < 0.002 || h < 0.002 || d < 0.002) return;
    add(name, slabBox(w, h, d, at, mask), tint);
  };
  return { add, face, solid, part };
}
