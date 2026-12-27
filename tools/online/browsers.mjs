import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {socket} from './protocol.mjs'
import {chip} from '../chip.mjs'
await chip() // our turn, until this process ends

const read=page=>page.evaluate(()=>{const {position,phase,speed,online,offer}=window.__SUNDAY__;return {position,phase,speed,online,offer}})
const distance=([x,,z],[u,,v])=>Math.hypot(x-u,z-v)
const press=async(page,key,ms)=>{
  await page.keyboard.down(key)
  await wait(ms)
  await page.keyboard.up(key)
}
async function settled(player,watcher,phase){
  await player.waitForFunction(phase=>window.__SUNDAY__.phase===phase&&Math.abs(window.__SUNDAY__.speed)<.02,phase)
  const {position:[x,,z],online:{id}}=await read(player)
  await watcher.waitForFunction(({x,z,id,phase})=>window.__SUNDAY__.online.others.some(p=>
    p.id===id&&p.phase===phase&&Math.hypot(p.x-x,p.z-z)<.5),{x,z,id,phase})
}
async function meter(page){
  return page.evaluate(async()=>{
    window.peak=0
    await new Promise(r=>setTimeout(r,1250))
    return window.peak
  })
}
async function ready(page){
  await page.waitForFunction(()=>window.__SUNDAY__?.ready,null,{timeout:65000})
}
async function together(page){
  await page.waitForFunction(()=>window.__SUNDAY__?.online?.others.length===1)
}
async function walk(page,other){
  const before=await read(page)
  await press(page,'w',460)
  await settled(page,other,'foot')
  const after=await read(page)
  assert(distance(before.position,after.position)>.18,JSON.stringify(after))
  assert(after.offer?.ready,'outside scooter reach '+JSON.stringify(after))
}
async function ride(player,watcher,ms){
  const before=await read(player)
  await press(player,'w',ms)
  await press(player,'Space',900)
  await settled(player,watcher,'riding')
  const after=await read(player)
  assert(distance(before.position,after.position)>.22,'scooter did not move')
  await player.keyboard.press('e')
  await settled(player,watcher,'foot')
}

