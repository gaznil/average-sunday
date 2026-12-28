// No two things on the screen lie on each other: node tools/bar-check.mjs   On foot and riding, on a wide screen, a laptop and two phones.
import {run} from './browser.mjs'
import assert from 'node:assert/strict'

const SIZES=[['wide',1920,1080],['laptop',1280,640],['phone',390,844],['turned',844,390]]
await run(async page=>{
  const bad=[]
  // Everything a player can have at once, also what only shows online or in the tea shop.
  const show=()=>page.evaluate(()=>{for(const id of ['quick','hotel-purse','calm']){const e=document.getElementById(id);if(e) e.hidden=false}})
  const look=()=>page.evaluate(()=>{
    const seen=[...document.querySelectorAll('#bar>div>*,#minimap,#map-expand,#map-north,#map-banner,#meter:not(.off),#use:not(.far),#keys')].filter(e=>e.checkVisibility({checkOpacity:true}))
      .map(e=>{const r=e.getBoundingClientRect();return {id:e.id,l:r.left,t:r.top,r:r.right,b:r.bottom}})
    const out=[],inside=new Set(['minimap map-expand','minimap map-north'])
    for(const [i,a] of seen.entries()){
      if(a.l<-1||a.t<-1||a.r>innerWidth+1||a.b>innerHeight+1) out.push(a.id+' off the screen')
      for(const b of seen.slice(i+1)) if(!inside.has(a.id+' '+b.id)&&!inside.has(b.id+' '+a.id)&&Math.min(a.r,b.r)-Math.max(a.l,b.l)>1&&Math.min(a.b,b.b)-Math.max(a.t,b.t)>1) out.push(a.id+' on '+b.id)
    }
    return {out,seen:seen.map(s=>s.id)}
  })
  for(const riding of [false,true]){
    if(riding){
      await page.evaluate(()=>{const g=window.__SUNDAY__.game,s=g.ride.scooters[0];for(let i=0;i<20;i++) if(window.__SUNDAY__.place(s.x+Math.sin(i)*1.2,s.z+Math.cos(i)*1.2,0)) break})
      await page.waitForTimeout(300);await page.keyboard.press('e')
      await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:5000})
    }
    for(const [name,width,height] of SIZES){
      await page.setViewportSize({width,height});await show()
      // Phones have their own layout.
      await page.evaluate(on=>document.body.classList.toggle('sunday-touch',on),/phone|turned/.test(name));if(/phone|turned/.test(name)) await page.evaluate(()=>{document.getElementById('calm').hidden=true});await page.waitForTimeout(250);await show()
      const {out,seen}=await look()
      bad.push(...out.map(o=>`${name} ${riding?'riding':'on foot'}: ${o}`))
      console.log(name,riding?'riding':'on foot',seen.join(' '))
      await page.screenshot({path:`captures/bar-${riding?'ride':'foot'}-${name}.jpg`,type:'jpeg',quality:75})
    }
    await page.setViewportSize({width:1920,height:1080})
  }
  assert.deepEqual(bad,[])
  console.log('bar passed')
})
