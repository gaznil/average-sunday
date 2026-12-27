import {run,read} from './browser.mjs'
import assert from 'node:assert/strict'

// node tools/playtest.mjs [walk|view|ride|ride1|ride2|ride3|stuck] [seed]     Without a name it runs all, one after another, in one game.
const [only,given]=process.argv.slice(2),tests=only?[only]:['walk','view','ride','stuck'],seed=Number(given)||Date.now()%100000
let rolled=seed
const random=(low,high)=>{rolled=(rolled*16807+11)%2147483647;return low+(high-low)*(rolled/2147483647)}

async function walk(page){
  const key=page.keyboard
  async function position(){
    const p=(await read(page)).position
    assert(p.every(Number.isFinite)&&p[1]>=-.04&&p[1]<.3,'Fallen or climbed wall '+p)
    return p
  }
  await page.waitForTimeout(2500) // materials are still being prepared in the first frames
  await key.down('w')
  const start=Date.now()
  let peak=0
  // Walk at the island until the 8 m laterite wall stops the player. It must stop him within 9 s.
  let still=Date.now(),before=await position()
  while(Date.now()-still<500||before[2]<-17){
    assert(Date.now()-start<9000,'Nothing stopped the walk '+before)
    await page.waitForTimeout(40)
    const now=await position()
    peak=Math.max(peak,now[1])
    if(Math.abs(now[2]-before[2])>.02){still=Date.now();before=now}
  }
  const wall=await position()
  await page.waitForTimeout(500)
  await key.up('w')
  console.log({wall,peak})
  assert(peak>.14,'Kerb not climbed')
  assert(wall[2]>-8.8&&wall[2]<-8&&Math.abs((await position())[2]-wall[2])<.04,'Island wall failed')
  const back=Date.now()
  await key.down('ArrowDown')
  while((await position())[2]>-17.4){
    assert(Date.now()-back<9000,'Stuck reversing')
    await page.waitForTimeout(25)
  }
  await key.up('ArrowDown')
  // Steer clockwise with actual canvas drags. Correct radial drift after each sample.
  await page.mouse.move(400,500)
  await page.mouse.down()
  await key.down('Shift')
  let arc=0,last=0,progress=Date.now(),checkpoint=0
  let lap=0
  // One lap and a half ends on the shops' side.
  while(arc<3*Math.PI){
    if(!lap&&arc>=2*Math.PI) lap=arc
    const [x,,z]=await position()
    const r=Math.hypot(x,z),a=Math.atan2(x,-z)
    arc+=Math.atan2(Math.sin(a-last),Math.cos(a-last))
    last=a
    assert(Math.abs(r-17.4)<1.5,'Left ring '+r)
    if(arc>checkpoint+.1){progress=Date.now();checkpoint=arc}
    assert(Date.now()-progress<3000,'Stuck on lap')
    const turn=arc-Math.PI/2+Math.atan((r-17.4)*.6)
    await page.mouse.move(400+Math.round(turn/.005),500)
    await key.down('ArrowUp')
    await page.waitForTimeout(90)
  }
  await key.up('ArrowUp')
  await key.up('Shift')
  await page.mouse.up()
  console.log('lap radians',lap,'finish',await position())
  // The shop paving must carry the player: feet on top of it, not under it.
  const out=Date.now()
  while((await position())[2]<24){
    assert(Date.now()-out<20000,'Never reached the shops '+await position())
    // An autorickshaw is parked at the kerb: round its nose first, then straight on.
    const [x,,z]=await position(),aside=x<.3&&z<21
    await page.evaluate(h=>window.__SUNDAY__.walk(.4,h),aside?90:180)
    await page.waitForTimeout(350)
  }
  await page.waitForTimeout(600)
  const paving=await position()
  console.log({paving})
  await page.screenshot({path:'captures/feet.png'})
  assert(Math.abs(paving[1]-.16)<.03,'Sunk into the shop paving '+paving)
}

