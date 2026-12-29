// The start menu and the character screen in every size: node tools/menu-views.mjs [time=evening] [only=side]   Saves captures/view-*.png, under a minute.
import {run} from './browser.mjs'
const extra=Object.fromEntries(new URLSearchParams(process.argv[2]??'')),only=extra.only
delete extra.only
await run(async page=>{
  await page.waitForFunction(()=>window.__SUNDAY__.features.menu.introDone)
  const shot=async(name,wait=700)=>{await page.waitForTimeout(wait);await page.screenshot({path:`captures/view-${name}.png`})}
  const cut=async name=>{const bad=await page.evaluate(()=>[...document.querySelectorAll('#menu-home:not(.away) :is(button,a,p,span),#menu-root:not(.away) :is(button,input)')].filter(b=>b.offsetParent&&!b.classList.contains('menu-turn-btn')).filter(b=>{const r=b.getBoundingClientRect();return b.scrollWidth>b.clientWidth+2&&b.clientWidth||r.left<-1||r.right>innerWidth+1||(!b.closest('.menu-options')&&!b.closest('.menu-cats')&&(r.top<-1||r.bottom>innerHeight+1))}).map(b=>b.textContent.trim()||b.id));if(bad.length) console.log('cut off,',name,bad)}
  const sizes={desk:[1920,1080],laptop:[1366,768],side:[844,390],phone:[390,844]}
  for(const [name,[width,height]] of Object.entries(sizes)){
    if(only&&only!==name) continue
    await page.setViewportSize({width,height});await shot(name+'-home',1500);await cut(name)
    if(name==='desk'){await page.locator('#menu-friends').hover();await shot('desk-friends',2600)}
    await page.locator('#menu-character').click();await page.locator('[data-opt="body-0"]').click();await shot(name+'-character',2300);await cut(name+' character')
    await page.locator('[data-cat="top"]').click();await shot(name+'-top')
    await page.locator('[data-cat="hair"]').click();await shot(name+'-hair',1500)
    await page.locator('[data-cat="body"]').click();await page.locator('#menu-done').click()
    if(name!=='laptop'){await page.waitForTimeout(900);await page.locator('#menu-settings').click();await shot(name+'-settings');await page.locator('#settings .back').click()}
  }
},{off:'',...extra})
