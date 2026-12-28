// The owner's own complaints seen again from the same spots, for a before and after: node tools/same-view.mjs   Pictures in captures/judge.
import {run} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
await mkdir('captures/judge',{recursive:true})
await run(async page=>{
  await page.evaluate(()=>{const s=window.__SUNDAY__,{x,z}=s.game.ride.scooters[0];for(let a=0;a<6.3;a+=.3) if(s.place(x+Math.sin(a)*1.35,z+Math.cos(a)*1.35)) return})
  await page.waitForTimeout(300);await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:5000})
  if(!await page.evaluate(()=>window.__SUNDAY__.game.player.first)) await page.keyboard.press('v')
  // Jacket and scarf, as in the owner's picture.
  await page.evaluate(()=>window.__SUNDAY__.game.person.dress({body:1,top:1,bottom:0}))
  const put=back=>page.evaluate(async back=>{
    const {routes}=await import('/src/world/traffic/routes.ts'),s=window.__SUNDAY__,m=s.game.ride.mine
    let best=null
    for(const r of routes) for(let i=r.leaves;i<r.x.length-1;i++){const d=Math.hypot(r.x[i]+126,r.z[i]+82);if(!best||d<best.d) best={d,r,i}}
    const {r,i}=best,k=i-back
    m.x=r.x[k];m.z=r.z[k];m.y=0;m.v=0;m.steer=0;m.yaw=Math.atan2(r.x[k+1]-r.x[k-1],r.z[k+1]-r.z[k-1])
    m.body.setTranslation({x:m.x,y:m.y+.8,z:m.z})
    s.game.input.look.heading=Math.PI-m.yaw
    return {at:[m.x,m.z],off:best.d}
  },back)
  for(const [name,back] of [['taluk-far',40],['taluk-near',22]]){
    console.log(name,await put(back));await page.waitForTimeout(1500);await page.screenshot({path:`captures/judge/${name}.jpg`,type:'jpeg',quality:88})
  }
  await page.keyboard.press('v');await page.waitForTimeout(900);await page.screenshot({path:'captures/judge/taluk-behind.jpg',type:'jpeg',quality:88})
},{time:'evening'})
