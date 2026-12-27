import type { Point } from './parse.ts';

interface Edge { a: Point; b: Point; shape: number; id: number }
export interface Shape { rings: readonly (readonly Point[])[]; group: number }
export interface Band { material: number; lowerEdge: number; upperEdge: number; corners: [Point, Point, Point, Point] }
const EPS = 1e-8;

function zAt({ a, b }: Edge, x: number): number {
  return a.z + (b.z - a.z) * (x - a.x) / (b.x - a.x);
}

/**
 * Partition polygon overlays into disjoint trapezoids. Between consecutive vertex
 * and intersection X coordinates, edge order is constant. Rings of each shape
 * use even/odd fill, and shapes in a group are unioned.
 */
export function sweep(shapes: readonly Shape[], materialAt: (counts: readonly number[]) => number): Band[] {
  const events: number[] = [];
  const edges: Edge[] = [];
  for (let shape = 0; shape < shapes.length; shape++) {
    for (const ring of shapes[shape].rings) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        events.push(a.x);
        if (Math.abs(a.x - b.x) > EPS) edges.push(a.x < b.x ? { a, b, shape, id: edges.length } : { a: b, b: a, shape, id: edges.length });
      }
    }
  }
  edges.sort((a, b) => a.a.x - b.a.x);
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i];
    for (let j = i + 1; j < edges.length && edges[j].a.x < a.b.x - EPS; j++) {
      const b = edges[j];
      const left = b.a.x, right = Math.min(a.b.x, b.b.x);
      const dzLeft = zAt(a, left) - b.a.z;
      const dzRight = zAt(a, right) - zAt(b, right);
      if (dzLeft * dzRight < 0) events.push(left + (right - left) * dzLeft / (dzLeft - dzRight));
    }
  }
  const xs = events.sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > EPS);
  const bands: Band[] = [];
  const counts = Array<number>(Math.max(0, ...shapes.map(s => s.group + 1))).fill(0);
  const inside = Array<boolean>(shapes.length).fill(false);
  let active: Edge[] = [];
  let nextEdge = 0;
  for (let i = 1; i < xs.length; i++) {
    const left = xs[i - 1], right = xs[i], mid = (left + right) / 2;
    while (nextEdge < edges.length && edges[nextEdge].a.x < mid) active.push(edges[nextEdge++]);
    active = active.filter(edge => edge.b.x > mid);
    const hits = active.map(edge => ({ edge, z: zAt(edge, mid) })).sort((a, b) => a.z - b.z);
    counts.fill(0);
    inside.fill(false);
    let material = -1;
    let start: Edge | undefined;
    for (let j = 0; j < hits.length;) {
      const hit = hits[j];
      do {
        const { shape } = hits[j++].edge;
        inside[shape] = !inside[shape];
        counts[shapes[shape].group] += inside[shape] ? 1 : -1;
      } while (j < hits.length && hits[j].z - hit.z < EPS);
      const next = materialAt(counts);
      if (next === material) continue;
      if (start && material >= 0) {
        bands.push({ material, lowerEdge: start.id, upperEdge: hit.edge.id, corners: [
          { x: left, z: zAt(start, left) }, { x: right, z: zAt(start, right) },
          { x: right, z: zAt(hit.edge, right) }, { x: left, z: zAt(hit.edge, left) },
        ] });
      }
      start = hit.edge;
      material = next;
    }
  }
  return bands;
}

/** A vertex elsewhere in the overlay need not split a surface with unchanged edges. */
export function mergeBands(bands: readonly Band[]): Band[] {
  const result: Band[] = [];
  const latest = new Map<string, Band>();
  for (const band of bands) {
    const key = `${band.material}:${band.lowerEdge}:${band.upperEdge}`;
    const previous = latest.get(key);
    if (previous && previous.corners[1].x === band.corners[0].x) {
      previous.corners[1] = band.corners[1];
      previous.corners[2] = band.corners[2];
    } else {
      const copy: Band = { ...band, corners: [...band.corners] };
      latest.set(key, copy);
      result.push(copy);
    }
  }
  return result;
}