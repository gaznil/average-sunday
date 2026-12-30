// Nothing may stand still when the player arrives, nor when the picture changes its size: node tools/arrival-check.mjs   Under a minute.
import assert from 'node:assert/strict'
import {run} from './browser.mjs'
/** Longest pause allowed, in milliseconds. The laptop shares its chip with other work, so a little room is left. */
const MOST=200
await run(async page=>{
  await page.waitForTimeout(800)
  await page.evaluate(()=>{window.made=0;const D=GPUDevice.prototype,f=D.createRenderPipeline;D.createRenderPipeline=function(d){made++;return f.call(this,d)}})
  await page.locator('#menu-play').click()
  await page.waitForFunction(()=>window.__SUNDAY__.ready||window.__SUNDAY__.error,null,{timeout:90000})
  // How long each picture stays, from the first one of the street.
  await page.evaluate(()=>{window.log=[];let last=0;const t0=performance.now(),f=now=>{if(last)log.push([Math.round(now-t0),Math.round(now-last)]);last=now;requestAnimationFrame(f)};requestAnimationFrame(f)})
  const walk=()=>page.evaluate(()=>window.__SUNDAY__.position)
  const from=await walk()
  await page.keyboard.down('w');await page.waitForTimeout(5000);await page.keyboard.up('w')
  const to=await walk(),walked=Math.hypot(to[0]-from[0],to[2]-from[2])
  const arrival=await page.evaluate(()=>{const most=log.splice(0).sort((a,b)=>b[1]-a[1]);window.made=0;return most.slice(0,3)})
  await page.evaluate(()=>{window.__SUNDAY__.scale=.75;dispatchEvent(new Event('resize'))})
  await page.waitForTimeout(2500)
  const size=await page.evaluate(()=>({made:window.made,most:log.sort((a,b)=>b[1]-a[1]).slice(0,3)}))
  console.log({'longest pauses on arrival [at, ms]':JSON.stringify(arrival),'after a change of size':JSON.stringify(size.most),'materials built again':size.made,walked:+walked.toFixed(1)})
  assert(walked>2,'could not walk right after arriving')
  assert(arrival[0][1]<=MOST,`stood still for ${arrival[0][1]} ms on arrival`)
  assert(size.made<5,`a change of size built ${size.made} materials again`)
  assert(size.most[0][1]<=MOST,`stood still for ${size.most[0][1]} ms at a change of size`)
},{off:'',time:'evening',online:'0'})
