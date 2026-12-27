import R from '@dimforge/rapier3d-compat'
import {MathUtils,Vector3} from 'three/webgpu'
import type {Game} from '../../core/feature'
import type {Scooter} from '../../core/ride'
import {beside,loan} from '../../people/social'
import {SIZE,type Vehicle} from '../../world/traffic/drive'
import {routes} from '../../world/traffic/routes'

type Car=Vehicle & {borrowed?:boolean}

export function vehicles(game:Game){
  const {player,traffic,input,world,ride}=game
  const trip=loan<Car>(),driver=game.people.makeDriver().person
  const start=new Vector3(),focus=new Vector3(),direction=new Vector3()
  const lens=new R.Ball(.17),identity={x:0,y:0,z:0,w:1}
  let car:Scooter|null=null
  function offer(){
    for(const v of traffic.vehicles) if(beside(player.p,v)) return v
    return null
  }
  function take(v:Car){
    // Reuse the actual traffic collider so the character controller sweeps the full vehicle.
    let body:R.Collider|undefined
    world.forEachCollider(c=>{
      if(!game.loose.has(c.handle)||c===player.body) return
      const p=c.translation()
      if(Math.hypot(p.x-v.x,p.z-v.z)<.01) body=c
    })
    if(!body||!trip.take(player.p,v)) return false
    const home={x:v.x,z:v.z,y:0,yaw:v.yaw}
    car={...home,home,body,lean:0,steer:0,pitch:0,spin:0,rearSpin:0,left:0,boxed:false,v:0}
    start.copy(player.p)
    input.look.heading=Math.PI-v.yaw
    player.place(start.x,start.y,start.z)
    player.body.setEnabled(false)
    v.borrowed=true
    v.v=0
    input.holds.add('borrow')
    return true
  }
  function release(v:Car){
    // Rejoin the nearest clear lane sample, never reset into the pickup queue.
    let best=Infinity
    for(const r of routes) for(let i=3;i<r.length-3;i++){
      const dx=r.x[i]-v.x,dz=r.z[i]-v.z,d=dx*dx+dz*dz
      if(d>=best||traffic.vehicles.some(b=>b!==v&&Math.hypot(b.x-r.x[i],b.z-r.z[i])<(SIZE[b.kind].length+SIZE[v.kind].length)*.5+.6)) continue
      best=d;v.route=r;v.s=i
    }
    v.v=0
    delete v.borrowed
    player.body.setEnabled(true)
    let placed=false
    for(let radius=1.45;radius<6&&!placed;radius+=.6) for(let i=0;i<12;i++){
      const a=v.yaw+Math.PI/2+i*Math.PI/6
      const x=v.x+Math.sin(a)*radius,z=v.z+Math.cos(a)*radius
      if(Math.hypot(x-v.route.x[v.s],z-v.route.z[v.s])<SIZE[v.kind].length*.5+.5) continue
      if(game.place(x,z)){placed=true;break}
    }
    if(!placed) player.place(start.x,start.y,start.z)
    driver.gesture.turn=0
    trip.finish(); car=null
    input.holds.delete('borrow')
  }
  function update(dt:number){
    const v=trip.vehicle,s=car
    if(!v||!s) return
    trip.tick(dt)
    const p=trip.driver
    driver.distance=Math.hypot(p.x-driver.x,p.z-driver.z)
    driver.x=p.x;driver.z=p.z;driver.y=.32*Math.max(0,1-trip.age/.8)
    driver.yaw=Math.atan2(v.x-p.x,v.z-p.z)
    driver.gesture.turn=1
    if(trip.returning){
      s.v-=Math.sign(s.v)*Math.min(Math.abs(s.v),10*dt)
      if(Math.abs(s.v)<.1){release(v);return v}
    }
    if(trip.age>.8){
      if(!trip.returning) input.holds.delete('borrow')
      ride.drive(s,dt)
      input.holds.add('borrow')
      v.x=s.x;v.z=s.z;v.yaw=s.yaw;v.v=s.v
      const size=SIZE[v.kind]
      for(let i=0;i<v.spots.length;i++){
        const d=(i/(v.spots.length-1)-.5)*(size.length-2*size.half)
        v.spots[i].x=v.x+Math.sin(v.yaw)*d;v.spots[i].z=v.z+Math.cos(v.yaw)*d
      }
    }
    player.p.set(s.x,s.y,s.z)
    game.person.root.visible=false
    focus.copy(player.p)
    input.look.heading+=Math.atan2(Math.sin(Math.PI-v.yaw-input.look.heading),Math.cos(Math.PI-v.yaw-input.look.heading))*(1-Math.exp(-5*dt))
    // Cast from above the roof and aim at the cabin, including when reversing.
    focus.y+=2
    direction.set(-Math.sin(input.look.heading),.24,Math.cos(input.look.heading)).normalize()
    const distance=MathUtils.clamp(6.7+Math.abs(v.v)*.1,6.7,8)
    const hit=world.castShape(focus,identity,direction,lens,0,distance,true,undefined,undefined,s.body)
    game.camera.position.copy(focus).addScaledVector(direction,hit?Math.max(.1,hit.time_of_impact-.05):distance)
    focus.y-=1
    game.camera.lookAt(focus)
    game.state.speed=v.v
    game.state.phase=v.kind
    driver.gesture.speech=trip.age<2.7?trip.age:0
    driver.gesture.mood='annoyed'
  }
  return {trip,driver,offer,take,update}
}
