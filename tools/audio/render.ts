/** Runs in the browser for check.mjs: renders parts of the soundscape offline and measures them. */
import {createEngine,FILES,load,LOOPS,type CueEvent,type Feet,type Frame,type Vehicle} from '../../src/audio/engine'
import {createRider} from '../../src/audio/me'
import {AIR_BRAKE,KINDS,VEHICLE_HORNS,type VehicleKind} from '../../src/audio/vehicles'
import {makeSounds} from '../../src/audio/synth'

const RATE=32000,STEP=.025
type Engine=ReturnType<typeof createEngine>
interface Scene {
  seconds:number
  rain?:boolean
  swap?:(buffers:Map<string,AudioBuffer>,ctx:BaseAudioContext)=>void
  setup?:(engine:Engine,vehicles:Set<Vehicle>)=>(t:number,params:{rain:boolean,time:string})=>Partial<Frame>
}

async function render({seconds,rain=false,swap,setup}:Scene){
  const ctx=new OfflineAudioContext(2,RATE*seconds,RATE)
  const buffers=await load(ctx)
  swap?.(buffers,ctx)
  // A fixed seed, so that every run renders the same.
  let seed=7
  const random=()=>(seed=(seed*48271)%2147483647)/2147483647
  const vehicles=new Set<Vehicle>(),params={rain,time:'evening'}
  const engine=createEngine(ctx,buffers,params,vehicles,random)
  const script=setup?.(engine,vehicles)
  function update(t:number){
    const frame=script?.(t,params)
    engine.update(STEP,{moved:0,ground:'asphalt',ear:{x:-6,y:1.6,z:30},forward:{x:0,y:0,z:1},up:{x:0,y:1,z:0},...frame})
  }
  update(0)
  for(let k=1;k*STEP<seconds-.001;k++) void ctx.suspend(k*STEP).then(()=>{update(k*STEP);void ctx.resume()})
  const out=await ctx.startRendering()
  return [out.getChannelData(0),out.getChannelData(1)]
}

const rms=(d:Float32Array,from:number,length:number)=>{
  const a=Math.max(0,Math.round(from*RATE)),b=Math.min(d.length,Math.round((from+length)*RATE))
  let sum=0
  for(let i=a;i<b;i++) sum+=d[i]*d[i]
  return Math.sqrt(sum/Math.max(1,b-a))
}
const db=(v:number)=>20*Math.log10(v||1e-9)
const mono=([l,r]:Float32Array[])=>l.map((v,i)=>(v+r[i])/2)
const loudest=(d:Float32Array,from:number,to:number)=>{
  let most=0
  for(let t=from;t<to;t+=.025) most=Math.max(most,rms(d,t,.05))
  return db(most)
}
/** The period that fits best, as Hz, in 60 ms round `at`. */
function pitch(d:Float32Array,at:number,low:number,high:number){
  const from=Math.round((at-.03)*RATE),length=Math.round(.06*RATE)
  const score=(lag:number)=>{
    let both=0,a=0,b=0
    for(let i=from;i<from+length;i++){both+=d[i]*d[i+lag];a+=d[i]*d[i];b+=d[i+lag]*d[i+lag]}
    return both/Math.sqrt(a*b||1)
  }
  let best=0,found=0
  for(let lag=Math.floor(RATE/high);lag<=RATE/low;lag++){const s=score(lag);if(s>best){best=s;found=lag}}
  const l=score(found-1),r=score(found+1),shift=(l-r)/(2*(l-2*best+r)||1)
  return RATE/(found+shift)
}
const sine=(ctx:BaseAudioContext,hz:number,level=.2)=>{
  const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++) data[i]=Math.sin(2*Math.PI*hz*i/ctx.sampleRate)*level
  return buffer
}
function wav([l,r]:Float32Array[]){
  const pcm=new Int16Array(l.length*2)
  for(let i=0;i<l.length;i++){pcm[i*2]=Math.max(-1,Math.min(1,l[i]))*32767;pcm[i*2+1]=Math.max(-1,Math.min(1,r[i]))*32767}
  const bytes=new Uint8Array(pcm.buffer)
  let text=''
  for(let i=0;i<bytes.length;i+=32768) text+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return btoa(text)
}
const overall=(out:Float32Array[])=>{
  const seconds=Array.from({length:Math.floor(out[0].length/RATE)},(_,i)=>db(Math.hypot(rms(out[0],i,1),rms(out[1],i,1))/Math.SQRT2))
  return {peak:Math.max(...out.map(d=>d.reduce((m,v)=>Math.max(m,Math.abs(v)),0))),quietest:Math.min(...seconds),loudest:Math.max(...seconds)}
}

