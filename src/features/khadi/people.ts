import * as T from 'three/webgpu'
import {attribute,positionGeometry} from 'three/tsl'
import {MeshoptSimplifier} from 'meshoptimizer/simplifier'
import type {Game} from '../../core/feature'
import {solidsOf} from '../../people/solid'
import {reach} from '../../world/traffic/rider'

// Reuse the street rigs, skins and clips. Only the pose and shirt belong to the shop.
export function staff(game:Game,room:T.Group){
  function person(manager:boolean){
    const {actor:a}=game.people.entries.find(({person:{routine:r}})=>r.body===(manager?1:2)&&!r.garment)!
    const root=a.root.clone(),g=a.geometries.low.clone()
    const bones=a.skeleton.bones.map(b=>root.getObjectByName(b.name) as T.Bone)
    const {position,uv,sewn}=g.attributes
    const end=g.index!.array.findIndex(i=>sewn.getX(i)>0)
    const original=g.index!.array.slice(0,end<0?undefined:end)
    const [indices]=MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(original),
      position.array as Float32Array,3,uv.array as Float32Array,2,[.3,.3],null,3*2100,.2,['Permissive'])
    g.setIndex(new T.Uint32BufferAttribute(indices,1))
    const material=(a.mesh.material as T.MeshStandardNodeMaterial).clone()
    material.fog=false
    material.emissiveNode=(material.colorNode as T.Node<'vec3'>).mul(manager?.25:.58)
    if(manager){
      const stripe=positionGeometry.x.mul(173).sin().smoothstep(.45,.75).mul(attribute('role','vec3').z)
      material.colorNode=(material.colorNode as T.Node<'vec3'>).mul(stripe.mul(1.15).add(1))
    }
    const skin=new T.SkinnedMesh(g,material)
    skin.userData={...a.mesh.userData,shirt:new T.Color(manager?'#895237':'#397975')}
    skin.bind(new T.Skeleton(bones,a.skeleton.boneInverses),new T.Matrix4())
    skin.bindMode=T.DetachedBindMode
    skin.frustumCulled=false
    skin.name=manager?'Manager':'Cloth seller'
    const mixer=new T.AnimationMixer(root)
    mixer.clipAction(T.AnimationClip.findByName(a.clips,manager?'sit_chair_idle':'idle_breathe')!).play()
    root.position.set(manager?-3.34:0,0,manager?-4.55:-10.54)
    root.rotation.y=manager?Math.PI/2:0
    mixer.setTime(.6)
    root.updateMatrixWorld(true)
    const p=new T.Vector3()
    let low=Infinity
    for(const i of indices)low=Math.min(low,skin.getVertexPosition(i,p).y)
    root.position.y+=.01-low
    root.updateMatrixWorld(true)
    room.updateMatrixWorld(true)
    room.add(skin)
    solidsOf(game.world)?.add(skin.name, room.localToWorld(root.position.clone()))
    return {root,mixer}
  }
  const manager=person(true),seller=person(false),hand=new T.Vector3()
  return (dt:number,spread:number)=>{
    for(const {root,mixer} of [manager,seller]){
      mixer.update(dt)
      root.updateMatrixWorld(true)
    }
    if(spread>=0)for(const side of ['L','R'] as const){
      const x=(side==='L'?1:-1)*(.14+.34*spread)
      reach(seller.root,side,hand.set(x,1.01+.15*Math.sin(spread*Math.PI),-10.13))
    }
  }
}