/** From where each free scooter stands to the circle, as a person would ride. */
const WAYS=[[[13.2,-18.6]],[[-9.6,28],[-11,20],[-11,13]],[[57,-33.6],[66,-31],[69,-26],[60,-25.6],[52,-26],[40,-25.2],[30,-25.6],[24.8,-25.2],[22,-20]]]
async function ride(page,only=0){
  const key=page.keyboard,held=new Set()
  const hold=async wanted=>{
    for(const k of held) if(!wanted.includes(k)){await key.up(k);held.delete(k)}
    for(const k of wanted) if(!held.has(k)){await key.down(k);held.add(k)}
  }
  const see=()=>page.evaluate(()=>{const s=window.__SUNDAY__,g=s.game;return {phase:s.phase,p:s.position,scooter:s.scooter,offer:s.offer,clear:g.view.clear(),near:g.traffic.vehicles.filter(v=>Math.hypot(v.x-s.position[0],v.z-s.position[2])<6).map(v=>`${v.kind}@${v.x.toFixed(1)},${v.z.toFixed(1)}v${v.v.toFixed(1)}`),touching:g.ride.touching()}})
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
  for(const [i,way] of WAYS.entries()){
    if(only&&only!==i+1) continue
    // As if a minute went by: the scooter left on the ring by the ride before goes back to its stand.
    await page.evaluate(()=>{for(const s of window.__SUNDAY__.game.ride.scooters) s.left+=60})
    const home=await page.evaluate(i=>{const {x,z}=window.__SUNDAY__.game.ride.scooters[i];return {x,z}},i)
    // Start on foot, a few steps away.
    let placed=false
    for(let n=0;n<200&&!placed;n++){
      const a=random(0,6.28),r=random(2.5,6)
      placed=await page.evaluate(([x,z])=>window.__SUNDAY__.place(x,z),[home.x+Math.sin(a)*r,home.z+Math.cos(a)*r])
      if(!placed) continue
      const t=Date.now()
      // Let the game notice the new place first, or the offer is still the one from before.
      await page.waitForTimeout(150)
      let s=await see()
      while(!s.offer?.ready&&Date.now()-t<6000){
        await page.evaluate(h=>{window.__SUNDAY__.game.input.look.heading=h},Math.atan2(home.x-s.p[0],-(home.z-s.p[2])))
        await hold(['w']);await page.waitForTimeout(40);s=await see()
      }
      await hold([])
      // A wall or a parked scooter in between: try another start.
      placed=!!s.offer?.ready
    }
    assert(placed,'Never reached scooter '+i)
    await key.press('e')
    const asked=Date.now()
    await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:3000}).catch(async()=>{
      throw Error('E did not start ride '+(i+1)+': '+JSON.stringify({...await see(),frameMs:(await read(page)).frameMs,waited:Date.now()-asked}))
    })
    const park=random(0,6.28),began=Date.now()
    const track=[]
    let backed=0,next=0,arc=0,last=null,best=0,progress=Date.now(),blind=0,reads=0,top=0,back=0
    for(;;){
      const {scooter:s,clear,touching,near}=await see()
      reads++;blind+=!clear;top=Math.max(top,s.v)
      assert(!touching,'Inside something at '+[s.x,s.z])
      const r=Math.hypot(s.x,s.z),a=Math.atan2(s.z,s.x)
      if(next<way.length&&Math.hypot(way[next][0]-s.x,way[next][1]-s.z)<2.6) next++
      let to=way[next]
      if(!to){
        if(last!==null) arc+=wrap(a-last)
        last=a
        // A full lap, and on to the chosen place.
        const over=arc-2*Math.PI
        if(over>0&&Math.abs(wrap(a-park))<.25) break
        to=[Math.cos(a+.42)*14.9,Math.sin(a+.42)*14.9]
      }
      const done=next*3+arc*4
      if(done>best+.3){best=done;progress=Date.now()}
      if(reads%15===1) track.push(`${s.x.toFixed(1)},${s.z.toFixed(1)} v${s.v.toFixed(1)} yaw${s.yaw.toFixed(1)}${back?' back':''} way${next}${Math.abs(s.v)<.3&&!back?' near '+near.join(' '):''}`)
      // Traffic alone can hold a vehicle for 37 s in the worst simulated jam.
      assert(Date.now()-progress<40000,`Stuck on the way to ${to}. Track: ${track.slice(-50).join(' | ')}`)
      const off=wrap(Math.atan2(to[0]-s.x,to[1]-s.z)-s.yaw)
      // Something close in front, or the way lies behind: back up and turn, as with a real scooter.
      if(!back&&Math.abs(s.v)<.3&&(Math.abs(off)>1.9||Date.now()-Math.max(progress,backed)>3500)) back=Date.now()+1500
      if(back&&Date.now()>back){back=0;backed=Date.now()}
      const keys=back?['s']:s.v<(Math.abs(off)>.6?2.5:6.8)?['w']:[]
      if(Math.abs(off)>.09) keys.push((off<0)!==!!back?'d':'a')
      await hold(keys)
      await page.waitForTimeout(35)
    }
    await hold([])
    await key.press('e')
    await page.waitForFunction(()=>window.__SUNDAY__.phase==='foot',null,{timeout:8000})
    await page.waitForTimeout(200)
    const from=(await see()).p
    assert(from.every(Number.isFinite)&&from[1]>-.05&&from[1]<.3,'Got off in the air '+from)
    let free=0
    for(const h of [0,90,180,270]){
      const at=(await see()).p
      await page.evaluate(h=>window.__SUNDAY__.walk(.5,h),h)
      await page.waitForTimeout(560)
      const now=(await see()).p
      free=Math.max(free,Math.hypot(now[0]-at[0],now[2]-at[2]))
    }
    assert(free>.4,'Cannot walk after getting off')
    assert(blind===0,`Camera inside something in ${blind} of ${reads} looks`)
    console.log(`ride ${i+1}: lap ${(arc/6.283).toFixed(2)}, ${((Date.now()-began)/1000).toFixed(0)} s, top ${(top*3.6).toFixed(0)} km/h, off at ${from.map(n=>n.toFixed(1))}`)
  }
}

