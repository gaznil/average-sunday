// node tools/coffee-check.mjs [keyboard|touch]
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {run} from './browser.mjs'

for(const touch of [false,true]){
  const mode=touch?'touch':'keyboard'
  if(process.argv[2]&&process.argv[2]!==mode)continue
  await run(async page=>{
    const read=()=>page.evaluate(()=>window.__SUNDAY__.features.coffee)
    const wait=stage=>page.waitForFunction(stage=>window.__SUNDAY__.features.coffee.stage===stage,stage,{timeout:12000})
    const move=async(key,axis,target)=>{
      await page.keyboard.down('Key'+key)
      try{
        await page.waitForFunction(([axis,target,dir])=>dir*(window.__SUNDAY__.features.coffee.local[axis]-target)>=0,
          [axis,target,'AW'.includes(key)?-1:1],{timeout:13000})
      }catch(e){console.error('Stuck',key,target,await read());throw e}
      finally{await page.keyboard.up('Key'+key)}
      await page.waitForTimeout(480)
    }
    const press=async(key,selector)=>touch?page.locator(selector).tap({timeout:6000}):page.keyboard.press(key)
    const act=()=>press('KeyE','#coffee footer button:last-child')
    const open=()=>press('KeyE','#touch-actions button.primary')
    const wall=async(key,side)=>{
      await page.keyboard.down('Key'+key)
      await page.waitForTimeout(1250)
      await page.keyboard.up('Key'+key)
      await page.waitForTimeout(450)
      const {local:[u,,v]}=await read()
      assert.ok(u>1.5&&side*v>.22&&side*v<.59,'Closed bay leaked or was not reached '+[u,v])
    }
    const start=await read()
    assert.equal(start.draws,0)
    // The footpath ends north of the building. Follow its edge south, then turn into the first bay.
    await page.evaluate(()=>{
      const s=window.__SUNDAY__,{door:[x,,z],yaw}=s.features.coffee,c=Math.cos(yaw),n=Math.sin(yaw)
      if(!s.place(x+c*10.5+n*.68,z-n*10.5+c*.68,-yaw*180/Math.PI))throw Error('Footpath blocked')
      s.game.player.snapView(true)
    })
    await page.waitForTimeout(500)
    await move('A',0,2.22)
    await wall('W',1)
    await move('A',0,.47)
    await move('W',2,-5.1)
    const table=await read()
    assert.ok(table.table&&table.offered,JSON.stringify(table))
    await open()
    await wait('menu')
    await press('Digit2','#coffee section button:nth-of-type(2)')
    assert.equal((await read()).item,1)
    await press('Escape','#coffee footer button:first-child')
    await wait('idle')
    await move('W',2,-6.96)
    const counter=await read()
    assert.ok(counter.counter&&counter.offered&&counter.inside)
    assert.equal(counter.purse,start.purse)
    if(touch)assert.equal(await page.locator('#touch-actions button.primary span').textContent(),'Order')
    await open()
    await wait('menu')
    await act()
    await wait('waiting')
    await wait('eating')
    const served=await read()
    console.log(mode,served)
    assert.equal(served.blend,1)
    assert.ok(served.holding&&served.draws>0&&served.draws<=10&&served.triangles<=15000)
    assert.equal(served.purse,start.purse-15)
    assert.equal(await page.evaluate(()=>window.__SUNDAY__.features.hotel.order.purse),served.purse)
    if(touch)assert.ok(!await page.locator('#touch-actions button.primary').isVisible())
    let peak=served.triangles
    for(let i=1;i<=3;i++){
      await act()
      await page.waitForFunction(i=>window.__SUNDAY__.features.coffee.bites===i,i,{timeout:3000})
      const cost=await page.evaluate(async()=>{
        const start=performance.now()
        let triangles=0,draws=0
        while(performance.now()-start<940){
          await new Promise(requestAnimationFrame)
          const room=window.__SUNDAY__.features.coffee
          triangles=Math.max(triangles,room.triangles)
          draws=Math.max(draws,room.draws)
        }
        return {triangles,draws}
      })
      assert.ok(cost.draws<=10&&cost.triangles<=15000)
      peak=Math.max(peak,cost.triangles)
    }
    await wait('paying')
    assert.ok((await read()).level<.1)
    await act()
    await wait('idle')
    assert.equal((await read()).holding,false)
    await move('S',2,-.92)
    await move('D',0,1.67)
    await wall('S',-1)
    await move('A',0,.93)
    await move('S',2,.54)
    const outside=await read()
    assert.ok(!outside.inside&&!outside.offered&&!outside.blend)
    console.log(mode,'peak triangles',peak,'walked out',outside.local)
  },{online:0,scale:.8333,touch:Number(touch)},{
    device:{hasTouch:touch,viewport:touch?{width:844,height:390}:{width:1080,height:608}},
    async before(page){
      // An older worktree phone overlay may predate the split clips in the main public folder.
      if(touch)await page.route(/\/assets\/phone\/people\/(solo|crowd)-rocketbox-anims-(male|female)\.glb$/,route=>{
        const path='public'+new URL(route.request().url()).pathname
        return !existsSync(path)&&existsSync('../../'+path)?route.fulfill({path:'../../'+path}):route.continue()
      })
    },
  })
}
