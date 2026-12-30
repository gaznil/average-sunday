import * as T from 'three/webgpu'
import {positionGeometry,attribute,vec3,vec4,mix,normalWorldGeometry,output} from 'three/tsl'
import type {Game} from '../../core/feature'
import {solveLimb} from '../../people/feet'
import {solidsOf} from '../../people/solid'
import {reach} from '../../world/traffic/rider'
import {guestX,guestZ,makerX,makerZ,seat,top,type Kit} from './kit'
import {haircut,shortSleeves} from './guest'
import {glass,mug} from './props'

const V=T.Vector3,Q=T.Quaternion
const {smoothstep,lerp,clamp}=T.MathUtils
const point=new V(),other=new V(),parent=new Q(),turn=new Q()
type Crowd=Game['people']['entries']
type Side='L'|'R'

// Keep the bones in room space outside the scene. Only the skins enter the draw list.
// The street actors already own the garment geometry, the atlas and the shader.
export function actor(entries:Crowd,standing:boolean,friend=false){
  const source=entries.find(({person:{routine:r}})=>standing?r.garment==='white'&&r.folded:r.body===(friend?1:2)&&!r.garment)!
  const {actor:a}=source,root=a.root.clone()
  root.visible=true
  const bones=a.skeleton.bones.map(b=>root.getObjectByName(b.name) as T.Bone)
  let body=a.geometries.mid.clone()
  // Accessories are appended after the street clothes. This guest leaves his phone outside.
  if(!standing){
    const index=body.index!,sewn=body.attributes.sewn
    const end=index.array.findIndex(i=>sewn.getX(i)>0)
    if(end>=0)body.setIndex(Array.from(index.array.slice(0,end)))
  }
  const cloth=(a.mesh.material as T.MeshStandardNodeMaterial).clone()
  const local=positionGeometry,role=attribute('role','vec3')
  if(!standing){
    shortSleeves(body,bones)
    if(!friend)body=haircut(body,bones)
  }else{
    const {skinIndex,skinWeight,role}=body.attributes
    for(let i=0;i<skinIndex.count;i++){
      let arm=0
      for(let j=0;j<4;j++)if(/Forearm|Hand|Finger/.test(bones[skinIndex.getComponent(i,j)].name))arm+=skinWeight.getComponent(i,j)
      if(arm>.35)role.setX(i,1+arm)
    }
  }
  if(!standing)cloth.side=T.DoubleSide
  cloth.roughness=1
  cloth.envMapIntensity=.52
  const exposed=role.x.smoothstep(1.22,1.44)
  const fabric=role.z.mul(local.y.smoothstep(.86,.94)).mul(exposed.oneMinus())
  // Intersecting dyed and undyed threads, in the shirt's bind coordinates.
  const warp=local.x.add(local.z.mul(.31)).mul(88).sin()
  const weft=local.y.mul(94).sin()
  const checks=warp.smoothstep(.7,.91).add(weft.smoothstep(.71,.92)).mul(.30)
  const stripes=warp.add(.84).abs().smoothstep(.04,.14).oneMinus().add(weft.add(.84).abs().smoothstep(.04,.14).oneMinus())
  const shirt=standing||friend?vec3(1):vec3(1).sub(checks.mul(fabric)).add(stripes.mul(.32).mul(fabric))
  const raw=cloth.colorNode as T.Node<'vec3'>
  const wrist=standing?vec3(.151,.061,.032):vec3(.132,.054,.029)
  const base=mix(raw,wrist,exposed)
    .mul(mix(vec3(.18,.21,.26),vec3(1),local.y.smoothstep(.14,.2)))
    .mul(mix(vec3(.18,.21,.28),vec3(1),local.y.smoothstep(.87,.93).max(exposed).max(attribute('sewn','float').min(1))))
  // Keep the maker's short hair dark even where his original scalp texture catches the sun.
  const hairline=role.y.mul(local.y.smoothstep(1.723,1.759)).mul(standing?.85:0)
  const temple=local.x.abs().mul(.29).add(local.y).smoothstep(1.755,1.78)
  const tinted=base.mul(hairline.oneMinus()).mul(friend?vec3(1).sub(temple.mul(role.y).mul(.935)):vec3(1))
  const diffuse=standing?vec3(1):vec3(1).sub(exposed.mul(.78))
  cloth.colorNode=tinted.mul(shirt).mul(diffuse).mul(standing?vec3(.59,.53,.46):vec3(.64,.68,.72))
  cloth.emissiveNode=tinted.mul(shirt).mul(standing?.06:exposed.mul(.45).add(.18))
  if(!standing){
    // Both sides of the old folded cuff now lie on one arm. Shade them from
    // the same radial normal so the inside seam cannot flash as the elbow bends.
    const lit=output as T.Node<'vec4'>
    const sideLight=normalWorldGeometry.dot(vec3(-.68,.6,.41)).mul(.36).add(.84)
    const arm=exposed.mul(local.x.abs().smoothstep(.32,.39)).mul(local.x.abs().smoothstep(.51,.595).oneMinus())
    cloth.outputNode=vec4(mix(lit.rgb,wrist.mul(sideLight),arm),lit.a)
  }
  const skin=new T.SkinnedMesh(body,cloth)
  skin.bind(new T.Skeleton(bones,a.skeleton.boneInverses),new T.Matrix4())
  skin.bindMode=T.DetachedBindMode
  skin.frustumCulled=false
  skin.name=standing?'Tea maker':friend?'Bench friend':'Window guest'
  skin.userData={...a.mesh.userData,skin:new T.Color(standing?'#603e31':friend?'#5e3824':'#663f2d'),
    shirt:new T.Color(standing?'#fff6e6':friend?'#b39665':'#69999b'),hair:new T.Color('#211715')}
  const mixer=new T.AnimationMixer(root)
  mixer.clipAction(T.AnimationClip.findByName(a.clips,standing?'idle_breathe':'sit_chair_idle')!).play()
  mixer.setTime(.6)
  root.position.set(standing?makerX:friend?.354:guestX,0,standing?makerZ:guestZ)
  root.updateMatrixWorld(true)
  const bone=(name:string)=>skin.skeleton.getBoneByName('Bip01_'+name)!
  // Fit the occupied part of the seat, then plant each shoe using its actual lowest vertex.
  const vertices=skin.geometry.index!.array
  function low(side:number){
    let y=Infinity
    for(let i=0;i<vertices.length;i++){
      skin.getVertexPosition(vertices[i],point)
      if(side ? (point.x-root.position.x)*side>0 : Math.abs(point.z-guestZ)<.14&&point.y>.32)y=Math.min(y,point.y)
    }
    return y
  }
  root.position.y+=standing?.006-Math.min(low(1),low(-1)):seat+(friend?0:.013)-low(0)
  root.updateMatrixWorld(true)
  for(const side of ['L','R']){
    const ankle=bone(side+'_Foot'),dy=.006-low(side==='L'?1:-1)
    ankle.getWorldPosition(point)
    point.y+=dy
    solveLimb(ankle,point,1)
    root.updateMatrixWorld(true)
  }
  const feet=[low(-1)-.006,low(1)-.006],bench=standing?0:low(0)-seat
  const head=bone('Head'),headRest=head.quaternion.clone()
  const mouth=bone('LMouthBottom'),mouth2=bone('RMouthBottom')
  const lids=['L','R'].map(side=>{
    const lid=bone(side+'EyeBlinkTop')
    const down=bone(side+'EyeBlinkBottom').getWorldPosition(new V())
    return {lid,open:lid.position.clone(),closed:lid.parent!.worldToLocal(down)}
  })
  function look(yaw:number,pitch:number,t:number){
    const blink=Math.max(0,1-Math.abs((t%(standing?3.72:4.51))-1.28)*9)
    for(let i=0;i<lids.length;i++)lids[i].lid.position.lerpVectors(lids[i].open,lids[i].closed,blink)
    head.parent!.getWorldQuaternion(parent)
    head.quaternion.copy(headRest).premultiply(parent)
      .premultiply(turn.setFromAxisAngle(point.set(1,0,0),pitch))
      .premultiply(turn.setFromAxisAngle(point.set(0,1,0),yaw)).premultiply(parent.invert())
    head.updateMatrixWorld(true)
  }
  return {root,skin,bone,feet,bench,look,mouth,mouth2}
}
type Actor=ReturnType<typeof actor>

