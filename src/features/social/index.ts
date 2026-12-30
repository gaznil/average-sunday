import {Vector3,Quaternion,Matrix4} from 'three/webgpu'
import type {Feature,Game} from '../../core/feature'
import {street,type Point} from '../../people/social'
import {nearestPavement,onRoad} from '../../people/pavement'
import {solidsOf} from '../../people/solid'
import type {Walker} from '../../people/routines'
import type {Vehicle} from '../../world/traffic/drive'
import R from '@dimforge/rapier3d-compat'
import {cue} from '../../audio'
import {talk} from '../../audio/talk'
import {addressed} from '../../people/address'
import {AVATAR_BODIES} from '../../core/avatar'
import {vehicles} from './vehicle'
import {panel} from './speech'
import {KNOCK,SCOOTER,type Scooter} from '../../core/ride'
import {reachable} from '../../world/maidan/area.ts'

function start(game:Game){
  const {player,person,input,ride,events}=game,me=player.p
  const locals=game.people.entries.map(e=>e.person)
  const scene=street(locals),cars=vehicles(game),trip=cars.trip
  const ui=panel(act),voice=talk
  const aim=new Vector3(),eye=new Vector3(),chest=new Vector3()
  const rotation=new Quaternion(),matrix=new Matrix4(),up=new Vector3(0,1,0)
  const talkAt=new Vector3()
  let near:Walker|null=null,range=Infinity,honk=false,zoom=0
  let last:typeof scene.speech=null,voiced=false
  let announced:Vehicle|null=null
  let prevVeh:Vehicle|Scooter|null=null,prevX=0,prevZ=0,pushAdultTime=0
  function emit(name:string,who:Walker,action:string,vehicleId?:number){
    events.dispatchEvent(new CustomEvent(name,{detail:{
      id:who.routine.id,playerId:game.network?.read().id||'local',vehicleId,action,
      x:who.x,y:who.y,z:who.z,playerX:me.x,playerZ:me.z,text:scene.speech?.text
    }}))
  }
  function announce(){
    const v=trip.vehicle
    if(!v||announced===v) return
    announced=v
    scene.end()
    const p=cars.driver
    if(p) scene.speak(p,'take','annoyed')
    takeEvent(v,'take')
  }
  function takeEvent(v:Vehicle,action:'take'|'return'){
    events.dispatchEvent(new CustomEvent('take',{detail:{
      id:'driver',playerId:game.network?.read().id||'local',vehicleId:v.id,action,
      x:v.x,y:v.y??0,z:v.z,playerX:me.x,playerZ:me.z,text:scene.speech?.text
    }}))
  }
  function allowed(){
    return game.state.ready&&!game.params.cam&&!input.holds.size
  }
  function act(key:string){
    if(!allowed()) return false
    if(key==='H'&&(ride.phase==='riding'||trip.vehicle)){
      honk=true
      ui.done('H')
      if(trip.vehicle) cue('horn',me)
      return true
    }
    if(key==='E'){
      if(trip.vehicle){ui.done('R');trip.give();return true}
      if(ride.phase!=='foot'||!player.body.isEnabled()||!cars.request()) return false
      announce()
      return true
    }
    if(ride.phase!=='foot'||trip.vehicle||!player.body.isEnabled()) return false
    if(key==='1'||key==='2'){
      const choice=key==='1'?'tea':'bye'
      if(!scene.answer(choice)) return false
      emit('talk',scene.target!,choice)
      return true
    }
    if(!near||scene.holding||player.down) return false
    const why=key==='F'?'talk':key==='G'&&range<=1.55?'shove':null
    const road=onRoad(near,game.floor)
    if(!why||!scene.start(near,why,me,road)) return false
    ui.done(key)
    if(why==='shove') player.swing()
    if(why==='talk'&&!road) talkAt.copy(me)
    emit(why,near,why)
    return true
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLElement&&e.target.closest('input,textarea,[contenteditable=true]')) return
    const key=e.code.replace(/^(Key|Digit)/,'')
    if(act(key)&&key==='E') e.stopImmediatePropagation()
  },true)
  // Where people may go while they fight, chase or run away.
  const torso=new R.Cylinder(.6,.27),upright={x:0,y:0,z:0,w:1}
  const staticOnly=(c:R.Collider)=>!game.loose.has(c.handle)
  const space={me,foot:true,
    move(p:Walker,x:number,z:number,thrown=false){
      const step=Math.hypot(x-p.x,z-p.z)
      if(!step||!reachable(x,z,-3)) return 0
      const floor=game.floor(x,p.y+.45,z)
      if(!floor||Math.abs(floor.y-p.y)>.3) return 0
      const nearer=(q:Point,room:number)=>{const d=Math.hypot(q.x-x,q.z-z);return d<room&&d<Math.hypot(q.x-p.x,q.z-p.z)}
      if(!thrown&&nearer(me,.62)||locals.some(q=>q!==p&&nearer(q,.55))||(!thrown&&!!solidsOf(game.world)?.blocker(p,x,z))) return 0
      // Never in front of something that drives.
      if(!thrown&&game.traffic.vehicles.some(v=>Math.abs(v.v)>.7&&v.spots.some(s=>
        nearer({x:s.x+Math.sin(v.yaw)*v.v*.5,z:s.z+Math.cos(v.yaw)*v.v*.5},(v.model?.drive.half.x??.65)+.75)))) return 0
      // Somebody thrown starts against the bumper: the vehicle that threw him must not hold him where he stands.
      const own=thrown?(cars.car??ride.mine)?.body:undefined
      if(game.world.intersectionWithShape({x,y:floor.y+.95,z},upright,torso,undefined,undefined,player.body,undefined,c=>c!==own)) return 0
      p.x=x;p.z=z;p.y+=(floor.y-p.y)*Math.min(1,step*6)
      return step
    },
    clear(p:Walker,to:Point){
      const dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz)
      return d<.05||!game.world.castRay(new R.Ray({x:p.x,y:p.y+.8,z:p.z},{x:dx/d,y:0,z:dz/d}),d,true,undefined,undefined,player.body)
    },
    hit:(p:Walker)=>player.hit(p.x,p.z),
    pavement(point:Point&{y?:number},ignore?:Walker){
      if(!onRoad(point,game.floor)) return null
      const y=point.y??game.floor(point.x,1,point.z)?.y??0
      const solids=solidsOf(game.world)
      return nearestPavement({x:point.x,y,z:point.z},game.floor,spot=>{
        if(solids&&!solids.room(spot,ignore)) return false
        if(game.world.intersectionWithShape({x:spot.x,y:spot.y+.95,z:spot.z},upright,torso,undefined,undefined,undefined,undefined,staticOnly)) return false
        const dx=spot.x-point.x,dz=spot.z-point.z,d=Math.hypot(dx,dz)
        return d<.05||!game.world.castRay(new R.Ray({x:point.x,y:y+.8,z:point.z},{x:dx/d,y:0,z:dz/d}),d,true,undefined,undefined,undefined,undefined,staticOnly)
      })??null
    },
  }
  // Something else happened to the player, for example a bird above him: whoever is near has something to say.
  events.addEventListener('street-reaction',e=>{
    const {point,kind}=(e as CustomEvent<{point:Point;kind:'poop'|'crash'}>).detail
    scene.react(point,kind)
  })
  // The driver of a town vehicle somebody drove into. He stands where his vehicle is.
  events.addEventListener('driver-scold',e=>{
    const {x,y,z}=(e as CustomEvent<{x:number;y:number;z:number}>).detail
    scene.speak({index:0,x,y,z,yaw:0,length:0,routine:{id:'driver',height:1.5}} as unknown as Walker,'struck','annoyed')
  })
  /** The player's scooter or vehicle among the people: who sees it coming, and who is knocked over. */
  function collide(dt:number){
    const s=cars.car??(ride.phase==='riding'?ride.mine:null)
    if(!s){prevVeh=null;pushAdultTime=0;return}
    const sx0=prevVeh===s?prevX:s.x,sz0=prevVeh===s?prevZ:s.z
    prevVeh=s;prevX=s.x;prevZ=s.z
    const {half}=s.shape??SCOOTER,speed=Math.abs(s.v)
    const intentDir=s.v<-.05?-1:s.v>.05?1:(input.forward<-.1?-1:1)
    const ahead=s.yaw+(intentDir<0?Math.PI:0)
    const sin=Math.sin(ahead),cos=Math.cos(ahead)
    const moveDist=Math.hypot(s.x-sx0,s.z-sz0)
    const steps=Math.max(1,Math.min(8,Math.ceil(moveDist/.35)))
    const revving=Math.abs(input.forward)>.15
    const canStrike=speed>KNOCK||(half.z>=1.2&&revving&&(speed>.35||pushAdultTime>.12))||(revving&&pushAdultTime>.50)
    let nearBumper=false
    for(const p of locals){
      if(p.routine.child||p.routine.crossing||Math.abs(p.y-s.y)>.6) continue
      const dx0=p.x-s.x,dz0=p.z-s.z,along0=dx0*sin+dz0*cos,aside0=Math.abs(dx0*cos-dz0*sin)
      if(along0>=-half.z&&along0<=half.z+1.2&&aside0<half.x+.55) nearBumper=true
      let hit=false
      if(canStrike) for(let k=1;k<=steps;k++){
        const t=k/steps,cx=sx0+(s.x-sx0)*t,cz=sz0+(s.z-sz0)*t
        const dx=p.x-cx,dz=p.z-cz,along=dx*sin+dz*cos,aside=Math.abs(dx*cos-dz*sin)
        if(along<-half.z||along>half.z+8||aside>half.x+1.1) continue
        const gap=along-half.z-.22
        if(gap<=0&&aside<half.x+.24){
          if(!scene.strike(p,{x:cx,z:cz},ahead,speed)) continue
          cue('bump',p,1)
          // Realistic mass-weighted slowdown: bus > car/carrier > scooter/auto.
          s.v*=half.z>2.6?.86:half.z>=1.2?.62:.38
          emit('bump',p,'bump')
          hit=true
          break
        }
      }
      if(!hit&&(speed>.25||revving)){
        const gap=along0-half.z-.22
        if(along0>=-half.z&&gap>0&&gap<speed*.65+4.2&&aside0<half.x+1.1)
          scene.brace(p,s,ahead,speed<4.5||game.floor(p.x,p.y+.4,p.z)?.name==='footpath')
      }
    }
    if(revving&&nearBumper) pushAdultTime+=dt
    else pushAdultTime=0
  }
  function framePerson(p:Walker,dt:number){
    const a=Math.atan2(p.x-me.x,p.z-me.z)
    if((scene.phase==='ask'||scene.phase==='answer')&&player.speed===0&&!input.forward&&!input.right)
      person.root.rotation.y=a
    if(zoom>0){
      chest.copy(me);chest.y+=1.5
      aim.set(p.x,p.y+p.routine.height-.23,p.z)
      eye.set(me.x-.86*Math.sin(a)+.48*Math.cos(a),me.y+1.62,me.z-.86*Math.cos(a)-.48*Math.sin(a))
      rotation.setFromRotationMatrix(matrix.lookAt(eye,aim,up))
      game.view.onboard(chest,eye,rotation,45,zoom)
    }
  }
  return {read:()=>({phase:scene.phase,target:scene.target?.routine.id,near:near?.routine.id,line:scene.speech?.text,
    knocked:scene.victims.map(v=>[v.who.routine.id,v.stage]),vehicle:trip.vehicle?.id,offer:cars.offer?.vehicle.id,message:cars.message,zoom}),
    update(dt:number){
      const active=allowed()
      space.foot=ride.phase==='foot'&&!trip.vehicle&&player.body.isEnabled()
      if(active) collide(dt)
      scene.tick(dt,space)
      const given=cars.update(dt,active)
      if(given){
        takeEvent(given,'return')
        announced=null
      }
      announce()
      if(!active&&scene.target) scene.end()
      const foot=ride.phase==='foot'&&!trip.vehicle&&player.body.isEnabled()
      if(active&&honk){
        const activeVeh=cars.car??(ride.phase==='riding'?ride.mine:null)
        if(activeVeh) scene.scatter(activeVeh,activeVeh.yaw,activeVeh.shape?.half??SCOOTER.half)
      }
      if(active&&!trip.vehicle&&!given&&(!scene.speech||scene.target)){
        const trigger=scene.nearby(me,Math.abs(ride.mine?.v??player.speed),!foot,honk,dt)
        if(trigger) emit('bump',scene.target!,trigger)
      }
      honk=false
      near=null;range=2.35
      for(const p of locals){
        if(p.gesture.turn||p.gesture.controlled||scene.target||scene.speech||scene.victims.length) scene.pose(p,p.gesture)
        if(!active||!foot||p.routine.child||p.routine.crossing&&p.going) continue
        const d=Math.hypot(me.x-p.x,me.z-p.z)
        if(d<range){range=d;near=p}
      }
      let chat=scene.phase==='ask'||scene.phase==='answer'
      if(chat&&scene.target&&(Math.hypot(me.x-talkAt.x,me.z-talkAt.z)>.85||
        Math.hypot(me.x-scene.target.x,me.z-scene.target.z)>2.8)){
        scene.end();chat=false
      }
      zoom=player.speed>0||input.forward||input.right?0:chat?Math.min(1,zoom+dt*3):Math.max(0,zoom-dt*7)
      if(scene.target) framePerson(scene.target,dt)
      const line=scene.speech
      // To a woman the line is said as to a woman (D47). Its recording is another one, or none yet.
      const words=line?addressed(line.text,AVATAR_BODIES[person.avatar.body].female):''
      if(line&&line!==last){
        const {who}=line
        void voice.say(who.routine.id,words,line.mood,{get x(){return who.x},get y(){return who.y},get z(){return who.z},height:who.routine.height})
      }
      last=line
      if(voice.count||voiced){
        voice.update(game.camera.matrixWorld.elements)
        voiced=voice.count>0
        for(const p of locals) p.gesture.mouth=voice.mouth(p.routine.id)
        if(cars.driver) cars.driver.gesture.mouth=voice.mouth('driver')
      }
      ui.show(active?words:'',active?cars.message:'')
      let buttons=''
      if(active){
        if(trip.vehicle) buttons='RH'
        else if(foot&&scene.phase==='ask') buttons='12'
        else if(ride.phase==='riding') buttons=''
        else if(foot){
          if(near&&!scene.holding) buttons=range<=1.55?'FG':'F'
        }
        if(foot&&cars.offer) buttons+=!cars.offer.reason||cars.offer.reason==='Driver is stopping'?'E':'e'
      }
      ui.buttons(buttons,!!trip.vehicle||!!cars.offer)
    }}
}
export default {
  build(_ctx,parts){
    for(const part of parts) if('joinParking' in part&&typeof part.joinParking==='function') part.joinParking(parts)
  },
  start,
} satisfies Feature
