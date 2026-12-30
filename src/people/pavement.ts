import {groundAt,surfaceAt} from '../world/street/geo.ts'
import type {BodyPoint} from './solid.ts'

export type Spot={x:number;y:number;z:number}
type Floor=(x:number,from:number,z:number)=>{y:number;name:string}|null
const mappedFloor:Floor=(x,_from,z)=>({y:groundAt(x,z),name:surfaceAt(x,z)??'soil'})
export const onRoad=(p:BodyPoint,floor:Floor=mappedFloor)=>
  !!floor(p.x,(p.y??0)+.35,p.z)?.name.startsWith('asphalt')||surfaceAt(p.x,p.z)==='asphalt'

/** Find the closest pavement reachable in a straight line from the carriageway. */
export function nearestPavement(p:Spot,floor:Floor,clear:(spot:Spot)=>boolean){
  for(let r=.55;r<=18;r+=.4) for(let i=0;i<24;i++){
    const a=i*Math.PI/12,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r
    const under=floor(x,p.y+.45,z)
    if(!under||under.name!=='footpath'||onRoad({x,y:under.y,z},floor)) continue
    const spot={x,y:under.y,z}
    if(clear(spot)) return spot
  }
}

export function scanRoad(clock:number){
  const cycle=clock%4
  // Right, centre, left, centre.
  return cycle<2 ? .66*Math.sin(Math.PI*cycle/2) : -.66*Math.sin(Math.PI*(cycle-2)/2)
}
