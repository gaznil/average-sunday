// Turns one real recorded run (CMU motion capture, subject 16, take 45) into a clip for our people.
// Usage: node tools/people/run.mjs [16_45.bvh]     writes src/core/run.json
import { readFileSync, writeFileSync } from "node:fs";
globalThis.self = globalThis;
const { AnimationMixer, Object3D, Quaternion, Vector3 } = await import("three");
const { BVHLoader } = await import("three/addons/loaders/BVHLoader.js");

const SOURCE = "https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/016/16_45.bvh";
/** One full cycle in the take: the left foot swings past the right one. */
const FROM = 28, TO = 111, KEYS = 24, FPS = 120;
const text = process.argv[2] ? readFileSync(process.argv[2], "utf8") : await (await fetch(SOURCE)).text();

// Our skeleton at rest, from the model file.
const file = readFileSync("public/assets/people/Male_Adult_08.mid.glb");
const { nodes, scenes, scene = 0 } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
const made = nodes.map((n) => {
  const o = new Object3D();
  o.name = (n.name ?? "").replaceAll(" ", "_");
  if (n.matrix) o.applyMatrix4(o.matrix.fromArray(n.matrix));
  if (n.translation) o.position.fromArray(n.translation);
  if (n.rotation) o.quaternion.fromArray(n.rotation);
  if (n.scale) o.scale.fromArray(n.scale);
  return o;
});
nodes.forEach((n, i) => n.children?.forEach((c) => made[i].add(made[c])));
const root = new Object3D();
for (const i of scenes[scene].nodes) root.add(made[i]);
root.updateMatrixWorld(true);
const ours = (name) => root.getObjectByName("Bip01_" + name);

const { clip, skeleton } = new BVHLoader().parse(text);
const theirs = (name) => skeleton.bones.find((b) => b.name === name);
const hips = skeleton.bones[0];
hips.updateMatrixWorld(true);

// Ours, theirs, and the next joint of each, which gives the direction of the bone at rest.
const pairs = [["Pelvis", "Hips"], ["Spine", "LowerBack"], ["Spine1", "Spine"], ["Spine2", "Spine1"], ["Neck", "Neck"], ["Head", "Head"]];
for (const [s, side] of [["L", "Left"], ["R", "Right"]]) {
  pairs.push([`${s}_Clavicle`, `${side}Shoulder`], [`${s}_UpperArm`, `${side}Arm`, `${s}_Forearm`, `${side}ForeArm`], [`${s}_Forearm`, `${side}ForeArm`, `${s}_Hand`, `${side}Hand`], [`${s}_Hand`, `${side}Hand`],
    [`${s}_Thigh`, `${side}UpLeg`, `${s}_Calf`, `${side}Leg`], [`${s}_Calf`, `${side}Leg`, `${s}_Foot`, `${side}Foot`], [`${s}_Foot`, `${side}Foot`, `${s}_Toe0`, `${side}ToeBase`]);
}
const place = (o) => o.getWorldPosition(new Vector3());
const bones = pairs.map(([a, b, a2, b2]) => {
  const bone = ours(a), from = theirs(b);
  if (!bone || !from) throw Error("No bone " + a + " or " + b);
  const rest = bone.getWorldQuaternion(new Quaternion());
  if (a2) {
    const mine = place(ours(a2)).sub(place(bone)).normalize(), other = place(theirs(b2)).sub(place(from)).normalize();
    rest.premultiply(new Quaternion().setFromUnitVectors(mine, other));
  }
  return { name: bone.name, bone, from, rest, keys: [] };
});
const legs = (a, b, c) => place(a).distanceTo(place(b)) + place(b).distanceTo(place(c));
const scale = legs(ours("L_Thigh"), ours("L_Calf"), ours("L_Foot")) / legs(theirs("LeftUpLeg"), theirs("LeftLeg"), theirs("LeftFoot"));

const mixer = new AnimationMixer(hips);
mixer.clipAction(clip).play();
const pelvis = [], q = new Quaternion(), sole = [];
for (let k = 0; k <= KEYS; k++) {
  mixer.setTime((FROM + ((TO - FROM) * k) / KEYS) / FPS);
  hips.updateMatrixWorld(true);
  const at = place(hips).multiplyScalar(scale);
  pelvis.push(at.toArray());
  // Parents first: the list runs from the hips outwards, except that our legs may hang on the spine.
  for (const b of bones) {
    b.from.getWorldQuaternion(q).multiply(b.rest);
    b.bone.quaternion.copy(b.bone.parent.getWorldQuaternion(new Quaternion()).invert().multiply(q));
    b.bone.updateMatrixWorld(true);
    b.keys.push(b.bone.quaternion.clone());
  }
  ours("Pelvis").parent.worldToLocal(ours("Pelvis").position.copy(at));
  root.updateMatrixWorld(true);
  sole.push(Math.min(place(ours("L_Toe0")).y, place(ours("R_Toe0")).y));
}
const stride = pelvis[KEYS][2] - pelvis[0][2];
// Close the loop: spread the small difference between the last key and the first over the whole cycle.
for (const { keys } of bones) {
  for (let k = 1; k <= KEYS; k++) if (keys[k].dot(keys[k - 1]) < 0) keys[k].set(-keys[k].x, -keys[k].y, -keys[k].z, -keys[k].w);
  const gap = keys[KEYS].clone().invert().multiply(keys[0]);
  if (gap.w < 0) gap.set(-gap.x, -gap.y, -gap.z, -gap.w);
  keys.forEach((key, k) => key.multiply(new Quaternion().slerp(gap, k / KEYS)));
}
const low = Math.min(...sole);
const path = pelvis.map((p, k) => [0, 1, 2].map((i) => p[i] - (k / KEYS) * (pelvis[KEYS][i] - pelvis[0][i])));
const middle = path.reduce((n, p) => n + p[0], 0) / path.length, start = path.reduce((n, p) => n + p[2], 0) / path.length;
const round = (n) => +n.toFixed(4);
const out = {
  source: "mocap.cs.cmu.edu, subject 16, take 45", duration: round((TO - FROM) / FPS), stride: round(stride),
  /** Toe height at its lowest; at rest it is `rest`. The game sets the height of the hips from these. */
  hips: path.map((p) => [p[0] - middle, p[1] - low, p[2] - start].map(round)),
  bones: Object.fromEntries(bones.map((b) => [b.name, b.keys.flatMap((k) => k.toArray().map(round))])),
};
writeFileSync("src/core/run.json", JSON.stringify(out));
console.log({ duration: out.duration, stride: out.stride, speed: stride / out.duration, scale, hips: out.hips[0], lowest: low, bytes: JSON.stringify(out).length });
