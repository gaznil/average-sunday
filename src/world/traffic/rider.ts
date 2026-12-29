// A driver with both hands on the bar, posed once and then drawn as a still body.
import { light } from "../../core/device.ts";
import { makeLoader } from "../../people/models.ts";
import { AnimationClip, AnimationMixer, BufferAttribute, BufferGeometry, Mesh, Quaternion, SkinnedMesh, Vector3 } from "three/webgpu";
import { ANKLES, GRIPS, HIPS } from "../street/scooterSpec.ts";
import { solveLimb } from "../../people/feet.ts";
import type { Bone, Material, MeshStandardMaterial, Object3D } from "three/webgpu";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export interface Rider { meshes: { geometry: BufferGeometry; material: Material }[]; head: Vector3 }
export interface Seat {
  /** Where the hips rest and where each hand holds, in the vehicle's space. Left is +X. */
  hips: [number, number, number];
  left: [number, number, number];
  right: [number, number, number];
  lean: number;
}

const worldOf = (o: Object3D) => o.getWorldPosition(new Vector3());

const from = new Vector3(), to = new Vector3(), origin = new Vector3();
const turn = new Quaternion(), parent = new Quaternion();

function aim(bone: Object3D, child: Object3D, target: Vector3): void {
  bone.getWorldPosition(origin);
  child.getWorldPosition(from).sub(origin).normalize();
  to.subVectors(target, origin).normalize();
  turn.setFromUnitVectors(from, to);
  bone.parent!.getWorldQuaternion(parent);
  bone.quaternion.premultiply(parent).premultiply(turn).premultiply(parent.invert());
  bone.updateWorldMatrix(false, true);
}

function arm(root: Object3D, side: string) {
  const upper = root.getObjectByName("Bip01_"+side+"_UpperArm")!;
  const fore = root.getObjectByName("Bip01_"+side+"_Forearm")!;
  const hand = root.getObjectByName("Bip01_"+side+"_Hand")!;
  return { upper, fore, hand, elbow: fore.position.clone(), wrist: hand.position.clone() };
}
const arms = new WeakMap<Object3D, Record<"L"|"R", ReturnType<typeof arm>>>();

/** Undo the small extra reach used on the outside of a turn before blending back to walking. */
export function relaxArms(root: Object3D) {
  const pair = arms.get(root);
  if (!pair) return;
  for (const side of sides) {
    const a = pair[side];
    a.fore.position.copy(a.elbow);
    a.hand.position.copy(a.wrist);
  }
}

const sides = ["L","R"] as const;
const shoulder = new Vector3(), elbow = new Vector3(), wrist = new Vector3();
const line = new Vector3(), pole = new Vector3();

/** Bends an arm so the hand reaches its grip, elbow out and down. */
export function reach(root: Object3D, side: "L" | "R", grip: Vector3): void {
  let pair = arms.get(root);
  if (!pair) {
    pair = { L: arm(root,"L"), R: arm(root,"R") };
    arms.set(root,pair);
  }
  const { upper, fore, hand } = pair[side];
  // Always from the real length: the extra reach of the last picture must not add up.
  fore.position.copy(pair[side].elbow);
  hand.position.copy(pair[side].wrist);
  upper.updateWorldMatrix(false,true);
  upper.getWorldPosition(shoulder);
  fore.getWorldPosition(elbow);
  hand.getWorldPosition(wrist);
  line.subVectors(grip,shoulder);
  let a = elbow.distanceTo(shoulder), b = wrist.distanceTo(elbow);
  const stretch = Math.min(1.12, line.length() / ((a+b)*.985));
  if (stretch > 1) {
    fore.position.multiplyScalar(stretch);
    hand.position.multiplyScalar(stretch);
    a *= stretch;
    b *= stretch;
    upper.updateWorldMatrix(false,true);
  }
  const d = Math.max(.001,Math.min(line.length(), (a+b)*.995));
  line.normalize();
  const along = (a*a-b*b+d*d)/(2*d), out = Math.sqrt(Math.max(0,a*a-along*along));
  pole.set(side === "L" ? .7 : -.7,-1,-.2).applyQuaternion(root.quaternion);
  pole.addScaledVector(line,-pole.dot(line)).normalize();
  aim(upper,fore,elbow.copy(shoulder).addScaledVector(line,along).addScaledVector(pole,out));
  aim(fore,hand,grip);
}

export async function loadRider(body: string, seat: Seat, tone: [number, number, number]): Promise<Rider> {
  const scooter = body === "Male_Adult_11";
  if (scooter) seat = { hips: HIPS, left: GRIPS[0], right: GRIPS[1], lean: .1 };
  const loader = (light ? makeLoader() : new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)).setPath("/assets/people/");
  const [{ scene }, { animations }] = await Promise.all([loader.loadAsync(`${body}.low.glb`), loader.loadAsync("rocketbox-anims-male.glb")]);
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(AnimationClip.findByName(animations, "sit_chair_idle")!).play();
  mixer.setTime(1);
  scene.updateMatrixWorld(true);
  const bone = (name: string) => scene.getObjectByName(`Bip01_${name}`)!;
  bone("Spine").rotateOnWorldAxis(new Vector3(1, 0, 0), seat.lean);
  scene.updateMatrixWorld(true);
  scene.position.add(new Vector3(...seat.hips).sub(worldOf(bone("Pelvis"))));
  scene.updateMatrixWorld(true);
  // The wrist stops short of the grip: the fingers close round it.
  for (const [side, at] of [["L", seat.left], ["R", seat.right]] as const) reach(scene, side, new Vector3(...at).add(new Vector3(0, 0.03, -0.075)));
  scene.updateMatrixWorld(true);

  if (scooter) {
    for (const [i,side] of ["L","R"].entries()) {
      solveLimb(bone(side+"_Foot") as Bone, new Vector3(...ANKLES[i]), 1);
      const hand = bone(side+"_Hand");
      aim(hand, bone(side+"_Finger2"), new Vector3(...GRIPS[i]).add(new Vector3(0,.03,0)));
      for (let f=1;f<=4;f++) {
        const joint = bone(side+"_Finger"+f+"1");
        aim(joint, bone(side+"_Finger"+f+"2"), worldOf(joint).add(new Vector3(0,-1,.25)));
      }
    }
    scene.updateMatrixWorld(true);
  }

  const meshes: Rider["meshes"] = [];
  scene.traverse((o) => {
    if (!(o instanceof SkinnedMesh)) return;
    const material = (o as Mesh).material as MeshStandardMaterial;
    if (material.transparent) return;
    const source = o.geometry, count = source.getAttribute("position").count, v = new Vector3();
    const position = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).toArray(position, i * 3);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    geometry.setAttribute("uv", source.getAttribute("uv"));
    geometry.setIndex(source.index);
    geometry.computeVertexNormals();
    material.color.setRGB(...tone);
    material.roughness = Math.max(material.roughness, 0.75);
    meshes.push({ geometry, material });
  });
  return { meshes, head: worldOf(bone("Head")) };
}
