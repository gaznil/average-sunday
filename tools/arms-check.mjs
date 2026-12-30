// Arms keep their length however long the start screen and the character page stay open: node tools/arms-check.mjs   About a minute.
// The fault it guards against grew with every picture drawn, so a few hundred pictures show it.
import {run} from './browser.mjs'
await run(async page=>{
  await page.setViewportSize({width:700,height:500})
  await page.waitForFunction(()=>window.__SUNDAY__.features.menu.introDone)
  const arms=()=>page.evaluate(()=>window.__SUNDAY__.arms())
  const seen=[]
  const look=async name=>{const a=await arms();seen.push(a);console.log(name,a.map(v=>v.toFixed(1)).join(' '))}
  await page.waitForTimeout(500);await look('kite, start')
  for(let i=1;i<4;i++){await page.waitForTimeout(6000);await look(`kite, ${i*6} s`)}
  await page.locator('#menu-character').click();await page.waitForTimeout(2500)
  const rest=await arms();console.log('character page',rest.map(v=>v.toFixed(1)).join(' '))
  await page.waitForTimeout(8000);const later=await arms();console.log('8 s later',later.map(v=>v.toFixed(1)).join(' '))
  const bad=[]
  later.forEach((v,i)=>{if(Math.abs(v-rest[i])>.2) bad.push(`grew on the character page ${rest[i].toFixed(1)} to ${v.toFixed(1)}`)})
  // Reaching for the string may stretch an arm by 12 percent, never more.
  for(const a of seen) a.forEach((v,i)=>{if(v>rest[i]*1.125) bad.push(`too long at the kite: ${v.toFixed(1)}, at rest ${rest[i].toFixed(1)}`)})
  if(bad.length) throw Error(bad.join('\n'))
  console.log('ARMS PASS')
},{off:''})
