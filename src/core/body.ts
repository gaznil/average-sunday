// The player's body: idle, walk and run share one step rhythm; on the scooter the hands and the resting foot are placed each frame.
import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {inPlace} from '../people/pose'
import {solveLimb} from '../people/feet'
import {reach} from '../world/traffic/rider'
import recorded from './run.json'

export const WALK=1.55,RUN=4.2
/** Where in the walk the left foot swings past the right one. The recorded run starts there. */
const PASSING=.42

export interface Gait {
  /** Metres moved over the ground in this frame. */
  distance:number
  speed:number
  /** 0 on foot, 1 on the scooter. */
  seat:number
  /** World places of the left and right grip, while seated. */
  grips?:readonly [T.Vector3,T.Vector3]
  /** World place of the left foot when the scooter stands, and how firmly it is down. */
  foot?:T.Vector3
  footDown?:number
  /** World places of the ankles on the footboard. */
  board?:readonly [T.Vector3,T.Vector3]
  /** Bends the back forward, radians. */
  crouch?:number
  /** Rolls the head, radians: riders keep their eyes level in a bend. */
  level?:number
}

function runClip(){
  const {bones,hips,duration}=recorded
  const times=hips.map((_,i)=>i*duration/(hips.length-1))
  return new T.AnimationClip('run',duration,[
    new T.VectorKeyframeTrack('Bip01_Pelvis.position',times,hips.flat()),
    ...Object.entries(bones).map(([name,keys])=>new T.QuaternionKeyframeTrack(name+'.quaternion',times,keys)),
  ])
}

export async function actor(){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setPath('/assets/people/')
  const [{scene:root},{animations}]=await Promise.all(['Male_Adult_08.mid','rocketbox-anims-male'].map(n=>loader.loadAsync(n+'.glb')))
  return animateBody(root,animations)
}

export function animateBody(root:T.Object3D,animations:T.AnimationClip[]){
  const find=(name:string)=>T.AnimationClip.findByName(animations,name)!
  const bone=(name:string)=>root.getObjectByName('Bip01_'+name) as T.Bone
  const mixer=new T.AnimationMixer(root)
  const {clip,stride}=inPlace(find('walk'))
  const run=runClip()
  root.updateMatrixWorld(true)
  // The recorded hips are measured from the lowest toe. Our toe joint rests a little above the sole.
  const lift=bone('L_Toe0').getWorldPosition(new T.Vector3()).y
  const hipTrack=run.tracks[0]
  for(let i=1;i<hipTrack.values.length;i+=3) hipTrack.values[i]+=lift
  const [idle,walking,running,sitting]=[find('idle'),clip,run,find('sit_chair_idle')].map(c=>mixer.clipAction(c).play())
  walking.timeScale=running.timeScale=sitting.timeScale=0
  sitting.time=1
  // Where the hips are, from the root, in the sitting pose.
  for(const a of [idle,walking,running]) a.weight=0
  mixer.update(0)
  root.updateMatrixWorld(true)
  const hips=bone('Pelvis').getWorldPosition(new T.Vector3())
  const spine=bone('Spine'),hands=[bone('L_Hand'),bone('R_Hand')],leftFoot=bone('L_Foot'),feet=[leftFoot,bone('R_Foot')],head=bone('Head')
  root.rotation.order='YXZ'
  root.traverse(o=>{o.receiveShadow=o.castShadow=true;o.frustumCulled=false})
  // The mixer writes a bone only when its clip moved it. Corrections made on top must be taken off again, or they add up.
  const fingers=['L','R'].flatMap(s=>[1,2,3,4].flatMap(n=>[bone(`${s}_Finger${n}`),bone(`${s}_Finger${n}1`)]))
  const neck=bone('Neck')
  const corrected=[spine,neck,...fingers,...['L','R'].flatMap(s=>['UpperArm','Forearm','Hand'].map(n=>bone(`${s}_${n}`))),...['L','R'].flatMap(s=>['Thigh','Calf','Foot'].map(n=>bone(`${s}_${n}`)))]
  const clean=corrected.map(b=>b.quaternion.clone())
  let phase=0,moving=0,crouch=0
  const target=new T.Vector3(),side=new T.Vector3(),parent=new T.Quaternion(),bend=new T.Quaternion()
  /** Bends a bone forward, about the body's own left-right line. */
  function tilt(b:T.Bone,angle:number){
    b.parent!.getWorldQuaternion(parent).invert()
    side.set(1,0,0).applyQuaternion(root.quaternion).applyQuaternion(parent)
    b.quaternion.premultiply(bend.setFromAxisAngle(side,angle))
    b.updateMatrixWorld(true)
  }
  const flex=new T.Vector3(0,0,1)
  function roll(b:T.Bone,angle:number){
    b.parent!.getWorldQuaternion(parent).invert()
    side.set(0,0,1).applyQuaternion(root.quaternion).applyQuaternion(parent)
    b.quaternion.premultiply(bend.setFromAxisAngle(side,angle))
    b.updateMatrixWorld(true)
  }
  return {root,hips,head,animate(dt:number,g:Gait){
    // Legs follow the ground really covered, so the feet do not slide.
    const fast=T.MathUtils.smoothstep(g.speed,WALK+.25,RUN-.7)
    moving=T.MathUtils.damp(moving,T.MathUtils.smoothstep(g.speed,.05,.75),14,dt)
    phase=(phase+g.distance/T.MathUtils.lerp(stride,recorded.stride,fast))%1
    walking.time=phase*clip.duration
    running.time=((phase-PASSING+1)%1)*run.duration
    const afoot=1-g.seat
    sitting.weight=g.seat
    idle.weight=afoot*(1-moving)
    walking.weight=afoot*moving*(1-fast)
    running.weight=afoot*moving*fast
    corrected.forEach((b,i)=>b.quaternion.copy(clean[i]))
    mixer.update(dt)
    corrected.forEach((b,i)=>clean[i].copy(b.quaternion))
    crouch=T.MathUtils.damp(crouch,g.crouch??0,7,dt)
    root.updateMatrixWorld(true)
    if(Math.abs(crouch)>.001){
      tilt(spine,crouch)
      // The eyes stay on the road.
      tilt(neck,-crouch*.8)
    }
    if(g.level) roll(neck,g.level)
    if(g.grips&&g.seat>.35){
      const hold=T.MathUtils.smoothstep(g.seat,.35,1)
      hands.forEach((hand,i)=>reach(root,i?'R':'L',hand.getWorldPosition(target).lerp(g.grips![i],hold)))
      for(const f of fingers) f.quaternion.multiply(bend.setFromAxisAngle(flex,.75*hold))
    }
    if(g.board&&g.seat>.35) feet.forEach((f,i)=>solveLimb(f,g.board![i],T.MathUtils.smoothstep(g.seat,.35,1)))
    root.updateMatrixWorld(true)
    if(g.foot&&g.footDown) solveLimb(leftFoot,g.foot,g.footDown)
  }}
}
export type Actor=Awaited<ReturnType<typeof actor>>