/** A ride in the rain: on, idle, full throttle, release, a hard stop, off. */
async function ride(){
  const others=new Set<Feet>(),mine:Vehicle={kind:'scooter',x:0,y:0,z:0,speed:0,fresh:false,age:1,gas:0,brake:0}
  let v=0,smooth=0,z=-30,last=0
  const at=(t:number,time:number)=>time>=last&&time<t
  const out=await render({seconds:30,rain:true,setup:(_,vehicles)=>{
    vehicles.add(mine)
    const bus:Vehicle={kind:'bus',x:0,y:0,z:0,speed:7,fresh:false,age:1}
    vehicles.add(bus)
    return t=>{
      const cues:CueEvent[]=[],cue=(time:number,name:CueEvent['name'],strength=1)=>{if(at(t+1e-6,time)) cues.push({name,strength})}
      cue(.1,'helmet');cue(.1,'stand-up');cue(.1,'start');cue(11,'horn');cue(13,'bump',.8);cue(25,'stop');cue(25,'stand-down')
      last=t+1e-6
      const gas=t>5&&t<15?1:0,brake=t>20&&v>.3?1:0
      v=Math.max(0,Math.min(19.5,v+(gas?5.2*(1-(v/19.5)**2)+.15:brake?-6.5:t>15?-1:0)*STEP))
      smooth+=(v+gas*1.5-smooth)*(1-Math.exp(-5*STEP))
      z+=v*STEP
      const ear={x:-6,y:1.9,z:z-4}
      if(t<28){mine.x=-6;mine.y=.6;mine.z=z;mine.speed=smooth;mine.gas=gas;mine.brake=brake;mine.fresh=true}
      // A bus comes the other way.
      bus.x=-10;bus.z=z+55-(t-12)*7;bus.y=.6;bus.fresh=t>8&&t<20
      return {ear,at:{x:-6,y:0,z},cues,others}
    }
  }})
  return {...overall(out),wav:wav(out)}
}

/** On foot by the tea stall: a dry evening, then rain from half way, the last part under the roof. */
async function place(){
  // byBuilding(-4.75, 0) from the placements table.
  const {teaStall}=await import('../../src/world/street/placements')
  const out=await render({seconds:30,setup:()=>(t,params)=>{
    params.rain=t>15
    const near=t>23?0:Math.max(1.2,7-t*.3)
    const at={x:teaStall.x+near*.4,y:0,z:teaStall.z-near}
    return {at,ear:{x:at.x,y:1.6,z:at.z-.5},moved:t<12||(t>21&&t<23)?1.3*STEP:0,ground:'footpath'}
  }})
  return {...overall(out),wav:wav(out)}
}

/** Throttle on at 2 s and off at 4 s; how soon do pitch and level follow? */
async function throttle(){
  const run=async(tone:boolean)=>{
    const mine:Vehicle={kind:'scooter',x:-6,y:.6,z:34,speed:5,fresh:false,age:1,gas:0,brake:0}
    return mono(await render({seconds:6,swap:(b,ctx)=>{if(tone){b.set('v-scooter-run',sine(ctx,100));b.delete('v-scooter-idle')}},setup:(engine,vehicles)=>{
      vehicles.add(mine);engine.buses.place.gain.value=0
      return t=>{mine.gas=t>=2&&t<4?1:0;mine.speed=5+mine.gas*1.5;mine.fresh=true;return {}}
    }}))
  }
  const tone=await run(true),real=await run(false)
  /** Seconds from `from` until the value is half way from `before` to `after`. */
  const half=(read:(t:number)=>number,from:number,before:number,after:number)=>{
    for(let t=from;t<from+1;t+=.01) if((read(t)-(before+after)/2)*(after-before)>0) return t-from
    return 9
  }
  const hz=(t:number)=>pitch(tone,t,80,200),level=(t:number)=>db(rms(real,t-.05,.1))
  const steady=(a:number,b:number)=>db(rms(real,a,b-a))
  const f=[hz(1.6),hz(3.6),hz(5.6)],l=[steady(1,2),steady(3,4),steady(5,6)]
  return {hz:f,db:l,rise:{pitch:half(hz,2,f[0],f[1]),level:half(level,2,l[0],l[1])},
    fall:{pitch:half(hz,4,f[1],f[2]),level:half(level,4,l[1],l[2])}}
}

