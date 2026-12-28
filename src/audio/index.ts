import type {Camera,Vector3} from 'three/webgpu'
import type {Params,SurfaceName} from '../core/types'
import {toBar} from '../core/bar'
import {createEngine,loadBatch,REST_FILES,START_FILES,type Cue,type CueEvent,type Feet,type Point,type Vehicle,type VehicleKind} from './engine'
import {speaker,type Voice} from './voice'

export interface Hearing {
  /** The player's feet. */
  position:Vector3
  /** Metres walked in this frame. */
  moved:number
  /** What is underfoot. */
  ground:SurfaceName
}

export interface Audio {
  update(dt:number,hearing:Hearing):void
  /** Another player's microphone, heard from where they stand. Null until the browser allows sound. */
  voice(stream:MediaStream):Voice|null
}

const vehicles=new Set<Vehicle>()
const cues:CueEvent[]=[]
const feet=new Set<Feet>()

/** One sound now. `strength` 0 to 1. */
export function cue(name:Cue,at?:Point,strength=1){if(cues.length<16) cues.push({name,at:at&&{x:at.x,y:at.y,z:at.z},strength})}

/** For another player on foot: call `step` each frame with where they are and how far they moved, `end` when they leave. */
export function walking(){
  const f:Feet={x:0,y:0,z:0,moved:0,ground:'asphalt'}
  feet.add(f)
  return {step(at:Point,moved:number,ground:SurfaceName){f.x=at.x;f.y=at.y;f.z=at.z;f.moved+=moved;f.ground=ground},end(){feet.delete(f)}}
}

/** For a moving vehicle: call the returned function each frame with where it is and how fast it goes. */
export function moving(name:VehicleKind):(position:Vector3,speed:number,pedals?:{gas:number,brake:number})=>void{
  const vehicle:Vehicle={kind:name,x:0,y:0,z:0,speed:0,fresh:false,age:1}
  vehicles.add(vehicle)
  return (position,speed,pedals)=>{
    vehicle.x=position.x;vehicle.y=position.y;vehicle.z=position.z
    vehicle.speed=speed;vehicle.fresh=true
    vehicle.gas=pedals?.gas;vehicle.brake=pedals?.brake
  }
}

const KEY='average-sunday.muted'
const SPEAKER='<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>'
const ON=SPEAKER+'<path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>'
const OFF=SPEAKER+'<path d="M16 9.5l5 5M21 9.5l-5 5"/>'

/** The round button at the top right. */
function muteButton(toggle:()=>void){
  const style=document.createElement('style')
  style.textContent=`#sound{width:44px;height:44px;border:0;border-radius:50%;padding:10px;
    background:#0009;color:#fff;cursor:pointer}#sound:hover{background:#000c}#sound:focus-visible{outline:3px solid #ffb45c;outline-offset:2px}
    #sound svg{display:block;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}`
  const button=document.createElement('button')
  button.id='sound';button.type='button'
  button.addEventListener('click',toggle)
  document.head.append(style)
  toBar('sound',button)
  return (muted:boolean)=>{
    button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${muted?OFF:ON}</svg>`
    button.setAttribute('aria-label',muted?'Unmute sound':'Mute sound')
  }
}

interface SundayProbe { __SUNDAY__?: { ready?: boolean } }

export function createAudio(camera:Camera,params:Params):Audio{
  let muted=false
  try{muted=localStorage.getItem(KEY)==='1'}catch{/* storage may be blocked */}
  let context:AudioContext|null=null,engine:ReturnType<typeof createEngine>|null=null

  /** Ramps the output to the wanted level. */
  function level(seconds:number){
    if(!context||!engine) return
    const gain=engine.output.gain,now=context.currentTime
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(gain.value,now)
    gain.linearRampToValueAtTime(muted?0:1,now+seconds)
  }
  // Browsers allow sound only after a key or a click.
  // Start the warm morning engine right away and load the morning files first so nothing sounds thin before everything decodes.
  function begin(){
    if(!context){
      context=new AudioContext()
      const created=context
      const buffers=new Map<string,AudioBuffer>()
      let seed=1709
      const random=()=>(seed=(seed*48271)%2147483647)/2147483647
      engine=createEngine(created,buffers,params,vehicles,random)
      engine.output.gain.value=0
      level(1.2)
      void (async ()=>{
        const missingStart=await loadBatch(created,START_FILES,buffers)
        engine?.hydrate()
        const missingRest=await loadBatch(created,REST_FILES,buffers)
        engine?.hydrate()
        const missing=[...missingStart,...missingRest]
        if(missing.length) console.warn(`Sound: ${missing.length} files missing (python tools/fetch_sounds.py): ${missing.join(', ')}`)
      })()
    }
    if(context.state==='suspended'&&!document.hidden) void context.resume()
  }
  for(const type of ['pointerdown','pointerup','keydown']) window.addEventListener(type,begin,true)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) void context?.suspend();else void context?.resume()
  })

  // Every button on the page answers with a quiet click.
  window.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('button,[role=button],summary')) cue('tap')},true)

  const show=muteButton(toggle)
  function toggle(){
    muted=!muted
    try{localStorage.setItem(KEY,muted?'1':'0')}catch{/* storage may be blocked */}
    show(muted)
    level(.15)
  }
  show(muted)
  window.addEventListener('keydown',e=>{if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey) toggle()})

  return {voice:stream=>context&&engine?speaker(context,stream,engine.output):null,update(dt,hearing){
    // Old cues must not all sound at once when the sound starts.
    if(!engine||context?.state!=='running'){cues.length=0;for(const f of feet) f.moved=0;return}
    const m=camera.matrixWorld.elements
    const sunday=(window as unknown as SundayProbe).__SUNDAY__
    const starting=document.body.classList.contains('sunday-menu')||(sunday!==undefined&&!sunday.ready)
    engine.update(dt,{moved:hearing.moved,ground:hearing.ground,at:hearing.position,cues,others:feet,starting,
      ear:{x:m[12],y:m[13],z:m[14]},forward:{x:-m[8],y:-m[9],z:-m[10]},up:{x:m[4],y:m[5],z:m[6]}})
    cues.length=0
    for(const f of feet) f.moved=0
  }}
}
