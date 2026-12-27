import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type { Context, Collider, Part } from "../../core/types.ts";
import { Batch, cylinder, instances, lathe, matrix, quad, random } from "./kit.ts";
import type { Point3 } from "./kit.ts";
import { drum, island, statueYaw } from "./placements.ts";
import { addStatue } from "./statue.ts";

const GRASS = 0.68;
const DRUM_TOP = GRASS + 4.35;
const CAP_TOP = DRUM_TOP + 0.48;
const PLINTH = 0.5;
/** One block of the laterite material, so its joints fall on the block edges. */
const [BLOCK_U, BLOCK_V] = [0.42, 0.21];

/** Laterite blocks of uneven length, hand laid: bulging faces, wandering joints, a few broken corners. */
function courses(batch: Batch, rand: ReturnType<typeof random>, centre: { x: number; z: number }, rFoot: number, rTop: number, y0: number, y1: number): void {
  const count = Math.round((y1 - y0) / 0.25), h = (y1 - y0) / count;
  const place = matrix([centre.x, 0, centre.z]);
  const heights = Array.from({ length: count + 1 }, (_, c) => y0 + c * h + (c && c < count ? rand(-0.03, 0.03) : 0));
  for (let c = 0; c < count; c++) {
    const r = rFoot + (rTop - rFoot) * ((c + 0.5) / count);
    const lengths: number[] = [];
    let used = 0;
    while (used < 2 * Math.PI * r - 0.25) {
      const length = rand(0.25, 0.55);
      lengths.push(length);
      used += length;
    }
    let a = rand(0, 1);
    lengths.forEach((length, i) => {
      const span = (length / used) * 2 * Math.PI;
      const from = a + rand(0.004, 0.012) / r, to = a + span - rand(0.004, 0.012) / r;
      a += span;
      const low = heights[c] + rand(0.004, 0.012), high = heights[c + 1] - rand(0.004, 0.012);
      const out = r + rand(-0.012, 0.012), bulge = rand(0.004, 0.035);
      // Three by three points across the face; one corner is sometimes knocked off.
      const grid = [0, 1, 2].flatMap((v) => [0, 1, 2].map((u) => [u / 2, v / 2] as [number, number]));
      const broken = rand() < 0.07 ? [0, 2, 6, 8][Math.floor(rand(0, 4))] : -1;
      const points = grid.map(([u, v], k): Point3 => {
        if (k === broken) [u, v] = [u * 0.6 + 0.2, v * 0.6 + 0.2];
        const angle = from + (to - from) * u;
        const radius = out + (u === 0.5 ? bulge * 0.6 : 0) + (v === 0.5 ? bulge * 0.4 : 0) - (k === broken ? 0.02 : 0);
        return [Math.sin(angle) * radius, low + (high - low) * v, Math.cos(angle) * radius];
      });
      const shade = rand(0.5, 0.85) * (c === 0 ? 0.7 : 1) * (c > count - 3 ? 0.8 : 1);
      const moss = rand() < 0.1 ? 1.2 : 1;
      const column = i - (c % 2) * 0.5;
      // The whole block maps onto one block of the material, so its joints fall on these edges.
      const uvAt = (k: number) => [(column + grid[k][0]) * BLOCK_U, (c + grid[k][1]) * BLOCK_V];
      for (const k of [0, 1, 3, 4]) {
        const g = quad(points[k], points[k + 1], points[k + 4], points[k + 3]);
        g.setAttribute("uv", new BufferAttribute(new Float32Array([k, k + 1, k + 4, k, k + 4, k + 3].flatMap(uvAt)), 2));
        batch.add("laterite", g, [shade, shade * moss, shade * 0.95], place);
      }
    });
  }
  batch.add("laterite", lathe([[rFoot - 0.04, y0], [rTop - 0.04, y1]], Math.max(48, Math.round(rFoot * 8))), 0.35, place);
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
  const { wall, wallTop, kerbIn, kerbOut, soilHigh, soilLow } = island;

  courses(batch, rand, { x: 0, z: 0 }, wall, wall - 0.04, 0, wallTop - 0.1);
  batch.add("laterite", lathe([[wall - 0.03, wallTop - 0.1], [wall + 0.04, wallTop - 0.07], [wall + 0.03, wallTop - 0.02], [wall - 0.02, wallTop],
    [wall - 0.28, wallTop], [wall - 0.32, wallTop - 0.04], [wall - 0.32, GRASS - 0.08]], 128), 0.6);

  // Grass top, patchy, dipping slightly towards the wall.
  batch.add("grass", lathe([[wall - 0.3, GRASS - 0.02], [6.5, GRASS], [5, GRASS + 0.03], [3.5, GRASS + 0.015], [2, GRASS + 0.04], [0, GRASS + 0.02]], 80));
  // Soil sloping from the wall to the kerb.
  batch.add("soil", lathe([[kerbIn + 0.02, soilLow], [9, soilHigh - 0.09], [wall - 0.05, soilHigh]], 128), 0.8);
  // Black and white kerb blocks at the road.
  const blocks = Math.round((2 * Math.PI * kerbOut) / 0.45), step = (2 * Math.PI) / blocks;
  for (let i = 0; i < blocks; i++) {
    const a = i * step, b = a + step * 0.97;
    const at = (angle: number, r: number, y: number): Point3 => [Math.sin(angle) * r, y, Math.cos(angle) * r];
    const profile: [number, number][] = [[kerbOut, 0], [kerbOut - 0.04, 0.17], [kerbOut - 0.08, 0.2], [kerbIn, 0.2], [kerbIn, 0]];
    for (let k = 1; k < profile.length; k++) {
      const [r0, y0] = profile[k - 1], [r1, y1] = profile[k];
      batch.add(i % 2 ? "kerbDark" : "kerb", quad(at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)), rand(0.75, 1.05));
    }
  }

  // Plinth, drum, stepped cap.
  const stand = matrix([drum.x, 0, drum.z]);
  batch.add("laterite", lathe([[1.62, GRASS - 0.05], [1.6, GRASS + 0.18], [1.48, GRASS + 0.24], [1.3, GRASS + 0.26]], 40), 0.55, stand);
  courses(batch, rand, drum, 1.32, 1.24, GRASS + 0.24, DRUM_TOP);
  batch.add("concrete", lathe([[1.22, DRUM_TOP - 0.03], [1.37, DRUM_TOP], [1.4, DRUM_TOP + 0.05], [1.4, DRUM_TOP + 0.14], [1.35, DRUM_TOP + 0.18], [0.88, DRUM_TOP + 0.22]], 40), 0.6, stand);
  batch.add("laterite", lathe([[0.86, DRUM_TOP + 0.18], [0.84, DRUM_TOP + 0.3], [0.8, DRUM_TOP + 0.33], [0.55, DRUM_TOP + 0.34]], 32), 0.55, stand);
  batch.add("laterite", cylinder(0.84, 0.83, CAP_TOP - DRUM_TOP - 0.32, 24, [0, DRUM_TOP + 0.32, 0]), 0.5, stand);
  // Stepped round plinth under the statue.
  batch.add("laterite", lathe([[0.82, 0], [0.82, 0.14], [0.78, 0.17], [0.66, 0.18], [0.66, 0.32], [0.62, 0.35], [0.54, 0.36], [0.54, 0.47], [0.5, PLINTH], [0, PLINTH]], 32), 0.6,
    matrix([drum.x, CAP_TOP - 0.02, drum.z]));
  addStatue(batch, matrix([drum.x, CAP_TOP + PLINTH - 0.02, drum.z], statueYaw));

  const object = batch.build(ctx.look);

  const tufts = [], tints: number[] = [];
  while (tufts.length < 800) {
    // Denser along the wall, where the camera gets close.
    const near: boolean = tufts.length < 350;
    const a = rand(0, Math.PI * 2), r: number = near ? rand(6.6, wall - 0.4) : Math.sqrt(rand(0, (wall - 0.4) ** 2));
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (Math.hypot(x - drum.x, z - drum.z) < 1.75) continue;
    tufts.push(matrix([x, GRASS - 0.015, z], rand(0, 6.3), 0, 0, rand(0.55, near ? 1.2 : 1.6)));
    tints.push(rand(0.75, 1.2));
  }
  // Ferns and moss: round the drum's foot, at the wall's foot and in a few joints.
  const green = (x: number, y: number, z: number, out: number, tilt: number, size: number) => {
    tufts.push(matrix([x, y, z], out, tilt, 0, size));
    tints.push(rand(0.6, 1));
  };
  for (let i = 0; i < 22; i++) {
    const a = i < 14 ? rand(2, 5) : rand(0, 6.3);
    green(drum.x + Math.sin(a) * 1.62, GRASS, drum.z + Math.cos(a) * 1.62, a, rand(0.3, 0.8), rand(0.9, 1.7));
  }
  for (const [a, y] of [[3.5, 2.1], [4.1, 3.4], [2.8, 1.5], [4.6, 4.6]]) {
    for (let k = 0; k < 3; k++) green(drum.x + Math.sin(a + k * 0.05) * 1.3, y - k * 0.04, drum.z + Math.cos(a + k * 0.05) * 1.3, a, rand(1.1, 1.7), rand(0.8, 1.3));
  }
  for (let i = 0; i < 40; i++) {
    const a = rand(0, 6.3);
    green(Math.sin(a) * (wall + 0.03), soilHigh, Math.cos(a) * (wall + 0.03), a, rand(0.3, 0.9), rand(0.5, 1.1));
  }
  object.add(instances(tuft(rand), ctx.look.surface("grass"), tufts, tints));

  const colliders: Collider[] = [0, Math.PI / 4].map((yaw) => ({ center: [drum.x, 3.5, drum.z], half: [1.35, 3.5, 1.35], yaw }));
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2, r = wall - 0.2;
    colliders.push({ center: [Math.sin(a) * r, wallTop / 2, Math.cos(a) * r], half: [(r * Math.PI) / 32 + 0.03, wallTop / 2, 0.22], yaw: a });
  }
  // Walkable ground: the kerb, then the soil rising to the wall in three low steps.
  const ring = (inner: number, outer: number, top: number, pieces: number) => {
    for (let i = 0; i < pieces; i++) {
      const a = (i / pieces) * Math.PI * 2, r = (inner + outer) / 2;
      colliders.push({ center: [Math.sin(a) * r, top / 2, Math.cos(a) * r], half: [outer * Math.tan(Math.PI / pieces), top / 2, (outer - inner) / 2], yaw: a });
    }
  };
  ring(kerbIn, kerbOut, 0.2, 48);
  const width = (kerbIn - wall) / 3;
  for (let i = 0; i < 3; i++) ring(wall + i * width, wall + (i + 1) * width, soilHigh + (soilLow - soilHigh) * ((i + 0.5) / 3), 32);
  return { object, colliders };
}
