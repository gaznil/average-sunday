// Fetches the street's files before they are needed, a few at a time. Nothing is kept here: the browser's own store has them.
// @ts-expect-error virtual module provided by tools/rapier-wasm.ts
import rapierWasmUrl from 'virtual:rapier-wasm-url'
import {light} from './device'
import {MOODS} from '../look/light'
import {fileNames} from '../people/models'
import type {Params} from './types'

const SURFACES=['asphalt_02','painted_concrete_02','red_brick_pavers','red_dirt_mud_01','concrete_moss','plastered_wall_04','clay_roof_tiles_02','painted_metal_shutter','bark_willow_02']
const sky=light?'/assets/phone/sky/':'/assets/sky/'
const people=light?'/assets/phone/people/':'/assets/people/'
const textures=light?'/assets/phone/tex/':'/assets/tex/'
const list=({time}:Params)=>[
  sky+MOODS[time].sky+'.hdr',
  rapierWasmUrl,
  ...SURFACES.flatMap(t=>['col','nor','arm'].map(k=>textures+t+'_'+k+(light?'.webp':'.jpg'))),
  ...fileNames.filter(n=>!light||!n.endsWith('.mid')).flatMap(n=>(light&&n.includes('-anims-')?['solo-','crowd-']:['']).map(prefix=>people+prefix+n+'.glb')),
]

function warm(url:string){
  // Match TextureLoader's image request so Chrome can reuse it across Play.
  if(/\.(webp|jpg)$/.test(url)){
    const image=new Image()
    image.crossOrigin='anonymous'
    image.fetchPriority='high'
    image.src=url
    return image.decode()
  }
  return fetch(url,{priority:'high'}).then(r=>r.arrayBuffer())
}

/** Play joins queued requests. Scene construction can begin as soon as the sky is ready. */
export function fetchQuietly(params:()=>Params){
  const had=new Map<string,Promise<void>>()
  let generation=0
  return async(listen?:(part:number)=>void)=>{
    const id=++generation,wanted=list(params())
    let next=0
    const one=async()=>{
      while(id===generation&&next<wanted.length){
        const url=wanted[next++]
        let got=had.get(url)
        if(!got)had.set(url,got=warm(url).then(()=>{},()=>{}))
        await got
      }
    }
    const workers=Array.from({length:listen?6:light?2:3},one)
    if(!listen){await Promise.all(workers);return}
    await Promise.all([had.get(wanted[0]),had.get(wanted[1])])
    listen(1)
  }
}
