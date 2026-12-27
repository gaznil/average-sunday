// node tools/hotel-check.mjs — run in the shared GPU queue, from a worktree or the main checkout.
import assert from 'node:assert/strict'
import {run} from './browser.mjs'

const settings={online:0,scale:.8333,cam:'hotel-table'}
const shots=['table','counter','door','street','far']
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]

// Shadow and puddle work alternate. Compare the mean of paired frames, not one pass against the other.
const paired=a=>Math.round(median(Array.from({length:Math.floor(a.length/2)},(_,i)=>(a[2*i]+a[2*i+1])/2)))

async function walk(page){
  return page.evaluate(async()=>{
    const s=window.__SUNDAY__,{door:[x,,z],yaw}=s.features.hotel
    const cos=Math.cos(yaw),sin=Math.sin(yaw)
    const next=()=>new Promise(requestAnimationFrame)
    const world=(u,v)=>[x+cos*u+sin*v,z-sin*u+cos*v]
    const at=()=>[(s.position[0]-x)*cos-(s.position[2]-z)*sin,(s.position[0]-x)*sin+(s.position[2]-z)*cos]
    const path=[]
    if(!s.place(...world(.96,.79),yaw*180/Math.PI))throw Error('No room on footpath')
    // The same character controller and camera as walking with W. Never teleport between waypoints.
    s.setCamera('walk')
    await next()
    let turn=0
    for(const [a,b] of [[1.08,-.48],[1.08,-2.78],[-1.08,-2.78],[-1.08,-.36],[.155,-.31],[.38,.79]]){
      const until=performance.now()+5000
      while(true){
        const [u,v]=at(),dx=a-u,dz=b-v
        if(Math.hypot(dx,dz)<.108)break
        if(performance.now()>until)throw Error('Stuck at '+[u,v]+' going to '+[a,b])
        s.walk(.11,Math.atan2(cos*dx+sin*dz,sin*dx-cos*dz)*180/Math.PI)
        await next()
        turn=Math.max(turn,Math.abs(s.features.hotel.gaze))
      }
      s.walk(0,0)
      for(let i=0;i<8;i++)await next()
      path.push([...at(),s.position[1]].map(v=>+v.toFixed(3)))
    }
    return {path,turn}
  })
}

async function sample(page,ms){
  return page.evaluate(async duration=>{
    const s=window.__SUNDAY__,calls=[],tris=[],frames=[]
    let maxGrip=0,maxFoot=0,maxSeat=0,sip=false,pull=false,rest=false
    const start=performance.now()
    while(performance.now()-start<duration){
      await new Promise(requestAnimationFrame)
      const h=s.features.hotel
      if(h){
        maxGrip=Math.max(maxGrip,h.guest,h.pour,h.catch)
        maxFoot=Math.max(maxFoot,...h.feet.map(Math.abs))
        maxSeat=Math.max(maxSeat,Math.abs(h.bench))
        if(h.sip>.99)sip=true
        if(h.pull>.99)pull=true
        if(sip&&h.sip===0&&Math.abs(h.glassBase)<.002)rest=true
      }
      frames.push(s.frameMs);calls.push(s.drawCalls);tris.push(s.triangles)
    }
    return {calls,tris,frames,maxGrip,maxFoot,maxSeat,sip,pull,rest}
  },ms)
}

await run(async page=>{
  const initial=await page.evaluate(()=>{const s=window.__SUNDAY__;return {gpu:s.renderer,backend:s.backend,size:s.resolution,h:s.features.hotel}})
  console.log(initial)
  const h=initial.h
  assert.ok(h.visible&&h.draws<=25&&h.triangles<=80000&&h.textureBytes<=3000000)
  const route=await walk(page)
  console.log('Walk in local metres (right, out, floor)',route)
  assert.ok(route.turn>.35&&route.path.at(-1)[1]>.55&&route.path.slice(0,3).every(p=>Math.abs(p[2]-.17)<.012))
  const views=await page.evaluate(async()=>{
    const s=window.__SUNDAY__,room=s.game.person.root.parent.getObjectByName('Hotel')
    // Count actual submissions as well as total scene cost. Moving street traffic varies between loads.
    window.hotelPass={calls:0,triangles:0}
    room.traverse(o=>{
      if(!o.isMesh)return
      o.onBeforeRender=()=>{
        window.hotelPass.calls++
        window.hotelPass.triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
      }
    })
    return (await import('/src/core/cameras.ts')).spots
  })
  const result={}
  const view=async (name,on)=>{
    await page.evaluate(({name,on,spot})=>{
      if(on)window.__SUNDAY__.setCamera('hotel-'+name)
      else window.__SUNDAY__.spotAt(spot)
    },{name,on,spot:views['hotel-'+name]})
    await page.waitForTimeout(270)
  }
  const shot=name=>page.screenshot({path:'captures/hotel-'+name+'.png'})
  for(const name of shots){
    await view(name,true)
    if(name==='table'){
      await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.tilt>.91)
      await shot(name)
      await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.sip===0)
      await shot('table-rest')
    }else if(name==='counter'){
      await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.pull>.995)
      await shot(name)
    }else if(name!=='far')await shot(name)
    if(name==='far')assert.equal(await page.evaluate(()=>window.__SUNDAY__.features.hotel.draws),0)
    const {calls,tris}=await sample(page,680)
    const peak=await page.evaluate(async()=>{
      let calls=0,triangles=0
      for(let i=0;i<8;i++){
        window.hotelPass.calls=window.hotelPass.triangles=0
        await new Promise(requestAnimationFrame)
        calls=Math.max(calls,window.hotelPass.calls)
        triangles=Math.max(triangles,window.hotelPass.triangles)
      }
      return {hotelCalls:calls,hotelTriangles:triangles}
    })
    assert.ok(peak.hotelCalls<=25&&peak.hotelTriangles<=80000)
    if(name==='far')assert.equal(peak.hotelCalls,0)
    else assert.ok(peak.hotelCalls>0)
    result[name]={calls:paired(calls),triangles:paired(tris),...peak}
  }
  await view('table',true)
  const {frames,maxGrip,maxFoot,maxSeat,sip,pull,rest}=await sample(page,15000)
  const fps=1000*frames.length/frames.reduce((a,b)=>a+b)
  console.log('15s inside',{fps,medianMs:median(frames),p95Ms:frames[Math.floor(.95*frames.length)],maxGrip,maxSeat,maxFoot,sip,pull,rest})
  const url=new URL(page.url())
  url.searchParams.set('off','menu,hotel')
  url.searchParams.delete('cam')
  await page.goto(url.href)
  await page.waitForFunction(()=>window.__SUNDAY__?.ready||window.__SUNDAY__?.error)
  assert.equal(await page.evaluate(()=>window.__SUNDAY__.features.hotel),undefined)
  for(const name of shots){
    await view(name,false)
    const {calls,tris}=await sample(page,680)
    const row=result[name]
    row.offCalls=paired(calls);row.offTriangles=paired(tris)
    row.deltaCalls=row.calls-row.offCalls;row.deltaTriangles=row.triangles-row.offTriangles
  }
  console.table(result)
  assert.ok(maxGrip<=.02&&maxFoot<.01&&maxSeat<.005&&sip&&pull&&rest,'Grip, seat, soles or animation failed')
  assert.ok(fps>=30,'Below 30 fps')
  console.log('PASS — hotel')
},settings)
