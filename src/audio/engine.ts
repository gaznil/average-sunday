/** The soundscape on any audio context, so tools/audio can render it offline. */
import {autorickshaw,busStop,bushRows,crows,rainTree,roadTrees,stalls,teaStall} from '../world/street/placements'
import type {SurfaceName} from '../core/types'

const BEDS=['rain','tin','leaves','drips','traffic','insects','frogs','murmur','auto-idle'] as const
const four=(name:string)=>[1,2,3,4].map(i=>name+i)
const GROUNDS=['asphalt','paving','soil','grass'] as const
export const FILES:string[]=[...BEDS,'auto-pass','bus-pass','horn1','horn2','horn3',...four('crow'),...four('clink'),...GROUNDS.flatMap(g=>four('step-'+g))]

export interface Point { x:number, y:number, z:number }
export type VehicleKind='auto'|'car'|'bus'|'scooter'
/** One moving vehicle. `fresh` is set each frame it reports in. `gas` and `brake` (0 to 1) are known only for a scooter somebody rides. */
export interface Vehicle { kind:VehicleKind, x:number, y:number, z:number, speed:number, gas?:number, brake?:number, fresh:boolean, age:number }
/** Single sounds the game asks for. Without a place they sound right at the ear. */
export type Cue='helmet'|'start'|'stop'|'stand-up'|'stand-down'|'bump'|'horn'|'tap'|'join'|'leave'
export interface CueEvent { name:Cue, at?:Point, strength:number }
/** Somebody else on foot, heard by their steps. */
export interface Feet extends Point { moved:number, ground:SurfaceName }
export interface Frame {
  /** Metres walked in this frame. */
  moved:number
  ground:SurfaceName
  ear:Point
  forward:Point
  up:Point
}

