import * as T from 'three/webgpu'
import {MeshoptSimplifier} from 'meshoptimizer/simplifier'
import {spots} from '../../core/cameras'
import type {Feature} from '../../core/feature'
import {NOT_MIRRORED} from '../../look/light'
import {map} from '../../world/street/geo'
import {walkIns} from '../../world/buildings/shells'
import {wallFrame} from '../../world/buildings/geometry'
import type {P} from '../hotel/kit'
import {buildRoom} from './room'
import {people} from './people'
import {meal} from './meal'
import {service} from './menu'

const id=884260855
const hall=new T.Group()
let fan:T.Group,dish:ReturnType<typeof meal>
function world(p:P){return hall.localToWorld(new T.Vector3(...p))}
function spot(name:string,eye:P,target:P,fov:number){
  spots['coffee-'+name]=[world(eye).toArray(),world(target).toArray(),fov]
}

export default {
  async build({look},parts){
    walkIns.set(id,1)
    const wall=map.buildings.find(b=>b.buildingId===id)!.walls[1]
    const {width,place}=wallFrame(wall)
    hall.name='Indian Coffee House'
    hall.position.set(width/4,.08,0).applyMatrix4(place)
    hall.rotation.y=Math.atan2(wall.outwardNormal.x,wall.outwardNormal.z)
    const room=buildRoom(look,hall)
    fan=room.fan
    await MeshoptSimplifier.ready
    dish=meal(room.make)
    hall.add(dish.group)
    spot('across',[-1.55,2.25,19],[-1.55,5.1,0],38)
    spot('street',[1.3,1.74,8],[.6,1.8,0],42)
    spot('door',[.37,1.56,.46],[1.34,1.44,-4],56)
    spot('table',[2.57,1.22,-4.92],[2.37,1.075,-5.64],66)
    spot('counter',[1.16,1.56,-6.31],[.87,1.35,-8.78],47)
    parts.push({object:hall,colliders:room.colliders})
  },
  start(game){
    const animate=people(game,hall)
    const order=service(game,{...world([.72,0,-8.94]),height:1.63},dish.sip)
    const {machine:m}=order
    const inverse=hall.matrixWorld.clone().invert()
    const visitor=new T.Vector3(),eye=new T.Vector3()
    const seat=new T.PerspectiveCamera()
    const calm=matchMedia('(prefers-reduced-motion:reduce)')
    const opening=new T.Box3(new T.Vector3(-1.3,0,-.2),new T.Vector3(4.35,2.5,.1)).applyMatrix4(hall.matrixWorld)
    const view=new T.Frustum(),projection=new T.Matrix4()
    let seatedX=2.57,blend=0,inside=false,counter=false,table=false
    hall.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      o.castShadow=o.receiveShadow=false
      o.layers.set(NOT_MIRRORED)
    })
    return {
      update(dt,t){
        visitor.copy(game.player.p).applyMatrix4(inverse)
        const {x,z}=visitor
        inside=x>=-1.5&&x<=4.7&&z<-.16&&z>=-9.9
        counter=inside&&z< -6.63&&z> -7.81
        table=inside&&!counter&&Math.abs(z+5.62)<1.38&&(Math.abs(x+.82)<1.35||Math.abs(x-2.96)<1.78)
        if(m.stage==='idle')seatedX=table&&x<.6?-.82:2.57
        order.update(dt,inside,counter||table)
        const seated=m.stage!=='idle'&&m.stage!=='menu'
        const cam=game.camera
        blend=game.params.cam||!inside?0:T.MathUtils.clamp(blend+(seated?1:-1)*dt*(calm.matches?30:2.8),0,1)
        if(blend){
          seat.position.copy(world([seatedX,1.22,-4.92]))
          seat.lookAt(world([seatedX+(seatedX<0?.28:-.2),1.075,-5.64]))
          const k=T.MathUtils.smootherstep(blend,0,1)
          cam.position.lerp(seat.position,k)
          cam.quaternion.slerp(seat.quaternion,k)
          cam.fov=T.MathUtils.lerp(cam.fov,66,k)
          cam.updateProjectionMatrix()
          game.person.root.visible=false
        }
        eye.copy(cam.position).applyMatrix4(inverse)
        hall.visible=eye.lengthSq()<625
        if(!hall.visible)return
        if(eye.z>.1){
          cam.updateMatrixWorld()
          view.setFromProjectionMatrix(projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem,cam.reversedDepth)
          hall.visible=view.intersectsBox(opening)
        }else hall.visible=eye.x>=-1.65&&eye.x<=4.94&&eye.z>=-10
        if(!hall.visible)return
        dish.update(dt,order.item,m,seatedX)
        fan.rotation.y=t*1.12
        animate(t,seated||game.params.cam?eye:visitor)
      },
      read(){
        let triangles=0,draws=0
        hall.traverseVisible(o=>{
          if(o instanceof T.Mesh){
            const g=o.geometry
            triangles+=Math.min(g.index?.count??g.attributes.position.count,g.drawRange.count)/3
            draws++
          }
        })
        return {door:hall.position.toArray(),yaw:hall.rotation.y,visible:hall.visible,draws,triangles,
          local:visitor.toArray(),inside,counter,table,offered:order.offered,stage:m.stage,item:order.item,
          purse:order.purse.balance,bites:m.bitesTaken,level:m.glassLevel,blend,holding:game.input.holds.has('coffee')}
      },
    }
  },
} satisfies Feature
