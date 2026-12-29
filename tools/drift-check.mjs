// node tools/drift-check.mjs [scooter,car,auto,bus] [address options]   Handbrake and drift on a cleared road: numbers, and pictures in captures/drift/.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {run} from './browser.mjs'
const SIDE='d',kinds=(process.argv[2]||'scooter,car,auto,bus').split(','),more=Object.fromEntries(new URLSearchParams(process.argv[3]??''))
await mkdir('captures/drift',{recursive:true})
await run(async page=>{
  await page.evaluate(()=>{
    const s=window.__SUNDAY__,g=s.game,longest=g.traffic.vehicles.map(v=>v.route).sort((a,b)=>b.length-a.length)[0]
    window.trial={mine:()=>g.ride.mine??g.traffic.vehicles.find(v=>v.borrowed&&!v.guest)?.wheels,
      /** Everybody else off the road; ours at the start of the longest lane, at speed. */
      launch(v,round){
        const own=g.traffic.vehicles.find(v=>v.borrowed&&!v.guest),m=this.mine()
        for(const [i,o] of g.traffic.vehicles.entries()) if(o!==own) Object.assign(o,{borrowed:true,guest:true,occupied:false,v:0,x:200+i*9,z:200,wheels:{steer:0,lean:0,pitch:0,spin:0,rearSpin:0}})
        // Straight on a lane, or clockwise round the circle with the island on the right.
        const r=longest,at=r.x.findIndex((x,i)=>Math.hypot(x,r.z[i])<112),ring=round?15.5:0
        Object.assign(m,round?{x:-ring,z:0,yaw:Math.PI}:{x:r.x[at],z:r.z[at],yaw:Math.atan2(r.x[at+4]-r.x[at],r.z[at+4]-r.z[at])},{y:.05,v,slip:0,steer:0,lean:0})
        m.body.setTranslation({x:m.x,y:m.y+.8,z:m.z});m.body.setRotation({x:0,y:Math.sin(m.yaw/2),z:0,w:Math.cos(m.yaw/2)})
        this.log=[];this.t0=performance.now()
      },log:[]}
    const tick=()=>{requestAnimationFrame(tick);const m=window.trial.mine();if(m) window.trial.log.push([performance.now()-window.trial.t0,m.v,m.slip??0,m.yaw,g.ride.skid,m.x,m.z])}
    tick()
  })
  const results={}
  for(const kind of kinds){
    if(kind==='scooter'){
      await page.evaluate(()=>{const s=window.__SUNDAY__,{x,z}=s.game.ride.scooters[0];for(let a=0;a<6.3;a+=.3) if(s.place(x+Math.sin(a)*1.4,z+Math.cos(a)*1.4)) return})
      await page.waitForTimeout(300);await page.keyboard.press('e')
      await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:6000})
    }else{
      for(let i=0;;i++){
        // Beside the door of one that stands or can stop; the next one if it got away.
        const id=await (await page.waitForFunction(kind=>{
          const s=window.__SUNDAY__
          for(const v of s.game.traffic.vehicles){
            if(v.kind!==kind||v.guest||Math.hypot(v.x,v.z)>90) continue
            const out=v.model.drive.half.x+.6,door=v.model.door
            for(const k of [out,-out]){
              if(!s.place(v.x+k*Math.cos(v.yaw)+door*Math.sin(v.yaw),v.z-k*Math.sin(v.yaw)+door*Math.cos(v.yaw))) continue
              v.v=0;return v.id+1
            }
          }
        },kind,{timeout:15000,polling:300})).jsonValue()-1
        await page.keyboard.press('e');await page.waitForTimeout(700)
        if(await page.evaluate(id=>window.__SUNDAY__.game.traffic.vehicles[id].borrowed,id)) break
        if(process.env.TRACE) console.log(i,id,JSON.stringify(await page.evaluate(id=>{const s=window.__SUNDAY__,v=s.game.traffic.vehicles[id];return [s.features.social,s.position,v.x,v.z,v.v,v.occupied,v.model.drive.half.x]},id)))
        assert(i<9,'could not get into the '+kind)
      }
    }
    await page.waitForTimeout(700)
    const go=(v,round=false)=>page.evaluate(([v,round])=>window.trial.launch(v,round),[v,round])
    const log=()=>page.evaluate(()=>window.trial.log)
    const turned=l=>{let sum=0;for(let i=1;i<l.length;i++){const d=l[i][3]-l[i-1][3];sum+=Math.atan2(Math.sin(d),Math.cos(d))}return Math.round(sum*57.3)}
    const {down,up}=page.keyboard,k=page.keyboard
    // 1. Handbrake alone: a straight stop.
    await go(11);await k.down('Space');await page.waitForTimeout(2600);await k.up('Space')
    let l=await log(),stop=l.find(r=>Math.abs(r[1])<.05)
    results[kind]={'straight stop s':stop?+(stop[0]/1000).toFixed(1):null,'turned':turned(l)}
    // 2. Handbrake and right: the tail comes round. Then gas and right keeps it, and letting go straightens it.
    await go(11,true);await k.down('w');await k.down(SIDE);await k.down('Space');await page.waitForTimeout(650)
    await page.screenshot({path:`captures/drift/${kind}-1.png`})
    await k.up('Space');await page.waitForTimeout(700)
    await page.screenshot({path:`captures/drift/${kind}-2.png`})
    const mid=(await log()).length;await k.up(SIDE);await page.waitForTimeout(900);await k.up('w')
    l=await log()
    const most=a=>Math.round(Math.max(...a.map(r=>Math.abs(r[2])))*57.3),end=l.at(-1),span=l.filter(r=>r[4]>.12)
    Object.assign(results[kind],{'drift deg':most(l),'held by gas deg':Math.round(Math.abs(l[mid-1][2])*57.3),'turn deg':turned(l),'marks s':+((span.at(-1)?.[0]-span[0]?.[0])/1000).toFixed(1),
      'speed after':+end[1].toFixed(1),'slip after':Math.round(end[2]*57.3)})
    if(process.env.TRACE) for(let i=0;i<l.length;i+=6) console.log(l[i].map(n=>+n.toFixed(2)).join(' '))
    await k.down('s');await page.waitForTimeout(1800);await k.up('s')
    await page.evaluate(()=>{const m=window.trial.mine();m.v=0})
    await page.keyboard.press('e');await page.waitForFunction(()=>window.__SUNDAY__.phase==='foot',null,{timeout:8000}).catch(()=>{})
    results[kind].out=await page.evaluate(()=>window.__SUNDAY__.phase)
    results[kind].marks=await page.evaluate(()=>window.__SUNDAY__.features.skid.laid)
    await page.evaluate(()=>{const g=window.__SUNDAY__.game;for(const v of g.traffic.vehicles) if(v.guest){delete v.guest;delete v.borrowed;delete v.wheels;const r=v.route,i=Math.min(r.length-3,20+(v.id*17)%60);Object.assign(v,{x:r.x[i],z:r.z[i],s:i,occupied:true})}})
    await page.waitForTimeout(300)
    console.log(kind,JSON.stringify(results[kind]))
  }
},{time:'sunny',scale:'0.8333',...more})
