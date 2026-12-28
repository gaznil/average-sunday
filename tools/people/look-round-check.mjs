// Looking round while driving: the mouse turns the view, it stays while the mouse is busy, and it comes back while driving on.
// node tools/people/look-round-check.mjs   Pictures in captures/look-round.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {run} from '../browser.mjs'

await mkdir('captures/look-round',{recursive:true})
await run(async page=>{
  const seen=await page.evaluate(()=>{
    const s=window.__SUNDAY__
    for(const kind of ['auto','car','bus']) for(const v of s.game.traffic.vehicles){
      if(v.kind!==kind||!v.parked) continue
      for(const side of [1,-1]){
        const door=v.model.door,lateral=side*(v.model.drive.half.x+.75)
        if(s.place(v.x+Math.sin(v.yaw)*door+Math.cos(v.yaw)*lateral,v.z+Math.cos(v.yaw)*door-Math.sin(v.yaw)*lateral,0)) return v.id
      }
    }
    return null
  })
  assert.notEqual(seen,null,'no parked vehicle to get into')
  await page.waitForFunction(()=>window.__SUNDAY__.features.social.offer!=null,null,{timeout:4000})
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.features.social.vehicle!=null,null,{timeout:6000})
  /** Degrees between where the camera looks and where the vehicle points. */
  const aside=()=>page.evaluate(()=>{
    const {camera,traffic}=window.__SUNDAY__.game,v=traffic.vehicles[window.__SUNDAY__.features.social.vehicle],m=camera.matrixWorld.elements
    const a=Math.atan2(-m[8],-m[10])-v.yaw
    return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))*180/Math.PI
  })
  const drag=async()=>{
    await page.mouse.move(900,480);await page.mouse.down()
    await page.mouse.move(1200,500,{steps:8});await page.mouse.up()
  }
  for(const view of ['behind','inside']){
    if(view==='inside') await page.keyboard.press('v')
    await page.keyboard.down('w');await page.waitForTimeout(1500)
    const straight=await aside()
    await drag();await page.waitForTimeout(120)
    const turned=await aside()
    await page.screenshot({path:`captures/look-round/${view}.jpg`,type:'jpeg',quality:80})
    await page.waitForTimeout(2700)
    const back=await aside()
    await page.keyboard.up('w')
    console.log(view,'straight',straight.toFixed(0),'turned',turned.toFixed(0),'back',back.toFixed(0),'degrees')
    assert(straight<14,'does not look ahead');assert(turned>50,'the mouse does not turn the view');assert(back<14,'does not come back')
  }
})
console.log('look round passed')
