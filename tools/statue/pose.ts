// Browser side of pose.mjs: poses a Rocketbox body and hands back its points, bones and triangles.
import * as T from "three/webgpu";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const q = new URLSearchParams(location.search);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setPath("/assets/people/");
const [{ scene }, { animations }] = await Promise.all([q.get("body")!, "rocketbox-anims-male"].map((n) => loader.loadAsync(n + ".glb")));
const mixer = new T.AnimationMixer(scene);
mixer.clipAction(T.AnimationClip.findByName(animations, q.get("clip")!)!).play();
mixer.setTime(Number(q.get("time")));
scene.updateMatrixWorld(true);

const pos: number[] = [], bone: number[] = [], idx: number[] = [];
let names: string[] = [];
scene.traverse((o) => {
  if (!(o instanceof T.SkinnedMesh)) return;
  names = o.skeleton.bones.map((b) => b.name);
  const first = pos.length / 3, { position, skinWeight, skinIndex } = o.geometry.attributes, v = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
    pos.push(v.x, v.y, v.z);
    let most = 0, owner = 0;
    for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > most) {
      most = skinWeight.getComponent(i, k);
      owner = skinIndex.getComponent(i, k);
    }
    bone.push(owner);
  }
  for (const i of o.geometry.index!.array) idx.push(first + i);
});
Object.assign(window, { posed: JSON.stringify({ pos, bone, idx, names }) });
