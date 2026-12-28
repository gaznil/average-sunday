// node tools/measure.mjs [--seconds 60] [--ride] [--with "blur=0"]     Laps round the island on foot, or on a scooter. The final 60 s run needs mains power.
import {parseArgs} from 'node:util'
import {mkdir,writeFile} from 'node:fs/promises'
import {run,read} from './browser.mjs'

const {values:v}=parseArgs({options:{seconds:{type:'string',default:'20'},scale:{type:'string',default:'0.8333'},ride:{type:'boolean'},with:{type:'string',default:''},
  'allow-battery':{type:'boolean'}}})
const seconds=Number(v.seconds)
if(!(seconds>0&&seconds<=60)) throw Error('Invalid duration')
await run(async page=>{
  const power=()=>page.evaluate(async()=> (await navigator.getBattery()).charging?'mains':'battery')
  const adapter=await page.evaluate(()=>{
    const gl=document.createElement('canvas').getContext('webgl2')
    const ext=gl?.getExtension('WEBGL_debug_renderer_info')
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
  })
  const meta=await read(page)
  const source=await power()
  if(seconds===60&&source==='battery'&&!v['allow-battery'])throw Error('Final requires mains')
  if(!meta.renderer||!adapter||/swiftshader|llvmpipe|softpipe|software|basic render|warp|lavapipe|fallback/i.test(meta.renderer+' '+adapter))
    throw Error('Hardware unverified')
  if(v.ride){
    await page.evaluate(()=>{
      const s=window.__SUNDAY__,{x,z}=s.game.ride.scooters[0]
      for(let a=0;a<6.3;a+=.3) if(s.place(x+Math.sin(a)*1.35,z+Math.cos(a)*1.35)) return
    })
    await page.waitForTimeout(300)
    await page.keyboard.press('e')
    await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:4000})
  }else await page.evaluate(()=>window.__SUNDAY__.walk(2,90))
  await page.waitForTimeout(2200)
  const frames=await page.evaluate(({seconds,ride})=>new Promise((resolve,reject)=>{
    const samples=[],s=window.__SUNDAY__
    const hidden=()=>reject(Error('Visibility changed'))
    document.addEventListener('visibilitychange',hidden,{once:true})
    let start,last,slow=0
    function tick(now){
      if(document.hidden)return hidden()
      start??=now
      const [x,y,z]=s.position
      if(last!==undefined){
        slow=now-last>500?slow+1:0
        if(slow>=3||!s.drawCalls||!s.triangles)return reject(Error('Stall or missing counters'))
        samples.push([now-last,s.drawCalls,s.triangles,x,y,z])
      }
      if(now-start>=1000*seconds)return resolve(samples)
      if(ride) steer(s.scooter)
      else walk(x,z)
      last=now
      requestAnimationFrame(tick)
    }
    const walk=(x,z)=>{
      const angle=Math.atan2(x,-z)+Math.PI/2+Math.atan((Math.hypot(x,z)-12.4)*.6)
      s.walk(.2,angle*180/Math.PI)
    }
    // The same keys a player presses: round the ring at about 25 km/h, backing off when something stands in the way.
    const held=new Set(),key=(code,on)=>{
      if(on===held.has(code)) return
      on?held.add(code):held.delete(code)
      window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
    }
    let moved=0,back=0
    const steer=c=>{
      const t=performance.now(),a=Math.atan2(c.z,c.x)+.42
      const d=Math.atan2(Math.cos(a)*14.9-c.x,Math.sin(a)*14.9-c.z)-c.yaw,off=Math.atan2(Math.sin(d),Math.cos(d))
      if(!moved||Math.abs(c.v)>.4) moved=t
      if(t-moved>4000){back=t+1200;moved=t+1200}
      const backing=t<back
      key('KeyS',backing)
      key('KeyW',!backing&&c.v<(Math.abs(off)>.6?2.5:6.8))
      key('KeyD',Math.abs(off)>.09&&(off<0)!==backing)
      key('KeyA',Math.abs(off)>.09&&(off>0)!==backing)
    }
    requestAnimationFrame(tick)
  }),{seconds,ride:!!v.ride})
  if(await power()!==source)throw Error('Power changed')
  const sum=rows=>rows.reduce((n,f)=>n+f[0],0)
  // In time means within two refreshes of a 60 Hz screen: 33.3 ms, plus the few tenths by which the browser's clock wanders.
  const good=frames.filter(f=>f[0]<=34)
  const elapsedMs=sum(frames),share=good.length/frames.length,timeShare=sum(good)/elapsedMs
  let elapsed=0
  const afterWarmup=frames.filter(([ms])=>(elapsed+=ms)>10000)
  const sorted=frames.map(f=>f[0]).sort((a,b)=>a-b)
  const pct=p=>sorted[Math.ceil(sorted.length*p)-1]
  const mean=i=>frames.reduce((n,f)=>n+f[i],0)/frames.length
  const distance=frames.slice(1).reduce((n,f,i)=>n+Math.hypot(f[3]-frames[i][3],f[5]-frames[i][5]),0)
  const report={...meta,riding:!!v.ride,adapter,power:source,seconds,elapsedMs,frames:frames.length,share,timeShare,distance,
    viewport:page.viewportSize(),chrome:page.context().browser().version(),fps:1000*frames.length/elapsedMs,
    p50:pct(.5),p95:pct(.95),p99:pct(.99),drawCalls:mean(1),triangles:mean(2),
    framesAfter10s:afterWarmup.length,over34After10s:afterWarmup.filter(([ms])=>ms>34).length,
    pass:seconds>=20&&distance>seconds*1.4&&share>=.95&&timeShare>=.95&&/iris.*xe/i.test(adapter)}
  delete report.frameMs
  console.log(report)
  await mkdir('captures/speed',{recursive:true})
  const base='captures/speed/core-'+Date.now()
  await writeFile(base+'.json',JSON.stringify({...report,columns:['frameMs','drawCalls','triangles','x','y','z'],samples:frames}))
  await page.screenshot({path:base+'.png'})
  if(!report.pass)process.exitCode=1
},{rain:'1',scale:v.scale,time:'evening',...Object.fromEntries(new URLSearchParams(v.with))})
