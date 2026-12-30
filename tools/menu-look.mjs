// The scene of the start menu in every weather, for judging: node tools/menu-look.mjs   Saves captures/hill-*.png, half a minute.
import {run} from './browser.mjs'
await run(async page=>{
  await page.setViewportSize({width:1280,height:720})
  for(const [name,q] of [['sunny',''],['evening','time=evening'],['rain','rain=1']]){
    if(q) await page.goto('http://127.0.0.1:5182/?'+q)
    await page.waitForFunction(()=>window.__SUNDAY__?.lobby);await page.waitForTimeout(2600)
    await page.screenshot({path:`captures/hill-${name}.png`})
    await page.locator('#menu-character').click();await page.waitForTimeout(2300);await page.screenshot({path:`captures/hill-${name}-front.png`})
  }
},{off:''})
