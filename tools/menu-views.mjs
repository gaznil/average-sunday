// The start screen in every size and list: node tools/menu-views.mjs [time=evening]   Saves captures/view-*.png, about a minute.
import {run} from './browser.mjs'
const extra=Object.fromEntries(new URLSearchParams(process.argv[2]??''))
await run(async page=>{
  await page.waitForFunction(()=>window.__SUNDAY__.features.menu.introDone)
  const shot=async(name,cat,wait=900)=>{if(cat)await page.locator(`[data-cat="${cat}"]`).click();await page.waitForTimeout(wait);await page.screenshot({path:`captures/view-${name}.png`})}
  await shot('desk-body');
  // A costume settles top and bottom, so the other lists are looked at on an ordinary person.
  await page.locator('[data-opt="body-0"]').click();await shot('desk-top','top');await shot('desk-helmet','helmet')
  await page.setViewportSize({width:1366,height:768});await shot('laptop-bottom','bottom')
  await page.setViewportSize({width:390,height:844});await shot('phone-body','body');await shot('phone-hair','hair')
  await page.setViewportSize({width:844,height:390});await shot('side-bottom','bottom')
  const wide=await page.evaluate(()=>[...document.querySelectorAll('#menu-root button,#menu-root input')].filter(b=>b.offsetParent&&b.scrollWidth>b.clientWidth+1&&!b.classList.contains('menu-turn-btn')).map(b=>b.textContent||b.id))
  console.log('cut off:',wide)
},{off:'',...extra})
