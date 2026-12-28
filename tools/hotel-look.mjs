// node tools/hotel-look.mjs   Pictures of one whole order in the tea shop: captures/order-0.png and on.
import {run} from './browser.mjs'
await run(async page=>{
  await page.evaluate(()=>{const s=window.__SUNDAY__,{door:[x,,z],yaw}=s.features.hotel,c=Math.cos(yaw),n=Math.sin(yaw)
    for(const [u,v] of [[-.25,-4.45],[-.45,-4.45],[0,-4.55],[-.65,-4.35]]) if(s.place(x+c*u+n*v,z-n*u+c*v,yaw*180/Math.PI)){s.setCamera('walk');break}})
  let i=0;const shot=async ms=>{await page.waitForTimeout(ms);await page.screenshot({path:`captures/order-${i++}.png`})}
  const stage=name=>page.waitForFunction(n=>window.__SUNDAY__.features.hotel.order.stage===n,name,{timeout:9000})
  await shot(1200)
  await page.keyboard.press('KeyE');await page.keyboard.press('Digit1');await page.keyboard.press('Digit3');await shot(700)
  await page.keyboard.press('Enter');await shot(1800)
  await stage('eating');await shot(900)
  for(let k=0;k<2;k++){await page.keyboard.press('KeyE');await page.waitForTimeout(700)}
  await shot(100)
  for(let k=0;k<5;k++){if(await page.evaluate(()=>window.__SUNDAY__.features.hotel.order.stage)==='paying')break;await page.keyboard.press('KeyE');await page.waitForTimeout(500)}
  await shot(300)
},{online:0,scale:'0.8333'})
