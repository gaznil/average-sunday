// A driver with both hands on the bar, posed once and then drawn as a still body.
import { AnimationClip, AnimationMixer, BufferAttribute, BufferGeometry, Mesh, Quaternion, SkinnedMesh, Vector3 } from "three/webgpu";
import type { Material, MeshStandardMaterial, Object3D } from "three/webgpu";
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

/** Turns a bone so that the line from it to `child` points at `target`. */
function aim(bone: Object3D, child: Object3D, target: Vector3): void {
  const from = worldOf(child).sub(worldOf(bone)).normalize(), to = target.clone().sub(worldOf(bone)).normalize();
  const turn = new Quaternion().setFromUnitVectors(from, to);
  const parent = bone.parent!.getWorldQuaternion(new Quaternion());
  bone.quaternion.premultiply(parent).premultiply(turn).premultiply(parent.invert());
  bone.updateWorldMatrix(false, true);
}

/** Bends an arm so the hand reaches its grip, elbow out and down. */
export function reach(root: Object3D, side: "L" | "R", grip: Vector3): void {
  const bone = (name: string) => root.getObjectByName(`Bip01_${side}_${name}`)!;
  const [upper, fore, hand] = [bone("UpperArm"), bone("Forearm"), bone("Hand")];
  const shoulder = worldOf(upper), a = worldOf(fore).distanceTo(shoulder), b = worldOf(hand).distanceTo(worldOf(fore));
  const line = grip.clone().sub(shoulder), d = Math.min(line.length(), (a + b) * 0.995);
  line.normalize();
  const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
  const pole = new Vector3(side === "L" ? 0.7 : -0.7, -1, -0.2);
  pole.addScaledVector(line, -pole.dot(line)).normalize();
  aim(upper, fore, shoulder.clone().addScaledVector(line, along).addScaledVector(pole, out));
  aim(fore, hand, grip);
}

export async function loadRider(body: string, seat: Seat, tone: [number, number, number]): Promise<Rider> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setPath("/assets/people/");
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
