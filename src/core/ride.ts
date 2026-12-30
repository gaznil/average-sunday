// The scooters anybody may take: riding, getting on and off, and never getting stuck.
import {sense} from './settings'
import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Context} from './types'
import type {Floor} from './world'
import type {Chase} from './chase'
import type {Actor,Rig} from './body'
import {EDGE,type Controls,type Walker} from './player'
import {contact,prepare} from '../world/street/kit'
import {surfaceAt} from '../world/street/geo'
import {onWay,reachable} from '../world/maidan/area'
import {ANKLES,AXIS,AXLE,BASE,DIAL,EYE,GRIPS,HEADSET,HIPS,LAMPS} from '../world/street/scooterSpec'
import {relaxArms} from '../world/traffic/rider'
import {scooterParts} from '../world/street/vehicles'
import {freeScooters} from '../world/street/placements'
import {fineScooter,LEAN_BACK,scooterPrint,swing} from '../world/street/scooterFine'
import {NOT_MIRRORED,SHADOW_ONLY} from '../look/light'
import {attribute,float,hash,mix,positionGeometry,smoothstep,step as edge,texture,uv,vec3,vec4,vertexColor} from 'three/tsl'
import {rearView} from '../look/mirror'
import type {createSpray} from '../look/spray'
import type {SurfaceName} from './types'
import {dress,helmet,lights,OWN,type Traffic} from '../world/traffic'
import {cue} from '../audio'
import {learn} from './settings'
import type {Point,Pose} from '../online/protocol'

/** 70 km/h, as a real 110 cc scooter does on a clear road. */
export const TOP=19.5
const GAS=5.2,BRAKE=8.5,BACK=1.2
/** Distance between the axles, and from the middle to the rear one. */
const REAR=-AXLE.rear
/** Sideways pull a rider dares, m/s2. */
const GRIP=5.8
/** Going up a kerb costs this much pace, once, and never takes it below a walking pace. */
const KERB=2.4,EDGE_COST=3
const HALF={x:.29,y:.46,z:.92},MIDDLE=.8
/** How a vehicle drives: half its size for touching things, axles, and what the engine and the bar can do. Without one it is a scooter. */
export interface Shape {
  half:{x:number,y:number,z:number}
  /** Between the axles, and from the middle to the rear one (negative). */
  base:number;rear:number
  top:number;gas:number;brake:number;reverse:number
  /** The most the front wheels turn, radians, and the sideways pull it dares, m/s2. */
  lock:number;grip:number
  /** How far the tail comes round with the handbrake, radians. */
  slide:number
}
export const SCOOTER:Shape={half:HALF,base:BASE,rear:REAR,top:TOP,gas:GAS,brake:BRAKE,reverse:BACK,lock:.62,grip:GRIP,slide:.38}
const REACH=1.5
export interface Bystander {x:number,z:number,gesture?:{fall:number},routine?:{child?:boolean,crossing?:boolean}}
/** Faster than this, a vehicle knocks an adult over. Slower, it stops in front of him. Children and the family on the crossing are never hit. */
export const KNOCK=2.2
const hittable=(p:Bystander)=>!!p.gesture&&!p.routine?.child&&!p.routine?.crossing
/** How much of a lean the rider's head takes back. */
const LEVEL=.65
const SEAT=new T.Vector3(...HIPS)
/** Behind the rider: further back, a little higher, feet on the pegs. */
const PILLION=new T.Vector3(0,HIPS[1]+.035,HIPS[2]-.36),PEGS:[number,number,number][]=[[.2,.4,-.36],[-.2,.4,-.36]]
/** How far the rider looks down on the road, and how wide. */
const DOWN=.2,WIDE=66
/** What may hold a rider who opens the throttle, in words. */
const WHY={person:'Somebody is in front · H to honk',vehicle:'Blocked by traffic · S to back up',wall:'Something is in the way · S to back up',edge:'The road is closed here · turn round'}
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

export interface Scooter {
  x:number,y:number,z:number,yaw:number
  v:number,steer:number,lean:number,pitch:number
  /** How far the wheels have turned. */
  spin:number,rearSpin:number
  home:{x:number,y:number,z:number,yaw:number}
  body:R.Collider
  /** Seconds since somebody left it, and whether it stands where the next rider could not get out. */
  left:number
  boxed:boolean
  shape?:Shape
  /** Seconds until the next crash can be heard. */
  quiet?:number
  /** Height under the leading wheel last time, to find an edge. */
  lead?:number
  /** How far the nose points away from where it goes, radians, while the rear wheels slide. */
  slip?:number
}
export type Phase='foot'|'on'|'riding'|'off'

