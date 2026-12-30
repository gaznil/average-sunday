// 24-hour clock, Kochi night tree, and 3D Maidan crowd check:
// 1. Live clock advances over 3 seconds
// 2. Afternoon (15.5): night === 0, Maidan lit === 0, captures/clock-day-maidan.jpg
// 3. Dusk (18.3): 0 < night < 1
// 4. Night (21.0): night === 1, Maidan lit >= 0.9, captures/clock-night-caltex.jpg, captures/clock-night-maidan.jpg
// 5. Close-up of Maidan 3D crowd: captures/maidan-3d-closeup.jpg
// Run: node tools/clock-check.mjs
import assert from 'node:assert/strict'
import {run} from './browser.mjs'
const {GATE,TREE}=await import('../src/world/maidan/area.ts')

await run(async page=>{
  // 1. Live clock advances on its own
  const h0=await page.evaluate(()=>window.__SUNDAY__.hour)
  assert(typeof h0==='number'&&Number.isFinite(h0),`Expected numeric __SUNDAY__.hour, got ${h0}`)
  await page.waitForTimeout(3000)
  const h1=await page.evaluate(()=>window.__SUNDAY__.hour)
  console.log('Live clock advance (3s):',h0,'->',h1)
  assert(h1>h0,`Expected live clock to advance over 3s: ${h0} -> ${h1}`)

  // 2. Caltex night check at 21.0
  await page.evaluate(()=>window.__SUNDAY__.setHour(21.0))
  await page.waitForTimeout(500)
  const nightCaltex=await page.evaluate(()=>({hour:window.__SUNDAY__.hour,night:window.__SUNDAY__.night}))
  console.log('Night Caltex:',nightCaltex)
  assert.equal(nightCaltex.night,1,`Expected night === 1 at 21:00, got ${nightCaltex.night}`)
  await page.screenshot({path:'captures/clock-night-caltex.jpg',type:'jpeg',quality:85})

  // 3. Teleport to Police Maidan gate facing the tree (camera looks along -sin(h), -cos(h))
  const placed=await page.evaluate(({x,z,tx,tz})=>window.__SUNDAY__.place(x,z,Math.atan2(-(tx-x),-(tz-z))*180/Math.PI),{x:GATE.x,z:GATE.z+6,tx:TREE.x,tz:TREE.z})
  assert(placed,'Could not place player at Maidan gate')
  await page.waitForFunction(()=>window.__SUNDAY__.features.maidan?.state==='here',null,{timeout:45000})
  await page.waitForTimeout(500)

  // Night (21.0) on Maidan
  await page.evaluate(()=>window.__SUNDAY__.setHour(21.0))
  await page.waitForTimeout(500)
  const nightMaidan=await page.evaluate(()=>({night:window.__SUNDAY__.night,lit:window.__SUNDAY__.features.maidan.lit,rigCount:window.__SUNDAY__.features.maidan.crowd?.rigCount}))
  console.log('Night Maidan:',nightMaidan)
  assert(nightMaidan.lit>=0.9,`Expected Maidan lit >= 0.9 at 21:00, got ${nightMaidan.lit}`)
  assert(nightMaidan.rigCount>0,`Expected Maidan 3D rigCount > 0, got ${nightMaidan.rigCount}`)
  await page.screenshot({path:'captures/clock-night-maidan.jpg',type:'jpeg',quality:85})

  // Dusk (18.3)
  await page.evaluate(()=>window.__SUNDAY__.setHour(18.3))
  await page.waitForTimeout(350)
  const duskState=await page.evaluate(()=>({night:window.__SUNDAY__.night,lit:window.__SUNDAY__.features.maidan.lit}))
  console.log('Dusk Maidan:',duskState)
  assert(duskState.night>0&&duskState.night<1,`Expected 0 < night < 1 at 18:18, got ${duskState.night}`)

  // Afternoon (15.5)
  await page.evaluate(()=>window.__SUNDAY__.setHour(15.5))
  await page.waitForTimeout(500)
  const dayMaidan=await page.evaluate(()=>({night:window.__SUNDAY__.night,lit:window.__SUNDAY__.features.maidan.lit}))
  console.log('Day Maidan:',dayMaidan)
  assert.equal(dayMaidan.night,0,`Expected night === 0 at 15:30, got ${dayMaidan.night}`)
  assert(dayMaidan.lit<0.02,`Expected Maidan lit ~ 0 at 15:30, got ${dayMaidan.lit}`)
  await page.screenshot({path:'captures/clock-day-maidan.jpg',type:'jpeg',quality:85})

  // 5. Close-up of 3D crowd near tree
  const nearAdult=await page.evaluate(()=>window.__SUNDAY__.features.maidan.crowd.sample.find(m=>!m.child&&m.stage==='idle'))
  assert(nearAdult,'No idle adult found for close-up')
  const placedNear=await page.evaluate(({tx,tz})=>{
    const s=window.__SUNDAY__
    for(let a=0;a<Math.PI*2;a+=0.4){
      const px=tx+Math.sin(a)*2.3,pz=tz+Math.cos(a)*2.3
      if(s.place(px,pz,Math.atan2(tx-px,tz-pz)*180/Math.PI)) return true
    }
    return false
  },{tx:nearAdult.x,tz:nearAdult.z})
  assert(placedNear,'Could not place player 2.3 m from Maidan adult')
  await page.waitForTimeout(500)
  await page.screenshot({path:'captures/maidan-3d-closeup.jpg',type:'jpeg',quality:85})
  // Verify desktop KeyF Talk works on the nearby Maidan adult
  await page.keyboard.press('f')
  await page.waitForTimeout(300)
  const talked=await page.evaluate(()=>window.__SUNDAY__.features.maidan.crowd.active)
  assert(talked>0,'Expected KeyF to trigger Maidan crowd talk')
  console.log('clock-check passed')
})
