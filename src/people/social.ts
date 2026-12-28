import {dialogue,type Mood,type Topic} from './dialogue.ts'
import {heard} from './spoken.ts'

export interface Point {x:number;z:number}
export type Temper='laugh'|'scold'|'shove'|'fighter'|'runner'|'caller'
export interface Local extends Point {
  index:number; yaw:number; length:number
  routine:{id:string; child?:boolean; temper?:Temper; crossing?:boolean}
}
export const fallTime=1.85
/** Seconds a line is shown: as long as it takes to say, and to read. */
export const lasting=(text:string)=>Math.max(2.2,.7+heard(text).length*.082)
export type Gesture = {
  mood:Mood; speech:number; turn:number; controlled:boolean; pace:number
  /** Open mouth while a voice is heard, null for a silent one. `lasts`: how long the line takes. */
  mouth:number|null; lasts:number
  guard:number; swing:number; shove:boolean; recoil:number; fall:number; side:number; room:number
}
export function gesture():Gesture {
  return {mood:'kind',speech:0,turn:0,controlled:false,pace:0,mouth:null,lasts:2.7,
    guard:0,swing:0,shove:false,recoil:0,fall:0,side:0,room:1}
}

type Trigger='bump'|'block'|'horn'|'close'|'talk'|'shove'
type Phase='free'|'react'|'ask'|'answer'|'laugh'|'push'|'stumble'|'fall'|'fight'|'chase'|'flee'|'call'|'calm'|'return'
type Hit='hit'|'miss'|'down'
interface StreetSpace<T> {
  me:Point; foot:boolean
  move(person:T,x:number,z:number):number
  clear(person:T,point:Point):boolean
  hit(person:T):Hit
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const moods:Mood[]=['kind','annoyed','joking','worried']
const temperaments:Temper[]=['laugh','scold','shove','fighter','runner','caller']
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const toward=(p:Point,q:Point)=>Math.atan2(q.x-p.x,q.z-p.z)
const turn=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))

export function personality(index:number,temper=temperaments[index%temperaments.length]){
  return {mood:moods[index%4],temper,heat:0,until:0,blocked:0,near:false}
}

/** Let the social feature find witnesses to an incident at this point. */
export function reactAt(events:EventTarget,point:Point,kind:'poop'){
  events.dispatchEvent(new CustomEvent('street-reaction',{detail:{point,kind}}))
}

