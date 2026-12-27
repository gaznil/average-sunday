import {run,read} from './browser.mjs'
import assert from 'node:assert/strict'

await run(async page=>{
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
    await page.evaluate(()=>window.__SUNDAY__.walk(.4,180))
    await page.waitForTimeout(350)
  }
  await page.waitForTimeout(600)
  const paving=await position()
  console.log({paving})
  await page.screenshot({path:'captures/feet.png'})
  assert(Math.abs(paving[1]-.16)<.03,'Sunk into the shop paving '+paving)
})
