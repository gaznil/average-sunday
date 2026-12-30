/** The soundscape on any audio context, so tools/audio can render it offline. */
import {autorickshaw,busStop,bushRows,crows,rainTree,roadTrees,stalls,teaStall} from '../world/street/placements.ts'
import type {SurfaceName} from '../core/types'
import {createRider} from './me.ts'
import {createMix} from './mix.ts'
import {createStartMorning,START_FILES} from './start.ts'
import {makeSounds} from './synth.ts'
import {AIR_BRAKE,drive,honk,KINDS,layers,newMotion,VEHICLE_HORNS,VEHICLE_LOOPS,type Motion,type VehicleKind} from './vehicles.ts'

export {START_FILES} from './start.ts'
export type {VehicleKind} from './vehicles.ts'

/** Engine sounds, which loop. */
export const LOOPS:string[]=VEHICLE_LOOPS
/** Long sounds of the place, played in pieces from here and there so that no repeat is heard. */
const BEDS=['rain','tin','leaves','drips','traffic','insects','frogs','murmur']
const four=(name:string)=>[1,2,3,4].map(i=>name+i)
const GROUNDS=['asphalt','paving','soil','grass'] as const
export const FILES:string[]=[...BEDS,...LOOPS,'auto-pass','bus-pass',...VEHICLE_HORNS,AIR_BRAKE,
  'start','stop','brake','skid','helmet','kick-up','kick-down','pour',...four('crow'),...four('clink'),...GROUNDS.flatMap(g=>four('step-'+g))]
export const REST_FILES:string[]=FILES.filter(name=>!START_FILES.includes(name))

export interface Point { x:number, y:number, z:number }
/** One moving vehicle. `fresh` is set each frame it reports in. `gas` and `brake` (0 to 1) are known only for a scooter somebody rides. */
export interface Vehicle { kind:VehicleKind, x:number, y:number, z:number, speed:number, gas?:number, brake?:number, fresh:boolean, age:number }
/** Single sounds the game asks for. Without a place they sound right at the ear. */
export type Cue='helmet'|'start'|'stop'|'stand-up'|'stand-down'|'bump'|'horn'|'tap'|'join'|'leave'|'crow'|'splat'
export interface CueEvent { name:Cue, at?:Point, strength:number }
/** Somebody else on foot, heard by their steps. */
export interface Feet extends Point { moved:number, ground:SurfaceName }
export interface Frame {
  /** How much the player's own tyres slide over the road, 0 to 1, and how fast they go, m/s. */
  skid?:{amount:number,speed:number}
  /** Somebody speaks near the player: the street steps back a little. */
  spoken?:boolean
  /** Metres walked in this frame. */
  moved:number
  ground:SurfaceName
  ear:Point
  forward:Point
  up:Point
  /** The player's feet, to tell whether there is a roof overhead. */
  at?:Point
  /** Single sounds asked for since the last frame. */
  cues?:CueEvent[]
  others?:Iterable<Feet>
  /** True before the game starts (intro / character screen): plays the warm Kannur morning scene and crossfades into the street. */
  starting?:boolean
  /** 0 day .. 1 night from TownClock. */
  night?:number
}

/** Loads a list of sound files into `buffers`, returning any missing names. */
export async function loadBatch(ctx:BaseAudioContext,names:readonly string[],buffers:Map<string,AudioBuffer>,base='/assets/sound/'){
  const missing:string[]=[]
  await Promise.all(names.map(async name=>{
    if(buffers.has(name)) return
    try{
      const reply=await fetch(base+name+'.mp3')
      if(!reply.ok) throw Error(reply.statusText)
      const buffer=await ctx.decodeAudioData(await reply.arrayBuffer())
      if(LOOPS.includes(name)){
        await new Promise(r=>setTimeout(r,0))
        buffers.set(name,seamless(ctx,buffer))
      }else buffers.set(name,buffer)
    }catch{missing.push(name)}
  }))
  return missing
}