/** A bus drives past 5 m from the ear. */
async function bus(){
  const v:Vehicle={kind:'bus',x:0,y:.6,z:0,speed:9,fresh:false,age:1}
  const d=mono(await render({seconds:8,swap:(b,ctx)=>{b.set('v-bus-run',sine(ctx,200,.3));b.set('v-bus-idle',ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate));for(const h of VEHICLE_HORNS) b.delete(h)},setup:(engine,vehicles)=>{
    vehicles.add(v);engine.buses.place.gain.value=0
    return t=>{v.x=-42+t*9;v.z=35;v.fresh=true;return {}}
  }}))
  return {coming:pitch(d,2,150,260),going:pitch(d,7,150,260),near:db(rms(d,4.3,.6)),far:db(rms(d,1,.6))}
}

/** Every cue by itself, the steps of somebody else, and the brake. */
async function cues(){
  const list:[CueEvent['name'],number][]=[['helmet',.5],['start',2],['stop',5],['stand-up',8],['stand-down',10],['bump',12],['horn',13.5],['tap',15.5],['join',16.5],['leave',18]]
  const other:Feet={x:-4,y:0,z:32,moved:0,ground:'soil'}
  let last=0
  const out=mono(await render({seconds:23,setup:engine=>{
    engine.buses.place.gain.value=0;engine.buses.vehicles.gain.value=0
    return t=>{
      const now=list.filter(([,at])=>at>=last&&at<=t).map(([name])=>({name,strength:.3}))
      last=t+1e-6
      other.moved=t>19.5?1.3*STEP:0
      return {cues:now,others:[other]}
    }
  }}))
  const heard:Record<string,number>={}
  for(const [name,at] of list) heard[name]=loudest(out,at,at+(name==='start'?2.2:1.4))
  heard['other steps']=loudest(out,19.6,23)

  // The squeak comes once at the end of a hard stop, and not after a gentle one.
  const ctx=new OfflineAudioContext(1,RATE,RATE),rider=createRider(ctx,new Map(),makeSounds(ctx),ctx.destination,{rain:false},Math.random)
  let squeaks=0
  const drive=(brake:number)=>{
    const v:Vehicle={kind:'scooter',x:0,y:0,z:0,speed:9,fresh:true,age:0,gas:0,brake}
    for(;v.speed>0;v.speed-=brake?.2:.05) rider.update(STEP,v,()=>squeaks++)
    rider.update(STEP,null,()=>{})
  }
  drive(1);const hard=squeaks
  drive(0)
  return {heard,squeaks:{hard,gentle:squeaks-hard}}
}

/** Engine loops played through their joint, and a bed played in pieces for 30 s. */
async function loops(){
  const probe=new OfflineAudioContext(1,1,RATE)
  const buffers=await load(probe)
  const joints=await Promise.all(LOOPS.filter(n=>buffers.has(n)).map(async name=>{
    const buffer=buffers.get(name)!,ctx=new OfflineAudioContext(1,buffer.length+RATE,RATE)
    const source=ctx.createBufferSource()
    source.buffer=buffer;source.loop=true;source.connect(ctx.destination);source.start()
    const d=(await ctx.startRendering()).getChannelData(0)
    const jumps=new Float32Array(buffer.length-1)
    for(let i=1;i<buffer.length;i++) jumps[i-1]=Math.abs(d[i]-d[i-1])
    jumps.sort()
    const usual=jumps[Math.floor(jumps.length*.999)]
    let joint=0
    for(let i=buffer.length-32;i<buffer.length+32;i++) joint=Math.max(joint,Math.abs(d[i]-d[i-1]))
    return {name,ratio:joint/usual}
  }))
  // A pure tone as the rain: a click between two pieces would be a jump no tone makes.
  const d=mono(await render({seconds:30,rain:true,swap:(b,ctx)=>{b.clear();b.set('rain',sine(ctx,120,.1))}}))
  let jump=0,peak=0
  for(let i=RATE;i<d.length;i++){jump=Math.max(jump,Math.abs(d[i]-d[i-1]));peak=Math.max(peak,Math.abs(d[i]))}
  joints.push({name:'beds in pieces',ratio:jump/(peak*2*Math.PI*125/RATE)})
  return {joints,loaded:buffers.size,files:FILES}
}

