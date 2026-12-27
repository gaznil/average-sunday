import { Group, Mesh, Vector3 } from "three/webgpu";
import type { BufferGeometry } from "three/webgpu";
import type { Context, Part } from "../../core/types.ts";
import { lathe, prepare, random, tube } from "./kit.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Rewrites ez-tree's 0..1 bark UVs as metres, ring by ring. */
function metreUvs(g: BufferGeometry): void {
  const p = g.getAttribute("position"), uv = g.getAttribute("uv");
  const at = (i: number) => new Vector3().fromBufferAttribute(p, i);
  let start = 0, v = 0, last: Vector3 | undefined, lastSize = 0;
  while (start < p.count) {
    let end = start + 1;
    while (end < p.count - 1 && at(end).distanceTo(at(start)) > 1e-6) end++;
    const size = end - start + 1;
    const centre = new Vector3();
    for (let i = start; i < end; i++) centre.add(at(i));
    centre.divideScalar(size - 1);
    const gap = last ? centre.distanceTo(last) : 0;
    v = size === lastSize && gap < 2.5 ? v + gap : 0;
    let u = 0;
    for (let i = start; i <= end; i++) {
      if (i > start) u += at(i).distanceTo(at(i - 1));
      uv.setXY(i, u, v);
    }
    last = centre;
    lastSize = size;
    start = end + 1;
  }
}

/** A rain tree: short thick trunk, limbs as heavy as trunks, a wide flat crown. */
export async function createRainTree(ctx: Context): Promise<Part> {
  // Loaded late: the package carries megabytes of textures that are not used here.
  const { Tree } = await import("@dgreenheck/ez-tree");
  const tree = new Tree();
  const o = tree.options;
  o.seed = 4127;
  o.bark.textured = false;
  o.branch.levels = 2;
  o.branch.length = { 0: 3.6, 1: 6.4, 2: 2.9, 3: 1 };
  o.branch.radius = { 0: 0.62, 1: 0.6, 2: 0.55, 3: 0.5 };
  o.branch.sections = { 0: 6, 1: 7, 2: 4, 3: 2 };
  o.branch.segments = { 0: 10, 1: 7, 2: 4, 3: 3 };
  o.branch.children = { 0: 6, 1: 6, 2: 0 };
  o.branch.angle = { 1: 68, 2: 55, 3: 30 };
  o.branch.start = { 1: 0.62, 2: 0.3, 3: 0 };
  o.branch.taper = { 0: 0.25, 1: 0.6, 2: 0.75, 3: 0.7 };
  o.branch.gnarliness = { 0: 0.03, 1: 0.07, 2: 0.12, 3: 0 };
  o.branch.force.strength = 0.008;
  o.leaves.count = 22;
  o.leaves.size = 1.15;
  o.leaves.sizeVariance = 0.35;
  o.leaves.angle = 55;
  o.leaves.start = 0.05;
  tree.generate();

  const wood = tree.branchesMesh.geometry, foliage = tree.leavesMesh.geometry;
  wood.scale(1, 0.85, 1);
  foliage.scale(1, 0.85, 1);
  wood.computeVertexNormals();
  metreUvs(wood);

  // Buttressed foot and a few surface roots lifting the paving.
  const rand = random(41);
  const extra = [prepare(lathe([[0.98, 0], [0.78, 0.18], [0.65, 0.55], [0.6, 1.1]], 12), 0.85)];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + rand(-0.3, 0.3), reach = rand(1.3, 2.1), s = Math.sin(a), c = Math.cos(a);
    extra.push(prepare(tube([[s * 0.4, 0.6, c * 0.4], [s * 0.95, 0.15, c * 0.95], [s * reach, -0.04, c * reach]], 0.2, 7, 5, 0.25), rand(0.75, 1)));
  }
  const bark = new Mesh(mergeGeometries([prepare(wood, 0.9), ...extra]), ctx.look.surface("bark"));

  foliage.computeBoundingBox();
  const crown = foliage.boundingBox!.getCenter(new Vector3());
  foliage.translate(-crown.x, -crown.y, -crown.z);
  const leaves = new Mesh(prepare(foliage), ctx.look.surface("leaves"));
  leaves.position.copy(crown);
  for (const mesh of [bark, leaves]) mesh.castShadow = mesh.receiveShadow = true;
  const object = new Group();
  object.add(bark, leaves);

  return {
    object,
    colliders: [{ center: [0, 1.8, 0], half: [0.65, 1.8, 0.65] }],
    update(_dt, time) {
      leaves.rotation.set(Math.sin(time * 0.7) * 0.005, Math.sin(time * 0.31) * 0.004, Math.sin(time * 1.1) * 0.006);
      leaves.position.y = crown.y + Math.sin(time * 1.9) * 0.015;
    },
  };
}
