// How the person stands in the start menu, from front, side and back: node tools/menu-stance.mjs   Half a minute. Saves captures/stance.png and prints the lean.
import {run} from './browser.mjs'
import {execFileSync} from 'node:child_process'
await run(async page=>{
  await page.setViewportSize({width:700,height:900})
  await page.waitForFunction(()=>window.__SUNDAY__.features.menu.introDone)
  await page.locator('#menu-character').click()
  await page.addStyleTag({content:'#menu-root,#menu-drag{opacity:0!important}'})
  await page.evaluate(()=>window.__SUNDAY__.pick([.52,.62]))
  const click=o=>page.evaluate(o=>document.querySelector(o)?.click(),o)
  for(const b of [0,4,6,9]){
    await click(`[data-opt="body-${b}"]`);await page.waitForTimeout(1500)
    for(const [i,k] of [0,1,2].entries()){await page.screenshot({path:`captures/stance-${b}-${i}.png`});await page.keyboard.press('KeyE');await page.keyboard.press('KeyE');await page.waitForTimeout(700)}
    await page.keyboard.press('KeyQ');await page.keyboard.press('KeyQ');await page.keyboard.press('KeyQ');await page.keyboard.press('KeyQ');await page.keyboard.press('KeyQ');await page.keyboard.press('KeyQ');await page.waitForTimeout(500)
    console.log(b,JSON.stringify(await page.evaluate(()=>window.__SUNDAY__.stance?.())))
  }
},{off:''})
execFileSync('python',['-c',`
from PIL import Image
s=Image.new('RGB',(350*6,450*2))
for k,b in enumerate([0,4,6,9]):
    for i in range(3): s.paste(Image.open(f'captures/stance-{b}-{i}.png').convert('RGB').resize((350,450)),((k%2*3+i)*350,k//2*450))
s.save('captures/stance.png')`])
