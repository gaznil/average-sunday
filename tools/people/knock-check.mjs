// Knocking somebody over: he sees it coming, falls, lies, gets up and reacts in his own way. Children are never hit.
// node tools/people/knock-check.mjs [scooter|car|child]   Pictures side by side: captures/knock-<name>.jpg
import assert from 'node:assert/strict'
import {run} from '../browser.mjs'

const only=process.argv[2]
await run(async page=>{
  const sheets={}
  await page.evaluate(async()=>{
    const s=window.__SUNDAY__,{routes}=await import('/src/world/traffic/routes.ts')
    window.lane=routes.map(r=>{for(let i=30;i<r.x.length-60;i++){
      const a=Math.atan2(r.x[i+1]-r.x[i],r.z[i+1]-r.z[i]),b=Math.atan2(r.x[i+50]-r.x[i+49],r.z[i+50]-r.z[i+49])
      if(Math.abs(a-b)<.03&&Math.hypot(r.x[i]-r.x[i+50],r.z[i]-r.z[i+50])>14&&Math.hypot(r.x[i],r.z[i])<95&&Math.hypot(r.x[i+50],r.z[i+50])<95) return {x:r.x[i],z:r.z[i],yaw:a}
    }}).find(Boolean)
    s.game.player.first=false;s.game.ride.first=false
    /** Somebody stands this far down the lane, looking away. */
    window.stand=(index,far)=>{
      const p=s.game.people[index],{x,z,yaw}=window.lane,spot=[x+Math.sin(yaw)*far+.12,z+Math.cos(yaw)*far]
      Object.assign(p,{x:spot[0],z:spot[1],y:0,length:0,stepX:0,stepZ:0,yaw:yaw+2.2,routine:{...p.routine,spot,stepLimit:0,crossing:false}})
      return p.routine.id
    }
    /** From the side of the road. */
    const cam=s.game.camera,last=cam.updateMatrixWorld
    cam.updateMatrixWorld=function(...a){
      if(window.beside){const {x,z,yaw}=window.lane,f=window.beside,sx=Math.cos(yaw),sz=-Math.sin(yaw)
        this.position.set(x+Math.sin(yaw)*f-sx*4.6,1.5,z+Math.cos(yaw)*f-sz*4.6);this.lookAt(x+Math.sin(yaw)*f,.75,z+Math.cos(yaw)*f)
        if(this.fov!==46){this.fov=46;this.updateProjectionMatrix()}}
      last.apply(this,a)
    }
    window.clearLane=keep=>s.game.traffic.vehicles.forEach(v=>{if(v!==keep) Object.assign(v,{x:400+v.id*16,z:0,parked:true,left:undefined})})
  })
  const film=async(name,times)=>{
    const shots=[];let t=0
    for(const at of times){
      await page.waitForTimeout(Math.max(0,at-t));t=at
      const before=Date.now()
      shots.push((await page.screenshot({type:'jpeg',quality:80,clip:{x:480,y:180,width:960,height:800}})).toString('base64'));t+=Date.now()-before
    }
    sheets[name]=shots
  }
  const social=()=>page.evaluate(()=>window.__SUNDAY__.features.social)
  const fast=(where,v)=>page.evaluate(([where,v])=>{
    const g=window.__SUNDAY__.game,s=where==='scooter'?g.ride.mine:g.traffic.vehicles[window.__SUNDAY__.features.social.vehicle].wheels
    Object.assign(s,{...window.lane,v});s.body.setTranslation({x:s.x,y:s.y+.8,z:s.z})
  },[where,v])
  const hit=async(who,label)=>{
    const from=await page.evaluate(([i,on])=>{
      const g=window.__SUNDAY__.game,p=g.people[i],s=on==='scooter'?g.ride.mine:g.traffic.vehicles[window.__SUNDAY__.features.social.vehicle].wheels
      // How far his hips are ever inside the vehicle after the first contact.
      window.under=0
      const look=()=>{
        if(p.gesture.fall>.2){const dx=p.x-s.x,dz=p.z-s.z,half=s.shape?.half??{x:.36,z:.9}
          if(Math.abs(dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw))<half.x) window.under=Math.max(window.under,half.z-Math.abs(dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw)))}
        requestAnimationFrame(look)}
      look()
      return [p.x,p.z]
    },[who,label])
    await page.keyboard.down('w')
    // The key stays down for a moment longer, as with somebody who does not notice.
    try{await page.waitForFunction(()=>window.__SUNDAY__.features.social.knocked.some(k=>k[1]==='down'),null,{timeout:5000,polling:30})}
    catch{assert.fail(label+': nobody was hit '+JSON.stringify([await social(),await page.evaluate(i=>{const g=window.__SUNDAY__.game,p=g.people[i],v=g.traffic.vehicles[window.__SUNDAY__.features.social.vehicle];return {held:g.ride.held,lane:window.lane,p:[p.x,p.y,p.z],v:v&&[v.x,v.y,v.z,v.v]}},who)]))}
    finally{await page.keyboard.up('w')}
    return from
  }
  if(!only||only==='scooter'||only==='child'){
    await page.evaluate(()=>{const g=window.__SUNDAY__.game,s=g.ride.scooters[0];for(let i=0;i<20;i++) if(window.__SUNDAY__.place(s.x+Math.sin(i)*1.2,s.z+Math.cos(i)*1.2,0)) break})
    await page.waitForTimeout(300);await page.keyboard.press('e')
    await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:5000})
    await page.evaluate(()=>window.clearLane())
  }
  if(!only||only==='child'){
    const child=await page.evaluate(()=>{const i=window.__SUNDAY__.game.people.findIndex(p=>p.routine.child);window.stand(i,9);return i})
    await fast('scooter',6);await page.keyboard.down('w');await page.waitForTimeout(2500);await page.keyboard.up('w')
    const [gap,held,went,far]=await page.evaluate(i=>{const g=window.__SUNDAY__.game,p=g.people[i],s=g.ride.mine;return [Math.hypot(p.x-s.x,p.z-s.z),g.ride.held,Math.hypot(s.x-window.lane.x,s.z-window.lane.z),Math.hypot(p.x-window.lane.x,p.z-window.lane.z)]},child)
    assert.equal((await social()).knocked.length,0);assert(gap>.9,'the scooter touches the child')
    await page.evaluate(i=>Object.assign(window.__SUNDAY__.game.people[i],{x:300,z:300}),child)
    console.log('child: stopped',gap.toFixed(2),'m before, held by',held,'rode',went.toFixed(1),'child at',far.toFixed(1))
  }
  if(!only||only==='scooter'){
    await page.evaluate(()=>{window.stand(3,8);window.beside=9.4});await fast('scooter',7)
    const from=await hit(3,'scooter')
    await film('scooter',[0,130,300,550,900,1500,2200,2700,3300,4200,5200,6200])
    const {x,z,seen}=await page.evaluate(()=>{const p=window.__SUNDAY__.game.people[3];return {x:p.x,z:p.z,seen:window.__SUNDAY__.features.social}})
    console.log('scooter: thrown and moved',Math.hypot(x-from[0],z-from[1]).toFixed(1),'m, then',seen.phase,'"'+(seen.line??'')+'"')
    assert.notEqual(seen.phase,'free','he takes it without a word')
    assert(await page.evaluate(()=>window.under)<.1,'the scooter rides over him')
  }
  if(!only||only==='car'){
    if(await page.evaluate(()=>window.__SUNDAY__.phase==='riding')){
      await page.evaluate(()=>{window.beside=0});await page.keyboard.press('e')
      await page.waitForFunction(()=>window.__SUNDAY__.phase==='foot',null,{timeout:6000})
    }
    const got=await page.evaluate(()=>{
      const s=window.__SUNDAY__,v=s.game.traffic.vehicles.find(v=>v.kind==='car'),{x,z,yaw}=window.lane
      Object.assign(v,{x,z,yaw,y:0,v:0,parked:true,occupied:false,left:undefined});window.clearLane(v)
      const side=v.model.drive.half.x+.75,door=v.model.door
      return new Promise(done=>setTimeout(()=>done([1,-1].some(k=>s.place(x+Math.sin(yaw)*door+Math.cos(yaw)*side*k,z+Math.cos(yaw)*door-Math.sin(yaw)*side*k,0))),300))
    })
    assert(got,'no room beside the car')
    await page.waitForFunction(()=>window.__SUNDAY__.features.social.offer!=null,null,{timeout:4000});await page.keyboard.press('e')
    await page.waitForFunction(()=>window.__SUNDAY__.features.social.vehicle!=null,null,{timeout:6000})
    await page.evaluate(()=>{window.stand(9,9.5);window.beside=11.5});await fast('car',8)
    const from=await hit(9,'car')
    await film('car',[0,130,300,550,900,1500,2200,2700,3300,4200,5200,6200])
    const {x,z,seen}=await page.evaluate(()=>{const p=window.__SUNDAY__.game.people[9];return {x:p.x,z:p.z,seen:window.__SUNDAY__.features.social}})
    console.log('car: thrown and moved',Math.hypot(x-from[0],z-from[1]).toFixed(1),'m, then',seen.phase)
    assert.notEqual(seen.phase,'free')
    assert(await page.evaluate(()=>window.under)<.1,'the car drives over him')
  }
  await page.goto('about:blank')
  for(const [name,shots] of Object.entries(sheets)){
    await page.setViewportSize({width:1680,height:Math.ceil(shots.length/4)*350})
    await page.setContent('<body style="margin:0;font-size:0">'+shots.map(s=>`<img width=420 src="data:image/jpeg;base64,${s}">`).join(''))
    await page.screenshot({path:`captures/knock-${name}.jpg`,type:'jpeg',quality:85})
  }
},{online:0})
console.log('knock passed')