/** Random riding from random places, faster than real time. Wherever that ends, the scooter must get out again and the rider must get off. */
async function stuck(page){
  const spot=await page.evaluate(()=>{
    const {x,z}=window.__SUNDAY__.game.ride.scooters[0]
    for(let a=0;a<6.3;a+=.3) if(window.__SUNDAY__.place(x+Math.sin(a)*1.35,z+Math.cos(a)*1.35)) return true
    return false
  })
  assert(spot,'No room beside the first scooter')
  await page.waitForTimeout(200)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:3000})
  const result=await page.evaluate(async seed=>{
    const {ride,world}=window.__SUNDAY__.game,s=ride.mine
    const {surfaceAt,inBuilding,groundAt}=await import('/src/world/street/geo.ts')
    const next=()=>(seed=(seed*16807+11)%2147483647)/2147483647
    const press=(...codes)=>{
      for(const code of ['KeyW','KeyA','KeyS','KeyD','Space']) window.dispatchEvent(new KeyboardEvent(codes.includes(code)?'keydown':'keyup',{code}))
    }
    const out={starts:0,metres:0,noExit:[],noFooting:[],touching:[],wrong:[],pockets:0}
    const go=(seconds)=>{for(let i=0;i<seconds*60;i++){ride.drive(s,1/60);out.metres+=ride.moved}}
    const put=q=>{Object.assign(s,q);s.body.setTranslation({x:s.x,y:s.y+.8,z:s.z});s.body.setRotation({x:0,y:Math.sin(s.yaw/2),z:0,w:Math.cos(s.yaw/2)});world.step()}
    const t0=performance.now()
    while(out.starts<40&&performance.now()-t0<45000){
      const a=next()*6.283,r=11+next()*70,x=Math.cos(a)*r,z=Math.sin(a)*r
      if(!surfaceAt(x,z)||inBuilding(x,z,1)) continue
      put({x,y:groundAt(x,z),z,yaw:next()*6.283-3.14,v:0,steer:0,lean:0,pitch:0})
      if(ride.touching()) continue
      out.starts++
      for(let k=0;k<9;k++){
        press(...[next()<.75?'KeyW':'KeyS',next()<.35?'KeyA':next()<.5?'KeyD':'',next()<.06?'Space':''])
        go(1.2)
        await new Promise(done=>setTimeout(done))
      }
      const here=[s.x,s.z,s.yaw].map(n=>+n.toFixed(2))
      if(!here.every(Number.isFinite)||s.y<-.1||s.y>.35) out.wrong.push([...here,s.y])
      if(ride.touching()) out.touching.push(here)
      press();go(1)
      if(!ride.footing()) out.noFooting.push(here)
      const end={x:s.x,y:s.y,z:s.z,yaw:s.yaw}
      let far=0
      for(const keys of [['KeyW'],['KeyS'],['KeyS','KeyA'],['KeyS','KeyD'],['KeyW','KeyA'],['KeyW','KeyD']]){
        put({...end,v:0,steer:0})
        press(...keys);go(3)
        far=Math.max(far,Math.hypot(s.x-end.x,s.z-end.z))
        if(far>1.5) break
      }
      // A tight pocket: turn on the spot with several short moves, first one way round, then the other.
      for(const [one,two] of [['KeyA','KeyD'],['KeyD','KeyA']]){
        if(far>1.5) break
        put({...end,v:0,steer:0})
        out.pockets++
        for(let k=0;k<7&&far<=1.5;k++){
          press('KeyS',one);go(1.6);press('KeyW',two);go(1.6)
          far=Math.max(far,Math.hypot(s.x-end.x,s.z-end.z))
        }
      }
      if(far<=1.5) out.noExit.push([...here,+far.toFixed(2)])
      press()
    }
    put({...s.home,v:0,steer:0,lean:0,pitch:0})
    out.ms=Math.round(performance.now()-t0)
    return out
  },seed)
  console.log('stuck test',{...result,metres:Math.round(result.metres)})
  assert(result.starts>=30,'Too few starts')
  for(const what of ['noExit','noFooting','touching','wrong']) assert.equal(result[what].length,0,what)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='foot',null,{timeout:5000})
}

