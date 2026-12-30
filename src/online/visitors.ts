import * as T from 'three/webgpu'
import type {Actor} from '../core/body'
import {decodeAvatar,saveAvatar} from '../core/avatar'
import {pose,type Motion} from './motion'
import {cars,takeActor} from './world'
import type {Game} from '../core/feature'
import type {Ride} from '../core/ride'
import type {Context} from '../core/types'
import type {createPeople} from '../people'
import {cue,moving,walking} from '../audio'
import {surfaceAt} from '../world/street/geo'
import {gestures,type Visitor} from './protocol'
import {neighbour,sitIn} from '../core/seats'
import type {Vehicle} from '../world/traffic/drive'
import type {calls} from './voice'

type People=Awaited<ReturnType<typeof createPeople>>
type Sample={at:number;p:Visitor}
function sample(queue:Sample[],at:number){
  while(queue.length>1&&queue[1].at<=at) queue.shift()
  const [a,b]=queue
  if(!b||at<a.at||a.p.vehicle!==b.p.vehicle) return a.p
  const t=(at-a.at)/(b.at-a.at),p={...a.p}
  for(const key of ['x','y','z','v','lean','pitch','steer','seat','dx','dy','dz','yaw','facing'] as const){
    const d=b.p[key]-a.p[key]
    p[key]+=t*(key==='yaw'||key==='facing'?Math.atan2(Math.sin(d),Math.cos(d)):d)
  }
  return p
}

