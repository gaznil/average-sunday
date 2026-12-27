import { BufferAttribute, BufferGeometry, Vector3 } from "three/webgpu";
import type { Context, Part } from "../../core/types.ts";
import { Batch, lathe, random, tube } from "./kit.ts";
import type { Point3 } from "./kit.ts";

const PADS = 118;
const CARDS = 39;

/** A rain tree: short thick trunk, heavy arms rising then levelling, a wide flat umbrella of leaves. */
export function createRainTree(ctx: Context): Part {
  const rand = random(41);
  const batch = new Batch();
  const bark = (g: BufferGeometry, tint = 1) => batch.add("bark", g, tint);

  // Trunk 1.1 m thick, forking at 2.5 m, with a buttressed foot and surface roots.
  bark(lathe([[0.98, -0.05], [0.72, 0.2], [0.58, 0.6], [0.53, 1.6], [0.6, 2.4], [0.45, 2.85], [0, 3]], 14), 0.9);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + rand(-0.3, 0.3), reach = rand(1.3, 2.1), s = Math.sin(a), c = Math.cos(a);
    bark(tube([[s * 0.4, 0.6, c * 0.4], [s * 0.95, 0.15, c * 0.95], [s * reach, -0.04, c * reach]], 0.2, 7, 5, 0.25), rand(0.75, 1));
  }

  // Five arms leave the fork at 35 to 50 degrees and bend level under the crown.
  const nodes: Point3[] = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566 + rand(-0.25, 0.25), rise = rand(0.61, 0.87), reach = rand(6.8, 8.4), top = rand(6.6, 7.6);
    const point = (r: number, y: number, turn = 0): Point3 => [Math.sin(a + turn) * r, y, Math.cos(a + turn) * r];
    const first = 2.3, bend = point(first * Math.cos(rise), 2.35 + first * Math.sin(rise));
    const points = [point(0.15, 2.3), bend, point(reach * 0.55, top - 0.5, rand(-0.1, 0.1)), point(reach, top, rand(-0.15, 0.15))];
    bark(tube(points, 0.34, 16, 8, 0.25), rand(0.8, 1.05));
    nodes.push(points[2], points[3]);
    for (const side of [-1, 1]) {
      const from = point(reach * (side < 0 ? 0.35 : 0.55), top - (side < 0 ? 1.4 : 0.5));
      const to = point(reach * rand(0.65, 0.95), top + rand(0.3, 1.2), side * rand(0.35, 0.6));
      bark(tube([from, point(reach * 0.65, top, side * 0.25), to], 0.15, 8, 5, 0.3), rand(0.8, 1.05));
      nodes.push(to);
    }
  }

  // Leaf pads in flat layers: domed above, nearly flat below, 20 m across.
  const positions: number[] = [], uvs: number[] = [], normals: number[] = [], colors: number[] = [];
  const card = (centre: Vector3, size: number, turn: number, tilt: number, shade: number) => {
    const across = new Vector3(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(size / 2);
    const along = new Vector3(-Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(size / 2);
    const corner = (u: number, v: number) => centre.clone().addScaledVector(across, u * 2 - 1).addScaledVector(along, v * 2 - 1);
    // Lit as part of a rounded crown, not as flat paper.
    const normal = new Vector3(centre.x * 0.09, 1, centre.z * 0.09).normalize();
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      positions.push(...corner(u, v).toArray());
      uvs.push(u, v);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(shade, shade, shade);
    }
  };
  for (let i = 0; i < PADS; i++) {
    // Sunflower spread keeps the pads even, with sky between them.
    const a = i * 2.39996, r = 9.1 * Math.sqrt((i + 0.5) / PADS) + rand(-0.35, 0.35), dome = 1 - (r / 10) ** 2;
    const layer = i % 3;
    const y = 6 + rand(-0.25, 0.35) + (layer === 0 ? 0 : layer === 1 ? 1.7 * dome : 3.9 * dome) + (r / 10) * 0.4;
    const pad = new Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
    const near = nodes.reduce((best, n) => (pad.distanceToSquared(new Vector3(...n)) < pad.distanceToSquared(new Vector3(...best)) ? n : best));
    bark(tube([near, [(near[0] + pad.x) / 2, (near[1] + pad.y) / 2 + 0.25, (near[2] + pad.z) / 2], [pad.x, pad.y - 0.15, pad.z]], 0.06, 3, 3, 0.4), 0.8);
    const radius = rand(1.1, 1.65), shade = (0.75 + 0.14 * layer) * rand(0.85, 1.15);
    for (let k = 0; k < CARDS; k++) {
      const ca = rand(0, Math.PI * 2), cr = radius * Math.sqrt(rand(0, 1));
      const centre = new Vector3(Math.cos(ca) * cr, rand(-0.28, 0.28) - 0.3 * (cr / radius) ** 2, Math.sin(ca) * cr).add(pad);
      // Most lie near level; a few stand steeper so the pad still reads from the street.
      const tilt = rand() < 0.72 ? rand(-0.35, 0.35) : rand(0.7, 1.25) * (rand() < 0.5 ? -1 : 1);
      card(centre, rand(0.9, 1.3), rand(0, Math.PI * 2), tilt, shade);
    }
  }
  const leaves = new BufferGeometry();
  for (const [name, data, size] of [["position", positions, 3], ["normal", normals, 3], ["uv", uvs, 2], ["color", colors, 3]] as const) {
    leaves.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
  }
  batch.add("leaves", leaves);

  // The leaf material sways the cards itself.
  return { object: batch.build(ctx.look), colliders: [{ center: [0, 1.8, 0], half: [0.6, 1.8, 0.6] }] };
}
