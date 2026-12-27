import {Bone,Vector3,Quaternion,Matrix4,MathUtils} from 'three/webgpu'
import type {Actor} from '../core/body'
import {solveLimb} from '../people/feet'
import type {Choice} from './protocol'

export type Motion={kind:Choice|'Push'|'Stumble';start:number}
const handAt=new Vector3(),q=new Quaternion(),up=new Vector3(0,1,0)
const across=new Vector3(),forward=new Vector3(),parent=new Quaternion(),target=new Quaternion()
const frame=new Matrix4()
const offsets=new WeakMap<Bone,Quaternion>()
function palms(hand:Bone,side:number,k:number){
  let offset=offsets.get(hand)
  if(!offset){
    const index=hand.getObjectByName(hand.name.replace('Hand','Finger1'))!
    const little=hand.getObjectByName(hand.name.replace('Hand','Finger4'))!
    const z=index.position.clone().add(little.position).normalize()
    const x=index.position.clone().sub(little.position).multiplyScalar(-side)
    x.addScaledVector(z,-x.dot(z)).normalize()
    offset=new Quaternion().setFromRotationMatrix(frame.makeBasis(x,z.clone().cross(x),z)).invert()
    offsets.set(hand,offset)
  }
  across.set(0,0,-side).applyQuaternion(q)
  forward.crossVectors(up,across)
  target.setFromRotationMatrix(frame.makeBasis(across,forward,up)).multiply(offset)
  hand.quaternion.slerp(target.premultiply(hand.parent!.getWorldQuaternion(parent).invert()),k)
}

// Applied after the normal gait. animateBody restores the clean bone pose on the next frame.
export function pose(actor:Actor,m:Motion,now:number){
  const t=(now-m.start)/1000,kind=m.kind,root=actor.root
  const duration=kind==='Push'?.48:kind==='Stumble'?.85:kind==='Dance'?2.5:1.8
  if(t>=duration) return false
  const k=MathUtils.smoothstep(t,0,duration*.19)*(1-MathUtils.smoothstep(t,duration*.68,duration))
  const beat=Math.sin(t*10)
  if(kind==='Stumble'){
    root.rotation.x-=.34*k
    root.rotation.z+=.13*k*beat
    root.position.x-=.27*Math.sin(root.rotation.y)*k
    root.position.z-=.27*Math.cos(root.rotation.y)*k
  }else if(kind==='Dance'){
    root.rotation.z+=.12*k*beat
    root.rotation.y+=.23*k*Math.sin(t*5)
  }else if(kind==='Namaste') root.rotation.x+=.16*k
  root.getWorldQuaternion(q)
  const height=actor.head.getWorldPosition(handAt).y-root.position.y
  for(let side=-1;side<=1;side+=2){
    const hand=root.getObjectByName(side>0?'Bip01_L_Hand':'Bip01_R_Hand') as Bone
    if(kind==='Dance') handAt.set(side*.43,height-.14+side*.25*beat,.23)
    else if(kind==='Stumble') handAt.set(side*.54,height-.42,.23)
    else if(kind==='Push') handAt.set(side*.2,height-.25,.61)
    else handAt.set(side*(.036+(kind==='Clap'?.21*Math.abs(Math.cos(t*8)):0)),height-.34,.33)
    solveLimb(hand,handAt.applyQuaternion(q).add(root.position),k)
    if(kind==='Namaste'||kind==='Clap') palms(hand,side,k)
  }
  return true
}
