import {actions,type Pose,type StreetEvent} from '../src/online/protocol'
import {routines} from '../src/people/roster'
import {reachable} from '../src/world/maidan/area'
import {lines,ownLines,type Topic} from '../src/people/dialogue'

const locals=new Map(routines.filter(p=>!p.child).map(p=>[p.id,p]))
const speech=new Set([...Object.values(lines).flat(2),...ownLines])
const reach:Record<string,number>={bump:2,block:2,close:3,horn:9.5,talk:2.8,tea:4,bye:4,shove:1.9,take:6,return:6}

// Traffic is simulated independently. Validate the pickup against the last accepted player
// position and the fixed list of the fleet in traffic/index.ts (moving ones first, then the parked), then track the actual driver.
// The place is the middle of the vehicle: the door of a bus is 5 m away from it.
export function checkedEvent(e:StreetEvent,p:Pose,vehicle:number):StreetEvent|null{
  if(!e||!Object.hasOwn(actions,e.kind)||!actions[e.kind].includes(e.action)) return null
  const {kind,action,id,x,y,z,vehicleId}=e
  if(![x,y,z].every(Number.isFinite)||Math.abs(y)>1||!reachable(x,z,.01)||
    Math.hypot(p.x-x,p.z-z)>reach[action]||kind!=='bump'&&p.phase!=='foot') return null
  if(kind==='take'){
    if(id!=='driver'||!Number.isInteger(vehicleId)||vehicleId!<0||vehicleId!>36||
      (action==='return'?vehicle!==vehicleId:vehicle!==-1)) return null
  }else{
    const npc=locals.get(id)
    if(!npc||vehicleId!==undefined) return null
    if(npc.spot&&Math.hypot(x-npc.spot[0],z-npc.spot[1])>3) return null
    if(npc.route&&!npc.route.some(([u,v],i,r)=>{
      const [a,b]=r[i+1]??r[i],dx=a-u,dz=b-v
      const t=Math.min(1,Math.max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
      return Math.hypot(x-u-t*dx,z-v-t*dz)<3
    })) return null
  }
  const topic:Topic=action==='return'?'give':action as Topic
  const text=e.text&&speech.has(e.text)&&(lines[topic].some(group=>group.includes(e.text!))||
    action==='shove'&&lines.laugh[0].includes(e.text))?e.text:undefined
  return {kind,action,id,x,y,z,vehicleId,text}
}