/** Loaded sounds. Missing files are left out and named once. */
export async function load(ctx:BaseAudioContext,base='/assets/sound/'){
  const buffers=new Map<string,AudioBuffer>(),missing:string[]=[]
  await Promise.all(FILES.map(async name=>{
    try{
      const reply=await fetch(base+name+'.mp3')
      if(!reply.ok) throw Error(reply.statusText)
      const buffer=await ctx.decodeAudioData(await reply.arrayBuffer())
      buffers.set(name,(BEDS as readonly string[]).includes(name)?seamless(ctx,buffer):buffer)
    }catch{missing.push(name)}
  }))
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
interface Voice { spot:Spot, source:AudioBufferSourceNode, gain:GainNode, filter:BiquadFilterNode }
const ENGINES:Record<VehicleKind,{rate:number,cut:number,gain:number}>={
  auto:{rate:1,cut:7000,gain:.55},car:{rate:.8,cut:700,gain:.4},bus:{rate:.62,cut:900,gain:.7},scooter:{rate:1.55,cut:4500,gain:.35},
}

export function createEngine(ctx:BaseAudioContext,buffers:Map<string,AudioBuffer>,params:{rain:boolean,time:string},vehicles:Set<Vehicle>,random=Math.random){
  const between=(a:number,b:number)=>a+random()*(b-a)
  const pick=<V>(list:V[])=>list[Math.floor(random()*list.length)]
  const gainNode=(value:number,to:AudioNode)=>{const g=ctx.createGain();g.gain.value=value;g.connect(to);return g}
  const filterNode=(type:BiquadFilterType,frequency:number,to:AudioNode)=>{
    const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=frequency;f.connect(to);return f
  }

  // Everything goes into one bus, a gentle compressor, then the output level (fade in and mute).
  const output=gainNode(1,ctx.destination)
  const compressor=ctx.createDynamicsCompressor()
  compressor.threshold.value=-16;compressor.knee.value=10;compressor.ratio.value=3
  compressor.attack.value=.005;compressor.release.value=.25
  compressor.connect(output)
  const bus=gainNode(.8,compressor)

  const spots=new Set<Spot>()
  function move(panner:PannerNode,{x,y,z}:Point){
    if(panner.positionX){panner.positionX.value=x;panner.positionY.value=y;panner.positionZ.value=z}
    else panner.setPosition(x,y,z)
  }
  function spot(at:Point,ref:number,rolloff=1.2):Spot{
    const panner=ctx.createPanner()
    panner.panningModel='equalpower';panner.distanceModel='inverse'
    panner.refDistance=ref;panner.rolloffFactor=rolloff
    move(panner,at);panner.connect(bus)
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
  function shot(name:string,to:AudioNode,level:number,rate=1,delay=0){
    const buffer=buffers.get(name)
    if(!buffer) return null
    const source=ctx.createBufferSource(),gain=gainNode(level,to)
    source.buffer=buffer;source.playbackRate.value=rate
    source.connect(gain);source.start(ctx.currentTime+delay)
    source.onended=()=>gain.disconnect()
    return source
  }

  // Beds. `wet` ones follow the rain, `dry` ones play when it has stopped.
  const wet:{gain:GainNode,rain:number,dry:number}[]=[]
  const level=(to:AudioNode,dry:number,rain:number)=>{const gain=gainNode(0,to);wet.push({gain,rain,dry});return gain}
  /** Two copies of one loop, left and right, for a wide sound with no place. */
  function wide(name:string,dry:number,rain:number){
    const to=level(bus,dry,rain)
    for(const side of [-.7,.7]){
      const pan=ctx.createStereoPanner();pan.pan.value=side;pan.connect(to);loop(name,pan,between(.97,1.03))
    }
  }
  function placed(name:string,at:Point,ref:number,dry:number,rain:number,rolloff=1.2){
    loop(name,level(spot(at,ref,rolloff).panner,dry,rain),between(.95,1.05))
  }
  const high=(p:{x:number,z:number},y:number)=>({x:p.x,y,z:p.z})
  const trees=[high(rainTree,4),...[0,3,5,8].map(i=>high({x:roadTrees[i][0],z:roadTrees[i][1]},4))]
  wide('rain',0,.55)
  wide('traffic',.3,.2)
  for(const s of [teaStall,...stalls,busStop]) placed('tin',high(s,2.3),2.5,0,.75,1.4)
  for(const tree of trees) placed('leaves',tree,5,0,.6,1.5)
  for(const p of [trees[0],trees[1],high(teaStall,2.3),high(busStop,2.3)]) placed('drips',p,2.5,.45,0,1.4)
  const green=bushRows.map(([x0,z0,x1,z1])=>({x:(x0+x1)/2,y:.4,z:(z0+z1)/2}))
  if(params.time==='evening'){
    for(const i of [0,3,5,7]) if(green[i]) placed('insects',green[i],9,.5,.15)
    for(const i of [1,6,8]) if(green[i]) placed('frogs',green[i],8,.35,.6)
  }
  const stall=high(teaStall,1.3),stallSpot=spot(stall,2,1.3)
  loop('murmur',gainNode(.3,filterNode('lowpass',1500,stallSpot.panner)))
  loop('auto-idle',gainNode(.35,spot(high(autorickshaw,.5),2,1.5).panner))

  // One-shots, at uneven times.
  const next={crow:between(1,5),horn:between(3,9),clink:between(.5,3),pass:between(4,12)}
  let clock=0,walked=.45,lastStep='',rank=0
  const passing:{spot:Spot,angle:number,turn:number,left:number}[]=[]
  const voices=new Map<Vehicle,Voice>()
  let vehiclesHeard=-1e9

  function events(ear:Point){
    if(clock>next.crow){
      next.crow=clock+between(4,15)
      const s=spot(random()<.7?pick(crows.map(c=>({x:c.x,y:c.y??0,z:c.z}))):pick(trees),6)
      const name='crow'+Math.ceil(random()*4)
      const source=shot(name,s.panner,between(.35,.6),between(.9,1.1))
      if(source) source.addEventListener('ended',()=>drop(s));else drop(s)
    }
    if(clock>next.horn){
      next.horn=clock+between(9,28)
      const a=between(0,Math.PI*2),d=between(40,75)
      const s=spot({x:ear.x+Math.sin(a)*d,y:1,z:ear.z+Math.cos(a)*d},30,1)
      const muffle=filterNode('lowpass',between(1500,3000),s.panner)
      const source=shot('horn'+Math.ceil(random()*3),muffle,between(.2,.45),between(.92,1.08))
      if(source) source.addEventListener('ended',()=>{muffle.disconnect();drop(s)});else drop(s)
    }
    if(clock>next.clink){
      next.clink=clock+between(1.5,9)
      shot('clink'+Math.ceil(random()*4),stallSpot.panner,between(.15,.4),between(.92,1.1))
    }
    // Unseen traffic round the circle, only while no real vehicle is driving.
    if(clock>next.pass){
      next.pass=clock+between(16,38)
      const bus=random()<.3,name=bus?'bus-pass':'auto-pass'
      if(clock-vehiclesHeard>5&&buffers.has(name)){
        const speed=bus?6:5,time=buffers.get(name)!.duration
        const s=spot({x:0,y:1,z:0},6),angle=between(0,Math.PI*2)
        shot(name,s.panner,bus?.6:.5,between(.94,1.06))
        passing.push({spot:s,angle,turn:speed/17.4,left:time*1.1})
      }
    }
  }

  function traffic(dt:number,ear:Point){
    for(let i=passing.length-1;i>=0;i--){
      const p=passing[i]
      p.angle+=p.turn*dt;p.left-=dt
      // Clockwise seen from above, as traffic keeps left.
      p.spot.at={x:17.4*Math.sin(p.angle),y:1,z:-17.4*Math.cos(p.angle)}
      move(p.spot.panner,p.spot.at)
      if(p.left<=0){drop(p.spot);passing.splice(i,1)}
    }
    const far=(v:Point)=>Math.hypot(v.x-ear.x,v.y-ear.y,v.z-ear.z)
    for(const v of vehicles){
      v.age=v.fresh?0:v.age+dt
      v.fresh=false
    }
    const audible=new Set([...vehicles].filter(v=>v.age<.3&&far(v)<70).sort((a,b)=>far(a)-far(b)).slice(0,4))
    if(audible.size) vehiclesHeard=clock
    for(const [vehicle,voice] of voices){
      if(audible.has(vehicle)) continue
      voice.gain.gain.setTargetAtTime(0,ctx.currentTime,.08)
      voice.source.onended=()=>{voice.gain.disconnect();voice.filter.disconnect();drop(voice.spot)}
      voice.source.stop(ctx.currentTime+.4)
      voices.delete(vehicle)
    }
    for(const vehicle of audible){
      const kind=ENGINES[vehicle.kind]
      let voice=voices.get(vehicle)
      if(!voice){
        const s=spot({x:vehicle.x,y:vehicle.y,z:vehicle.z},3,1.4)
        const filter=filterNode('lowpass',kind.cut,s.panner),gain=gainNode(0,filter)
        const source=loop('auto-idle',gain,kind.rate)
        if(!source){drop(s);filter.disconnect();continue}
        voice={spot:s,source,gain,filter}
        voices.set(vehicle,voice)
      }
      voice.spot.at={x:vehicle.x,y:vehicle.y+.6,z:vehicle.z}
      move(voice.spot.panner,voice.spot.at)
      const speed=Math.min(14,Math.abs(vehicle.speed))
      voice.source.playbackRate.setTargetAtTime(kind.rate*(.85+speed/20),ctx.currentTime,.1)
      voice.gain.gain.setTargetAtTime(kind.gain*(.55+speed/30),ctx.currentTime,.15)
    }
  }

  function steps(dt:number,moved:number,ground:SurfaceName){
    if(moved<=0){walked=.45;return}
    walked+=moved
    const stride=moved/Math.max(dt,.001)>2?.95:.72
    if(walked<stride) return
    walked=Math.min(walked-stride,stride)
    const under=ground==='asphalt'||ground==='marking'?'asphalt':ground==='soil'||ground==='laterite'?'soil':ground==='grass'||ground==='leaves'?'grass':'paving'
    let name=lastStep
    while(name===lastStep) name=`step-${under}${Math.ceil(random()*4)}`
    lastStep=name
    shot(name,bus,between(.22,.34)*(stride>.8?1.25:1),between(.92,1.08))
  }

  function listen({ear,forward,up}:Frame){
    const l=ctx.listener
    if(l.positionX){
      l.positionX.value=ear.x;l.positionY.value=ear.y;l.positionZ.value=ear.z
      l.forwardX.value=forward.x;l.forwardY.value=forward.y;l.forwardZ.value=forward.z
      l.upX.value=up.x;l.upY.value=up.y;l.upZ.value=up.z
    }else{l.setPosition(ear.x,ear.y,ear.z);l.setOrientation(forward.x,forward.y,forward.z,up.x,up.y,up.z)}
  }

  let raining:boolean|null=null
  return {
    output,
    update(dt:number,frame:Frame){
      clock+=dt
      if(params.rain!==raining){
        for(const w of wet) w.gain.gain.setTargetAtTime(params.rain?w.rain:w.dry,ctx.currentTime,raining===null?.05:1)
        raining=params.rain
      }
      listen(frame)
      events(frame.ear)
      traffic(dt,frame.ear)
      steps(dt,frame.moved,frame.ground)
      // Head-related panning costs the most, so only the four nearest sources get it.
      rank-=dt
      if(rank<=0){
        rank=.5
        const far=(s:Spot)=>Math.hypot(s.at.x-frame.ear.x,s.at.y-frame.ear.y,s.at.z-frame.ear.z)
        ;[...spots].sort((a,b)=>far(a)-far(b)).forEach((s,i)=>{
          const model=i<4?'HRTF':'equalpower'
          if(s.panner.panningModel!==model) s.panner.panningModel=model
        })
      }
    },
  }
}
