import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type {Context,Look,Part,Params} from './types'
import {worldFor} from './world'
import {actor} from './body'
import {chase} from './chase'
import {controls,walker} from './player'
import {createRide,TOP} from './ride'
import {createPrompt} from './prompt'
import {createTraffic} from '../world/traffic'
import {createZebra} from '../world/traffic/zebra'
import {createPeople} from '../people'
import {createAudio,moving} from '../audio'
import {spots} from './cameras'
import {online} from '../online'
import {createSpray} from '../look/spray'
import {createMeter} from './meter'
import {settingsHold,subtitleChoice} from './settings'
import {features,type Game,type Live} from './feature'

const query=new URLSearchParams(location.search)
const params:Params={time:(['sunny','evening','overcast'] as const).find(t=>t===query.get('time'))??'sunny',rain:query.get('rain')==='1',cam:query.get('cam')}
const canvas=document.querySelector('canvas')!
const output=document.querySelector('output')!
const state={ready:false,error:'',engine:'three',backend:'',renderer:'',mode:params.rain?'rain':'dry',time:params.time,
  cam:'walk',position:[0,0,0],frameMs:0,/** Milliseconds of script a picture, smoothed. */busy:0,drawCalls:0,triangles:0,resolution:[0,0],heading:180,
  /** Share of the screen's own pixels that is drawn. */
  scale:T.MathUtils.clamp(Number(query.get('scale'))||.8333,.6,1),
  phase:'foot',speed:0,ground:0,scooter:null as null|{x:number,z:number,yaw:number,v:number},offer:null as null|{x:number,z:number,range:number,ready:boolean}}
Object.assign(window,{__SUNDAY__:state})
/** Never more than a full HD picture, also on a 4K screen or a phone. */
const PIXELS=1920*1080

