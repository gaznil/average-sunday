/**
 * Warm Kannur morning soundscape for the start screen before play begins:
 * crows and morning birds near and far, a distant temple bell and devotional hum,
 * tea-shop stove and steel tumbler clinks, a far bus horn, and a warm soft street bed.
 * Plays immediately even before all MP3s finish decoding, and crossfades smoothly into the live street.
 */
import type {Made} from './synth'

export const START_FILES:readonly string[]=[
  'traffic','murmur','crow1','crow2','crow3','crow4',
  'clink1','clink2','clink3','clink4','pour','v-horn-bus3','v-horn-auto1','bus-pass','auto-pass',
]

export function createStartMorning(
  ctx:BaseAudioContext,
  buffers:Map<string,AudioBuffer>,
  made:Made,
  to:AudioNode,
  random:()=>number,
){
  const between=(a:number,b:number)=>a+random()*(b-a)
  const gain=(value:number,into:AudioNode)=>{const g=ctx.createGain();g.gain.value=value;g.connect(into);return g}
  const filter=(type:BiquadFilterType,frequency:number,into:AudioNode)=>{
    const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=frequency;f.connect(into);return f
  }
  const pan=(value:number,into:AudioNode)=>{
    const p=ctx.createStereoPanner();p.pan.value=value;p.connect(into);return p
  }

  // Master start-screen bus with gentle warm tilt: full low-mid body, smooth top end, zero radio hiss.
  const bus=gain(0,to)
  const warmth=filter('lowshelf',240,bus)
  warmth.gain.value=3.5
  const topTrim=filter('lowpass',3400,warmth)

  // Always-ready warm foundation (started only when the start screen is actually active):
  let stoveStarted=false,droneStarted=false
  function ensureFoundation(){
    if(!stoveStarted){
      stoveStarted=true
      const stovePan=pan(-.28,topTrim)
      const stoveGain=gain(.42,stovePan)
      const stoveSrc=ctx.createBufferSource()
      stoveSrc.buffer=made.stove;stoveSrc.loop=true;stoveSrc.start(0,random()*made.stove.duration)
      stoveSrc.connect(stoveGain)
    }
    if(!droneStarted){
      droneStarted=true
      const dronePan=pan(.22,topTrim)
      const droneGain=gain(.26,dronePan)
      const droneSrc=ctx.createBufferSource()
      droneSrc.buffer=made.morningDrone;droneSrc.loop=true;droneSrc.start(0,random()*made.morningDrone.duration)
      droneSrc.connect(droneGain)
    }
  }

  // Warm recording beds (always registered so progressive decoding hydrates them cleanly as soon as each MP3 arrives).
  let bedsFaded=false
  const bedGain=gain(.0001,topTrim)
  const softStreet=filter('lowpass',1150,bedGain)
  const scattered:{name:string,into:AudioNode,rate:number,next:number}[]=[
    {name:'traffic',into:gain(.52,pan(-.55,softStreet)),rate:between(.97,1.03),next:0},
    {name:'traffic',into:gain(.52,pan(.55,softStreet)),rate:between(.97,1.03),next:0},
    {name:'murmur',into:gain(.32,pan(-.35,filter('lowpass',980,bedGain))),rate:1,next:0},
  ]

  function startBeds(){
    if(bedsFaded) return
    if(!buffers.has('traffic')&&!buffers.has('murmur')) return
    bedsFaded=true
    bedGain.gain.setTargetAtTime(1,ctx.currentTime,.45)
  }

  const FADE_IN=Float32Array.from({length:33},(_,i)=>Math.sin(i/32*Math.PI/2))
  const FADE_OUT=Float32Array.from({length:33},(_,i)=>Math.cos(i/32*Math.PI/2))
  function tickBeds(){
    startBeds()
    const now=ctx.currentTime
    for(const bed of scattered){
      if(bed.next>now+.5) continue
      const buffer=buffers.get(bed.name)
      if(!buffer) continue
      const first=bed.next===0,at=first?now:Math.max(now,bed.next)
      const len=Math.min(between(5.5,8.5),(buffer.duration-.2)/bed.rate),fade=Math.min(1.4,len/3)
      const src=ctx.createBufferSource(),g=gain(first?1:0,bed.into)
      src.buffer=buffer;src.playbackRate.value=bed.rate
      if(!first) g.gain.setValueCurveAtTime(FADE_IN,at,fade)
      g.gain.setValueCurveAtTime(FADE_OUT,at+len-fade,fade)
      src.connect(g)
      src.start(at,between(.06,Math.max(.07,buffer.duration-.1-len*bed.rate)),len*bed.rate)
      src.onended=()=>g.disconnect()
      bed.next=at+len-fade
    }
  }

  function playShot(what:string|AudioBuffer,level:number,stereo:number,cutHz:number,rate=1){
    const buffer=typeof what==='string'?buffers.get(what):what
    if(!buffer) return false
    const p=pan(stereo,topTrim)
    const lp=filter('lowpass',cutHz,p)
    const g=gain(level,lp)
    const src=ctx.createBufferSource()
    src.buffer=buffer;src.playbackRate.value=rate
    src.connect(g)
    src.start(ctx.currentTime+.01)
    src.onended=()=>{g.disconnect();lp.disconnect();p.disconnect()}
    return true
  }

  // Natural Kannur morning timeline: active within the first seconds so the start screen feels immediately alive and warm.
  let clock=0,active=false,initialized=false
  let nearCrowLeft=0,nearCrowCall='crow1'
  const next={
    nearCrow:.45,
    farCrow:2.2,
    koel:1.8,
    bulbul:4.4,
    bell:.95,
    clink:1.5,
    pour:3.0,
    horn:3.9,
    pass:5.6,
  }

  function scheduleMorning(){
    if(clock>=next.nearCrow){
      if(nearCrowLeft<=0){
        nearCrowLeft=1+Math.floor(random()*3)
        nearCrowCall='crow'+Math.ceil(random()*4)
      }
      if(playShot(nearCrowCall,between(.42,.58),between(.28,.62),3200,between(.94,1.06))){
        const dur=buffers.get(nearCrowCall)?.duration??.9
        next.nearCrow=clock+(--nearCrowLeft>0?dur+between(.14,.38):between(4.8,8.5))
      }else{
        next.nearCrow=clock+.4
      }
    }
    if(clock>=next.farCrow){
      const name='crow'+Math.ceil(random()*4)
      if(playShot(name,between(.20,.30),between(-.7,-.3),1750,between(.92,1.05))){
        next.farCrow=clock+between(5.2,9.8)
      }else{
        next.farCrow=clock+.5
      }
    }
    if(clock>=next.koel){
      playShot(made.koel[Math.floor(random()*made.koel.length)],between(.26,.38),between(-.58,-.18),2400,between(.97,1.03))
      next.koel=clock+between(5.2,8.4)
    }
    if(clock>=next.bulbul){
      playShot(made.bulbul[Math.floor(random()*made.bulbul.length)],between(.16,.24),between(.25,.65),2750,between(.96,1.05))
      next.bulbul=clock+between(4.8,8.8)
    }
    if(clock>=next.bell){
      playShot(made.templeBell,between(.36,.48),between(-.42,-.12),1450,between(.98,1.02))
      next.bell=clock+between(5.4,8.6)
    }
    if(clock>=next.clink){
      const name='clink'+Math.ceil(random()*4)
      if(playShot(name,between(.22,.34),between(-.55,-.22),2500,between(.94,1.06))){
        next.clink=clock+between(2.6,5.2)
      }else{
        next.clink=clock+.5
      }
    }
    if(clock>=next.pour){
      if(playShot('pour',between(.32,.44),between(-.48,-.20),2100,between(.95,1.04))){
        next.pour=clock+between(6.2,10.5)
      }else{
        next.pour=clock+.6
      }
    }
    if(clock>=next.horn){
      const name=random()<.65?'v-horn-bus3':'v-horn-auto1'
      if(playShot(name,between(.22,.32),between(.32,.72),1250,between(.86,.95))){
        next.horn=clock+between(5.8,9.8)
      }else{
        next.horn=clock+.6
      }
    }
    if(clock>=next.pass){
      const isBus=random()<.55,name=isBus?'bus-pass':'auto-pass'
      if(playShot(name,isBus?.34:.26,between(-.35,.55),920,between(.94,1.02))){
        next.pass=clock+between(8.5,14)
      }else{
        next.pass=clock+.8
      }
    }
  }

  return {
    hydrate(){startBeds()},
    update(dt:number,starting:boolean){
      if(!initialized){
        initialized=true
        active=starting
        bus.gain.setValueAtTime(starting?1:0,ctx.currentTime)
      }else if(starting!==active){
        active=starting
        // Smooth 2.4 s crossfade into the live junction with zero jump.
        bus.gain.setTargetAtTime(starting?1:0,ctx.currentTime,.75)
      }
      if(starting||bus.gain.value>.015){
        if(starting) ensureFoundation()
        clock+=dt
        tickBeds()
        if(starting) scheduleMorning()
      }
    },
  }
}
