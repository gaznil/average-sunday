import {run} from '../browser.mjs'
import assert from 'node:assert/strict'
await run(async page=>{
  // Simulate the lead's one-line traffic join in the test browser only.
  if(process.argv.includes('--preview-join')){
    await page.route('**/traffic/drive.ts*',async route=>{
      const response=await route.fetch(),body=await response.text()
      const patched=body.replace(/for\s*\(const a of all\)\s*\{/, "$& if ('borrowed' in a) continue;")
      assert.notEqual(body,patched)
      await route.fulfill({response,body:patched})
    })
    await page.reload()
    await page.waitForFunction(()=>window.__SUNDAY__?.ready)
  }
  await page.evaluate(()=>{
    const s=window.__SUNDAY__,g=s.game
    window.received=[]
    for(const type of ['talk','shove','take','bump'])g.events.addEventListener(type,e=>window.received.push([type,e.detail]))
    const p=g.people[6]
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      if(s.place(p.x+Math.sin(a)*.51,p.z+Math.cos(a)*.51))return
    }
    throw Error('No space near queue')
  })
  const phase=value=>page.waitForFunction(v=>window.__SUNDAY__.features.social.phase===v,value)
  await page.waitForFunction(()=>window.__SUNDAY__.features.social.near)
  await page.keyboard.press('f')
  await phase('ask')
  await page.waitForFunction(()=>window.__SUNDAY__.features.social.zoom===1)
  await page.screenshot({path:'captures/social.jpg'})
  await page.getByRole('button',{name:/Tea\?/}).click()
  await phase('answer');await phase('free')
  await page.keyboard.press('g')
  await page.waitForFunction(()=>window.__SUNDAY__.features.social.phase!=='free')
  await phase('free')
  await page.waitForFunction(()=>{
    const s=window.__SUNDAY__
    for(const v of s.game.traffic.vehicles)if(['auto','car'].includes(v.kind)&&v.waited>.4&&Math.abs(v.v)<.15){
      for(const k of [1.35,-1.35])if(s.place(v.x+k*Math.cos(v.yaw),v.z-k*Math.sin(v.yaw)))return true
    }
  })
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.features.social.vehicle!=null)
  const start=await page.evaluate(()=>window.__SUNDAY__.position)
  await page.waitForFunction(()=>window.__SUNDAY__.features.social.line!=null)
  await page.keyboard.down('s')
  await page.waitForFunction(()=>window.__SUNDAY__.speed<-.15)
  await page.waitForTimeout(800)
  await page.keyboard.up('s')
  console.log('pickup',start,'reverse',await page.evaluate(()=>window.__SUNDAY__.position))
  await page.screenshot({path:'captures/social-car.jpg'})
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.features.social.vehicle==null)
  const events=await page.evaluate(()=>window.received)
  for(const [name,e] of events)assert.ok(e.id&&Number.isFinite(e.x+e.z),name)
  for(const name of ['bump','talk','shove','take'])assert.ok(events.some(([type])=>name===type),name)
  assert.equal(events.filter(([name])=>name==='take').length,2)
  assert.equal(await page.evaluate(()=>window.__SUNDAY__.game.input.holds.size),0)
  console.log(events.map(([name,e])=>[name,e.action]))
},{online:0})