export function createRide(ctx:Context,world:R.World,floor:Floor,loose:Set<number>,me:Walker,actor:Actor,input:Controls,view:Chase,
  traffic:Traffic,people:readonly Bystander[],spray:ReturnType<typeof createSpray>){
  const {scene,look}=ctx
  const taken=new Set<Scooter>(),hidden=new Set<Scooter>()
  let request:((index:number)=>void)|null=null,seat=0
  const scooters:Scooter[]=freeScooters.map(({x,y=0,z,yaw})=>{
    const body=world.createCollider(R.ColliderDesc.cuboid(HALF.x,HALF.y,HALF.z))
    loose.add(body.handle)
    const home={x,y,z,yaw:wrap(yaw)}
    return {...home,v:0,steer:.25,lean:.08,pitch:0,spin:0,rearSpin:0,home,body,left:0,boxed:false}
  })
  const kcc=world.createCharacterController(.02)
  const extraPeople:(()=>Iterable<Bystander>)[]=[]
  function* allPeople():Iterable<Bystander>{yield* people;for(const read of extraPeople) yield* read()}
  const quat=(yaw:number)=>({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
  function settle(s:Scooter){
    s.body.setTranslation({x:s.x,y:s.y+MIDDLE,z:s.z})
    s.body.setRotation(quat(s.yaw))
  }
  scooters.forEach(settle)

  // ---- Drawing: a body and a turning front, for all scooters at once.
  const fine=fineScooter(),COLOUR=[.78,.27,.008]
  /** Paint, rubber and bright metal in one mesh. The second number of each corner says which: 1 takes the scooter's colour, 2 is metal. */
  const made=(parts:Map<SurfaceName,T.BufferGeometry>,metal:T.BufferGeometry,count:number)=>{
    const list=[...parts].map(([name,part])=>{
      const g=dress(name,part,name==='paint'?OWN:1),coat=g.getAttribute('uv')
      if(name==='paint') for(let i=0;i<coat.count;i++) coat.setX(i,.16)
      return g
    })
    const bright=dress('wallWhite',metal,1),coat=bright.getAttribute('uv')
    for(let i=0;i<coat.count;i++) coat.setXY(i,.2,2)
    const g=mergeGeometries([...list,bright])
    // Mango yellow: nothing else on the road has this colour.
    g.setAttribute('own',new T.InstancedBufferAttribute(new Float32Array(Array.from({length:count},()=>COLOUR).flat()),3))
    return g
  }
  const coat=new T.MeshStandardNodeMaterial()
  {
    // deno-lint-ignore no-explicit-any
    const base:any=vertexColor(),own:any=attribute('own','vec3'),kind:any=uv(),metal:any=edge(1.5,kind.y)
    const mud:any=smoothstep(.42,.12,(positionGeometry as any).y).mul(.22)
    coat.colorNode=vec4(mix(base.rgb.mul(mix(vec3(1),own,kind.y.min(1).sub(metal))),vec3(.06,.045,.032),mud),1)
    // Beads of rain on the paint, and fine scratches in the shine.
    const cell:any=(positionGeometry as any).mul(95),bead:any=(hash as any)(cell.floor().dot(vec3(1,57,113)).add(9000)),spot:any=cell.fract().sub(.5).length()
    const drop:any=edge(.86,bead).mul(smoothstep(.4,.25,spot)).mul(kind.y.min(1).sub(metal))
    coat.roughnessNode=mix(mix(kind.x,float(.03),drop),float(.85),mud)
    coat.emissiveNode=(vec3 as any)(.05,.055,.065).mul(drop).mul(smoothstep(.3,.05,spot))
    coat.metalnessNode=metal
  }
  const paper=new T.MeshStandardNodeMaterial(),print=scooterPrint()
  {
    const ink:any=texture(print)
    paper.colorNode=ink;paper.roughnessNode=float(.45)
    // The dial is lit from behind, the number plate is not.
    paper.emissiveNode=ink.rgb.mul(edge((uv() as any).x,float(.5)).mul(.75))
  }
  const red=new T.MeshBasicNodeMaterial({color:0xff4422})
  const group=new T.Group()
  group.name='Free scooters'
  const mesh=(g:T.BufferGeometry,m:T.Material,shadow:boolean,count=scooters.length)=>{
    const made=new T.InstancedMesh(g,m,count)
    made.instanceMatrix.setUsage(T.DynamicDrawUsage)
    made.castShadow=made.receiveShadow=shadow
    made.frustumCulled=false
    group.add(made)
    return made
  }
  const frame=mesh(made(fine.body,fine.chrome.body,scooters.length),coat,true),front=mesh(made(fine.front,fine.chrome.front,scooters.length),coat,true)
  // Shadow and road reflection take the simple scooter: a third of the triangles would go into detail nobody can see there.
  const simple=mesh(made(scooterParts(true),new T.BoxGeometry(.01,.01,.01).translate(0,.5,0),scooters.length),coat,true)
  simple.layers.set(SHADOW_ONLY)
  const wheels=mesh(made(fine.wheel,fine.chrome.wheel,scooters.length*2),coat,true,scooters.length*2)
  for(const x of [frame,front,wheels]){x.castShadow=false;x.layers.set(NOT_MIRRORED)}
  const plate=mesh(fine.print.body,paper,false),dial=mesh(fine.print.front,paper,false),needle=mesh(fine.needle,red,false),mirrors=mesh(prepare(fine.mirrors),rearView(),false)
  const patch=mesh(mergeGeometries([contact(1,2.3),contact(.28,.49,[0,.001,AXLE.front]),contact(.28,.49,[0,.001,AXLE.rear])].map(g=>prepare(g))),look.surface('contact') as T.Material,false)
  const lamp=mesh(lights({front:[LAMPS.front],rear:[LAMPS.rear],reach:0},.3),traffic.shine,false)
  // The pool of light lies on the road, also when the scooter leans.
  const beam=(w:number,l:number,z:number,k:number)=>{const card=prepare(new T.PlaneGeometry(w,l).rotateX(-Math.PI/2).translate(0,.05,z),[1.05*k,.82*k,.5*k]);card.deleteAttribute('normal');return card}
  const pool=mesh(mergeGeometries([beam(5.6,16,8.8,.085),beam(2.6,9,5.2,.07)]),traffic.shine,false)
  // Brake light and indicators of the scooter somebody rides here.
  const signal=(at:[number,number,number][],r:number,g:number,b:number,size:number)=>{
    const one=(p:[number,number,number],back:boolean,w:number,k:number)=>{
      const card=prepare(new T.PlaneGeometry(w,w).rotateY(back?Math.PI:0).translate(...p),[r*k,g*k,b*k]);card.deleteAttribute('normal');return card
    }
    const lit=new T.Mesh(mergeGeometries(at.flatMap(p=>[one(p,p[2]<0,size,1),one(p,p[2]<0,size*.4,4)])),traffic.shine)
    lit.matrixAutoUpdate=false;lit.visible=false;lit.frustumCulled=false
    group.add(lit)
    return lit
  }
  const stopLamp=signal([LAMPS.rear],1.6,.09,.05,.62)
  const blinkers=[1,-1].map(k=>signal(LAMPS.indicators(k),1.1,.5,.06,.3))
  // An open-face helmet: the shell, its sides and back down over the ears, and a thin stripe.
  const skirt=new T.LatheGeometry([[.122,-.1],[.139,-.085],[.145,-.03],[.143,.03]].map(([x,y])=>new T.Vector2(x,y)),22,Math.PI*.34,Math.PI*1.32)
    .rotateX(-.3).scale(.95,1,1.12)
  const shell=mergeGeometries([prepare(helmet([0,0,0],28)),prepare(skirt)])
  const hatShape=mergeGeometries([shell,prepare(helmet([0,0,0],28,[[.1425,.05],[.1455,.054],[.1452,.064],[.141,.068]]))])
  hatShape.computeBoundingSphere()
  const hat=new T.Mesh(dressHat(hatShape),traffic.coat)
  hat.castShadow=true;hat.visible=false;hat.frustumCulled=false
  group.add(hat)
  scene.add(group)
  function dressHat(g:T.BufferGeometry){
    const ready=dress('paint',g,1),n=ready.getAttribute('position').count
    ready.setAttribute('own',new T.BufferAttribute(new Float32Array(n*3).fill(1),3))
    // Black, with the stripe in the colour of the scooter.
    const tint=ready.getAttribute('color') as T.BufferAttribute
    for(let i=0;i<n;i++) i<shell.getAttribute('position').count?tint.setXYZ(i,.02,.021,.024):tint.setXYZ(i,.95,.42,.02)
    return ready
  }

  const m=new T.Matrix4(),turn=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),at=new T.Vector3(),one=new T.Vector3(1,1,1),none=new T.Matrix4().makeScale(0,0,0)
  const poseOf=(s:Scooter,out:T.Matrix4)=>out.compose(at.set(s.x,s.y,s.z),q.setFromEuler(e.set(s.pitch,s.yaw,s.lean,'YXZ')),one)
  /** The bar shivers in the hands: the engine when standing, the road when moving. */
  const shiver=(s:Scooter)=>s!==mine||calm?0:(Math.sin(seconds*67)+Math.sin(seconds*41.3+1)*.8+Math.sin(seconds*19.1+2)*.9)*(.0006+.0012*Math.min(1,Math.abs(s.v)/TOP))
  const pivot=new T.Matrix4().makeTranslation(HEADSET),inversePivot=pivot.clone().invert(),steered=new T.Matrix4()
  const steering=(s:Scooter)=>steered.copy(pivot).multiply(turn.makeRotationAxis(AXIS,s.steer*.6+shiver(s))).multiply(inversePivot)
  const turned=new T.Matrix4(),bar=new T.Matrix4(),dialAt=new T.Matrix4().compose(DIAL.at,LEAN_BACK,one),axles=[
    new T.Matrix4().makeTranslation(0,AXLE.frontRadius,AXLE.front),
    new T.Matrix4().makeTranslation(0,AXLE.rearRadius,AXLE.rear)
  ]
  const ratio=AXLE.rearRadius/AXLE.frontRadius,rearSize=new T.Matrix4().makeScale(1,ratio,ratio)
  const all=[simple,frame,front,patch,lamp,plate,dial,needle,mirrors,pool,wheels]
  let blink=0,signalled=0
  function draw(dt:number){
    scooters.forEach((s,i)=>{
      if(hidden.has(s)){
        for(const mesh of all) if(mesh!==wheels) mesh.setMatrixAt(i,none)
        wheels.setMatrixAt(i*2,none);wheels.setMatrixAt(i*2+1,none)
        return
      }
      s.spin=(s.spin+s.v*dt/AXLE.frontRadius)%(Math.PI*2)
      s.rearSpin=(s.rearSpin+s.v*dt/AXLE.rearRadius)%(Math.PI*2)
      poseOf(s,m)
      frame.setMatrixAt(i,m);simple.setMatrixAt(i,m)
      lamp.setMatrixAt(i,(s===mine&&phase!=='off')||taken.has(s)?m:none)
      patch.setMatrixAt(i,turned.compose(at.set(s.x,s.y,s.z),q.setFromEuler(e.set(0,s.yaw,0,'YXZ')),one))
      pool.setMatrixAt(i,(s===mine&&phase!=='off')||taken.has(s)?turned:none)
      bar.multiplyMatrices(m,steering(s))
      front.setMatrixAt(i,bar);mirrors.setMatrixAt(i,bar);dial.setMatrixAt(i,bar);plate.setMatrixAt(i,m)
      needle.setMatrixAt(i,turned.multiplyMatrices(bar,dialAt).multiply(turn.makeRotationZ(swing(Math.abs(s.v)*3.6))))
      turn.makeRotationX(s.spin)
      wheels.setMatrixAt(i*2,turned.multiplyMatrices(bar,axles[0]).multiply(turn))
      wheels.setMatrixAt(i*2+1,turned.multiplyMatrices(m,axles[1]).multiply(turn.makeRotationX(s.rearSpin)).multiply(rearSize))
      if(s===mine){
        stopLamp.matrix.copy(m);blinkers.forEach(b=>b.matrix.copy(m))
        for(const x of [stopLamp,...blinkers]) x.matrixWorldNeedsUpdate=true
      }
    })
    for(const x of all) x.instanceMatrix.needsUpdate=true
    // Slow and steering clearly: the indicator goes on, and stays for a moment.
    const s=mine,on=phase==='riding'&&!!s
    const turning=on&&Math.abs(s!.v)<9&&Math.abs(s!.v)>.6&&Math.abs(s!.steer)>.15?Math.sign(s!.steer):0
    if(turning) signalled=turning*1.1
    else signalled=Math.sign(signalled)*Math.max(0,Math.abs(signalled)-dt)
    blink=signalled&&on?(blink+dt)%.72:0
    blinkers[0].visible=on&&signalled>0&&blink<.38
    blinkers[1].visible=on&&signalled<0&&blink<.38
    stopLamp.visible=on&&pedals.brake>0
  }

  // ---- State.
  let phase:Phase='foot',mine:Scooter|null=null,justLeft:{scooter:Scooter,until:number}|null=null,clock=0,leaving=false,note='',noteFor=0
  let engine=0,push=0,down=1,moved=0,jolt=0,waiting=0,held:keyof typeof WHY|''='',pushAdultTimer=0,adultBlocking=false
  let pitchV=0,leanV=0,bob=0,bobV=0,through=0,lastYaw=0,ahead=0,seconds=0
  /** Through the rider's eyes, or from behind. And no shaking for those who asked for calm. */
  let first=true,calm=false
  const pedals={gas:0,brake:0}
  /** How much the tyres scrape over the road now, 0 to 1. */
  let skid=0
  /** The last place where the scooter stood free and there was room to get off. */
  let safe:{x:number,y:number,z:number,yaw:number,spot:{x:number,y:number,z:number}}|null=null,sure=0
  function back(s:Scooter){
    if(!safe||blocked(s,safe.x,safe.z,safe.yaw)) return false
    s.x=safe.x;s.y=safe.y;s.z=safe.z;s.yaw=safe.yaw;s.v=0
    settle(s)
    return true
  }
  const from=new T.Vector3(),via=new T.Vector3(),to=new T.Vector3(),fromTurn=new T.Quaternion(),toTurn=new T.Quaternion()

  /** Would a scooter standing like this touch anything? Slightly smaller than the real one, so that leaning on a wall is allowed. */
  const slims=new Map<Shape,R.Cuboid>()
  const slimOf=(s:Scooter)=>{
    const shape=s.shape??SCOOTER
    let made=slims.get(shape)
    if(!made) slims.set(shape,made=new R.Cuboid(shape.half.x-.03,shape.half.y,shape.half.z-.03))
    return made
  }
  const blocked=(s:Scooter,x:number,z:number,yaw:number)=>!!world.intersectionWithShape({x,y:s.y+MIDDLE,z},quat(yaw),slimOf(s),undefined,undefined,s.body,undefined,c=>c!==me.body)

  /** Is there something fixed between here and there? Nobody is moved through a wall to get him free. */
  function walled(s:Scooter,x:number,z:number){
    const start={x:s.x,y:s.y+.6,z:s.z},dx=x-s.x,dz=z-s.z,n=Math.hypot(dx,dz)
    return !!world.castRay(new R.Ray(start,{x:dx/n,y:0,z:dz/n}),n,true,undefined,undefined,s.body,undefined,c=>c!==me.body&&!loose.has(c.handle)&&!c.containsPoint(start))
  }
  /** A vehicle rolled into us, or a corner closed in: go to the nearest place that is free. */
  function unstick(s:Scooter){
    if(!blocked(s,s.x,s.z,s.yaw)) return
    for(let r=.06;r<2.4;r+=.09) for(let k=0;k<12;k++){
      // Sideways first: that looks like a step aside.
      const a=s.yaw+Math.PI/2*(k%2?1:-1)+Math.ceil(k/2)*(k%4<2?1:-1)*Math.PI/6
      const x=s.x+Math.sin(a)*r,z=s.z+Math.cos(a)*r,under=floor(x,s.y+.32,z)
      if(under&&!blocked(s,x,z,s.yaw)&&!walled(s,x,z)){s.x=x;s.z=z;settle(s);return}
    }
    back(s)
  }

  /** The way it moves over the ground. In a slide that is not where the nose points. */
  const course=(s:Scooter)=>s.yaw-(s.slip??0)
  /** The fastest it may go so that nothing is hit: walls, vehicles, people, kerbs and the edge of the map. */
  function allowed(s:Scooter,way:number){
    const {half,top,reverse}=s.shape??SCOOTER
    const v=Math.abs(s.v),fx=Math.sin(course(s))*way,fz=Math.cos(course(s))*way,look=1.2+v*.25+v*v/18
    const pushingGas=!leaving&&(way>0?input.forward>.15:input.forward<-.15)
    let cap=way>0?top:reverse,adultBlockingNow=false
    held=''
    const hit=world.castShape({x:s.x,y:s.y+MIDDLE,z:s.z},quat(s.yaw),{x:fx,y:0,z:fz},slimOf(s),0,look,false,undefined,undefined,s.body,undefined,c=>c!==me.body)
    // Walls and vehicles do not brake for anybody: he hits them (D44). Only the reason for standing still is kept.
    if(hit&&hit.time_of_impact<.3) held=loose.has(hit.collider.handle)?'vehicle':'wall'
    for(const p of allPeople()){
      // Knocked down he flies ahead; once he lies there, nobody rolls over him.
      if(hittable(p)&&(p.gesture!.fall>0||v>KNOCK)) continue
      const dx=p.x-s.x,dz=p.z-s.z,ahead=dx*fx+dz*fz,aside=Math.abs(dx*fz-dz*fx)
      if(ahead>0&&ahead<look+half.z+1.1&&aside<half.x+.43){
        const free=ahead-half.z-.75
        if(hittable(p)){
          if(free<.15) adultBlockingNow=true
          if(pushingGas&&pushAdultTimer>(half.z>=1.2?.1:.45)) continue
        }
        cap=Math.min(cap,Math.sqrt(15*Math.max(0,free)))
        if(free<.05) held='person'
      }
    }
    adultBlocking=adultBlockingNow
    const out=Math.hypot(s.x,s.z)
    if(s.x*fx+s.z*fz>0&&!onWay(s.x,s.z)){
      // The end of the map slows a rider down, but always leaves enough to turn round. Nobody gets past the edge itself.
      const left=EDGE-6-out
      cap=Math.min(cap,out>EDGE-1.5?0:Math.max(1.6,Math.sqrt(12*Math.max(0,left))))
      if(left<3) held='edge'
    }
    return cap
  }

  /** Who answers for a crash: gets the thing hit and the speed into it (m/s), and may give the vehicle's new speed. */
  let struck:((s:Scooter,thing:R.Collider,into:number)=>number|void)|null=null
  let shove:((s:Scooter,thing:R.Collider,dt:number)=>number|undefined)|null=null
  let scrape=0
  /** `twist`: how fast the tail comes round on top of the steering, radians a second. */
  function step(s:Scooter,dt:number,twist:number){
    const way=Math.sign(s.v)||1
    // The rear wheel follows, the front one leads.
    const {base:BASE,rear:REAR}=s.shape??SCOOTER,spin=s.v/BASE*Math.tan(s.steer)
    const along=course(s),sliding=Math.abs(s.slip??0)>.02
    // Sliding it turns round its middle, rolling round its rear axle.
    const pivot=sliding?0:REAR
    const rx=s.x-Math.sin(s.yaw)*pivot+Math.sin(along)*s.v*dt,rz=s.z-Math.cos(s.yaw)*pivot+Math.cos(along)*s.v*dt
    const yaw=wrap(s.yaw+(spin+twist)*dt)
    const want={x:rx+Math.sin(yaw)*pivot-s.x,y:0,z:rz+Math.cos(yaw)*pivot-s.z}
    kcc.computeColliderMovement(s.body,want,undefined,undefined,c=>c!==me.body)
    // A bumper already in contact never gathers the speed of a crash.
    if(shove&&s.shape&&Math.abs(s.v)<=3&&input.forward*s.v>0){
      let pinned=false
      for(let i=kcc.numComputedCollisions();i--;){
        const c=kcc.computedCollision(i)
        if(!c?.collider||!loose.has(c.collider.handle)||want.x*c.normal1.x+want.z*c.normal1.z>=0) continue
        const pace=shove(s,c.collider,dt)
        if(pace===undefined) continue
        if(!pace){pinned=true;continue}
        pinned=false
        scrape=.1
        const scale=Math.min(1,pace/Math.abs(s.v))
        s.v*=scale;want.x*=scale;want.z*=scale
        // The other box has moved. The wall behind it still gets a say.
        kcc.computeColliderMovement(s.body,want,undefined,undefined,c=>c!==me.body)
        break
      }
      if(pinned){s.v=0;return}
    }
    const d=kcc.computedMovement()
    let x=s.x+d.x,z=s.z+d.z
    const under=floor(x,s.y+.32,z)
    if(!under||under.y<s.y-.6){s.v*=.5;return}
    // Turning beside a wall pushes the scooter off it, instead of holding it there.
    let turned=!blocked(s,x,z,yaw)
    for(const k of [.05,-.05,.12,-.12,.22,-.22,.36,-.36]){
      if(turned) break
      const nx=x+Math.cos(yaw)*k,nz=z-Math.sin(yaw)*k
      if(!blocked(s,nx,nz,yaw)){x=nx;z=nz;turned=true}
    }
    const fx=Math.sin(along),fz=Math.cos(along),went=((x-s.x)*fx+(z-s.z)*fz)/dt
    let thing:R.Collider|null=null,into=1
    for(let i=kcc.numComputedCollisions();i--;){
      const c=kcc.computedCollision(i)
      if(!c?.collider) continue
      const v=Math.abs(s.v*(fx*c.normal1.x+fz*c.normal1.z))
      if(v>into){into=v;thing=c.collider}
    }
    const after=thing&&!(scrape>0&&loose.has(thing.handle))?struck?.(s,thing,into):undefined
    moved+=Math.hypot(x-s.x,z-s.z)
    s.x=x;s.z=z
    if(turned) s.yaw=yaw
    if(after!==undefined) s.v=after
    else if(went*way<Math.abs(s.v)*.85) s.v=T.MathUtils.damp(s.v,went,18,dt)
    settle(s)
  }

  function ground(s:Scooter,dt:number){
    const {base:BASE}=s.shape??SCOOTER
    const fx=Math.sin(s.yaw)*BASE/2,fz=Math.cos(s.yaw)*BASE/2
    const a=floor(s.x+fx,s.y+.4,s.z+fz)?.y??s.y,b=floor(s.x-fx,s.y+.4,s.z-fz)?.y??s.y
    // The leading wheel climbs an edge: pace is lost there, once (D46). On top it drives as on the road, a little rougher.
    const lead=s.v<0?b:a
    if(s.lead!==undefined&&lead-s.lead>.07&&Math.abs(s.v)>KERB) s.v=Math.sign(s.v)*Math.max(KERB,Math.abs(s.v)-EDGE_COST)
    s.lead=lead
    if(floor(s.x,s.y+.4,s.z)?.name==='footpath') bobV+=Math.sin(performance.now()*.047)*Math.min(1,Math.abs(s.v)/6)*7*dt
    // A kerb under one of the wheels.
    const step=Math.abs((a+b)/2-s.y)
    jolt-=dt
    if(step>.035&&jolt<=0&&Math.abs(s.v)>.4){cue('bump',s,Math.min(1,step*5+Math.abs(s.v)*.08));jolt=.22;bobV-=Math.min(.5,step*2.4+Math.abs(s.v)*.018);if(surfaceAt(s.x,s.z)?.startsWith('asphalt')) spray.splash(s.x+fx,s.z+fz,s.yaw,s.v)}
    s.y=T.MathUtils.damp(s.y,(a+b)/2,22,dt)
    // On springs: the nose dips under braking, rises with the throttle, and settles after a small second swing.
    const rest=-Math.atan2(a-b,BASE)+T.MathUtils.clamp(-push*.0085,-.035,.062)
    for(let left=dt;left>1e-6;left-=.008){
      const h=Math.min(left,.008)
      pitchV+=((rest-s.pitch)*190-pitchV*13)*h;s.pitch+=pitchV*h
      bobV+=(-bob*230-bobV*11)*h;bob+=bobV*h
    }
  }

  function drive(s:Scooter,dt:number){
    const {base:BASE,top:TOP,gas:GAS,brake:BRAKE,reverse:BACK,lock,grip:GRIP,slide}=s.shape??SCOOTER
    const gas=leaving?0:Math.max(0,input.forward),back=leaving?0:Math.max(0,-input.forward)
    const hand=!leaving&&!!input.down('Space'),turnWish=leaving?0:input.right
    // Handbrake and steering at speed: the rear wheels let go and the tail comes round. Gas keeps the slide going, steering against it ends it.
    const slip=s.slip??0,quick=T.MathUtils.smoothstep(s.v,3.6,8.5)
    const keep=hand?1:gas&&Math.abs(slip)>.08&&Math.sign(-turnWish)===Math.sign(slip)?.72:0
    const aim=-turnWish*slide*quick*keep
    const next=Math.abs(aim)>.01||Math.abs(slip)>.004?T.MathUtils.damp(slip,aim,Math.abs(aim)>Math.abs(slip)?2.9:hand?2.2:3.4,dt):0
    // The nose turns in while the slide grows. When the tyres bite again, the way it goes comes round to the nose instead.
    const twist=Math.abs(next)>Math.abs(slip)?(next-slip)/Math.max(dt,.001):0
    const sliding=Math.abs(next)>.06
    // Without steering the handbrake simply stops, and so does a slow vehicle.
    const brake=leaving||hand&&!sliding&&(Math.abs(turnWish)<.2||s.v<4)
    pedals.gas=gas;pedals.brake=Math.abs(s.v)>.3&&(brake||back&&s.v>0)?1:0
    unstick(s)
    const before=s.v,most=Math.min(lock,Math.atan(BASE*GRIP*(sliding?1.35:1)/Math.max(.01,s.v*s.v)))
    // The bar turns more slowly at speed. Right is a smaller yaw.
    // Settings can make the bar calmer or quicker, never the tyres better.
    const feel=sense('steering')
    s.steer=T.MathUtils.damp(s.steer,-(leaving?0:input.right)*most*Math.min(1,.4+feel*.6),T.MathUtils.lerp(6.5,3.2,Math.min(1,Math.abs(s.v)/TOP))*feel,dt)
    s.steer=T.MathUtils.clamp(s.steer,-Math.max(most,Math.abs(s.steer)-3*dt),Math.max(most,Math.abs(s.steer)-3*dt))
    if(brake) s.v-=Math.sign(s.v)*Math.min(Math.abs(s.v),BRAKE*dt)
    else if(back) s.v=s.v>.05?Math.max(0,s.v-BRAKE*dt):Math.max(-BACK,s.v-1.8*dt)
    else if(sliding||hand) s.v=Math.max(0,s.v-BRAKE*(hand?gas?.2:.42:.13)*Math.min(1,.4+Math.abs(next)*1.4)*dt)
    else if(gas) s.v+=(s.v<0?BRAKE:GAS*(1-(s.v/TOP)**2)+.15)*dt
    else s.v-=Math.sign(s.v)*Math.min(Math.abs(s.v),(.7+Math.abs(s.v)*.12)*dt)
    const way=s.v<0?-1:1,cap=allowed(s,way)
    const pushingGas=!leaving&&(way>0?input.forward>.15:input.forward<-.15)
    if(pushingGas&&adultBlocking) pushAdultTimer+=dt
    else pushAdultTimer=0
    if(Math.abs(s.v)>cap) s.v=way*Math.max(cap,Math.abs(s.v)-15*dt)
    const steps=Math.ceil(dt/.016)
    moved=0;scrape=Math.max(0,scrape-dt)
    for(let i=0;i<steps&&Math.abs(s.v)>.01;i++) step(s,dt/steps,twist)
    s.slip=Math.abs(s.v)>.6?next:0
    skid=sliding?Math.min(1,Math.abs(next)*2.4)*T.MathUtils.smoothstep(Math.abs(s.v),1.5,6):hand&&s.v>2.5?.55:0
    if(scrape>0) skid=Math.max(skid,.1)
    ground(s,dt)
    push=T.MathUtils.damp(push,(s.v-before)/Math.max(dt,.001),6,dt)
    down=T.MathUtils.damp(down,Math.abs(s.v)<.7&&!gas?1:0,9,dt)
    const bank=-Math.atan(s.v*s.v*Math.tan(s.steer)/BASE/9.81)*1.08-down*.05
    for(let left=dt;left>1e-6;left-=.008){const h=Math.min(left,.008);leanV+=((bank-s.lean)*62-leanV*12.5)*h;s.lean+=leanV*h}
    engine=T.MathUtils.damp(engine,Math.abs(s.v)+gas*1.5,5,dt)
    // Throttle open and still not moving: say why, so nobody thinks the game hangs.
    waiting=gas>.2&&!scrape&&Math.abs(s.v)<.25?waiting+dt:0
    if(waiting>.8&&held) say(WHY[held])
  }

  // ---- Getting on and off.
  const nearest=()=>{
    let best:Scooter|null=null,range=Infinity
    for(const s of scooters){
      if(taken.has(s)) continue
      // From the nearest point of the scooter's length, not from its middle.
      const dx=me.p.x-s.x,dz=me.p.z-s.z,along=T.MathUtils.clamp(dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw),-.7,.7)
      const d=Math.hypot(dx-Math.sin(s.yaw)*along,dz-Math.cos(s.yaw)*along)
      if(d>=range||Math.abs(me.p.y-s.y)>=.5) continue
      // Not through a wall. Over the other scooters is fine.
      const n=Math.hypot(dx,dz)
      if(d<REACH&&n>.01&&world.castRay(new R.Ray({x:me.p.x,y:me.p.y+1.3,z:me.p.z},{x:-dx/n,y:0,z:-dz/n}),n,true,undefined,undefined,s.body,undefined,c=>c!==me.body)) continue
      best=s;range=d
    }
    return {scooter:best,range}
  }
  /** Room for a person to stand. */
  const fits=(x:number,y:number,z:number,radius:number)=>{
    for(const p of allPeople()) if(Math.hypot(p.x-x,p.z-z)<.55) return false
    return !world.intersectionWithShape({x,y:y+.98,z},{x:0,y:0,z:0,w:1},new R.Cylinder(.72,radius),undefined,undefined,undefined,undefined,c=>c!==me.body)
  }
  /** Ground beside the scooter where a person fits: the left side first, as people do, then wider and wider. */
  function footing(s:Scooter):{x:number,y:number,z:number}|null{
    for(const [radius,near] of [[.42,false],[.31,true]] as const) for(const r of [.78,1.05,1.4,1.9,2.6,3.4]) for(const k of [1,-1,.75,-.75,1.3,-1.3,1.6,-1.6,.4,-.4,2,0]){
      const a=s.yaw+k*Math.PI/2,x=s.x+Math.sin(a)*(r+Math.abs(Math.cos(a-s.yaw))*.6),z=s.z+Math.cos(a)*(r+Math.abs(Math.cos(a-s.yaw))*.6)
      const under=floor(x,s.y+.45,z)
      if(!under||Math.abs(under.y-s.y)>.32||!reachable(x,z,-1)) continue
      if(!fits(x,under.y,z,radius)) continue
      // Not through a wall, and not under something that drives past.
      const dx=x-s.x,dz=z-s.z,n=Math.hypot(dx,dz)
      if(world.castRay(new R.Ray({x:s.x,y:s.y+1,z:s.z},{x:dx/n,y:0,z:dz/n}),n,true,undefined,undefined,s.body,undefined,c=>c!==me.body)) continue
      if(!near&&traffic.vehicles.some(v=>v.v>1&&Math.hypot(v.x-x,v.z-z)<3.2)) continue
      return {x,y:under.y,z}
    }
    return null
  }
  function say(text:string){note=text;noteFor=2.2}

  function mount(s:Scooter){
    mine=s;sure=0;s.slip=0;skid=0;
    safe={x:s.x,y:s.y,z:s.z,yaw:s.yaw,spot:{x:me.p.x,y:me.p.y,z:me.p.z}}
    phase='on';clock=0;leaving=false;push=0;down=1
    cue('helmet');cue('stand-up',s);cue('start',s)
    s.v=0;pitchV=leanV=bob=bobV=0;lastYaw=s.yaw
    me.body.setEnabled(false)
    from.copy(actor.root.position)
    fromTurn.copy(actor.root.quaternion)
    const side=(me.p.x-s.x)*Math.cos(s.yaw)-(me.p.z-s.z)*Math.sin(s.yaw)<0?-1:1
    via.set(s.x+Math.cos(s.yaw)*side*.62,s.y+.12,s.z-Math.sin(s.yaw)*side*.62)
  }
  /** Far enough away, or out of the picture, for a left scooter to go home. */
  function gone(s:Scooter){
    const d=Math.hypot(s.x-me.p.x,s.z-me.p.z)
    if(d>45||d<25) return d>45
    at.set(s.x,s.y+.6,s.z).project(ctx.camera)
    return s.left>180||at.z>1||Math.abs(at.x)>1.15||Math.abs(at.y)>1.15
  }
  function dismount(s:Scooter){
    const spot=footing(s)??(back(s)?footing(s)??safe!.spot:null)
    if(!spot){say('No room to get off here');leaving=false;return false}
    phase='off';clock=0;leaving=false
    s.v=0;s.left=0;s.slip=0;skid=0
    pedals.gas=pedals.brake=0
    cue('stop',s);cue('stand-down',s)
    s.boxed=[1,-1].every(way=>{
      const hit=world.castShape({x:s.x,y:s.y+MIDDLE,z:s.z},quat(s.yaw),{x:Math.sin(s.yaw)*way,y:0,z:Math.cos(s.yaw)*way},slimOf(s),0,1.5,false,undefined,undefined,s.body,undefined,c=>c!==me.body)
      return !!hit
    })
    to.set(spot.x,spot.y,spot.z)
    from.copy(actor.root.position)
    fromTurn.copy(actor.root.quaternion)
    return true
  }
  /** The one key: get on, or slow down and get off. */
  function use(){
    if(phase==='foot'){
      if(!me.body.isEnabled()) return
      const {scooter,range}=nearest()
      if(scooter&&range<REACH){
        if(request) request(scooters.indexOf(scooter))
        else mount(scooter)
      }else if(scooters.some(s=>taken.has(s)&&Math.hypot(s.x-me.p.x,s.z-me.p.z)<2.3)) say('Somebody just took it')
    }else if(phase==='riding') leaving=!leaving
  }
  window.addEventListener('keydown',ev=>{if(input.holds.size||ctx.params.cam) return
    if(ev.code==='KeyE'&&!ev.repeat&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey){if(phase==='riding') learn('E');use()}
    if(ev.code==='KeyH'&&!ev.repeat&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&phase==='riding'&&mine) cue('horn',mine)})

  function fitHat(body:Rig,h:T.Mesh,s:Scooter){
    body.root.updateMatrixWorld(true)
    h.quaternion.copy(body.root.quaternion).multiply(q.setFromEuler(e.set(0,0,-s.lean*LEVEL,'YXZ')))
    body.head.getWorldPosition(h.position).add(at.set(0,.058,.02).applyQuaternion(h.quaternion))
  }

  const eye=new T.Vector3(),facing=new T.Quaternion(),lens=new T.Vector3()
  /** Height of the lens over the ground: that of this person's own eyes, or a tall one looks out of his own chest. */
  let tall=EYE.y,seer:T.Bone|null=null
  // The grips slope outwards and back. Fingers lie across them.
  const holds=GRIPS.map((p,i)=>{
    const x=new T.Vector3(.13,-.0095,i?.078:-.078).normalize(),y=new T.Vector3(0,1,0)
    if(i) x.y*=-1
    y.addScaledVector(x,-y.dot(x)).normalize()
    return new T.Matrix4().makeBasis(x,y,x.clone().cross(y)).setPosition(...p)
  })
  const grips=[new T.Matrix4(),new T.Matrix4()] as const,board=[new T.Vector3(),new T.Vector3()] as const,foot=new T.Vector3(),seated=new T.Matrix4(),seatAt=new T.Vector3()
  /** Puts the person on the seat, `t` of the way there. */
  function sit(s:Scooter,dt:number,t:number,body:Rig=actor,rest=down,acceleration=push,behind=false){
    relaxArms(body.root)
    if(body===actor&&s===mine) seat=t
    poseOf(s,seated)
    // The body goes into the bend a little further than the scooter.
    toTurn.setFromRotationMatrix(seated).multiply(q.setFromEuler(e.set(0,0,s.lean*.22,'YXZ')))
    seatAt.copy(behind?PILLION:SEAT).applyMatrix4(seated).sub(at.copy(body.hips).applyQuaternion(toTurn))
    const {root}=body
    if(t>=1){root.position.copy(seatAt);root.quaternion.copy(toTurn)}
    const bar=steering(s).premultiply(seated)
    for(const i of [0,1]) grips[i].multiplyMatrices(bar,holds[i])
    for(const i of [0,1]) board[i].set(...(behind?PEGS:ANKLES)[i]).applyMatrix4(seated)
    foot.set(.36,.1,.02).applyMatrix4(seated)
    foot.y=(floor(foot.x,s.y+.4,foot.z)?.y??s.y)+.1
    return {distance:0,speed:0,level:-s.lean*LEVEL*t,seat:T.MathUtils.smoothstep(t,.15,1),grips:behind?undefined:grips,board,foot,footDown:rest*T.MathUtils.smoothstep(t,.6,1),
      // Seen through the eyes the shoulders have to stay beside the lens, not in front of it.
      crouch:(.09+.08*Math.min(1,Math.abs(s.v)/TOP))*t+T.MathUtils.clamp(acceleration*.02,-.1,.08)}
  }

  return {
    scooters,use,
    get seat(){return seat},
    /** 1 when looking through the rider's eyes. */
    get through(){return through},
    get first(){return first},set first(on:boolean){first=on},
    set calm(on:boolean){calm=on},get calm(){return calm},
    onHit(fn:typeof struck){struck=fn},
    onPush(fn:typeof shove){shove=fn},
    addBystanders(read:()=>Iterable<Bystander>){extraPeople.push(read)},
    /** A crash throws the rider off the scooter, which lies down where it is. */
    throwOff(){
      const s=mine
      if(!s||phase!=='riding') return false
      const spot=footing(s)??safe?.spot
      if(!spot) return false
      s.v=0;s.left=0;s.slip=0;s.lean=1.35;skid=0;leaving=false;pedals.gas=pedals.brake=0
      mine=null;phase='foot'
      me.body.setEnabled(true)
      me.place(spot.x,spot.y,spot.z,Math.PI-s.yaw)
      actor.gloved=0;hat.visible=false
      me.throwDown(s.x+Math.sin(s.yaw),s.z+Math.cos(s.yaw))
      return true
    },
    /** World matrix of the scooter under the player, for the picture. */
    get matrix(){return mine&&phase!=='off'?poseOf(mine,new T.Matrix4()):null},
    share(ask:typeof request){
      request=ask
      if(!ask){
        for(const s of taken){
          Object.assign(s,s.home,{v:0,lean:.08,pitch:0,steer:.25})
          s.body.setEnabled(true);settle(s)
        }
        taken.clear();hidden.clear()
      }
    },
    grant(index:number){
      if(index<0){say('Somebody just took it');return}
      if(phase==='foot') mount(scooters[index])
    },
    park(bikes:(Point|null)[]){
      bikes.forEach((p,i)=>{
        const s=scooters[i]
        if(s===mine) return
        if(!p){
          if(justLeft?.scooter===s&&performance.now()<justLeft.until) return
          taken.add(s);hidden.add(s);s.body.setEnabled(false)
          return
        }
        if(justLeft?.scooter===s) justLeft=null
        taken.delete(s);hidden.delete(s)
        Object.assign(s,p,{v:0,lean:.08,pitch:0,steer:.25,boxed:false})
        s.body.setEnabled(true);settle(s)
      })
    },
    remote(index:number,p:Pose){
      const s=scooters[index]
      if(!taken.has(s)) return
      hidden.delete(s)
      const {x,y,z,yaw,steer,lean,pitch,v}=p
      Object.assign(s,{x,y,z,yaw,steer,lean,pitch,v})
    },
    makeHat:()=>hat.clone(),
    passenger(index:number,p:Pose,body:Rig,helmet:T.Mesh,dt:number){
      const s=scooters[index]
      body.animate(dt,sit(s,dt,p.seat,body,Math.abs(p.v)<.7?1:0,0))
      helmet.visible=p.seat>.75
      body.gloved=T.MathUtils.smoothstep(p.seat,.45,.9)
      if(helmet.visible) fitHat(body,helmet,s)
    },
    /** Anybody on a scooter that is not in this list: one from the traffic. Place 1 is behind the rider. `own`: the player rides it himself. */
    saddle(s:Scooter,place:number,body:Rig,dt:number,own=false){
      const still=Math.abs(s.v)<.7?1:0
      body.animate(dt,sit(s,dt,1,body,place?0:own?down:still,place?0:own?push:0,place>0))
      body.gloved=1
    },
    /** Throttle and brake, 0 to 1, for the engine sound. */
    pedals,
    get skid(){return skid},set skid(n:number){skid=n},
    get phase(){return phase},get mine(){return mine},get moved(){return moved},get engine(){return engine},
    get note(){return noteFor>0?note:''},
    /** On foot: the free scooter in reach, and how far the nearest one is. */
    get offer(){
      const {scooter,range}=nearest()
      return phase==='foot'&&me.body.isEnabled()&&scooter?{scooter,range,ready:range<REACH}:null
    },
    /** For the tests: is there room to get off, and does the scooter touch anything? */
    get held(){return held},
    footing:()=>mine&&footing(mine),
    touching:()=>!!mine&&blocked(mine,mine.x,mine.z,mine.yaw),
    drive,
    /** What drivers have to mind besides the player on foot. */
    *obstacles():Generator<{x:number,z:number,r:number,v:number,vx:number,vz:number}>{
      for(const s of scooters){
        if(hidden.has(s)) continue
        if(s!==mine&&!taken.has(s)&&!surfaceAt(s.x,s.z)?.startsWith('asphalt')) continue
        for(const d of [-.6,0,.6]) yield {x:s.x+Math.sin(s.yaw)*d,z:s.z+Math.cos(s.yaw)*d,r:.75,v:Math.abs(s.v),vx:Math.sin(s.yaw)*s.v,vz:Math.cos(s.yaw)*s.v}
      }
    },
    /** Runs instead of walking while somebody is on a scooter. */
    update(dt:number){
      noteFor-=dt
      // A scooter left on the road, or in a corner with no way out, goes back to its place: unseen after 20 s, in sight from 10 m off after 40 s.
      // Traffic would wait behind it for ever. Online the room does this.
      for(const s of scooters) if(!request&&s!==mine){
        s.left+=dt
        if(s.left>120&&(s.boxed||surfaceAt(s.x,s.z)==='asphalt')&&gone(s)&&Math.hypot(s.home.x-me.p.x,s.home.z-me.p.z)>8){
          Object.assign(s,s.home,{lean:.08,steer:.25,pitch:0,v:0,boxed:false})
          settle(s)
        }
      }
      const s=mine
      if(!s){
        draw(dt)
        if(through){through=0;actor.eyes(false);hat.layers.set(0)}
        return null
      }
      const {root}=actor
      let t=1
      if(phase==='riding'){
        drive(s,dt)
        sure-=dt
        if(sure<=0){
          sure=.5
          const spot=blocked(s,s.x,s.z,s.yaw)?null:footing(s)
          if(spot) safe={x:s.x,y:s.y,z:s.z,yaw:s.yaw,spot}
        }
        if(leaving&&Math.abs(s.v)<.25) dismount(s)
      }
      if(phase==='on'){
        clock+=dt/.75
        t=Math.min(1,clock)
        s.lean=T.MathUtils.damp(s.lean,-.05,8,dt)
        s.steer=T.MathUtils.damp(s.steer,0,8,dt)
        ground(s,dt)
        const pose=sit(s,dt,t),k=T.MathUtils.smootherstep(t,0,1)
        root.position.copy(from).lerp(via,Math.min(1,k*1.6)).lerp(seatAt,T.MathUtils.smoothstep(k,.35,1))
        root.position.y+=Math.sin(k*Math.PI)*.07
        root.quaternion.copy(fromTurn).slerp(toTurn,Math.min(1,k*1.5))
        actor.animate(dt,pose)
        if(t>=1){phase='riding'}
      }else if(phase==='off'){
        clock+=dt/.65
        t=Math.min(1,clock)
        s.lean=T.MathUtils.damp(s.lean,.08,7,dt)
        s.steer=T.MathUtils.damp(s.steer,.25,5,dt)
        s.v=0
        ground(s,dt)
        const pose=sit(s,dt,.999*(1-t)),k=T.MathUtils.smootherstep(t,0,1)
        root.position.copy(from).lerp(to,k)
        root.position.y+=Math.sin(k*Math.PI)*.09
        const facing=wrap(s.yaw)
        root.quaternion.copy(fromTurn).slerp(q.setFromEuler(e.set(0,facing,0,'YXZ')),k)
        actor.animate(dt,pose)
        if(t>=1){
          // Somebody may have stepped there in the meantime.
          const other=fits(to.x,to.y,to.z,.31)?null:footing(s)??(safe&&fits(safe.spot.x,safe.spot.y,safe.spot.z,.31)?safe.spot:null)
          if(other) to.set(other.x,other.y,other.z)
          me.body.setEnabled(true)
          me.place(to.x,to.y,to.z,Math.PI-facing)
          root.rotation.set(0,facing,0)
          justLeft={scooter:s,until:performance.now()+2500}
          mine=null;phase='foot'
        }
      }else if(phase==='riding') actor.animate(dt,sit(s,dt,1))
      if(phase!=='foot') me.p.set(s.x,s.y,s.z)
      hat.visible=phase==='riding'||(phase==='on'&&t>.75)||(phase==='off'&&t<.2)
      actor.gloved=T.MathUtils.smoothstep(phase==='riding'?1:phase==='on'?t:1-t,.45,.9)
      if(hat.visible) fitHat(actor,hat,s)
      // The view comes round behind the rider, unless the mouse holds it.
      input.look.idle+=dt;seconds+=dt
      const behind=Math.PI-s.yaw,L=input.look,fast=Math.min(1,Math.abs(s.v)/TOP)
      if(first&&phase==='riding'){
        // The head turns with the scooter. Looking aside is on top of that, and comes back by itself.
        L.heading-=wrap(s.yaw-lastYaw)
        const aside=T.MathUtils.clamp(wrap(L.heading-behind),-2.1,2.1)
        L.heading=behind+(L.idle>1.1?T.MathUtils.damp(aside,0,4.5,dt):aside)
      }else{
        const pull=phase==='on'?5:L.idle<1.4?0:Math.min(1,.25+Math.abs(s.v)/4)*3.4
        if(phase!=='off') L.heading+=wrap(behind-L.heading)*(1-Math.exp(-pull*dt))
      }
      lastYaw=s.yaw
      if(L.idle>1.4) L.pitch=T.MathUtils.damp(L.pitch,.13,1.5,dt)
      draw(dt)
      const wet=surfaceAt(s.x,s.z)
      if(phase==='riding'&&wet?.startsWith('asphalt')) [BASE/2,-BASE/2].forEach((d,i)=>spray.wheel(i,s.x+Math.sin(s.yaw)*d,s.z+Math.cos(s.yaw)*d,s.yaw,s.v,dt,i?1:.6))
      const focus=view.update(dt,{at:me.p,height:1.2,distance:phase==='off'?3.4:3.9+fast*1.3,yaw:L.heading,pitch:L.pitch-fast*.035,hold:12-fast*4,fov:52+fast*18})
      const want=first&&(phase==='riding'||phase==='on'&&t>.45)?1:0
      through=T.MathUtils.clamp(through+Math.sign(want-through)*dt/.42,Math.min(want,through),Math.max(want,through))
      const part=T.MathUtils.smootherstep(through,0,1)
      actor.eyes(part>.5,true);hat.layers.set(part>.5?SHADOW_ONLY:0)
      if(part>0){
        // No invented shaking: neck and eyes smooth out the road. Only what the springs really do is seen: kerbs, bumps and braking.
        const speed=Math.abs(s.v)
        actor.head.getWorldPosition(lens).applyMatrix4(turn.copy(seated).invert())
        const height=T.MathUtils.clamp(lens.y+.1,EYE.y,1.66)
        tall=through<.1||seer!==actor.head?height:T.MathUtils.damp(tall,height,2,dt)
        seer=actor.head
        const glance=T.MathUtils.smoothstep(L.pitch,.3,.62)
        ahead=T.MathUtils.damp(ahead,T.MathUtils.clamp(s.steer*(.25+.75*Math.min(1,speed/5)),-.3,.3)*(L.idle>1.1?1.15:0),3.6,dt)
        // The head stays more upright than the scooter, so the bar tips in front of the eyes and the horizon tips a little.
        eye.copy(EYE);eye.y=tall+bob*(calm?.2:.5)
        // Who looks down on the lap bends the neck forward.
        eye.z+=T.MathUtils.clamp(-push*.004,-.025,.035)+glance*.2
        eye.applyQuaternion(q.setFromEuler(e.set(s.pitch*.6,s.yaw,s.lean*.72,'YXZ')));eye.x+=s.x;eye.y+=s.y;eye.z+=s.z
        facing.setFromEuler(e.set(s.pitch*(calm?.2:.4),s.yaw+ahead-wrap(L.heading-behind),0,'YXZ')).multiply(q.setFromEuler(e.set(0,Math.PI,-s.lean*(calm?.2:.36),'YXZ')))
          .multiply(q.setFromEuler(e.set(-T.MathUtils.clamp(DOWN+(L.pitch-.13)*1.5,-.5,.85),0,0)))
        view.onboard(at.set(s.x,s.y+1.3,s.z),eye,facing,WIDE+fast*13,part)
      }
      return focus
    },
  }
}
export type Ride=ReturnType<typeof createRide>
