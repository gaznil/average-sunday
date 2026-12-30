// node tools/bus-check.mjs. Drive the real controller without waiting for pictures.
import {run} from './browser.mjs'

await run(async page=>{
  const rows=await page.evaluate(async()=>{
    const {test}=await import('/src/features/wreck/index.ts')
    const {autoStand}=await import('/src/world/street/placements.ts')
    const {solidsOf}=await import('/src/people/solid.ts')
    const R=test.R,g=test.game,{ride,world,traffic,input}=g,rows=[]
    const quat=a=>({x:0,y:Math.sin(a/2),z:0,w:Math.cos(a/2)})
    const ground=(x,z)=>g.floor(x,1,z)?.y??0
    const fixed=c=>!g.loose.has(c.handle)
    const vehicle=kind=>traffic.vehicles.find(v=>v.kind===kind&&v.model)
    const body=ride.scooters[0].body,bus=vehicle('bus').model.drive
    const boxes=new Map()
    // Freeze unrelated traffic out of the lane. Keep the stand and all street furniture.
    world.forEachCollider(c=>{
      if(fixed(c)||c===body) return
      const p=c.translation(),v=traffic.vehicles.find(v=>{
        const [x,,z]=traffic.solids[v.id].center
        return Math.hypot(x-p.x,z-p.z)<.02
      })
      if(v) boxes.set(v,c)
      c.setEnabled(!!v&&autoStand.some(a=>Math.hypot(a.x-v.x,a.z-v.z)<.02))
    })
    world.step()
    const stand=[...boxes].filter(([,c])=>c.isEnabled())
    let gap=Infinity,clear=true
    for(const [v,c] of stand){
      const h=c.halfExtents()
      for(const dx of [-h.x,h.x]) for(const dz of [-h.z,h.z]){
        const x=v.x+dx*Math.cos(v.yaw)+dz*Math.sin(v.yaw),z=v.z-dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw)
        if(x>=37) gap=Math.min(gap,(z+27.1+.044*(x-37))/Math.hypot(1,.044)-.21)
      }
      if(world.intersectionWithShape(c.translation(),c.rotation(),c.shape,undefined,undefined,c,undefined,fixed)||
        g.people.entries.some(({person:p})=>Math.hypot(p.x-v.x,p.z-v.z)<1.1)) clear=false
    }
    const num=n=>+n.toFixed(3)
    rows.push({name:'stand',count:stand.length,gap:num(gap),width:2*bus.half.x,clear,ok:stand.length===5&&gap>2*bus.half.x&&clear})
    function driver(x,z,yaw,shape=bus){
      const h=shape?.half??{x:.29,y:.46,z:.92},y=ground(x,z)
      body.setShape(new R.Cuboid(h.x,shape?.59:h.y,h.z))
      body.setTranslation({x,y:y+.8,z});body.setRotation(quat(yaw));world.step()
      input.stick.forward=1
      return {x,y,z,yaw,body,shape:shape||undefined,v:0,steer:0,lean:0,pitch:0,spin:0,rearSpin:0,left:0,boxed:false,home:{x,y,z,yaw}}
    }
    function drive(name,s,seconds,goal,other,dt=.032){
      const {x,z,yaw}=s,fx=Math.sin(yaw),fz=Math.cos(yaw),c=boxes.get(other)
      const start=other&&{...other},before=test.read().crashes
      let distance=0,aside=0,inside=false,scrape=0,pace=0,turn=0
      for(let t=0;t<seconds&&distance<goal;t+=dt){
        ride.drive(s,dt);test.step(dt,[s]);world.step()
        distance=(s.x-x)*fx+(s.z-z)*fz
        if(ride.skid){scrape+=dt;pace=Math.max(pace,s.v)}
        if(world.intersectionWithShape(body.translation(),body.rotation(),body.shape,undefined,undefined,body,undefined,fixed)) inside=true
        if(c){
          aside=Math.abs((other.x-start.x)*fz-(other.z-start.z)*fx)
          turn=Math.abs(other.yaw-start.yaw)
          if(world.intersectionWithShape(c.translation(),c.rotation(),c.shape,undefined,undefined,c,undefined,b=>fixed(b)||b===body)) inside=true
        }
      }
      const row={name,m:num(distance),aside:num(aside),turn:num(turn),scrape:num(scrape),pace:num(pace),crashes:test.read().crashes-before,inside,ok:!inside}
      rows.push(row)
      return row
    }
    for(const dir of [1,-1]){
      const x=dir>0?19:44,z=-25.55-.044*(x-37)
      const r=drive('stand '+dir,driver(x,z,Math.atan2(dir,-.044*dir)),8,24)
      r.ok&&=r.m>=24&&!r.scrape&&!r.crashes&&!test.read().struck.length
    }
    const median=drive('median',driver(43,-19,Math.PI),4,12)
    median.ok&&=median.m>2&&median.m<3.2&&median.crashes>0
    // Find room on the actual map for a broadside car and 15 m of clear road beyond it.
    for(const [,c] of stand) c.setEnabled(false)
    body.setEnabled(false);world.step()
    let lane
    find:for(let z=-40;z<=40;z++) for(let x=-45;x<=20;x+=2){
      if(!g.floor(x,1,z)||!g.floor(x+22,1,z)) continue
      if(g.people.entries.some(({person:p})=>p.x>x-6&&p.x<x+29&&Math.abs(p.z-z)<6)) continue
      if(world.intersectionWithShape({x:x+11,y:1.3,z},quat(0),new R.Cuboid(17,1.08,5.8),undefined,undefined,undefined,undefined,fixed)) continue
      lane={x,z};break find
    }
    if(!lane) throw Error('No clear road for push test')
    const {x,z}=lane
    body.setEnabled(true)
    const wall=world.createCollider(R.ColliderDesc.cuboid(.15,2,6).setTranslation(x+9,2,z))
    const stop=drive('wall',driver(x,z,Math.PI/2),4,10)
    stop.ok&&=stop.m>3.4&&stop.m<3.61&&stop.crashes>0
    wall.setEnabled(false)
    let scolds=0
    g.events.addEventListener('driver-scold',()=>scolds++)
    for(const [kind,rider,dt] of [['auto','bus',.016],['car','bus',.1],['car','scooter',.032],['auto','guest',.032],['auto','borrowed',.032],['auto','pinned',.016]]){
      test.reset()
      const v=vehicle(kind),c=boxes.get(v),solid=traffic.solids[v.id],h=v.model.drive.half
      const bike=rider==='scooter',ahead=(bike?.92:bus.half.z)+h.x+.021
      const pinned=rider==='pinned'
      Object.assign(v,{x:x+ahead,y:ground(x+ahead,z),z,yaw:0,parked:!pinned,occupied:pinned,guest:rider==='guest',borrowed:rider==='borrowed'})
      if(pinned){
        wall.setTranslation({x:v.x+h.x+.16,y:2,z});wall.setEnabled(true)
      }
      solid.center=[v.x,v.y+c.halfExtents().y+.21,z];solid.yaw=0
      c.setTranslation({x:v.x,y:solid.center[1],z});c.setRotation(quat(0));c.setEnabled(true)
      const r=drive(rider+' / '+kind,driver(x,z,Math.PI/2,bike?null:bus),pinned?4:12,ahead+15,v,dt)
      if(pinned){
        r.scolds=scolds
        r.ok&&=scolds===1&&r.aside>2.5&&r.m>1&&r.m<1.4
      }else if(rider==='bus'){
        r.ok&&=!r.crashes&&r.m>=ahead+14.999&&r.aside>2&&r.turn>.01&&r.scrape>0
        g.player.p.set(x+60,0,z)
        test.step(31,[])
        r.returned=v.x===x+ahead&&v.z===z&&!v.struck
        r.ok&&=r.returned
      }else r.ok&&=!r.crashes&&r.m<.1&&!r.aside&&v.x===x+ahead
      c.setEnabled(false)
    }
    test.reset();wall.setEnabled(false)
    const [a,b]=stand.map(([v])=>v),h=a.model.drive.half
    const start=x+6,front=start+bus.half.z+.021,ax=front+h.x
    function place(v,X,Z,yaw=0){
      const c=boxes.get(v),y=ground(X,Z),center=y+c.halfExtents().y+.21
      Object.assign(v,{x:X,y,z:Z,yaw,parked:true,guest:false,borrowed:false})
      Object.assign(traffic.solids[v.id],{center:[X,center,Z],yaw})
      c.setTranslation({x:X,y:center,z:Z});c.setRotation(quat(yaw));c.setEnabled(true)
    }
    function press(Z=z){
      const s=driver(start,Z,Math.PI/2)
      s.v=1.5
      ride.drive(s,.016);world.step()
      return s
    }
    const patron=[...solidsOf(world).bodies()].find(p=>p.id==='milma 0').point
    const spare=g.people.makeDriver().person
    for(const [name,p] of [['Milma',patron],['driver',spare]]){
      place(a,ax,z)
      const old={x:p.x,y:p.y,z:p.z}
      if(p===spare) p.gesture.turn=1
      Object.assign(p,{x:ax+h.x+.425,y:a.y,z})
      press()
      rows.push({name,advance:num(a.x-ax),ok:!!a.struck&&a.x===ax&&a.z!==z})
      Object.assign(p,old);spare.gesture.turn=0;test.reset()
    }
    // The front overhang is already above the seat when the centre ray crosses its edge.
    place(a,ax,z)
    const base=a.y,bench=world.createCollider(R.ColliderDesc.cuboid(.25,.17,2).setTranslation(ax+.255,base+.17,z))
    const stopped=press()
    rows.push({name:'bench',rise:num(a.y-base),ok:stopped.v===0&&a.x===ax&&Math.abs(a.y-base)<.01})
    bench.setEnabled(false);test.reset()
    place(a,ax,z)
    Object.assign(a,{parked:false,mood:0,s:3,route:{length:6,x:Array(7).fill(ax),z:Array.from({length:7},(_,i)=>z+i-3)}})
    press()
    const pushed=!!a.struck
    driver(x-3,z,Math.PI/2);g.player.p.set(start,0,z)
    for(let i=0;i<200;i++) test.step(.05,[])
    rows.push({name:'watched',ok:pushed&&!a.struck&&Math.hypot(a.x-ax,a.z-z)<.001})
    test.reset()
    place(a,ax,z-2);press(z-2)
    place(b,ax,z+2);press(z+2)
    // Stage the end of the two shoves, with each box occupying the other's bay.
    place(a,ax,z+2);place(b,ax,z-2);world.step()
    test.step(31,[])
    const waited=a.struck&&b.struck&&a.z===z+2&&b.z===z-2
    g.player.p.set(x+60,0,z);driver(x-3,z,Math.PI/2)
    test.step(.05,[])
    rows.push({name:'swapped',ok:!!waited&&!a.struck&&!b.struck&&a.z===z-2&&b.z===z+2})
    test.reset()
    // Replay both contacts in a fixed order. Rapier may otherwise report only one parallel face.
    const X=front+h.z,Z=z-h.x-.001
    place(a,X,Z,Math.PI/2);place(b,X,z+h.x+.001,Math.PI/2)
    wall.setTranslation({x:X+h.z+.151,y:2,z:Z})
    wall.setShape(new R.Cuboid(.15,2,h.x));wall.setEnabled(true)
    world.createCollider(R.ColliderDesc.cuboid(.5,2,.1).setTranslation(X,2,Z-h.x-.101))
    const proto=R.KinematicCharacterController.prototype
    const {numComputedCollisions,computedCollision}=proto
    try{
      proto.numComputedCollisions=()=>2
      proto.computedCollision=i=>({collider:boxes.get(i?a:b),normal1:{x:-1,z:0}})
      press()
      rows.push({name:'two contacts',advance:num(b.x-X),ok:!a.struck&&b.x>X})
    }finally{Object.assign(proto,{numComputedCollisions,computedCollision})}
    input.stick.forward=0
    return rows
  })
  console.table(rows)
  if(rows.some(r=>!r.ok)) process.exitCode=1
})