async function start(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,16/9,.05,420)
  const renderer=new T.WebGPURenderer({canvas,reversedDepthBuffer:true,trackTimestamp:query.has('gpu')})
  await renderer.init()
  const backend=renderer.backend as unknown as {isWebGPUBackend:boolean,device:GPUDevice}
  state.backend=backend.isWebGPUBackend?'webgpu':'webgl2'
  if(backend.isWebGPUBackend){
    const info=backend.device.adapterInfo
    state.renderer=[info.vendor,info.architecture,info.device,info.description].join(' ').trim()
  }else{
    const gl=canvas.getContext('webgl2')!,ext=gl.getExtension('WEBGL_debug_renderer_info')
    state.renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
  }
  renderer.info.autoReset=false
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    // Windows often enlarges everything by 125 or 150%. Without this the picture is drawn small and stretched, and looks soft.
    const sharp=Math.min(devicePixelRatio||1,Math.max(1,Math.sqrt(PIXELS/(innerWidth*innerHeight))))
    const w=Math.round(innerWidth*sharp*state.scale),h=Math.round(innerHeight*sharp*state.scale)
    renderer.setSize(w,h,false)
    state.resolution=[canvas.width,canvas.height]
  }
  resize()
  const looks=import.meta.glob<{createLook:(ctx:Omit<Context,'look'>)=>Promise<Look>}>('../look/index.ts')
  const streets=import.meta.glob<{createStreet:(ctx:Context)=>Promise<{parts:Part[],replacesBuildings:number[]}>}>('../world/street/index.ts')
  const [{createLook},{createStreet},person]=await Promise.all([
    looks['../look/index.ts']?.()??import('./lookStub'),
    streets['../world/street/index.ts']?.()??import('./streetStub'),actor(),R.init()])
  const look=await createLook({scene,camera,renderer,params})
  const ctx={scene,camera,renderer,params,look}
  const {parts,replacesBuildings}=await createStreet(ctx)
  const zebra=createZebra()
  /** The player as the others see him: on foot, or as fast and as wide as a scooter. */
  const me={x:0,z:-17.4,vx:0,vz:0}
  let network:ReturnType<typeof online>|undefined
  const nearby={...me}
  const people=await createPeople(ctx,nearby,zebra)
  let ride:ReturnType<typeof createRide>|null=null
  const traffic=await createTraffic(ctx,()=>[...(ride?.phase==='foot'?[me]:[]),...(ride?.obstacles()??[]),...(network?.obstacles()??[]),
    // Who runs, fights or lies on the road. The others keep to their ways.
    ...people.entries.filter(e=>e.person.gesture.controlled).map(({person:{x,z}})=>({x,z,vx:0,vz:0}))],zebra)
  parts.push(people,traffic)
  await Promise.all(features.map(f=>f.feature.build?.(ctx,parts)))
  const {world,floor,loose,follow}=worldFor(ctx,parts,replacesBuildings)
  const patch=new T.Mesh(new T.PlaneGeometry(.85,.85).rotateX(-Math.PI/2).translate(0,.014,0),look.surface('contact'))
  person.root.add(patch)
  scene.add(person.root)
  const input=controls(canvas)
  settingsHold(input.holds);subtitleChoice()
  // The camera looks past the player and the scooter under him, but not past anything else.
  const view=chase(world,camera,c=>c!==player.body&&c!==ride?.mine?.body)
  const player=walker(world,person,input,view,floor)
  loose.add(player.body.handle)
  const crowd=people.entries.map(e=>e.person)
  const spray=createSpray()
  scene.add(spray.mesh)
  ride=createRide(ctx,world,floor,loose,player,person,input,view,traffic,crowd,spray)
  const riding=ride
  const prompt=createPrompt(camera,()=>riding.use())
  const meter=createMeter(),was=camera.position.clone()
  const motor=moving('scooter')
  const audio=createAudio(camera,params)
  const engines=traffic.vehicles.map(v=>moving(v.kind==='carrier'?'auto':v.kind)), at=new T.Vector3()
  function fit(){resize();look.resize(canvas.width,canvas.height)}
  window.addEventListener('resize',fit)
  fit()
  let remaining=0,angle=0
  function setCamera(spot:string|null){
    if(spot && spot!=='walk'&&!Object.hasOwn(spots,spot)) throw Error('Unknown spot '+spot)
    state.cam=spot||'walk'
    params.cam=state.cam==='walk'?null:state.cam
    remaining=0
  }
  setCamera(params.cam)
  /** For arriving and for the tests: stand somewhere at once. False if there is no ground or no room. */
  function place(x:number,z:number,heading=180){
    const under=floor(x,1,z)
    if(riding.phase!=='foot'||!under||under.y>.3) return false
    const old=player.p.clone()
    player.place(x,under.y,z,T.MathUtils.degToRad(heading))
    const taken=world.intersectionWithShape({x,y:under.y+1,z},{x:0,y:0,z:0,w:1},new R.Cylinder(.7,.35),undefined,undefined,player.body)
    if(taken){player.place(old.x,old.y,old.z);return false}
    input.look.heading=T.MathUtils.degToRad(heading)
    return true
  }
  Object.assign(state,{setCamera,spots:Object.keys(spots),stubLook:!Object.keys(looks).length,stubStreet:!Object.keys(streets).length,
    walk(seconds:number,heading:number){
      setCamera(null)
      angle=T.MathUtils.degToRad(heading)
      remaining=seconds
    },
    place,
    /** For pictures of one corner: eye and target. */
    spotAt(view:(typeof spots)[string]){spots.custom=view;setCamera('custom')}})
  const game:Game={...ctx,world,floor,loose,player,person,input,view,ride:riding,traffic,people,audio,place,events:new EventTarget(),
    get network(){return network},state:state as unknown as Game['state']}
  const live:(Live&{name:string})[]=[]
  for(const {name,feature} of features){const made=await feature.start?.(game);if(made) live.push(Object.assign(made,{name}))}
  Object.defineProperty(state,'features',{enumerable:true,get:()=>Object.fromEntries(live.map(l=>[l.name,l.read?.()??true]))})
  await look.prepare()
  // Online everybody arrives here: spread them out, so that nobody stands inside somebody else.
  if(!import.meta.env.DEV) for(let i=0;i<6;i++){
    const a=Math.random()*Math.PI*2,r=.8+Math.random()*2.2
    if(place(me.x+Math.sin(a)*r,me.z+Math.cos(a)*r)) break
  }
  // Kept out of the state, which the tests read as plain data.
  Object.defineProperty(state,'game',{value:{renderer,ride:riding,player,person,input,view,camera,world,traffic,people:crowd,motion:look.motion,shadows:(look as {shadows?:unknown}).shadows,events:game.events}})
  let last=0,lastDisplay=0,time=0,total=0,count=0,smooth=0,top=1,raised=false
  const begun=performance.now()
  function frame(now:number){
    const began=performance.now()
    // Auto quality needs the display cadence even when simulation time runs faster.
    const display=Number(document.timeline.currentTime??now)
    state.frameMs=lastDisplay?display-lastDisplay:0
    lastDisplay=display
    const dt=last?Math.min(.1,(now-last)/1000):0
    last=now
    time+=dt
    network?.update(dt)
    Object.assign(nearby,network?.avoid(me)??me)
    // Traffic first: the camera must see where the buses are now, not where they were.
    for(const part of parts) part.update?.(dt,time)
    follow(traffic.solids)
    let focus:T.Vector3
    // In somebody's car or bus. The feature that took it moves the player and writes his state.
    const driving=riding.phase==='foot'&&!player.body.isEnabled()
    if(params.cam){
      const [eye,target,lens=50]=spots[params.cam]
      if(camera.fov!==lens){camera.fov=lens;camera.updateProjectionMatrix()}
      focus=new T.Vector3(...target)
      camera.position.set(...eye);camera.lookAt(focus)
      person.root.visible=false
    }else{
      focus=riding.update(dt)??(driving?player.p:remaining>0?player.update(Math.min(dt,remaining),angle):player.update(dt))
      remaining-=dt
      person.root.visible=riding.through>.5||player.through>.5||view.reach>.55
    }
    state.heading=T.MathUtils.radToDeg(input.look.heading)
    if(!driving) state.position=player.p.toArray()
    const s=riding.mine,offer=riding.offer
    me.vx=dt?(player.p.x-me.x)/dt:0;me.vz=dt?(player.p.z-me.z)/dt:0
    me.x=player.p.x;me.z=player.p.z
    if(!driving){state.phase=riding.phase;state.speed=s?s.v:player.speed}
    state.scooter=s&&{x:s.x,z:s.z,yaw:s.yaw,v:s.v}
    state.offer=offer&&{x:offer.scooter.x,z:offer.scooter.z,range:offer.range,ready:offer.ready}
    patch.visible=riding.phase==='foot'&&!driving
    prompt.update(dt,params.cam?null:offer,params.cam?'foot':riding.phase,s?.v??0,riding.note,driving)
    if(s) motor(at.set(s.x,.6,s.z),riding.engine,riding.pedals)
    traffic.vehicles.forEach((v,i)=>engines[i](at.set(v.x,.6,v.z),v.v))
    audio.update(dt,{position:player.p,moved:params.cam||driving||riding.phase!=='foot'?0:player.moved,ground:player.ground})
    // What the wheels of the others throw up, near enough to be seen.
    for(const v of traffic.vehicles) if(v.v>3&&Math.hypot(v.x-camera.position.x,v.z-camera.position.z)<26){
      const wide=v.kind==='bus'?1.05:v.kind==='scooter'?0:.6,rear=v.kind==='bus'?-3:v.kind==='scooter'?-.6:-1.2
      for(const k of wide?[-1,1]:[1]) spray.wheel(10+v.id*2+k,v.x+Math.sin(v.yaw)*rear+Math.cos(v.yaw)*wide*k,v.z+Math.cos(v.yaw)*rear-Math.sin(v.yaw)*wide*k,v.yaw,v.v,dt,v.kind==='bus'?1.6:.7)
    }
    spray.update(dt)
    const m=look.motion,quick=s?Math.min(1,Math.abs(s.v)/12):0
    riding.calm=meter.calm
    meter.update(driving||riding.phase==='riding',driving||riding.through<.5,driving?state.speed:s?.v??0)
    m.bike=riding.matrix??person.root.matrixWorld
    m.blur=meter.calm||params.cam?0:s?1:.45
    m.visor=riding.through>.5&&!meter.calm?(params.rain?.75:.3*quick):0
    if(dt) m.velocity.subVectors(camera.position,was).divideScalar(dt).clampLength(0,TOP)
    was.copy(camera.position)
    for(const l of live) l.update?.(dt,time)
    look.update(dt,focus)
    renderer.info.reset()
    look.render()
    state.drawCalls=renderer.info.render.drawCalls
    state.triangles=renderer.info.render.triangles
    // The first frames stall while the graphics chip prepares each material. Stay on the loading screen until they flow.
    if(!state.ready){
      smooth=state.frameMs>0&&state.frameMs<100?smooth+1:0
      if(smooth>=20||now-begun>20000){
        output.value='';state.ready=true
        network=online(ctx,people,riding,player,person,patch,audio)
        Object.defineProperty(state,'online',{enumerable:true,get:network.read})
      }
    }
    if(!query.has('scale')&&!document.hidden&&state.ready){
      total+=state.frameMs;count++
      if(total>=2500){
        const mean=total/count
        // A browser saving battery shows 30 pictures a second whatever the size: 33 ms is no reason to blur.
        // With every frame in time, try a larger picture. If that costs frames, go back and leave it there.
        const failed=raised&&mean>18.5
        if(failed) top=state.scale-.04
        raised=!failed&&mean<17.2&&state.scale<top
        // Under about 48 a second a slightly smaller picture is worth it, but not smaller than three quarters.
        const slow=mean>36||mean>20.8&&(mean<32||mean>34.5)&&state.scale>.76
        if(slow) top=Math.min(top,state.scale)
        const scale=T.MathUtils.clamp(state.scale+(failed||slow?-.04:raised?.04:0),.7,top)
        if(scale!==state.scale){state.scale=scale;fit()}
        total=count=0
      }
    }
    state.busy+=(performance.now()-began-state.busy)*.03
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch(e=>{state.error=output.value=String(e);console.error(e)})
