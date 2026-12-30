// Watches the live game load, download by download: node tools/live-watch.mjs https://address [phone]
import {chromium} from 'playwright-core'
import {chip} from './chip.mjs'
const free=await chip(),phone=process.argv[3]==='phone'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--use-angle=d3d11']})
const p=await(await b.newContext(phone?{viewport:{width:390,height:664},deviceScaleFactor:3,isMobile:true,hasTouch:true}:{viewport:{width:1600,height:900}})).newPage()
const t0=Date.now(),now=()=>((Date.now()-t0)/1000).toFixed(1),open=new Map(),done=[],cdp=await p.context().newCDPSession(p)
let bytes=0
await cdp.send('Network.enable');cdp.on('Network.dataReceived',e=>bytes+=e.encodedDataLength||0)
p.on('pageerror',e=>console.log(now(),'ERR',e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(now(),m.type(),m.text().slice(0,160))})
const name=u=>u.split('/').slice(3).join('/')
p.on('request',r=>open.set(r,Date.now()));p.on('requestfailed',r=>{open.delete(r);console.log(now(),'FAILED',name(r.url()),r.failure()?.errorText)})
p.on('requestfinished',r=>{done.push([Date.now()-open.get(r),name(r.url())]);open.delete(r)})
await p.goto(process.argv[2],{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.__SUNDAY__?.lobby,null,{timeout:40000});console.log(now(),'start screen',(bytes/1e6).toFixed(1),'MB')
await p.locator('#menu-play').click();console.log(now(),'Play')
for(let i=0;i<13;i++){await p.waitForTimeout(5000)
  const s=await p.evaluate(()=>({r:window.__SUNDAY__.ready,e:window.__SUNDAY__.error,w:document.querySelector('.intro-track')?.innerHTML.match(/(scaleX|width|left|translate)[^;"]*/)?.[0]}))
  console.log(now(),(bytes/1e6).toFixed(1)+' MB',done.length+' done',open.size+' open',JSON.stringify(s),[...open.keys()].slice(0,3).map(r=>name(r.url())).join(' '))
  if(s.r||s.e) break}
const twice={};for(const [,u] of done) twice[u]=(twice[u]??0)+1
console.log('fetched more than once:',Object.entries(twice).filter(e=>e[1]>1).map(e=>e.join(' x')).join(', '))
await b.close();free()