export async function browsers(origin,stop,start){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--use-angle=d3d11',
    '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-renderer-backgrounding',
    '--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-features=CalculateNativeWinOcclusion']})
  const pages=[],errors=[]
  async function open(side){
    const page=await browser.newPage({viewport:{width:448,height:288}})
    pages.push(page)
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>{errors.push(e);console.error(e)})
    page.on('console',m=>{if(m.text().includes('Playing alone')) console.log(m.text().slice(0,400))})
    await page.addInitScript(side=>{
      // Start on opposite sides of the same scooter, before the first network frame.
      const setup=setInterval(()=>{
        const game=window.__SUNDAY__
        if(!game?.place||!game.game) return
        clearInterval(setup)
        const {x,z,yaw}=game.game.ride.scooters[0]
        for(const r of [1.33,1.2,1.45,1.1]) if(game.place(x+side*r*Math.cos(yaw),z-side*r*Math.sin(yaw),
          Math.atan2(-side*Math.cos(yaw),-side*Math.sin(yaw))*180/Math.PI)) break
      },20)
      // Tap only the remote microphone's panner, downstream of its mute gain.
      const connect=PannerNode.prototype.connect
      PannerNode.prototype.connect=function(...args){
        if(this.maxDistance===26&&this.distanceModel==='linear'){
          const meter=this.context.createAnalyser()
          connect.call(this,meter)
          const data=new Float32Array(meter.fftSize)
          setInterval(()=>{
            meter.getFloatTimeDomainData(data)
            for(const n of data) window.peak=Math.max(window.peak||0,Math.abs(n))
          },20)
        }
        return connect.apply(this,args)
      }
    },side)
    await page.goto(origin+'/?scale=0.6&off=menu')
    await ready(page)
    return page
  }
  try{
    const [a,b]=await Promise.all([open(1),open(-1)])
    await Promise.all([together(a),together(b)])
    console.log('Both scenes connected')
    await Promise.all([walk(a,b),walk(b,a)])
    await Promise.all([a.keyboard.press('t'),b.keyboard.press('t')])
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.__SUNDAY__.online.others[0]?.speaking)))
    const near=await Promise.all(pages.map(meter))
    assert(Math.min(...near)>.001,'silent voice '+near)
    await a.locator('#company').click()
    await a.getByRole('button',{name:/^Mute .*\d+$/}).click()
    await wait(400)
    const silent=await meter(a)
    assert(silent<.0001,'mute leaked '+silent)
    await a.getByRole('button',{name:/^Unmute .*\d+$/}).click()
    await a.keyboard.press('Escape')
    console.log('Both walks, voice and mute passed',near)
    await Promise.all(pages.map(p=>p.keyboard.press('e')))
    await wait(1600)
    const states=await Promise.all(pages.map(read))
    assert.equal(states.filter(p=>p.phase==='riding').length,1,JSON.stringify(states))
    const [first,second]=states[0].phase==='riding'?[a,b]:[b,a]
    await ride(first,second,510)
    if(!(await read(second)).offer?.ready){
      await second.evaluate(()=>{
        const {position:[x,,z],game}=window.__SUNDAY__,s=game.ride.scooters[0]
        game.input.look.heading=Math.atan2(s.x-x,z-s.z)
      })
      await press(second,'w',550)
    }
    await second.keyboard.press('e')
    await second.waitForFunction(()=>window.__SUNDAY__.phase==='riding')
    await ride(second,first,1150)
    console.log('Exclusive claim and both rides passed within 0.5 m')
    // Run away along the clear approach to the circle.
    await second.evaluate(()=>{window.__SUNDAY__.game.input.look.heading=-2.55})
    await second.keyboard.down('Shift')
    await second.keyboard.down('w')
    const [x,,z]=(await read(first)).position
    await second.waitForFunction(([x,z])=>{
      const [u,,v]=window.__SUNDAY__.position
      return Math.hypot(u-x,v-z)>10
    },[x,z])
    await second.keyboard.up('w')
    await second.keyboard.up('Shift')
    await settled(second,first,'foot')
    const range=distance((await read(first)).position,(await read(second)).position)
    const far=await meter(first)
    console.log('Voice at',range.toFixed(1),'m',far)
    assert(range>6&&far<near[pages.indexOf(first)]*.93,'voice did not fall with distance')
    await stop()
    await Promise.all(pages.map(p=>p.getByRole('button',{name:'Playing alone'}).waitFor()))
    const at=(await read(a)).position
    await press(a,'s',750)
    assert(distance(at,(await read(a)).position)>.1,'solo movement stopped')
    await start()
    await Promise.all(pages.map(together))
    console.log('Server killed, solo movement and reconnect passed')
    await a.locator('#company').click()
    await a.getByRole('button',{name:/^Block /}).click()
    const hidden=p=>p.waitForFunction(()=>window.__SUNDAY__.online.state==='online'&&!window.__SUNDAY__.online.others.length)
    await Promise.all(pages.map(hidden))
    await b.reload()
    await ready(b)
    await hidden(b);await wait(500)
    await Promise.all(pages.map(hidden))
    const extra=await socket(origin)
    try{
      await a.waitForFunction(id=>window.__SUNDAY__.online.others.some(p=>p.id===id),extra.id)
      const guest=(await read(a)).online.others.find(p=>p.id===extra.id)
      await a.getByRole('button',{name:'Report '+guest.name}).click()
      await a.getByRole('button',{name:'Harassment',exact:true}).click()
      await hidden(a)
      await wait(350)
      const reporter=(await read(a)).online.id
      assert(!extra.data.people.some(p=>p.id===reporter),'report failed')
    }finally{extra.ws.close()}
    await b.close()
    let sockets=0
    a.on('websocket',()=>sockets++)
    await a.goto(origin+'/?online=0&scale=0.6')
    await ready(a);await wait(500)
    assert.equal(sockets,0)
    assert.equal((await read(a)).online.state,'alone')
    assert.deepEqual(errors,[])
    console.log('Block both ways after reload, report and ?online=0 passed')
  }catch(e){
    for(const p of pages) if(!p.isClosed()) console.log(await read(p).catch(()=>null))
    throw e
  }finally{await browser.close()}
}
