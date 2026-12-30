// Walking and running. Steps ease in and out, the body turns with weight, and the camera follows.
import {sense} from './settings'
import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type {SurfaceName} from './types'
import type {Floor} from './world'
import type {Chase} from './chase'
import {RUN,WALK,type Actor} from './body'
import {bodyMotion} from '../people/feet'
import {fallTime,gesture} from '../people/social'
import {reachable,TOWN} from '../world/maidan/area'
import {walkAround} from '../people/solid'

export const EDGE=TOWN
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

/** Keys held and the mouse. Shared by walking and riding. */
export function controls(canvas:HTMLCanvasElement){
  const keys=new Set<string>()
  const look={heading:Math.PI,pitch:.13,/** Seconds since the mouse last turned the view. */idle:99}
  /** Pitch bounds updated by the active view (wider when looking down on foot in first person). */
  const limits={min:-.45,max:.44}
  /** Thumb stick of a phone, -1 to 1. */
  const stick={right:0,forward:0,run:false}
  /** Who holds the player still at the moment: the start screen, a talk, the big map. */
  const holds=new Set<string>()
  window.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement) return
    if(e.target instanceof HTMLButtonElement){
      if(e.code==='Space') return
      if(/^Key[WASDEVMT]$|^Arrow/.test(e.code)) e.target.blur()
    }
    keys.add(e.code)
    if(e.code==='Space'||e.code.startsWith('Arrow')) e.preventDefault()
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>keys.clear())
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId)) return
    look.heading+=e.movementX*.005*sense('mouse')
    look.pitch=T.MathUtils.clamp(look.pitch+e.movementY*.004*sense('mouse'),limits.min,limits.max)
    look.idle=0
  }
  const down=(...codes:string[])=>Number(!holds.size&&codes.some(c=>keys.has(c)))
  const push=(n:number)=>holds.size?0:T.MathUtils.clamp(n,-1,1)
  return {look,limits,down,stick,holds,
    get forward(){return push(down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+stick.forward)},
    get right(){return push(down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stick.right)},
    get shift(){return down('ShiftLeft','ShiftRight')||Number(stick.run)}}
}
export type Controls=ReturnType<typeof controls>

