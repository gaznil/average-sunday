// How smoothly the start menu runs on this laptop's own chip, in three sizes: node tools/menu-speed.mjs   Half a minute.
import {run} from './browser.mjs'
await run(async page=>{
  await page.waitForFunction(()=>window.__SUNDAY__.features.menu.introDone)
  await page.waitForTimeout(6000)// The street's files come in quietly first.
  for(const [w,h] of [[1920,1080],[1366,768],[844,390]]){
    await page.setViewportSize({width:w,height:h});await page.waitForTimeout(700)
    const t=await page.evaluate(()=>new Promise(done=>{const all=[];let last=performance.now();const next=now=>{all.push(now-last);last=now;all.length<240?requestAnimationFrame(next):done(all.slice(5).sort((a,b)=>a-b))};requestAnimationFrame(next)}))
    const at=k=>t[Math.floor(t.length*k)].toFixed(1)
    console.log(`${w}x${h}: middle ${at(.5)} ms, slowest twentieth ${at(.95)} ms, worst ${t.at(-1).toFixed(0)} ms, ${(1000/(t.reduce((a,b)=>a+b)/t.length)).toFixed(0)} pictures a second`)
  }
},{off:''})
