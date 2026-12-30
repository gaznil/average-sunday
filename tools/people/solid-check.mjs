// node tools/people/solid-check.mjs [--baseline]
import assert from 'node:assert/strict'
import {run} from '../browser.mjs'

const baseline=process.argv.includes('--baseline')
await run(async page=>{
  const result=await page.evaluate(async baseline=>{
    const s=window.__SUNDAY__, g=s.game
    const {advance,createRoutines}=await import('/src/people/routines.ts')
    const {surfaceAt}=await import('/src/world/street/geo.ts')
    const {createDrive}=await import('/src/world/traffic/drive.ts')
    const {createZebra,zebras}=await import('/src/world/traffic/zebra.ts')
    const bodies=baseline ? g.people.map(p=>({id:p.routine.id,point:p})) :
      [...(await import('/src/people/solid.ts')).solidsOf(g.world).bodies()]
    const approaches=[], enclosed=[]
    let escape=Infinity
    for(const {id,point} of bodies){
      let tested=0
      for(let side=0;side<4;side++){
        const a=side*Math.PI/2, x=Math.sin(a), z=Math.cos(a)
        if(![.85,.68,.55].some(r=>s.place(point.x-x*r,point.z+z*r,a*180/Math.PI))) continue
        let gap=Infinity
        for(let i=0;i<35;i++){
          g.player.update(1/50,a)
          gap=Math.min(gap,Math.hypot(g.player.p.x-point.x,g.player.p.z-point.z))
        }
        approaches.push({id,side,gap:+gap.toFixed(3)})
        tested++
      }
      if(!tested) enclosed.push(id)
    }
    const open=g.people.find(p=>p.routine.id==='apron walker 2')
    if(s.place(open.x,open.z,0)){
      for(let i=0;i<40;i++) g.player.update(1/50,0)
      escape=Math.hypot(g.player.p.x-open.x,g.player.p.z-open.z)
    }
    const zebra=createZebra(), cast=createRoutines(), waiting=new Map(), violations=new Map()
    let seed=5, minPair=Infinity
    const {step}=createDrive(['bus','auto','car','scooter','car','auto','bus','scooter','car','auto'],
      ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296),zebra)
    const atZebra=(x,z)=>Object.values(zebras).some(c=>{
      const dx=x-c.x,dz=z-c.z,t=dx*c.ux+dz*c.uz
      return Math.abs(dx*c.uz-dz*c.ux)<=2.05&&t>=c.from&&t<=c.to
    })
    const dt=.05
    for(let i=0;i<600/dt;i++){
      step(dt,[])
      advance(cast,dt,{x:120,z:120},zebra)
      for(const [j,p] of cast.entries()){
        for(let k=0;k<j;k++) minPair=Math.min(minPair,Math.hypot(p.x-cast[k].x,p.z-cast[k].z))
        const state=p.going?'crossing':p.pause?'waiting':p.gesture.controlled?'scene':p.length?'walker':'standing'
        const stopped=p.distance/dt<.12&&surfaceAt(p.x,p.z)==='asphalt'
        const seconds=stopped?(waiting.get(p)??0)+dt:0
        waiting.set(p,seconds)
        if(seconds>1.5&&seconds>(violations.get(p)?.seconds??0)) violations.set(p,{id:p.routine.id,
          x:+p.x.toFixed(2),z:+p.z.toFixed(2),state,onCrossing:atZebra(p.x,p.z),seconds:+seconds.toFixed(2)})
      }
    }
    return {people:bodies.length,approaches:approaches.length,enclosed,minGap:Math.min(...approaches.map(a=>a.gap)),
      overlaps:approaches.filter(a=>a.gap<.47),escape,minPair,violations:[...violations.values()]}
  },baseline)
  const {overlaps,...summary}=result
  console.log({...summary,overlapCount:overlaps.length,worst:overlaps.sort((a,b)=>a.gap-b.gap).slice(0,5)})
  assert(result.approaches>0&&result.escape>.5,'no open approach or escape from inside')
  assert(!overlaps.length&&result.minPair>=.47&&!result.violations.length,'people overlap or wait on asphalt')
},{online:0})
