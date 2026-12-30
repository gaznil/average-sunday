// Solid is solid (D44): what is fixed stops a vehicle, what stands loose flies and lies there for a while,
// and another vehicle is thrown by its weight. Named to run after the vehicles, so that the camera shake is last.
import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type {Feature,Game} from '../../core/feature'
import {SCOOTER,type Scooter} from '../../core/ride'
import {cue} from '../../audio'
import {footprint,type Kind,type Vehicle} from '../../world/traffic/drive'
import {at} from '../../world/traffic/routes'
import {solidsOf} from '../../people/solid'

const MASS:Record<Kind,number>={scooter:170,auto:450,car:1100,carrier:1300,bus:9000}
/** A scooter rider comes off from this pace into something, m/s: 25 km/h. */
const FALL=6.9
/** Seconds a loose thing lies before it is put back, unseen. */
const LIE=20

interface Prop {
  kind:'barrier'|'cone'
  mass:number
  /** Middle of the thing where it stands, the way it faces, half its height and half its thickness when down. */
  home:T.Vector3;yaw:number;half:number;thin:number
  collider?:R.Collider
  draw(pos:T.Vector3,turn:T.Quaternion):void
  pos:T.Vector3;speed:T.Vector3;axis:T.Vector3;angle:number;rate:number
  /** 0 standing; else seconds since it was hit. */
  down:number
}
interface Struck {v:Vehicle;home:{x:number,y?:number,z:number,yaw:number};vx:number;vz:number;spin:number;age:number;scolded:boolean;side?:number;body?:R.Collider;from?:{x:number,z:number,yaw:number}}

/** For tools/crash-check.mjs, which drives without waiting for frames. */
export const test:{R?:typeof R,game?:Game,step?:(dt:number,movers:Scooter[])=>void,read?:()=>unknown,reset?:()=>void}={}

