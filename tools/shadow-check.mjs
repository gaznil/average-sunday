// The kept shadows against redrawing everything: node tools/shadow-check.mjs   Same places, same picture? Saves captures/shadow-*.jpg
import {run} from './browser.mjs'
import assert from 'node:assert/strict'

const PLACES=[[0,-17.4,180],[13,-18,90],[-25,-20,300],[25,17,60],[-9,27,20]]
await run(async page=>{
  const old=/kept=0/.test(process.argv[2]??''),name=old?'old':'new'
  const on=await page.evaluate(()=>window.__SUNDAY__.game.shadows?.read())
  assert(old||on&&on.kept>20,'Nothing is kept: '+JSON.stringify(on))
  for(const [i,[x,z,h]] of PLACES.entries()){
    await page.evaluate(([x,z,h])=>window.__SUNDAY__.place(x,z,h),[x,z,h]);await page.waitForTimeout(500)
    await page.screenshot({path:`captures/shadow-${i}-${name}.jpg`,type:'jpeg',quality:80})
  }
  // Walk through several copies: nothing may flash. The share of kept things must stay high.
  await page.evaluate(()=>window.__SUNDAY__.place(0,-17.4,180))
  await page.keyboard.down('Shift');await page.keyboard.down('w')
  const seen=[]
  for(let i=0;i<40;i++){await page.waitForTimeout(100);seen.push(await page.evaluate(()=>window.__SUNDAY__.game.shadows?.read().kept??0))}
  await page.keyboard.up('w');await page.keyboard.up('Shift')
  await page.screenshot({path:`captures/shadow-run-${name}.jpg`,type:'jpeg',quality:80})
  console.log(on,'kept while running',Math.min(...seen),'to',Math.max(...seen),await page.evaluate(()=>[window.__SUNDAY__.drawCalls,window.__SUNDAY__.triangles]))
},Object.fromEntries(new URLSearchParams(process.argv[2]??'')))
