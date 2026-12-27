import {Vector3,Quaternion,Matrix4,type Bone} from 'three/webgpu'
import type {Feature,Game} from '../../core/feature'
import {street} from '../../people/social'
import type {Walker} from '../../people/routines'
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
  let near:Walker|null=null,range=Infinity,honk=false,zoom=0
  let last:typeof scene.speech=null
  function emit(name:string,who:Walker,action:string,vehicleId?:number){
    events.dispatchEvent(new CustomEvent(name,{detail:{
      id:who.routine.id,playerId:game.network?.read().id||'local',vehicleId,action,
      x:who.x,y:who.y,z:who.z,playerX:me.x,playerZ:me.z,text:scene.speech?.text
    }}))
  }
  function allowed(){
    return game.state.ready&&!game.params.cam&&input.holds.size===Number(input.holds.has('social'))+Number(input.holds.has('borrow'))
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
      if(scene.holding) return true
      const v=ride.phase==='foot'&&cars.offer()
      if(!v||!cars.take(v)) return false
      scene.end()
      const p=cars.driver
      p.x=v.x;p.z=v.z
      scene.speak(p,'take','annoyed')
      emit('take',p,'take',v.id)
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
    input.holds.add('social')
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
    if(scene.holding) person.root.rotation.y=a
    const t=scene.age
    if(scene.fight||scene.phase==='laugh'){
      if(t<.55&&palm) solveLimb(palm,hand.set(p.x,p.y+1.28,p.z),Math.sin(t*Math.PI/.55))
      if(scene.fight){
        const recoil=Math.sin(Math.PI*Math.max(0,Math.min(1,(t-.7)/1.35)))
        person.root.position.x-=Math.sin(a)*.4*recoil
        person.root.position.z-=Math.cos(a)*.4*recoil
        person.root.rotation.x-=.31*recoil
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
    vehicle:trip.vehicle?.id,offer:cars.offer()?.id,zoom}),
    update(dt:number){
      scene.tick(dt)
      const given=cars.update(dt)
      if(given){
        scene.speak(cars.driver,'give','kind')
        emit('take',cars.driver,'return',given.id)
      }
      const active=allowed()
      if(!active&&scene.target) scene.end()
      const foot=ride.phase==='foot'&&!trip.vehicle
      if(active&&!trip.vehicle&&!given&&(!scene.speech||scene.target)){
        const trigger=scene.nearby(me,Math.abs(ride.mine?.v??player.speed),!foot,honk,dt)
        if(trigger) emit('bump',scene.target!,trigger)
      }
      honk=false
      near=null;range=2.35
      for(const p of locals){
        if(p.gesture.turn||scene.target) scene.pose(p,p.gesture)
        if(!active||!foot||p.routine.child||p.routine.crossing&&p.going) continue
        const d=Math.hypot(me.x-p.x,me.z-p.z)
        if(d<range){range=d;near=p}
      }
      if(scene.holding) input.holds.add('social')
      else input.holds.delete('social')
      const chat=scene.phase==='ask'||scene.phase==='answer'
      zoom=chat?Math.min(1,zoom+dt*3):Math.max(0,zoom-dt*4)
      if(scene.target) framePerson(scene.target,dt)
      const line=scene.speech
      if(line&&line!==last) sound(line.who.index,line.mood)
      last=line
      if(scene.whistle) sound(0,'worried',true)
      ui.show(active?line?.who??null:null,active?line?.text??'':'')
      let buttons=''
      if(active){
        if(trip.vehicle) buttons='RH'
        else if(scene.phase==='ask') buttons='12'
        else if(ride.phase==='riding') buttons='H'
        else if(foot&&!scene.holding){
          if(near) buttons=range<=1.55?'FG':'F'
          if(cars.offer()) buttons+='E'
        }
      }
      ui.buttons(buttons,!!trip.vehicle||scene.holding||buttons.includes('E'))
    }}
}
export default {start} satisfies Feature