function start(game:Game){
  const {ride,traffic,world,loose,scene,camera,player,events}=game
  const props:Prop[]=[],byCollider=new Map<number,Prop>(),struck=new Map<Vehicle,Struck>()
  let shake=0,heard=0,clock=0,thrown:Scooter|null=null
  const tally={crashes:0,hardest:0,falls:0}

  // ---- The loose things. They stand in the street's merged drawings: each owns the vertices it can move.
  function prop(kind:Prop['kind'],mass:number,home:T.Vector3,yaw:number,half:number,thin:number,draw:Prop['draw'],collider?:R.Collider){
    const made:Prop={kind,mass,home,yaw,half,thin,draw,collider,pos:home.clone(),speed:new T.Vector3(),axis:new T.Vector3(1,0,0),angle:0,rate:0,down:0}
    props.push(made)
    if(collider) byCollider.set(collider.handle,made)
    return made
  }
  const frames:{collider:R.Collider,x:number,y:number,z:number,yaw:number}[]=[]
  world.forEachCollider(c=>{
    if(c.shapeType()!==R.ShapeType.Cuboid) return
    const h=(c.shape as R.Cuboid).halfExtents,p=c.translation(),q=c.rotation(),yaw=2*Math.atan2(q.y,q.w)
    const is=(x:number,y:number,z:number)=>Math.abs(h.x-x)+Math.abs(h.y-y)+Math.abs(h.z-z)<.01
    if(is(.75,.55,.23)) frames.push({collider:c,x:p.x,y:p.y,z:p.z,yaw})
  })
  const checkpoints=scene.getObjectByName('checkpoints')
  if(checkpoints){
    checkpoints.updateMatrixWorld(true)
    const meshes=checkpoints.children.filter((o):o is T.Mesh=>(o as T.Mesh).isMesh&&!(o as T.InstancedMesh).isInstancedMesh)
    const ground=(x:number,z:number)=>game.floor(x,.9,z)?.y??0
    const cut=meshes.map(mesh=>{
      const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry,p=g.getAttribute('position')
      const tris=Array.from({length:p.count/3},(_,i)=>{
        const v=[0,1,2].map(k=>[p.getX(i*3+k),p.getY(i*3+k),p.getZ(i*3+k)])
        const x=(v[0][0]+v[1][0]+v[2][0])/3,z=(v[0][2]+v[1][2]+v[2][2])/3
        return {x,z,low:Math.min(v[0][1],v[1][1],v[2][1]),high:Math.max(v[0][1],v[1][1],v[2][1]),owner:-1}
      })
      return {mesh,g,tris}
    })
    // The frames of the police barriers have a collider each; all drawn inside it is theirs.
    frames.forEach((f,n)=>{
      const cos=Math.cos(f.yaw),sin=Math.sin(f.yaw)
      for(const {tris} of cut) for(const t of tris){
        const dx=t.x-f.x,dz=t.z-f.z
        if(Math.abs(dx*cos-dz*sin)<.85&&Math.abs(dx*sin+dz*cos)<.45&&t.high<f.y+.85) t.owner=n
      }
    })
    // Cones have none: they are the small heaps about 60 cm high that are left.
    const heaps:{x:number,z:number,top:number,list:{owner:number}[]}[]=[]
    const floors=new Map<string,number>()
    const under=(x:number,z:number)=>{const key=Math.round(x*2)+','+Math.round(z*2);let y=floors.get(key);if(y===undefined) floors.set(key,y=ground(x,z));return y}
    for(const {tris} of cut) for(const t of tris){
      if(t.owner>=0||Math.hypot(t.x,t.z)>150) continue
      const top=t.high-under(t.x,t.z)
      if(top>.7) continue
      let heap=heaps.find(h=>Math.hypot(h.x-t.x,h.z-t.z)<.45)
      if(!heap) heaps.push(heap={x:t.x,z:t.z,top:0,list:[]})
      heap.top=Math.max(heap.top,top);heap.list.push(t)
    }
    const cones=heaps.filter(h=>h.top>.55&&h.top<.66&&h.list.length>20)
    cones.forEach((c,n)=>{for(const t of c.list) t.owner=frames.length+n})
    const homes=[...frames.map(f=>new T.Vector3(f.x,f.y,f.z)),...cones.map(c=>new T.Vector3(c.x,under(c.x,c.z)+.3,c.z))]
    // A checkpoint stays one drawing per material. Only a hit changes its vertices.
    // Keep the original coordinates for exact restoration, even after many impacts.
    const shown:Prop['draw'][][]=homes.map(()=>[])
    const point=new T.Vector3(),normal=new T.Vector3()
    for(const {mesh,g,tris} of cut){
      const vertices:number[][]=homes.map(()=>[])
      tris.forEach(({owner},i)=>{if(owner>=0) vertices[owner].push(i*3,i*3+1,i*3+2)})
      if(!vertices.some(list=>list.length))continue
      mesh.geometry=g
      const p=g.getAttribute('position') as T.BufferAttribute,n=g.getAttribute('normal') as T.BufferAttribute
      // Stream usage retains the arrays when the phone frees static scenery in slim().
      p.setUsage(T.StreamDrawUsage);n.setUsage(T.StreamDrawUsage)
      const start=p.clone(),directions=n.clone()
      vertices.forEach((list,owner)=>{
        if(!list.length)return
        const home=homes[owner]
        shown[owner].push((pos,turn)=>{
          for(const i of list){
            point.fromBufferAttribute(start,i)
            normal.fromBufferAttribute(directions,i)
            if(pos!==home){
              point.sub(home).applyQuaternion(turn).add(pos)
              normal.applyQuaternion(turn)
            }
            p.setXYZ(i,point.x,point.y,point.z)
            n.setXYZ(i,normal.x,normal.y,normal.z)
          }
          p.needsUpdate=n.needsUpdate=true
          g.boundingSphere=null
        })
      })
    }
    homes.forEach((home,n)=>{
      const f=frames[n],draw=(pos:T.Vector3,turn:T.Quaternion)=>{for(const move of shown[n])move(pos,turn)}
      if(f) prop('barrier',18,home,f.yaw,.55,.23,draw,f.collider)
      else prop('cone',3,home,0,.3,.18,draw)
    })
  }

  // ---- Crashing.
  const moverKind=(s:Scooter):Kind=>s.shape?traffic.vehicles.find(v=>v.model?.drive===s.shape)?.kind??'car':'scooter'
  function fling(p:Prop,s:Scooter,hx:number,hz:number,speed:number){
    const push=Math.min(15,speed*1.1+.8),side=Math.random()-.5
    p.speed.set(hx*push-hz*side*push*.4,Math.min(5,.8+speed*.2),hz*push+hx*side*push*.4)
    if(p.kind==='cone') p.axis.set(hz,0,-hx)
    else{
      // A frame tips over its long edge, away from what hit it.
      const along=p.yaw+Math.PI/2
      p.axis.set(Math.sin(along),0,Math.cos(along))
      if(p.axis.z*hx-p.axis.x*hz>0) p.axis.negate()
    }
    p.rate=Math.min(11,2.5+speed*.55);p.down=.001
    p.collider?.setEnabled(false)
    s.quiet??=0
  }
  function knockVehicle(v:Vehicle,hx:number,hz:number,pace:number){
    let w=struck.get(v)
    if(!w) struck.set(v,w={v,home:{x:v.x,y:v.y,z:v.z,yaw:v.yaw},vx:0,vz:0,spin:0,age:0,scolded:false})
    Object.assign(w,{vx:hx*pace,vz:hz*pace,age:0,from:undefined,spin:pace?(Math.random()<.5?-1:1)*Math.min(1.6,pace*.18):0})
    v.struck=true;v.v=v.push=0
    if(v.kind==='scooter'&&pace>2) v.wheels={steer:.4,spin:0,rearSpin:0,pitch:0,lean:1.42}
    return w
  }
  function vehicleAt(thing:R.Collider){
    const p=thing.translation()
    return traffic.vehicles.find(v=>{const c=traffic.solids[v.id]?.center;return !!c&&Math.hypot(c[0]-p.x,c[2]-p.z)<.03})
  }
  const turnOf=(yaw:number)=>({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
  // The next controller substep runs before traffic redraws its boxes.
  function sync(v:Vehicle,body:R.Collider){
    const solid=traffic.solids[v.id],y=(v.y??0)+(v.model!.height+.21)/2
    solid.center[0]=v.x;solid.center[1]=y;solid.center[2]=v.z;solid.yaw=v.yaw
    body.setTranslation({x:v.x,y,z:v.z});body.setRotation(turnOf(v.yaw))
  }
  // Social reuses spare drivers outside the crowd. standAside sets turn until moveDrivers retires them.
  const makeDriver=game.people.makeDriver,drivers:ReturnType<typeof makeDriver>[]=[]
  game.people.makeDriver=()=>{
    const entry=makeDriver()
    drivers.push(entry)
    return entry
  }
  function clear(body:R.Collider,x:number,y:number,z:number,yaw:number,group?:Set<Struck>){
    const shape=body.shape as R.Cuboid,h=shape.halfExtents,sin=Math.sin(yaw),cos=Math.cos(yaw)
    const inside=(p:{x:number,z:number})=>{
      const dx=p.x-x,dz=p.z-z
      return Math.abs(dx*cos-dz*sin)<h.x+.42&&Math.abs(dx*sin+dz*cos)<h.z+.42
    }
    if(game.people.entries.some(e=>inside(e.person))||game.network?.obstacles().some(inside)) return false
    for(const b of solidsOf(world)?.bodies()??[]) if(inside(b.point)) return false
    if(drivers.some(({person:p})=>p.gesture.turn&&inside(p))) return false
    const include=group?(c:R.Collider)=>{
      for(const w of group) if(w.body===c) return false
      return true
    }:undefined
    for(;;){
      const hit=world.intersectionWithShape({x,y,z},turnOf(yaw),shape,undefined,undefined,body,undefined,include)
      if(!hit) return true
      if(!group) return false
      const other=[...struck.values()].find(w=>w.body===hit)
      if(!other||!ready(other)) return false
      group.add(other)
    }
  }
  ride.onPush((s,thing,dt)=>{
    const free=ride.scooters.find(o=>o.body===thing)
    const v=free?undefined:vehicleAt(thing),other=free??v
    if(!other||v?.guest||v?.borrowed||free&&game.network?.read().state==='online') return
    const mine=MASS[moverKind(s)],mass=MASS[v?.kind??'scooter']
    if(mine<=mass) return
    const pace=Math.min(2.05,1.35*Math.sqrt(mine/mass/10)),d=Math.min(pace,Math.abs(s.v))*dt
    const way=Math.sign(s.v),fx=Math.sin(s.yaw)*way,fz=Math.cos(s.yaw)*way
    const offset=(other.x-s.x)*fz-(other.z-s.z)*fx
    const w=v&&struck.get(v),side=w?.side??(offset<0?-1:1)
    const h=thing.halfExtents()
    if(!h) return
    // Keep the same side once sliding. Against a wall try along the bumper, then the other way.
    for(const [forward,across] of [[1,.8],[1,0],[0,1],[1,-.8],[0,-1]]){
      // Even with the bus at rest the engine still presses against the pinned vehicle.
      const shift=(forward?d:pace*dt)*side*across
      const x=other.x+d*fx*forward+fz*shift,z=other.z+d*fz*forward-fx*shift
      const floor=game.floor(x,(other.y??0)+.4,z)
      if(!floor||Math.abs(floor.y-(other.y??0))>.22) continue
      const y=floor.y+(free?.8:h.y+.21)
      let yaw=other.yaw+shift*.11
      if(!clear(thing,x,y,z,yaw)){
        yaw=other.yaw
        if(!across||!clear(thing,x,y,z,yaw)) continue
      }
      if(v){
        const hit=w??knockVehicle(v,0,0,0)
        hit.body=thing;hit.side=across<0?-side:side
        hit.age=Math.min(hit.age,1);hit.from=undefined;hit.vx=hit.vz=hit.spin=0
        Object.assign(v,{x,y:floor.y,z,yaw})
        footprint(v);sync(v,thing)
      }else if(free){
        Object.assign(free,{x,y:floor.y,z,yaw,left:0,boxed:true,lean:1.42})
        thing.setTranslation({x,y,z});thing.setRotation(turnOf(yaw))
      }
      return pace
    }
    return 0
  })
  function crash(s:Scooter,into:number){
    tally.hardest=Math.max(tally.hardest,into)
    if(clock-heard<.45||into<1.6) return
    heard=clock;tally.crashes++
    cue('bump',s,Math.min(1,into/8));if(into>6) cue('bump',s,1)
    shake=Math.max(shake,Math.min(1,into/9))
    if(into>3.5) events.dispatchEvent(new CustomEvent('street-reaction',{detail:{point:{x:s.x,z:s.z},kind:'crash'}}))
  }
  ride.onHit((s,thing,into)=>{
    const way=Math.sign(s.v)||1,speed=Math.abs(s.v),course=s.yaw-(s.slip??0),hx=Math.sin(course)*way,hz=Math.cos(course)*way
    const kind=moverKind(s),mine=MASS[kind]
    /** Both give way: what is left of the pace after giving some of it to a thing of this weight. */
    const give=(mass:number,hit:number)=>way*(speed-hit*1.2*mass/(mine+mass))
    let after:number|null=null
    const loosely=byCollider.get(thing.handle)
    if(loosely){
      fling(loosely,s,hx,hz,speed)
      after=give(loosely.mass,speed)
    }else if(loose.has(thing.handle)){
      const other=vehicleAt(thing)
      const free=ride.scooters.find(o=>o.body===thing)
      if(other&&!other.guest&&!other.borrowed){
        const mass=other.parked&&other.kind==='scooter'?110:MASS[other.kind]
        knockVehicle(other,hx,hz,into*1.2*mine/(mine+mass))
        after=give(mass,into)
      }else if(free&&game.network?.read().state!=='online'){
        // Online the room says where the scooters stand.
        free.lean=1.42;free.left=0
        after=give(170,into)
      }
    }
    // Fixed: it stops you, with a small jolt back.
    after??=-way*Math.min(2,into*.14)
    crash(s,into)
    if(kind==='scooter'&&into>=FALL){
      // After this frame: the ride is still moving the scooter.
      thrown=s
      return 0
    }
    return after
  })

  const q=new T.Quaternion(),ray=new R.Ray({x:0,y:0,z:0},{x:0,y:0,z:0}),eye=new T.Vector3()
  const unseen=(x:number,y:number,z:number)=>{
    const d=Math.hypot(x-player.p.x,z-player.p.z)
    if(d>30||d<8) return d>30
    eye.set(x,y,z).project(camera)
    return eye.z>1||Math.abs(eye.x)>1.15||Math.abs(eye.y)>1.15
  }
  const fixed=(c:R.Collider)=>!loose.has(c.handle)&&c!==player.body
  function restore(p:Prop){
    p.down=0;p.angle=0;p.pos.copy(p.home);p.collider?.setEnabled(true)
    p.draw(p.home,q.identity())
  }
  function fly(p:Prop,dt:number){
    p.down+=dt
    if(p.down>LIE&&unseen(p.home.x,p.home.y,p.home.z)&&unseen(p.pos.x,p.pos.y,p.pos.z)) return restore(p)
    const flat=Math.hypot(p.speed.x,p.speed.z)
    if(!flat&&!p.speed.y&&!p.rate) return
    if(flat>.01){
      ray.origin={x:p.pos.x,y:p.pos.y,z:p.pos.z};ray.dir={x:p.speed.x/flat,y:0,z:p.speed.z/flat}
      if(world.castRay(ray,flat*dt+p.thin,true,undefined,undefined,p.collider,undefined,fixed)){p.speed.x=p.speed.z=0}
    }
    p.speed.y-=9.8*dt
    p.pos.addScaledVector(p.speed,dt)
    p.angle+=p.rate*dt
    const floor=game.floor(p.pos.x,p.pos.y+.4,p.pos.z)?.y??p.home.y-p.half
    const rest=floor+Math.abs(Math.cos(p.angle))*p.half+Math.abs(Math.sin(p.angle))*p.thin
    if(p.pos.y<=rest){
      p.pos.y=rest
      p.speed.y=p.speed.y<-2?-p.speed.y*.25:0
      const slow=Math.max(0,1-9*dt/Math.max(.01,Math.hypot(p.speed.x,p.speed.z)))
      p.speed.x*=slow;p.speed.z*=slow
      // It comes to lie flat: the nearest quarter turn that is not upright.
      const flatAt=(Math.floor(p.angle/Math.PI)+.5)*Math.PI
      p.rate=0;p.angle=T.MathUtils.damp(p.angle,flatAt,9,dt)
      if(Math.abs(flatAt-p.angle)<.01){p.angle=flatAt;p.pos.y=floor+p.thin}else p.rate=1e-3
      if(!p.speed.x&&!p.speed.z&&!p.speed.y&&p.angle===flatAt) p.rate=0
    }
    p.draw(p.pos,q.setFromAxisAngle(p.axis,p.angle))
  }

  const half=new R.Cuboid(1,.3,1),target={x:0,z:0,yaw:0},a={x:0,z:0},b={x:0,z:0}
  function onRoute(v:Vehicle){
    const reach=(v.model?.drive.half.z??1)*.64
    at(v.route,v.s+reach,a);at(v.route,v.s-reach,b)
    target.yaw=Math.atan2(a.x-b.x,a.z-b.z)
    const side=v.mood*(v.kind==='scooter'?.9:.2)
    target.x=(a.x+b.x)/2+Math.cos(target.yaw)*side;target.z=(a.z+b.z)/2-Math.sin(target.yaw)*side
    return target
  }
  function done(w:Struck){
    if(w.body) sync(w.v,w.body)
    delete w.v.struck;delete w.v.wheels;struck.delete(w.v)
  }
  function ready({v,home,age}:Struck){
    return v.parked&&!v.guest&&!v.borrowed&&age>(v.kind==='scooter'?LIE:30)&&
      unseen(home.x,1,home.z)&&unseen(v.x,1,v.z)
  }
  function park(w:Struck){
    if(!ready(w)) return
    // Checking a bay can add its occupant. Validate the whole chain before moving any box.
    const group=new Set([w])
    for(const {body,home,v} of group){
      if(body&&!clear(body,home.x,(home.y??0)+(v.model!.height+.21)/2,home.z,home.yaw,group)) return
    }
    for(const member of group){
      Object.assign(member.v,member.home);footprint(member.v);done(member)
    }
  }
  function slide(w:Struck,dt:number){
    const v=w.v
    if(v.borrowed||v.guest){delete v.struck;struck.delete(v);return}
    w.age+=dt
    const pace=Math.hypot(w.vx,w.vz)
    if(pace>.05){
      const size=v.model?.drive.half??{x:.6,z:1.3}
      half.halfExtents={x:size.x,y:.3,z:size.z}
      const blocked=world.castShape({x:v.x,y:(v.y??0)+.8,z:v.z},{x:0,y:Math.sin(v.yaw/2),z:0,w:Math.cos(v.yaw/2)},{x:w.vx,y:0,z:w.vz},half,0,dt,false,undefined,undefined,undefined,undefined,fixed)
      if(blocked) w.vx=w.vz=w.spin=0
      else{
        v.x+=w.vx*dt;v.z+=w.vz*dt;v.yaw+=w.spin*dt
        const slower=Math.max(0,1-7*dt/pace)
        w.vx*=slower;w.vz*=slower;w.spin*=Math.exp(-3*dt)
      }
      footprint(v)
    }
    // The driver has his say (D45), in the words of somebody who was nearly knocked over: no swearing.
    if(!w.scolded&&w.age>.7){
      w.scolded=true
      if(v.occupied&&!v.parked) events.dispatchEvent(new CustomEvent('driver-scold',{detail:{x:v.x,y:v.y??0,z:v.z}}))
    }
    if(v.parked) return park(w)
    if(w.age<7) return
    // Then he drives back into his lane and goes on. After 15 s he does not wait for anybody to move.
    const to=onRoute(v)
    if(!w.from){
      if(w.age<15&&Math.hypot(player.p.x-to.x,player.p.z-to.z)<3.5) return
      w.from={x:v.x,z:v.z,yaw:v.yaw};w.age=Math.max(w.age,15)
    }
    const k=T.MathUtils.smootherstep((w.age-15)/1.6,0,1),turn=Math.atan2(Math.sin(to.yaw-w.from.yaw),Math.cos(to.yaw-w.from.yaw))
    delete v.wheels
    const x=w.from.x+(to.x-w.from.x)*k,z=w.from.z+(to.z-w.from.z)*k,yaw=w.from.yaw+turn*k
    if(w.body){
      const floor=game.floor(x,(v.y??0)+.4,z)
      if(!floor||Math.abs(floor.y-(v.y??0))>.22||!clear(w.body,x,floor.y+(v.model!.height+.21)/2,z,yaw)){
        // Wait at the obstruction. A wall may now separate us from the lane.
        w.age-=dt
        const home=w.home
        if(unseen(home.x,1,home.z)&&unseen(v.x,1,v.z)&&clear(w.body,home.x,(home.y??0)+(v.model!.height+.21)/2,home.z,home.yaw)){
          Object.assign(v,home);footprint(v);done(w)
        }
        return
      }
      v.y=floor.y
    }
    v.x=x;v.z=z;v.yaw=yaw
    footprint(v)
    if(k>=1) done(w)
    else if(w.body) sync(v,w.body)
  }

  /** Cones are too light to stop anything: whatever drives over their place sends them off. */
  function sweep(movers:Scooter[]){
    for(const s of movers){
      const speed=Math.abs(s.v)
      if(speed<.4) continue
      const size=(s.shape??SCOOTER).half,way=Math.sign(s.v),sin=Math.sin(s.yaw),cos=Math.cos(s.yaw)
      for(const p of props){
        if(p.down||p.kind!=='cone'||Math.abs(p.home.y-s.y-.3)>.6) continue
        const dx=p.home.x-s.x,dz=p.home.z-s.z
        if(Math.abs(dx*cos-dz*sin)>size.x+.17||Math.abs(dx*sin+dz*cos)>size.z+.17) continue
        fling(p,s,sin*way,cos*way,speed)
        s.v*=1-3.6/(MASS[moverKind(s)]+3)
        cue('bump',p.home,Math.min(.6,speed/14))
      }
    }
  }
  function step(dt:number,movers:Scooter[]){
    clock+=dt
    sweep(movers)
    for(const p of props) if(p.down) fly(p,dt)
    for(const w of struck.values()) slide(w,dt)
  }
  function driven(){
    const list:Scooter[]=[]
    if(ride.mine&&ride.phase==='riding') list.push(ride.mine)
    for(const v of traffic.vehicles) if(v.borrowed&&!v.guest&&v.model&&v.wheels) list.push({x:v.x,y:v.y??0,z:v.z,yaw:v.yaw,v:v.v,shape:v.model.drive} as Scooter)
    return list
  }
  test.R=R;test.game=game;test.step=step
  test.reset=()=>{for(const p of props) if(p.down) restore(p);for(const w of [...struck.values()]){Object.assign(w.v,w.home);footprint(w.v);done(w)}thrown=null;tally.hardest=0}
  test.read=()=>({...tally,fell:!!thrown,
    props:props.map(p=>({kind:p.kind,x:+p.home.x.toFixed(2),y:p.home.y,z:+p.home.z.toFixed(2),yaw:p.yaw,down:p.down>0,moved:+p.pos.distanceTo(p.home).toFixed(2)})),
    struck:[...struck.keys()].map(v=>v.id)})
  return {
    read:()=>({crashes:tally.crashes,hardest:+tally.hardest.toFixed(1),falls:tally.falls,loose:props.length,down:props.filter(p=>p.down).length,struck:struck.size}),
    update(dt:number,time:number){
      if(thrown){
        const s=thrown;thrown=null
        if(s===ride.mine){if(ride.throwOff()) tally.falls++}
        else events.dispatchEvent(new CustomEvent('rider-fall'))
      }
      step(dt,driven())
      shake*=Math.exp(-6*dt)
      if(shake>.02&&!ride.calm){
        camera.position.x+=Math.sin(time*71)*.07*shake
        camera.position.y+=Math.sin(time*53)*.05*shake
        camera.updateMatrixWorld()
      }
    }}
}
export default {start} satisfies Feature
