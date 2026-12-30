/**
 * The vehicles of a Kerala junction: what each kind sounds like, how its engine follows speed and throttle,
 * its horn, its air brakes. Each has an idle layer and a pulling layer, crossfaded; see tools/audio/vehicles.mjs.
 *
 * autorickshaw  one cylinder, four-stroke: a slow hollow putter at idle that turns into a hard buzz pulling.
 * scooter       CVT: a soft idle, then the revs jump and stay while the speed catches up. No gear steps.
 * motorbike     the 350 cc thump (the Bullet of every Kerala road), with gear steps.
 * car           small petrol four: quiet smooth idle, rising through the gears.
 * bus           private town bus: diesel clatter, gear steps, air brakes, musical and pressure horns.
 * ksrtc         the older, deeper state bus: same habits, lower everything, plain air horn.
 * carrier       goods carrier: a small loose diesel.
 */
export type VehicleKind='auto'|'scooter'|'motorbike'|'car'|'bus'|'ksrtc'|'carrier'

interface Kind {
  idle:string, run:string
  /** One of these belongs to each vehicle for good. `long` horns are tunes, played once; the others are tapped. */
  horns:{name:string, long?:boolean}[]
  gain:number
  /** Lift of the low end in dB. */
  weight:number
  /** Metres at which it still sounds at full strength. */
  ref:number
  /** Where the high tones end, near by. */
  cut:number
  /** Playback rate of the pulling layer at the bottom and at the top of a gear. */
  rate:[number,number]
  /** Speeds in m/s at which the next gear goes in. None for a scooter. */
  gears:number[]
  air?:boolean
}

export const KINDS:Record<VehicleKind,Kind>={
  auto:{idle:'v-auto-idle',run:'v-auto-run',horns:[{name:'v-horn-auto1'},{name:'v-horn-auto2',long:true}],
    gain:.5,weight:0,ref:3,cut:6500,rate:[.86,1.18],gears:[3,5.5,8.5]},
  scooter:{idle:'v-scooter-idle',run:'v-scooter-run',horns:[{name:'v-horn-scooter'}],
    gain:.45,weight:0,ref:2.5,cut:6000,rate:[.88,1.3],gears:[]},
  motorbike:{idle:'v-moto-idle',run:'v-moto-run',horns:[{name:'v-horn-moto'}],
    gain:.55,weight:3,ref:3,cut:6000,rate:[.86,1.2],gears:[4,7.5,11,15]},
  car:{idle:'v-car-idle',run:'v-car-run',horns:[{name:'v-horn-car'}],
    gain:.45,weight:1,ref:3,cut:5000,rate:[.84,1.16],gears:[4,8,12]},
  bus:{idle:'v-bus-idle',run:'v-bus-run',horns:[{name:'v-horn-bus1',long:true},{name:'v-horn-bus2',long:true},{name:'v-horn-bus3',long:true}],
    gain:.7,weight:5,ref:5,cut:5500,rate:[.88,1.14],gears:[2.5,5,7.5,11],air:true},
  ksrtc:{idle:'v-ksrtc-idle',run:'v-ksrtc-run',horns:[{name:'v-horn-bus3',long:true},{name:'v-horn-truck'}],
    gain:.72,weight:8,ref:5,cut:3800,rate:[.74,.98],gears:[2.5,5,7.5,11],air:true},
  carrier:{idle:'v-truck-idle',run:'v-truck-run',horns:[{name:'v-horn-truck'}],
    gain:.55,weight:3,ref:3.5,cut:5000,rate:[.9,1.22],gears:[3,6,9.5]},
}
export const VEHICLE_LOOPS=Object.values(KINDS).flatMap(k=>[k.idle,k.run])
export const VEHICLE_HORNS=[...new Set(Object.values(KINDS).flatMap(k=>k.horns.map(h=>h.name)))]
export const AIR_BRAKE='v-air-brake'

/** What one vehicle is doing, worked out from the speed it reports. */
export interface Motion {
  /** Its own small differences. */
  tune:number, loud:number, horn:number, phase:number
  speed:number, accel:number, throttle:number
  gear:number
  /** Seconds left of the dip while a gear goes in. */
  shift:number
  /** Seconds since it last rolled. A vehicle that never has is parked, with the engine off. */
  still:number
  armed:boolean
}

const clamp=(v:number)=>Math.min(1,Math.max(0,v))

export function newMotion(speed:number,random:()=>number):Motion{
  return {tune:.95+random()*.1,loud:.88+random()*.22,horn:Math.floor(random()*12),phase:random()*Math.PI*2,
    speed,accel:0,throttle:0,gear:0,shift:0,still:Math.abs(speed)>.3?0:1e9,armed:false}
}

