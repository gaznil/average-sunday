import * as T from 'three/webgpu'
import {solveLimb} from '../../people/feet.ts'
import {groundAt} from '../../world/street/geo.ts'
import {benches, pointAt, yaw} from './booth'

export type Cloth = 'sitLong' | 'sitFolded' | 'standLong' | 'standFolded'
export type Dye = 'white' | 'cream' | 'blue' | 'maroon'

/** Who is at the booth. `sit` is the bench, -1 for standing. */
export const patrons = [
  {x: benches[0].x - .48, z: benches[0].z + .06, face: .64, sit: 0, body: 3, size: .99, shirt: '#536478', id: 'bus queue 1', use: 'smoke', cloth: 'sitLong', dye: 'white'},
  {x: benches[0].x + .46, z: benches[0].z + .07, face: -.61, sit: 0, body: 4, size: 1, shirt: '#bb9970', id: 'tea customer 1', use: 'tea', cloth: 'sitFolded', dye: 'cream'},
  {x: benches[1].x - .39, z: benches[1].z + .055, face: -.55, sit: 1, body: 3, size: .96, shirt: '#526354', id: 'awning conversation 1', use: 'smoke', cloth: 'sitLong', dye: 'blue'},
  {x: .88, z: 1.76, face: .92, sit: -1, body: 4, size: .98, shirt: '#914548', id: 'bus queue 4', use: 'smoke', cloth: 'standFolded', dye: 'maroon'},
  {x: 1.71, z: 2.23, face: -2.1, sit: -1, body: 1, size: .94, shirt: '#a7aba0', id: 'office guard', use: 'tea', cloth: 'standLong', dye: 'white'},
  {x: -.19, z: .11, face: .04, sit: -1, body: 0, size: 1.02, shirt: '#ded4b8', id: 'milma', use: '', cloth: 'standLong', dye: 'white'},
] as const
export type Patron = typeof patrons[number]

interface Actor {root: T.Object3D; skeleton: T.Skeleton; clips: T.AnimationClip[]; scale: number; sole: number}

/** The bones of the body as it was modelled, before any pose: what clothes are cut on. */
export function straightBones(actor: Actor) {
  const root = actor.root.clone()
  const bones = actor.skeleton.bones.map(bone => root.getObjectByName(bone.name) as T.Bone)
  root.position.set(0, 0, 0)
  root.rotation.set(0, 0, 0)
  root.scale.setScalar(1)
  new T.Skeleton(bones, actor.skeleton.boneInverses).pose()
  root.updateMatrixWorld(true)
  return bones
}

/** One patron in his place and pose, on a fresh copy of the street body. The game and the cloth bake share this. */
export function posePatron(actor: Actor, i: number, floorAt: (x: number, z: number) => number | undefined) {
  const p = patrons[i]
  const root = actor.root.clone()
  root.visible = true
  const bones = actor.skeleton.bones.map(bone => root.getObjectByName(bone.name) as T.Bone)
  root.position.set(0, 0, 0)
  root.rotation.set(0, 0, 0)
  root.scale.setScalar(1)
  new T.Skeleton(bones, actor.skeleton.boneInverses).pose()
  root.updateMatrixWorld(true)
  const sitting = p.sit >= 0
  const bone = (name: string) => root.getObjectByName('Bip01_' + name) as T.Bone
  const mixer = new T.AnimationMixer(root)
  const clip = T.AnimationClip.findByName(actor.clips, sitting ? 'sit_chair_idle' : 'idle_breathe')!
  const action = mixer.clipAction(clip).play()
  action.time = clip.duration * (i * .37 % 1)
  action.timeScale = sitting ? .32 : .65 + .08 * i
  const at = pointAt(p.x, 0, p.z)
  // A seated hip is over the slab. Probe the pavement in front of the bench, not the slab.
  const paved = pointAt(p.x, 0, p.z + (sitting ? .64 : 0))
  const floor = floorAt(paved.x, paved.z) ?? groundAt(paved.x, paved.z)
  at.y = p.id === 'milma' ? at.y + .075 : sitting ? Math.max(groundAt(paved.x, paved.z), floor) + .008 : floor
  root.scale.setScalar(actor.scale * p.size)
  root.rotation.set(0, yaw + p.face, 0)
  root.position.copy(at)
  mixer.update(0)
  if (sitting) {
    const pelvis = bone('Pelvis').getWorldPosition(new T.Vector3())
    root.position.y += pointAt(p.x, benches[p.sit].y, p.z).y + .528 - pelvis.y
  } else root.position.y -= actor.sole
  root.updateMatrixWorld(true)
  const locks = sitting ? plantFeet(root, bones, actor.skeleton.boneInverses, at.y, yaw + p.face) : undefined
  return {root, bones, bone, mixer, locks, at}
}

/** Both feet flat on the pavement below the knees. Returns the leg turns to hold while he idles. */
function plantFeet(root: T.Object3D, bones: readonly T.Bone[], inverses: readonly T.Matrix4[], ground: number, face: number) {
  const feet = ['L', 'R'].map(side => bones.find(b => b.name === 'Bip01_' + side + '_Foot')!)
  const horizontal = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), face)
  for (const foot of feet) {
    const target = foot.parent!.getWorldPosition(new T.Vector3())
    target.add(new T.Vector3(0, 0, .028).applyQuaternion(horizontal))
    target.y = ground + .081 * root.scale.x
    solveLimb(foot, target, 1)
    const bindFacing = new T.Quaternion().setFromRotationMatrix(inverses[bones.indexOf(foot)].clone().invert())
    foot.quaternion.copy(foot.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(horizontal).multiply(bindFacing))
  }
  root.updateMatrixWorld(true)
  return feet.flatMap(foot => [foot, foot.parent as T.Bone, foot.parent!.parent as T.Bone])
    .map(bone => ({bone, pose: bone.quaternion.clone()}))
}
