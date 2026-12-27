import {parseArgs} from 'node:util'
import {mkdir,writeFile} from 'node:fs/promises'
import {run,read} from './browser.mjs'

const {values:v}=parseArgs({options:{seconds:{type:'string',default:'20'},scale:{type:'string',default:'0.8333'},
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
  await page.evaluate(()=>window.__SUNDAY__.walk(2,90))
  await page.waitForTimeout(2200)
  const frames=await page.evaluate(seconds=>new Promise((resolve,reject)=>{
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
      const angle=Math.atan2(x,-z)+Math.PI/2+Math.atan((Math.hypot(x,z)-17.4)*.6)
      s.walk(.2,angle*180/Math.PI)
      last=now
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }),seconds)
  if(await power()!==source)throw Error('Power changed')
  const sum=rows=>rows.reduce((n,f)=>n+f[0],0)
  const good=frames.filter(f=>f[0]<=33.4+1e-8)
  const elapsedMs=sum(frames),share=good.length/frames.length,timeShare=sum(good)/elapsedMs
  const sorted=frames.map(f=>f[0]).sort((a,b)=>a-b)
  const pct=p=>sorted[Math.ceil(sorted.length*p)-1]
  const mean=i=>frames.reduce((n,f)=>n+f[i],0)/frames.length
  const distance=frames.slice(1).reduce((n,f,i)=>n+Math.hypot(f[3]-frames[i][3],f[5]-frames[i][5]),0)
  const report={...meta,adapter,power:source,seconds,elapsedMs,frames:frames.length,share,timeShare,distance,
    viewport:page.viewportSize(),chrome:page.context().browser().version(),fps:1000*frames.length/elapsedMs,
    p50:pct(.5),p95:pct(.95),p99:pct(.99),drawCalls:mean(1),triangles:mean(2),
    pass:seconds>=20&&distance>seconds*1.4&&share>=.95&&timeShare>=.95&&/iris.*xe/i.test(adapter)}
  delete report.frameMs
  console.log(report)
  await mkdir('captures/speed',{recursive:true})
  const base='captures/speed/core-'+Date.now()
  await writeFile(base+'.json',JSON.stringify({...report,columns:['frameMs','drawCalls','triangles','x','y','z'],samples:frames}))
  await page.screenshot({path:base+'.png'})
  if(!report.pass)process.exitCode=1
},{rain:'1',scale:v.scale,time:'evening'})
