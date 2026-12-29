// Two real navigations, sharing only the browser cache. Run separately from the ride.
import {run} from './browser.mjs'
import {build,preview} from 'vite'
import assert from 'node:assert/strict'
import {readFile,rm} from 'node:fs/promises'
const outDir='build/cache-check'
const device={viewport:{width:844,height:390},deviceScaleFactor:3,hasTouch:true,isMobile:true}
async function serve(){
  const headers=await readFile(outDir+'/_headers','utf8')
  const policy=headers.match(/\/assets\/\*\s+Cache-Control: ([^\r\n]+)/)?.[1]
  assert(policy?.includes('immutable')&&headers.includes('/index.html'))
  return preview({configLoader:'runner',build:{outDir},preview:{port:5182,host:'127.0.0.1',strictPort:true},
    plugins:[{name:'cache-policy',configurePreviewServer(server){
      server.middlewares.use((req,res,next)=>{
        res.setHeader('Cache-Control',req.url.startsWith('/assets/')?policy:'no-cache')
        next()
      })
    }}],logLevel:'error'})
}
try{
  await build({configLoader:'runner',build:{outDir},logLevel:'error'})
  await run(async page=>{
    async function play(){
      await page.locator('#menu-play').tap()
      await page.waitForFunction(()=>window.__SUNDAY__.ready,null,{timeout:30000})
      return page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.transferSize&&e.name.includes('/assets/')).map(e=>[new URL(e.name).pathname,e.encodedBodySize]))
    }
    const menu=await page.evaluate(()=>performance.getEntriesByType('resource')
      .filter(e=>e.transferSize&&e.startTime<window.kite).reduce((sum,e)=>sum+e.encodedBodySize,0))
    console.log('Menu resources',menu)
    assert(menu>0&&menu<=1450000)
    const first=await play()
    assert(first.length>50)
    const bytes=first.reduce((sum,[,size])=>sum+size,0)
    console.log('Street resources',bytes)
    assert(bytes<=8750000)
    const url=page.url()
    await page.goto('about:blank')
    await page.goto(url)
    await page.waitForFunction(()=>window.__SUNDAY__?.lobby)
    const second=await play()
    console.log('Asset transfers',first.length,second.length,second.slice(0,6))
    assert.equal(second.length,0)
  },{off:'',online:'0',light:'1'},{
    device,preview:serve,before:page=>page.addInitScript(()=>{
      performance.setResourceTimingBufferSize(2000)
      let state
      Object.defineProperty(window,'__SUNDAY__',{get:()=>state,set:s=>{
        state=s
        let lobby=false
        Object.defineProperty(s,'lobby',{get:()=>lobby,set:v=>{lobby=v;if(v)window.kite=performance.now()}})
      }})
    })
  })
}finally{await rm(outDir,{recursive:true,force:true})}
