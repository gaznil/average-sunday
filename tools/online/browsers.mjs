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
      localStorage.setItem('average-sunday.avatar',side>0?'103011501.Arjun':'154501435.Fathima')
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
    await Promise.all(pages.map(p=>p.waitForFunction(()=>{
      const s=window.__SUNDAY__,other=s.online.others[0]
      const root=s.game.person.root.parent.children.find(o=>o.name==='Visitor'&&o.visible)
      return other?.dressed===other?.avatar&&root?.userData.avatar===other.avatar&&root.getObjectByName('Player body')?.visible
    })))
    for(const [p,q] of [[a,b],[b,a]]){
      const code=await q.evaluate(()=>window.__SUNDAY__.game.person.code)
      assert.equal((await read(p)).online.others[0].avatar,code)
      assert.equal(await q.evaluate(()=>localStorage.getItem('average-sunday.avatar')),code)
    }
    const lamps=()=>Promise.all(pages.map(p=>p.evaluate(()=>window.__SUNDAY__.features.pump)))
    const [l,r]=await lamps()
    assert(l?.aspects?.length===4)
    assert.deepEqual(l,r)
    await a.keyboard.press('c')
    assert.equal(await a.locator('#wave-wheel button').count(),13)
    await a.locator('#wave-wheel').getByText('Hello!',{exact:true}).click()
    await b.locator('.visitor.saying').filter({hasText:'Hello!'}).waitFor()
    await a.keyboard.press('g')
    await Promise.all([b.waitForFunction(()=>window.__SUNDAY__.online.motion==='Stumble'&&window.__SUNDAY__.game.person.root.rotation.x<-.08),
      a.waitForFunction(()=>window.__SUNDAY__.online.others[0]?.motion==='Stumble')])
    await wait(1250)
    await b.locator('#quick').click()
    await b.locator('#wave-wheel').getByText('Dance',{exact:true}).click()
    await a.waitForFunction(()=>window.__SUNDAY__.online.others[0]?.motion==='Dance')
    await b.locator('#company').click()
    await b.getByRole('switch',{name:'Allow pushing'}).click()
    await a.waitForFunction(()=>window.__SUNDAY__.online.others[0]?.pushing===false)
    await b.keyboard.press('Escape')
    console.log('Both outfits, signals, wheel, bubble, stumble, dance and switch passed')
    await Promise.all([a.keyboard.press('t'),b.keyboard.press('t')])
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.__SUNDAY__.online.others[0]?.speaking)))
    const near=await Promise.all(pages.map(meter))
    assert(Math.min(...near)>.001,'silent voice '+near)
    await a.locator('#company').click()
    await a.locator('#nearby').getByRole('button',{name:/^Mute .+$/}).click()
    await wait(400)
    const silent=await meter(a)
    assert(silent<.0001,'mute leaked '+silent)
    await a.locator('#nearby').getByRole('button',{name:/^Unmute .+$/}).click()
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
    await autoTrip(a,b)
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
    await fullRoom(a,origin)
    let sockets=0
    a.on('websocket',()=>sockets++)
    await a.goto(origin+'/?online=0&scale=0.6&off=menu')
    await ready(a);await wait(500)
    assert.equal(sockets,0)
    assert.equal((await read(a)).online.state,'alone')
    assert.deepEqual(errors,[])
    console.log('Block both ways after reload, report and ?online=0 passed')
  }catch(e){
    console.error(e)
    for(const p of pages) if(!p.isClosed()) console.log(await read(p).catch(()=>null))
    throw e
  }finally{await browser.close()}
}

