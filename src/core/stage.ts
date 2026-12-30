// What the start screen and the street share: the canvas, the renderer, the camera, and the numbers the tests read.
import * as T from 'three/webgpu'
import type {Params} from './types'

export const query=new URLSearchParams(location.search)
export const params:Params={time:(['sunny','evening','overcast'] as const).find(t=>t===query.get('time'))??'sunny',rain:query.get('rain')==='1',cam:query.get('cam')}
export const canvas=document.querySelector('canvas')!
export const output=document.querySelector('output')!
export const state={ready:false,/** The start screen can be used. */lobby:false,error:'',engine:'three',backend:'',renderer:'',mode:params.rain?'rain':'dry',time:params.time as string,
  hour:15.5,night:0,setHour:null as null|((h:number)=>void),
  cam:'walk',position:[0,0,0],frameMs:0,/** Milliseconds of script a picture, smoothed. */busy:0,drawCalls:0,triangles:0,resolution:[0,0],heading:180,
  /** Share of the screen's own pixels that is drawn. */
  scale:T.MathUtils.clamp(Number(query.get('scale'))||.8333,.6,1),
  phase:'foot',speed:0,ground:0,scooter:null as null|{x:number,z:number,yaw:number,v:number},offer:null as null|{x:number,z:number,range:number,ready:boolean}}
Object.assign(window,{__SUNDAY__:state})
/** Never more than a full HD picture, also on a 4K screen or a phone. */
const PIXELS=1920*1080

/** Moves the auto along the line of the loading screen. */
export const step=(part:number)=>(window as unknown as {__INTRO_PROGRESS__?:(p:number)=>void}).__INTRO_PROGRESS__?.(part)

export async function openStage(){
  const camera=new T.PerspectiveCamera(50,16/9,.05,420)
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
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    // Windows often enlarges everything by 125 or 150%. Without this the picture is drawn small and stretched, and looks soft.
    const sharp=Math.min(devicePixelRatio||1,Math.max(1,Math.sqrt(PIXELS/(innerWidth*innerHeight))))
    const w=Math.round(innerWidth*sharp*state.scale),h=Math.round(innerHeight*sharp*state.scale)
    renderer.setSize(w,h,false)
    state.resolution=[canvas.width,canvas.height]
  }
  return {renderer,camera,resize}
}
export type Stage=Awaited<ReturnType<typeof openStage>>
