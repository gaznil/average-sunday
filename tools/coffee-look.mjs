// node tools/coffee-look.mjs
import {run} from './browser.mjs'
await run(async page=>{
  const shot=async name=>{
    await page.waitForTimeout(780)
    console.log(name,await page.evaluate(()=>window.__SUNDAY__.features.coffee))
    await page.screenshot({path:'build/coffee-'+name+'.jpg',quality:93})
  }
  await shot('day')
  for(const name of ['street','door','counter','table']){
    await page.evaluate(name=>window.__SUNDAY__.setCamera('coffee-'+name),name)
    await shot(name)
  }
  await page.evaluate(()=>{
    const s=window.__SUNDAY__,{door:[x,,z],yaw}=s.features.coffee
    if(!s.place(x+.75*Math.cos(yaw)-7*Math.sin(yaw),z-.75*Math.sin(yaw)-7*Math.cos(yaw),-yaw*180/Math.PI))throw Error('Counter blocked')
    s.setCamera('walk')
  })
  await page.waitForFunction(()=>window.__SUNDAY__.features.coffee.offered)
  await page.keyboard.press('KeyE')
  await shot('menu')
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.__SUNDAY__.features.coffee.stage==='eating')
  await shot('served')
  await page.keyboard.press('KeyE')
  await page.waitForTimeout(180)
  await page.screenshot({path:'build/coffee-sip.jpg',quality:93})
},{online:0,cam:'coffee-across'},{device:{viewport:{width:1200,height:675}}})
await run(async page=>{
  await page.waitForTimeout(850)
  await page.screenshot({path:'build/coffee-evening.jpg',quality:93})
},{online:0,time:'evening',cam:'coffee-across'},{device:{viewport:{width:1200,height:675}}})
