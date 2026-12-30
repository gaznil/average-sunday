import {Group} from 'three/webgpu'
import type {Collider,Look} from '../../core/types'
import {SHELLS,type Shell} from '../../features/maidan/place'
import {Batch,box,type Point3} from '../street/kit'
import {walkIns} from './shells'

// Outside the 150 m map the Maidan supplies both the distant walls and their collision.
// Split its B04 stand-in before Maidan.build reads the list. Local +Z faces Talap Road.
export function khadiBay(look:Look){
  const i=SHELLS.findIndex(s=>s.at[0]===-178.8&&s.at[1]===-99.6)
  if(i<0)throw Error('Missing B04 shell')
  const s=SHELLS[i],c=Math.cos(s.yaw),n=Math.sin(s.yaw)
  const wing=(u:number,w:number):Shell=>({...s,w,at:[s.at[0]+u*c,s.at[1]-u*n]})
  SHELLS.splice(i,1,wing(-11,3.2),wing(6.6,12))
  walkIns.set(532877799,1)
  const object=new Group(),batch=new Batch(),colliders:Collider[]=[]
  object.position.set(s.at[0]-4.4*c-s.d*n/2,.13,s.at[1]+4.4*n-s.d*c/2)
  object.rotation.y=s.yaw+Math.PI
  object.name='Khadi Grama Soubhagya'
  function solid(center:Point3,w:number,h:number,d:number){
    colliders.push({center,half:[w/2,h/2,d/2]})
  }
  function shell(p:Point3,w:number,h:number,d:number,tint:number|Point3){
    batch.add('wallWhite',box(w,h,d,p),tint)
    solid(p,w,h,d)
  }
  shell([0,5.18,-6],10,4.04,12,.92)
  shell([0,1.5,-12.1],10,3.4,.2,.52)
  shell([0,-.09,-5.9],10,.18,12.2,.47)
  shell([0,2.9,0],10,.68,.2,.28)
  for(const side of [-1,1]){
    shell([side*4.55,1.5,-6],.9,3.4,12,[.65,.38,.26])
    solid([side*2.55,1.25,-.31],3.1,2.62,.8)
    solid([side,1.18,.65],.08,2.36,.94)
    solid([side*1.64,1.26,1.62],.28,2.7,.34)
    solid([side*3.72,1.24,-6.1],.56,2.48,10.7)
  }
  solid([0,2.33,1.62],3.6,.38,.34)
  solid([0,.46,-9.82],7.4,.92,1)
  solid([-2.61,.47,-4.55],1,.94,3.8)
  solid([2.99,.5,-4.3],.92,1,4)
  for(const y of [2.54,3.68,5.93,7.21])batch.add('wallWhite',box(10,.12,.78,[0,y,.36]),.58)
  for(let x=-4;x<=4;x+=2)batch.add('wallWhite',box(1.72,1.64,.05,[x,5,.04]),[.09,.12,.13])
  batch.build(look,object)
  return {object,colliders}
}
