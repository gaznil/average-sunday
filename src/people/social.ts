import {dialogue,type Mood,type Topic} from './dialogue.ts'

export interface Point {x:number;z:number}
export interface Local extends Point {index:number; yaw:number; routine:{id:string; child?:boolean}; length:number}
export type Gesture = {mood:Mood; speech:number; turn:number; reach:number; back:number; fall:number; gather:number}
export function gesture():Gesture {
  return {mood:'kind',speech:0,turn:0,reach:0,back:0,fall:0,gather:0}
}

type Trigger='bump'|'block'|'horn'|'close'|'talk'|'shove'
type Phase='free'|'react'|'ask'|'answer'|'laugh'|'push'|'stumble'|'fall'|'hold'|'whistle'|'rise'
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const moods:Mood[]=['kind','annoyed','joking','worried']
export function personality(index:number){
  return {mood:moods[index%4],temper:((index*37+17)%101)/101,heat:0,until:0,blocked:0,near:false}
}
export function street<T extends Local>(people:T[],random=Math.random){
  const say=dialogue(random)
  const traits=people.map(p=>personality(p.index))
  const crowd:T[]=[]
  let now=0, next=0, age=0, phase:Phase='free', target:T|null=null
  let speech:{text:string;mood:Mood;who:T;start:number}|null=null
  let fight=false, whistle=false
  function speak(who:T,topic:Topic,mood:Mood){
    const line=say(topic,mood,now)
    speech=line&&{...line,who,start:now}
    return speech
  }
  function end(){
    phase='free'; target=null; crowd.length=0; fight=false; speech=null
  }
  function start(who:T,why:Trigger){
    if(who.routine.child || (phase!=='free'&&phase!=='react')) return false
    const t=traits[who.index]
    if(!t) return false
    const deliberate=why==='talk'||why==='shove'
    if(!deliberate && (phase!=='free'||now<next||now<t.until)) return false
    target=who; age=0
    t.heat=clamp(t.heat+(why==='talk'?-.45:why==='shove'?.65:.23))
    t.until=now+9; next=now+3
    let mood:Mood=t.heat+t.temper>1.22?'annoyed':t.mood
    let topic:Topic=why
    phase=why==='talk'?'ask':'react'
    if(why==='shove'){
      fight=t.temper+t.heat>1.08
      phase=fight?'push':'laugh'
      topic=fight?'shove':'laugh'
      mood=fight?'annoyed':'joking'
      if(fight) for(const p of people){
        if(p!==who&&!p.routine.child&&Math.hypot(p.x-who.x,p.z-who.z)<8) crowd.push(p)
        if(crowd.length===3) break
      }
    }
    speak(who,topic,mood)
    return true
  }
  function answer(choice:'tea'|'bye'){
    if(!target||phase!=='ask') return false
    phase='answer'; age=0
    speak(target,choice,traits[target.index].mood)
    return true
  }
  function nearby(me:Point,speed:number,riding:boolean,horn:boolean,dt:number){
    let best:T|null=null, why:Trigger='bump', range=Infinity
    for(const p of people){
      if(p.routine.child) continue
      const t=traits[p.index], dx=me.x-p.x,dz=me.z-p.z,d2=dx*dx+dz*dz
      if(d2>81){t.near=false;t.blocked=0;continue}
      const contact=d2<(riding?1.6:.62)**2
      const ahead=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)
      const blocking=p.length>0&&speed<.25&&d2<2.1&&ahead>.15&&ahead*ahead>d2*.62
      t.blocked=blocking?t.blocked+dt:0
      const trigger=horn?'horn':contact&&!t.near?'bump':riding&&speed>1.3&&d2<6.25?'close':t.blocked>.7?'block':null
      t.near=contact
      if(trigger&&d2<range&&now>=t.until){best=p;why=trigger;range=d2}
    }
    return best&&start(best,why)?why:null
  }
  function tick(dt:number){
    now+=dt; age+=dt; whistle=false
    for(const t of traits) if(t.heat>0) t.heat=Math.max(0,t.heat-dt*.014)
    if(speech&&now-speech.start>2.7) speech=null
    if(!target) return
    if(!fight){
      if(age>=(phase==='ask'?12:2.8)) end()
      return
    }
    if(age>=5.4){end();return}
    if(age>=3.65&&phase!=='whistle'&&phase!=='rise'){
      whistle=true
      if(crowd.length) speak(crowd[0],'hold','worried')
    }
    phase=age<.55?'push':age<1.22?'stumble':age<2.25?'fall':age<3.65?'hold':age<4.08?'whistle':'rise'
  }
  // All offsets are absolute. They vanish on exit without moving a waypoint.
  function pose(p:T,g:Gesture){
    const main=p===target, bystander=crowd.includes(p)
    const talking=speech?.who===p
    g.turn=main||bystander||talking?1:0
    g.speech=talking?now-speech!.start:0
    if(talking) g.mood=speech!.mood
    g.gather=bystander?Math.min(clamp((age-.65)/2),clamp((5.4-age)/1.5)):0
    g.back=main&&(fight||phase==='laugh')?.32*Math.sin(Math.PI*clamp((age-.15)/.75)):0
    g.reach=main&&fight?Math.sin(Math.PI*clamp((age-.55)/.7)):g.gather
    g.fall=main&&fight?Math.min(clamp((age-1.25)/.78),clamp((5.25-age)/1.17)):0
  }
  return {start,answer,tick,nearby,pose,end,speak,traits,
    get target(){return target},get phase(){return phase},get age(){return age},
    get speech(){return speech},get whistle(){return whistle},get fight(){return fight},
    get holding(){return fight||phase==='ask'||phase==='answer'||phase==='laugh'}}
}

export interface VehiclePoint extends Point {id:number;kind:string;yaw:number;v:number;waited:number}
export function beside(me:Point,v:VehiclePoint){
  if((v.kind!=='auto'&&v.kind!=='car')||Math.abs(v.v)>.25||v.waited<.35) return false
  const dx=me.x-v.x,dz=me.z-v.z
  const side=Math.abs(dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw))
  return side>.58&&side<2.05&&Math.abs(dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw))<1.55
}

export function loan<T extends VehiclePoint>(){
  let vehicle:T|null=null, age=0, returning=false
  const driver={x:0,z:0}
  let door=1
  function take(me:Point,v:T){
    if(vehicle||!beside(me,v)) return false
    vehicle=v; age=0; returning=false
    door=(me.x-v.x)*Math.cos(v.yaw)-(me.z-v.z)*Math.sin(v.yaw)>0?-1:1
    driver.x=v.x; driver.z=v.z
    return true
  }
  function tick(dt:number){
    const v=vehicle
    if(!v) return
    age+=dt
    if(age>=45) returning=true
    if(age<.8){
      const dist=door*1.35*age/.8
      driver.x=v.x+dist*Math.cos(v.yaw);driver.z=v.z-dist*Math.sin(v.yaw)
    }else{
      const dx=v.x-driver.x,dz=v.z-driver.z,d=Math.hypot(dx,dz)
      if(d>2.6){
        const step=Math.min(d-2.6,dt*3.6)/d
        driver.x+=dx*step;driver.z+=dz*step
      }
    }
  }
  return {take,tick,driver,get vehicle(){return vehicle},get age(){return age},
    get returning(){return returning},give(){if(vehicle) returning=true},
    finish(){vehicle=null;returning=false;age=0}}
}
