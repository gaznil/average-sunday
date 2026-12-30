// The first visit on an iPhone: empty store, slow line, one touch on Play. Then the first person who is spoken to must be heard.
// node tools/voice-check.mjs   About a minute. Chrome plays by the rule of the iPhone here: a page may sound only from inside a
// touch that has ended (touchend, click), never from `pointerdown`. A real iPhone is still the last word.
import assert from 'node:assert/strict'
import {chip} from './chip.mjs'
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
/** How late a recording comes, in milliseconds. */
const LATE=1500
const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'

function appleRule(){
  let touch=false
  Object.defineProperty(document,'fullscreenEnabled',{get:()=>false})
  for(const type of ['touchend','click','pointerup','keydown']) window.addEventListener(type,()=>{touch=true;setTimeout(()=>{touch=false})},true)
  const P=AudioContext.prototype,Base=Object.getPrototypeOf(P),free=new WeakSet()
  const state=Object.getOwnPropertyDescriptor(Base,'state').get,resume=P.resume,suspend=P.suspend
  const say=window.heard={contexts:0,started:[],refused:0}
  const hold=c=>{if(!free.has(c)) void suspend.call(c)}
  Object.defineProperty(Base,'state',{configurable:true,get(){return this instanceof AudioContext&&!free.has(this)?'suspended':state.call(this)}})
  P.resume=function(){
    if(touch) free.add(this)
    if(free.has(this)) return resume.call(this)
    say.refused++
    return new Promise(()=>{})
  }
  window.AudioContext=new Proxy(AudioContext,{construct(T,args){
    const c=new T(...args)
    say.contexts++
    if(touch) free.add(c);else hold(c)
    return c
  }})
  // Which sound is a spoken line: the file's name goes along from the answer to the sound.
  const from=new WeakMap(),array=Response.prototype.arrayBuffer,decode=Base.decodeAudioData,start=AudioBufferSourceNode.prototype.start
  Response.prototype.arrayBuffer=async function(){const b=await array.call(this);if(this.url.includes('/voice/')) from.set(b,this.url.split('/').pop());return b}
  Base.decodeAudioData=async function(b,...rest){const name=from.get(b),sound=await decode.call(this,b,...rest);if(name) from.set(sound,name);return sound}
  AudioBufferSourceNode.prototype.start=function(...a){
    const name=this.buffer&&from.get(this.buffer)
    if(name) say.started.push({name,sounds:this.context.state==='running',at:performance.now()})
    return start.apply(this,a)
  }
}

const done=await chip()
const server=await createServer({configLoader:'runner',cacheDir:'build/.vite',server:{host:'127.0.0.1',port:5182,strictPort:true,hmr:false,watch:null},logLevel:'error'})
let browser
try{
  await server.listen()
  await mkdir('captures',{recursive:true})
  browser=await chromium.launch({channel:'chrome',headless:!process.env.SHOW,args:['--enable-unsafe-webgpu','--enable-gpu','--use-angle=d3d11','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling']})
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,userAgent:iphone})
  await page.addInitScript(appleRule)
  await page.route('**/assets/voice/**',async r=>{await new Promise(f=>setTimeout(f,LATE));await r.continue()})
  await page.goto('http://127.0.0.1:5182/?online=0')
  await page.waitForFunction(()=>window.__SUNDAY__?.lobby||window.__SUNDAY__?.error,null,{timeout:100000})
  assert(!await page.evaluate(()=>window.__SUNDAY__.error),'the page reports an error')
  page.setDefaultTimeout(5000)
  await page.waitForTimeout(600)
  const hint=page.locator('#roomier'),told=await hint.count()
  if(told) await page.screenshot({path:'captures/iphone-hint.png'})
  await page.locator('#menu-play').tap()
  await page.waitForFunction(()=>window.__SUNDAY__.ready||window.__SUNDAY__.error,null,{timeout:100000})
  assert(!await page.evaluate(()=>window.__SUNDAY__.error),'the page reports an error')
  await page.waitForTimeout(700)
  const left=await hint.count()
  // Beside somebody who can be talked to.
  const beside=()=>page.evaluate(async()=>{
    const s=window.__SUNDAY__,wait=ms=>new Promise(f=>setTimeout(f,ms))
    for(const p of s.game.people.filter(p=>!p.routine.child&&!p.going)){
      for(const a of [0,2,4]) if(s.place(p.x+Math.sin(a)*1.7,p.z+Math.cos(a)*1.7,a*57.3+180)){await wait(250);if(s.features.social.near) return s.features.social.near}
    }
  })
  const who=await beside()
  assert(who,'nobody to talk to')
  const asked=await page.evaluate(()=>performance.now())
  await page.locator('#touch-actions [data-action="talk"]').tap()
  await page.waitForFunction(()=>window.heard.started.length>0,null,{timeout:12000}).catch(()=>{})
  const heard=await page.evaluate(()=>window.heard)
  console.log({who,line:(await page.evaluate(()=>window.__SUNDAY__.features.social)).line,outputs:heard.contexts,'first line after, ms':heard.started[0]&&Math.round(heard.started[0].at-asked),started:heard.started,hint:told,'hint in the street':left})
  assert(heard.started[0]?.sounds,'the first line was not heard')
  assert.equal(heard.contexts,1,'more than one sound output')
  assert.equal(told,1,'an iPhone was not told about the whole screen');assert.equal(left,0,'the hint stayed over the street')
  await page.reload()
  await page.waitForFunction(()=>window.__SUNDAY__?.lobby,null,{timeout:100000});await page.waitForTimeout(400)
  assert.equal(await hint.count(),0,'the hint came a second time')
  console.log('voice check: ok')
}finally{await browser?.close();await server.close();done()}
