import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type { Batch, Tint, Point3 } from "../street/kit.ts";
import { matrix, quad, box, paint } from "../street/kit.ts";
import type { SurfaceName } from "../../core/types.ts";
import type { MeshData } from "../map/index.ts";
import type { Wall } from "./shells.ts";

export type WallSurface = "wallWhite" | "wallGrey" | "concrete";
export type GeometryBatch = Pick<Batch, "add">;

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
  return { add, face, solid };
}
