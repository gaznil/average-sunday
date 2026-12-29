// Fetches the street's files before they are needed, a few at a time. Nothing is kept here: the browser's own store has them.
import {light} from './device'
import {MOODS} from '../look/light'
import {fileNames} from '../people/models'
import type {Params} from './types'

const SURFACES=['asphalt_02','painted_concrete_02','red_brick_pavers','red_dirt_mud_01','concrete_moss','plastered_wall_04','clay_roof_tiles_02','painted_metal_shutter','bark_willow_02']
const list=({time}:Params)=>[
  ...SURFACES.flatMap(t=>['col','nor','arm'].map(k=>`/assets/tex/${light?'small/':''}${t}_${k}.jpg`)),
  ...fileNames.filter(n=>!light||!n.endsWith('.mid')).map(n=>`/assets/people/${n}.glb`),
  `/assets/sky/${MOODS[time].sky}.hdr`,'/assets/fonts/BalooChettan2.ttf','/assets/fonts/BarlowCondensed.ttf',
]

/** Call it to begin; call it again with `tell` to hear how far it is. Both promises end when all files are there. */
export function fetchQuietly(params:()=>Params){
  const had=new Map<string,Promise<void>>()
  let tell:((part:number)=>void)|undefined
  return async(listen?:(part:number)=>void)=>{
    tell=listen??tell
    const wanted=list(params())
    let next=0,done=0
    const one=async()=>{
      while(next<wanted.length){
        const url=wanted[next++]
        // A file that fails is asked for again by whoever needs it, and that one reports the error.
        let got=had.get(url)
        if(!got) had.set(url,got=fetch(url,{priority:listen?'auto':'low'} as RequestInit).then(r=>r.arrayBuffer()).then(()=>{},()=>{}))
        await got
        tell?.(++done/wanted.length)
      }
    }
    await Promise.all(Array.from({length:listen?8:3},one))
  }
}
