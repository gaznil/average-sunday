import type {Game} from '../core/feature'
import type {Context} from '../core/types'
import {actor,type Actor} from '../core/body'
import {signalsFor,footprint,type Vehicle} from '../world/traffic/drive'
import {approaches,GREEN,AMBER,ALL_RED,type Approach,type Aspect} from '../world/traffic/signals'
import type {Visitor} from './protocol'
import {setServerTime} from './clock.ts'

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
  const now=()=>performance.now()+offset
  const synced=()=>!!original
  setServerTime(game.scene,()=>synced()?now():null)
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
    },
    now,
    synced
  }
}

type Car=Vehicle&{borrowed?:boolean}
export function cars(game:Game){
  const held=new Map<number,Car>()
  /** It stays where that player left it. The traffic queues behind it, and clears it away later if it holds everybody up. */
  function release(v:Car){
    delete v.borrowed;delete v.guest;delete v.wheels;delete v.seated
    v.v=v.waited=v.left=0
    v.occupied=false
  }
  return {
    reconcile(list:Visitor[]){
      for(const [id,v] of held) if(!list.some(p=>p.vehicle===id)){
        release(v);held.delete(id)
      }
    },
    /** `seen`: his own figure sits in it. Otherwise, far away, the plain driver of the street does. */
    move(p:Visitor,seen:boolean,dt:number){
      const v:Car=game.traffic.vehicles[p.vehicle]
      if(!v||v.borrowed&&!held.has(v.id)) return
      held.set(v.id,v)
      v.borrowed=v.guest=true;v.occupied=!seen
      const w=v.wheels??={steer:0,spin:0,rearSpin:0,pitch:0,lean:0}
      w.steer=p.steer;w.lean=p.lean;w.pitch=p.pitch;w.spin+=p.v*dt;w.rearSpin=w.spin
      v.x=p.x;v.y=p.y;v.z=p.z;v.yaw=p.yaw;v.v=p.v;v.waited=v.push=0
      delete v.left;delete v.queued
      footprint(v)
    }
  }
}
