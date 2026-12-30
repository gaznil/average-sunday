// node tools/look-at.mjs "x,y,z,tx,ty,tz" ...   Pictures from any place, for judging one corner: captures/at-0.png and on.
import {run} from './browser.mjs'
await run(async page=>{
  await page.waitForTimeout(1500)
  for(const [i,where] of process.argv.slice(2).entries()){
    await page.evaluate(w=>{const n=w.split(',').map(Number);window.__SUNDAY__.spotAt([n.slice(0,3),n.slice(3,6)]);return new Promise(d=>requestAnimationFrame(()=>requestAnimationFrame(()=>d())))},where)
    await page.waitForTimeout(150);await page.screenshot({path:`captures/at-${i}.png`})
  }
},{scale:'0.8333',...Object.fromEntries(new URLSearchParams(process.env.Q??''))})
