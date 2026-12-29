// How a lane joins the game without touching main.ts: a folder src/features/<name>/index.ts with `export default {...} satisfies Feature`.
import type R from '@dimforge/rapier3d-compat'
import type {Actor} from './body'
import type {Chase} from './chase'
import type {Controls,Walker} from './player'
import type {Ride} from './ride'
import type {Context,Part} from './types'
import type {Floor} from './world'
import type {Traffic} from '../world/traffic'
import type {createPeople} from '../people'
import type {createAudio} from '../audio'
import type {online} from '../online'
import type {createSpray} from '../look/spray'

export interface Game extends Context {
  spray:ReturnType<typeof createSpray>
  world:R.World;floor:Floor;loose:Set<number>
  player:Walker;person:Actor;input:Controls;view:Chase;ride:Ride
  traffic:Traffic;people:Awaited<ReturnType<typeof createPeople>>;audio:ReturnType<typeof createAudio>
  /** Null until the first frames have flowed, and when playing alone. */
  readonly network:ReturnType<typeof online>|undefined
  /** The plain numbers the tests read: window.__SUNDAY__. */
  state:{ready:boolean,phase:string,position:number[],heading:number,speed:number}&Record<string,unknown>
  /** Between features: `game.events.dispatchEvent(new CustomEvent('bump',{detail}))`. Write every name you send in docs/CONVENTIONS.md. */
  events:EventTarget
  /** Stands the player somewhere at once. False when there is no ground or no room. */
  place(x:number,z:number,heading?:number):boolean
}
export interface Live {
  /** Every frame, after player and camera have moved and before drawing: a feature may still move the camera or hide the player here. */
  update?(dt:number,time:number):void
  /** Plain data for the tests: window.__SUNDAY__.features.<name>. */
  read?():unknown
}
export interface Feature {
  /** Things that stand in the world. Before physics and before the shaders are prepared, so nothing stutters later. */
  build?(ctx:Context,parts:Part[]):void|Promise<void>
  /** Once, when player, ride, traffic and people exist, before the first frame. */
  start?(game:Game):Live|void|Promise<Live|void>
}
const found=import.meta.glob<Feature>('../features/*/index.ts',{eager:true,import:'default'})
const off=new Set((new URLSearchParams(location.search).get('off')??'').split(','))
/** Address option `?off=map,menu` leaves features out: for tests and for measuring what one costs. */
export const features=Object.entries(found).map(([path,feature])=>({name:path.split('/')[2],feature})).filter(f=>!off.has(f.name))