export function walker(world:R.World,actor:Actor,input:Controls,view:Chase,floor:Floor){
  const {root,animate,eyes}=actor
  const p=new T.Vector3(0,0,-17.4)
  // Sweep the torso above step height. Probe vertically at the feet so the
  // many tiny triangles across a kerb cannot catch the character on a seam.
  const body=world.createCollider(R.ColliderDesc.cylinder(.72,.29).setTranslation(p.x,.94,p.z))
  const kcc=world.createCharacterController(.01)
  world.step()
  let course=Math.PI,speed=0,gain=0,turning=0,tip=0,moved=0,sway=0,ground:SurfaceName='asphalt'
  let first=false,through=0,stridePhase=0,breath=0
  const calmMotion=matchMedia('(prefers-reduced-motion:reduce)')
  const chest=new T.Vector3(),eye=new T.Vector3(),headPos=new T.Vector3(),facing=new T.Quaternion(),euler=new T.Euler()
  root.position.copy(p)
  // Build the limb-only mesh before look.prepare() compiles shaders, so switching to first person never stutters.
  eyes(true);eyes(false)

  function step(d:number,heading:number){return slide(d*Math.sin(heading),-d*Math.cos(heading))}
  const sweep=(dx:number,dz:number)=>{
    kcc.computeColliderMovement(body,{x:dx,y:0,z:dz})
    const m=kcc.computedMovement()
    return {x:m.x,z:m.z}
  }
  function slide(dx:number,dz:number){
    const delta=walkAround(world,p,dx,dz,sweep)
    const x=p.x+delta.x,z=p.z+delta.z
    if(!reachable(x,z)&&Math.hypot(x,z)>Math.hypot(p.x,p.z)) return 0
    const under=floor(x,p.y+.215,z)
    if(!under) return 0
    ground=under.name
    p.set(x,under.y,z)
    body.setTranslation({x,y:p.y+.94,z})
    return Math.hypot(delta.x,delta.z)
  }

  // Pushed, hit and knocked over; and the player's own push.
  const knock=gesture(),push=new T.Vector3()
  let hits=0,calm=0,rigged:T.Object3D|null=null,rig:ReturnType<typeof bodyMotion>|null=null
  function motion(){
    if(rigged!==actor.head){ // another character, another skeleton
      rigged=actor.head
      rig=bodyMotion(root,name=>root.getObjectByName('Bip01_'+name) as T.Bone)
    }
    return rig!
  }
  /** Somebody at this place hits the player. The third time within a few seconds he goes down. */
  function hit(x:number,z:number):'hit'|'miss'|'down'{
    if(knock.fall||knock.recoil>.5) return 'miss'
    push.set(p.x-x,0,p.z-z).normalize()
    if(!push.lengthSq()) push.set(-Math.sin(course),0,Math.cos(course))
    knock.recoil=1;knock.swing=0
    hits=calm>0?hits+1:1;calm=9
    if(hits<3) return 'hit'
    hits=0;knock.fall=.001;knock.side=0;knock.recoil=0
    const back={x:p.x+push.x,y:p.y+.8,z:p.z+push.z}
    knock.room=world.castRay(new R.Ray({x:p.x,y:p.y+.8,z:p.z},{x:push.x,y:0,z:push.z}),1.5,true,undefined,undefined,body)||!floor(back.x,p.y+.4,back.z)?.16:1
    // He falls away from the blow.
    if(!first) course=Math.atan2(-push.x,push.z)
    return 'down'
  }
  /** Thrown from a vehicle: down at once, on past (x,z) seen from behind, and up again. */
  function throwDown(x:number,z:number){
    if(knock.fall) return
    push.set(x-p.x,0,z-p.z).normalize()
    knock.fall=.001;knock.side=0;knock.recoil=0;knock.room=1
    if(!first) course=Math.atan2(push.x,-push.z)
  }
  function knocked(dt:number){
    calm-=dt
    if(knock.recoil){
      slide(push.x*knock.recoil*2.1*dt,push.z*knock.recoil*2.1*dt)
      knock.recoil=Math.max(0,knock.recoil-dt/.44)
    }
    if(knock.swing){knock.swing+=dt;if(knock.swing>.62) knock.swing=0}
    if(knock.fall){
      if(knock.fall<.5) slide(push.x*.7*dt,push.z*.7*dt)
      knock.fall+=dt
      if(knock.fall>=fallTime) knock.fall=0
    }
  }

  return {p,body,hit,throwDown,/** Lying or getting up. */get down(){return knock.fall>0},
    /** Push with both hands. */
    swing(){if(!knock.fall&&!knock.swing){knock.swing=.06;knock.shove=true}},
    get moved(){return moved},get ground(){return ground},get speed(){return speed},get course(){return course},
    /** True when walking through the player's own eyes. */
    get first(){return first},set first(on:boolean){first=on},
    /** 0 from behind, 1 all the way in first person. */
    get through(){return through},
    /** Sets initial first-person state without a transition, for restoring from storage on load. */
    snapView(on:boolean){first=on;through=on?1:0;eyes(on)},
    /** Resets transition blend when returning from a ride so first person glides in smoothly. */
    resetThrough(){through=0},
    /** Puts the player somewhere at once, standing still. */
    place(x:number,y:number,z:number,facingAngle=course){
      p.set(x,y,z)
      course=facingAngle;speed=gain=turning=0
      body.setTranslation({x,y:y+.94,z})
      root.position.copy(p)
    },
    update(dt:number,override?:number){
      const {forward,right,look,limits}=input
      const want=first?1:0
      through=T.MathUtils.clamp(through+Math.sign(want-through)*dt/.38,Math.min(want,through),Math.max(want,through))
      const part=T.MathUtils.smootherstep(through,0,1)
      if(first){
        limits.min=-.95;limits.max=1.32
      }else{
        limits.min=-.45;limits.max=.44
        if(look.pitch<-.45||look.pitch>.44) look.pitch=T.MathUtils.damp(look.pitch,T.MathUtils.clamp(look.pitch,-.45,.44),10,dt)
      }
      knocked(dt)
      const going=!knock.fall&&(override!==undefined||!!forward||!!right)
      const angle=override??look.heading+Math.atan2(right,forward)
      const inEyes=part>.5&&override===undefined
      let wanted=going?(input.shift&&override===undefined?RUN:WALK):0
      let swing=0,moveAngle=course
      if(inEyes){
        // In first person the body turns with the eyes, while stepping back or sideways moves without spinning backwards.
        const bodyTurn=wrap(look.heading-course)
        swing=bodyTurn*(1-Math.exp(-16*dt))
        course=wrap(course+swing)
        moveAngle=going?angle:course
        if(going){
          const rel=Math.cos(Math.atan2(right,forward))
          wanted*=T.MathUtils.lerp(.74,1,rel*.5+.5)
        }
        turning=0
      }else{
        const turn=wrap(angle-course)
        if(going){
          // Quick on the spot, wider at a run. A sharp turn costs speed first.
          const k=override!==undefined?14:T.MathUtils.lerp(13,6.5,Math.min(1,speed/RUN))
          if(override!==undefined) swing=turn*(1-Math.exp(-k*dt))
          else{
            // The turn itself starts softly, like the shoulders before the feet. No overshoot.
            const w=k*1.7
            turning+=(turn*w*w-2*w*turning)*Math.min(dt,1/w)
            swing=Math.abs(turning*dt)>Math.abs(turn)?turn:turning*dt
          }
          course=wrap(course+swing)
          wanted*=Math.max(.12,Math.cos(Math.min(Math.PI/2,Math.abs(turn))))
        }
        else turning=0
        moveAngle=course
      }
      // Weight: the push builds up and fades out, so nobody starts or stops like a machine.
      const snap=wanted<speed?15:speed<WALK?13:9
      for(let left=dt;left>1e-6;left-=.008){
        const h=Math.min(left,.008)
        gain+=((wanted-speed)*snap*snap-2*snap*gain)*h
        speed=Math.max(0,speed+T.MathUtils.clamp(gain,-11,8.5)*h)
      }
      if(!going&&speed<.03) speed=gain=0
      tip=T.MathUtils.damp(tip,T.MathUtils.clamp(gain*.011,-.075,.085),8,dt)
      moved=0
      if(speed>.01){
        const steps=Math.ceil(dt/.016)
        for(let i=0;i<steps;i++) moved+=step(speed*dt/steps,moveAngle)
        // Against a wall the legs stop too.
        const most=moved/Math.max(dt,.001)+.35
        if(speed>most){speed=most;gain=Math.min(0,gain)}
      }
      const real=dt?moved/dt:0
      sway=T.MathUtils.damp(sway,T.MathUtils.clamp((swing/Math.max(dt,.001))*real*.022,-.16,.16),7,dt)
      root.position.set(p.x,T.MathUtils.damp(root.position.y,p.y,20,dt),p.z)
      root.rotation.set(inEyes?0:Math.min(.09,Math.max(0,real-WALK)*.03)+tip*Math.min(1,real+.25),Math.PI-course,inEyes?0:sway)
      const body=motion()
      body.restore()
      animate(dt,{distance:moved,speed:real,seat:0})
      body.keep(knock)
      body.apply(knock,p.y)
      eyes(part>.5)
      const pace=T.MathUtils.smoothstep(real,WALK,RUN)
      const yaw=override??look.heading
      const focus=view.update(dt,{at:p,height:1.22,distance:3.2+pace*.55,yaw,pitch:T.MathUtils.clamp(look.pitch,-.45,.44),hold:9-pace*2,fov:50+pace*5})
      if(part>0){
        const stepLen=T.MathUtils.lerp(1.36,2.2,pace)
        stridePhase=(stridePhase+(moved/stepLen)*Math.PI*2)%(Math.PI*2)
        breath=(breath+dt*1.5)%(Math.PI*2)
        const walkAmt=T.MathUtils.smoothstep(real,.12,1.1)
        const bobScale=calmMotion.matches?.15:1
        const bobY=(-Math.cos(stridePhase*2)*T.MathUtils.lerp(.022,.042,pace)*walkAmt+Math.sin(breath)*.0035*(1-walkAmt))*bobScale
        const bobX=Math.sin(stridePhase)*T.MathUtils.lerp(.013,.022,pace)*walkAmt*bobScale
        const bobRoll=Math.sin(stridePhase)*T.MathUtils.lerp(.007,.013,pace)*walkAmt*bobScale
        const fpPitch=T.MathUtils.clamp(look.pitch,-.95,1.32)
        // Asked for every time: another character brings another head.
        actor.head.getWorldPosition(headPos)
        const eyeY=T.MathUtils.clamp(headPos.y+.08,p.y+1.56,p.y+1.68)+bobY
        // Eye height slightly forward of the neck so looking down shows chest, arms, legs and shoes without seeing an open collar.
        const fwd=.12+.045*T.MathUtils.smoothstep(fpPitch,.4,1.2)
        eye.set(headPos.x+Math.sin(yaw)*fwd+Math.cos(yaw)*bobX,eyeY,headPos.z-Math.cos(yaw)*fwd+Math.sin(yaw)*bobX)
        // Down on the ground the eyes sink and rise again, without rolling.
        const low=T.MathUtils.smoothstep(knock.fall,.1,.62)*(1-T.MathUtils.smoothstep(knock.fall,1.05,fallTime))
        if(low) eye.set(T.MathUtils.lerp(eye.x,p.x,low),T.MathUtils.lerp(eye.y,p.y+.66,low),T.MathUtils.lerp(eye.z,p.z,low))
        chest.set(p.x,p.y+T.MathUtils.lerp(1.35,.6,low),p.z)
        facing.setFromEuler(euler.set(-fpPitch,-yaw,bobRoll,'YXZ'))
        view.onboard(chest,eye,facing,64+pace*6,part)
      }
      return focus
    }}
}
export type Walker=ReturnType<typeof walker>