/** Loaded sounds. Missing files are left out and named once. */
export async function load(ctx:BaseAudioContext,base='/assets/sound/'){
  const buffers=new Map<string,AudioBuffer>()
  const missing=await loadBatch(ctx,FILES,buffers,base)
  if(missing.length) console.warn(`Sound: ${missing.length} files missing (python tools/fetch_sounds.py): ${missing.join(', ')}`)
  return buffers
}

/** Overlaps the end of a recording with its own start, so that it loops without a click. */
export function seamless(ctx:BaseAudioContext,buffer:AudioBuffer){
  // MP3 files carry a little silence at both ends.
  const edge=Math.round(.06*buffer.sampleRate),input=buffer.getChannelData(0).subarray(edge,buffer.length-edge)
  const fade=Math.round(Math.min(1.5,input.length/buffer.sampleRate/4)*buffer.sampleRate),length=input.length-fade
  const out=ctx.createBuffer(1,length,buffer.sampleRate),data=out.getChannelData(0)
  data.set(input.subarray(0,length))
  for(let i=0;i<fade;i++){
    const a=i/fade*Math.PI/2
    data[i]=input[i]*Math.sin(a)+input[length+i]*Math.cos(a)
  }
  return out
}

interface Spot { panner:PannerNode, at:Point }
interface Layer { source:AudioBufferSourceNode, gain:GainNode }
interface Voice { spot:Spot, idle:Layer, run:Layer, filter:BiquadFilterNode, shelf:BiquadFilterNode, far:number, closing:number }
/** A vehicle that stood this long has switched its engine off. */
const OFF_AFTER=100
const SEGMENT=7,FADE=1.5
const curve=(f:(a:number)=>number)=>Float32Array.from({length:33},(_,i)=>f(i/32*Math.PI/2))
const FADE_IN=curve(Math.sin),FADE_OUT=curve(Math.cos)

