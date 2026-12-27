// The scooters anybody may take: riding, getting on and off, and never getting stuck.
import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Context} from './types'
import type {Floor} from './world'
import type {Chase} from './chase'
import type {Actor} from './body'
import {EDGE,type Controls,type Walker} from './player'
import {contact,prepare} from '../world/street/kit'
import {surfaceAt} from '../world/street/geo'
import {freeScooters} from '../world/street/placements'
import {scooterParts} from '../world/street/vehicles'
import {dress,helmet,LAMPS,lights,OWN,type Traffic} from '../world/traffic'
import {cue} from '../audio'
import type {Point,Pose} from '../online/protocol'

const TOP=11.5,GAS=3.1,BRAKE=6.5,BACK=1.2
/** Distance between the axles, and from the middle to the rear one. */
const BASE=1.28,REAR=.64
/** Sideways pull a rider dares, m/s2. */
const GRIP=4.6
/** A kerb is taken at a walking pace. */
const KERB=2.4
const HALF={x:.29,y:.46,z:.92},MIDDLE=.8
const REACH=1.5
const AXIS=new T.Vector3(0,.68,-.2).normalize(),HEADSET=new T.Vector3(0,.9,.45)
/** How much of a lean the rider's head takes back. */
const LEVEL=.65
const SEAT=new T.Vector3(0,.93,-.19)
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

export interface Scooter {
  x:number,y:number,z:number,yaw:number
  v:number,steer:number,lean:number,pitch:number
  home:{x:number,y:number,z:number,yaw:number}
  body:R.Collider
  /** Seconds since somebody left it, and whether it stands where the next rider could not get out. */
  left:number
  boxed:boolean
}
export type Phase='foot'|'on'|'riding'|'off'