export function street<T extends Local>(people:T[],random=seededSpeech()){
  const say=dialogue(random)
  const traits=people.map(p=>personality(p.index,p.routine.temper))
  const helpers:{who:T;home:Point;moving:boolean;blocked:number}[]=[]
  const witnesses:{who:T;mood:Mood;delay:number}[]=[]
  let now=0,next=0,age=0,phase:Phase='free',target:T|null=null
  let speech:{text:string;mood:Mood;who:T;start:number}|null=null
  let home:Point={x:0,z:0},temper:Temper='laugh',mood:Mood='kind'
  let elapsed=0,blocked=0,windup=0,recoil=0,fall=0,side=0,room=1,pace=0,escape:Point=home
  let fighting=false,called=false,blows=0
  function speak(who:T,topic:Topic,voice:Mood){
    const line=say(topic,voice,now,who.routine.id)
    if(line) speech={...line,who,start:now}
    return line?speech:null
  }
  function end(){
    phase='free';target=null;fighting=false
    for(const h of helpers){h.moving=true;h.blocked=0}
  }
  function start(who:T,why:Trigger,me?:Point){
    if(who.routine.child||who.routine.crossing) return false
    const t=traits[who.index]
    if(!t) return false
    const deliberate=why==='talk'||why==='shove'
    if(!deliberate&&(phase!=='free'||now<next||now<t.until)) return false
    if(why==='shove'&&target===who){
      if(fall||recoil>.18||phase==='return'||phase==='flee') return false
    }else{
      if(phase!=='free'&&phase!=='react') return false
      target=who;home={x:who.x,z:who.z};elapsed=0;blocked=0;windup=0
      fall=0;fighting=false;called=false;blows=0;pace=0
    }
    age=0
    t.heat=clamp(t.heat+(why==='talk'?-.4:why==='shove'?.34:.12))
    t.until=now+8;next=now+3
    mood=t.mood
    if(why!=='shove'){
      phase=why==='talk'?'ask':'react'
      speak(who,why,mood)
      return true
    }
    temper=t.temper
    if(who.routine.id==='tea seller') temper='scold'
    else if(t.heat>.82&&temper==='laugh') temper='scold'
    else if(t.heat>.82&&temper==='scold') temper='shove'
    fighting=temper==='fighter'||temper==='shove'
    if(me) who.yaw=toward(who,me)
    recoil=.44
    side=0
    if(++blows>1&&fighting){
      fall=.001
      side=who.index%2?-.9:0
      fighting=false
      phase='fall'
      speak(who,'hurt','worried')
    }else{
      phase=temper==='laugh'?'laugh':'push'
      mood=temper==='laugh'?'joking':temper==='runner'?'worried':'annoyed'
      speak(who,fighting?'dare':temper==='laugh'?'laugh':'shove',mood)
    }
    return true
  }
  function answer(choice:'tea'|'bye'){
    if(!target||phase!=='ask') return false
    phase='answer';age=0
    speak(target,choice,traits[target.index].mood)
    return true
  }
  function nearby(me:Point,speed:number,riding:boolean,horn:boolean,dt:number){
    if(phase!=='free'||now<next) return null
    let best:T|null=null, why:Trigger='bump', range=Infinity
    for(const p of people){
      if(p.routine.child||p.routine.crossing) continue
      const t=traits[p.index],dx=me.x-p.x,dz=me.z-p.z,d2=dx*dx+dz*dz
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
  function react(point:Point,kind:'poop'){
    witnesses.length=0
    const adults=people.filter(p=>!p.routine.child&&!p.routine.crossing&&p!==target&&distance(p,point)<=8)
    adults.sort((a,b)=>distance(a,point)-distance(b,point))
    for(const p of adults.slice(0,3)){
      const voice:Mood=traits[p.index].temper==='runner'?'worried':'joking'
      witnesses.push({who:p,mood:voice,delay:.07+witnesses.length*.65})
    }
    reaction=kind
    return witnesses.length
  }
  let reaction:'poop'='poop'
  function walk(p:T,goal:Point,speed:number,dt:number,space:StreetSpace<T>,stop=.1){
    const r=distance(p,goal)
    if(r<=stop) return 0
    const a=toward(p,goal),d=Math.min(r-stop,speed*dt)
    for(const steer of [0,.66,-.66,1.24,-1.24]){
      const yaw=a+steer
      const moved=space.move(p,p.x+Math.sin(yaw)*d,p.z+Math.cos(yaw)*d)
      if(moved>0){
        p.yaw+=turn(p.yaw,yaw)*(1-Math.exp(-12*dt))
        return moved/dt
      }
    }
    return 0
  }
  function gather(who:T){
    if(helpers.length) return
    const friends=people.filter(p=>p!==who&&!p.routine.child&&!p.routine.crossing&&p.routine.id!=='tea seller'&&distance(p,who)<7)
    friends.sort((a,b)=>distance(a,who)-distance(b,who))
    for(const p of friends.slice(0,2)) helpers.push({who:p,home:{x:p.x,z:p.z},moving:true,blocked:0})
  }
  function settle(who:T){
    phase='calm';age=0;windup=0;fighting=false
    speak(who,'calm','worried')
  }
  function tick(dt:number,space?:StreetSpace<T>){
    now+=dt;age+=dt;pace=0
    for(const p of people){
      const t=traits[p.index]
      if(t.heat>0) t.heat=Math.max(0,t.heat-dt*(space&&distance(p,space.me)>3?.085:.025))
    }
    if(speech&&now-speech.start>lasting(speech.text)) speech=null
    for(let i=witnesses.length-1;i>=0;i--){
      const witness=witnesses[i]
      if(witness.delay>0&&witness.delay<=dt) speak(witness.who,reaction,witness.mood)
      witness.delay-=dt
      if(witness.delay< -1.9) witnesses.splice(i,1)
    }
    if(space) for(let i=helpers.length-1;i>=0;i--){
      const h=helpers[i],leaving=!target||phase==='return'||phase==='calm'||phase==='flee'
      const goal=leaving?h.home:target!
      const stop=leaving?.1:1.05+i*.35
      h.moving=walk(h.who,goal,leaving?1.25:2.15,dt,space,stop)>0
      if(leaving){
        h.blocked=h.moving?0:h.blocked+dt
        if(distance(h.who,goal)<=.11||h.blocked>2) helpers.splice(i,1)
      }
    }
    const p=target
    if(!p) return
    if(phase==='ask'||phase==='answer'||phase==='react'||phase==='laugh'){
      recoil=Math.max(0,recoil-dt)
      if(age>(phase==='ask'?12:2.5)) end()
      return
    }
    if(!space) {if(age>5) end();return}
    const {me}=space,r=distance(p,me)
    if(phase==='return'){
      pace=walk(p,home,1.35,dt,space)
      blocked=pace?0:blocked+dt
      if(distance(p,home)<.12||blocked>3) end()
      return
    }
    if(phase==='calm'){
      if(age>1.2){phase='return';age=0;blocked=0}
      return
    }
    if(phase==='fall'){
      if(fall<.02){
        const a=p.yaw+Math.PI+side
        room=space.clear(p,{x:p.x+Math.sin(a)*1.38,z:p.z+Math.cos(a)*1.38})?1:.16
      }
      fall+=dt
      if(fall>=fallTime){fall=0;settle(p)}
      return
    }
    if(recoil>0){
      recoil=Math.max(0,recoil-dt)
      windup=0
      if(p.routine.id!=='tea seller'){
        const a=p.yaw+Math.PI, d=dt*(.55+recoil*3)
        pace=space.move(p,p.x+Math.sin(a)*d,p.z+Math.cos(a)*d)/dt
      }
      if(age>.12) phase='stumble'
      return
    }
    if(phase==='stumble'||phase==='push'){
      age=0
      if(temper==='runner'){
        phase='flee';speak(p,'flee','worried')
        const a=toward(me,p)
        escape={x:p.x+Math.sin(a)*18,z:p.z+Math.cos(a)*18}
      }else if(temper==='caller'){
        phase='call';speak(p,'call','worried');gather(p)
      }else if(fighting) phase='fight'
      else settle(p)
    }
    if(phase==='flee'){
      pace=walk(p,escape,3.65,dt,space)
      blocked=pace?0:blocked+dt
      if(age>5.5||blocked>1.4||distance(p,escape)<.2) settle(p)
      return
    }
    if(phase==='call'){
      if(age>4.6||r>24) settle(p)
      return
    }
    elapsed+=dt
    if(!space.foot||elapsed>=15||r>40||distance(p,home)>40||blocked>2||windup<=-.9){
      settle(p);return
    }
    if(temper==='fighter'&&!called&&elapsed>4&&r<2){
      gather(p);called=true
    }
    if(called&&elapsed>5&&helpers.some(h=>distance(h.who,p)<1.6)){
      settle(p);return
    }
    if(r>1.32&&windup<=0){
      if(temper==='shove'){settle(p);return}
      if(phase!=='chase') speak(p,'chase','annoyed')
      phase='chase';pace=walk(p,me,3.95,dt,space,1.08)
      blocked=pace?0:blocked+dt
      return
    }
    phase='fight'
    blocked=0
    p.yaw+=turn(p.yaw,toward(p,me))*(1-Math.exp(-13*dt))
    if(windup<=0){
      windup+=dt
      if(windup>=0) windup=.001
      return
    }
    const strike=windup<.32&&windup+dt>=.32
    windup+=dt
    if(strike&&r<1.28&&space.clear(p,me)){
      const hit=space.hit(p)
      speak(p,hit==='down'?'won':'hit','annoyed')
      if(hit==='down'){settle(p);return}
    }
    if(windup>.62){
      if(temper==='shove') settle(p)
      else windup=-.72
    }
  }
  function pose(p:T,g:Gesture){
    const main=p===target,helper=helpers.find(h=>h.who===p),witness=witnesses.find(w=>w.who===p&&w.delay<=0)
    const talking=speech?.who===p
    g.controlled=!!helper||main&&!['react','ask','answer','laugh'].includes(phase)
    g.turn=main?Number(!g.controlled):helper?Number(!helper.moving):talking||witness?1:0
    g.speech=talking?now-speech!.start:witness?Math.max(.01,-witness.delay):0
    g.mood=talking?speech!.mood:witness?.mood??mood
    g.lasts=talking?lasting(speech!.text):2.7
    g.pace=main?pace:helper?.moving?2:0
    g.guard=main&&phase==='fight'?1:helper&&!helper.moving||main&&phase==='call'?.75:0
    g.swing=main&&phase==='fight'?Math.max(0,windup):0
    g.shove=main&&temper==='shove'
    g.recoil=main?recoil/.44:0
    g.fall=main?fall:0
    g.side=main?side:0
    g.room=main?room:1
  }
  return {start,answer,tick,nearby,pose,end,speak,react,traits,
    get target(){return target},get phase(){return phase},get age(){return age},
    get speech(){return speech},get fight(){return fighting},
    get holding(){return phase==='ask'||phase==='answer'}}
}

function seededSpeech(){
  let seed=20261228
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export interface VehiclePoint extends Point {
  yaw:number;model?:{drive:{half:{x:number}};door:number}
}
export function doorAt(v:VehiclePoint,side:number,space=0,forward=0){
  const across=side*((v.model?.drive.half.x??.65)+space),along=(v.model?.door??0)+forward
  return {x:v.x+across*Math.cos(v.yaw)+along*Math.sin(v.yaw),
    z:v.z-across*Math.sin(v.yaw)+along*Math.cos(v.yaw)}
}
export function beside(me:Point,v:VehiclePoint){
  const dx=me.x-v.x,dz=me.z-v.z
  const lateral=dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw)
  const side=Math.sign(lateral)||1,door=doorAt(v,side)
  const range=Math.hypot(me.x-door.x,me.z-door.z)
  const atSide=Math.abs(lateral)>=(v.model?.drive.half.x??.65)-.15
  return range<=2?{side,door,range,atSide}:null
}

export function loan<T>(){
  let vehicle:T|null=null, age=0, returning=false
  function take(v:T){
    if(vehicle) return false
    vehicle=v; age=0; returning=false
    return true
  }
  function tick(dt:number){
    if(vehicle) age+=dt
  }
  return {take,tick,get vehicle(){return vehicle},get age(){return age},
    get returning(){return returning},give(){if(vehicle) returning=true},
    stay(){returning=false},
    finish(){vehicle=null;returning=false;age=0}}
}
