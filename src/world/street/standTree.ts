import { BufferAttribute, BufferGeometry, Vector3 } from "three/webgpu";
import type { Context, Part } from "../../core/types.ts";
import { CROWN } from "../../look/shade.ts";
import { groundAt } from "./geo.ts";
import { Batch, contact, lathe, matrix, random, tube } from "./kit.ts";
import type { Point3 } from "./kit.ts";
import { standTree } from "./placements.ts";

/** The crown is an umbrella: `height` of its upper skin at a distance from the middle, 0 to 1. */
const TOP = 13.6, RIM = 7.4;
const height = (k: number) => RIM + (TOP - RIM) * Math.sqrt(Math.max(0, 1 - k * k));

/** The grown rain tree over the auto stand: a short leaning trunk, arms as thick as trunks, a flat crown 26 m wide. In world space. */
export function createStandTree(ctx: Context): Part {
  const rand = random(4711), batch = new Batch();
  const foot = new Vector3(standTree.x, groundAt(standTree.x, standTree.z), standTree.z);
  const bark = (g: BufferGeometry, tint: number) => batch.add("bark", g, tint, matrix(foot.toArray()));
  const middle = new Vector3(CROWN.x - foot.x, 0, CROWN.z - foot.z), fork = new Vector3(0.1, 3.0, -0.05);

  // Trunk: swollen foot, waist, and swelling again below the fork.
  bark(lathe([[1.35, -0.1], [1.02, 0.14], [0.83, 0.5], [0.72, 1.15], [0.7, 2], [0.8, 2.6], [0.93, 3.05], [0.86, 3.5], [0.5, 3.85], [0, 3.95]], 22), 0.85);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + rand(-0.2, 0.2), reach = rand(1.7, 3.1), s = Math.sin(a), c = Math.cos(a), turn = rand(-0.5, 0.5);
    bark(tube([[s * 0.5, 0.85, c * 0.5], [s * 0.98, 0.2, c * 0.98], [s * reach * 0.7 + c * turn * 0.5, 0.05, c * reach * 0.7 - s * turn * 0.5],
      [s * reach + c * turn, -0.1, c * reach - s * turn]], rand(0.2, 0.3), 8, 6, 0.25), rand(0.72, 0.95));
  }

  // Seven arms: steep out of the fork, then long and almost level below the crown.
  const wood: { at: Vector3; thick: number }[] = [];
  const arm = (points: Vector3[], thick: number, along: number, sides: number, taper: number, tint: number) => {
    bark(tube(points.map((p) => p.toArray() as Point3), thick, along, sides, taper), tint);
    for (let i = 1; i < points.length; i++) for (let k = 0; k < 4; k++) {
      const t = (i - 1 + (k + 1) / 4) / (points.length - 1);
      wood.push({ at: points[i - 1].clone().lerp(points[i], (k + 1) / 4), thick: thick * (1 + (taper - 1) * t) });
    }
  };
  const inCrown = (a: number, k: number, below: number) =>
    new Vector3(middle.x + Math.sin(a) * k * CROWN.reach, height(k) - foot.y - below, middle.z + Math.cos(a) * k * CROWN.reach);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.898 + rand(-0.18, 0.18), end = inCrown(a, rand(0.62, 0.76), 1.9);
    const side = new Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(rand(-0.9, 0.9));
    const rise = fork.clone().lerp(end, 0.3).add(side).setY(rand(4.9, 5.8));
    const bend = fork.clone().lerp(end, 0.66).addScaledVector(side, -0.6).setY(rand(7.4, 8.3));
    const thick = rand(0.36, 0.47), lap = new Vector3(Math.sin(a) * 0.52, 0.55, Math.cos(a) * 0.52).add(fork);
    arm([fork.clone().add(new Vector3(Math.sin(a) * 0.15, -0.9, Math.cos(a) * 0.15)), lap, rise, bend, end], thick, 18, 9, 0.3, rand(0.8, 1.05));
    // Ferns and moss ride on the wet upper side of the arms.
    for (let k = 0; k < 7; k++) {
      const at = rise.clone().lerp(bend, k / 7).add(new Vector3(rand(-0.1, 0.1), thick * 0.72, rand(-0.1, 0.1)));
      for (let f = 0; f < 5; f++) {
        const t = rand(0, 6.28), long = rand(0.16, 0.36), out = new Vector3(Math.sin(t), 0, Math.cos(t));
        const tip = at.clone().addScaledVector(out, long).add(new Vector3(0, rand(-0.12, 0.14), 0));
        const half = new Vector3(out.z, 0, -out.x).multiplyScalar(0.035), mid = at.clone().lerp(tip, 0.5).add(new Vector3(0, 0.09, 0));
        const g = new BufferGeometry();
        g.setAttribute("position", new BufferAttribute(new Float32Array([at, mid.clone().add(half), tip, at, tip, mid.clone().sub(half)].flatMap((p) => p.toArray())), 3));
        g.computeVertexNormals();
        batch.add("grass", g, rand(0.5, 0.9), matrix(foot.toArray()));
      }
    }
  }

  // Pads of leaves, spread like the seeds of a sunflower, each on its own branch from the nearest wood.
  const position: number[] = [], uv: number[] = [], normal: number[] = [], color: number[] = [];
  const card = (centre: Vector3, size: number, turn: number, tilt: number, shade: number, up: Vector3) => {
    const across = new Vector3(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(size / 2);
    const along = new Vector3(-Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(size / 2);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      position.push(...centre.clone().addScaledVector(across, u * 2 - 1).addScaledVector(along, v * 2 - 1).toArray());
      uv.push(u, v);
      normal.push(up.x, up.y, up.z);
      color.push(shade * 1.02, shade, shade * 0.9);
    }
  };
  const PADS = 74, arms = [...wood];
  for (let i = 0; i < PADS; i++) {
    const k = Math.sqrt((i + 0.6) / PADS), a = i * 2.39996 + rand(-0.12, 0.12);
    const pad = inCrown(a, k * rand(0.93, 1.03), rand(0.2, 1.5)), size = rand(1.5, 2.25);
    const near = arms.reduce((best, w) => w.at.distanceToSquared(pad) + (w.at.y > pad.y ? 9 : 0) < best.at.distanceToSquared(pad) + (best.at.y > pad.y ? 9 : 0) ? w : best);
    const knee = near.at.clone().lerp(pad, 0.55).add(new Vector3(rand(-0.4, 0.4), rand(-0.1, 0.45), rand(-0.4, 0.4)));
    arm([near.at, knee, pad.clone().setY(pad.y - 0.15)], Math.min(0.13, near.thick * 0.7), 6, 5, 0.25, rand(0.7, 0.95));
    for (let b = 0; b < 3; b++) {
      const t = rand(0, 6.28);
      bark(tube([knee.toArray(), knee.clone().lerp(pad, 0.6).add(new Vector3(Math.sin(t) * 0.5, 0.1, Math.cos(t) * 0.5)).toArray(),
        pad.clone().add(new Vector3(Math.sin(t) * size * 0.75, rand(-0.3, 0.1), Math.cos(t) * size * 0.75)).toArray()], 0.04, 3, 3, 0.4), 0.7);
    }
    const shade = rand(0.78, 1.18), cards = Math.round(size * size * 5.2);
    for (let n = 0; n < cards; n++) {
      const t = rand(0, 6.28), r = size * Math.sqrt(rand(0, 1)), low = rand();
      const at = new Vector3(Math.sin(t) * r, 0.35 - low * 0.9 - 0.55 * (r / size) ** 2, Math.cos(t) * r).add(pad);
      const up = new Vector3((at.x - middle.x) * 0.07 + Math.sin(t) * 0.35, 1, (at.z - middle.z) * 0.07 + Math.cos(t) * 0.35).normalize();
      const tilt = rand() < 0.72 ? rand(-0.4, 0.4) : rand(0.7, 1.2) * (rand() < 0.5 ? -1 : 1);
      card(at.add(foot), rand(1.25, 1.75), rand(0, 6.28), tilt, shade * (1.12 - low * 0.38), up);
    }
  }
  const leaves = new BufferGeometry();
  for (const [name, data, n] of [["position", position, 3], ["normal", normal, 3], ["uv", uv, 2], ["color", color, 3]] as const) {
    leaves.setAttribute(name, new BufferAttribute(new Float32Array(data), n));
  }
  batch.add("leaves", leaves);
  batch.add("contact", contact(5.6, 5.6), 1, matrix(foot.toArray()));

  return { object: batch.build(ctx.look), colliders: [{ center: [foot.x, foot.y + 1.8, foot.z], half: [0.78, 1.8, 0.78] }] };
}