export function visitors(game:Game,ctx:Context,people:People,ride:Ride,patch:T.Mesh,voice:ReturnType<typeof calls>){
  const traffic=cars(game)
  const pool:Actor[]=[]
  const helmet=ride.makeHat() // passenger() positions this, but the actor wears its own fitted helmet.
  const projection=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere(new T.Vector3(),1.55)
  async function dress(g:Guest,code:string){
    g.wanted=code
    const actor=g.actor??pool.pop()??await takeActor(game)
    if(g.wanted!==code){if(!g.actor) pool.push(actor);return}
    if(!g.actor){
      g.actor=actor
      actor.root.name='Visitor'
      actor.root.visible=false
      actor.root.add(g.shadow)
      ctx.scene.add(actor.root)
    }
    // dress saves synchronously before awaiting the model. Keep the local selection
    // intact and never pass another player's name to the storage layer.
    const avatar=decodeAvatar(code)!
    const local=game.person.avatar
    const ready=actor.dress({...avatar,name:local.name})
    saveAvatar(local)
    await ready
    if(g.actor===actor&&g.wanted===code){
      g.dressed=code
      actor.root.userData.avatar=code
    }
  }
  const engines=ride.scooters.map(()=>moving('scooter')),at=new T.Vector3()
  function join(p:Visitor){
    const label=document.createElement('span')
    label.className='visitor';label.hidden=true
    document.body.append(label)
    return {p,queue:[] as Sample[],label,feet:walking(),shadow:patch.clone(),actor:null as Actor|null,wanted:'',dressed:'',motion:null as Motion|null,bubble:'',until:0,range:0,speaking:false,vx:0,vz:0}
  }
  type Guest=ReturnType<typeof join>
  /** A free scooter as a vehicle, for its passenger. */
  const saddles=ride.scooters.map(()=>({kind:'scooter',wheels:{}}) as unknown as Vehicle)
  function onBike(i:number){
    const s=ride.scooters[i],{x,y,z,yaw,v,steer,lean,pitch}=s
    Object.assign(saddles[i],{x,y,z,yaw,v});Object.assign(saddles[i].wheels!,{steer,lean,pitch})
    return saddles[i]
  }
  /** What this player drives. `id` is one of the others, or `self`. */
  function seatOf(id:string,self=''):Vehicle|null{
    if(id===self){
      const mine=game.network?.read().vehicle??-1
      return mine>=0?game.traffic.vehicles[mine]:ride.mine&&ride.phase==='riding'?onBike(ride.scooters.indexOf(ride.mine)):null
    }
    const p=guests.get(id)?.p
    return !p?null:p.vehicle>=0?game.traffic.vehicles[p.vehicle]:p.bike>=0&&p.phase==='riding'?onBike(p.bike):null
  }
  const guests=new Map<string,Guest>()
  let sorted:Guest[]=[]
  function rest(g:Guest){
    if(g.actor){
      g.actor.root.visible=false
      g.actor.root.removeFromParent()
      g.shadow.removeFromParent()
      pool.push(g.actor);g.actor=null
    }
    g.wanted=g.dressed=''
    g.label.hidden=true
  }
  function express(id:string,text:string,kind?:Motion['kind']){
    const g=guests.get(id)
    if(!g) return
    g.bubble=text;g.until=performance.now()+2400
    if(kind==='Wave') g.actor?.react('wave')
    else if(kind&&(kind==='Stumble'||kind==='Push'||gestures.some(k=>k===kind))) g.motion={kind,start:performance.now()}
  }
  function receive(list:Visitor[]){
    traffic.reconcile(list)
    const now=performance.now()
    for(const [id,g] of guests) if(!list.some(p=>p.id===id)){
      rest(g);g.feet.end();g.label.remove();guests.delete(id)
    }
    for(const p of list){
      const g=guests.get(p.id)??join(p)
      guests.set(p.id,g)
      const last=g.queue.at(-1)
      if(last&&last.p.vehicle!==p.vehicle) g.queue.length=0
      else if(last&&now-last.at>250) g.queue.push({at:now-125,p:last.p})
      g.queue.push({at:now,p})
      if(g.queue.length>8) g.queue.shift()
    }
    sorted=[...guests.values()]
  }
  function update(dt:number,me:T.Vector3,self:string){
    if(!sorted.length) return
    const now=performance.now()-150
    projection.multiplyMatrices(ctx.camera.projectionMatrix,ctx.camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection,ctx.camera.coordinateSystem,ctx.camera.reversedDepth)
    for(const g of sorted){
      const before=g.p,p=sample(g.queue,now)
      g.p=p
      g.range=Math.hypot(me.x-p.x,me.z-p.z)
      g.vx=(p.x-before.x)/(dt||1);g.vz=(p.z-before.z)/(dt||1)
      g.speaking=voice.listen(p.id,p.x,p.y,p.z,g.range,me)
      if(p.vehicle>=0) traffic.move(p,!!g.actor?.root.visible,dt)
      else if(p.aboard){/* Moves with his driver. */}
      else if(p.phase==='foot'){
        g.feet.step(p,Math.hypot(p.x-before.x,p.z-before.z),surfaceAt(p.x,p.z)??'asphalt')
      }else if(p.bike>=0){
        ride.remote(p.bike,p)
        if(p.phase!=='off') engines[p.bike](at.set(p.x,p.y+.6,p.z),Math.abs(p.v))
        if(before.phase!==p.phase&&p.phase==='on') cue('start',p)
        if(before.phase!==p.phase&&p.phase==='off') cue('stop',p)
      }
    }
    // Who of the street gives his seat to a player.
    for(const g of sorted) if(g.p.vehicle>=0) game.traffic.vehicles[g.p.vehicle].seated=[]
    const mine=game.network?.read().vehicle??-1
    if(mine>=0) game.traffic.vehicles[mine].seated=[]
    const took=(driver:string,place:number)=>{const v=seatOf(driver,self),n=v?neighbour(v.kind,place):-1;if(n>=0) v!.seated?.push(n)}
    for(const g of sorted) if(g.p.aboard) took(g.p.aboard,g.p.place)
    const own=game.network?.aboard
    if(own) took(own.driver,own.place)
    sorted.sort((a,b)=>a.range-b.range)
    let shown=0
    for(const g of sorted){
      const p=g.p
      bounds.center.set(p.x,p.y+1,p.z)
      const visible=g.range<80&&frustum.intersectsSphere(bounds)
      if(!visible||shown++>=8){
        if(g.actor) g.actor.root.visible=false
        g.label.hidden=true
        if(g.range>80) rest(g)
        continue
      }
      if(g.wanted!==p.avatar) void dress(g,p.avatar).catch(()=>rest(g))
      const actor=g.actor
      if(!actor||g.dressed!==p.avatar) continue
      actor.root.visible=true
      actor.root.position.set(p.x+p.dx,p.y+p.dy,p.z+p.dz)
      actor.root.rotation.set(p.pitch,p.facing,p.lean)
      g.shadow.visible=p.phase==='foot'
      const car=p.vehicle>=0?game.traffic.vehicles[p.vehicle]:p.aboard?seatOf(p.aboard,self):null
      actor.previewHelmet(p.seat>.75||car?.kind==='scooter')
      if(car&&sitIn(car,p.aboard?p.place:0,actor,dt,ride)) g.shadow.visible=false
      else if(p.phase!=='foot'&&p.bike>=0) ride.passenger(p.bike,p,actor,helmet,dt)
      else {
        actor.gloved=0
        actor.animate(dt,{speed:p.v,distance:Math.hypot(g.vx,g.vz)*dt,seat:0})
        if(g.motion&&!pose(actor,g.motion,now+150)) g.motion=null
      }
      const label=g.label
      label.hidden=g.range>15
      if(!label.hidden){
        actor.head.getWorldPosition(at);at.y+=.25;at.project(ctx.camera)
        label.hidden=at.z<0||at.z>1||Math.abs(at.x)>1||Math.abs(at.y)>1
        label.style.transform='translate('+((at.x+1)*innerWidth/2)+'px,'+((1-at.y)*innerHeight/2)+'px) translate(-50%,-100%)'
        const bubble=g.until>now+150?g.bubble:''
        const text=(g.speaking?'● ':'')+p.name+(bubble?' · '+bubble:'')
        if(label.textContent!==text){label.textContent=text;label.classList.toggle('saying',!!bubble)}
      }
    }
  }
  return {receive,update,express,seatOf,
    drivers:()=>sorted.flatMap(g=>{
      const v=seatOf(g.p.id)
      return v?[{id:g.p.id,name:g.p.name,vehicle:v,taken:sorted.filter(o=>o.p.aboard===g.p.id).map(o=>o.p.place)}]:[]
    }),
    closest:()=>sorted.find(g=>g.range<=1.6&&g.p.pushing&&g.p.phase==='foot'&&g.p.vehicle<0&&!g.p.aboard)?.p,
    read:()=>sorted.map(({p:{id,name,x,z,phase,avatar,vehicle,pushing,aboard,place},speaking,dressed,actor,motion})=>
      ({id,name,x,z,phase,avatar,vehicle,pushing,aboard,place,speaking,dressed,visible:!!actor?.root.visible,motion:motion?.kind})),
    obstacles:()=>sorted.filter(g=>g.p.phase==='foot'&&g.p.vehicle<0&&!g.p.aboard).map(({p:{x,z},vx,vz})=>({x,z,vx,vz})),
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