// Put both clients beside the same queued auto before reconnecting. Hold the queue
// during setup only, leaving the real E action, driving, collision and return intact.
async function autoTrip(a,b){
  const pair=[a,b]
  async function toggle(p,name){
    await p.locator('#company').click()
    await p.getByRole('button',{name,exact:true}).click()
  }
  await Promise.all(pair.map(p=>toggle(p,'Play alone')))
  const pickup=await (await a.waitForFunction(()=>{
    const s=window.__SUNDAY__
    for(const v of s.game.traffic.vehicles){
      if(v.kind!=='auto'||v.waited<.4||Math.abs(v.v)>.15) continue
      const out=v.model.drive.half.x+.65,door=v.model.door
      for(const k of [out,-out]){
        if(!s.place(v.x+k*Math.cos(v.yaw)+door*Math.sin(v.yaw),v.z-k*Math.sin(v.yaw)+door*Math.cos(v.yaw))) continue
        v.borrowed=true
        return {id:v.id,x:v.x,z:v.z}
      }
    }
  },null,{timeout:25000})).jsonValue()
  await b.evaluate(({x,z})=>{
    const s=window.__SUNDAY__
    for(let i=0;i<24;i++){
      const t=i*Math.PI/12
      if(s.place(x+3*Math.sin(t),z+3*Math.cos(t),-t*180/Math.PI)) return
    }
    throw Error('No viewing place')
  },pickup)
  await Promise.all(pair.map(p=>toggle(p,'Join others')))
  await Promise.all(pair.map(together))
  // Let go of it as if somebody had left it there: it waits, and it is free to take.
  await a.evaluate(id=>{const v=window.__SUNDAY__.game.traffic.vehicles[id];delete v.borrowed;v.left=0},pickup.id)
  // The offer still says "Someone is driving it" for one frame: E counts only when the message is gone.
  await a.waitForFunction(id=>{const f=window.__SUNDAY__.features.social;return f.offer===id&&!f.message},pickup.id)
  await a.keyboard.press('e')
  await b.waitForFunction(id=>window.__SUNDAY__.game.traffic.vehicles[id].borrowed&&
    window.__SUNDAY__.online.others[0]?.vehicle===id,pickup.id)
  // The driver is the friend himself, not somebody from the traffic.
  await b.waitForFunction(id=>{
    const s=window.__SUNDAY__,v=s.game.traffic.vehicles[id],other=s.online.others[0]
    const body=s.game.person.root.parent.children.find(o=>o.name==='Visitor'&&o.visible)
    return !v.occupied&&other.visible&&body&&Math.hypot(body.position.x-v.x,body.position.z-v.z)<1.5
  },pickup.id)
  // The other one gets in with E, is carried along, and gets out.
  await b.evaluate(id=>{const {position:[x,,z],game}=window.__SUNDAY__,v=game.traffic.vehicles[id];game.input.look.heading=Math.atan2(v.x-x,z-v.z)},pickup.id)
  await b.keyboard.down('w')
  await b.waitForFunction(()=>window.__SUNDAY__.features.aboard.offer)
  await b.keyboard.up('w')
  await b.keyboard.press('e')
  await b.waitForFunction(()=>window.__SUNDAY__.phase==='aboard')
  await a.waitForFunction(()=>window.__SUNDAY__.online.others[0]?.aboard===window.__SUNDAY__.online.id)
  await b.screenshot({path:'captures/online/passenger.png'})
  await a.keyboard.down('s')
  await b.waitForFunction(({id,x,z})=>{
    const v=window.__SUNDAY__.game.traffic.vehicles[id]
    return v.v<-.12&&Math.hypot(v.x-x,v.z-z)>.2
  },pickup)
  await a.keyboard.up('s')
  assert(distance((await read(a)).position,(await read(b)).position)<1.2,'the passenger was left behind')
  await a.screenshot({path:'captures/online/driver.png'})
  await b.keyboard.press('e')
  await b.waitForFunction(()=>window.__SUNDAY__.phase==='foot')
  await a.waitForFunction(()=>window.__SUNDAY__.online.others[0]?.aboard==='')
  console.log('A friend drives as himself, the other rides along and gets out')
  await a.keyboard.press('e')
  await b.waitForFunction(id=>!window.__SUNDAY__.game.traffic.vehicles[id].borrowed&&window.__SUNDAY__.online.others[0]?.vehicle===-1,pickup.id)
  console.log('Auto taken, seen reversing and returned')
}

async function fullRoom(page,origin){
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:1920,height:1080})
  const [x,,z]=(await read(page)).position
  await page.evaluate(([x,z])=>window.__SUNDAY__.spotAt([[x,2.4,z+3],[x,1,z-4],55]),[x,z])
  const extras=[]
  try{
    for(let i=0;i<8;i++){
      const avatar='1'+i+'3000'+i+'01.Guest '+i
      extras.push(await socket(origin,undefined,undefined,{x:x+(i%4-1.5)*1.3,z:z-3-Math.floor(i/4)*2},avatar))
    }
    await page.waitForFunction(()=>window.__SUNDAY__.online.others.filter(p=>p.visible&&p.dressed===p.avatar).length===8)
    await wait(650)
    const stats=await page.evaluate(async()=>{
      const s=window.__SUNDAY__
      const frames=[]
      await new Promise(resolve=>{
        let last=0,start=0
        function sample(now){
          if(last) frames.push([now-last,s.drawCalls,s.triangles])
          start||=now;last=now
          if(now-start<3000) requestAnimationFrame(sample)
          else resolve()
        }
        requestAnimationFrame(sample)
      })
      const mean=i=>frames.reduce((n,f)=>n+f[i],0)/frames.length
      return {resolution:s.resolution,renderer:s.renderer,visible:s.online.others.filter(p=>p.visible).length,
        fps:+(1000/mean(0)).toFixed(1),inTime:Math.round(frames.filter(f=>f[0]<=34).length*100/frames.length),
        calls:Math.round(mean(1)),triangles:Math.round(mean(2))}
    })
    console.log('Eight visible visitors',stats)
    assert.equal(stats.visible,8)
    await page.screenshot({path:'captures/online/eight.jpg'})
  }finally{for(const c of extras)c.ws.close()}
}
