// Milliseconds the graphics chip spends on each pass: node tools/gpu.mjs ["x,z,heading"] ["query" ...]    PARTS=1 also hides one material after another.
import {run} from './browser.mjs'
const [at='0,-17.4,180',...queries]=process.argv.slice(2),[x,z,h]=at.split(',').map(Number)
for(const q of queries.length?queries:['quality=high&scale=0.8333']) await run(async page=>{
  await page.evaluate(([x,z,h])=>window.__SUNDAY__.place(x,z,h),[x,z,h]);await page.waitForTimeout(1200)
  const out=await page.evaluate(async()=>{
    const {renderer}=window.__SUNDAY__.game,b=renderer.backend,sums={},frames=[]
    for(let i=0;i<40;i++){
      await new Promise(r=>requestAnimationFrame(r))
      await renderer.resolveTimestampsAsync('render')
      const pool=b.timestampQueryPool?.render
      if(!pool) return {none:true}
      frames.push(renderer.info.render.timestamp)
      for(const [uid,ms] of pool.timestamps??[]){const k=uid.replace(/:f\d+/,'').replace(/^r:\d+:/,'');(sums[k]??=[]).push(ms)}
    }
    return {sums,frames,names:Object.keys(sums).slice(0,20)}
  })
  if(out.none) return console.log('no timing on this chip')
  if(process.env.PARTS){
    const parts=await page.evaluate(async()=>{
      const g=window.__SUNDAY__.game,{renderer}=g,b=renderer.backend,scene=g.person.root.parent,by={}
      scene.traverse(o=>{if(!o.isMesh) return;const m=(Array.isArray(o.material)?o.material[0]:o.material);
        (by[(o.isSkinnedMesh?'people ':'')+(m.name||m.type)]??=[]).push(o)})
      const measure=async n=>{const all=[];for(let i=0;i<n;i++){await new Promise(r=>requestAnimationFrame(r));await renderer.resolveTimestampsAsync('render')
        const best={};for(const [uid,ms] of b.timestampQueryPool.render.timestamps) best[uid]=ms;all.push(Math.max(...Object.values(best)))}
        return all.sort((a,b)=>a-b)[n>>1]}
      const out=[]
      for(const [k,list] of Object.entries(by)){
        const a=await measure(5),was=list.map(o=>o.layers.mask);list.forEach(o=>o.layers.mask=0);await measure(1)
        const c=await measure(5);list.forEach((o,i)=>o.layers.mask=was[i]);await measure(1);const d=await measure(5)
        out.push([k,(a+d)/2-c,list.length])}
      return out})
    for(const [k,ms,n] of parts.sort((a,b)=>b[1]-a[1]).slice(0,24)) console.log('  ',ms.toFixed(2).padStart(6),'ms',k,'('+n+')')
  }
  const mid=l=>[...l].sort((a,b)=>a-b)[l.length>>1]
  console.log(q,'all passes, middle',mid(out.frames).toFixed(1),'ms, highest',Math.max(...out.frames).toFixed(1))
  for(const [k,l] of Object.entries(out.sums).sort((a,b)=>mid(b[1])-mid(a[1])).slice(0,14)) console.log('  ',k.slice(0,60).padEnd(62),'n',l.length,'middle',mid(l).toFixed(2))
},{gpu:1,...Object.fromEntries(new URLSearchParams(q))})
