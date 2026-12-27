import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type {Context,Look,Part,Params} from './types'
import {worldFor} from './world'
import {actor,controller} from './player'
import {createTraffic} from '../world/traffic'
import {createZebra} from '../world/traffic/zebra'
import {createPeople} from '../people'
import {createAudio,moving} from '../audio'
import {spots} from './cameras'

const query=new URLSearchParams(location.search)
const params:Params={time:query.get('time')==='overcast'?'overcast':'evening',rain:query.get('rain')==='1',cam:query.get('cam')}
const canvas=document.querySelector('canvas')!
const output=document.querySelector('output')!
const state={ready:false,error:'',engine:'three',backend:'',renderer:'',mode:params.rain?'rain':'dry',time:params.time,
  cam:'walk',position:[0,0,0],frameMs:0,drawCalls:0,triangles:0,resolution:[0,0],heading:180,
  scale:T.MathUtils.clamp(Number(query.get('scale'))||.8333,.65,1)}
Object.assign(window,{__SUNDAY__:state})

async function start(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,16/9,.05,420)
  const renderer=new T.WebGPURenderer({canvas,reversedDepthBuffer:true})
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
    const w=Math.round(innerWidth*state.scale),h=Math.round(innerHeight*state.scale)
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
  const people=await createPeople(ctx,person.root.position,zebra)
  const traffic=await createTraffic(ctx,()=>[person.root.position],zebra)
  parts.push(people,traffic)
  const {world,grounds,follow}=worldFor(ctx,parts,replacesBuildings)
  const patch=new T.Mesh(new T.PlaneGeometry(.85,.85).rotateX(-Math.PI/2).translate(0,.014,0),look.surface('contact'))
  person.root.add(patch)
  scene.add(person.root)
  const player=controller(world,person,camera,canvas,grounds)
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
  await look.prepare()
  Object.assign(state,{setCamera,spots:Object.keys(spots),stubLook:!Object.keys(looks).length,stubStreet:!Object.keys(streets).length,
    walk(seconds:number,heading:number){
      setCamera(null)
      angle=T.MathUtils.degToRad(heading)
      remaining=seconds
    }})
  let last=0,time=0,total=0,count=0,smooth=0
  const begun=performance.now()
  function frame(now:number){
    state.frameMs=last?now-last:0
    last=now
    const dt=Math.min(.1,state.frameMs/1000)
    time+=dt
    let focus:T.Vector3
    if(params.cam){
      const [eye,target,lens=50]=spots[params.cam]
      if(camera.fov!==lens){camera.fov=lens;camera.updateProjectionMatrix()}
      focus=new T.Vector3(...target)
      camera.position.set(...eye);camera.lookAt(focus)
      person.root.visible=false
    }else{
      if(camera.fov!==50){camera.fov=50;camera.updateProjectionMatrix()}
      focus=remaining>0?player.update(Math.min(dt,remaining),angle):player.update(dt)
      remaining-=dt
    }
    state.heading=T.MathUtils.radToDeg(player.heading)
    state.position=player.p.toArray()
    for(const part of parts) part.update?.(dt,time)
    follow(traffic.solids)
    traffic.vehicles.forEach((v,i)=>engines[i](at.set(v.x,.6,v.z),v.v))
    audio.update(dt,{position:player.p,moved:params.cam?0:player.moved,ground:player.ground})
    look.update(dt,focus)
    renderer.info.reset()
    look.render()
    state.drawCalls=renderer.info.render.drawCalls
    state.triangles=renderer.info.render.triangles
    // The first frames stall while the graphics chip prepares each material. Stay on the loading screen until they flow.
    if(!state.ready){
      smooth=state.frameMs>0&&state.frameMs<100?smooth+1:0
      if(smooth>=20||now-begun>20000){output.value='';state.ready=true}
    }
    if(!query.has('scale')&&!document.hidden){
      total+=state.frameMs;count++
      if(total>=2500){
        const mean=total/count
        const scale=T.MathUtils.clamp(state.scale+(mean>30?-.04:mean<21?.025:0),.65,1)
        if(scale!==state.scale){state.scale=scale;fit()}
        total=count=0
      }
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch(e=>{state.error=output.value=String(e);console.error(e)})
