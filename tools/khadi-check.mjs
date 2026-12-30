import assert from 'node:assert/strict'
import {run} from './browser.mjs'

for(const touch of [false,true]){
  const mode=touch?'touch':'keyboard'
  if(process.argv[2]&&process.argv[2]!==mode)continue
  await run(async page=>{
    const read=()=>page.evaluate(()=>window.__SUNDAY__.features.khadi)
    const start=await read()
    assert.equal(start.loaded,false)
    const move=async(key,target)=>{
      await page.keyboard.down(key)
      try{
        await page.waitForFunction(([target,sign])=>sign*(window.__SUNDAY__.features.khadi.local[2]-target)>=0,
          [target,key==='KeyW'?-1:1],{timeout:16000})
      }catch(e){console.error('Blocked',await read());throw e}
      finally{await page.keyboard.up(key)}
      await page.waitForTimeout(350)
    }
    await page.evaluate(()=>{
      const s=window.__SUNDAY__,{door:[x,,z],yaw}=s.features.khadi
      if(!s.place(x+3*Math.sin(yaw),z+3*Math.cos(yaw),-yaw*180/Math.PI))throw Error('Gate blocked')
      s.game.player.snapView(true)
    })
    await page.waitForFunction(()=>window.__SUNDAY__.features.khadi.loaded)
    await move('KeyW',-8.45)
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(760)
    await page.keyboard.up('KeyW')
    const counter=await read()
    assert.ok(counter.local[2]>-9.33&&counter.local[2]<-8.85,JSON.stringify(counter))
    assert.ok(counter.offered&&counter.inside,JSON.stringify(counter))
    const primary=page.locator('#touch-actions button.primary')
    if(touch){
      assert.equal(await primary.locator('span').textContent(),'Cloth')
      await primary.tap()
    }else await page.keyboard.press('KeyE')
    const press=(n,key)=>touch?page.locator('#khadi button').nth(n).tap({timeout:4000}):page.keyboard.press(key)
    const panel=page.locator('#khadi')
    for(const [i,price] of [120,160,200].entries()){
      if(i)await press(0,'KeyE')
      await page.waitForFunction(i=>{
        const k=window.__SUNDAY__.features.khadi
        return k.open&&k.item===i&&k.spread===1
      },i,{timeout:6000})
      assert.ok((await panel.locator('[role=status]').textContent()).includes('₹'+price))
      assert.ok(await panel.evaluate(el=>el.getBoundingClientRect().left>=innerWidth*2/3))
      assert.equal((await read()).purse,start.purse)
    }
    await press(1,'Enter')
    const paid=await read()
    assert.equal(paid.bought,2)
    assert.equal(paid.purse,start.purse-200)
    assert.equal(await page.evaluate(()=>window.__SUNDAY__.features.hotel.order.purse),paid.purse)
    await press(2,'Escape')
    await page.waitForFunction(()=>window.__SUNDAY__.features.khadi.offered)
    if(touch)await primary.tap()
    else await page.keyboard.press('KeyE')
    await page.waitForFunction(()=>window.__SUNDAY__.features.khadi.spread===1)
    assert.ok(await panel.locator('button').nth(1).isDisabled())
    const peak=await read()
    assert.equal(peak.purse,paid.purse)
    assert.ok(peak.triangles<=15000&&peak.draws<=10&&peak.draws>2)
    await press(2,'Escape')
    await move('KeyS',2)
    const left=await read()
    assert.ok(!left.inside&&!left.offered&&!left.open&&left.bought===2)
    console.log(mode,'peak',peak,'outside',left.local)
    await page.evaluate(()=>window.__SUNDAY__.place(0,-17.4))
    await page.waitForFunction(()=>!window.__SUNDAY__.features.khadi.loaded,null,{timeout:4000})
  },{online:0,touch:Number(touch),scale:.8333},{device:{hasTouch:touch,
    viewport:touch?{width:844,height:390}:{width:1080,height:608}}})
}
