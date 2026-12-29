import {run} from './tools/browser.mjs';
await run(async page=>{
 console.log(await page.evaluate(()=>new Promise(done=>{
  const a=[],s=window.__SUNDAY__;let prev=performance.now(),start=prev;
  function tick(t){a.push(t-prev);prev=t;if(t-start<5000) requestAnimationFrame(tick);else done({median:a.sort((a,b)=>a-b)[a.length>>1],mean:a.reduce((x,y)=>x+y)/a.length,frame:s.frameMs,triangles:s.triangles,draws:s.drawCalls,error:s.error})}
  setTimeout(()=>{start=prev=performance.now();requestAnimationFrame(tick)},1800)
 })));
},{online:0,time:'overcast',rain:0,quality:'high'});
