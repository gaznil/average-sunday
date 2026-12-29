// Nobody may arrive inside somebody else: node tools/online/arrive.mjs http://address [visitors] [late]   late: the server's words reach everybody 5 seconds after arriving, and all want the same place.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {chip} from '../chip.mjs'
const free=await chip(),n=Number(process.argv[3])||3,late=process.argv[4]==='late'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--use-angle=d3d11','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-background-timer-throttling']})
try{
  const all=[]
  for(let i=0;i<n;i++){
    const page=await(await browser.newContext({viewport:{width:320,height:200}})).newPage()
    if(late) await page.addInitScript(()=>{
      // The 40 shuffled places back in one order, so that all choose the same, and a slow line.
      const d=Object.getOwnPropertyDescriptor(WebSocket.prototype,'onmessage')
      Object.defineProperty(WebSocket.prototype,'onmessage',{set(f){d.set.call(this,e=>setTimeout(()=>f(e),5000))}})
      const unshift=Array.prototype.unshift
      Array.prototype.unshift=function(...a){if(a.length===40&&Array.isArray(a[0]))a.sort((p,q)=>p[1]-q[1]||p[0]-q[0]);return unshift.apply(this,a)}
    })
    page.on('pageerror',e=>console.log(i,e.message))
    await page.goto(process.argv[2]+'?light=2&scale=.6',{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.__SUNDAY__?.lobby,null,{timeout:40000})
    await page.locator('#menu-play').evaluate(b=>b.click())
    await page.waitForFunction(()=>window.__SUNDAY__.features?.menu?.mode==='fly'&&window.__SUNDAY__.features.menu.introDone&&window.__SUNDAY__.ready,null,{timeout:60000,polling:10})
    const at=await page.evaluate(()=>({p:window.__SUNDAY__.position,known:window.__SUNDAY__.online.others.length,state:window.__SUNDAY__.online.state}))
    await page.waitForFunction(()=>window.__SUNDAY__.features.menu.mode==='play',null,{timeout:15000})
    if(late) await page.waitForTimeout(6500)
    const p=await page.evaluate(()=>window.__SUNDAY__.position)
    // A few pictures a second are enough for those who are there already; the next one needs the chip.
    await page.evaluate(()=>{const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>setTimeout(()=>r(f),500)})
    all.push([p[0],p[2]]);console.log(i,'arrives at',at.p[0].toFixed(1),at.p[2].toFixed(1),'stands at',p[0].toFixed(1),p[2].toFixed(1),'knew',at.known,at.state)
  }
  let least=9
  for(let i=0;i<n;i++)for(let k=0;k<i;k++)least=Math.min(least,Math.hypot(all[i][0]-all[k][0],all[i][1]-all[k][1]))
  console.log('nearest two:',least.toFixed(2),'m');assert(least>.8,'two arrived inside each other')
}finally{await browser.close();free()}
