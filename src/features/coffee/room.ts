import * as T from 'three/webgpu'
import type {Collider,Look} from '../../core/types'
import {Batch,move,random} from '../../world/street/kit'
import {slabBox,BOX_POST,FACE_FRONT,FACE_BACK} from '../../world/buildings/geometry'
import {kit,seat,top,brass,iron,type Kit,type P} from '../hotel/kit'
import {finish,paint,furniture} from './art'

export const tables=[[-.82,-2.14],[2.96,-2.14],[-.82,-5.62],[2.96,-5.62]]
const teak='#9A5A32',dark='#512b1c',china='#fff9ec'

export function cup(k:Kit,x:number,y:number,z:number,segments=9){
  k.turn([x,y,z],[[0,0],[.029,0],[.044,.072],[.04,.073],[.036,.02],[0,.016]],china,'plain',segments)
  k.add(new T.TorusGeometry(.022,.005,4,8,Math.PI*1.3).rotateZ(-2.04).translate(x+.047,y+.04,z),china)
}

export function buildRoom(look:Look,hall:T.Group){
  const mapped=paint(),plain=new T.MeshBasicMaterial({vertexColors:true})
  const materials={plain,lit:plain,wall:mapped,wood:mapped,board:mapped,floor:mapped,
    metal:new T.MeshBasicNodeMaterial(),glass:new T.MeshBasicNodeMaterial()}
  const make=()=>kit(look,materials,true)
  const fixed=make(),blade=make(),lining=new Batch()
  const {box,can,shadow}=fixed
  // Ends buried in the seat and shelf boards do not need caps.
  const post=(at:P,w:number,h:number,d:number,c:string,mask=BOX_POST|FACE_BACK)=>
    fixed.add(slabBox(w,h,d,at,mask),c)
  const colliders:Collider[]=[]
  function solid(center:P,w:number,h:number,d:number){
    colliders.push({center,half:[w/2,h/2,d/2]})
  }
  // Local zero is the threshold of the left bay. Keep clear of the library on the left.
  solid([1.6,-.06,-5],6.42,.12,10)
  solid([1.6,1.56,-9.95],6.44,3.2,.12)
  for(const x of [-1.56,4.76])solid([x,1.56,-5],.12,3.2,10)
  solid([-1.424,1.56,-.08],.448,3.2,.16)
  solid([3.071,1.56,-.08],3.742,3.2,.16)
  solid([0,2.75,-.08],2.4,.78,.16)
  const H=3.15
  box([1.6,H+.04,-5],6.28,.08,9.98,'#fff4da')
  box([0,-.045,-.08],2.42,.09,.16,'#978477')
  function wall(x:number,z:number,w:number,yaw:number){
    const count=Math.ceil(w/3.5)
    for(let i=0;i<count;i++)for(const upper of [false,true]){
      const dx=w*((i+.5)/count-.5)
      const g=new T.PlaneGeometry(w/count,H/2,5,3)
      if(w<2)for(let j=0;j<g.attributes.uv.count;j++)g.attributes.uv.setX(j,g.attributes.uv.getX(j)*w/3.2)
      move(g,[x+dx*Math.cos(yaw),H*(upper?.75:.25),z-dx*Math.sin(yaw)],yaw)
      lining.add(mapped,finish(g,upper?'wood':'marble'))
    }
    for(const y of [.056,1.575,3.1])box([x,y,z],w,y===1.575?.039:.11,.05,dark,'plain',yaw)
  }
  wall(-1.5,-5,9.86,Math.PI/2)
  wall(4.7,-5,9.86,-Math.PI/2)
  wall(1.6,-9.9,6.24,0)
  wall(1.55,-.15,.7,Math.PI)
  wall(4.48,-.15,.46,Math.PI)
  box([3.08,.36,-.09],2.36,.72,.14,'#c4a58a')
  box([3.08,2.785,-.09],2.36,.73,.14,dark)
  for(const y of [.72,2.42])box([3.08,y,-.1],2.39,.058,.21,teak)
  wall(-1.35,-.15,.32,Math.PI)
  box([0,2.75,-.115],2.44,.79,.09,dark)
  for(const x of [-1.21,1.21])box([x,1.19,-.12],.07,2.38,.13,teak)
  for(let i=0;i<3;i++){
    const g=new T.PlaneGeometry(6.24,3.3,9,6).rotateX(-Math.PI/2).translate(1.6,.003,-1.65-3.3*i)
    lining.add(mapped,finish(g,'floor'))
  }
  for(const x of [-1.29,4.49]){
    solid([x,H/2,-3.9],.44,H,.43)
    for(const y of [.7875,2.3625])lining.add(mapped,finish(new T.BoxGeometry(.44,H/2,.43).translate(x,y,-3.9),'marble'))
    box([x,.062,-3.9],.48,.124,.47,dark)
    box([x,3,-3.9],.5,.23,.5,'#f0dec2')
    const sign=x<0?1:-1
    box([x+sign*.228,1.51,-3.9],.012,.29,.22,'#fff4d6')
    for(let j=0;j<6;j++)box([x+sign*.236,1.61-j*.032,-3.9],.004,j?.006:.02,j%3?.15:.11,j?iron:'#93372b')
  }
  for(const x of [-.52,3.45])for(const z of [-2,-5.8,-8.6]){
    box([x,3.105,z],1.38,.085,.16,'#9b9286')
    box([x,3.042,z],1.29,.052,.072,'#ffffff','lit')
  }
  can([1.45,2.61,-3.9],.021,.54,dark,'plain',.021,8)
  blade.can([0,-.07,0],.125,.12,dark,'plain',.105,12)
  blade.can([0,-.05,0],.126,.012,brass,'plain',.126,12)
  for(let i=0;i<3;i++)blade.add(new T.BoxGeometry(.16,.019,.68).rotateZ(.12).translate(0,0,.41).rotateY(i*2.0944),'#75412e')
  const fan=blade.build()
  fan.position.set(1.45,2.62,-3.9)
  function chair(x:number,z:number,side:number){
    solid([x,.445,z],.46,.89,.46)
    box([x,seat-.025,z],.46,.05,.44,teak)
    const back=z+side*.197
    for(const dx of [-.19,.19]){
      post([x+dx,.46,back],.04,.92,.04,teak)
      post([x+dx,.2,z-side*.17],.04,.4,.04,teak)
      box([x+dx,.191,z],.025,.027,.38,dark)
    }
    for(let j=-2;j<=2;j++)post([x+j*.063,.66,back],.019,.44,.019,teak)
    box([x,.896,back],.457,.083,.057,teak)
    shadow(x,.004,z,.87,.84)
  }
  for(const [x,z] of tables){
    const wide=x>0,w=wide?1.68:1.02
    solid([x,top/2,z],w,top,.8)
    lining.add(mapped,finish(new T.BoxGeometry(w,.049,.8).translate(x,top-.0245,z),'stone'))
    box([x,top-.091,z],w-.09,.09,.71,dark)
    shadow(x,.005,z,w*1.6,1.94)
    for(const s of [-1,1]){
      for(const dx of [-1,1])post([x+dx*(w/2-.1),.34,z+s*.293],.068,.68,.068,teak)
      for(const dx of wide?[-.39,.39]:[0])chair(x+dx,z+s*.619,s)
    }
    const j=x+w/2-.135
    fixed.turn([j,top,z],[[.069,0],[.072,.184],[.061,.2],[.075,.217],[.06,.215],[0,.206]],'#ccdae0','plain',9)
    box([j+.079,top+.108,z],.025,.122,.025,'#dfe2e1')
    shadow(j,top,z,.27,.25)
    if(z>-3){
      cup(fixed,x-.19,top,z-.19)
      can([x-.19,top+.062,z-.19],.037,.002,'#6b331d','plain',.037,9)
      shadow(x-.19,top,z-.19,.2,.2)
    }
  }
  solid([1.6,.49,-8.18],6.2,.98,.76)
  box([1.6,.46,-8.18],6.2,.92,.7,dark)
  for(let i=0;i<10;i++){
    const x=-1.18+i*.618
    box([x,.46,-7.82],.566,.77,.032,teak)
    post([x,.46,-7.797],.523,.724,.016,'#603520',FACE_FRONT)
  }
  box([1.6,.946,-8.18],6.2,.068,.8,'#723e29')
  box([1.6,.932,-7.773],6.19,.013,.012,brass)
  const rand=random(855)
  for(const x of [-1.14,.7,2.54,4.38])box([x,1.39,-9.68],.07,2.38,.418,dark)
  for(let j=0;j<4;j++){
    const y=.74+j*.476
    box([1.62,y,-9.65],5.62,.054,.436,teak)
    for(let i=0;i<12;i++){
      if(rand()<.21)continue
      const x=-.91+i*.46,h=rand(.18,.378)
      post([x,y+.027+h/2,-9.656],.372,h,.318,['#d2a977','#f4e3c7','#a56a47','#ddc590'][i*j%4],BOX_POST)
      box([x,y+h,-9.65],.385,.049,.33,'#ebd3ab')
      post([x,y+.116,-9.495],.119,.048,.005,'#fff6ea',FACE_FRONT)
    }
  }
  for(const x of [-.74,2.34,2.51])cup(fixed,x,.98,-8.05)
  box([1.39,.992,-8.06],.32,.024,.24,'#782d24')
  box([1.39,1.009,-8.06],.298,.014,.225,'#fff4cd')
  const pieces=fixed.build()
  const timber=pieces.children[0] as T.Mesh
  lining.add(mapped,furniture(timber.geometry))
  pieces.remove(timber)
  hall.add(pieces,lining.build(look),fan)
  return {colliders,fan,make}
}
