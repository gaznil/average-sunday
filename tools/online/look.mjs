// Pictures of another player, from the built game: node tools/online/look.mjs [0-7: body]   Saves captures/online/*.png. Build first (npx vite build).
import {resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import {setTimeout as wait} from 'node:timers/promises'
import {chromium} from 'playwright-core'
import {chip} from '../chip.mjs'
await chip() // our turn, until this process ends

// Not 5195: that is play.cmd, and an open game would join the test as one more player.
const origin='http://127.0.0.1:5196'
mkdirSync('captures/online',{recursive:true})
process.env.XDG_CONFIG_HOME=resolve('build/online-config')
process.env.WRANGLER_SEND_METRICS='false'
const body=Number(process.argv[2]??0)
if(!Number.isInteger(body)||body<0||body>7) throw Error('Choose a body from 0 to 7')
const server=spawn(process.execPath,[createRequire(import.meta.url).resolve('wrangler/package.json').replace(/package\.json$/,'wrangler-dist/cli.js'),'dev','--local','--infer-origin-from-routes=false','--ip','127.0.0.1','--port','5196','--inspector-port','5184',
  '--persist-to','build/online-look','--log-level','error','--show-interactive-dev-session=false'],{stdio:'inherit',windowsHide:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--use-angle=d3d11','--disable-renderer-backgrounding',
  '--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']})
try{
  for(let i=0;i<100&&!await fetch(origin).then(r=>r.ok,()=>false);i++) await wait(200)
  const [a,b]=await Promise.all([[1280,720],[320,200]].map(async([width,height])=>{
    const page=await browser.newPage({viewport:{width,height}})
    page.on('pageerror',e=>console.error(e))
    // Take the places before the first message: the room refuses jumps later on.
    if(width<999) await page.addInitScript(code=>localStorage.setItem('average-sunday.avatar',code),'1'+body+'3001321.Rider')
    await page.addInitScript(me=>{
      const setup=setInterval(()=>{
        const g=window.__SUNDAY__
        if(!g?.game) return
        clearInterval(setup)
        const {x,z,yaw}=g.game.ride.scooters[0]
        if(me){
          for(let k=0;k<24;k++){
            const w=yaw+1.2+k*Math.PI/12
            if(g.place(x+Math.sin(w)*3,z+Math.cos(w)*3)) break
          }
          const {x:u,z:v}=g.game.player.p
          g.game.input.look.heading=Math.atan2(x-u,v-z)+.35
        }else [1.33,1.2,1.45,1.1].some(r=>g.place(x+Math.cos(yaw)*r,z-Math.sin(yaw)*r))
      },20)
    },width>999)
    await page.goto(origin+'/?off=menu&scale='+(width>999?1:.5))
    await page.waitForFunction(()=>window.__SUNDAY__?.online?.others.length===1,null,{timeout:90000})
    return page
  }))
  await wait(1200);await a.screenshot({path:'captures/online/standing.png'})
  await b.keyboard.press('e')
  await wait(900);await a.screenshot({path:'captures/online/getting-on.png'})
  await b.waitForFunction(()=>window.__SUNDAY__.phase==='riding')
  await wait(500);await a.screenshot({path:'captures/online/riding.png'})
  await a.locator('#company').click()
  await a.getByRole('button',{name:/^Report /}).click()
  await wait(200);await a.screenshot({path:'captures/online/panel.png'})
}finally{
  await browser.close()
  server.kill()
}
