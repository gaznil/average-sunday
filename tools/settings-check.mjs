// Settings, key hints and subtitles. node tools/settings-check.mjs   Pictures in captures/settings.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {run} from './browser.mjs'

await mkdir('captures/settings',{recursive:true})
await run(async page=>{
  const shot=name=>page.screenshot({path:`captures/settings/${name}.jpg`,type:'jpeg',quality:82})
  const now=place=>page.locator(`#set-${place} [aria-checked=true]`).textContent()
  const open=()=>page.locator('#settings').isVisible()
  assert(await page.locator('#keys').isVisible(),'the keys are not shown the first time')
  await shot('first-time')
  await page.keyboard.press('Escape')
  assert(await open(),'Esc does not open the settings');await page.waitForTimeout(450)
  await shot('open')
  const from=await page.evaluate(()=>window.__SUNDAY__.position)
  await page.keyboard.down('w');await page.waitForTimeout(400);await page.keyboard.up('w')
  assert.deepEqual(await page.evaluate(()=>window.__SUNDAY__.position),from,'the player walks behind the settings')
  for(const [place,value,label] of [['quality','medium','Medium'],['quality','auto','Auto'],['view','first','First person'],['view','third','Third person'],['effects','off','Off'],['sound','off','Off'],['subtitles','on','On']]){
    await page.locator(`#set-${place} [data-${place}=${value}]`).click()
    assert.equal(await now(place),label)
  }
  await page.keyboard.press('Escape')
  assert(!await open(),'Esc does not close the settings')
  /** Stand in front of somebody and talk. */
  const talk=async()=>{
    await page.evaluate(()=>{
      const s=window.__SUNDAY__
      for(const p of s.game.people) if(!p.routine.child&&!p.routine.crossing&&!p.length) for(let a=0;a<6.3;a+=.5)
        if(s.place(p.x+Math.sin(a)*1.3,p.z+Math.cos(a)*1.3,180-a*180/Math.PI+180)) return
      throw Error('nobody to talk to')
    })
    await page.waitForFunction(()=>window.__SUNDAY__.features.social.near,null,{timeout:4000})
    await page.keyboard.press('f')
    await page.waitForFunction(()=>window.__SUNDAY__.features.social.line,null,{timeout:4000})
    await page.waitForTimeout(500)
  }
  await talk()
  assert(await page.locator('#social .said').isVisible(),'subtitles are on but nothing is written')
  await shot('subtitles-on')
  // Another visit: hints are known now, subtitles off as for everybody.
  await page.evaluate(()=>{localStorage.setItem('sunday-hints',JSON.stringify({foot:1,ride:1,F:2,G:2,M:2,E:2}));localStorage.setItem('sunday-subtitles','0')})
  await page.reload()
  await page.waitForFunction(()=>window.__SUNDAY__?.ready,null,{timeout:60000})
  assert.equal(await now('sound'),'Off','sound choice not remembered');assert.equal(await now('effects'),'Off')
  await talk()
  assert(!await page.locator('#social .said').isVisible(),'a caption although subtitles are off')
  assert(!await page.locator('#keys').isVisible(),'the keys come a second time')
  assert(!await page.locator('#offers [data-offer=street-F]').isVisible())
  await shot('clean')
})
console.log('settings passed')