export function createRide(ctx:Context,world:R.World,floor:Floor,loose:Set<number>,me:Walker,actor:Actor,input:Controls,view:Chase,
  traffic:Traffic,people:readonly {x:number,z:number}[]){
  const {scene,look}=ctx
  const taken=new Set<Scooter>(),hidden=new Set<Scooter>()
  let request:((index:number)=>void)|null=null,seat=0
  const scooters:Scooter[]=freeScooters.map(({x,y=0,z,yaw})=>{
    const body=world.createCollider(R.ColliderDesc.cuboid(HALF.x,HALF.y,HALF.z))
    loose.add(body.handle)
    const home={x,y,z,yaw:wrap(yaw)}
    return {...home,v:0,steer:.25,lean:.08,pitch:0,home,body,left:0,boxed:false}
  })
  const kcc=world.createCharacterController(.02)
  const quat=(yaw:number)=>({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
  function settle(s:Scooter){
    s.body.setTranslation({x:s.x,y:s.y+MIDDLE,z:s.z})
    s.body.setRotation(quat(s.yaw))
  }
  scooters.forEach(settle)

  // ---- Drawing: a body and a turning front, for all scooters at once.
  const made=(half:'body'|'front')=>{
    const g=mergeGeometries([...scooterParts(false,half)].map(([name,part])=>dress(name,part,name==='paint'?OWN:1)))
    // Mango yellow: nothing else on the road has this colour.
    g.setAttribute('own',new T.InstancedBufferAttribute(new Float32Array(scooters.flatMap(()=>[.95,.42,.02])),3))
    return g
  }
  const group=new T.Group()
  group.name='Free scooters'
  const mesh=(g:T.BufferGeometry,m:T.Material,shadow:boolean)=>{
    const made=new T.InstancedMesh(g,m,scooters.length)
    made.instanceMatrix.setUsage(T.DynamicDrawUsage)
    made.castShadow=made.receiveShadow=shadow
    made.frustumCulled=false
    group.add(made)
    return made
  }
  const frame=mesh(made('body'),traffic.coat,true),front=mesh(made('front'),traffic.coat,true)
  const patch=mesh(prepare(contact(1,2.3)),look.surface('contact') as T.Material,false)
  const lamp=mesh(lights({...LAMPS.scooter,front:[[0,1.01,.565]]},.24),traffic.shine,false)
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
  const steering=(s:Scooter)=>new T.Matrix4().makeTranslation(HEADSET).multiply(turn.makeRotationAxis(AXIS,s.steer*.6)).multiply(new T.Matrix4().makeTranslation(-HEADSET.x,-HEADSET.y,-HEADSET.z))
  function draw(){
    scooters.forEach((s,i)=>{
      if(hidden.has(s)){
        for(const mesh of [frame,front,patch,lamp]) mesh.setMatrixAt(i,none)
        return
      }
      poseOf(s,m)
      frame.setMatrixAt(i,m)
      lamp.setMatrixAt(i,(s===mine&&phase!=='off')||taken.has(s)?m:none)
      patch.setMatrixAt(i,new T.Matrix4().compose(at.set(s.x,s.y,s.z),q.setFromEuler(e.set(s.pitch,s.yaw,0,'YXZ')),one))
      front.setMatrixAt(i,m.clone().multiply(steering(s)))
    })
    for(const x of [frame,front,patch,lamp]) x.instanceMatrix.needsUpdate=true
  }

  // ---- State.
  let phase:Phase='foot',mine:Scooter|null=null,clock=0,leaving=false,note='',noteFor=0
  let engine=0,push=0,down=1,moved=0,jolt=0
  const pedals={gas:0,brake:0}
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
  const slim=new R.Cuboid(HALF.x-.03,HALF.y,HALF.z-.03)
  const blocked=(s:Scooter,x:number,z:number,yaw:number)=>!!world.intersectionWithShape({x,y:s.y+MIDDLE,z},quat(yaw),slim,undefined,undefined,s.body,undefined,c=>c!==me.body)

  /** A vehicle rolled into us, or a corner closed in: go to the nearest place that is free. */
  function unstick(s:Scooter){
    if(!blocked(s,s.x,s.z,s.yaw)) return
    for(let r=.06;r<2.4;r+=.09) for(let k=0;k<12;k++){
      // Sideways first: that looks like a step aside.
      const a=s.yaw+Math.PI/2*(k%2?1:-1)+Math.ceil(k/2)*(k%4<2?1:-1)*Math.PI/6
      const x=s.x+Math.sin(a)*r,z=s.z+Math.cos(a)*r,under=floor(x,s.y+.32,z)
      if(under&&!blocked(s,x,z,s.yaw)){s.x=x;s.z=z;settle(s);return}
    }
    back(s)
  }

  /** The fastest it may go so that nothing is hit: walls, vehicles, people, kerbs and the edge of the map. */
  function allowed(s:Scooter,way:number){
    const v=Math.abs(s.v),fx=Math.sin(s.yaw)*way,fz=Math.cos(s.yaw)*way,look=1.2+v*.25+v*v/13
    let cap=way>0?TOP:BACK
    const hit=world.castShape({x:s.x,y:s.y+MIDDLE,z:s.z},quat(s.yaw),{x:fx,y:0,z:fz},slim,0,look,false,undefined,undefined,s.body,undefined,c=>c!==me.body)
    if(hit) cap=Math.min(cap,Math.sqrt(13*Math.max(0,hit.time_of_impact-.1))+.3)
    for(const p of people){
      const dx=p.x-s.x,dz=p.z-s.z,ahead=dx*fx+dz*fz,aside=Math.abs(dx*fz-dz*fx)
      if(ahead>0&&ahead<look+2&&aside<.72) cap=Math.min(cap,Math.sqrt(11*Math.max(0,ahead-HALF.z-.75)))
    }
    for(const d of [.2,.2+v*.2,.2+v*.42]){
      const under=floor(s.x+fx*(BASE/2+d),s.y+.34,s.z+fz*(BASE/2+d))
      if(under&&Math.abs(under.y-s.y)>.07) cap=Math.min(cap,KERB)
    }
    const out=Math.hypot(s.x,s.z)
    if(s.x*fx+s.z*fz>0) cap=Math.min(cap,Math.sqrt(9*Math.max(0,EDGE-6-out)))
    return cap
  }

  function step(s:Scooter,dt:number){
    const way=Math.sign(s.v)||1
    // The rear wheel follows, the front one leads.
    const spin=s.v/BASE*Math.tan(s.steer)
    const rx=s.x-Math.sin(s.yaw)*REAR+Math.sin(s.yaw)*s.v*dt,rz=s.z-Math.cos(s.yaw)*REAR+Math.cos(s.yaw)*s.v*dt
    const yaw=wrap(s.yaw+spin*dt)
    const want={x:rx+Math.sin(yaw)*REAR-s.x,y:0,z:rz+Math.cos(yaw)*REAR-s.z}
    kcc.computeColliderMovement(s.body,want,undefined,undefined,c=>c!==me.body)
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
    const fx=Math.sin(s.yaw),fz=Math.cos(s.yaw),went=((x-s.x)*fx+(z-s.z)*fz)/dt
    moved+=Math.hypot(x-s.x,z-s.z)
    s.x=x;s.z=z
    if(turned) s.yaw=yaw
    if(went*way<Math.abs(s.v)*.85) s.v=T.MathUtils.damp(s.v,went,18,dt)
    settle(s)
  }

  function ground(s:Scooter,dt:number){
    const fx=Math.sin(s.yaw)*BASE/2,fz=Math.cos(s.yaw)*BASE/2
    const a=floor(s.x+fx,s.y+.4,s.z+fz)?.y??s.y,b=floor(s.x-fx,s.y+.4,s.z-fz)?.y??s.y
    // A kerb under one of the wheels.
    const step=Math.abs((a+b)/2-s.y)
    jolt-=dt
    if(step>.035&&jolt<=0&&Math.abs(s.v)>.4){cue('bump',s,Math.min(1,step*5+Math.abs(s.v)*.08));jolt=.22}
    s.y=T.MathUtils.damp(s.y,(a+b)/2,22,dt)
    s.pitch=T.MathUtils.damp(s.pitch,-Math.atan2(a-b,BASE)+T.MathUtils.clamp(-push*.006,-.03,.04),16,dt)
  }

  function drive(s:Scooter,dt:number){
    const gas=leaving?0:Math.max(0,input.forward),back=leaving?0:Math.max(0,-input.forward)
    const brake=leaving||input.down('Space')
    pedals.gas=gas;pedals.brake=Math.abs(s.v)>.3&&(brake||back&&s.v>0)?1:0
    unstick(s)
    const before=s.v,most=Math.min(.62,Math.atan(BASE*GRIP/Math.max(.01,s.v*s.v)))
    // The bar turns more slowly at speed. Right is a smaller yaw.
    s.steer=T.MathUtils.damp(s.steer,-(leaving?0:input.right)*most,T.MathUtils.lerp(6.5,3.2,Math.min(1,Math.abs(s.v)/TOP)),dt)
    s.steer=T.MathUtils.clamp(s.steer,-Math.max(most,Math.abs(s.steer)-3*dt),Math.max(most,Math.abs(s.steer)-3*dt))
    if(brake) s.v-=Math.sign(s.v)*Math.min(Math.abs(s.v),BRAKE*dt)
    else if(back) s.v=s.v>.05?Math.max(0,s.v-BRAKE*dt):Math.max(-BACK,s.v-1.8*dt)
    else if(gas) s.v+=(s.v<0?BRAKE:GAS*(1-(s.v/TOP)**2)+.15)*dt
    else s.v-=Math.sign(s.v)*Math.min(Math.abs(s.v),(.7+Math.abs(s.v)*.12)*dt)
    const way=s.v<0?-1:1,cap=allowed(s,way)
    if(Math.abs(s.v)>cap) s.v=way*Math.max(cap,Math.abs(s.v)-15*dt)
    const steps=Math.ceil(dt/.016)
    moved=0
    if(Math.abs(s.v)>.01) for(let i=0;i<steps;i++) step(s,dt/steps)
    ground(s,dt)
    push=T.MathUtils.damp(push,(s.v-before)/Math.max(dt,.001),6,dt)
    down=T.MathUtils.damp(down,Math.abs(s.v)<.7&&!gas?1:0,9,dt)
    s.lean=T.MathUtils.damp(s.lean,-Math.atan(s.v*s.v*Math.tan(s.steer)/BASE/9.81)*1.05-down*.05,6,dt)
    engine=T.MathUtils.damp(engine,Math.abs(s.v)+gas*1.5,5,dt)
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
  const fits=(x:number,y:number,z:number,radius:number)=>!people.some(p=>Math.hypot(p.x-x,p.z-z)<.55)
    &&!world.intersectionWithShape({x,y:y+.98,z},{x:0,y:0,z:0,w:1},new R.Cylinder(.72,radius),undefined,undefined,undefined,undefined,c=>c!==me.body)
  /** Ground beside the scooter where a person fits: the left side first, as people do, then wider and wider. */
  function footing(s:Scooter):{x:number,y:number,z:number}|null{
    for(const [radius,near] of [[.42,false],[.31,true]] as const) for(const r of [.78,1.05,1.4,1.9,2.6,3.4]) for(const k of [1,-1,.75,-.75,1.3,-1.3,1.6,-1.6,.4,-.4,2,0]){
      const a=s.yaw+k*Math.PI/2,x=s.x+Math.sin(a)*(r+Math.abs(Math.cos(a-s.yaw))*.6),z=s.z+Math.cos(a)*(r+Math.abs(Math.cos(a-s.yaw))*.6)
      const under=floor(x,s.y+.45,z)
      if(!under||Math.abs(under.y-s.y)>.32||Math.hypot(x,z)>EDGE-1) continue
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
    mine=s;sure=0;
    safe={x:s.x,y:s.y,z:s.z,yaw:s.yaw,spot:{x:me.p.x,y:me.p.y,z:me.p.z}}
    phase='on';clock=0;leaving=false;push=0;down=1
    cue('helmet');cue('stand-up',s);cue('start',s)
    s.v=0
    me.body.setEnabled(false)
    from.copy(actor.root.position)
    fromTurn.copy(actor.root.quaternion)
    const side=(me.p.x-s.x)*Math.cos(s.yaw)-(me.p.z-s.z)*Math.sin(s.yaw)<0?-1:1
    via.set(s.x+Math.cos(s.yaw)*side*.62,s.y+.12,s.z-Math.sin(s.yaw)*side*.62)
  }
  /** Far enough away, or out of the picture, for a left scooter to go home. */
  function gone(s:Scooter){
    const d=Math.hypot(s.x-me.p.x,s.z-me.p.z)
    if(d>30||d<10) return d>30
    at.set(s.x,s.y+.6,s.z).project(ctx.camera)
    return s.left>40||at.z>1||Math.abs(at.x)>1.15||Math.abs(at.y)>1.15
  }
  function dismount(s:Scooter){
    const spot=footing(s)??(back(s)?footing(s)??safe!.spot:null)
    if(!spot){say('No room to get off here');leaving=false;return false}
    phase='off';clock=0;leaving=false
    s.v=0;s.left=0
    pedals.gas=pedals.brake=0
    cue('stop',s);cue('stand-down',s)
    s.boxed=[1,-1].every(way=>{
      const hit=world.castShape({x:s.x,y:s.y+MIDDLE,z:s.z},quat(s.yaw),{x:Math.sin(s.yaw)*way,y:0,z:Math.cos(s.yaw)*way},slim,0,1.5,false,undefined,undefined,s.body,undefined,c=>c!==me.body)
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
      const {scooter,range}=nearest()
      if(scooter&&range<REACH){
        if(request) request(scooters.indexOf(scooter))
        else mount(scooter)
      }else if(scooters.some(s=>taken.has(s)&&Math.hypot(s.x-me.p.x,s.z-me.p.z)<2.3)) say('Somebody just took it')
    }else if(phase==='riding') leaving=!leaving
  }
  window.addEventListener('keydown',ev=>{if(ev.code==='KeyE'&&!ev.repeat&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey) use()
    if(ev.code==='KeyH'&&!ev.repeat&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&phase==='riding'&&mine) cue('horn',mine)})

  function fitHat(body:Actor,h:T.Mesh,s:Scooter){
    body.root.updateMatrixWorld(true)
    h.quaternion.copy(body.root.quaternion).multiply(q.setFromEuler(e.set(0,0,-s.lean*LEVEL,'YXZ')))
    body.head.getWorldPosition(h.position).add(at.set(0,.058,.02).applyQuaternion(h.quaternion))
  }

  const grips=[new T.Vector3(),new T.Vector3()] as const,board=[new T.Vector3(),new T.Vector3()] as const,foot=new T.Vector3(),seated=new T.Matrix4(),seatAt=new T.Vector3()
  /** Puts the person on the seat, `t` of the way there. */
  function sit(s:Scooter,dt:number,t:number,body=actor,rest=down,acceleration=push){
    if(body===actor) seat=t
    poseOf(s,seated)
    toTurn.setFromRotationMatrix(seated)
    seatAt.copy(SEAT).sub(body.hips).applyMatrix4(seated)
    const {root}=body
    if(t>=1){root.position.copy(seatAt);root.quaternion.copy(toTurn)}
    const bar=steering(s).premultiply(seated)
    for(const i of [0,1]) grips[i].set(i?-.29:.29,1.055,.3).applyMatrix4(bar)
    for(const i of [0,1]) board[i].set(i?-.115:.115,.425,.06).applyMatrix4(seated)
    foot.set(.36,.1,.02).applyMatrix4(seated)
    foot.y=(floor(foot.x,s.y+.4,foot.z)?.y??s.y)+.1
    return {distance:0,speed:0,level:-s.lean*LEVEL*t,seat:T.MathUtils.smoothstep(t,.15,1),grips,board,foot,footDown:rest*T.MathUtils.smoothstep(t,.6,1),
      crouch:.3*t+T.MathUtils.clamp(acceleration*.02,-.09,.07)}
  }

  return {
    scooters,use,
    get seat(){return seat},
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
          taken.add(s);hidden.add(s);s.body.setEnabled(false)
          return
        }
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
    passenger(index:number,p:Pose,body:Actor,helmet:T.Mesh,dt:number){
      const s=scooters[index]
      body.animate(dt,sit(s,dt,p.seat,body,Math.abs(p.v)<.7?1:0,0))
      helmet.visible=p.seat>.75
      if(helmet.visible) fitHat(body,helmet,s)
    },
    /** Throttle and brake, 0 to 1, for the engine sound. */
    pedals,
    get phase(){return phase},get mine(){return mine},get moved(){return moved},get engine(){return engine},
    get note(){return noteFor>0?note:''},
    /** On foot: the free scooter in reach, and how far the nearest one is. */
    get offer(){
      const {scooter,range}=nearest()
      return phase==='foot'&&scooter?{scooter,range,ready:range<REACH}:null
    },
    /** For the tests: is there room to get off, and does the scooter touch anything? */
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
        if(s.left>20&&(s.boxed||surfaceAt(s.x,s.z)==='asphalt')&&gone(s)&&Math.hypot(s.home.x-me.p.x,s.home.z-me.p.z)>8){
          Object.assign(s,s.home,{lean:.08,steer:.25,pitch:0,v:0,boxed:false})
          settle(s)
        }
      }
      const s=mine
      if(!s){draw();return null}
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
          mine=null;phase='foot'
        }
      }else if(phase==='riding') actor.animate(dt,sit(s,dt,1))
      if(phase!=='foot') me.p.set(s.x,s.y,s.z)
      hat.visible=phase==='riding'||(phase==='on'&&t>.75)||(phase==='off'&&t<.2)
      if(hat.visible) fitHat(actor,hat,s)
      // The view comes round behind the rider, unless the mouse holds it.
      input.look.idle+=dt
      const behind=Math.PI-s.yaw,L=input.look
      const pull=phase==='on'?5:input.look.idle<1.4?0:Math.min(1,.25+Math.abs(s.v)/4)*3.4
      if(phase!=='off') L.heading+=wrap(behind-L.heading)*(1-Math.exp(-pull*dt))
      if(input.look.idle>1.4) L.pitch=T.MathUtils.damp(L.pitch,.13,1.5,dt)
      draw()
      const fast=Math.min(1,Math.abs(s.v)/TOP)
      return view.update(dt,{at:me.p,height:1.24,distance:phase==='off'?3.4:4.3+fast*1.1,yaw:L.heading,pitch:L.pitch,hold:12-fast*3,fov:52+fast*10})
    },
  }
}
export type Ride=ReturnType<typeof createRide>
