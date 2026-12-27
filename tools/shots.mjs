import {run,read} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const start=performance.now()
await run(async page=>{
  const dir='captures/shots'
  await mkdir(dir,{recursive:true})
  const shots={}
  // The light from the sky picture arrives some frames after the first one.
  await page.waitForTimeout(2500)
  for(const spot of (await read(page)).spots){
    await page.evaluate(spot=>{
      window.__SUNDAY__.setCamera(spot)
      return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
    },spot)
    await page.screenshot({path:dir+'/'+spot+'.png'})
    shots[spot]=await read(page)
  }
  await writeFile(dir+'/shots.json',JSON.stringify(shots,null,2))
  console.log(Object.keys(shots),shots.overview)
},{scale:'0.8333',time:'evening',rain:'1'})
const elapsed=performance.now()-start
console.log('shots ms',elapsed)
if(elapsed>=60000)throw Error('Capture budget exceeded')
