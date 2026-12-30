import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'
import {chip} from './chip.mjs'

export async function run(test,options={},setup={}){
  const free=await chip()
  const server=setup.preview?await setup.preview():await createServer({configLoader:'runner',cacheDir:'build/.vite',// No reloading while a builder saves a file.
    server:{host:'127.0.0.1',port:5182,strictPort:true,hmr:false,watch:null},logLevel:'error'})
  let browser
  try{
    if(!setup.preview)await server.listen()
    // Hidden by default: a visible window (SHOW=1) gets slowed when another window covers it.
    // Without these Chrome drops to one frame a second whenever another window covers the test.
    browser=await chromium.launch({channel:'chrome',headless:!process.env.SHOW,args:['--window-size=1920,1080','--enable-unsafe-webgpu','--enable-gpu','--use-angle=d3d11',
      '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling',
      '--disable-features=CalculateNativeWinOcclusion',
      // UNCAP=1 shows the time really needed for a picture instead of stopping at 60 a second.
      ...(process.env.UNCAP?['--disable-gpu-vsync','--disable-frame-rate-limit']:[])]})
    const page=await browser.newPage({viewport:{width:1920,height:1080},...setup.device})
    await setup.before?.(page)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text()+' '+(m.location()?.url??''))})
    const check=()=>{if(errors.length)throw Error(errors.join('\n'))}
    const query={off:'menu',...options}
    if(!query.off) delete query.off
    const search=new URLSearchParams(query).toString()
    await page.goto('http://127.0.0.1:5182/'+(search?'?'+search:''))
    // With the start screen (off:'') the test begins there: only the player is loaded, the street comes after Play.
    // On battery the laptop loads three times slower.
    await page.waitForFunction(lobby=>window.__SUNDAY__?.ready||window.__SUNDAY__?.error||lobby&&window.__SUNDAY__?.lobby,!query.off,{timeout:100000})
    check()
    await mkdir('captures',{recursive:true})
    await test(page)
    check()
  }finally{await browser?.close();await server.close();free()}
}
export const read=page=>page.evaluate(()=>JSON.parse(JSON.stringify(window.__SUNDAY__)))
