import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {MeshoptSimplifier} from 'meshoptimizer/simplifier'
import {servingHand} from '../hotel/served'
import {top,type Kit} from '../hotel/kit'
import type {OrderMachine} from '../hotel/order'
import {cup} from './room'

export function meal(make:()=>Kit){
  const group=new T.Group()
  let elapsed=1
  const dishes=[0,1,2].map(i=>{
    const k=make()
    if(i){
      k.turn([0,0,0],[[0,0],[.135,.005],[.16,.021],[.155,.024],[.132,.01],[0,.01]],'#b8c4ca','plain',20)
      k.can([0,.011,-.09],.034,.008,i===1?'#ac2344':'#da8838','plain',.036,14)
      for(let j=0;j<4;j++){
        const x=(j-1.5)*.052
        if(i===1)k.add(new T.SphereGeometry(1,8,5).scale(.029,.018,.055).translate(x,.028,.018),'#bd6934')
        else k.add(new T.CylinderGeometry(.038,.036,.052,12,1,true).rotateZ(Math.PI/2).translate(x,.049,.019),j%2?'#de9d49':'#ffc373')
      }
    }else{
      cup(k,0,0,0,36)
      k.turn([0,0,0],[[.036,.061],[0,.061]],'#4d2412','plain',36)
      k.turn([0,0,0],[[.039,.063],[.036,.061]],'#bd8c58','plain',36)
    }
    const mesh=k.build().children[0] as T.Mesh
    group.add(mesh)
    return mesh
  })
  const ware=make()
  ware.turn([0,0,0],[[0,0],[.068,.001],[.089,.014],[.086,.017],[.051,.006],[0,.006]],'#fff5d7','plain',18)
  ware.can([0,.006,0],.037,.001,'#90765f','plain',.038,16)
  const saucer=ware.build()
  group.add(saucer)
  // The tea shop's grip, reduced once and drawn in the same batch as the cup.
  const hand=(servingHand(make()).children[0] as T.Mesh).geometry
  hand.scale(1.16,.84,1.22).translate(-.005,-.018,0)
  const positions=hand.attributes.position.array as Float32Array
  // Keep the finger pads outside the taper, including the blended knuckle edges.
  for(let i=0;i<positions.length;i+=3){
    const radius=Math.hypot(positions[i],positions[i+2])
    const clearance=.037+.19*Math.max(0,positions[i+1])
    if(radius<clearance){
      positions[i]*=clearance/radius
      positions[i+2]*=clearance/radius
    }
  }
  const remap=MeshoptSimplifier.generatePositionRemap(positions,3)
  const [indices]=MeshoptSimplifier.simplify(remap,positions,3,360*3,.2,['Permissive'])
  hand.setIndex(new T.Uint32BufferAttribute(indices,1))
  const mug=dishes[0],end=mug.geometry.attributes.position.count
  mug.geometry=mergeGeometries([mug.geometry,hand.toNonIndexed()])
  const liquid=mug.geometry.attributes.position
  const {normal,color}=mug.geometry.attributes
  for(let i=0;i<end;i++){
    const shade=.8-.31*normal.getX(i)+.12*normal.getZ(i)+2*liquid.getY(i)
    color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
  }
  const full=liquid.clone()
  return {group,sip(){elapsed=0},update(dt:number,item:number,m:OrderMachine,x:number){
    group.visible=m.served||m.waitProgress>.74
    if(!group.visible)return
    dishes.forEach((d,i)=>d.visible=i===item)
    const arrive=1-T.MathUtils.smoothstep(m.waitProgress,.74,1)
    elapsed=Math.min(1,elapsed+dt/.69)
    const lift=item?0:Math.sin(elapsed*Math.PI)**2
    group.position.set(x-.52*arrive,top+.001+.16*arrive,-5.51)
    saucer.visible=!item
    if(item){
      const g=dishes[item].geometry
      g.setDrawRange(0,g.attributes.position.count-m.bitesTaken*(item===1?192:72))
    }else{
      mug.position.set(0,.007+.327*lift,.42*lift)
      mug.rotation.x=.66*lift
      const out=1-T.MathUtils.smoothstep(lift,0,.25)
      mug.geometry.setDrawRange(0,out===1?end:liquid.count)
      const radius=.89+.11*m.glassLevel
      for(let i=end-3*144;i<end;i++)
        liquid.setXYZ(i,full.getX(i)*radius,full.getY(i)-.04*(1-m.glassLevel),full.getZ(i)*radius)
      if(out<1)for(let i=end;i<liquid.count;i++)liquid.setXYZ(i,full.getX(i)-.4*out,full.getY(i)-.13*out,full.getZ(i)+.41*out)
      liquid.needsUpdate=true
    }
  }}
}
