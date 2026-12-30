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
  /** `thrown`: not by his own will, so he does not look out for vehicles. */
  move(person:T,x:number,z:number,thrown?:boolean):number
  clear(person:T,point:Point):boolean
  hit(person:T):Hit
  /** Closest clear footpath when standing on the carriageway, or null off the road. */
  pavement?(point:Point&{y?:number},ignore?:T):Point|null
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
export function reactAt(events:EventTarget,point:Point,kind:keyof typeof WITNESSED){
  events.dispatchEvent(new CustomEvent('street-reaction',{detail:{point,kind}}))
}

/** Somebody a vehicle comes at: first he sees it, then he may be knocked over, and he gets up again. */
interface Victim<T> {who:T;home:Point;via?:Point|null;stage:'brace'|'down'|'back';age:number;yaw:number;fall:number;hold:number;vx:number;vz:number;room:number;blocked:number}
const WITNESSED={poop:'poop',crash:'crash'} as const

export function street<T extends Local>(people:T[],random=seededSpeech()){
  const say=dialogue(random)
  const traits=people.map(p=>personality(p.index,p.routine.temper))
  const helpers:{who:T;home:Point;via?:Point|null;moving:boolean;blocked:number}[]=[]
  const victims:Victim<T>[]=[]
  const witnesses:{who:T;mood:Mood;delay:number}[]=[]
  let now=0,next=0,age=0,phase:Phase='free',target:T|null=null
  let speech:{text:string;mood:Mood;who:T;start:number}|null=null
  let home:Point={x:0,z:0},via:Point|null=null,temper:Temper='laugh',mood:Mood='kind'
  let elapsed=0,blocked=0,windup=0,recoil=0,fall=0,side=0,room=1,pace=0,escape:Point=home
  let fighting=false,called=false,blows=0,struck=false
  function speak(who:T,topic:Topic,voice:Mood){
    const line=say(topic,voice,now,who.routine.id)
    if(line) speech={...line,who,start:now}
    return line?speech:null
  }
  function offRoad(p:T,dest:Point,space?:StreetSpace<T>){
    const spot=space?.pavement?.(p,p)??null
    if(spot&&space?.pavement?.(dest,p)){dest.x=spot.x;dest.z=spot.z}
    return spot
  }
  function leave(p:T,space?:StreetSpace<T>){
    via=offRoad(p,home,space)
    phase='return';age=0;blocked=0
  }
  function end(){
    phase='free';target=null;via=null;fighting=struck=false
    for(const h of helpers){h.moving=true;h.blocked=0}
  }
  function start(who:T,why:Trigger,me?:Point,road=false){
    if(who.routine.child||who.routine.crossing) return false
    const t=traits[who.index]
    if(!t||victims.some(v=>v.who===who)) return false
    const deliberate=why==='talk'||why==='shove'
    if(!deliberate&&(phase!=='free'||now<next||now<t.until)) return false
    if(why==='shove'&&target===who){
      if(fall||recoil>.18||phase==='return'||phase==='flee') return false
    }else{
      if(phase!=='free'&&phase!=='react') return false
      target=who;home={x:who.x,z:who.z};via=null;elapsed=0;blocked=0;windup=0
      fall=0;fighting=false;called=false;blows=0;pace=0
    }
    age=0
    t.heat=clamp(t.heat+(why==='talk'?-.4:why==='shove'?.34:.12))
    t.until=now+8;next=now+3
    mood=t.mood
    if(why!=='shove'){
      // Nobody stops for a chat on the asphalt: shout and walk off the road instead.
      phase=why==='talk'&&!road?'ask':'react'
      speak(who,why==='talk'&&road?'close':why,road?'annoyed':mood)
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
      const contact=d2<(riding?1.6:.62)**2&&(!riding||speed>=.15)
      const ahead=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)
      const blocking=p.length>0&&speed<.25&&d2<2.1&&ahead>.15&&ahead*ahead>d2*.62
      t.blocked=blocking?t.blocked+dt:0
      const trigger=horn?'horn':contact&&!t.near?'bump':riding&&speed>1.3&&d2<6.25?'close':t.blocked>.7?'block':null
      t.near=contact
      if(trigger&&d2<range&&now>=t.until){best=p;why=trigger;range=d2}
    }
    return best&&start(best,why)?why:null
  }
  /** A vehicle comes at him, `ahead` is where it drives. He turns to it and lifts his hands; the quick ones jump aside. */
  function brace(who:T,from:Point,ahead:number,jump=false,jumpSpeed=2.9){
    if(who.routine.child||who.routine.crossing||!traits[who.index]) return
    let v=victims.find(v=>v.who===who)
    if(v&&v.stage!=='brace') return
    if(!v){
      v={who,home:who===target?home:{x:who.x,z:who.z},stage:'brace',age:0,yaw:0,fall:0,hold:0,vx:0,vz:0,room:1,blocked:0}
      victims.push(v)
    }else v.age=Math.min(v.age,.5)
    // Jump aside away from vehicle centerline (or for runners); smart lateral/diagonal fallback happens in knocks().
    if((jump||traits[who.index].temper==='runner')&&Math.hypot(v.vx,v.vz)<jumpSpeed*.5){
      const raw=(who.x-from.x)*Math.cos(ahead)-(who.z-from.z)*Math.sin(ahead)
      const side=Math.sign(raw)||(who.index%2?1:-1)
      v.vx=side*Math.cos(ahead)*jumpSpeed;v.vz=-side*Math.sin(ahead)*jumpSpeed
    }
    v.yaw=toward(who,from)
  }
  /** Horn scatter: all nearby adults ahead and behind jump clear of the vehicle centerline. */
  function scatter(from:Point,ahead:number,half:{x:number;z:number}){
    const sin=Math.sin(ahead),cos=Math.cos(ahead)
    let closest:T|null=null,bestD=Infinity
    for(const p of people){
      if(p.routine.child||p.routine.crossing||!traits[p.index]) continue
      const dx=p.x-from.x,dz=p.z-from.z
      const along=dx*sin+dz*cos,aside=Math.abs(dx*cos-dz*sin)
      const inFront=along>=0&&along<=half.z+14&&aside<half.x+2.4
      const behind=along<0&&along>=-half.z-6&&aside<half.x+1.8
      if(!inFront&&!behind) continue
      brace(p,from,ahead,true,3.2)
      const d=Math.hypot(dx,dz)
      if(d<bestD){bestD=d;closest=p}
    }
    if(closest&&(!speech||now-speech.start>1.1)) speak(closest,'horn',traits[closest.index].mood)
    return !!closest
  }
  /** Knocked over by a vehicle that drives in the direction `ahead` with this speed. */
  function strike(who:T,from:Point,ahead:number,speed:number){
    brace(who,from,ahead)
    const v=victims.find(v=>v.who===who)
    if(!v||v.stage==='down') return false
    if(who===target) end()
    // Thrown forward & strongly aside so even a low-speed bus push clears the bumper and tyre path.
    const rawSide=(who.x-from.x)*Math.cos(ahead)-(who.z-from.z)*Math.sin(ahead)
    const side=(Math.sign(rawSide)||(who.index%2?1:-1))*Math.max(.48,Math.min(.75,Math.abs(rawSide)))
    const way=ahead+side*.85,fast=Math.min(13,Math.max(3.6,1.8+speed*1.15)) // clear of the bumper
    Object.assign(v,{stage:'down',age:0,fall:.001,hold:Math.min(1.3,speed*.13),yaw:way+Math.PI,vx:Math.sin(way)*fast,vz:Math.cos(way)*fast,room:1})
    const t=traits[who.index]
    t.heat=1;t.until=now+12;next=now+3
    speak(who,'hurt','worried')
    react(who,'crash',who,1.5)
    return true
  }
  /** Back on his feet: now he has something to say, each in his own way. */
  function rise(v:Victim<T>,space?:StreetSpace<T>){
    const {who}=v
    if(target){v.stage='back';v.age=0;v.via=offRoad(who,v.home,space);return}
    victims.splice(victims.indexOf(v),1)
    target=who;home=v.home;via=null;temper=traits[who.index].temper
    if(who.routine.id==='tea seller') temper='scold'
    elapsed=blocked=windup=recoil=fall=side=pace=age=blows=0
    called=false;struck=true;room=1
    fighting=temper==='fighter'||temper==='shove'
    if(fighting) temper='fighter'
    mood=temper==='runner'?'worried':'annoyed'
    if(temper==='runner'){
      phase='flee';speak(who,'flee','worried')
      escape={x:who.x-Math.sin(v.yaw)*16,z:who.z-Math.cos(v.yaw)*16}
    }else{
      phase=fighting?'chase':'call'
      speak(who,'struck','annoyed')
      if(temper==='caller') gather(who)
    }
  }
  function knocks(dt:number,space:StreetSpace<T>){
    for(let i=victims.length-1;i>=0;i--){
      const v=victims[i],p=v.who
      v.age+=dt
      if(v.stage!=='back') p.yaw+=turn(p.yaw,v.yaw)*(1-Math.exp(-(v.stage==='down'?26:13)*dt))
      if(v.vx||v.vz){
        const kept=Math.exp(-(v.stage==='down'?2.6:1.2)*dt)
        let moved=space.move(p,p.x+v.vx*dt,p.z+v.vz*dt,true)
        if(!moved&&v.stage==='brace'){
          const spd=Math.hypot(v.vx,v.vz),ang=Math.atan2(v.vx,v.vz)
          for(const off of [.55,-.55,1.1,-1.1,1.65,-1.65,Math.PI]){
            const nx=Math.sin(ang+off)*spd,nz=Math.cos(ang+off)*spd
            if(space.move(p,p.x+nx*dt,p.z+nz*dt,true)){v.vx=nx;v.vz=nz;moved=1;break}
          }
        }
        if(!moved) v.vx=v.vz=0
        v.vx*=kept;v.vz*=kept
        if(v.stage==='down'&&v.fall>.75) v.vx=v.vz=0
      }
      if(v.stage==='brace'){
        // It went past him.
        if(v.age>1.1){
          v.stage='back';v.age=0;v.vx=v.vz=0;v.via=offRoad(p,v.home,space)
          if(phase==='free'&&!speech) speak(p,'close',traits[p.index].temper==='runner'?'worried':'annoyed')
        }
      }else if(v.stage==='down'){
        if(v.fall<.02){
          const a=p.yaw+Math.PI
          v.room=space.clear(p,{x:p.x+Math.sin(a)*1.38,z:p.z+Math.cos(a)*1.38})?1:.16
        }
        if(v.fall>.88&&v.hold>0) v.hold-=dt // He lies there for a moment.
        else v.fall+=dt
        if(v.fall>=fallTime){v.fall=0;rise(v,space)}
      }else{
        if(!v.via&&v.age<1.3) continue // Shakes himself first, unless on the road.
        const went=walk(p,v.via??v.home,1.35,dt,space)
        v.blocked=went?0:v.blocked+dt
        if(v.via){
          if(distance(p,v.via)<.2||v.blocked>2){v.via=null;v.blocked=0}
        }else if(distance(p,v.home)<.12||v.blocked>3) victims.splice(i,1)
      }
    }
  }
  function react(point:Point,kind:keyof typeof WITNESSED,not?:T,after=0){
    witnesses.length=0
    const adults=people.filter(p=>!p.routine.child&&!p.routine.crossing&&p!==target&&p!==not&&!victims.some(v=>v.who===p)&&distance(p,point)<=(kind==='crash'?12:8))
    adults.sort((a,b)=>distance(a,point)-distance(b,point))
    for(const p of adults.slice(0,kind==='crash'?2:3)){
      const voice:Mood=kind==='crash'?'annoyed':traits[p.index].temper==='runner'?'worried':'joking'
      witnesses.push({who:p,mood:voice,delay:.07+after+witnesses.length*(kind==='crash'?1.9:.65)})
    }
    reaction=kind
    return witnesses.length
  }
  let reaction:keyof typeof WITNESSED='poop'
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
      if(witness.delay>0&&witness.delay<=dt) speak(witness.who,WITNESSED[reaction],witness.mood)
      witness.delay-=dt
      if(witness.delay< -1.9) witnesses.splice(i,1)
    }
    if(space) for(let i=helpers.length-1;i>=0;i--){
      const h=helpers[i],leaving=!target||phase==='return'||phase==='calm'||phase==='flee'
      if(leaving&&h.via===undefined) h.via=offRoad(h.who,h.home,space)
      const goal=leaving?(h.via??h.home):target!
      const stop=leaving?(h.via ? .2 : .1):1.05+i*.35
      h.moving=walk(h.who,goal,leaving?1.25:2.15,dt,space,stop)>0
      if(leaving){
        h.blocked=h.moving?0:h.blocked+dt
        if(h.via){
          if(distance(h.who,h.via)<=.22||h.blocked>2){h.via=null;h.blocked=0}
        }else if(distance(h.who,h.home)<=.11||h.blocked>2) helpers.splice(i,1)
      }
    }
    if(space) knocks(dt,space)
    const p=target
    if(!p) return
    if(phase==='ask'||phase==='answer'||phase==='react'||phase==='laugh'){
      recoil=Math.max(0,recoil-dt)
      if(space?.pavement?.(p,p)){leave(p,space);return}
      if(age>(phase==='ask'?12:2.5)) end()
      return
    }
    if(!space) {if(age>5) end();return}
    const {me}=space,r=distance(p,me)
    if(phase==='return'){
      pace=walk(p,via??home,1.35,dt,space)
      blocked=pace?0:blocked+dt
      if(via){
        if(distance(p,via)<.2||blocked>2){via=null;blocked=0}
      }else if(distance(p,home)<.12||blocked>3) end()
      return
    }
    if(phase==='calm'){
      if(space.pavement?.(p,p)||age>1.2) leave(p,space)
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
      const off=space.pavement?.(p,p)
      if(off) pace=walk(p,off,1.35,dt,space)
      if(age>4.6||r>24) settle(p)
      return
    }
    elapsed+=dt
    // Knocked over, he also goes after a vehicle, for a while.
    const reach=space.foot?0:1.5
    if(!space.foot&&(!struck||elapsed>7)||elapsed>=15||r>40||distance(p,home)>40||blocked>2||windup<=-.9){
      settle(p);return
    }
    if(temper==='fighter'&&!called&&elapsed>4&&r<2){
      gather(p);called=true
    }
    if(called&&elapsed>5&&helpers.some(h=>distance(h.who,p)<1.6)){
      settle(p);return
    }
    if(!space.foot&&r<=1.32+reach){ // He stands at the window and shouts.
      phase='call';age=0;speak(p,'dare','annoyed');return
    }
    if(r>1.32&&windup<=0){
      if(temper==='shove'){settle(p);return}
      if(phase!=='chase') speak(p,'chase','annoyed')
      phase='chase';pace=walk(p,me,3.95,dt,space,1.08+reach)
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
    const v=victims.find(v=>v.who===p)
    if(v){
      const talking=speech?.who===p
      Object.assign(g,{controlled:true,turn:0,speech:talking?now-speech!.start:0,lasts:talking?lasting(speech!.text):2.7,mood:v.stage==='back'?'annoyed':'worried',
        pace:v.stage==='brace'?Math.hypot(v.vx,v.vz):v.stage==='back'&&(v.via||v.age>1.3)&&!v.blocked?1.35:0,guard:v.stage==='brace'?1:0,swing:0,shove:false,recoil:0,fall:v.fall,side:0,room:v.room})
      return
    }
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
  return {brace,scatter,strike,get victims(){return victims},start,answer,tick,nearby,pose,end,speak,react,traits,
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