// Align the palm to the cylinder once. Wrap each phalanx tangent to the vessel,
// with the thumb opposing the fingers on the far side of the hand.
function grip(a:Actor,side:Side,cup:T.Group,r:number){
  const {bone,root}=a,hand=bone(side+'_Hand'),sign=side==='R'?-1:1
  const fore=bone(side+'_Forearm'),upper=bone(side+'_UpperArm')
  const foreRest=fore.position.clone(),wristRest=hand.position.clone()
  const upperRest=upper.quaternion.clone(),foreQ=fore.quaternion.clone()
  const finger=(i:number,j=0)=>bone(side+'_Finger'+i+(j||''))
  const center=new V()
  for(let i=1;i<=4;i++)center.add(finger(i).position)
  center.multiplyScalar(.25)
  const z=center.clone().normalize(),y=finger(1).position.clone().sub(finger(4).position)
  y.addScaledVector(z,-y.dot(z)).normalize()
  const palm=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z),y,z)).invert()
  const offset=new V(sign*(r+.006),0,.009).sub(center.applyQuaternion(palm).multiplyScalar(root.scale.x))
  hand.quaternion.copy(palm).premultiply(hand.parent!.getWorldQuaternion(parent).invert())
  hand.updateMatrixWorld(true)
  for(let i=0;i<=4;i++)for(let j=0;j<3;j++){
    const f=finger(i,j)
    f.parent!.getWorldQuaternion(parent)
    const along=(j<2?finger(i,j+1):f).position.clone().normalize().applyQuaternion(f.quaternion).applyQuaternion(parent)
    const angle=[.56,1.24,2.06][j]
    const toward=i?new V(-sign*Math.sin(angle),-.08,Math.cos(angle)):
      new V(-sign*[.83,1,.57][j],[.35,0,-.27][j],[-.27,.4,1][j])
    f.quaternion.premultiply(parent).premultiply(turn.setFromUnitVectors(along,toward.normalize())).premultiply(parent.invert())
    f.updateMatrixWorld(true)
  }
  const knuckle=finger(2)
  function update(){
    upper.quaternion.copy(upperRest);fore.quaternion.copy(foreQ)
    fore.position.copy(foreRest);hand.position.copy(wristRest)
    root.updateMatrixWorld(true)
    reach(root,side,point.copy(offset).applyQuaternion(cup.quaternion).add(cup.position))
    hand.quaternion.copy(cup.quaternion).multiply(palm).premultiply(hand.parent!.getWorldQuaternion(parent).invert())
    hand.updateMatrixWorld(true)
    knuckle.getWorldPosition(point).sub(cup.position).applyQuaternion(turn.copy(cup.quaternion).invert())
    const radial=Math.hypot(point.x,point.z)-r
    return Math.hypot(radial,Math.max(0,Math.abs(point.y)-.053))
  }
  return update
}

