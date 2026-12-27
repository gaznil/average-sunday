import * as T from 'three/webgpu'
import {animateBody} from '../core/body'
import type {Ride} from '../core/ride'
import type {Context} from '../core/types'
import type {createPeople} from '../people'
import {cue,moving,walking} from '../audio'
import {surfaceAt} from '../world/street/geo'
import type {Visitor} from './protocol'
import type {calls} from './voice'

type People=Awaited<ReturnType<typeof createPeople>>
type Sample={at:number;p:Visitor}
function sample(queue:Sample[],at:number){
  while(queue.length>1&&queue[1].at<=at) queue.shift()
  const [a,b]=queue
  if(!b||at<a.at) return a.p
  const t=(at-a.at)/(b.at-a.at),p={...a.p}
  for(const key of ['x','y','z','v','lean','pitch','steer','seat','dx','dy','dz','yaw','facing'] as const){
    const d=b.p[key]-a.p[key]
    p[key]+=t*(key==='yaw'||key==='facing'?Math.atan2(Math.sin(d),Math.cos(d)):d)
  }
  return p
}

export function visitors(ctx:Context,people:People,ride:Ride,patch:T.Mesh,voice:ReturnType<typeof calls>){
  // Reuse the crowd's atlas, bones and low-detail geometry. Each copy has its own mixer.
  // Only people in trousers: a mundu or a sari stands out like a cone on a scooter.
  const sources=['office guard','shop browser 2','bus queue 2','apron walker 5'].map(id=>people.entries.find(e=>e.person.routine.id===id)!.actor)
  function make(look:number){
    // The crowd renders its skin separately from the off-scene bones.
    const source=sources[look],root=source.root.clone()
    root.position.set(0,0,0);root.rotation.set(0,0,0);root.visible=true
    const mesh=source.mesh.clone()
    const skeleton=source.mesh.skeleton.clone()
    skeleton.bones=skeleton.bones.map(b=>root.getObjectByName(b.name) as T.Bone)
    mesh.bind(skeleton,source.mesh.bindMatrix)
    root.add(mesh)
    mesh.visible=mesh.matrixAutoUpdate=true
    mesh.userData=source.mesh.userData
    mesh.skeleton.pose()
    const actor=animateBody(root,source.clips)
    const shadow=patch.clone(),helmet=ride.makeHat()
    root.add(shadow)
    ctx.scene.add(root,helmet)
    return {actor,shadow,helmet,mesh,source}
  }
  type Rig=ReturnType<typeof make>
  const pool=sources.map(()=>[] as Rig[])
  const engines=ride.scooters.map(()=>moving('scooter')),at=new T.Vector3()
  function join(p:Visitor){
    const label=document.createElement('span')
    label.className='visitor';label.hidden=true
    document.body.append(label)
    return {p,queue:[] as Sample[],label,feet:walking(),rig:null as Rig|null,range:0,speaking:false,vx:0,vz:0}
  }
  type Guest=ReturnType<typeof join>
  const guests=new Map<string,Guest>()
  let sorted:Guest[]=[]
  function rest(g:Guest){
    if(g.rig){
      g.rig.actor.root.visible=g.rig.helmet.visible=false
      pool[g.p.look].push(g.rig);g.rig=null
    }
    g.label.hidden=true
  }
  function receive(list:Visitor[]){
    const now=performance.now()
    for(const [id,g] of guests) if(!list.some(p=>p.id===id)){
      rest(g);g.feet.end();g.label.remove();guests.delete(id)
    }
    for(const p of list){
      const g=guests.get(p.id)??join(p)
      guests.set(p.id,g)
      const last=g.queue.at(-1)
      if(last&&now-last.at>250) g.queue.push({at:now-125,p:last.p})
      g.queue.push({at:now,p})
      if(g.queue.length>8) g.queue.shift()
    }
    sorted=[...guests.values()]
  }
  function update(dt:number,me:T.Vector3){
    const now=performance.now()-150
    for(const g of sorted){
      const before=g.p,p=sample(g.queue,now)
      g.p=p
      g.range=Math.hypot(me.x-p.x,me.z-p.z)
      g.vx=(p.x-before.x)/(dt||1);g.vz=(p.z-before.z)/(dt||1)
      g.speaking=voice.listen(p.id,p.x,p.y,p.z,g.range)
      if(p.phase==='foot'){
        g.feet.step(p,Math.hypot(p.x-before.x,p.z-before.z),surfaceAt(p.x,p.z)??'asphalt')
      }else if(p.bike>=0){
        ride.remote(p.bike,p)
        if(p.phase!=='off') engines[p.bike](at.set(p.x,p.y+.6,p.z),Math.abs(p.v))
        if(before.phase!==p.phase&&p.phase==='on') cue('start',p)
        if(before.phase!==p.phase&&p.phase==='off') cue('stop',p)
      }
    }
    sorted.sort((a,b)=>a.range-b.range)
    for(const g of sorted.slice(8)) rest(g)
    for(const g of sorted.slice(0,8)){
      const p=g.p
      const {actor,mesh,source,shadow,helmet}=g.rig??=pool[p.look].pop()??make(p.look)
      mesh.geometry=g.range>15?source.geometries.low:source.geometries.mid
      actor.root.visible=true
      actor.root.position.set(p.x+p.dx,p.y+p.dy,p.z+p.dz)
      actor.root.rotation.set(p.pitch,p.facing,p.lean)
      shadow.visible=p.phase==='foot'
      helmet.visible=false
      if(p.phase!=='foot'&&p.bike>=0) ride.passenger(p.bike,p,actor,helmet,dt)
      else actor.animate(dt,{speed:p.v,distance:Math.hypot(g.vx,g.vz)*dt,seat:0})
      const label=g.label
      label.hidden=g.range>15
      if(!label.hidden){
        actor.head.getWorldPosition(at);at.y+=.36;at.project(ctx.camera)
        label.hidden=at.z<0||at.z>1||Math.abs(at.x)>1||Math.abs(at.y)>1
        label.style.transform='translate('+((at.x+1)*innerWidth/2)+'px,'+((1-at.y)*innerHeight/2)+'px) translate(-50%,-100%)'
        label.textContent=(g.speaking?'● ':'')+p.name
      }
    }
  }
  return {receive,update,
    read:()=>sorted.map(({p:{id,name,x,z,phase},speaking})=>({id,name,x,z,phase,speaking})),
    obstacles:()=>sorted.filter(g=>g.p.phase==='foot').map(({p:{x,z},vx,vz})=>({x,z,vx,vz})),
    // The existing crowd accepts a single mover. Prioritise the closest approaching player.
    avoid(me:{x:number;z:number;vx:number;vz:number}){
      if(!sorted.length) return me
      let best=Infinity,chosen=me
      for(const m of [me,...sorted.map(({p:{x,z},vx,vz})=>({x,z,vx,vz}))]){
        for(const {person} of people.entries){
          const d=Math.hypot(m.x-person.x,m.z-person.z)
          if(d<best){best=d;chosen=m}
        }
      }
      return chosen
    }
  }
}
