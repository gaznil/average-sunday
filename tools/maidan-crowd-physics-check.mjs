// Police Maidan crowd physics & collision check:
// 1. Foot solidity (no ghosting, no pre-gliding)
// 2. Slow vehicle stops & horn clears
// 3. Fast vehicle impact -> knockback, fall flat, slowdown, recovery (+ captures/maidan-crowd-hit.jpg)
// 4. Child safety (D50: dodges clear, never hit)
// Run: node tools/maidan-crowd-physics-check.mjs
import assert from 'node:assert/strict'
import {run} from './browser.mjs'
const {GATE,TREE,fieldHeight,onField}=await import('../src/world/maidan/area.ts')

const placeBehind=(target,dist=2.2)=>{
  const dx=TREE.x-target.x,dz=TREE.z-target.z
  // Approach from the outside (or along an open vector toward the target).
  const len=Math.hypot(dx,dz)||1
  const vx=-dx/len,vz=-dz/len
  const px=target.x+vx*dist,pz=target.z+vz*dist
  const heading=Math.atan2(target.x-px,target.z-pz)
  return {px,pz,heading}
}

await run(async page=>{
  // Teleport near the Police Maidan tree so the Maidan scene builds and settles.
  const placed=await page.evaluate(({x,z})=>window.__SUNDAY__.place(x,z,0),{x:GATE.x,z:GATE.z+12})
  assert(placed,'Could not place player at Maidan gate')
  await page.waitForFunction(()=>window.__SUNDAY__.features.maidan?.state==='here',null,{timeout:45000})
  await page.waitForTimeout(400)

  // ---- Test 1: Foot solidity, no ghosting, no pre-gliding ----
  const target1=await page.evaluate(()=>{
    const sample=window.__SUNDAY__.features.maidan.crowd.sample
    return sample.find(m=>!m.child&&m.stage==='idle')
  })
  assert(target1,'No idle adult found in crowd sample')

  const startPos=await page.evaluate(({target})=>{
    const s=window.__SUNDAY__
    for(let a=0;a<Math.PI*2;a+=0.4){
      const px=target.x+Math.sin(a)*2.2,pz=target.z+Math.cos(a)*2.2
      if(s.place(px,pz,Math.atan2(target.x-px,target.z-pz))) return {px,pz}
    }
    return null
  },{target:target1})
  assert(startPos,'Could not place player 2.2 m from adult')
  await page.waitForTimeout(350)

  // Walking near (still ~2 m away) must NOT make them glide away.
  const beforeTouch=await page.evaluate(idx=>{
    const m=window.__SUNDAY__.features.maidan.crowd.sample.find(c=>c.index===idx)
    return {x:m.x,z:m.z,nudges:window.__SUNDAY__.features.maidan.crowd.nudges}
  },target1.index)
  assert(Math.hypot(beforeTouch.x-target1.x,beforeTouch.z-target1.z)<0.05,'Adult pre-glided before contact')

  // Walk directly into them for 1.5 s and track minimum center-to-center distance.
  await page.evaluate(idx=>{
    window.__CROWD_TEST__={minDist:Infinity}
    const track=()=>{
      const s=window.__SUNDAY__,m=s.features.maidan.crowd.sample.find(c=>c.index===idx)
      if(m){
        const d=Math.hypot(s.game.player.p.x-m.x,s.game.player.p.z-m.z)
        if(d<window.__CROWD_TEST__.minDist) window.__CROWD_TEST__.minDist=d
      }
      if(window.__CROWD_TEST__.active) requestAnimationFrame(track)
    }
    window.__CROWD_TEST__.active=true
    requestAnimationFrame(track)
  },target1.index)
  await page.keyboard.down('w')
  await page.waitForTimeout(1500)
  await page.keyboard.up('w')
  const test1=await page.evaluate(()=>{
    window.__CROWD_TEST__.active=false
    return {minDist:window.__CROWD_TEST__.minDist,nudges:window.__SUNDAY__.features.maidan.crowd.nudges}
  })
  console.log('Test 1 (foot solidity):',test1)
  assert(test1.minDist>=0.45,`Player ghosted into adult: minDist=${test1.minDist.toFixed(3)}`)
  assert(test1.nudges>0,'Expected foot nudge recoil count > 0')

  // ---- Test 2: Slow vehicle stops, horn clears ----
  const target2=await page.evaluate(()=>{
    const sample=window.__SUNDAY__.features.maidan.crowd.sample
    return sample.find(m=>!m.child&&m.stage==='idle')
  })
  assert(target2,'No idle adult for Test 2')

  // Place player and scooter ~6 m from target2 facing them.
  const setup2=await page.evaluate(({target,fh})=>{
    const s=window.__SUNDAY__,g=s.game,sc=g.ride.scooters[0]
    for(let a=0;a<Math.PI*2;a+=0.35){
      const sx=target.x+Math.sin(a)*5.5,sz=target.z+Math.cos(a)*5.5
      const sy=fh
      const yaw=Math.atan2(target.x-sx,target.z-sz)
      if(s.place(sx+Math.cos(yaw)*1.1,sz-Math.sin(yaw)*1.1,yaw)){
        Object.assign(sc,{x:sx,y:sy,z:sz,yaw,v:0,slip:0,lean:0.08,steer:0})
        sc.body.setTranslation({x:sx,y:sy+0.8,z:sz})
        sc.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
        return {sx,sz,yaw}
      }
    }
    return null
  },{target:target2,fh:fieldHeight(target2.x,target2.z)})
  assert(setup2,'Could not position scooter for Test 2')
  await page.waitForTimeout(250)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:5000})

  // Drive slowly (<= 1.8 m/s) toward target2.
  await page.evaluate(({yaw})=>{
    const g=window.__SUNDAY__.game,sc=g.ride.mine
    sc.yaw=yaw;sc.v=1.6
  },setup2)
  await page.keyboard.down('w')
  await page.waitForFunction(()=>window.__SUNDAY__.game.ride.held==='person'||Math.abs(window.__SUNDAY__.game.ride.mine.v)<0.2,null,{timeout:5000}).catch(()=>{})
  await page.waitForTimeout(400)
  await page.keyboard.up('w')
  const test2Stop=await page.evaluate(idx=>{
    const g=window.__SUNDAY__.game,sc=g.ride.mine,m=g.features?.maidan?.crowd?.sample?.find?.(c=>c.index===idx)??window.__SUNDAY__.features.maidan.crowd.sample.find(c=>c.index===idx)
    return {held:g.ride.held,v:sc.v,dist:Math.hypot(sc.x-m.x,sc.z-m.z)}
  },target2.index)
  console.log('Test 2 (slow vehicle stop):',test2Stop)
  assert(test2Stop.dist>=0.7,'Slow vehicle ghosted through adult')

  // Press H (horn) and assert adult steps aside.
  await page.keyboard.press('h')
  await page.waitForTimeout(900)
  const test2Horn=await page.evaluate(({idx,tx,tz})=>{
    const crowd=window.__SUNDAY__.features.maidan.crowd
    const m=crowd.sample.find(c=>c.index===idx)
    return {dodging:crowd.dodging,active:crowd.active,shift:m?Math.hypot(m.x-tx,m.z-tz):0}
  },{idx:target2.index,tx:target2.x,tz:target2.z})
  console.log('Test 2 (horn clear):',test2Horn)
  assert(test2Horn.dodging>0||test2Horn.shift>=0.7,'Adult did not step aside on horn')

  // ---- Test 3: Fast vehicle impact -> knockback, fall flat, slowdown, recovery ----
  const target3=await page.evaluate(()=>{
    const sample=window.__SUNDAY__.features.maidan.crowd.sample
    return sample.find(m=>!m.child&&m.stage==='idle')
  })
  assert(target3,'No idle adult for Test 3')

  await page.evaluate(({target,tree})=>{
    const g=window.__SUNDAY__.game,sc=g.ride.mine
    g.ride.first=false
    // Approach from 7.5 m away along an open line toward target3.
    const dx=target.x-tree.x,dz=target.z-tree.z,len=Math.hypot(dx,dz)||1
    const sx=target.x+(dx/len)*7.5,sz=target.z+(dz/len)*7.5
    const yaw=Math.atan2(target.x-sx,target.z-sz)
    Object.assign(sc,{x:sx,y:target.y,z:sz,yaw,v:7.0,slip:0,lean:0,steer:0})
    sc.body.setTranslation({x:sx,y:target.y+0.8,z:sz})
    sc.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
    window.__HIT_LOG__={minVAfter:Infinity,preHits:window.__SUNDAY__.features.maidan.crowd.hits}
  },{target:target3,tree:TREE})

  const shots=[]
  shots.push((await page.screenshot({type:'jpeg',quality:80,clip:{x:480,y:180,width:960,height:800}})).toString('base64'))
  await page.keyboard.down('w')
  await page.waitForFunction(pre=>window.__SUNDAY__.features.maidan.crowd.hits>pre,null,{timeout:4500},await page.evaluate(()=>window.__HIT_LOG__.preHits))
  await page.keyboard.up('w')
  await page.waitForTimeout(280)
  shots.push((await page.screenshot({type:'jpeg',quality:80,clip:{x:480,y:180,width:960,height:800}})).toString('base64'))

  const impactState=await page.evaluate(idx=>{
    const s=window.__SUNDAY__,crowd=s.features.maidan.crowd,m=crowd.sample.find(c=>c.index===idx)
    return {hits:crowd.hits,fallen:crowd.fallen,v:s.game.ride.mine.v,m}
  },target3.index)
  console.log('Test 3 (impact):',impactState)
  assert(impactState.hits>=1,'Expected hits >= 1')
  assert(impactState.fallen>=1,'Expected fallen >= 1')
  assert(Math.abs(impactState.v)<4.8,`Expected scooter slowdown on impact, got v=${impactState.v}`)
  assert(onField(impactState.m.x,impactState.m.z),'Fallen adult left the Maidan field')
  assert(Math.abs(impactState.m.y-fieldHeight(impactState.m.x,impactState.m.z))<0.15,'Adult flew upward instead of staying on ground')

  // Wait for rise and return.
  await page.waitForFunction(idx=>{
    const m=window.__SUNDAY__.features.maidan.crowd.sample.find(c=>c.index===idx)
    return m&&(m.stage==='return'||m.stage==='idle')&&m.fall===0
  },target3.index,{timeout:6000})
  shots.push((await page.screenshot({type:'jpeg',quality:80,clip:{x:480,y:180,width:960,height:800}})).toString('base64'))

  // ---- Test 4: Child safety (Blueprint D50) ----
  const child=await page.evaluate(()=>{
    const sample=window.__SUNDAY__.features.maidan.crowd.sample
    return sample.find(m=>m.child&&m.stage==='idle')
  })
  assert(child,'No idle child found in crowd sample')

  const preChildHits=await page.evaluate(()=>window.__SUNDAY__.features.maidan.crowd.hits)
  await page.evaluate(({target,tree})=>{
    const g=window.__SUNDAY__.game,sc=g.ride.mine
    const dx=target.x-tree.x,dz=target.z-tree.z,len=Math.hypot(dx,dz)||1
    const sx=target.x+(dx/len)*8.5,sz=target.z+(dz/len)*8.5
    const yaw=Math.atan2(target.x-sx,target.z-sz)
    Object.assign(sc,{x:sx,y:target.y,z:sz,yaw,v:6.0,slip:0,lean:0,steer:0})
    sc.body.setTranslation({x:sx,y:target.y+0.8,z:sz})
    sc.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
    window.__CHILD_TEST__={minDist:Infinity,active:true}
    const track=()=>{
      const m=window.__SUNDAY__.features.maidan.crowd.sample.find(c=>c.index===target.index)
      if(m){
        const d=Math.hypot(sc.x-m.x,sc.z-m.z)
        if(d<window.__CHILD_TEST__.minDist) window.__CHILD_TEST__.minDist=d
      }
      if(window.__CHILD_TEST__.active) requestAnimationFrame(track)
    }
    requestAnimationFrame(track)
  },{target:child,tree:TREE})

  await page.keyboard.down('w')
  await page.waitForTimeout(1800)
  await page.keyboard.up('w')
  const childResult=await page.evaluate(idx=>{
    window.__CHILD_TEST__.active=false
    const crowd=window.__SUNDAY__.features.maidan.crowd
    const m=crowd.sample.find(c=>c.index===idx)
    return {hits:crowd.hits,childHits:crowd.childHits??0,minDist:window.__CHILD_TEST__.minDist,stage:m?.stage,fall:m?.fall}
  },child.index)
  console.log('Test 4 (child safety):',childResult)
  assert.equal(childResult.childHits,0,'Child was hit (childHits > 0)')
  assert.equal(childResult.fall,0,'Child fell (should never be hit)')
  assert(childResult.minDist>0.75,`Child clearance too small: ${childResult.minDist.toFixed(2)} m`)

  // Save 3-frame strip captures/maidan-crowd-hit.jpg
  await page.goto('about:blank')
  await page.setViewportSize({width:1260,height:350})
  await page.setContent('<body style="margin:0;font-size:0">'+shots.map(s=>`<img width=420 src="data:image/jpeg;base64,${s}">`).join(''))
  await page.screenshot({path:'captures/maidan-crowd-hit.jpg',type:'jpeg',quality:85})
  console.log('maidan-crowd-physics-check passed')
},{time:'evening'})