/** The rider's own eyes, the view from behind, the speedometer on the screen, and the switch for blur. */
async function view(page){
  const spot=await page.evaluate(()=>{const {x,z}=window.__SUNDAY__.game.ride.scooters[0];for(let a=0;a<6.3;a+=.3) if(window.__SUNDAY__.place(x+Math.sin(a)*1.35,z+Math.cos(a)*1.35)) return true})
  assert(spot,'No room beside the first scooter')
  await page.waitForTimeout(200)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:3000})
  await page.waitForTimeout(700)
  const see=()=>page.evaluate(()=>{const {ride,view,motion}=window.__SUNDAY__.game;return {eyes:ride.through,clear:view.clear(),blur:motion.blur,visor:motion.visor,
    v:Math.abs(ride.mine.v)*3.6,shown:Number(document.querySelector('#meter .v').textContent),meter:!document.querySelector('#meter').classList.contains('off')}})
  let s=await see()
  assert(s.eyes===1&&s.clear&&!s.meter,'Not in the rider\'s eyes '+JSON.stringify(s))
  await page.keyboard.press('v')
  await page.waitForTimeout(700)
  await page.keyboard.down('w')
  await page.waitForTimeout(900)
  s=await see()
  await page.keyboard.up('w')
  assert(s.eyes===0&&s.meter&&s.visor===0,'Not behind the scooter '+JSON.stringify(s))
  assert(s.v>4&&Math.abs(s.shown-s.v)<2.5,'Speedometer wrong '+JSON.stringify(s))
  assert(s.blur>0,'No blur while riding')
  await page.keyboard.press('b')
  await page.waitForTimeout(100)
  assert((await see()).blur===0,'The switch leaves the blur on')
  await page.keyboard.press('b');await page.keyboard.press('v')
  await page.waitForTimeout(600)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='foot',null,{timeout:8000})
}

console.log('seed',seed)
await run(async page=>{
  for(const name of tests){
    const t=Date.now()
    await {walk,view,ride,stuck}[name.replace(/\d/,'')](page,Number(name.match(/\d/)?.[0]))
    console.log(name,'passed in',Math.round((Date.now()-t)/1000),'s')
  }
})
