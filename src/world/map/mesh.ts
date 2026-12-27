import type { Point } from './parse.ts';

export interface MeshData {
  /** Non-indexed XYZ triangles and matching UV pairs. */
  positions: Float32Array;
  uvs: Float32Array;
}
export type Triangle = [Point, Point, Point];

export function cross(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

export function signedArea(ring: readonly Point[]): number {
  return ring.reduce((sum, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return sum + a.x * b.z - b.x * a.z;
  }, 0) / 2;
}

export class MeshBuilder {
  private positions: number[] = [];
  private uvs: number[] = [];

  flat(a: Point, b: Point, c: Point, y: number, up = true) {
    [a, b, c] = [a, b, c].map(p => ({ x: Math.fround(p.x), z: Math.fround(p.z) }));
    const area = cross(a, b, c);
    if (Math.abs(area) < 1e-10) return;
    if ((area < 0) !== up) [b, c] = [c, b];
    for (const p of [a, b, c]) {
      this.positions.push(p.x, y, p.z);
      this.uvs.push(p.x, p.z);
    }
  }

  /** The exposed side is to the right of a -> b in the XZ plane. */
  wall(a: Point, b: Point, low: number, high: number) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < 1e-8 || high <= low) return;
    this.positions.push(a.x, low, a.z, b.x, high, b.z, b.x, low, b.z,
      a.x, low, a.z, a.x, high, a.z, b.x, high, b.z);
    this.uvs.push(0, low, length, high, length, low, 0, low, 0, high, length, high);
  }

  finish(): MeshData {
    return { positions: new Float32Array(this.positions), uvs: new Float32Array(this.uvs) };
  }
}

export function triangles(mesh: MeshData): Triangle[] {
  const { positions } = mesh;
  const result: Triangle[] = [];
  for (let i = 0; i < positions.length; i += 9) {
    result.push([
      { x: positions[i], z: positions[i + 2] },
      { x: positions[i + 3], z: positions[i + 5] },
      { x: positions[i + 6], z: positions[i + 8] },
    ]);
  }
  return result;
}

export function intersectionArea(a: Triangle, b: Triangle): number {
  let polygon: Point[] = a;
  const winding = Math.sign(cross(...b));
  for (let i = 0; i < 3 && polygon.length; i++) {
    const start = b[i], end = b[(i + 1) % 3];
    const clipped: Point[] = [];
    for (let j = 0; j < polygon.length; j++) {
      const p = polygon[j], q = polygon[(j + 1) % polygon.length];
      const dp = winding * cross(start, end, p), dq = winding * cross(start, end, q);
      if (dp >= 0) clipped.push(p);
      if ((dp < 0) !== (dq < 0)) {
        const t = dp / (dp - dq);
        clipped.push({ x: p.x + t * (q.x - p.x), z: p.z + t * (q.z - p.z) });
      }
    }
    polygon = clipped;
  }
  return Math.abs(signedArea(polygon));
}
