import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type { Context, Collider, Part } from "../../core/types.ts";
import { Batch, cylinder, instances, lathe, matrix, quad, random } from "./kit.ts";
import type { Point3 } from "./kit.ts";
import { statueYaw } from "./placements.ts";
import { addStatue } from "./statue.ts";

/** Outer face of the laterite wall; the map already raises a bed to 0.65 inside 13 m. */
const WALL = 13.1;
const WALL_FOOT = 0.17;
const WALL_TOP = 0.74;
const GRASS = 0.68;
const DRUM_FOOT = GRASS;
const DRUM_TOP = DRUM_FOOT + 5.55;
const CAP_TOP = DRUM_TOP + 0.48;

/** Laterite blocks laid in courses round a tapering circle, with sunk mortar showing between them. */
function courses(batch: Batch, rand: ReturnType<typeof random>, rFoot: number, rTop: number, y0: number, y1: number, count: number, block: number): void {
  const h = (y1 - y0) / count;
  for (let c = 0; c < count; c++) {
    const r = rFoot + (rTop - rFoot) * ((c + 0.5) / count);
    const n = Math.round((2 * Math.PI * r) / block);
    const step = (2 * Math.PI) / n, start = rand(0, step);
    const low = y0 + c * h + 0.01, high = y0 + (c + 1) * h - 0.006;
    for (let i = 0; i < n; i++) {
      const a = start + i * step, gap = 0.008 / r, out = r + rand(-0.008, 0.012);
      const at = (angle: number, y: number): Point3 => [Math.sin(angle) * out, y, Math.cos(angle) * out];
      const mid = a + step / 2;
      const g = quad(at(a + gap, low), at(mid, low), at(mid, high), at(a + gap, high));
      const g2 = quad(at(mid, low), at(a + step - gap, low), at(a + step - gap, high), at(mid, high));
      const shade = rand(0.7, 1.15) * (c === 0 ? 0.7 : 1) * (c > count - 3 ? 0.8 : 1);
      const moss = rand() < 0.08 ? 1.15 : 1;
      for (const face of [g, g2]) {
        const uv = new Float32Array(12), p = face.getAttribute("position");
        for (let v = 0; v < 6; v++) uv.set([Math.atan2(p.getX(v), p.getZ(v)) * r, p.getY(v)], v * 2);
        face.setAttribute("uv", new BufferAttribute(uv, 2));
        batch.add("laterite", face, [shade, shade * moss, shade * 0.95]);
      }
    }
  }
  batch.add("laterite", lathe([[rFoot - 0.03, y0], [rTop - 0.03, y1]], Math.max(48, Math.round(rFoot * 8))), 0.45);
}

/** One grass clump: seven bent blades. */
function tuft(rand: ReturnType<typeof random>): BufferGeometry {
  const positions: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 0.09), w = rand(0.012, 0.022), h = rand(0.08, 0.2);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.cos(a + 1.6) * w, dz = Math.sin(a + 1.6) * w;
    const tip = [x + Math.cos(a) * h * 0.5, h, z + Math.sin(a) * h * 0.5];
    positions.push(x - dx, 0, z - dz, x + dx, 0, z + dz, ...tip);
    positions.push(x + dx, 0, z + dz, x - dx, 0, z - dz, ...tip);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  g.computeVertexNormals();
  const normal = g.getAttribute("normal");
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0);
  return g;
}

export function createPillar(ctx: Context): Part {
  const rand = random(11);
  const batch = new Batch();

  courses(batch, rand, WALL, WALL - 0.04, WALL_FOOT, WALL_TOP - 0.09, 3, 0.45);
  batch.add("laterite", lathe([[13.1, WALL_TOP - 0.09], [13.14, WALL_TOP - 0.06], [13.13, WALL_TOP - 0.01], [13.08, WALL_TOP + 0.02], [12.82, WALL_TOP + 0.02], [12.78, WALL_TOP - 0.02], [12.78, GRASS - 0.05]], 160),
    0.8);

  // Grass top, patchy, dipping slightly towards the wall.
  const turf = lathe([[12.8, GRASS - 0.012], [11, GRASS], [8.5, GRASS + 0.03], [6, GRASS + 0.015], [3.5, GRASS + 0.04], [1.2, GRASS + 0.02]], 96);
  batch.add("grass", turf, 1);
  // Black and white kerb blocks at the road.
  const blocks = Math.round((2 * Math.PI * 13.7) / 0.45), step = (2 * Math.PI) / blocks;
  for (let i = 0; i < blocks; i++) {
    const a = i * step, b = a + step * 0.97;
    const at = (angle: number, r: number, y: number): Point3 => [Math.sin(angle) * r, y, Math.cos(angle) * r];
    const profile: [number, number][] = [[13.82, 0], [13.78, 0.18], [13.74, 0.21], [13.45, 0.21]];
    for (let k = 1; k < profile.length; k++) {
      const [r0, y0] = profile[k - 1], [r1, y1] = profile[k];
      batch.add(i % 2 ? "kerbDark" : "kerb", quad(at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)), rand(0.75, 1.05));
    }
  }

  // Plinth, drum, stepped cap.
  batch.add("laterite", lathe([[1.62, GRASS], [1.6, GRASS + 0.18], [1.48, GRASS + 0.24], [1.34, GRASS + 0.26]], 40), 0.75);
  courses(batch, rand, 1.32, 1.24, DRUM_FOOT + 0.24, DRUM_TOP, 19, 0.36);
  batch.add("laterite", lathe([[1.22, DRUM_TOP - 0.03], [1.37, DRUM_TOP], [1.4, DRUM_TOP + 0.05], [1.4, DRUM_TOP + 0.14], [1.35, DRUM_TOP + 0.18], [0.88, DRUM_TOP + 0.22]], 40), 0.8);
  batch.add("laterite", lathe([[0.86, DRUM_TOP + 0.18], [0.84, DRUM_TOP + 0.3], [0.8, DRUM_TOP + 0.33], [0.55, DRUM_TOP + 0.34]], 32), 0.7);
  batch.add("laterite", cylinder(0.5, 0.46, CAP_TOP - DRUM_TOP - 0.32, 24, [0, DRUM_TOP + 0.32, 0]), 0.65);
  addStatue(batch, matrix([0, CAP_TOP, 0], statueYaw));

  const object = batch.build(ctx.look);

  const tufts = [], tints: number[] = [];
  for (let i = 0; i < 1000; i++) {
    const a = rand(0, Math.PI * 2);
    // Denser along the wall, where the camera gets close.
    const r = i < 450 ? rand(11.4, 12.75) : Math.sqrt(rand(2.9, 150));
    tufts.push(matrix([Math.sin(a) * r, GRASS - 0.005, Math.cos(a) * r], rand(0, 6.3), 0, 0, rand(0.55, i < 450 ? 1.3 : 1.7)));
    tints.push(rand(0.75, 1.2));
  }
  object.add(instances(tuft(rand), ctx.look.surface("grass"), tufts, tints));

  const colliders: Collider[] = [{ center: [0, 3.5, 0], half: [1.35, 3.5, 1.35] }, { center: [0, 3.5, 0], half: [1.35, 3.5, 1.35], yaw: Math.PI / 4 }];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    colliders.push({ center: [Math.sin(a) * 12.9, WALL_TOP / 2, Math.cos(a) * 12.9], half: [1.04, WALL_TOP / 2, 0.25], yaw: a });
  }
  return { object, colliders };
}
