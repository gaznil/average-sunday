import {run} from './browser.mjs'
await run(async page=>{
  page.on('pageerror',console.error)
  const shot=async name=>{
    await page.waitForTimeout(950)
    await page.screenshot({path:'build/khadi-'+name+'.jpg',quality:93})
  }
  await page.waitForFunction(()=>window.__SUNDAY__.features.khadi.loaded)
  await page.waitForFunction(()=>window.__SUNDAY__.features.maidan.state==='here')
  for(const name of ['street','door','manager','coats','cloth']){
    await page.evaluate(name=>window.__SUNDAY__.setCamera('khadi-'+name),name)
    await shot(name)
  }
  await page.evaluate(()=>{
    const s=window.__SUNDAY__,{door:[x,,z],yaw}=s.features.khadi
    if(!s.place(x-8.4*Math.sin(yaw),z-8.4*Math.cos(yaw),-yaw*180/Math.PI))throw Error('Counter blocked')
    s.setCamera('walk')
  })
  await page.waitForFunction(()=>window.__SUNDAY__.features.khadi.offered)
  await page.keyboard.press('KeyE')
  await shot('spread')
  console.log(await page.evaluate(()=>window.__SUNDAY__.features.khadi))
  await page.keyboard.press('Enter')
  await shot('parcel')
},{online:0,cam:'khadi-door'},{device:{viewport:{width:960,height:540}}})
