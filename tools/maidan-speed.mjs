// Pictures a second and milliseconds on the graphics chip at the junction, on the way to the maidan and beside the tree:
// node tools/maidan-speed.mjs ["time=evening&quality=high"] ["x,z,heading" ...]     UNCAP=1 shows what is left over 60.
import {run} from './browser.mjs'
const [q='time=evening&quality=high',...given]=process.argv.slice(2)
const spots=given.length?given:['0,-17.4,180','-40,-14,-60','-230,-118,-90','-305,-92,-170','-309,-50,-170']
await run(async page=>{
  await page.waitForTimeout(2500)
  for(const at of spots){
    const [x,z,h]=at.split(',').map(Number)
    const ok=await page.evaluate(([x,z,h])=>window.__SUNDAY__.place(x,z,h),[x,z,h])
    if(ok===false||ok===null){console.log(at.padEnd(18),'cannot be reached');continue}
    await page.waitForFunction(()=>!window.__SUNDAY__.features?.maidan||window.__SUNDAY__.features.maidan.settled!==false,null,{timeout:40000})
    await page.waitForTimeout(3500)
    const r=await page.evaluate(()=>new Promise(done=>{const t=[],s=window.__SUNDAY__;let last=performance.now();const from=last
      const tick=n=>{t.push(n-last);last=n;n-from<4000?requestAnimationFrame(tick):done({fps:t.length/((n-from)/1000),slow:t.sort((a,b)=>a-b)[Math.floor(t.length*.95)],draws:s.drawCalls,tris:s.triangles})};requestAnimationFrame(tick)}))
    const gpu=await page.evaluate(async()=>{const {renderer}=window.__SUNDAY__.game,all=[]
      for(let i=0;i<24;i++){await new Promise(r=>requestAnimationFrame(r));await renderer.resolveTimestampsAsync('render');all.push(renderer.info.render.timestamp)}
      return all.sort((a,b)=>a-b)[12]}).catch(()=>NaN)
    console.log(at.padEnd(18),`${r.fps.toFixed(1)} fps  95% under ${r.slow.toFixed(1)} ms  ${r.draws} draws  ${r.tris} triangles  gpu ${gpu?.toFixed?.(1)} ms`)
  }
},{scale:'0.8333',rain:'0',...Object.fromEntries(new URLSearchParams(q))})
