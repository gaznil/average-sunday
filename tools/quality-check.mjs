// Changing the picture quality must never break the ground: every spot has to look as it did before, also a spot
// that was out of sight while the quality changed. `node tools/quality-check.mjs` (about a minute); pictures in build/fast-captures/quality-check.
import {mkdir,writeFile} from 'node:fs/promises'
import {run} from './browser.mjs'

const SPOTS=[[8,-24,150],[-14,-20,40],[22,14,250]]
const FOLDER='build/fast-captures/quality-check'
/** Share of the lower half of the picture whose colour changed clearly. People and cars move, so some of it always does. */
const LIMIT=.12
await mkdir(FOLDER,{recursive:true})

await run(async page=>{
  const shoot=async name=>{
    const data=await page.screenshot({type:'jpeg',quality:80})
    await writeFile(`${FOLDER}/${name}.jpg`,data)
    return page.evaluate(async src=>{
      const image=new Image();image.src=src;await image.decode()
      const canvas=new OffscreenCanvas(96,54),pen=canvas.getContext('2d')
      pen.imageSmoothingQuality='high';pen.drawImage(image,0,0,96,54)
      return [...pen.getImageData(0,27,96,27).data]
    },'data:image/jpeg;base64,'+data.toString('base64'))
  }
  const changed=(a,b)=>{
    let n=0
    for(let i=0;i<a.length;i+=4) if(Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2])>42) n++
    return n/(a.length/4)
  }
  const tour=async name=>{
    const seen=[]
    for(const [i,spot] of SPOTS.entries()){
      if(!await page.evaluate(s=>window.__SUNDAY__.place(...s),spot)) throw Error('No room at spot '+spot)
      await page.waitForTimeout(450)
      seen.push(await shoot(`${name}-${i}`))
    }
    return seen
  }
  const before=await tour('0-before'),again=await tour('1-same')
  const rows={same:again.map((x,i)=>changed(before[i],x))}
  // Back to the first spot, so that the others are out of sight during the change.
  for(const step of ['medium','low','high','auto']){
    await page.evaluate(()=>window.__SUNDAY__.place(8,-24,150))
    await page.evaluate(s=>document.querySelector(`[data-quality="${s}"]`).click(),step)
    await page.waitForTimeout(400)
    rows[step]=(await tour(step)).map((x,i)=>changed(before[i],x))
  }
  let bad=false
  for(const [name,list] of Object.entries(rows)){
    const wrong=name!=='same'&&list.some((x,i)=>x>LIMIT+rows.same[i])
    bad||=wrong
    console.log(name.padEnd(7),list.map(x=>(x*100).toFixed(1).padStart(5)+'%').join(' '),wrong?'BROKEN':'ok')
  }
  if(bad) throw Error('The picture breaks when the quality changes')
})