/** Moves the state on by `dt`. Returns true at the moment an air-braked vehicle comes to a stop. */
export function drive(m:Motion,kind:VehicleKind,reported:number,gas:number|undefined,dt:number){
  if(dt<=0) return false
  const k=KINDS[kind],now=Math.abs(reported),before=m.speed
  m.speed+=(now-m.speed)*Math.min(1,dt*8)
  m.accel+=((m.speed-before)/dt-m.accel)*Math.min(1,dt*6)
  // Pulling, holding or letting go: a rider's own throttle if known, else what the speed says.
  const wanted=gas??(m.speed<.3?0:clamp(.35+m.accel*.6))
  m.throttle+=(wanted-m.throttle)*Math.min(1,dt*10)
  m.still=m.speed>.3?0:m.still+dt
  const up=k.gears[m.gear],down=m.gear?k.gears[m.gear-1]-.8:-1
  if(up!==undefined&&m.speed>up){m.gear++;m.shift=.28}
  else if(m.speed<down){m.gear--;m.shift=.14}
  m.shift=Math.max(0,m.shift-dt)
  if(!k.air) return false
  if(m.speed>2) m.armed=true
  if(m.armed&&m.speed<.35){m.armed=false;return true}
  return false
}

/** The levels of the two layers and their playback rates. */
export function layers(m:Motion,kind:VehicleKind,clock:number){
  const k=KINDS[kind],[low,high]=k.rate
  const mix=clamp(m.speed/2.8+m.throttle*.35)*(m.speed>.15?1:0)
  let rev:number
  if(k.gears.length){
    const from=m.gear?k.gears[m.gear-1]*.55:0,to=k.gears[m.gear]??from+9
    rev=clamp((m.speed-from)/(to-from))
  // A CVT jumps to its revs with the throttle and waits for the speed to follow.
  }else rev=clamp(Math.max(m.throttle*.75,m.speed/14))
  // A slow wander, so that a short loop is never heard twice the same.
  const wander=1+.012*Math.sin(clock*1.7+m.phase)+.008*Math.sin(clock*.63+m.phase*3)
  const tune=m.tune*wander,dip=m.shift>0?.4:1
  return {
    idle:{level:Math.cos(mix*Math.PI/2)*.8*m.loud,rate:tune*(1+.04*m.throttle)},
    run:{level:Math.sin(mix*Math.PI/2)*(.5+.55*m.throttle)*dip*m.loud,rate:tune*(low+(high-low)*rev)*(.93+.07*m.throttle)*(m.shift>0?.93:1)},
  }
}

/** Short taps as they are given on Indian roads: [start, length] in seconds. */
const TAPS:[number,number][][]=[[[0,.16]],[[0,.1],[.18,.14]],[[0,.34]],[[0,.09],[.15,.09],[.3,.22]]]

/**
 * One go on the horn of this kind. `which` is the vehicle's own number, so it always has the same horn.
 * `cut` silences this go within 20 ms: a vehicle has one horn, a new press takes it from the old one.
 */
export function honk(ctx:BaseAudioContext,buffers:Map<string,AudioBuffer>,kind:VehicleKind,which:number,to:AudioNode,level:number,random:()=>number){
  const horns=KINDS[kind].horns,horn=horns[which%horns.length]
  const buffer=buffers.get(horn.name)
  if(!buffer) return null
  // The motorbike horn was recorded much louder than the rest.
  if(horn.name==='v-horn-moto') level*=.45
  const rate=(kind==='ksrtc'?.9:1)*(.97+random()*.06)
  const taps:[number,number][]=horn.long?[[0,Math.min(2.4,buffer.duration/rate)]]:TAPS[Math.floor(random()*TAPS.length)]
  let last:AudioBufferSourceNode|null=null
  const made:[AudioBufferSourceNode,GainNode][]=[]
  for(const [start,length] of taps){
    const source=ctx.createBufferSource(),gain=ctx.createGain(),at=ctx.currentTime+start
    const long=Math.min(length,buffer.duration/rate-.01)
    source.buffer=buffer;source.playbackRate.value=rate
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(level,at+.008)
    gain.gain.setValueAtTime(level,at+long-.03)
    gain.gain.linearRampToValueAtTime(0,at+long)
    source.connect(gain);gain.connect(to)
    // A tap starts inside the steady part of the note.
    const offset=horn.long?0:Math.min(.06,Math.max(0,buffer.duration-long*rate-.01))
    source.start(at,offset);source.stop(at+long)
    source.addEventListener('ended',()=>gain.disconnect())
    made.push([source,gain])
    last=source
  }
  return last&&{last,cut(){
    const now=ctx.currentTime
    for(const [source,gain] of made){
      gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(gain.gain.value,now)
      gain.gain.linearRampToValueAtTime(0,now+.008);source.stop(now+.015)
    }
  }}
}