export function people(entries:Crowd,group:T.Group,make:()=>Kit,world?:object){
  const guest=actor(entries,false),maker=actor(entries,true),friend=actor(entries,false,true)
  const tumbler=make(),jug=make(),towel=make()
  glass(tumbler,0,-.058,0,true);mug(jug)
  const cup=tumbler.build(),high=jug.build(),low=high.clone()
  const drink=grip(guest,'R',cup,.033),pour=grip(maker,'R',high,.046),catchTea=grip(maker,'L',low,.046)
  const stream=new T.Mesh(new T.CylinderGeometry(.0068,.0045,1,7),new T.MeshBasicMaterial({color:'#c69870'}))
  const axis=new V(0,1,0),lip=new V(),end=new V()
  const shoulder=maker.bone('L_UpperArm').getWorldPosition(new V())
  for(let i=0;i<15;i++){
    const x=shoulder.x-.14+i*.008,z=shoulder.z+.017+.006*Math.cos(i*1.29)
    towel.pipe([[x,1.14,z-.143],[x,1.373,z-.099],[x,1.412,z],[x,1.36,z+.123],[x-.023,1.135,z+.179],[x-.018,1.08+Math.sin(i)*.011,z+.186]],
      .009,i%5===1?'#fff0be':'#98352a','plain',14)
  }
  group.add(guest.skin,friend.skin,maker.skin,cup,high,low,stream,towel.build())
  if(world){
    group.updateMatrixWorld()
    for(const a of [guest,friend,maker])
      solidsOf(world)?.add(a.skin.name,a.root.getWorldPosition(new V()).applyMatrix4(group.matrixWorld))
  }
  const stats={feet:[...guest.feet,...maker.feet,...friend.feet],bench:Math.max(Math.abs(guest.bench),Math.abs(friend.bench)),guest:0,pour:0,catch:0,sip:0,tilt:0,pull:0,glassBase:0,gaze:0}
  let gaze=0,pourClock=0
  const update=(t:number,dt:number,visitor:T.Vector3,service:number,ordering:boolean)=>{
    const phase=t%9,drinkAt=smoothstep(phase,1,2.53)*(1-smoothstep(phase,3.55,5.14))
    const tilt=smoothstep(phase,2.42,3.18)*(1-smoothstep(phase,3.42,3.95))
    const looking=visitor.z>guestZ&&visitor.z<2.8&&Math.abs(visitor.x)<1.75
    gaze=T.MathUtils.damp(gaze,looking?clamp(Math.atan2(visitor.x-guestX,visitor.z-guestZ),-1.13,1.13):.29+.53*Math.sin(t*.81),4,dt)
    friend.look(-.58-.48*Math.sin(t*.68),.12+.079*Math.sin(t*1.6),t+1.37)
    guest.look(gaze*(1-drinkAt),.095+.036*Math.sin(t*2)-.21*tilt-(looking?.164:0)*(1-drinkAt),t)
    guest.mouth.getWorldPosition(lip).lerp(guest.mouth2.getWorldPosition(other),.5)
    cup.rotation.x=-.65*tilt
    lip.sub(point.set(0,.057,-.035).applyQuaternion(cup.quaternion))
    cup.position.set(guestX-.167,top+.058,guestZ+.372).lerp(lip,drinkAt)
    cup.position.z+=.093*Math.sin(drinkAt*Math.PI)
    cup.position.y+=.044*Math.sin(drinkAt*Math.PI)
    stats.guest=drink()
    stats.gaze=gaze;stats.sip=drinkAt;stats.tilt=tilt;stats.glassBase=cup.position.y-.058-top
    // Use the order clock for the pull and finish that cycle before resuming the idle loop.
    if(service>=0)pourClock=service*5.76
    else if(!ordering||pourClock<5.7)pourClock=(pourClock+dt)%7.4
    const p=pourClock,lift=smoothstep(p,.4,1.65)*(1-smoothstep(p,3.05,4.27))
    const tip=smoothstep(p,1.34,1.82)*(1-smoothstep(p,2.85,3.5))
    maker.look(.14*Math.sin(t*1.35)-.18*lift,.26-.09*lift+.06*Math.sin(t*2),t)
    low.position.set(makerX+.156-.164*lift,1.031+.035*lift,makerZ+.362)
    high.position.set(makerX-.197+.047*lift,1.061+.565*lift,makerZ+.36)
    high.rotation.set(0,.56,-1.31*tip,'ZXY')
    low.rotation.y=-.61
    stats.pour=pour();stats.catch=catchTea();stats.pull=tip
    lip.set(.045,.053,0).applyQuaternion(high.quaternion).add(high.position)
    end.copy(low.position);end.y+=.035
    stream.visible=tip>.53
    stream.position.copy(lip).lerp(end,.5)
    stream.scale.y=lip.distanceTo(end)
    stream.quaternion.setFromUnitVectors(axis,point.subVectors(lip,end).normalize())
    stream.scale.x=stream.scale.z=lerp(.1,1,smoothstep(tip,.53,.86))
  }
  return {update,stats}
}