/** Cascaded 4th-order Butterworth high-pass at `cutoffHz` to measure exact share of energy above 4 kHz. */
function highEnergyShare(channels:Float32Array[],cutoffHz:number){
  const w0=2*Math.PI*cutoffHz/RATE,cosW=Math.cos(w0),sinW=Math.sin(w0)
  const stage=(input:Float32Array,q:number)=>{
    const alpha=sinW/(2*q),a0=1+alpha
    const b0=(1+cosW)/(2*a0),b1=-(1+cosW)/a0,b2=b0,a1=(-2*cosW)/a0,a2=(1-alpha)/a0
    const out=new Float32Array(input.length)
    let x1=0,x2=0,y1=0,y2=0
    for(let i=0;i<input.length;i++){
      const x0=input[i],y0=b0*x0+b1*x1+b2*x2-a1*y1-a2*y2
      out[i]=y0;x2=x1;x1=x0;y2=y1;y1=y0
    }
    return out
  }
  let total=0,high=0
  for(const ch of channels){
    const hp=stage(stage(ch,0.5412),1.3066)
    // Skip first 0.2 s filter settle & startup ramp.
    const from=Math.round(.2*RATE)
    for(let i=from;i<ch.length;i++){total+=ch[i]*ch[i];high+=hp[i]*hp[i]}
  }
  return total>1e-12?high/total:0
}

/** First 12 s of the morning start screen vs 12 s of the live street, plus smooth crossfade & bird/splat cues. */
async function startCompare(){
  const ear={x:-2.2,y:1.6,z:25.4}
  const startOut=await render({seconds:12,setup:()=>()=>({ear,at:{x:-2.2,y:0,z:25.4},starting:true})})
  const streetOut=await render({seconds:12,setup:()=>()=>({ear,at:{x:-2.2,y:0,z:25.4},starting:false})})
  const fadeOut=await render({seconds:12,setup:()=>t=>({ear,at:{x:-2.2,y:0,z:25.4},starting:t<6})})

  const measure=(out:Float32Array[])=>{
    const m=mono(out),l=overall(out)
    return {
      rmsDb:db(rms(m,0.5,11.5)),
      peak:l.peak,
      quietest:l.quietest,
      loudest:l.loudest,
      hfShare:highEnergyShare(out,4000),
    }
  }

  // Check transition window around t = 6 s for any sudden click or jump.
  const fadeMono=mono(fadeOut)
  let maxJump=0
  for(let i=Math.round(5.5*RATE);i<Math.round(7.5*RATE);i++){
    maxJump=Math.max(maxJump,Math.abs(fadeMono[i]-fadeMono[i-1]))
  }

  // Verify the new crow & splat cues are cleanly audible.
  let last=0
  const cueList:[CueEvent['name'],number][]=[['crow',.6],['splat',2.4]]
  const cueOut=mono(await render({seconds:4,setup:engine=>{
    engine.buses.place.gain.value=0;engine.buses.vehicles.gain.value=0
    return t=>{
      const now=cueList.filter(([,at])=>at>=last&&at<=t).map(([name])=>({name,at:{x:-2,y:2,z:24},strength:.9}))
      last=t+1e-6
      return {ear,cues:now}
    }
  }}))

  return {
    start:measure(startOut),
    street:measure(streetOut),
    crossfade:{maxJump,beforeDb:db(rms(fadeMono,4.5,1.4)),afterDb:db(rms(fadeMono,7.5,2.5))},
    birdCues:{crow:loudest(cueOut,.5,2.2),splat:loudest(cueOut,2.3,3.5)},
    wav:wav(startOut),
  }
}

/** One vehicle 4 m away: idle 0 to 3 s, pulls away to 6 s, holds to 9 s, stops, idles to 12 s. */
async function kind(name:VehicleKind){
  const v:Vehicle={kind:name,x:-6,y:0,z:34,speed:.5,fresh:false,age:1}
  const out=await render({seconds:12,setup:(engine,vehicles)=>{
    vehicles.add(v);engine.buses.place.gain.value=0
    return t=>{
      v.speed=t<.05?.5:t<3?0:t<6?(t-3)*7/3:t<9?7:t<10.2?7*(10.2-t)/1.2:0
      v.fresh=true
      return {}
    }
  }})
  const ctx=new OfflineAudioContext(1,1,RATE),buffers=await load(ctx)
  const horns=KINDS[name].horns.map(h=>({name:h.name,wav:wav([buffers.get(h.name)!.getChannelData(0),buffers.get(h.name)!.getChannelData(0)])}))
  return {wav:wav(out),horns,brake:KINDS[name].air?buffers.has(AIR_BRAKE):false}
}

Object.assign(window,{kind,parts:{ride,place,throttle,bus,cues,loops,startCompare}})

/** The game's own slot, for the button and key test. */
async function controls(){
  const {createAudio,moving}=await import('../../src/audio/index')
  const camera={matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,1.6,30,1]}}
  const audio=createAudio(camera as never,{time:'evening',rain:false,cam:null})
  const auto=moving('auto'),position={x:0,y:0,z:17} as never
  setInterval(()=>{auto(position,5);audio.update(.05,{position,moved:.08,ground:'asphalt'})},50)
}
Object.assign(window,{controls})
