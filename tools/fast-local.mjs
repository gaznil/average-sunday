// Production payload, followed by the same lap as measure.mjs on a throttled touch phone.
import {run} from './browser.mjs'
import {build,preview} from 'vite'
import assert from 'node:assert/strict'
import {rm} from 'node:fs/promises'
const outDir='build/weight-dist'
const device={viewport:{width:844,height:390},deviceScaleFactor:3,hasTouch:true,isMobile:true}
const visit=(page,menu=false)=>page.evaluate(menu=>{
  const bytes={}
  for(const e of [...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')]){
    if(menu&&e.startTime>=window.kite)continue
    const key=e.name.split('/').at(-1).split('?')[0]
    bytes[key]=(bytes[key]||0)+(e.transferSize?e.encodedBodySize:0)
  }
  return {total:Object.values(bytes).reduce((a,b)=>a+b,0),bytes}
},menu)
let cdp
try{
if(!process.env.REUSE) await build({configLoader:'runner',build:{outDir},logLevel:'error'})
await run(async page=>{
  const menu=await visit(page,true)
  console.log('menu',menu.total,Object.entries(menu.bytes).filter(([,v])=>v>100000))
  await page.locator('#menu-play').click()
  await page.waitForFunction(()=>window.__SUNDAY__.ready,null,{timeout:40000})
  const street=await visit(page)
  console.log('street',street.total,Object.entries(street.bytes).filter(([,v])=>v>100000))
  if(process.env.SHOTS){
    for(const spot of ['circle-2022','tree-road']){
      await page.evaluate(p=>window.__SUNDAY__.setCamera(p),spot)
      await page.waitForTimeout(450)
      await page.screenshot({path:'build/'+process.env.SHOTS+spot+'.jpg',scale:'css'})
    }
    await page.evaluate(()=>window.__SUNDAY__.setCamera(null))
  }
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
  const v={ride:true},seconds=8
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

  console.log('frame ms, calls, triangles', [0,1,2].map(i=>{
    const sorted=frames.map(f=>f[i]).sort((a,b)=>a-b)
    return [.5,.95].map(q=>sorted[Math.floor(sorted.length*q)])
  }),frames.length,await page.evaluate(()=>window.__SUNDAY__.resolution))
  assert(menu.total<=1600000 && street.total<=9000000)
},{off:'',online:'0',light:'1'},{
  device,before:async page=>{cdp=await page.context().newCDPSession(page);await page.addInitScript(()=>{
    performance.setResourceTimingBufferSize(2000)
    let state
    Object.defineProperty(window,'__SUNDAY__',{get:()=>state,set:s=>{
      state=s
      let lobby=false
      Object.defineProperty(s,'lobby',{get:()=>lobby,set:v=>{lobby=v;if(v)window.kite=performance.now()}})
    }})
  })},
  preview:()=>preview({configLoader:'runner',build:{outDir},preview:{port:5182,host:'127.0.0.1',strictPort:true,headers:{'Cache-Control':'public,max-age=86400'}},logLevel:'error'})
})
}finally{await rm(outDir,{recursive:true,force:true})}
