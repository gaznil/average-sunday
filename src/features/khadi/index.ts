import * as T from 'three/webgpu'
import type {Feature} from '../../core/feature'
import {spots} from '../../core/cameras'
import {solidsOf} from '../../people/solid'
import {khadiBay} from '../../world/buildings/khadi'
import type {Point3} from '../../world/street/kit'
import {counter} from './counter'

let hall:T.Group
const world=(p:Point3)=>hall.localToWorld(new T.Vector3(...p))
export default {
  build({look},parts){
    const bay=khadiBay(look)
    parts.push(bay)
    hall=bay.object
    function spot(name:string,eye:Point3,target:Point3,fov:number){
      spots['khadi-'+name]=[world(eye).toArray(),world(target).toArray(),fov]
    }
    spot('street',[1.4,1.65,9],[0,1.83,0],45)
    spot('door',[0,1.55,-.85],[0,1.3,-6],68)
    spot('manager',[.12,1.47,-4.1],[-3.3,1.33,-4.6],42)
    spot('coats',[.3,1.55,-5.6],[3,1.37,-4.45],48)
    spot('cloth',[.38,1.52,-7.39],[0,1.28,-10.12],50)
  },
  start(game){
    const inverse=hall.matrixWorld.clone().invert(),visitor=new T.Vector3()
    solidsOf(game.world)?.add('Khadi manager',world([-3.34,0,-4.55]))
    solidsOf(game.world)?.add('Khadi seller',world([0,0,-10.54]))
    const sale=counter(game)
    let room:ReturnType<typeof import('./room').makeRoom>|undefined
    let near=false,loading=false,inside=false
    async function load(){
      loading=true
      try{
        const {makeRoom}=await import('./room')
        const {MeshoptSimplifier}=await import('meshoptimizer/simplifier')
        await MeshoptSimplifier.ready
        if(!near)return
        room=makeRoom(game)
        hall.add(room.room)
      }finally{loading=false}
    }
    const cam=new T.PerspectiveCamera()
    cam.position.copy(world([.25,1.76,-8.04]))
    cam.lookAt(world([0,1.19,-9.96]))
    return {
      update(dt){
        visitor.copy(game.player.p).applyMatrix4(inverse)
        const {x,z}=visitor
        inside=Math.abs(x)<4&&z<0&&z>-12
        near=hall.position.distanceToSquared(game.params.cam?game.camera.position:game.player.p)<=625
        if(near&&!room&&!loading)void load()
        if(!near&&room){room.dispose();room=undefined}
        sale.update(dt,!!room&&inside&&Math.abs(x)<3.4&&z< -7.63&&z> -9.34)
        if(sale.open){
          game.camera.position.copy(cam.position)
          game.camera.quaternion.copy(cam.quaternion)
          game.person.root.visible=false
        }
        room?.update(dt,sale.item,sale.spread,sale.bought)
      },
      read(){
        let draws=0,triangles=0
        hall.traverseVisible(o=>{
          if(o instanceof T.Mesh){
            draws++
            triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
          }
        })
        return {door:hall.position.toArray(),yaw:hall.rotation.y,local:visitor.toArray(),inside,
          loaded:!!room,draws,triangles,...sale.read()}
      },
    }
  },
} satisfies Feature
