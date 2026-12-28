import * as T from 'three/webgpu'
import {normalView,positionViewDirection,attribute,vec3,float} from 'three/tsl'
import {Batch,bar,cylinder,lathe,move,tube,type Point3} from '../../world/street/kit'
import type {Look} from '../../core/types'
import {mapTile,surfaces,type Finish} from './art'

export const steel='#a2aca9', iron='#36332f', brass='#d8a254'
export const tables:[[number,number],[number,number]]=[[0,-1.62],[.94,-3.86]]
export const seat=.445, top=.754, counter=.91
export const makerX=.12, makerZ=-6.18, guestX=-.275, guestZ=-2.19
export type Paint=Finish|'plain'|'metal'|'glass'|'lit'
export type P=Point3
export function palette(){
  const plain=new T.MeshBasicMaterial({vertexColors:true})
  const mapped=new T.MeshBasicMaterial({map:surfaces(),vertexColors:true})
  // A strip of daylight, dark room and warm bulb reflected in curved steel.
  const metal=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  const r=positionViewDirection.negate().reflect(normalView)
  const window=r.x.add(.27).abs().smoothstep(.025,.23).oneMinus().mul(2.7)
  const bulb=r.x.sub(.62).abs().smoothstep(.005,.11).oneMinus().mul(1.9)
  const light=vec3(.78,.93,1.14).mul(window).add(vec3(1,.69,.36).mul(bulb))
    .add(r.y.mul(8).sin().mul(.23).add(.45)).add(r.y.max(0).pow(4).mul(1.2))
  metal.colorNode=attribute('color','vec3').mul(light)
  const glass=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
  glass.colorNode=vec3(.59,.85,.94)
  glass.opacityNode=float(1).sub(normalView.dot(positionViewDirection).abs()).pow(3).mul(.41).add(.041)
  return {wall:mapped,wood:mapped,board:mapped,floor:mapped,plain,metal,glass,lit:plain}
}

const sq=(x:number)=>x*x
// All coordinates are relative to the centre of the threshold, +Z towards the street.
function bake(g:T.BufferGeometry,hex:string,kind:Paint,moving:boolean){
  const p=g.attributes.position,n=g.attributes.normal,c=new T.Color(hex)
  const rgb=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const up=n.getY(i),front=n.getZ(i)
    const day=1.04*Math.exp(z*.52)*(.79+.32*front)
    const warm=.97/(1+sq(x-.03)*2.1+sq(z+5.41)*1.95+sq(y-1.87))
    const window=.79/(1+sq(x+1.6)+sq(z+2.81)*1.47+sq(y-1.65))
    let shade=.79+.215*up+.13*front-.13*n.getX(i)
    if(kind==='metal')shade*=.70
    if(kind==='plain'&&z< -5.24&&y>1){
      // Contact shadows at the foot of the jars, and under the snack trays.
      if(z< -6.43)shade*=.98-.44*Math.exp(-sq((y-1.405)*17))-.47*Math.exp(-sq((y-1.91)*17))
      if(x>.55&&z> -5.83)shade*=.86-.27*Math.cos((y-1.13)*33.6)
    }
    if(kind==='wall'&&z< -6.82&&x<-.068){
      shade*=.83-.54*Math.exp(-sq((y-1.79)*7))-.49*Math.exp(-sq((y-1.26)*8))
    }
    if(kind==='wall'||kind==='floor'){
      shade*=.98-.4*Math.exp(-y*5)-.19*Math.exp((y-2.56)*4)
      if(kind==='wall'){
        shade*=1-.65*Math.exp(-sq((x+.71)*1.5)-sq((z+6.88)*2)-sq(y-1.66))
        shade*=1-.43*Math.exp(-sq((z+4.25)*2)-sq((y-.92)*4)-sq(x+1.62))
        shade*=1-.34*Math.exp(-sq((z+6.9)*4)-sq((Math.abs(x)-1.67)*4))
      }else{
        shade*=1-.58*Math.exp((Math.abs(x)-1.68)*5)
        for(const [tx,tz] of tables)shade*=1-.78*Math.exp(-sq((x-tx)*1.65)-sq((z-tz)*1.42))
        if(z< -5.12)shade*=.39
      }
    }
    const base=.231+.19*window+.12*day
    let red=(base+day*.86+window*.56+warm*1.35)*shade
    let green=(base+day*.91+window*.74+warm*.76)*shade
    let blue=(base+day+window+warm*.33)*shade
    if(moving){red=.74+.32*up;green=.68+.29*up;blue=.54+.26*up}
    if(kind==='lit'){
      red=green=blue=3
      if(x< -1.64){
        const leaf=Math.sin(z*30+y*14)*.31+Math.cos(z*13-y*16)*.56
        red=.82+.89*(y-1)+leaf
        green=1.65+1.57*(y-1)+leaf
        blue=1.79+2.11*(y-1)+leaf
      }
    }
    rgb[i*3]=red*c.r;rgb[i*3+1]=green*c.g;rgb[i*3+2]=blue*c.b
  }
  g.setAttribute('color',new T.BufferAttribute(rgb,3))
}

export function kit(look:Look,materials:ReturnType<typeof palette>,moving=false){
  const batch=new Batch()
  function add(g:T.BufferGeometry,hex:string,kind:Paint='plain'){
    if(kind==='wall'||kind==='wood'||kind==='board'||kind==='floor')mapTile(g,kind)
    bake(g,hex,kind,moving)
    batch.add(materials[kind],g)
  }
  const box=(at:P,w:number,h:number,d:number,c:string,m:Paint='plain',yaw=0)=>
    add(move(new T.BoxGeometry(w,h,d),at,yaw),c,m)
  const rod=(a:P,b:P,r:number,c=iron,m:Paint='plain')=>add(bar(a,b,r),c,m)
  const pipe=(points:P[],r:number,c=steel,m:Paint='metal',steps=10)=>add(tube(points,r,steps,6),c,m)
  const can=(at:P,r:number,h:number,c:string,m:Paint='plain',rt=r,segments=16)=>
    add(cylinder(r,rt,h,segments,at),c,m)
  const turn=(at:P,profile:[number,number][],c=steel,m:Paint='metal',segments=24)=>
    add(move(lathe(profile,segments),at),c,m)
  const oval=(at:P,x:number,y:number,z:number,c:string,m:Paint='plain',yaw=0)=>
    add(move(new T.SphereGeometry(1,12,7).scale(x,y,z),at,yaw),c,m)
  const rim=(at:P,r:number,wire=.002,c=steel,m:Paint='metal',segments=20)=>
    add(move(new T.TorusGeometry(r,wire,4,segments),at,0,Math.PI/2),c,m)
  const shadow=(x:number,y:number,z:number,w:number,d:number)=>{
    const g=new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,y+.001,z)
    batch.add('contact',g)
  }
  return {add,box,rod,pipe,can,turn,oval,rim,shadow,build:()=>batch.build(look)}
}
export type Kit=ReturnType<typeof kit>
