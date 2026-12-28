// Uneven frames as a player gets them: node tools/lag.mjs [seconds, 40] [query, e.g. "quality=high&rain=0"]
// Rides round the ring with the game's own automatic settings and lists every slow frame with what changed just before.
import {run} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'

const seconds=Number(process.argv[2])||40,options=Object.fromEntries(new URLSearchParams(process.argv[3]??''))
await run(async page=>{
  const mains=await page.evaluate(async()=>(await navigator.getBattery()).charging)
  await page.evaluate(()=>{const s=window.__SUNDAY__,{x,z}=s.game.ride.scooters[0];for(let a=0;a<6.3;a+=.3) if(s.place(x+Math.sin(a)*1.35,z+Math.cos(a)*1.35)) return})
  await page.waitForTimeout(300);await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:5000})
  await page.waitForTimeout(1500)
  const out=await page.evaluate(seconds=>new Promise(done=>{
    const s=window.__SUNDAY__,rows=[],long=[]
    new PerformanceObserver(l=>{for(const e of l.getEntries()) long.push([e.startTime,e.duration])}).observe({entryTypes:['longtask']})
    const held=new Set(),key=(code,on)=>{if(on===held.has(code)) return;on?held.add(code):held.delete(code);window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))}
    let last=0,moved=0,back=0,busy=0
    const start=performance.now()
    function tick(now){
      if(last) rows.push([now-start,now-last,s.scale,document.querySelector('#settings [data-quality][aria-checked=true]')?.textContent??'',s.drawCalls,s.triangles,s.position[0],s.position[2],busy])
      last=now
      const c=s.scooter,t=performance.now(),a=Math.atan2(c.z,c.x)+.42,d=Math.atan2(Math.cos(a)*14.9-c.x,Math.sin(a)*14.9-c.z)-c.yaw,off=Math.atan2(Math.sin(d),Math.cos(d))
      if(!moved||Math.abs(c.v)>.4) moved=t
      if(t-moved>4000){back=t+1200;moved=t+1200}
      const b=t<back
      key('KeyS',b);key('KeyW',!b&&c.v<(Math.abs(off)>.6?2.5:6.8));key('KeyD',Math.abs(off)>.09&&(off<0)!==b);key('KeyA',Math.abs(off)>.09&&(off>0)!==b)
      if(now-start>seconds*1000) return done({rows,long:long.map(([a,b])=>[a-start,b])})
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }),seconds)
  const busy=await page.evaluate(()=>window.__SUNDAY__.busy??0)
  const ms=out.rows.map(r=>r[1]).sort((a,b)=>a-b),at=p=>ms[Math.min(ms.length-1,Math.floor(ms.length*p))].toFixed(1)
  const slow=out.rows.filter(r=>r[1]>34)
  console.log(`${mains?'mains':'BATTERY'}  ${(1000*ms.length/ms.reduce((a,b)=>a+b,0)).toFixed(1)} fps  p50 ${at(.5)}  p95 ${at(.95)}  p99 ${at(.99)}  worst ${at(1)}  frames over 34 ms: ${slow.length} of ${ms.length}  script ${busy.toFixed(1)} ms a frame`)
  let before=out.rows[0]
  const changes=[]
  for(const r of out.rows){if(r[2]!==before[2]||r[3]!==before[3]) changes.push(`${(r[0]/1000).toFixed(1)}s scale ${before[2].toFixed(2)}>${r[2].toFixed(2)} ${r[3]}`);before=r}
  console.log('size changes:',changes.join(' | ')||'none')
  console.log('slow:',slow.slice(0,40).map(r=>`${(r[0]/1000).toFixed(1)}s ${Math.round(r[1])}ms`).join('  '))
  console.log('long tasks:',out.long.length,out.long.slice(0,30).map(([t,d])=>`${(t/1000).toFixed(1)}s ${Math.round(d)}ms`).join('  '))
  console.log('draw calls',Math.round(out.rows.reduce((n,r)=>n+r[4],0)/out.rows.length),'triangles',Math.round(out.rows.reduce((n,r)=>n+r[5],0)/out.rows.length))
  await mkdir('captures/speed',{recursive:true});await writeFile(`captures/speed/lag-${Date.now()}.json`,JSON.stringify(out))
},options)
