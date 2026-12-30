import assert from 'node:assert/strict'
import {run} from '../browser.mjs'
import {autorickshaw} from '../../src/world/street/placements.ts'

const kinds=['auto','car','scooter','bus','carrier']
const wait={timeout:5000}
await run(async page=>{
  const started=Date.now(),key=page.keyboard
  const social=()=>page.evaluate(()=>window.__SUNDAY__.features.social)
  const shot=async(name)=>{if(process.env.TAKE_PICTURES) await page.screenshot({path:`captures/take-${name}.jpg`})}
  await page.evaluate(async()=>{
    // Advance the simulation clock faster while retaining real keyboard events, collision sweeps, and rendering.
    const request=window.requestAnimationFrame.bind(window),base=performance.now()
    window.requestAnimationFrame=callback=>request(now=>callback(base+(now-base)*2))
    const vehicles=window.__SUNDAY__.game.traffic.vehicles
    window.takeFleet=vehicles.map(v=>({v,parked:!!v.parked,occupied:v.occupied}))
    const {routes}=await import('/src/world/traffic/routes.ts')
    window.takeLane=routes.find(route=>route.from==='north'&&route.to==='south')
  })
  for(const parked of [true,false]) for(const kind of kinds){
    const label=`${parked?'parked':'traffic'}-${kind}`
    const target=await page.evaluate(({kind,parked,autorickshaw,index})=>{
      const s=window.__SUNDAY__, fleet=s.game.traffic
      const entries=window.takeFleet.filter(({v,parked:startsParked})=>v.kind===kind&&startsParked===parked)
      // Also probe the original roadside model on the pre-fix build.
      if(parked&&kind==='auto'&&!entries.length) entries.push({v:{id:-1,...autorickshaw}})
      const route=window.takeLane
      for(const {v,occupied} of entries){
        if(v.id>=0){
          // Use the same clear stretch of road for each run. The moving models still use the traffic controller.
          fleet.vehicles.forEach((other,i)=>{
            if(other===v) return
            Object.assign(other,{x:400+i*16,z:0,y:0,v:0,parked:true,left:undefined,queued:false})
            for(const p of other.spots) Object.assign(p,{x:other.x,z:other.z})
          })
          const i=route.x.findIndex((x,i)=>Math.hypot(x,route.z[i])<115)+index*3,x=route.x[i],z=route.z[i],yaw=Math.atan2(route.x[i+1]-route.x[i-1],route.z[i+1]-route.z[i-1])
          const slow={...route,speed:new Float32Array(route.speed.length).fill(1.4)}
          Object.assign(v,{x,z,y:0,yaw,mood:0,s:i,route:slow,parked,occupied,v:parked?0:1.4,left:undefined,queued:false})
          for(const [n,p] of v.spots.entries()){
            const along=(2*n/(v.spots.length-1)-1)*(v.model.drive.half.z-v.model.drive.half.x)
            Object.assign(p,{x:x+Math.sin(yaw)*along,z:z+Math.cos(yaw)*along})
          }
        }
        for(const side of [1,-1]){
          const {x,z,yaw}=v, door=v.model?.door??0
          const half=v.model?.drive.half.x??.65
          const lateral=side*(half+2.18)
          const px=x+Math.sin(yaw)*door+Math.cos(yaw)*lateral
          const pz=z+Math.cos(yaw)*door-Math.sin(yaw)*lateral
          if(s.place(px,pz,Math.atan2(-side*Math.cos(yaw),-side*Math.sin(yaw))*180/Math.PI)){
            s.game.player.first=false
            return v.id
          }
        }
      }
      return null
    },{kind,parked,autorickshaw,index:kinds.indexOf(kind)})
    assert.notEqual(target,null,`${label}: nowhere to approach`)
    await key.down('w')
    try{
      await page.waitForFunction(id=>window.__SUNDAY__.features.social.offer===(id<0?undefined:id)&&
        document.querySelector('#offers [data-offer=street-E]:not([hidden])'),target,{timeout:2000})
    }catch{
      assert.fail(`${label}: no take prompt (${JSON.stringify(await social())})`)
    }finally{await key.up('w')}
    if(parked) await shot(`${kind}-beside`)
    await key.press('e')
    await page.waitForFunction(id=>window.__SUNDAY__.features.social.vehicle===id,target,wait)
      .catch(async()=>assert.fail(`${label}: not taken (${JSON.stringify(await page.evaluate(id=>{
        const {traffic,player}=window.__SUNDAY__.game,v=traffic.vehicles[id]
        return {social:window.__SUNDAY__.features.social,speed:v.v,yielding:v.yielding,x:v.x,z:v.z,me:[player.p.x,player.p.z]}
      },target))})`))
    if(parked){
      await key.press('v')
      await shot(`${kind}-inside`)
      await key.press('v')
    }
    const start=await page.evaluate(id=>{
      const v=window.__SUNDAY__.game.traffic.vehicles[id]
      return [v.x,v.z]
    },target)
    await page.evaluate(([id,[x,z]])=>{
      const s=window.__SUNDAY__,v=s.game.traffic.vehicles[id],t0=performance.now(),path=window.takePath=[]
      const timer=setInterval(()=>{path.push([Math.round(performance.now()-t0),+Math.hypot(v.x-x,v.z-z).toFixed(1),+v.v.toFixed(1),+v.yaw.toFixed(2)]);if(path.length>=12)clearInterval(timer)},450)
    },[target,start])
    await key.down('w')
    try{
      await page.waitForFunction(([id,[x,z]])=>{
        const v=window.__SUNDAY__.game.traffic.vehicles[id]
        return Math.hypot(v.x-x,v.z-z)>=15
      },[target,start],wait)
    }catch{
      const blocked=await page.evaluate(id=>{
        const s=window.__SUNDAY__,v=s.game.traffic.vehicles[id]
        return {x:v.x,z:v.z,speed:v.v,held:s.game.ride.held,frameMs:s.frameMs,msMetresSpeedYaw:window.takePath.map(p=>p.join(" "))}
      },target)
      assert.fail(`${label}: did not drive 15 m (${JSON.stringify(blocked)})`)
    }finally{await key.up('w')}
    if(parked){
      assert(await page.evaluate(id=>Math.abs(window.__SUNDAY__.game.traffic.vehicles[id].wheels.spin)>1,target),
        `${label}: wheels did not roll`)
      await key.down('d')
      try{
        await page.waitForFunction(id=>Math.abs(window.__SUNDAY__.game.traffic.vehicles[id].wheels.steer)>.035,target,wait)
      }finally{await key.up('d')}
    }
    await key.press('e')
    await page.waitForFunction(()=>window.__SUNDAY__.features.social.vehicle==null,null,wait)
    const safe=await page.evaluate(()=>{
      const {player,world,people}=window.__SUNDAY__.game
      return player.body.isEnabled()&&!world.intersectionWithShape(player.body.translation(),player.body.rotation(),
        player.body.shape,undefined,undefined,player.body)&&
        people.every(p=>Math.hypot(p.x-player.p.x,p.z-player.p.z)>=.55)
    })
    assert(safe,`${label}: exit overlaps an obstacle`)
    await page.waitForFunction(id=>window.__SUNDAY__.features.social.offer===id,target,wait)
    await key.press('e')
    await page.waitForFunction(id=>window.__SUNDAY__.features.social.vehicle===id,target,wait)
    await key.press('e')
    await page.waitForFunction(()=>window.__SUNDAY__.features.social.vehicle==null,null,wait)
    console.log(label,'take, 15 m, exit, retake')
  }
  await page.evaluate(()=>{
    const s=window.__SUNDAY__,p=s.game.people[6],r=window.takeLane
    const i=45,x=r.x[i],z=r.z[i],yaw=Math.atan2(r.x[i+1]-r.x[i-1],r.z[i+1]-r.z[i-1])
    s.game.traffic.vehicles.forEach(v=>Object.assign(v,{x:400+v.id*16,z:0,parked:true,left:undefined}))
    const spot=[x+Math.sin(yaw)*3.7+Math.cos(yaw)*.95,z+Math.cos(yaw)*3.7-Math.sin(yaw)*.95]
    Object.assign(p,{x:spot[0],z:spot[1],length:0,stepX:0,stepZ:0,
      routine:{...p.routine,spot,stepLimit:0}})
    if(!s.place(x,z,180-yaw*180/Math.PI)) throw Error('No room for the running approach')
  })
  await key.down('Shift')
  await key.down('w')
  try{
    await page.waitForFunction(()=>window.__SUNDAY__.speed>=3.6&&
      document.querySelector('#offers [data-offer=street-G]:not([hidden])'),null,wait)
    await page.evaluate(()=>{
      const s=window.__SUNDAY__, samples=[]
      window.pushSpeeds=samples
      const until=performance.now()+700
      function sample(now){
        samples.push(s.speed)
        if(now<until) requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    await key.press('g')
    await page.waitForFunction(()=>['push','laugh','stumble'].includes(window.__SUNDAY__.features.social.phase),null,wait)
    await page.waitForTimeout(700)
    const minimum=await page.evaluate(()=>Math.min(...window.pushSpeeds))
    assert(minimum>=4.2*.7,`running push dropped to ${minimum.toFixed(2)} m/s`)
    console.log('running push minimum',minimum.toFixed(2),'m/s')
  }finally{
    await key.up('w')
    await key.up('Shift')
  }
  assert.equal(await page.evaluate(()=>window.__SUNDAY__.game.input.holds.size),0)
  const seconds=(Date.now()-started)/1000
  assert(seconds<60,`Vehicle regression took ${seconds.toFixed(1)} seconds`)
  console.log('scenario time',seconds.toFixed(1),'seconds')
},{online:0,scale:.6,mirror:0,blur:0})
