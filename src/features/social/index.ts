import {Vector3,Quaternion,Matrix4,type Bone} from 'three/webgpu'
import type {Feature,Game} from '../../core/feature'
import {street} from '../../people/social'
import type {Walker} from '../../people/routines'
import type {Vehicle} from '../../world/traffic/drive'
import {solveLimb} from '../../people/feet'
import {cue} from '../../audio'
import {vehicles} from './vehicle'
import {panel,voices} from './speech'

function start(game:Game){
  const {player,person,input,ride,events}=game,me=player.p
  const locals=game.people.entries.map(e=>e.person)
  const scene=street(locals),cars=vehicles(game),trip=cars.trip
  const ui=panel(game.camera,act),sound=voices()
  const aim=new Vector3(),eye=new Vector3(),chest=new Vector3(),hand=new Vector3()
  const rotation=new Quaternion(),matrix=new Matrix4(),up=new Vector3(0,1,0)
  const palm=person.root.getObjectByName('Bip01_R_Hand') as Bone
  const talkAt=new Vector3()
  let near:Walker|null=null,range=Infinity,honk=false,zoom=0
  let last:typeof scene.speech=null
  let announced:Vehicle|null=null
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
      if(trip.vehicle) cue('horn',me)
      return true
    }
    if(key==='E'){
      if(trip.vehicle){trip.give();return true}
      if(ride.phase!=='foot'||!cars.request()) return false
      announce()
      return true
    }
    if(ride.phase!=='foot'||trip.vehicle) return false
    if(key==='1'||key==='2'){
      const choice=key==='1'?'tea':'bye'
      if(!scene.answer(choice)) return false
      emit('talk',scene.target!,choice)
      return true
    }
    if(!near||scene.holding) return false
    const why=key==='F'?'talk':key==='G'&&range<=1.55?'shove':null
    if(!why||!scene.start(near,why)) return false
    if(why==='talk') talkAt.copy(me)
    emit(why,near,why)
    return true
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLElement&&e.target.closest('input,textarea,[contenteditable=true]')) return
    const key=e.code.replace(/^(Key|Digit)/,'')
    if(act(key)&&key==='E') e.stopImmediatePropagation()
  },true)
  function framePerson(p:Walker,dt:number){
    const a=Math.atan2(p.x-me.x,p.z-me.z)
    if((scene.phase==='ask'||scene.phase==='answer')&&player.speed===0&&!input.forward&&!input.right)
      person.root.rotation.y=a
    const t=scene.age
    if(scene.fight||scene.phase==='laugh'){
      const reach=Math.hypot(p.x-me.x,p.z-me.z)
      if(t<.38&&palm&&reach<1.65){
        const y=person.root.rotation.y
        const turn=Math.atan2(Math.sin(a-y),Math.cos(a-y))
        const toward=y+Math.max(-1,Math.min(1,turn))
        solveLimb(palm,hand.set(me.x+Math.sin(toward)*.64,me.y+1.31,me.z+Math.cos(toward)*.64),
          Math.sin(t*Math.PI/.38))
      }
    }
    if(zoom>0){
      chest.copy(me);chest.y+=1.5
      aim.set(p.x,p.y+p.routine.height-.23,p.z)
      eye.set(me.x-.86*Math.sin(a)+.48*Math.cos(a),me.y+1.62,me.z-.86*Math.cos(a)-.48*Math.sin(a))
      rotation.setFromRotationMatrix(matrix.lookAt(eye,aim,up))
      game.view.onboard(chest,eye,rotation,45,zoom)
    }
  }
  return {read:()=>({phase:scene.phase,target:scene.target?.routine.id,near:near?.routine.id,line:scene.speech?.text,
    vehicle:trip.vehicle?.id,offer:cars.offer?.vehicle.id,message:cars.message,zoom}),
    update(dt:number){
      scene.tick(dt)
      const active=allowed()
      const given=cars.update(dt,active)
      if(given){
        takeEvent(given,'return')
        announced=null
      }
      announce()
      if(!active&&scene.target) scene.end()
      const foot=ride.phase==='foot'&&!trip.vehicle
      if(active&&!trip.vehicle&&!given&&(!scene.speech||scene.target)){
        const trigger=scene.nearby(me,Math.abs(ride.mine?.v??player.speed),!foot,honk,dt)
        if(trigger) emit('bump',scene.target!,trigger)
      }
      honk=false
      near=null;range=2.35
      for(const p of locals){
        if(p.gesture.turn||scene.target||scene.speech) scene.pose(p,p.gesture)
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
      if(line&&line!==last) sound(line.who.index,line.mood)
      last=line
      if(scene.whistle) sound(0,'worried',true)
      ui.show(active?line?.who??null:null,active?line?.text??'':'',active?cars.message:'')
      let buttons=''
      if(active){
        if(trip.vehicle) buttons='RH'
        else if(scene.phase==='ask') buttons='12'
        else if(ride.phase==='riding') buttons=''
        else if(foot){
          if(near&&!scene.holding) buttons=range<=1.55?'FG':'F'
        }
        if(foot&&cars.offer&&(!cars.offer.reason||cars.offer.reason==='Driver is stopping')) buttons+='E'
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
