import * as T from 'three/webgpu'
import type {Feature} from '../../core/feature'
import {map} from '../../world/street/geo'
import {walkIns} from '../../world/buildings/shells'
import {SHOP_NAMES} from '../../world/buildings/names'
import {NOT_MIRRORED} from '../../look/light'
import {textureBytes} from './art'
import {kit,palette} from './kit'
import {room} from './room'
import {props,steam} from './props'
import {people} from './people'
import {cameras} from './camera'

// An imagined interior. Replace the sign before release unless the restaurant agrees.
const REAL_NAME=true
const id=1130886743
const sign=SHOP_NAMES.find(s=>s.wall[0]===id)!
const wall=map.buildings.find(b=>b.buildingId===id)!.walls[sign.wall[1]]
const hotel=new T.Group()
let vapour:ReturnType<typeof steam>
let materials:ReturnType<typeof palette>,fan:T.Group

export default {
  build({look},parts){
    walkIns.set(id,sign.wall[1])
    if(!REAL_NAME)sign.name='Palm Leaf'
    hotel.name='Hotel'
    hotel.rotation.y=Math.atan2(wall.outwardNormal.x,wall.outwardNormal.z)
    hotel.position.set((wall.a.x+wall.b.x)/2,.17,(wall.a.z+wall.b.z)/2)
    materials=palette()
    vapour=steam()
    const fixed=kit(look,materials),blade=kit(look,materials,true)
    const colliders=room(fixed,blade)
    props(fixed)
    fan=blade.build();fan.position.set(0,2.3,-3.27)
    hotel.add(fixed.build(),fan,vapour.mesh)
    cameras(hotel)
    parts.push({object:hotel,colliders})
  },
  start(game){
    const actors=people(game.people.entries,hotel,()=>kit(game.look,materials,true))
    const showBackdrop=game.scene.getObjectByName('Buildings')!.userData.showBackdrop
    const visitor=new T.Vector3(),camera=new T.Vector3()
    const inverse=hotel.matrixWorld.clone().invert()
    let draws=0,triangles=0
    hotel.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      o.castShadow=o.receiveShadow=false
      o.layers.set(NOT_MIRRORED)
      draws++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
    })
    const opening=new T.Box3(new T.Vector3(-1.63,0,-.12),new T.Vector3(1.63,2.16,.02)).applyMatrix4(hotel.matrixWorld)
    const view=new T.Frustum(),projection=new T.Matrix4()
    return {
      update(dt,time){
        const eye=game.camera
        camera.copy(eye.position).applyMatrix4(inverse)
        const near=camera.x*camera.x+camera.z*camera.z<=35*35
        if(!near){
          if(hotel.visible)showBackdrop(true)
          hotel.visible=false
          return
        }
        eye.updateMatrixWorld()
        view.setFromProjectionMatrix(projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse),eye.coordinateSystem,eye.reversedDepth)
        hotel.visible=camera.z>0?view.intersectsBox(opening):camera.z>=-7.1&&Math.abs(camera.x)<1.84
        showBackdrop(!hotel.visible)
        if(!hotel.visible)return
        visitor.copy(game.player.p).applyMatrix4(inverse)
        fan.rotation.y=time*1.48
        vapour.update(time)
        actors.update(time,dt,visitor)
      },
      read:()=>({door:hotel.position.toArray(),yaw:hotel.rotation.y,visible:hotel.visible,
        draws:hotel.visible?draws:0,triangles:hotel.visible?triangles:0,textureBytes,...actors.stats})
    }
  },
} satisfies Feature
