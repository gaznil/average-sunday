import R from '@dimforge/rapier3d-compat'
import {MathUtils,Vector3} from 'three/webgpu'
import type {Game} from '../../core/feature'
import type {Scooter} from '../../core/ride'
import {beside,doorAt,loan,type Point} from '../../people/social'
import type {Walker} from '../../people/routines'
import {footprint,type Vehicle} from '../../world/traffic/drive'
import {routes} from '../../world/traffic/routes'

const upright={x:0,y:0,z:0,w:1}
const STOP=3.2
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
type Spot=Point & {y:number}
type Approach=NonNullable<ReturnType<typeof beside>>
type Candidate=Approach & {vehicle:Vehicle; reason:string}
type Driver={person:Walker; away:Spot; age:number}

export function vehicles(game:Game){
  const {player,traffic,input,world,ride,camera}=game
  const trip=loan<Vehicle>(), locals=game.people.entries
  const spare:Walker[]=[],drivers:Driver[]=[]
  const driverBody=new R.Cylinder(.70,.33),lens=new R.Ball(.19)
  const carShape=new Map<NonNullable<Vehicle['model']>,R.Shape>()
  const bodies=new WeakMap<Vehicle,R.Collider>()
  const from=new Vector3(),focus=new Vector3(),direction=new Vector3(),projected=new Vector3()
  const origins=traffic.vehicles.map(({x,y,z,yaw})=>({x,y,z,yaw}))
  let car:Scooter|null=null, original:R.Shape|null=null, driver:Walker|null=null
  let candidate:Candidate|null=null, yielding:Vehicle|null=null, pending:Vehicle|null=null
  let entry:Spot|null=null, side=1, note='', noteAge=0, forced=false, online=false, lastYaw=0

  function notice(text:string){note=text;noteAge=text?2.2:0}
  function bodyOf(v:Vehicle){
    const known=bodies.get(v)
    if(known?.isValid()&&known.isEnabled()) return known
    let body:R.Collider|undefined
    const center=traffic.solids[v.id]?.center
    if(!center) return
    world.forEachCollider(c=>{
      if(!game.loose.has(c.handle)||c===player.body||!c.isEnabled()) return
      const p=c.translation()
      if(Math.hypot(p.x-center[0],p.y-center[1],p.z-center[2])<.015) body=c
    })
    if(body) bodies.set(v,body)
    return body
  }
  function clearPath(a:Spot,b:Spot,body?:R.Collider){
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
    if(d<.05) return true
    return !world.castRay(new R.Ray({x:a.x,y:Math.min(a.y,b.y)+.75,z:a.z},{x:dx/d,y:0,z:dz/d}),d,true,
      undefined,undefined,body,undefined,c=>c!==player.body)
  }
  function space(p:Point,atY:number,ignore?:Walker){
    const floor=game.floor(p.x,Math.max(.95,atY+.45),p.z)
    if(!floor||Math.abs(floor.y-atY)>.36||Math.hypot(p.x,p.z)>145) return null
    if(locals.some(({person})=>Math.hypot(person.x-p.x,person.z-p.z)<.58)||
      drivers.some(d=>d.person!==ignore&&Math.hypot(d.person.x-p.x,d.person.z-p.z)<.58)||
      game.network?.read().others.some(other=>Math.hypot(other.x-p.x,other.z-p.z)<.58)) return null
    const spot={...p,y:floor.y}
    if(world.intersectionWithShape({...p,y:floor.y+.96},upright,driverBody,undefined,undefined,player.body)) return null
    return spot
  }
  function stepOut(v:Vehicle,prefer:number,body:R.Collider,forDriver=false){
    const y=v.y??0
    let fallback:Spot|null=null
    for(const extra of [.46,.72,1.05,1.35]) for(const hand of [prefer,-prefer]) for(const fore of [0,-.58,.58,-1.15,1.15]){
      const near={...doorAt(v,hand,.03,fore),y}
      const spot=space(doorAt(v,hand,extra,fore),y)
      if(!spot||!clearPath(near,spot,body)||forDriver&&Math.hypot(spot.x-player.p.x,spot.z-player.p.z)<.68) continue
      if(traffic.vehicles.some(b=>b!==v&&Math.abs(b.v)>.7&&b.spots.some(p=>
        Math.hypot(spot.x-p.x-Math.sin(b.yaw)*b.v*.35,spot.z-p.z-Math.cos(b.yaw)*b.v*.35)<
        (b.model?.drive.half.x??.65)+.45))) continue
      if(!forDriver||!game.floor(spot.x,spot.y+.4,spot.z)?.name.startsWith('asphalt')) return spot
      fallback??=spot
    }
    return fallback
  }
  function standAside(v:Vehicle,spot:Spot){
    const p=spare.pop()??game.people.makeDriver().person
    const across=Math.sign((spot.x-v.x)*Math.cos(v.yaw)-(spot.z-v.z)*Math.sin(v.yaw))
    let away=spot
    for(const fore of [-4,4,-8,8,12,-12]){
      const point=space(doorAt(v,across,1.8,fore),spot.y)
      if(point&&clearPath(spot,point)&&away===spot) away=point
      if(point&&clearPath(spot,point)&&!game.floor(point.x,point.y+.3,point.z)?.name.startsWith('asphalt')){away=point;break}
    }
    if(away===spot){
      for(const extra of [2.4,3.6,5]){
        const point=space(doorAt(v,across,extra),spot.y)
        if(point&&clearPath(spot,point)) away=point
      }
    }
    Object.assign(p,spot,{distance:0,yaw:Math.atan2(v.x-spot.x,v.z-spot.z)})
    p.gesture.turn=1;p.gesture.mood='annoyed';p.gesture.speech=.01
    drivers.push({person:p,away,age:0})
    return p
  }
  function moveDrivers(dt:number){
    if(!drivers.length) return
    camera.updateMatrixWorld()
    for(let i=drivers.length-1;i>=0;i--){
      const d=drivers[i],p=d.person,dx=d.away.x-p.x,dz=d.away.z-p.z,r=Math.hypot(dx,dz)
      d.age+=dt;p.distance=0
      p.gesture.speech=d.age<2.7?d.age:0
      if(d.age>1.7&&r>.1){
        const step=Math.min(r,1.45*dt),next={x:p.x+dx*step/r,z:p.z+dz*step/r}
        const ground=game.floor(next.x,p.y+.45,next.z)
        const open=space(next,p.y,p)
        if(ground&&open&&Math.hypot(next.x-player.p.x,next.z-player.p.z)>.55){
          Object.assign(p,open,{distance:step,yaw:Math.atan2(dx,dz)})
        }
      }
      projected.set(p.x,p.y+.9,p.z).project(camera)
      if(d.age>5&&Math.hypot(p.x-player.p.x,p.z-player.p.z)>10&&
        (projected.z>1||Math.abs(projected.x)>1.2||Math.abs(projected.y)>1.2)){
        p.gesture.turn=0;drivers.splice(i,1);spare.push(p)
      }
    }
  }
  function findOffer(){
    let best:Candidate|null=null
    for(const v of traffic.vehicles){
      if(Math.abs(v.x-player.p.x)>7||Math.abs(v.z-player.p.z)>7) continue
      const approach=beside(player.p,v)
      if(approach&&(!best||approach.range<best.range)) best={...approach,vehicle:v,reason:''}
    }
    if(!best) return null
    const free=ride.offer
    if(free?.ready&&free.range<best.range) return null
    const {vehicle:v,door}=best
    if(v.borrowed) best.reason='Someone is driving it'
    else if(Math.abs(v.v)>STOP) best.reason='Too fast to get in'
    else if(!best.atSide) best.reason='Walk around to the door'
    else if(Math.abs(player.p.y-(v.y??0))>.65) best.reason='The door is out of reach'
    else if(!clearPath(player.p,{...door,y:v.y??0},bodyOf(v))) best.reason='The door is blocked'
    else if(Math.abs(v.v)>.24) best.reason='Driver is stopping'
    return best
  }

  function take(v:Vehicle,approach:Approach){
    const body=bodyOf(v),model=v.model
    if(!body||!model){notice('The door is blocked');return false}
    const out=v.occupied?stepOut(v,-approach.side,body,true):null
    if(v.occupied&&!out){notice('No room for the driver to get out');return false}
    if(!trip.take(v)) return false
    const y=v.y??0,home={x:v.x,z:v.z,y,yaw:v.yaw},shape=model.drive
    car={...home,home,body,shape,lean:0,steer:0,pitch:0,spin:0,rearSpin:0,left:0,boxed:false,v:0}
    let solid=carShape.get(model)
    if(!solid){
      // ride.drive uses an origin 0.8 m above the road. Keep the full-height hull around that origin.
      const points=[]
      for(const x of [-shape.half.x,shape.half.x]) for(const cy of [-.59,model.height-.8])
        for(const z of [-shape.half.z,shape.half.z]) points.push(x,cy,z)
      solid=new R.ConvexPolyhedron(new Float32Array(points));carShape.set(model,solid)
    }
    lastYaw=v.yaw;input.look.idle=99 // The view comes round behind the vehicle.
    original=body.shape
    body.setShape(solid)
    body.setTranslation({x:v.x,y:y+.8,z:v.z})
    entry={x:player.p.x,y:player.p.y,z:player.p.z};side=approach.side
    player.place(entry.x,entry.y,entry.z)
    player.body.setEnabled(false)
    v.borrowed=true;v.v=v.push=0;v.wheels=car
    delete v.left;delete v.queued
    driver=out?standAside(v,out):null
    v.occupied=false
    pending=null
    online=game.network?.read().state==='online'
    notice('')
    return true
  }
  function exit(v:Vehicle,s:Scooter){
    if(!forced&&s.body.isValid()) return stepOut(v,side,s.body)
    for(let r=1;r<=10;r+=.5) for(let i=0;i<12;i++){
      const a=i*Math.PI/6,spot=space({x:s.x+Math.sin(a)*r,z:s.z+Math.cos(a)*r},s.y)
      if(spot) return spot
    }
    return entry&&space(entry,entry.y)
  }
  function release(v:Vehicle,s:Scooter,spot:Spot){
    if(s.body.isValid()&&original){
      s.body.setShape(original)
      s.body.setTranslation({x:v.x,y:s.y+(v.model!.height+.21)/2,z:v.z})
    }
    v.v=v.push=0
    delete v.borrowed;delete v.wheels
    v.left=0
    player.place(spot.x,spot.y,spot.z,input.look.heading)
    player.body.setEnabled(true)
    game.state.position=player.p.toArray();game.state.speed=0;game.state.phase='foot'
    game.person.root.visible=true
    trip.finish(); car=null;original=null;entry=null;forced=false
  }

  function recoverQueue(){
    for(const v of traffic.vehicles){
      if(!v.queued||v.left===undefined||v.left<18||v.borrowed) continue
      const d=Math.hypot(v.x-player.p.x,v.z-player.p.z)
      projected.set(v.x,(v.y??0)+.9,v.z).project(camera)
      if(v.left<55&&d<32&&(d<10||Math.abs(projected.x)<1.2&&Math.abs(projected.y)<1.2&&projected.z<1)) continue
      const home=origins[v.id]
      const free=(x:number,z:number)=>Math.hypot(x-player.p.x,z-player.p.z)>8&&traffic.vehicles.every(b=>
        b===v||Math.hypot(b.x-x,b.z-z)>(b.model?.drive.half.z??1)+(v.model?.drive.half.z??1)+1)
      if(v.parked&&free(home.x,home.z)&&Math.hypot(v.x-home.x,v.z-home.z)>2){
        Object.assign(v,home);footprint(v)
      }else{
        // Recover at a clear incoming lane beyond the junction.
        const route=routes.find(r=>r.from===v.route.from&&r.stop>22&&free(r.x[9],r.z[9]))??
          routes.find(r=>r.stop>22&&free(r.x[9],r.z[9]))
        if(!route) continue
        Object.assign(v,{route,s:9,x:route.x[9],y:0,z:route.z[9],
          yaw:Math.atan2(route.x[10]-route.x[8],route.z[10]-route.z[8]),parked:false,occupied:true})
        footprint(v)
      }
      delete v.left;delete v.queued
    }
  }
  function update(dt:number,active:boolean){
    moveDrivers(dt)
    recoverQueue()
    noteAge-=dt
    if(yielding) delete yielding.yielding
    yielding=null;candidate=null
    const v=trip.vehicle,s=car
    if(!v||!s){
      if(active&&ride.phase==='foot'){
        candidate=findOffer()
        const approach=candidate
        if(approach&&(!approach.reason||approach.reason==='Driver is stopping')){
          yielding=approach.vehicle;yielding.yielding=true
          if(pending===yielding&&Math.abs(yielding.v)<=.24){
            pending=null
            take(yielding,approach)
          }
        }
        if(pending&&candidate?.vehicle!==pending) pending=null
      }else pending=null
      return
    }
    trip.tick(dt)
    const network=game.network?.read()
    if(!traffic.vehicles.includes(v)||!s.body.isValid()||
      (network?.state==='online')!==online||online&&network?.vehicle!==v.id){
      forced=true;trip.give()
      if(network?.state==='online') notice('Vehicle unavailable in this room')
    }
    if(trip.returning){
      s.v-=Math.sign(s.v)*Math.min(Math.abs(s.v),s.shape!.brake*dt)
      if(forced||Math.abs(s.v)<.1){
        const spot=exit(v,s)
        if(spot){release(v,s,spot);return v}
        if(!forced){notice('No room to get out here');trip.stay()}
      }
    }
    if(!forced){
      const beforeX=s.x,beforeY=s.y,beforeZ=s.z,beforeYaw=s.yaw
      if(trip.returning||!active){
        input.holds.add('borrow')
        try{ride.drive(s,dt)}finally{input.holds.delete('borrow')}
      }else ride.drive(s,dt)
      if(Math.hypot(s.x-beforeX,s.z-beforeZ)>4.8){
        // The shared scooter controller can recover to its last free scooter parking spot.
        Object.assign(s,{x:beforeX,y:beforeY,z:beforeZ,yaw:beforeYaw,v:0})
        s.body.setTranslation({x:s.x,y:s.y+.8,z:s.z})
        s.body.setRotation({x:0,y:Math.sin(s.yaw/2),z:0,w:Math.cos(s.yaw/2)})
        notice('Vehicle is boxed in')
      }
      s.spin+=s.v*dt
      s.rearSpin=s.spin
      Object.assign(v,{x:s.x,y:s.y,z:s.z,yaw:s.yaw,v:s.v})
      footprint(v)
    }
    player.p.set(s.x,s.y,s.z)
    game.state.position=player.p.toArray();game.state.speed=s.v;game.state.phase=v.kind
    const model=v.model!
    const first=player.first
    // The view stays behind the vehicle, unless the mouse or the thumb turns it. It comes back by itself, as on the scooter.
    const L=input.look,behind=Math.PI-s.yaw
    L.idle+=dt
    input.limits.min=-.45;input.limits.max=.44
    if(first){
      L.heading-=wrap(s.yaw-lastYaw)
      const aside=MathUtils.clamp(wrap(L.heading-behind),-2.1,2.1)
      L.heading=behind+(L.idle>1.1?MathUtils.damp(aside,0,4.5,dt):aside)
    }else{
      const pull=L.idle<1.4?0:Math.min(1,.25+Math.abs(s.v)/4)*3.4
      L.heading+=wrap(behind-L.heading)*(1-Math.exp(-pull*dt))
    }
    if(L.idle>1.4) L.pitch=MathUtils.damp(L.pitch,.13,1.5,dt)
    lastYaw=s.yaw
    const actor=game.person,root=actor.root
    if(!first){
      const [x,y,z]=model.eye
      root.position.set(x,y-(v.kind==='scooter'?.65:.6),z-.09).applyAxisAngle(up,v.yaw)
        .add(player.p).sub(from.copy(actor.hips).applyAxisAngle(up,v.yaw))
      root.rotation.set(0,v.yaw,0);actor.animate(dt,{distance:0,speed:0,seat:1})
      root.visible=true
    }else root.visible=false
    if(first){
      from.set(...model.eye).applyAxisAngle(up,s.yaw).add(player.p)
      const down=MathUtils.clamp((v.kind==='scooter'||v.kind==='auto'?.235:.13)+(L.pitch-.13)*1.5,-.6,.85)
      direction.set(Math.sin(L.heading)*Math.cos(down),-Math.sin(down),-Math.cos(L.heading)*Math.cos(down))
      camera.position.copy(from);camera.lookAt(focus.copy(from).add(direction))
    }else{
      focus.set(s.x,s.y+model.height+.12,s.z)
      const above=MathUtils.clamp(.143+L.pitch,-.04,.75)
      direction.set(-Math.sin(L.heading)*Math.cos(above),Math.sin(above),Math.cos(L.heading)*Math.cos(above))
      const distance=MathUtils.clamp(3.4+s.shape!.half.z*1.12+Math.abs(s.v)*.09,4.4,10.6)
      const hit=world.castShape(focus,upright,direction,lens,0,distance,true,undefined,undefined,s.body,undefined,c=>c!==player.body)
      camera.position.copy(focus).addScaledVector(direction,hit?Math.max(.05,hit.time_of_impact-.04):distance)
      camera.lookAt(focus.set(s.x,s.y+model.height*.58,s.z))
    }
    const fov=first?68:54
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
  }
  const up=new Vector3(0,1,0)
  return {trip,/** What the player drives now. */get car(){return car},get driver(){return driver},get offer(){return candidate},
    get message(){
      if(noteAge>0) return note
      if(trip.vehicle) return trip.returning?'Braking to get out':ride.note
      return pending?'Driver is stopping':candidate?.reason??''
    },
    request(){
      if(!candidate) return false
      const {vehicle,reason}=candidate
      if(reason==='Driver is stopping') pending=vehicle
      else if(!reason) take(vehicle,candidate)
      return true
    },update}
}
