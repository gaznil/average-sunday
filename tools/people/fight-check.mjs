import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {fallTime, street} from '../../src/people/social.ts'

const started=performance.now()
const dt=1/60
const me={x:0,z:1}
const locals=['fighter','runner','caller','friend','child'].map((temper,index)=>({
  index,x:index*.8,z:0,yaw:0,length:0,
  routine:{id:temper,temper,child:temper==='child'},
}))
let strikes=0
const scene=street(locals,()=>.25)
const world={me,foot:true,
  move(person,x,z){
    if(z>12||z< -12) return 0
    const distance=Math.hypot(person.x-x,person.z-z)
    Object.assign(person,{x,z})
    return distance
  },
  clear(_person,point){return point.z<12},
  hit(){strikes++;return 'hit'},
}
const step=seconds=>{for(let n=0;n<Math.ceil(seconds/dt);n++) scene.tick(dt,world)}
const [fighter,runner,caller,friend,child]=locals
assert.equal(scene.start(child,'shove',me),false)
assert(scene.start(fighter,'shove',me))
step(1.7)
assert(strikes>0,'fighter never hit back')
me.z=9
step(1.5)
assert.equal(scene.phase,'chase')
assert(fighter.z>1,'fighter never followed')
me.z=18
step(16)
assert.notEqual(scene.phase,'chase','fighter kept chasing past 15 seconds')
step(14)
assert.equal(scene.phase,'free')
assert(locals.every(p=>Math.abs(p.z)<=12),'an adult crossed the wall')

Object.assign(me,{x:runner.x,z:runner.z+1})
const start={...runner}
assert(scene.start(runner,'shove',me))
step(1.5)
assert.equal(scene.phase,'flee')
assert(Math.hypot(runner.x-start.x,runner.z-start.z)>1)
step(22)
assert(Math.hypot(runner.x-start.x,runner.z-start.z)<.15,'runner failed to return')

Object.assign(me,{x:caller.x,z:caller.z+1})
friend.x=caller.x+4;fighter.x=-20;runner.x=-30
const witness={...friend}
assert(scene.start(caller,'shove',me))
step(2)
assert.equal(scene.phase,'call')
assert(Math.hypot(friend.x-witness.x,friend.z-witness.z)>.1,'nobody came when called')
assert.equal(child.z,0)
assert(fallTime<2.2)

if(!process.argv.includes('--logic')){
  const {run}=await import('../browser.mjs')
  await run(async page=>{
    const setup=await page.evaluate(()=>{
      const s=window.__SUNDAY__,g=s.game
      const p=g.people.entries.find(e=>e.person.routine.id==='office guard').person
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8
        if(s.place(p.x+1.22*Math.sin(a),p.z+1.22*Math.cos(a),180+a*180/Math.PI)) return true
      }
      return false
    })
    assert(setup,'no walkable approach to the guard')
    await page.waitForFunction(()=>window.__SUNDAY__.features.social.near==='office guard')
    const shots=async(name)=>{
      for(let frame=0;frame<4;frame++){
        await page.screenshot({path:`captures/${name}-${frame+1}.jpg`,clip:{x:520,y:210,width:880,height:660}})
        await page.waitForTimeout(80)
      }
    }
    await page.keyboard.press('g')
    await shots('fight')
    const result=await page.evaluate(async()=>{
      const g=window.__SUNDAY__.game,{player,input,person}=g
      const pelvis=person.root.getObjectByName('Bip01_Pelvis'),head=person.head
      const hips=player.p.clone(),top=hips.clone()
      input.stick.forward=1
      for(let i=0;i<3;i++) player.hit(player.p.x,player.p.z-1)
      const samples=[]
      const started=performance.now()
      let recovered=0
      while(performance.now()-started<2100){
        await new Promise(requestAnimationFrame)
        pelvis.getWorldPosition(hips);head.getWorldPosition(top)
        if(!player.down&&player.moved>.005) recovered||=performance.now()-started
        samples.push([hips.y-player.p.y,top.y-player.p.y,top.z-hips.z])
      }
      input.stick.forward=0
      return {recovered,samples,holds:input.holds.size}
    })
    assert(result.recovered>750&&result.recovered<2200,'player did not resume walking within 2.2 seconds')
    assert.equal(result.holds,0)
    const lowest=Math.min(...result.samples.map(([hip])=>hip))
    assert(lowest>=.075&&lowest<.5,'hips never settled above the ground')
    assert(result.samples.every(([,head])=>head>=.085),'head passed through the ground')
    assert(result.samples.some(([hip,head,reach])=>hip<.45&&head-hip<.35&&Math.abs(reach)>.35),'the body never folded through the fall')
  },{online:0,scale:.6,mirror:0,blur:0})
}
assert(performance.now()-started<60_000,'fight check exceeded 60 seconds')
console.log('Temper, chase limit, callers and fall recovery passed')
