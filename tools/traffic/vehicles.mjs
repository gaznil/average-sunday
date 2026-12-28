// node tools/traffic/vehicles.mjs [tag] [--offline]
// Compare the same close, pavement and across-the-road views after a shape change.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {run} from '../browser.mjs'
import {car} from '../../src/world/street/car.ts'
import * as fleet from '../../src/world/street/fleet.ts'
import {autoBody} from '../../src/world/street/vehicles.ts'
import {autorickshaw,bus,carrier,cars} from '../../src/world/street/placements.ts'

const models = [
  ['auto',autorickshaw,autoBody,[2.63,1.30,1.70],.93],
  ['bus',bus,fleet.privateBus,[10.50,2.50,3.10],1.53],
  ['hatch',cars[1],(add,far,glaze)=>car(add,false,1,far,glaze),[3.655,1.62,1.675],.98],
  ['sedan',cars[0],(add,far,glaze)=>car(add,true,1,far,glaze),[3.995,1.735,1.525],.98],
  ['carrier',carrier,fleet.goods,[3.80,1.50,1.845],1.09],
]
const baseline=process.argv.includes('--baseline')
if(!baseline){
  const counts={}
  for(const [name,,build,size,belt] of models) {
    const levels = [false,true].map(far => {
      const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity]
      let triangles=0, windows=0
      const add=g=>{
        const p=g.getAttribute('position')
        triangles+=(g.index?.count??p.count)/3
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
          // Width at the belt excludes external mirrors. Length and height include trim.
          if(y<belt) {min[0]=Math.min(min[0],x);max[0]=Math.max(max[0],x)}
          min[1]=Math.min(min[1],y);max[1]=Math.max(max[1],y)
          min[2]=Math.min(min[2],z);max[2]=Math.max(max[2],z)
        }
      }
      build((_surface,g)=>add(g),far,far?undefined:g=>{
        windows+=(g.index?.count??g.getAttribute('position').count)/3
        add(g)
      })
      const bounds = [max[2]-min[2],max[0]-min[0],max[1]-min[1]]
      bounds.forEach((n,i)=>assert(Math.abs(n/size[i]-1)<.03,`${name} ${far?'far':'near'} axis ${i}: ${n} vs ${size[i]} m`))
      assert(Math.abs(min[1])<.025,`${name} tyres above ground: ${min[1]}`)
      return {triangles,windows,bounds:bounds.map(n=>+n.toFixed(3))}
    })
    assert(levels[0].windows>0,`${name} has no real glazing`)
    assert(levels[1].triangles<levels[0].triangles*.75,`${name} far mesh too expensive`)
    counts[name]=levels
  }
  const {cabinFigure}=await import('../../src/world/traffic/index.ts')
  const figures=Object.fromEntries(['rest','drive','hold'].map(p=>[p,cabinFigure(p).getAttribute('position').count/3]))
  for(const n of Object.values(figures)) assert(n<=350,`Figure costs ${n} triangles`)
  const busWithPeople=counts.bus[0].triangles+fleet.busSignGeometry().getAttribute('position').count/3+10*figures.hold
  assert(busWithPeople<=15000,`Occupied bus costs ${busWithPeople} triangles`)
  console.log(JSON.stringify({models:counts,figures,busWithPeople}))
}

if(!process.argv.includes('--offline')){
  const tag=process.argv.slice(2).find(s=>!s.startsWith('--'))??'fleet'
  const rows=[]
  await run(async page=>{
    const shot = async(name,p,range,azimuth,y,ty) => {
      const a=p.yaw+azimuth, point=[[p.x+Math.sin(a)*range,y,p.z+Math.cos(a)*range],[p.x,ty,p.z]]
      const result=await page.evaluate(point=>new Promise(resolve=>{
        const game=window.__SUNDAY__
        game.spotAt(point)
        const samples=[]
        function frame(){
          const {drawCalls,triangles,features}=game
          samples.push({drawCalls,triangles,vehicles:features.vehicles})
          if(samples.length<6) requestAnimationFrame(frame)
          else resolve(samples.slice(2))
        }
        requestAnimationFrame(frame)
      }),point)
      if(!baseline) await page.screenshot({path:`captures/${tag}-${name}-${range}.png`})
      rows.push({name,range,maxDrawCalls:Math.max(...result.map(x=>x.drawCalls)),
        maxTriangles:Math.max(...result.map(x=>x.triangles)),...result.at(-1)})
      return result.at(-1).vehicles
    }
    for(const [name,p] of models){
      const front=name==='auto'?-.68:.81
      for(const range of [3,8,25]){
        const y=name==='bus'?2.08:range===25?2.18:1.44
        const ty=name==='bus'?1.65:name==='carrier'?1.01:.86
        const across = {bus:-2.61,hatch:-.71,sedan:-2.99,carrier:.81}
        const stats=await shot(name,p,range,range===25?across[name]??front:front,y,ty)
        if(baseline) continue
        assert(stats && stats.near+stats.far===19,`Missing cabin batches at ${name} ${range} m`)
        if(name==='auto'){
          assert.equal(stats.hero,range===25?'far':'near')
          if(range===3) assert(stats.people>0 && stats.glassTriangles>0,'Missing waiting driver or windscreen')
        }
        if(name==='bus'&&range===8) assert(stats.holding>=2,'Missing passengers at the bus window bars')
        if(name==='hatch'&&range===3) assert(stats.people>0,'Missing hatchback driver')
      }
    }
    await shot('auto-rear',autorickshaw,3,2.36,1.5,.85)
  },{scale:'0.8333',time:'evening',rain:'1'})
  if(!baseline) await run(async page=>{
    await page.waitForFunction(()=>window.__SUNDAY__.features.menu?.introDone)
    await page.waitForTimeout(400)
    const stats=await page.evaluate(()=>window.__SUNDAY__.features.vehicles)
    assert.equal(stats.hero,'near','The parked auto must use the detailed body on the start screen')
    assert(stats.people>0,'The waiting driver is missing from the start screen')
    await page.screenshot({path:`captures/${tag}-menu.png`})
  },{off:'',scale:'0.8333',time:'evening',rain:'1'})
  await writeFile(`captures/${tag}-metrics.json`,JSON.stringify(rows,null,2))
  console.log(baseline?`${rows.length} baseline views measured`:`${rows.length} fixed views and start screen checked`)
}
