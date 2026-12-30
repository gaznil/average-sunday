// How much the view trembles on the scooter: node tools/shake-check.mjs   Rides round the ring in first person.
// Trembling is what is left of the view after taking away its own average over a quarter of a second, so steering and hills do not count.
import {run} from './browser.mjs'

await run(async page=>{
  await page.evaluate(()=>{const s=window.__SUNDAY__,{x,z}=s.game.ride.scooters[0];for(let a=0;a<6.3;a+=.3) if(s.place(x+Math.sin(a)*1.35,z+Math.cos(a)*1.35)) return})
  await page.waitForTimeout(300);await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:5000})
  if(!await page.evaluate(()=>window.__SUNDAY__.game.player.first)) await page.keyboard.press('v')
  await page.waitForTimeout(1200)
  const rows=await page.evaluate(()=>new Promise(done=>{
    const s=window.__SUNDAY__,rows=[],camera=s.game.camera,start=performance.now()
    const held=new Set(),key=(code,on)=>{if(on===held.has(code)) return;on?held.add(code):held.delete(code);window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))}
    const e=camera.rotation.clone();e.reorder('YXZ')
    function tick(now){
      const c=s.scooter,a=Math.atan2(c.z,c.x)+.42,d=Math.atan2(Math.cos(a)*14.9-c.x,Math.sin(a)*14.9-c.z)-c.yaw,off=Math.atan2(Math.sin(d),Math.cos(d))
      key('KeyW',c.v<(Math.abs(off)>.6?2.5:7.5));key('KeyD',off<-.09);key('KeyA',off>.09)
      e.setFromQuaternion(camera.quaternion,'YXZ')
      rows.push([(now-start)/1000,c.v,camera.position.y*1000,e.x*180/Math.PI,e.z*180/Math.PI])
      if(now-start>22000) return done(rows)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }))
  const tremble=i=>{
    let sum=0,n=0,most=0
    for(const [k,r] of rows.entries()){
      if(r[1]<4) continue
      const near=rows.slice(Math.max(0,k-15),k+16).filter(q=>Math.abs(q[0]-r[0])<.125)
      const off=Math.abs(r[i]-near.reduce((a,q)=>a+q[i],0)/near.length)
      sum+=off*off;n++;most=Math.max(most,off)
    }
    return `${Math.sqrt(sum/n).toFixed(3)} (most ${most.toFixed(3)})`
  }
  console.log(`riding above 4 m/s: ${rows.filter(r=>r[1]>=4).length} of ${rows.length} pictures`)
  console.log(`height ${tremble(2)} mm   nod ${tremble(3)} deg   roll ${tremble(4)} deg`)
})
