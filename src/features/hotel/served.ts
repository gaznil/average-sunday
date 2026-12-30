import * as T from 'three/webgpu'
import {move} from '../../world/street/kit'
import {steel,top,type Kit} from './kit'
import {foam,type OrderMachine} from './order'

const {smoothstep}=T.MathUtils

// One pose shared by the pass across the table and the player's sips.
// Coordinates follow the glass, with the wrist opening towards the aisle.
export function servingHand(k:Kit){
  const skin='#583b33'
  k.oval([-.056,.059,.018],.023,.041,.044,skin,'plain',-.53)
  k.oval([-.078,.061,.043],.033,.037,.03,skin)
  const arm=new T.CylinderGeometry(.056,.032,.44,14).translate(0,.22,0)
  arm.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.79,.23,.57).normalize()))
  k.add(arm.translate(-.078,.059,.041),skin)
  for(let i=0;i<4;i++){
    const r=.009-.0006*i,y=.088-i*.018
    k.pipe([[-.054,y,.015],[-.043,y,-.016],[-.022,y,-.036],[.005,y,-.041],[.023-i*.004,y,-.033]],r,skin,'plain',8)
    k.oval([.023-i*.004,y,-.033],r,r,r,skin)
  }
  k.pipe([[-.067,.072,.032],[-.035,.079,.048],[.0,.081,.045],[.014,.079,.04]],.011,skin,'plain')
  k.oval([.014,.079,.04],.012,.011,.011,skin)
  k.oval([.015,.08,.05],.007,.006,.002,'#825446')
  return k.build()
}

// Five submissions at peak. All variants use prebuilt vertex ranges in the same batches.
export function buildServed(make:()=>Kit){
  const group=new T.Group(),cup=new T.Group()
  group.name='Hotel served'
  const ware=make()
  ware.turn([0,0,0],[[.026,0],[.03,.01],[.037,.115],[.034,.114],[.027,.011]],steel,'glass',20)
  ware.rim([0,.115,0],.0357,.0013,'#daffff','metal',20)
  ware.rim([0,.005,0],.028,.002,'#b6d7dd','metal',16)
  const fill=make()
  fill.can([0,0,0],.027,.084,'#ffffff','plain',.033,20)
  fill.can([0,.084,0],.033,.003,foam,'plain',.033,20)
  fill.rim([0,.087,0],.03,.002,foam,'plain')
  for(let i=0;i<16;i++)fill.can([.027*Math.cos(i*4),.087,.027*Math.sin(i*4)],.0013,.001,'#bd9367','plain',.001,4)
  const liquid=fill.build().children[0] as T.Mesh
  const colours=liquid.geometry.attributes.color,white=colours.clone()
  const column=20*12 // two triangles on the wall and one per cap, per segment
  const hand=servingHand(make())
  liquid.position.y=.01
  cup.add(ware.build(),liquid,hand)
  const dish=make()
  dish.turn([0,0,0],[[0,0],[.08,.003],[.103,.02],[.098,.023],[.078,.01],[0,.01]],'#627484','plain',22)
  dish.rim([0,.022,0],.1,.002,'#e8ece9','plain')
  const pieceSize=10*5*6
  for(let i=0;i<4;i++){
    const g=new T.SphereGeometry(1,10,6).scale(.058,.012,.018)
    const p=g.attributes.position
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),z=p.getZ(j)
      const crumb=.0018*Math.sin(x*561+z*744+p.getY(j)*512)
      p.setXYZ(j,x+crumb,p.getY(j)+crumb+2*x*x,z+1.4*x*x)
    }
    g.computeVertexNormals()
    dish.add(move(g,[.011*Math.sin(i*5),.023+(i===3?.018:0),i===3?0:(i-1)*.036],i===3?.52:-.12),'#ffffff')
  }
  const food=dish.build().children[0] as T.Mesh
  food.position.set(.065,top,-1.392)
  const tray=food.geometry.attributes.position.count-4*pieceSize
  const crumbs=food.geometry.attributes.color,original=crumbs.clone()
  const pieces=food.geometry.attributes.position,shape=pieces.clone()
  group.add(cup,food)
  let bite=1,withdraw=0
  function setAppearance(order:OrderMachine){
    const c=new T.Color(order.drinkColor)
    for(let i=0;i<column;i++)colours.setXYZ(i,white.getX(i)*c.r,white.getY(i)*c.g,white.getZ(i)*c.b)
    colours.needsUpdate=true
    liquid.geometry.setDrawRange(0,order.drinkFoam?colours.count:column)
    food.visible=order.hasFood
    const foods=order.cart
    for(let i=tray;i<crumbs.count;i++){
      const j=Math.floor((i-tray)/pieceSize)
      const toast=.91+.11*Math.sin(6.73*i)
      const brown=foods.parippuvada&&(!foods.pazhampori||j%2)
      const x=shape.getX(i),y=shape.getY(i),z=shape.getZ(i)
      const centre=j===3?0:(j-1)*.036
      // Round lentil patties and flatter layers of porotta on the same plate.
      if(brown)pieces.setXYZ(i,x*.58,y,centre+(z-centre)*1.36)
      else if(foods.porotta)pieces.setXYZ(i,x*1.12,y*.59+.005,centre*.65+(z-centre)*2)
      else pieces.setXYZ(i,x,y,z)
      c.set(brown?'#975b32':foods.porotta?(j===3?'#985a35':'#d2b47f'):'#a87b46')
      crumbs.setXYZ(i,original.getX(i)*toast*c.r,original.getY(i)*toast*c.g,original.getZ(i)*toast*c.b)
    }
    pieces.needsUpdate=crumbs.needsUpdate=true
    bite=1;withdraw=0
  }
  function update(order:OrderMachine,level:number,dt:number){
    const arrive=1-smoothstep(order.waitProgress,.74,.975)
    bite=Math.min(1,bite+dt/.54)
    const lift=Math.sin(Math.PI*bite)**2
    group.position.set(-.74*arrive,.18*arrive,.34*arrive)
    cup.position.set(-.29-.118*lift,top+.174*lift,-1.451+.306*lift)
    cup.rotation.x=.59*lift
    withdraw=order.served?Math.min(1,withdraw+dt*3):0
    const out=order.bitesTaken?1-smoothstep(lift,0,.28):smoothstep(withdraw,0,1)
    hand.position.set(-.67*out,.085*out,.49*out)
    hand.visible=out<1
    liquid.scale.set(.86+.14*level,level,.86+.14*level)
    food.geometry.setDrawRange(0,tray+pieceSize*(4-order.bitesTaken))
  }
  return {group,food,hand,setAppearance,update,sip(){bite=0}}
}