export function createEngine(ctx:BaseAudioContext,buffers:Map<string,AudioBuffer>,params:{rain:boolean,time:string},vehicles:Set<Vehicle>,random=Math.random){
  const between=(a:number,b:number)=>a+random()*(b-a)
  const pick=<V>(list:V[])=>list[Math.floor(random()*list.length)]
  const gainNode=(value:number,to:AudioNode)=>{const g=ctx.createGain();g.gain.value=value;g.connect(to);return g}
  const filterNode=(type:BiquadFilterType,frequency:number,to:AudioNode)=>{
    const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=frequency;f.connect(to);return f
  }
  const glide=(param:AudioParam,value:number,time:number)=>param.setTargetAtTime(value,ctx.currentTime,time)

  const made=makeSounds(ctx)
  const {output,buses,duck}=createMix(ctx,made)
  // Smooth crossfade nodes between the warm morning start screen and the live street.
  const streetMix=gainNode(1,duck)
  const vehicleMix=gainNode(1,buses.vehicles)
  const morning=createStartMorning(ctx,buffers,made,buses.place,random)
  const rider=createRider(ctx,buffers,made,buses.me,params,random)

  const spots=new Set<Spot>()
  function move(panner:PannerNode,{x,y,z}:Point){
    if(panner.positionX){panner.positionX.value=x;panner.positionY.value=y;panner.positionZ.value=z}
    else panner.setPosition(x,y,z)
  }
  function spot(at:Point,ref:number,rolloff=1.2,to:AudioNode=streetMix):Spot{
    const panner=ctx.createPanner()
    panner.panningModel='equalpower';panner.distanceModel='inverse'
    panner.refDistance=ref;panner.rolloffFactor=rolloff
    move(panner,at);panner.connect(to)
    const s={panner,at};spots.add(s)
    return s
  }
  function drop(s:Spot){s.panner.disconnect();spots.delete(s)}

  function loop(name:string,to:AudioNode,rate=1){
    const buffer=buffers.get(name)
    if(!buffer) return null
    const source=ctx.createBufferSource()
    source.buffer=buffer;source.loop=true;source.playbackRate.value=rate
    source.connect(to);source.start(0,random()*buffer.duration)
    return source
  }
  /** Plays once. Returns null when the file is not there. */
  function shot(name:string|AudioBuffer,to:AudioNode,level:number,rate=1,delay=0){
    const buffer=typeof name==='string'?buffers.get(name):name
    if(!buffer) return null
    const source=ctx.createBufferSource(),gain=gainNode(level,to)
    source.buffer=buffer;source.playbackRate.value=rate
    source.connect(gain);source.start(ctx.currentTime+delay)
    source.addEventListener('ended',()=>gain.disconnect())
    return source
  }
  /** Plays once at a place. */
  function shotAt(name:string|AudioBuffer,at:Point,ref:number,level:number,to:AudioNode,rate=1,cut=0){
    const s=spot(at,ref,1.2,to),muffle=cut?filterNode('lowpass',cut,s.panner):null
    const source=shot(name,muffle??s.panner,level,rate)
    if(source) source.addEventListener('ended',()=>{muffle?.disconnect();drop(s)});else drop(s)
  }

  // Beds: pieces of a recording from anywhere in it, each fading into the next.
  // Always registered so progressive loading hydrates them cleanly as soon as each MP3 decodes.
  const scattered:{name:string,to:AudioNode,rate:number,next:number}[]=[]
  const scatter=(name:string,to:AudioNode,rate=1)=>{scattered.push({name,to,rate,next:0})}
  function pieces(){
    const now=ctx.currentTime
    for(const bed of scattered){
      if(bed.next>now+.5) continue
      const buffer=buffers.get(bed.name)
      if(!buffer) continue
      const first=bed.next===0,at=first?now:Math.max(now,bed.next)
      const length=Math.min(SEGMENT*between(.8,1.3),(buffer.duration-.2)/bed.rate),fade=Math.min(FADE,length/3)
      const source=ctx.createBufferSource(),gain=gainNode(first?1:0,bed.to)
      source.buffer=buffer;source.playbackRate.value=bed.rate
      if(!first) gain.gain.setValueCurveAtTime(FADE_IN,at,fade)
      gain.gain.setValueCurveAtTime(FADE_OUT,at+length-fade,fade)
      source.connect(gain)
      source.start(at,between(.06,Math.max(.07,buffer.duration-.1-length*bed.rate)),length*bed.rate)
      source.onended=()=>gain.disconnect()
      bed.next=at+length-fade
    }
  }

  // `wet` beds follow the rain, `dry` ones play when it has stopped.
  const wet:{gain:GainNode,rain:number,dry:number}[]=[]
  const level=(to:AudioNode,dry:number,rain:number)=>{const gain=gainNode(0,to);wet.push({gain,rain,dry});return gain}
  /** Two copies of one bed, left and right, for a wide sound with no place. */
  function wide(name:string,dry:number,rain:number,to:AudioNode=streetMix){
    const all=level(to,dry,rain)
    for(const side of [-.7,.7]){
      const pan=ctx.createStereoPanner();pan.pan.value=side;pan.connect(all);scatter(name,pan,between(.96,1.04))
    }
  }
  function placed(name:string,at:Point,ref:number,dry:number,rain:number,rolloff=1.2,cut=0,to:AudioNode=streetMix){
    const s=spot(at,ref,rolloff,to).panner
    const target=cut?filterNode('lowpass',cut,s):s
    scatter(name,level(target,dry,rain),between(.95,1.05))
  }
  const high=(p:{x:number,z:number},y:number)=>({x:p.x,y,z:p.z})
  const trees=[high(rainTree,4),...[0,3,5,8].map(i=>high({x:roadTrees[i][0],z:roadTrees[i][1]},4))]
  // Open rain goes dull and soft under a roof, and the tin takes over above you.
  const openRain=gainNode(1,streetMix),openTone=filterNode('lowpass',16000,openRain)
  const overhead=gainNode(0,streetMix)
  wide('rain',0,.45,openTone)
  wide('tin',0,.6,overhead)
  // Town traffic far off: warm low-passed city hum so it never reads as thin windy radio hiss.
  const town=gainNode(1,streetMix)
  const townWarm=filterNode('lowshelf',165,filterNode('lowpass',2400,town))
  townWarm.gain.value=2.5
  wide('traffic',.26,.14,townWarm)
  const roofs=[teaStall,...stalls,busStop]
  for(const s of roofs) placed('tin',high(s,2.3),2.5,0,.7,1.4)
  for(const tree of trees) placed('leaves',tree,5,0,.55,1.5)
  // Drips and evening insects trimmed gently above 3.6-4.2 kHz so dry beds stay warm without thin static hiss.
  for(const p of [trees[0],trees[1],high(teaStall,2.3),high(busStop,2.3)]) placed('drips',p,2.5,.30,0,1.4,4200)
  const green=bushRows.map(([x0,z0,x1,z1])=>({x:(x0+x1)/2,y:.4,z:(z0+z1)/2}))
  const nightBedGain=gainNode(params.time==='evening'?1:0,streetMix)
  for(const i of [0,3,5,7]) if(green[i]) placed('insects',green[i],9,.26,.10,1.2,3600,nightBedGain)
  for(const i of [1,6,8]) if(green[i]) placed('frogs',green[i],8,.28,.48,1.2,0,nightBedGain)
  const stall=high(teaStall,1.3),stallSpot=spot(stall,2,1.3)
  const talk=gainNode(.34,filterNode('lowpass',1500,stallSpot.panner))
  scatter('murmur',talk)
  const parkedAutoGain=gainNode(.3,spot(high(autorickshaw,.5),2,1.5,vehicleMix).panner)
  let parkedAutoLoop=loop(KINDS.auto.idle,parkedAutoGain)

  function hydrate(){
    morning.hydrate()
    if(!parkedAutoLoop) parkedAutoLoop=loop(KINDS.auto.idle,parkedAutoGain)
  }

  // One-shots, at uneven times.
  const next={crow:between(1,5),clink:between(.5,3),pour:between(2,8),pass:between(6,14),horn:between(4,10),mood:0}
  let clock=0,caws=0,perch:Point={x:0,y:0,z:0},call='crow1'
  const passing:{spot:Spot,angle:number,turn:number,left:number}[]=[]
  const voices=new Map<Vehicle,Voice>()
  const motions=new Map<Vehicle,Motion>()
  function motion(v:Vehicle){
    let m=motions.get(v)
    if(!m) motions.set(v,m=newMotion(v.speed,random))
    return m
  }
  let vehiclesHeard=-1e9

  function events(){
    // One crow calls a few times in its own voice, then all are quiet for long. None in the rain.
    if(clock>next.crow){
      if(params.rain) next.crow=clock+3
      else{
        if(caws<=0){
          caws=1+Math.floor(random()*4)
          perch=random()<.7?pick(crows.map(c=>({x:c.x,y:c.y??0,z:c.z}))):pick(trees)
          call='crow'+Math.ceil(random()*4)
        }
        shotAt(call,perch,6,between(.3,.55),streetMix,between(.94,1.06))
        next.crow=clock+(--caws>0?(buffers.get(call)?.duration??1)+between(.1,.5):between(6,19))
      }
    }
    if(clock>next.clink){
      next.clink=clock+between(1.5,9)
      shot('clink'+Math.ceil(random()*4),stallSpot.panner,between(.12,.35),between(.92,1.1))
    }
    if(clock>next.pour){
      next.pour=clock+between(9,24)
      shot('pour',stallSpot.panner,between(.25,.45),between(.93,1.07))
    }
    if(clock>next.mood){
      next.mood=clock+between(3,8)
      glide(town.gain,random()<.3?between(.15,.4):between(.75,1.2),2.5)
      glide(talk.gain,between(.14,.38),2)
    }
    // Unseen traffic round the circle, only while no real vehicle is driving.
    if(clock>next.pass){
      next.pass=clock+between(16,38)
      const bus=random()<.3,name=bus?'bus-pass':'auto-pass'
      if(clock-vehiclesHeard>5&&buffers.has(name)){
        const speed=bus?6:5,time=buffers.get(name)!.duration
        const s=spot({x:0,y:1,z:0},6,1.2,vehicleMix),angle=between(0,Math.PI*2)
        shot(name,s.panner,bus?.5:.4,between(.94,1.06))
        passing.push({spot:s,angle,turn:speed/17.4,left:time*1.1})
      }
    }
  }

  const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

  /** Distance on the ground. */
  const level2=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

  function traffic(dt:number,ear:Point,at?:Point){
    for(let i=passing.length-1;i>=0;i--){
      const p=passing[i]
      p.angle+=p.turn*dt;p.left-=dt
      // Clockwise seen from above, as traffic keeps left.
      p.spot.at={x:17.4*Math.sin(p.angle),y:1,z:-17.4*Math.cos(p.angle)}
      move(p.spot.panner,p.spot.at)
      if(p.left<=0){drop(p.spot);passing.splice(i,1)}
    }
    for(const v of vehicles){
      v.age=v.fresh?0:v.age+dt
      v.fresh=false
      if(v.age>=.3) continue
      // Buses let their air go as they stop.
      if(drive(motion(v),v.kind,v.speed,v.gas,dt)&&distance(v,ear)<45) shotAt(AIR_BRAKE,v,4,between(.3,.45),vehicleMix,between(.93,1.06),7000)
    }
    const live=[...vehicles].filter(v=>v.age<.3&&distance(v,ear)<70)
    // Mine is the ridden scooter I am sitting on; others that report pedals belong to other riders.
    const mine=live.find(v=>v.gas!==undefined&&(at?level2(v,at)<1:distance(v,ear)<9))??null
    const running=live.filter(v=>v!==mine&&motion(v).still<OFF_AFTER)
    const audible=new Set(running.sort((a,b)=>distance(a,ear)-distance(b,ear)).slice(0,4))
    if(audible.size) vehiclesHeard=clock
    for(const [vehicle,voice] of voices){
      if(audible.has(vehicle)) continue
      for(const layer of [voice.idle,voice.run]){
        glide(layer.gain.gain,0,.08)
        layer.source.stop(ctx.currentTime+.4)
      }
      voice.run.source.onended=()=>{
        voice.idle.gain.disconnect();voice.run.gain.disconnect();voice.shelf.disconnect();voice.filter.disconnect();drop(voice.spot)
      }
      voices.delete(vehicle)
    }
    for(const vehicle of audible){
      const kind=KINDS[vehicle.kind]
      const far=distance(vehicle,ear)
      let voice=voices.get(vehicle)
      if(!voice){
        if(!buffers.has(kind.idle)||!buffers.has(kind.run)) continue
        const s=spot({x:vehicle.x,y:vehicle.y,z:vehicle.z},kind.ref,1.4,vehicleMix)
        const filter=filterNode('lowpass',kind.cut,s.panner),shelf=filterNode('lowshelf',180,filter)
        shelf.gain.value=kind.weight
        const layer=(name:string):Layer=>{const gain=gainNode(0,shelf);return {gain,source:loop(name,gain)!}}
        voice={spot:s,idle:layer(kind.idle),run:layer(kind.run),filter,shelf,far,closing:0}
        voices.set(vehicle,voice)
      }
      voice.spot.at={x:vehicle.x,y:vehicle.y+.6,z:vehicle.z}
      move(voice.spot.panner,voice.spot.at)
      // Doppler, a little stronger than life: WebAudio no longer does it.
      if(dt>0) voice.closing+=((voice.far-far)/dt-voice.closing)*Math.min(1,dt*8)
      voice.far=far
      const bend=1+1.5*Math.max(-20,Math.min(20,voice.closing))/343
      const sound=layers(motion(vehicle),vehicle.kind,clock)
      for(const [layer,to] of [[voice.idle,sound.idle],[voice.run,sound.run]] as const){
        glide(layer.source.playbackRate,to.rate*bend,.06)
        glide(layer.gain.gain,kind.gain*to.level,.07)
      }
      // The air takes the high tones first.
      glide(voice.filter.frequency,Math.max(500,kind.cut/(1+far/13)),.1)
    }
    // Now and then one of those near sounds its horn, never one on top of another.
    if(clock>next.horn){
      next.horn=clock+2
      const near=[...audible].filter(v=>distance(v,ear)>5&&distance(v,ear)<35&&Math.abs(v.speed)>1)
      if(near.length){
        const v=pick(near)
        blow(v,v,between(.32,.55),vehicleMix)
        next.horn=clock+between(7,19)
      }
    }
    return mine
  }
  /** One voice per horn: the go that still sounds, by vehicle. */
  const sounding=new Map<Vehicle|'me',()=>void>()
  /** The horn of one vehicle, from where it is. */
  function blow(v:Vehicle,at:Point,level:number,to:AudioNode){
    const s=spot(at,8,1.2,to),muffle=filterNode('lowpass',7000,s.panner)
    sounding.get(v)?.()
    const go=honk(ctx,buffers,v.kind,motion(v).horn,muffle,level,random)
    if(!go){muffle.disconnect();drop(s);return}
    sounding.set(v,go.cut)
    go.last.addEventListener('ended',()=>{muffle.disconnect();drop(s)})
  }

  const under=(ground:SurfaceName)=>ground==='asphalt'||ground==='marking'?'asphalt':ground==='soil'||ground==='laterite'?'soil':ground==='grass'||ground==='leaves'?'grass':'paving'
  interface Gait { walked:number, last:string }
  const gaits=new WeakMap<object,Gait>(),own:Gait={walked:.45,last:''}
  /** One footfall when a stride is full: the sound to play, or null. */
  function stride(gait:Gait,dt:number,moved:number,ground:SurfaceName){
    if(moved<=0){gait.walked=.45;return null}
    gait.walked+=moved
    const length=moved/Math.max(dt,.001)>2?.95:.72
    if(gait.walked<length) return null
    gait.walked=Math.min(gait.walked-length,length)
    let name=gait.last
    while(name===gait.last) name=`step-${under(ground)}${Math.ceil(random()*4)}`
    gait.last=name
    return {name,level:between(.22,.34)*(length>.8?1.25:1),rate:between(.92,1.08)}
  }
  function steps(dt:number,frame:Frame){
    const step=stride(own,dt,frame.moved,frame.ground)
    if(step) shot(step.name,buses.me,step.level,step.rate)
    for(const other of frame.others??[]){
      let gait=gaits.get(other)
      if(!gait) gaits.set(other,gait={walked:.45,last:''})
      const theirs=stride(gait,dt,other.moved,other.ground)
      if(theirs&&distance(other,frame.ear)<30) shotAt(theirs.name,other,3,theirs.level*1.6,buses.me,theirs.rate)
    }
  }

  let variant=0
  function play({name,at,strength}:CueEvent,ear:Point,player?:Point){
    variant++
    const rate=between(.96,1.04)
    /** Yours at the ear; somebody else's where it happens. */
    const sound=(what:string|AudioBuffer,gain:number,delay=0,speed=rate)=>{
      if(at&&distance(at,ear)>9){if(!delay) shotAt(what,at,4,gain*1.5,buses.me,speed)}
      else shot(what,buses.me,gain,speed,delay)
    }
    // Only my own key turns my engine.
    const mine=!at||!player||level2(at,player)<1.5
    // Getting on happens in one frame; the sounds follow one another as the body does.
    if(name==='helmet') sound('helmet',.45)
    else if(name==='stand-up') sound('kick-up',.4,.3)
    else if(name==='stand-down') sound('kick-down',.4,.55)
    else if(name==='start'){sound('start',.6,.5);if(mine) rider.start(1.35)}
    else if(name==='stop'){sound('stop',.55);if(mine) rider.stop()}
    else if(name==='bump') sound(made.bump[variant%3],.25+.55*Math.max(0,Math.min(1,strength)))
    else if(name==='horn'){
      // The horn of whichever vehicle is at that place.
      // The nearest one: another that stands beside it keeps its own horn.
      const v=at&&[...vehicles].filter(v=>level2(v,at)<1.5).sort((a,b)=>level2(a,at)-level2(b,at))[0]
      if(at&&distance(at,ear)>9){if(v) blow(v,at,.6,buses.me)}
      else{
        const key=v??'me'
        sounding.get(key)?.()
        const go=honk(ctx,buffers,v?.kind??'scooter',v?motion(v).horn:0,buses.me,.55,random)
        if(go) sounding.set(key,go.cut)
      }
    }
    else if(name==='tap') shot(made.tap[variant%2],buses.me,.45)
    else if(name==='join') shot(made.join,buses.me,.3)
    else if(name==='leave') shot(made.leave,buses.me,.3)
    else if(name==='crow'){
      const callName='crow'+((variant%4)+1)
      shotAt(callName,at??ear,7,between(.36,.58)*Math.max(.3,Math.min(1.2,strength)),buses.me,between(.93,1.07),4500)
    }else if(name==='splat'){
      shot(made.splat,buses.me,.62*Math.max(.4,Math.min(1.2,strength)),between(.94,1.06))
    }
  }

  function listen({ear,forward,up}:Frame){
    const l=ctx.listener
    if(l.positionX){
      l.positionX.value=ear.x;l.positionY.value=ear.y;l.positionZ.value=ear.z
      l.forwardX.value=forward.x;l.forwardY.value=forward.y;l.forwardZ.value=forward.z
      l.upX.value=up.x;l.upY.value=up.y;l.upZ.value=up.z
    }else{l.setPosition(ear.x,ear.y,ear.z);l.setOrientation(forward.x,forward.y,forward.z,up.x,up.y,up.z)}
  }

  // Tyres on the road: silent until something slides.
  const skidding=ctx.createGain(),skidTone=filterNode('lowpass',5200,skidding)
  skidding.gain.value=0;skidding.connect(buses.me)
  let skidLoop:AudioBufferSourceNode|null=null
  function skids(skid?:Frame['skid']){
    const amount=skid?.amount??0
    if(!skidLoop&&amount>0) skidLoop=loop('skid',skidTone)??null
    glide(skidding.gain,amount*(params.rain?.3:1)*1.5,amount?.05:.12)
    if(skidLoop) glide(skidLoop.playbackRate,.82+Math.min(1,(skid?.speed??0)/15)*.24+amount*.08,.08)
  }

  let raining:boolean|null=null,rank=0,roofed=false,wasStarting:boolean|null=null
  return {
    output,buses,hydrate,
    update(dt:number,frame:Frame){
      clock+=dt
      const starting=frame.starting===true
      if(starting!==wasStarting){
        const initial=wasStarting===null
        wasStarting=starting
        const targetStreet=starting?.12:1
        const targetVeh=starting?.20:1
        if(initial){
          streetMix.gain.setValueAtTime(targetStreet,ctx.currentTime)
          vehicleMix.gain.setValueAtTime(targetVeh,ctx.currentTime)
        }else{
          glide(streetMix.gain,targetStreet,.75)
          glide(vehicleMix.gain,targetVeh,.75)
        }
      }
      morning.update(dt,starting)
      if(params.rain!==raining){
        for(const w of wet) w.gain.gain.setTargetAtTime(params.rain?w.rain:w.dry,ctx.currentTime,raining===null?.05:1)
        raining=params.rain
      }
      const n=frame.night??(params.time==='evening'?1:0)
      glide(nightBedGain.gain,n>.35?Math.min(1,(n-.35)/.65):0,.8)
      listen(frame)
      pieces()
      events()
      for(const cue of frame.cues??[]) play(cue,frame.ear,frame.at)
      const mine=traffic(dt,frame.ear,frame.at)
      rider.update(dt,mine,()=>shot('brake',buses.me,.16,between(.95,1.08)))
      glide(duck.gain,(1-.38*rider.amount)*(frame.spoken?.6:1),.25)
      const at=frame.at??frame.ear,roof=roofs.some(r=>Math.hypot(r.x-at.x,r.z-at.z)<2.6)
      if(roof!==roofed){
        roofed=roof
        glide(openRain.gain,roof?.45:1,.3);glide(openTone.frequency,roof?2200:16000,.3);glide(overhead.gain,roof?1:0,.3)
      }
      steps(dt,frame)
      skids(frame.skid)
      // Head-related panning costs the most, so only the four nearest sources get it.
      rank-=dt
      if(rank<=0){
        rank=.5
        ;[...spots].sort((a,b)=>distance(a.at,frame.ear)-distance(b.at,frame.ear)).forEach((s,i)=>{
          const model=i<4?'HRTF':'equalpower'
          if(s.panner.panningModel!==model) s.panner.panningModel=model
        })
      }
    },
  }
}
