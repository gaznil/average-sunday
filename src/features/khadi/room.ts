import * as T from 'three/webgpu'
import type {Game} from '../../core/feature'
import {NOT_MIRRORED} from '../../look/light'
import {Batch,move,random,type Point3 as P} from '../../world/street/kit'
import {atlas,finish,type Tile} from './art'
import {staff} from './people'

const white='#fffdf3',teak='#d08b48',dark='#573324',gold='#ffca63',black='#211f23'
const dyes=['#e91e34','#ff7719','#9132af','#f7c95c','#147879','#f694b0','#354881','#f6e2bf','#8a1641','#84a87b']

export function makeRoom(game:Game){
  const room=new T.Group(),paint=atlas(),rand=random(799)
  const glass=new T.MeshBasicMaterial({color:'#a6e3e9',transparent:true,opacity:.18,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
  let b=new Batch()
  function add(g:T.BufferGeometry,c:string,t:Tile='plain'){b.add(paint,finish(g,c,t))}
  function box(x:number,y:number,z:number,w:number,h:number,d:number,c:string,t:Tile='plain'){
    add(new T.BoxGeometry(w,h,d).translate(x,y,z),c,t)
  }
  function face(x:number,y:number,z:number,w:number,h:number,c:string,t:Tile='plain',yaw=0){
    add(move(new T.PlaneGeometry(w,h),[x,y,z],yaw),c,t)
  }
  function round(at:P,r:number,h:number,c:string,top=r){
    add(move(new T.CylinderGeometry(top,r,h,8),at),c)
  }
  function stack(x:number,y:number,z:number,n:number,w=.48){
    for(let i=0;i<n;i++){
      const u=x+rand(-.018,.018),v=y+.03+i*.06
      const c=dyes[Math.floor(rand(0,dyes.length))]
      // Keep both ends, top and front. The shelf and backing hide the other faces.
      const fold=new T.BoxGeometry(w*rand(.93,1),.058,.36)
      const ids=fold.index!.array
      if(z< -11)fold.setIndex([...ids.slice(0,18),...ids.slice(24,30)])
      add(fold.translate(u,v,z),c,'fold')
    }
  }
  for(const s of [-1,1]){
    box(4.04*s,1.55,-6,.1,3.2,12,white)
    box(s*3.95,.07,-6,.08,.14,12,dark)
    box(4.51*s,1.28,.12,.96,2.56,.38,'#c58960','wood')
    for(const u of [4.14,4.88,1.04,2.58,3.96])box(u*s,1.28,.16,.095,2.56,.37,dark)
    for(const y of [.22,1.03,1.84,2.45])box(s*2.52,y,-.12,2.96,.07,.51,teak,'wood')
    for(let i=0;i<5;i++)for(const y of [.26,1.07])stack(s*(1.36+.56*i),y,-.11,3+i%3)
    b.add(glass,new T.PlaneGeometry(2.91,2.41).translate(s*2.52,1.23,.19))
    b.add(glass,new T.PlaneGeometry(.88,2.36).rotateY(Math.PI/2).translate(s,1.2,.62))
    for(const y of [.05,2.38])box(s, y,.62,.055,.06,.94,black)
    box(s,1.21,1.06,.052,2.38,.05,black)
    box(s*.94,1.13,.93,.035,.43,.035,gold)
    box(s*1.64,1.01,1.62,.28,2.36,.34,'#ffce23')
    for(const y of [.12,.25,2.02,2.11])box(s*1.64,y,1.62,.29,.045,.35,'#bc3225')
  }
  box(0,2.33,1.62,3.58,.38,.35,'#ffce23')
  face(0,2.33,1.8,1.94,.37,'white','sale')
  box(0,3.13,.15,10,1.04,.16,'#514f4d')
  face(0,3.13,.24,9.9,1.02,'white','sign')
  box(0,1.56,-11.98,8,3.2,.04,white)
  box(0,3.14,-6,8,.05,12,white)
  for(const x of [-2,2])for(const z of [-2,-6,-10]){
    add(new T.PlaneGeometry(4,4,8,8).rotateX(-Math.PI/2).translate(x,.004,z),white,'floor')
    box(x,3.06,z,1.53,.09,.18,'#a09f99')
    b.add(paint,finish(new T.BoxGeometry(1.45,.055,.09).translate(x,3,z),'white','plain'),4)
  }
  // Cloth pigeonholes, with deeper shadows behind the folded edges.
  box(0,1.35,-11.89,7.8,2.7,.1,'#918276')
  for(let i=0;i<=7;i++)box((i-3.5)*1.1,1.4,-11.64,.052,2.52,.55,white)
  for(let j=0;j<=5;j++){
    const y=.22+j*.48
    box(0,y,-11.65,7.75,.048,.56,white)
    if(j<5)for(let i=0;i<14;i++)stack((i-6.5)*.55,y+.024,-11.61,3+Math.floor(rand(0,4)))
  }
  box(0,.44,-9.82,7.26,.88,.91,teak,'wood')
  for(let i=-4;i<=4;i++)box(i*.8,.44,-9.35,.75,.69,.025,dark,'wood')
  box(0,.89,-9.82,7.4,.06,1,'#fff5dd')
  for(const x of [-3,-2.36,2.36,3])stack(x,.92,-9.8,3)
  // Glass bottle shelves and the granite desk face across the aisle.
  box(-3.95,1.43,-4.55,.09,2.46,4.2,teak,'wood')
  for(const z of [-6.63,-5.3,-3.8,-2.47])box(-3.76,1.43,z,.46,2.46,.065,teak,'wood')
  for(let j=0;j<5;j++){
    const y=.62+j*.46
    box(-3.77,y,-4.55,.45,.04,4.2,j===0||j===4?teak:'#95c3bd')
    if(j===4)break
    for(let i=0;i<12;i++){
      const z=-6.46+i*.347,h=.19+(i+j)%3*.038
      add(move(new T.CylinderGeometry(.068,.068,h,6,1,true),[-3.68,y+.02+h/2,z],Math.PI/2),white,'label')
      add(move(new T.CylinderGeometry(.03,.068,.047,6,1,true),[-3.68,y+h+.043,z]),white)
      box(-3.68,y+h+.087,z,.063,.048,.063,'#783584')
    }
  }
  box(-2.61,.44,-4.55,.9,.88,3.7,teak,'wood')
  box(-2.61,.9,-4.55,1,.08,3.8,'#aaa6a3','stone')
  box(-3.36,.42,-4.55,.44,.08,.48,black)
  box(-3.53,.71,-4.55,.08,.61,.48,black)
  for(const [z,t] of [[-4,'paper'],[-5.13,'screen']] as const){
    box(-2.56,1.13,z,.055,.36,.48,t==='paper'?dark:black)
    face(-2.53,1.13,z,.44,.31,white,t,Math.PI/2)
  }
  box(3.02,.45,-4.3,.9,.9,4,teak,'wood')
  box(3,.93,-4.3,.95,.06,4.05,dark)
  for(const [i,c] of ['#871d38','#754431','#84848c'].entries()){
    const z=-3.05-i*1.25
    round([3,1.03,z],.16,.14,black)
    round([3,1.54,z],.087,1.05,black)
    const coat=new T.LatheGeometry([[.26,1.12],[.19,1.48],[.252,1.82],[.09,1.91],[.09,1.97]].map(([x,y])=>new T.Vector2(x,y)),12)
    add(coat.scale(.57,1,1).translate(3,0,z),c,'silk')
    for(const s of [-1,1])add(new T.CylinderGeometry(.089,.067,.49,7).rotateX(s*.19).translate(3,1.59,z-s*.226),c)
    for(let j=0;j<5;j++)box(2.85+.007*j,1.82-.061*j,z,.02,.019,.019,gold)
    box(2.869,1.68,z+.104,.012,.023,.089,gold)
  }
  box(3.74,1.06,-7.76,.5,.09,2.7,teak,'wood')
  for(let i=0;i<6;i++){
    const z=-8.8+i*.42,blue='#4279aa'
    round([3.68,1.2,z],.105,.19,'#f5a92b',.048)
    round([3.68,1.36,z],.057,.14,blue,.08)
    round([3.68,1.48,z],.07,.1,blue)
    round([3.68,1.57,z],.09,.1,gold,.023)
    box(3.68,1.65,z+.04,.025,.09,.043,'#247866')
    box(3.598,1.421,z,.024,.022,.32,gold)
    for(const s of [-1,1]){
      box(3.61,1.39,z+.075*s,.053,.086,.035,blue)
      box(3.61,1.49,z+.027*s,.013,.014,.01,black)
    }
  }
  b.build(game.look,room)
  const animate=staff(game,room)
  b=new Batch()
  const fabric=new T.PlaneGeometry(2.62,.86,40,6).rotateX(-Math.PI/2)
  const p=fabric.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,.012+.008*Math.sin(22*p.getX(i)+p.getZ(i)*4))
  fabric.computeVertexNormals()
  add(fabric,'white','silk')
  const border=new Batch()
  for(const z of [-.38,.35,.39]){
    const band=new T.PlaneGeometry(2.62,z===.35?.022:.009,40,1).rotateX(-Math.PI/2).translate(0,0,z)
    const p=band.attributes.position
    for(let i=0;i<p.count;i++)p.setY(i,.016+.008*Math.sin(22*p.getX(i)+p.getZ(i)*4))
    border.add(paint,finish(band,gold,'plain'))
  }
  const spread=b.build(game.look)
  spread.add(border.build(game.look))
  spread.position.set(0,.92,-9.82)
  b=new Batch()
  for(let i=0;i<3;i++)box(0,.026+i*.052,0,.56,.05,.39,'white','fold')
  const parcel=b.build(game.look)
  parcel.position.set(0,.92,-9.65)
  b=new Batch()
  box(0,.079,0,.081,.164,.403,white)
  box(-.115,.079,0,.006,.164,.403,gold)
  box(0,.079,0,.565,.164,.006,gold)
  parcel.add(b.build(game.look))
  room.add(spread,parcel)
  for(const group of [spread,parcel]){
    const mesh=group.children[0] as T.Mesh
    mesh.material=paint.clone()
  }
  room.traverse(o=>{
    if(o instanceof T.Mesh){
      o.castShadow=o.receiveShadow=false
      o.layers.set(NOT_MIRRORED)
    }
  })
  return {room,update(dt:number,item:number,k:number,bought:number){
    spread.visible=item>=0
    spread.scale.x=Math.max(.03,k)
    parcel.visible=bought>=0
    parcel.position.x=spread.visible?1.78:0
    for(const [group,i] of [[parcel,bought],[spread,item]] as const){
      if(i>=0)((group.children[0] as T.Mesh).material as T.MeshBasicMaterial).color.set(dyes[i])
    }
    animate(dt,item>=0?k:-1)
  },dispose(){
    room.removeFromParent()
    paint.map!.dispose()
    room.traverse(o=>{
      if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}
      if(o instanceof T.SkinnedMesh)o.skeleton.dispose()
    })
  }}
}
