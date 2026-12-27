import type {Game} from '../core/feature'
import type {Context} from '../core/types'
import {actor,type Actor} from '../core/body'
import {signalsFor,SIZE,type Vehicle} from '../world/traffic/drive'
import {approaches,GREEN,AMBER,ALL_RED,type Approach,type Aspect} from '../world/traffic/signals'
import {routes} from '../world/traffic/routes'
import type {Visitor} from './protocol'

const games=new WeakMap<Context['scene'],Game>()
export const getGame=(ctx:Context)=>games.get(ctx.scene)
const pools=new WeakMap<Game,Promise<Actor>[]>()
export async function prepare(game:Game){
  games.set(game.scene,game)
  // Create the materials during start. Offline runs need no pool.
  if(!import.meta.env.DEV&&new URLSearchParams(location.search).get('online')!=='0'){
    const pool=Array.from({length:8},()=>actor())
    pools.set(game,pool)
    await Promise.allSettled(pool)
  }
  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyG'||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target instanceof HTMLInputElement) return
    if(game.network?.push()) e.stopImmediatePropagation()
  },true)
  return {update(){game.network?.afterFrame()}}
}

// Each slot has its own mixer and colour uniforms. The player's shader is the same for every outfit.
export const takeActor=(game:Game)=>pools.get(game)?.pop()??actor()

export function clock(game:Game){
  const lights=signalsFor(game.traffic.vehicles)
  let original:PropertyDescriptorMap|undefined,offset=0
  const arm=GREEN+AMBER+ALL_RED,drive=arm*approaches.length
  // A two-second walk entry followed by clearance for the 14 m family crossing.
  const phase=()=>((performance.now()+offset)/1000)%(drive+19)
  function aspect(id:Approach):Aspect{
    const t=phase()-approaches.indexOf(id)*arm
    return t<0||t>=GREEN+AMBER?'red':t<GREEN?'green':'amber'
  }
  return {
    sync(time:number,sent=performance.now()){
      offset=time-(sent+performance.now())/2
      if(!lights||original) return
      original=Object.getOwnPropertyDescriptors(lights)
      // Both the lamps and drivers already read the same controller. Keep the solo controller intact.
      Object.defineProperties(lights,{
        aspect:{value:aspect,configurable:true},
        pedestrian:{get(){const t=phase()-drive;return t<0?'red':t<2?'green':'amber'},configurable:true}
      })
    },
    reset(){
      if(lights&&original) Object.defineProperties(lights,original)
      original=undefined
    }
  }
}

type Car=Vehicle&{borrowed?:boolean}
export function cars(game:Game){
  const held=new Map<number,Car>()
  function release(v:Car){
    delete v.borrowed
    v.v=v.waited=0
    let best=Infinity
    for(const r of routes) for(let i=3;i<r.length-3;i++){
      const d=(v.x-r.x[i])**2+(v.z-r.z[i])**2
      if(d>=best||game.traffic.vehicles.some(b=>b!==v&&Math.hypot(b.x-r.x[i],b.z-r.z[i])<(SIZE[b.kind].length+SIZE[v.kind].length)*.5+.6)) continue
      best=d;v.route=r;v.s=i
    }
  }
  return {
    reconcile(list:Visitor[]){
      for(const [id,v] of held) if(!list.some(p=>p.vehicle===id)){
        release(v);held.delete(id)
      }
    },
    move(p:Visitor){
      const v:Car=game.traffic.vehicles[p.vehicle]
      if(!v||v.borrowed&&!held.has(v.id)) return
      held.set(v.id,v)
      v.borrowed=true
      v.x=p.x;v.z=p.z;v.yaw=p.yaw;v.v=p.v;v.waited=v.push=0
      const size=SIZE[v.kind]
      for(let i=0;i<v.spots.length;i++){
        const d=(i/(v.spots.length-1)-.5)*(size.length-2*size.half)
        v.spots[i].x=v.x+Math.sin(v.yaw)*d
        v.spots[i].z=v.z+Math.cos(v.yaw)*d
      }
    }
  }
}
