import { BufferAttribute, BufferGeometry, PlaneGeometry } from "three/webgpu";
import type { Material } from "three/webgpu";
import { closestPoint, insideRing } from "../map/parse.ts";
import type { Point } from "../map/index.ts";
import { bar, box, cylinder, matrix, random } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import type { Finish } from "./facades.ts";
import { slab, scaleTint } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";
import type { Shell } from "./shells.ts";

export function outlineDistance(shell: Shell, point: Point) {
  let nearest = Infinity;
  for (const { a, b } of shell.walls) {
    const edge = closestPoint(point, a, b);
    nearest = Math.min(nearest, Math.hypot(edge.x - point.x, edge.z - point.z));
  }
  return nearest;
}

const origin = { x: 0, z: 0 };
export function distanceToShell(shell: Shell) {
  return insideRing(origin, shell.rings[0]) && !shell.rings.slice(1).some(ring => insideRing(origin, ring))
    ? 0 : outlineDistance(shell, origin);
}

export function flatRoof(batch: GeometryBatch, shell: Shell, deck: number, finish: Finish, detail: boolean, signs: Material[], rand: ReturnType<typeof random>) {
  batch.add("concrete", slab(shell.footprint, deck), 0.83);
  const spots = roofSpots(shell);
  const reserved: { p: Point; r: number }[] = [];
  const reserve = (r: number) => {
    const p = spots.find(p => p.clearance > r && reserved.every(other => Math.hypot(p.x - other.p.x, p.z - other.p.z) > r + other.r));
    if (p) reserved.push({ p, r });
    return p;
  };
  const front = shell.walls.slice(0, shell.rings[0].length).filter(wall => wall.facesRoad)
    .sort((a, b) => a.distanceToRoad - b.distanceToRoad).find(w => Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) > 3);
  const centre = spots[0];
  const yaw = front ? Math.atan2(front.outwardNormal.x, front.outwardNormal.z) : centre ? Math.atan2(-centre.x, -centre.z) : 0;

  if (detail && shell.height > 4) {
    const plant = reserve(1.85);
    if (plant) {
      const at = matrix([plant.x, deck, plant.z], yaw);
      batch.add(finish.surface, box(2.2, 2.0, 2.4, [0, 1.0, 0]), scaleTint(finish.tint, 0.81), at);
      batch.add("concrete", box(2.38, 0.115, 2.56, [0, 2.04, 0]), 0.8, at);
      batch.add("metalDark", box(0.72, 1.65, 0.027, [0.34, 0.845, 1.21]), 0.64, at);
      batch.add("metalDark", cylinder(0.57, 0.55, 0.98, 12, [-0.44, 2.1, -0.38]), 0.56, at);
      batch.add("wallGrey", cylinder(0.058, 0.058, 1.12, 5, [-0.99, 2.1, -0.38]), 0.85, at);
    }
    const clutter = reserve(0.95);
    if (clutter) {
      const { x, z } = clutter;
      batch.add("concrete", box(1.3, 0.22, 0.9, [x, deck + 0.11, z]), 0.66);
      batch.add("metalDark", cylinder(0.48, 0.46, 0.82, 10, [x, deck + 0.22, z]), 0.51);
      batch.add("wallGrey", box(0.34, 0.34, 0.52, [x + 0.49, deck + 0.19, z + 0.59]), 0.87);
    }
  }

  if (rand() < 0.76) {
    const w = Math.min(rand(3.5, detail ? 8.8 : 7.0), (spots[0]?.clearance ?? 0) * 1.69);
    const spot = w >= 2.9 ? reserve(Math.hypot(w / 2 + 0.07, 1.1)) : undefined;
    if (!spot) return;
    const at = matrix([spot.x, deck, spot.z], yaw + rand(-0.19, 0.19));
    const low = rand(0.78, 1.64), high = low + w * rand(0.38, 0.51);
    const steel = (a: Point3, b: Point3, d = 0.065) => batch.add("metalDark", bar(a, b, d), rand(0.62, 1.08), at);
    for (const x of [-w / 2, 0, w / 2]) {
      steel([x, 0, 0.1], [x, high + 0.12, 0.1], 0.096);
      steel([x, 0, -1.02], [x, high * 0.84, 0.1], 0.095);
    }
    for (const y of [low, (low + high) / 2, high]) steel([-w / 2, y, 0.1], [w / 2, y, 0.1]);
    steel([-w / 2, low, 0.08], [0, high, 0.08]);
    steel([0, high, 0.08], [w / 2, low, 0.08]);
    if (rand() < 0.68) {
      const h = high - low - 0.02, y = (high + low) / 2;
      batch.add("metalDark", box(w, h, 0.04, [0, y, 0.15]), 0.9, at);
      batch.add(signs[Math.floor(rand(0, signs.length))], new PlaneGeometry(w, h).translate(0, y, 0.177), rand(0.77, 1), at);
    }
  }
}

function roofSpots(shell: Shell) {
  const ring = shell.rings[0];
  const xs = ring.map(p => p.x), zs = ring.map(p => p.z);
  const west = Math.min(...xs), east = Math.max(...xs), north = Math.min(...zs), south = Math.max(...zs);
  const spots: (Point & { clearance: number })[] = [];
  for (let z = north + 0.45; z < south; z += 1.15) for (let x = west + 0.45; x < east; x += 1.15) {
    const p = { x, z };
    if (insideRing(p, ring) && !shell.rings.slice(1).some(hole => insideRing(p, hole))) {
      spots.push({ ...p, clearance: outlineDistance(shell, p) });
    }
  }
  return spots.sort((a, b) => b.clearance - a.clearance);
}

/** A tiled hip roof follows each wing and courtyard of the office footprint. */
export function pitchedRoof(batch: GeometryBatch, shell: Shell, eaves: number, tiled: boolean, civil: boolean) {
  const positions = shell.footprint.positions;
  const vertices: number[] = [], uvs: number[] = [];
  const steps = civil ? 10 : 8;
  let deepest = 0;
  function point(x: number, z: number): Point3 {
    const distance = outlineDistance(shell, { x, z });
    deepest = Math.max(deepest, distance);
    return [x, distance, z];
  }
  function triangle(a: Point3, b: Point3, c: Point3) {
    vertices.push(...a, ...b, ...c);
    for (const [x, , z] of [a, b, c]) uvs.push(x, z);
  }
  for (let i = 0; i < positions.length; i += 9) {
    const rows: Point3[][] = [];
    for (let a = 0; a <= steps; a++) {
      const row: Point3[] = [];
      for (let b = 0; b <= steps - a; b++) {
        const c = steps - a - b;
        row.push(point(
          (positions[i] * c + positions[i + 3] * a + positions[i + 6] * b) / steps,
          (positions[i + 2] * c + positions[i + 5] * a + positions[i + 8] * b) / steps,
        ));
      }
      rows.push(row);
    }
    for (let a = 0; a < steps; a++) for (let b = 0; b < steps - a; b++) {
      triangle(rows[a][b], rows[a + 1][b], rows[a][b + 1]);
      if (b < steps - a - 1) triangle(rows[a][b + 1], rows[a + 1][b], rows[a + 1][b + 1]);
    }
  }
  for (let i = 1; i < vertices.length; i += 3) {
    vertices[i] = eaves + vertices[i] * (shell.height - eaves) / deepest;
  }
  const roof = new BufferGeometry();
  roof.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
  roof.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  batch.add(tiled ? "roofTile" : "shutter", roof, tiled ? [0.94, 0.79, 0.72] : [1.25, 1.32, 1.36]);
}
