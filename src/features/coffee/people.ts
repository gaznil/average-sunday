import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {attribute,mix,positionGeometry,vec3} from 'three/tsl'
import {MeshoptSimplifier} from 'meshoptimizer/simplifier'
import type {Game} from '../../core/feature'
import {solidsOf} from '../../people/solid'
import {actor} from '../hotel/people'

// Shared bind-pose cloth. Stitching it to the head keeps it in the waiter's draw.
function turban(){
  const band=new T.LatheGeometry([[.081,1.709],[.106,1.718],[.11,1.788],[.097,1.829],[0,1.85]]
    .map(([x,y])=>new T.Vector2(x,y)),16).scale(1,1,1.19).translate(0,0,.019)
  const tail=new T.BoxGeometry(.076,.17,.029).rotateX(.23).translate(.023,1.678,-.114)
  const fan=new T.PlaneGeometry(1,1,22,1),p=fan.attributes.position
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)*1.64,r=p.getY(i)>0?.233:.024
    p.setXYZ(i,r*Math.sin(a),1.748+r*Math.cos(a),.142-r*.24+(i%23%2?.011:-.006))
  }
  fan.computeVertexNormals()
  const g=mergeGeometries([band,tail,fan])
  const n=g.attributes.position.count
  const colour=new Float32Array(n*3),weights=new Float32Array(n*4)
  for(let i=0;i<n;i++){
    const v=i<n-p.count?.92:(i-n+p.count)%23%2?1:.45
    colour.set([v,v,v*.97],i*3)
    weights[i*4]=1
  }
  g.setAttribute('colour',new T.BufferAttribute(colour,3))
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  g.setAttribute('role',new T.BufferAttribute(new Float32Array(n*3),3))
  g.setAttribute('sewn',new T.BufferAttribute(new Float32Array(n).fill(1),1))
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2).fill(.032),2))
  return g
}

export function people(game:Game,hall:T.Group){
  const entries=game.people.entries.map(e=>({...e,actor:{...e.actor,geometries:{...e.actor.geometries,mid:e.actor.geometries.low}}}))
  const clothHat=turban()
  const idle=entries[0].actor.clips.find(c=>c.name==='idle_breathe')!
  function person(x:number,z:number,yaw:number,friend:boolean,shirt?:string){
    // Both guests wear trousers. Use their rigs for the two waiters too.
    const a=actor(entries,false,friend)
    const {skin,root}=a,g=skin.geometry
    const {position,uv}=g.attributes
    const [indices]=MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(g.index!.array),
      position.array as Float32Array,3,uv.array as Float32Array,2,[.3,.3],null,3*1440,.2,['Permissive'])
    g.setIndex(new T.Uint32BufferAttribute(indices,1))
    skin.name=shirt?'Coffee guest':'Coffee waiter'
    skin.userData.shirt.set(shirt??'#fffef8')
    root.position.set(x,root.position.y,z)
    root.rotation.y=yaw
    if(!shirt){
      const head=skin.skeleton.bones.indexOf(a.bone('Head'))
      const ids=new Uint16Array(clothHat.attributes.position.count*4)
      for(let i=0;i<ids.length;i+=4)ids[i]=head
      clothHat.setAttribute('skinIndex',new T.BufferAttribute(ids,4))
      skin.geometry=mergeGeometries([g,clothHat])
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
  const guests=[person(-.82,-6.24,.24,false,'#408b88'),person(2.57,-2.76,0,true,'#bc824f'),
    person(3.35,-6.24,-.29,false,'#984550')]
  return (t:number,visitor:T.Vector3)=>{
    for(const [i,a] of staff.entries()){
      const {x,z}=a.root.position
      const yaw=Math.atan2(visitor.x-x,visitor.z-z)-a.root.rotation.y
      a.look(T.MathUtils.clamp(yaw,-.68,.68),.09+.05*Math.sin(t+i),t+i)
    }
    guests.forEach((a,i)=>a.look(.31+.3*Math.sin(t*.73+i),.17+.09*Math.cos(t+i),t+i*.76))
  }
}
