import { BufferAttribute, BufferGeometry, Vector3 } from "three/webgpu";
import type { Context, Part } from "../../core/types.ts";
import { Batch, lathe, random, tube } from "./kit.ts";
import type { Point3 } from "./kit.ts";

/** Five uneven clusters: bearing, distance from the trunk, height and radius. Heaviest to one side. */
const CLUSTERS = [
  [0.3, 4.2, 8.3, 3.9], [1.8, 4.6, 6.7, 3.1], [3.1, 2.6, 9.1, 3.3], [4.4, 5.6, 7.5, 4.2], [5.5, 2.6, 6.4, 2.4],
];
/** Leaf cards per square metre of a cluster's radius squared. */
const DENSITY = 66;

/** A rain tree: short thick trunk and heavy arms, each carrying its own flat cluster of leaves. */
export function createRainTree(ctx: Context, lite = false): Part {
  const rand = random(41);
  const batch = new Batch();
  const bark = (g: BufferGeometry, tint = 1) => batch.add("bark", g, tint);

  // Trunk 1.1 m thick, forking at 2.5 m, with a buttressed foot and surface roots.
  bark(lathe([[0.98, -0.05], [0.72, 0.2], [0.58, 0.6], [0.53, 1.6], [0.6, 2.4], [0.45, 2.85], [0, 3]], 14), 0.9);
  for (let i = 0; i < (lite ? 3 : 5); i++) {
    const a = i * (lite ? 2.1 : 1.26) + rand(-0.3, 0.3), reach = rand(1.3, 2.1), s = Math.sin(a), c = Math.cos(a);
    bark(tube([[s * 0.4, 0.6, c * 0.4], [s * 0.95, 0.15, c * 0.95], [s * reach, -0.04, c * reach]], 0.2, lite ? 3 : 7, lite ? 4 : 5, 0.25), rand(0.75, 1));
  }

  // Leaves lie in flat pads within each cluster.
  const positions: number[] = [], uvs: number[] = [], normals: number[] = [], colors: number[] = [];
  const card = (centre: Vector3, size: number, turn: number, tilt: number, shade: number) => {
    const across = new Vector3(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(size / 2);
    const along = new Vector3(-Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(size / 2);
    const corner = (u: number, v: number) => centre.clone().addScaledVector(across, u * 2 - 1).addScaledVector(along, v * 2 - 1);
    // Lit as part of a rounded crown, not as flat paper.
    const normal = new Vector3(centre.x * 0.12, 1, centre.z * 0.12).normalize();
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      positions.push(...corner(u, v).toArray());
      uvs.push(u, v);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(shade, shade, shade);
    }
  };
  for (const [bearing, reach, height, radius] of CLUSTERS) {
    const point = (r: number, y: number, turn = 0): Point3 => [Math.sin(bearing + turn) * r, y, Math.cos(bearing + turn) * r];
    // The arm: up from the fork at a steep angle, then levelling under its cluster.
    const fork = point(0.15, 2.3), elbow = point(reach * 0.35, 2.4 + (height - 3.4) * 0.6, rand(-0.2, 0.2));
    const end = point(reach, height - radius * 0.35, rand(-0.08, 0.08));
    bark(tube([fork, elbow, end], 0.2 + radius * 0.06, lite ? 6 : 16, lite ? 5 : 8, 0.35), rand(0.8, 1.05));

    const pads = Math.round(radius * (lite ? 2 : 3)), cards = Math.round((radius * radius * (lite ? 16 : DENSITY)) / pads);
    for (let p = 0; p < pads; p++) {
      const a = p * 2.39996 + rand(-0.3, 0.3), r = radius * 0.85 * Math.sqrt((p + 0.4) / pads);
      const pad = new Vector3(...point(reach, height)).add(new Vector3(
        Math.sin(a) * r, rand(-0.25, 0.25) + radius * 0.3 * (1 - (r / radius) ** 2) - (p % 2) * 0.45, Math.cos(a) * r,
      ));
      const from = p % 2 ? end : elbow.map((v, k) => v + (end[k] - v) * 0.65) as Point3;
      bark(tube([from, [(from[0] + pad.x) / 2, (from[1] + pad.y) / 2 + 0.2, (from[2] + pad.z) / 2], [pad.x, pad.y - 0.1, pad.z]], 0.085, lite ? 2 : 5, lite ? 3 : 4, 0.3), 0.8);
      const size = rand(1.05, 1.5), shade = rand(0.7, 1.15) * (0.75 + (height - 6) * 0.08);
      for (let k = 0; k < cards; k++) {
        const ca = rand(0, Math.PI * 2), cr = size * Math.sqrt(rand(0, 1));
        const centre = new Vector3(Math.cos(ca) * cr, rand(-0.28, 0.28) - 0.3 * (cr / size) ** 2, Math.sin(ca) * cr).add(pad);
        // Most lie near level; a few stand steeper so the pad still reads from the street.
        const tilt = rand() < 0.7 ? rand(-0.35, 0.35) : rand(0.7, 1.25) * (rand() < 0.5 ? -1 : 1);
        card(centre, rand(0.85, 1.2) * (lite ? 1.65 : 1), rand(0, Math.PI * 2), tilt, shade);
      }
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
