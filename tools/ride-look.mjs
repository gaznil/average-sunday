// node tools/ride-look.mjs [folder] [address options...]   Rides like a player and saves what is seen: captures/ride/<folder>/*.png, plus ride.webm with FILM=1.
import {mkdir,writeFile} from 'node:fs/promises'
import {run} from './browser.mjs'
const [name='now',...more]=process.argv.slice(2),to='captures/ride/'+name
await mkdir(to,{recursive:true})
await run(async page=>{
  const shot=n=>page.screenshot({path:`${to}/${n}.png`})
  await page.evaluate(()=>{const s=window.__SUNDAY__,{x,z}=s.game.ride.scooters[0];for(let a=0;a<6.3;a+=.3) if(s.place(x+Math.sin(a)*1.6,z+Math.cos(a)*1.6)) return})
  await page.waitForTimeout(400);await shot('0-parked')
  await page.keyboard.press('e');await page.waitForTimeout(480);await shot('1-getting-on')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:5000})
  await page.waitForTimeout(600);await shot('2-seat')
  // The pilot keeps to the ring, then leaves on the left side of a straight road.
  await page.evaluate(film=>{
    const s=window.__SUNDAY__,held=new Set(),key=(code,on)=>{if(on===held.has(code))return;on?held.add(code):held.delete(code);window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))}
    const p=window.__PILOT__={top:0,lean:0,t0:performance.now(),stop:false,ms:[]}
    if(film){const rec=new MediaRecorder(document.querySelector('canvas').captureStream(60),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:16e6});p.chunks=[];rec.ondataavailable=e=>p.chunks.push(e.data);rec.start();p.rec=rec}
    // Out along a lane that traffic uses in the same direction.
    const route=s.game.traffic.vehicles.map(v=>v.route).sort((a,b)=>b.length-a.length)[0];let k=null
    const tick=()=>{
      if(p.stop){for(const c of [...held])key(c,false);return}
      requestAnimationFrame(tick)
      const m=s.game.ride.mine;if(!m)return
      p.ms.push(s.frameMs);p.top=Math.max(p.top,m.v);p.lean=Math.max(p.lean,Math.abs(m.lean))
      if(k===null||performance.now()-p.t0<4000){let best=1e9;for(let i=0;i<route.length;i++){const d=Math.hypot(route.x[i]-m.x,route.z[i]-m.z);if(d<best){best=d;k=i}}}
      while(k<route.length-1&&Math.hypot(route.x[k]-m.x,route.z[k]-m.z)<3.5+m.v*.4)k++
      // Somebody slower in front: pass on the right, as everybody does here.
      const fx=Math.sin(m.yaw),fz=Math.cos(m.yaw),slow=s.game.traffic.vehicles.some(v=>{const a=(v.x-m.x)*fx+(v.z-m.z)*fz,b=Math.abs((v.x-m.x)*fz-(v.z-m.z)*fx);return a>-2.5&&a<9+m.v&&b<2.6&&v.v<m.v+2&&Math.cos(v.yaw-m.yaw)>.7})
      p.out=(p.out??0)+((slow?1.75:0)-(p.out??0))*.04
      const d=Math.atan2(route.x[k]-fz*p.out-m.x,route.z[k]+fx*p.out-m.z)-m.yaw,off=Math.atan2(Math.sin(d),Math.cos(d))
      key('KeyW',m.v<(Math.abs(off)>.5?3.5:Math.abs(off)>.2?9:30));key('KeyD',off<-.05);key('KeyA',off>.05)
    }
    tick()
  },!!process.env.FILM)
  for(let i=0;i<(process.env.FILM?12:8);i++){await page.waitForTimeout(i<2?1200:1500);if(!process.env.FILM) await shot('3-ride-'+i)}
  await page.keyboard.press('v');await page.waitForTimeout(700);await shot('4-behind')
  await page.waitForTimeout(900);await shot('5-behind')
  const r=await page.evaluate(async()=>{const p=window.__PILOT__;p.stop=true;const ms=p.ms.sort((a,b)=>a-b);let film=''
    if(p.rec){await new Promise(r=>{p.rec.onstop=r;p.rec.stop()});const b=new Uint8Array(await new Blob(p.chunks).arrayBuffer());for(let i=0;i<b.length;i+=32768)film+=String.fromCharCode(...b.subarray(i,i+32768));film=btoa(film)}
    return {kmh:p.top*3.6,lean:p.lean*57.3,p50:ms[ms.length>>1],p95:ms[ms.length*.95|0],draws:window.__SUNDAY__.drawCalls,film}})
  if(r.film) await writeFile(to+'/ride.webm',Buffer.from(r.film,'base64'))
  delete r.film;console.log(r)
},{time:'evening',scale:'0.8333',...Object.fromEntries(new URLSearchParams(more.join('&')))})
