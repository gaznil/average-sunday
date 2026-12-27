// The player's body: idle, walk and run share one step rhythm; on the scooter the hands and the resting foot are placed each frame.
import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {inPlace} from '../people/pose'
import {solveLimb} from '../people/feet'
import {reach} from '../world/traffic/rider'
import {SHADOW_ONLY} from '../look/light'
import {attribute,float,materialColor,materialRoughness,mix,smoothstep,uniform,uv,vec3,vec4} from 'three/tsl'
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
  /** The left and right grip in the world, while seated: X along the bar to the rider's left, Y up, Z the way the fingers point. */
  grips?:readonly [T.Matrix4,T.Matrix4]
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
  return animateBody(root,animations,true)
}

/** `wear`: gloves and jacket for the ride. Only for the player: a new material for everybody who arrives online would stop the picture for half a second. */
export function animateBody(root:T.Object3D,animations:T.AnimationClip[],wear=false){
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
  const fingers=['L','R'].flatMap(s=>[0,1,2,3,4].flatMap(n=>['','1','2'].map(k=>bone(`${s}_Finger${n}${k}`))))
  const neck=bone('Neck')
  const corrected=[spine,neck,...fingers,...['L','R'].flatMap(s=>['UpperArm','Forearm','Hand'].map(n=>bone(`${s}_${n}`))),...['L','R'].flatMap(s=>['Thigh','Calf','Foot'].map(n=>bone(`${s}_${n}`)))]
  const clean=corrected.map(b=>b.quaternion.clone())
  // In the hand's own space: along the fingers, and from the little finger to the first one.
  const palms=['L','R'].map((s,i)=>{
    const f=new T.Vector3()
    for(const n of [1,2,3,4]) f.add(bone(`${s}_Finger${n}`).position)
    const length=f.multiplyScalar(.25).length(),z=f.clone().normalize()
    const x=bone(`${s}_Finger1`).position.clone().sub(bone(`${s}_Finger4`).position).multiplyScalar(i?1:-1)
    x.addScaledVector(z,-x.dot(z)).normalize()
    return {length,back:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,z.clone().cross(x),z)).invert()}
  })
  /** How far each finger joint closes round a grip, radians. */
  const CLOSE=[[0,0,0],...Array(4).fill([1.0,1.25,.7])]
  const THUMB=[[.75,-.3,.6],[.75,-.55,.35],[.6,-.4,.7]] as const,still=new T.Quaternion()
  const gripAt=new T.Vector3(),gripTurn=new T.Quaternion(),size=new T.Vector3(),along=new T.Vector3()
  function hold(i:number,grip:T.Matrix4,k:number){
    const hand=hands[i],palm=palms[i]
    grip.decompose(gripAt,gripTurn,size)
    // The wrist stays behind and a little above, so that the palm lies on the rubber.
    gripAt.add(size.set(0,.043,-palm.length*.8).applyQuaternion(gripTurn))
    reach(root,i?'R':'L',hand.getWorldPosition(target).lerp(gripAt,k))
    hand.quaternion.slerp(bend.copy(gripTurn).multiply(palm.back).premultiply(hand.parent!.getWorldQuaternion(parent).invert()),k)
    hand.updateMatrixWorld(true)
    along.set(1,0,0).applyQuaternion(gripTurn)
    CLOSE.forEach((joints,n)=>joints.forEach((angle:number,j:number)=>{
      const f=fingers[i*15+n*3+j]
      f.parent!.getWorldQuaternion(parent).invert()
      f.quaternion.premultiply(bend.setFromAxisAngle(side.copy(along).applyQuaternion(parent),angle*k))
      f.updateMatrixWorld(true)
    }))
    // The thumb goes round the other way: inwards under the bar.
    THUMB.forEach(([x,y,z],j)=>{
      const f=fingers[i*15+j],next=fingers[i*15+Math.min(2,j+1)]
      f.parent!.getWorldQuaternion(parent)
      along.copy(j<2?next.position:f.position).normalize().applyQuaternion(f.quaternion).applyQuaternion(parent)
      side.set(i?x:-x,y,z).normalize().applyQuaternion(gripTurn)
      bend.setFromUnitVectors(along,side);bend.slerp(still.identity(),1-k)
      f.quaternion.premultiply(parent).premultiply(bend).premultiply(parent.invert())
      f.updateMatrixWorld(true)
    })
  }
  let phase=0,moving=0,crouch=0
  const target=new T.Vector3(),side=new T.Vector3(),parent=new T.Quaternion(),bend=new T.Quaternion()
  /** Bends a bone forward, about the body's own left-right line. */
  function tilt(b:T.Bone,angle:number){
    b.parent!.getWorldQuaternion(parent).invert()
    side.set(1,0,0).applyQuaternion(root.quaternion).applyQuaternion(parent)
    b.quaternion.premultiply(bend.setFromAxisAngle(side,angle))
    b.updateMatrixWorld(true)
  }
  function roll(b:T.Bone,angle:number){
    b.parent!.getWorldQuaternion(parent).invert()
    side.set(0,0,1).applyQuaternion(root.quaternion).applyQuaternion(parent)
    b.quaternion.premultiply(bend.setFromAxisAngle(side,angle))
    b.updateMatrixWorld(true)
  }
  // Through the player's own eyes the whole body (torso, shirt, arms, hips, legs, shoes) stays visible;
  // only the head, hair, eyes and neck are left out, while the full mesh still casts the real shadow.
  const whole:T.SkinnedMesh[]=[],limbs:T.SkinnedMesh[]=[]
  root.traverse(o=>{if((o as T.SkinnedMesh).isSkinnedMesh) whole.push(o as T.SkinnedMesh)})
  // Riding gloves: dark cloth, lighter fingers and a trim in the colour of the scooter at the wrist.
  const gloves=uniform(0),dressed=new Map<T.Material,T.Material>()
  if(wear) for(const mesh of whole){
    const g=mesh.geometry,bones=g.getAttribute('skinIndex'),weights=g.getAttribute('skinWeight'),n=g.getAttribute('position').count,part=new Float32Array(n*3)
    const names=mesh.skeleton.bones.map(b=>b.name)
    for(let i=0;i<n;i++) for(let k=0;k<4;k++){
      const name=names[bones.getComponent(i,k)],w=weights.getComponent(i,k)
      if(/Hand|Finger/.test(name)) part[i*3]+=w
      if(/Finger/.test(name)) part[i*3+1]+=w
      if(/Spine|Clavicle|UpperArm|Forearm/.test(name)) part[i*3+2]+=w
    }
    g.setAttribute('glove',new T.BufferAttribute(part,3))
    const old=mesh.material as T.MeshStandardMaterial
    if(!dressed.has(old)){
      const m=new T.MeshStandardNodeMaterial()
      // deno-lint-ignore no-explicit-any
      for(const key in old) if(!/^(uuid|id|type|version|is.*)$/.test(key)) try{(m as any)[key]=(old as any)[key]}catch{/* read only */}
      const at:any=attribute('glove','vec3'),on:any=smoothstep(.5,.56,at.x).mul(gloves),trim:any=smoothstep(.5,.56,at.x).mul(smoothstep(.86,.8,at.x))
      const weave:any=(uv() as any).mul(420).fract().sub(.5).abs(),cloth:any=weave.x.add(weave.y).mul(.5).add(.75),blend=mix as any
      const glove:any=blend((blend(vec3(.028,.03,.034),vec3(.075,.078,.084),smoothstep(.35,.8,at.y)) as any).mul(cloth),vec3(.8,.3,.012),trim)
      // A dark rain jacket down to the gloves. The folds of the shirt below still show through.
      const own:any=(materialColor as any).rgb,jacket:any=smoothstep(.45,.52,at.z).mul(on.oneMinus()).mul(gloves)
      const slate:any=(vec3 as any)(.05,.062,.085).mul(own.g.mul(1.5).add(.35)).mul(cloth)
      m.colorNode=vec4(blend(blend(own,slate,jacket),glove,on),1)
      m.roughnessNode=mix(materialRoughness as any,float(.62),on.max(jacket))
      dressed.set(old,m)
    }
    mesh.material=dressed.get(old)!
  }
  function makeLimbs(){
    // Exclude neck and head (plus all facial/eye/jaw descendants of head), never the clavicles or torso.
    const excluded=new Set<T.Object3D>([neck])
    head.traverse(o=>excluded.add(o))
    const headMesh=/(?:^|_)(head|hair|eye|eyelash|lash|opacity|teeth|tongue|brow)/i
    for(const mesh of whole){
      const matName=(mesh.material as T.Material|undefined)?.name??''
      if(headMesh.test(matName)||headMesh.test(mesh.name)) continue
      const g=mesh.geometry,bones=g.getAttribute('skinIndex'),weights=g.getAttribute('skinWeight'),index=g.index
      const cut=mesh.skeleton.bones.map(b=>excluded.has(b))
      const drop=(i:number)=>{let sum=0;for(let k=0;k<4;k++) if(cut[bones.getComponent(i,k)]) sum+=weights.getComponent(i,k);return sum>.15}
      const n=index?index.count:g.getAttribute('position').count,at=(i:number)=>index?index.getX(i):i,list:number[]=[]
      for(let i=0;i<n;i+=3){const t=[at(i),at(i+1),at(i+2)];if(!t.some(drop)) list.push(...t)}
      if(!list.length) continue
      const part=new T.BufferGeometry()
      for(const [name,a] of Object.entries(g.attributes)) part.setAttribute(name,a)
      part.setIndex(list)
      const limb=new T.SkinnedMesh(part,mesh.material)
      limb.bind(mesh.skeleton,mesh.bindMatrix)
      limb.frustumCulled=false;limb.receiveShadow=true;limb.castShadow=false;limb.visible=false
      mesh.parent!.add(limb)
      limbs.push(limb)
    }
  }
  return {root,hips,head,
  /** Riding gloves and jacket, 0 to 1. */
  set gloved(k:number){gloves.value=k},
  /** Seen through this person's own eyes. */
  eyes(on:boolean){
    if(on&&!limbs.length) makeLimbs()
    for(const m of whole) m.layers.set(on?SHADOW_ONLY:0)
    for(const m of limbs) m.visible=on
  },
  animate(dt:number,g:Gait){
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
      const k=T.MathUtils.smoothstep(g.seat,.35,1)
      g.grips.forEach((grip,i)=>hold(i,grip,k))
    }
    if(g.board&&g.seat>.35) feet.forEach((f,i)=>solveLimb(f,g.board![i],T.MathUtils.smoothstep(g.seat,.35,1)))
    root.updateMatrixWorld(true)
    if(g.foot&&g.footDown) solveLimb(leftFoot,g.foot,g.footDown)
  }}
}
export type Actor=Awaited<ReturnType<typeof actor>>
