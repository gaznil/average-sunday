import type {Camera,Vector3} from 'three/webgpu'
import type {Params,SurfaceName} from '../core/types'
import {createEngine,load,type Vehicle,type VehicleKind} from './engine'

export interface Hearing {
  /** The player's feet. */
  position:Vector3
  /** Metres walked in this frame. */
  moved:number
  /** What is underfoot. */
  ground:SurfaceName
}

export interface Audio { update(dt:number,hearing:Hearing):void }

const vehicles=new Set<Vehicle>()

/** For a moving vehicle: call the returned function each frame with where it is and how fast it goes. */
export function moving(name:VehicleKind):(position:Vector3,speed:number)=>void{
  const vehicle:Vehicle={kind:name,x:0,y:0,z:0,speed:0,fresh:false,age:1}
  vehicles.add(vehicle)
  return (position,speed)=>{
    vehicle.x=position.x;vehicle.y=position.y;vehicle.z=position.z
    vehicle.speed=speed;vehicle.fresh=true
  }
}

const KEY='average-sunday.muted'
const SPEAKER='<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>'
const ON=SPEAKER+'<path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>'
const OFF=SPEAKER+'<path d="M16 9.5l5 5M21 9.5l-5 5"/>'

/** The round button at the top right. */
function muteButton(toggle:()=>void){
  const style=document.createElement('style')
  style.textContent=`#sound{position:fixed;top:14px;right:14px;z-index:10;width:44px;height:44px;border:0;border-radius:50%;padding:10px;
    background:#0009;color:#fff;cursor:pointer}#sound:hover{background:#000c}#sound:focus-visible{outline:3px solid #ffb45c;outline-offset:2px}
    #sound svg{display:block;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}`
  const button=document.createElement('button')
  button.id='sound';button.type='button'
  button.addEventListener('click',toggle)
  document.head.append(style)
  document.body.append(button)
  return (muted:boolean)=>{
    button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${muted?OFF:ON}</svg>`
    button.setAttribute('aria-label',muted?'Unmute sound':'Mute sound')
  }
}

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
  function begin(){
    if(!context){
      context=new AudioContext()
      const created=context
      void load(created).then(buffers=>{
        engine=createEngine(created,buffers,params,vehicles)
        engine.output.gain.value=0
        level(1.5)
      })
    }
    if(context.state==='suspended'&&!document.hidden) void context.resume()
  }
  for(const type of ['pointerdown','pointerup','keydown']) window.addEventListener(type,begin,true)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) void context?.suspend();else void context?.resume()
  })

  const show=muteButton(toggle)
  function toggle(){
    muted=!muted
    try{localStorage.setItem(KEY,muted?'1':'0')}catch{/* storage may be blocked */}
    show(muted)
    level(.15)
  }
  show(muted)
  window.addEventListener('keydown',e=>{if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey) toggle()})

  return {update(dt,hearing){
    if(!engine||context?.state!=='running') return
    const m=camera.matrixWorld.elements
    engine.update(dt,{moved:hearing.moved,ground:hearing.ground,
      ear:{x:m[12],y:m[13],z:m[14]},forward:{x:-m[8],y:-m[9],z:-m[10]},up:{x:m[4],y:m[5],z:m[6]}})
  }}
}
