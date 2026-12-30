import * as T from 'three/webgpu'
import {attribute,mix,positionGeometry,vec3} from 'three/tsl'
import {MeshoptSimplifier} from 'meshoptimizer/simplifier'
import type {Game} from '../../core/feature'
import {solidsOf} from '../../people/solid'
import {actor} from '../hotel/people'

export function people(game:Game,hall:T.Group){
  const entries=game.people.entries.map(e=>({...e,actor:{...e.actor,geometries:{...e.actor.geometries,mid:e.actor.geometries.low}}}))
  const idle=entries[0].actor.clips.find(c=>c.name==='idle_breathe')!
  function person(x:number,z:number,yaw:number,friend:boolean,shirt?:string){
    // Both guests wear trousers. Use their rigs for the two bareheaded waiters too.
    const a=actor(entries,false,friend)
    const {skin,root}=a,g=skin.geometry
    const {position,uv}=g.attributes
    const [indices]=MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(g.index!.array),
      position.array as Float32Array,3,uv.array as Float32Array,2,[.3,.3],null,3*1590,.2,['Permissive'])
    g.setIndex(new T.Uint32BufferAttribute(indices,1))
    skin.name=shirt?'Coffee guest':'Coffee waiter'
    skin.userData.shirt.set(shirt??'#fffef8')
    root.position.set(x,root.position.y,z)
    root.rotation.y=yaw
    if(!shirt){
      const mixer=new T.AnimationMixer(root)
      mixer.clipAction(idle).play()
      mixer.setTime(friend?.7:1.8)
      root.updateMatrixWorld(true)
      const p=new T.Vector3()
      let low=Infinity
      for(const i of indices)low=Math.min(low,skin.getVertexPosition(i,p).y)
      root.position.y+=.006-low
      const cloth=skin.material as T.MeshStandardNodeMaterial
      const y=positionGeometry.y,role=attribute('role','vec3')
      const trousers=y.smoothstep(.09,.14).mul(y.smoothstep(.94,.99).oneMinus())
      const cuff=y.smoothstep(1.15,1.22).mul(y.smoothstep(1.3,1.4).oneMinus())
      const white=trousers.max(role.z.mul(role.x.smoothstep(1.12,1.4).oneMinus())).max(cuff).mul(role.y.oneMinus())
      cloth.colorNode=mix(cloth.colorNode as T.Node<'vec3'>,vec3(.69,.67,.61),white)
      cloth.emissiveNode=mix(cloth.emissiveNode as T.Node<'vec3'>,vec3(.17,.16,.155),white)
    }
    root.updateMatrixWorld(true)
    hall.add(skin)
    solidsOf(game.world)?.add(skin.name,hall.localToWorld(new T.Vector3(x,0,z)))
    return a
  }
  const staff=[person(.72,-8.94,0,true),person(3.53,-3.88,-1.29,false)]
  const guests=[person(-.82,-2.76,0,false,'#408b88'),person(2.57,-2.76,0,true,'#bc824f'),
    person(3.35,-1.52,Math.PI,false,'#984550')]
  return (t:number,visitor:T.Vector3)=>{
    for(const [i,a] of staff.entries()){
      const {x,z}=a.root.position
      const yaw=Math.atan2(visitor.x-x,visitor.z-z)-a.root.rotation.y
      a.look(T.MathUtils.clamp(yaw,-.68,.68),.09+.05*Math.sin(t+i),t+i)
    }
    guests.forEach((a,i)=>a.look(.31+.3*Math.sin(t*.73+i),.17+.09*Math.cos(t+i),t+i*.76))
  }
}
