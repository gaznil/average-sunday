// node tools/traffic/approach.mjs [name]   Each vehicle from 6 to 70 m, cut out and scaled to the same size, one row each: captures/approach-<name>.jpg
// A version that is swapped too early shows as a jump along the row. Prints how much neighbours differ (0 to 255).
import {run} from '../browser.mjs'
import {autoStand,bus,carrier,cars} from '../../src/world/street/placements.ts'
const name=process.argv[2]||'now',far=[7,11,16,21,28,40,60]
const things=[['bus',bus,2.9,-2.6,1.6],['auto',autoStand[0],1.15,2.55,.85],['car',cars[1],1.25,2.5,.8],['carrier',carrier,1.4,2.5,.95]]
await run(async page=>{
  const rows=[]
  for(const [,p,size,turn,y] of things){
    const a=p.yaw+turn,row=[]
    for(const d of far){
      // The lens grows with the distance, so that the thing itself stays equally large. The eye stays at its height.
      const fov=2*Math.atan(size/d)*180/Math.PI
      await page.evaluate(([eye,to,fov,near])=>new Promise(done=>{
        const s=window.__SUNDAY__,c=s.game.camera
        window.look=()=>{c.position.set(...eye);c.lookAt(...to);if(c.fov!==fov){c.fov=fov;c.near=near;c.updateProjectionMatrix()}}
        if(!window.hooked){const old=c.updateMatrixWorld;c.updateMatrixWorld=function(...x){window.look();old.apply(this,x)};window.hooked=1
          document.querySelectorAll('body > *').forEach(e=>{if(e.tagName!=='CANVAS'&&!e.querySelector('canvas'))e.style.display='none'})}
        let n=0;const wait=()=>++n>5?done():requestAnimationFrame(wait);wait()
      }),[[p.x+Math.sin(a)*d,(p.y??0)+y+d*.04,p.z+Math.cos(a)*d],[p.x,(p.y??0)+y,p.z],fov,Math.max(.1,d-(size>2?7:3.2))]) // Whatever stands in between is cut away.
      row.push((await page.screenshot({type:'jpeg',quality:90,clip:{x:420,y:0,width:1080,height:1080}})).toString('base64'))
    }
    rows.push(row)
  }
  await page.goto('about:blank');await page.setViewportSize({width:far.length*270,height:rows.length*270})
  await page.setContent('<body style="margin:0;font-size:0">'+rows.flat().map(s=>`<img width=270 height=270 src="data:image/jpeg;base64,${s}">`).join(''))
  const jumps=await page.evaluate(async width=>{
    const all=[...document.images];await Promise.all(all.map(i=>i.decode()))
    const data=all.map(i=>{const c=new OffscreenCanvas(90,90).getContext('2d');c.drawImage(i,0,0,90,90);return c.getImageData(22,26,46,38).data})
    return data.map((d,i)=>i%width?Math.round(d.reduce((s,v,k)=>s+Math.abs(v-data[i-1][k]),0)/d.length*10)/10:null)
  },far.length)
  things.forEach(([n],i)=>console.log(n.padEnd(8),jumps.slice(i*far.length+1,(i+1)*far.length).join('  ')))
  await page.screenshot({path:`captures/approach-${name}.jpg`,type:'jpeg',quality:88})
},{online:0,quality:'high',mirror:0})
