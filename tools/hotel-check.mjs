// node tools/hotel-check.mjs [room|compare|keyboard|touch|all] — one GPU queue slot per invocation.
const part=process.argv[2]??'room'
if(!['room','compare','keyboard','touch','all'].includes(part))throw Error('Unknown hotel check '+part)
const runPart=name=>part===name||part==='all'
import assert from 'node:assert/strict'
import {run} from './browser.mjs'

const settings={online:0,scale:.8333,cam:'hotel-table'}
const shots=['table','counter','door','street','far']
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]

// Shadow and puddle work alternate. Compare the mean of paired frames, not one pass against the other.
const paired=a=>Math.round(median(Array.from({length:Math.floor(a.length/2)},(_,i)=>(a[2*i]+a[2*i+1])/2)))

async function placeLocal(page,candidates,headingOffset=0){
  return page.evaluate(({candidates,headingOffset})=>{
    const s=window.__SUNDAY__,{door:[x,,z],yaw}=s.features.hotel
    const cos=Math.cos(yaw),sin=Math.sin(yaw)
    const heading=(yaw*180/Math.PI)+headingOffset
    for(const [u,v] of candidates){
      const wx=x+cos*u+sin*v,wz=z-sin*u+cos*v
      if(s.place(wx,wz,heading)){
        s.setCamera('walk')
        return [u,v]
      }
    }
    return null
  },{candidates,headingOffset})
}

async function waitFrames(page,n=4){
  await page.evaluate(async count=>{
    for(let i=0;i<count;i++) await new Promise(requestAnimationFrame)
  },n)
}

async function tapCenter(page,selector){
  const loc=page.locator(selector)
  await loc.waitFor({state:'visible',timeout:4000})
  await loc.scrollIntoViewIfNeeded()
  const r=await loc.boundingBox()
  assert.ok(r,`Missing bounding box for ${selector}`)
  await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
}

async function walk(page,route='tour'){
  return page.evaluate(async route=>{
    const s=window.__SUNDAY__,{door:[x,,z],yaw}=s.features.hotel
    const cos=Math.cos(yaw),sin=Math.sin(yaw)
    const next=()=>new Promise(requestAnimationFrame)
    const world=(u,v)=>[x+cos*u+sin*v,z-sin*u+cos*v]
    const at=()=>[(s.position[0]-x)*cos-(s.position[2]-z)*sin,(s.position[0]-x)*sin+(s.position[2]-z)*cos]
    const path=[]
    if(route!=='exit'&&!s.place(...world(.96,.79),yaw*180/Math.PI))throw Error('No room on footpath')
    // The same character controller and camera as walking with W. Never teleport between waypoints.
    s.setCamera('walk')
    await next()
    let turn=0
    const enter=[[1.08,-.48],[1.08,-2.78],[-1.08,-2.78]]
    const exit=[[-1.08,-.36],[.155,-.31],[.38,.79]]
    const points=route==='tour'?[...enter,...exit]:route==='enter'?[...enter,[-.78,-4.35],[-.35,-4.45]]:[[-.78,-4.35],[-1.08,-2.78],...exit]
    for(const [a,b] of points){
      const until=performance.now()+5000
      while(true){
        const [u,v]=at(),dx=a-u,dz=b-v
        if(Math.hypot(dx,dz)<.108)break
        if(performance.now()>until)throw Error('Stuck at '+[u,v]+' going to '+[a,b])
        s.walk(.11,Math.atan2(cos*dx+sin*dz,sin*dx-cos*dz)*180/Math.PI)
        await next()
        turn=Math.max(turn,Math.abs(s.features.hotel.gaze))
      }
      s.walk(0,0)
      for(let i=0;i<8;i++)await next()
      path.push([...at(),s.position[1]].map(v=>+v.toFixed(3)))
    }
    return {path,turn}
  },route)
}

async function sample(page,ms){
  return page.evaluate(async duration=>{
    const s=window.__SUNDAY__,calls=[],tris=[],frames=[]
    let maxGrip=0,maxFoot=0,maxSeat=0,sip=false,pull=false,rest=false
    const start=performance.now()
    while(performance.now()-start<duration){
      await new Promise(requestAnimationFrame)
      const h=s.features.hotel
      if(h){
        maxGrip=Math.max(maxGrip,h.guest,h.pour,h.catch)
        maxFoot=Math.max(maxFoot,...h.feet.map(Math.abs))
        maxSeat=Math.max(maxSeat,Math.abs(h.bench))
        if(h.sip>.99)sip=true
        if(h.pull>.99)pull=true
        if(sip&&h.sip===0&&Math.abs(h.glassBase)<.002)rest=true
      }
      frames.push(s.frameMs);calls.push(s.drawCalls);tris.push(s.triangles)
    }
    return {calls,tris,frames,maxGrip,maxFoot,maxSeat,sip,pull,rest}
  },ms)
}

async function checkMapAndHint(page){
  const mark=await page.evaluate(()=>document.querySelector('#map-hotel')?.dataset.walkin==='1130886743')
  assert.ok(mark,'Missing tea shop mark (#map-hotel) on map')

  let farPlaced=await placeLocal(page,[[0,10.5],[2,10.5],[-2,10.5],[0,12],[1.5,9.5],[0,14]])
  if(!farPlaced){
    farPlaced=await page.evaluate(()=>{
      const s=window.__SUNDAY__
      if(!s.place(0,-17.4,180)) return null
      s.setCamera('walk')
      return [0,-17.4]
    })
  }
  assert.ok(farPlaced,'Could not place player > 8 m outside hotel')
  await waitFrames(page,5)
  const farState=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order)
  assert.equal(farState.hintShown,false,'8 m hint fired too early outside 8 m')
  assert.equal(farState.purseVisible,false,'Purse should stay hidden outside the shop')

  const nearPlaced=await placeLocal(page,[[.96,5.2],[.96,3.8],[.96,1.6],[.96,.79]])
  assert.ok(nearPlaced,'Could not place player within 8 m of hotel')
  await waitFrames(page,5)
  const nearState=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order)
  assert.equal(nearState.hintShown,true,'8 m hint did not fire within 8 m')
  assert.equal(nearState.hintVisible,true,'8 m hint not visible within 8 m')
}

async function checkKeyboardAndEarlyExit(page){
  await walk(page,'enter')
  await page.waitForTimeout(950)

  const before=await page.evaluate(()=>{
    const s=window.__SUNDAY__
    return {
      order:s.features.hotel.order,
      promptText:document.querySelector('#offers [data-offer=hotel]')?.textContent?.trim()??'',
      promptHidden:document.querySelector('#offers [data-offer=hotel]')?.hidden??true,
      pos:[...s.position],
      heading:s.heading,
      pitch:s.game.input.look.pitch,
      camPos:[...s.features.hotel.order.camPos],
      holds:s.game.input.holds.size,
    }
  })
  assert.equal(before.order.inShop,true,'Expected inShop at counter')
  assert.equal(before.order.nearCounter,true,'Expected nearCounter at counter')
  assert.equal(before.order.prompt,'order','Expected order prompt at counter')
  assert.equal(before.order.purse,250,'Purse should start at 250')
  assert.equal(before.order.purseVisible,true,'Purse should be visible inside the shop')
  assert.equal(before.promptHidden,false,'Order prompt element hidden')
  assert.ok(before.promptText.includes('Order'),'Order prompt missing text: '+before.promptText)

  // Open menu by keyboard E and verify 6 items + prices + Malayalam & English names.
  await page.keyboard.press('KeyE')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='menu',null,{timeout:3000})
  await waitFrames(page,3)
  const menuInfo=await page.evaluate(()=>{
    const rows=[...document.querySelectorAll('#hotel-list .hotel-row')].map(el=>({
      id:el.dataset.item,
      ml:el.querySelector('.hotel-item-ml')?.textContent?.trim()??'',
      en:el.querySelector('.hotel-item-en')?.textContent?.trim()??'',
      price:el.querySelector('.hotel-price')?.textContent?.trim()??'',
    }))
    return {order:window.__SUNDAY__.features.hotel.order,rows,hidden:document.querySelector('#hotel-menu')?.hidden}
  })
  assert.equal(menuInfo.hidden,false,'Menu dialog not visible')
  assert.equal(menuInfo.order.holding,true,'Input hold not active in menu')
  assert.equal(menuInfo.rows.length,6,'Expected 6 menu items')
  assert.deepEqual(menuInfo.rows.map(r=>r.price),['₹12','₹10','₹12','₹12','₹60','₹15'])
  assert.ok(menuInfo.rows.every(r=>r.ml.length>0&&r.en.length>0),'Menu items must show Malayalam and English names')

  // Select Chaya (12) + Pazhampori (12) = 24 via keyboard digits and submit via Enter.
  await page.keyboard.press('Digit1')
  await page.keyboard.press('Digit3')
  await waitFrames(page,3)
  let o=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order)
  assert.equal(o.total,24,'Cart total should be 24')
  assert.equal(o.cart.chaya,1);assert.equal(o.cart.pazhampori,1)

  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='waiting',null,{timeout:3000})
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.camBlend>.85,null,{timeout:3000})
  o=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order)
  assert.equal(o.bill,24,'Bill should be 24')
  assert.equal(o.purse,250,'Purse should not deduct before Pay')
  assert.equal(o.bodyVisible,false,'Player body should hide while seated')

  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.pull>.96,null,{timeout:5000})
  assert.equal(await page.locator('#keys').isVisible(),false)
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.waitProgress>.85)
  const service=await page.evaluate(()=>window.__SUNDAY__.features.hotel)
  assert.ok(service.draws<=25&&service.triangles<=80000)
  await page.screenshot({path:'captures/hotel-service.png'})
  // Wait 3-5 s while tea maker pulls tea, then glass and plate appear.
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='eating',null,{timeout:8000})
  await waitFrames(page,4)
  const servedSnap=await page.evaluate(async()=>{
    const s=window.__SUNDAY__
    let peakCalls=0
    for(let i=0;i<4;i++){
      window.hotelPass.calls=window.hotelPass.triangles=0
      await new Promise(requestAnimationFrame)
      peakCalls=Math.max(peakCalls,window.hotelPass.calls)
    }
    return {
      h:s.features.hotel,
      peakCalls,
      subVisible:!document.querySelector('#hotel-sub')?.hidden,
    }
  })
  await page.waitForTimeout(400)
  await page.screenshot({path:'captures/hotel-meal.png'})
  console.log('Meal budget',servedSnap.h.draws,servedSnap.h.triangles)
  assert.ok(servedSnap.h.draws<=25&&servedSnap.h.triangles<=80000)
  assert.equal(servedSnap.h.order.served,true,'Order not marked served')
  assert.equal(servedSnap.h.order.glassLevel,1,'Glass should start full')
  assert.ok(servedSnap.h.order.servedDraws>0&&servedSnap.h.order.servedDraws<=5,'Served draws must be 1..5: '+servedSnap.h.order.servedDraws)
  assert.ok(servedSnap.peakCalls<=25,'Served state exceeded 25 hotel draw calls: '+servedSnap.peakCalls)
  assert.ok(servedSnap.h.order.line?.ml&&servedSnap.h.order.line?.en,'Nobody says anything at the table')

  // The owner wants no captions unless somebody turns them on in Settings.
  assert.ok(!servedSnap.subVisible,'Caption shown although subtitles are off')

  // Take 3-4 sips/bites by E; glass level strictly decreases and >= 2 distinct lines show.
  const levels=[servedSnap.h.order.glassLevel]
  const seenLines=new Set([servedSnap.h.order.line.ml])
  for(let step=0;step<6;step++){
    await page.waitForTimeout(710)
    await page.keyboard.press('KeyE')
    await waitFrames(page,4)
    o=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order)
    if(o.line?.ml) seenLines.add(o.line.ml)
    assert.ok(o.glassLevel<levels.at(-1),'Glass level did not go down: '+JSON.stringify([...levels,o.glassLevel]))
    levels.push(o.glassLevel)
    if(o.stage==='paying') break
  }
  assert.equal(o.stage,'paying','Did not reach paying stage after sips/bites')
  assert.ok(levels.length>=4&&levels.length<=5,'Expected 3 or 4 sips/bites, got '+(levels.length-1))
  assert.ok(seenLines.size>=2,'Expected at least 2 distinct subtitles during meal, saw '+seenLines.size)

  // Pay with KeyE, stand up, money deducted and saved, camera & controls restored.
  await page.keyboard.press('KeyE')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='idle',null,{timeout:3000})
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.camBlend===0,null,{timeout:3000})
  await page.waitForTimeout(220)
  const after=await page.evaluate(()=>{
    const s=window.__SUNDAY__
    return {
      order:s.features.hotel.order,
      saved:localStorage.getItem('sunday-hotel-purse'),
      pos:[...s.position],
      heading:s.heading,
      pitch:s.game.input.look.pitch,
      camPos:[...s.features.hotel.order.camPos],
      holds:s.game.input.holds.size,
    }
  })
  assert.equal(after.order.purse,226,'Purse after paying 24 should be 226')
  assert.equal(after.saved,'226','Purse not persisted to localStorage')
  assert.equal(after.order.holding,false,'Hotel hold left behind after paying')
  assert.equal(after.holds,0,'Held inputs not released after standing up')
  assert.ok(Math.hypot(after.pos[0]-before.pos[0],after.pos[2]-before.pos[2])<.03,'Player moved unexpectedly after order')
  const headingDiff=Math.abs(((after.heading-before.heading+540)%360)-180)
  assert.ok(headingDiff<.25,'Heading did not restore after order: '+headingDiff)
  assert.ok(Math.abs(after.pitch-before.pitch)<.02,'Pitch did not restore after order')
  assert.ok(Math.hypot(after.camPos[0]-before.camPos[0],after.camPos[1]-before.camPos[1],after.camPos[2]-before.camPos[2])<.08,'Camera did not return to standing spot')

  await walk(page,'exit')
  assert.equal(await page.evaluate(()=>window.__SUNDAY__.features.hotel.order.inShop),false)
  assert.ok(await placeLocal(page,[[-.25,-4.45]]))
  await waitFrames(page)
  // Leaving early at EVERY step: menu, waiting, eating, paying (and leaving the room).
  // 1. menu -> Escape
  await page.keyboard.press('KeyE')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='menu',null,{timeout:3000})
  await page.keyboard.press('Escape')
  await waitFrames(page,4)
  o=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order)
  assert.equal(o.stage,'idle');assert.equal(o.holding,false);assert.equal(o.purse,226)

  // 2. waiting -> Leave button
  await page.keyboard.press('KeyE')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='menu',null,{timeout:3000})
  await page.keyboard.press('Digit2')
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='waiting',null,{timeout:3000})
  await page.locator('#hotel-leave').click()
  await waitFrames(page,4)
  o=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order)
  assert.equal(o.stage,'idle');assert.equal(o.holding,false);assert.equal(o.purse,226)

  // 3. eating -> Escape mid-meal
  await page.keyboard.press('KeyE')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='menu',null,{timeout:3000})
  await page.keyboard.press('Digit2')
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='eating',null,{timeout:8000})
  await page.waitForTimeout(610)
  await page.keyboard.press('KeyE')
  await page.keyboard.press('Escape')
  await waitFrames(page,4)
  o=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order)
  assert.equal(o.stage,'idle');assert.equal(o.holding,false);assert.equal(o.served,false);assert.equal(o.purse,226)

  // 4. paying -> Escape without paying
  await page.keyboard.press('KeyE')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='menu',null,{timeout:3000})
  await page.keyboard.press('Digit2')
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='eating',null,{timeout:8000})
  for(let i=0;i<5;i++){
    await page.waitForTimeout(710)
    await page.keyboard.press('KeyE')
    await waitFrames(page,3)
    const st=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order.stage)
    if(st==='paying') break
  }
  assert.equal(await page.evaluate(()=>window.__SUNDAY__.features.hotel.order.stage),'paying')
  await page.keyboard.press('Escape')
  await waitFrames(page,4)
  o=await page.evaluate(()=>window.__SUNDAY__.features.hotel.order)
  assert.equal(o.stage,'idle');assert.equal(o.holding,false);assert.equal(o.purse,226)

  // 5. Leaving the room while menu is open releases hold cleanly.
  await page.keyboard.press('KeyE')
  await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='menu',null,{timeout:3000})
  const outside=await placeLocal(page,[[.96,2.2],[.96,3.2],[.96,.79]])
  assert.ok(outside,'Could not place player outside room')
  await waitFrames(page,5)
  const afterLeaveRoom=await page.evaluate(()=>({
    order:window.__SUNDAY__.features.hotel.order,
    holds:window.__SUNDAY__.game.input.holds.size,
  }))
  assert.equal(afterLeaveRoom.order.stage,'idle','Leaving room did not cancel order')
  assert.equal(afterLeaveRoom.holds,0,'Leaving room left held input')

  console.log('Keyboard order + early exit OK:',{levels,lines:seenLines.size,purse:after.order.purse})
}

async function checkTouchAndHelp(desktopPage){
  const browser=desktopPage.context().browser()
  const url=new URL(desktopPage.url())
  url.searchParams.delete('cam')
  url.searchParams.set('off','menu')
  await desktopPage.goto('about:blank')

  const phoneContext=await browser.newContext({
    viewport:{width:390,height:844},
    deviceScaleFactor:2,
    hasTouch:true,
    isMobile:true,
  })
  const phoneErrors=[]
  try{
    const phone=await phoneContext.newPage()
    phone.on('pageerror',e=>phoneErrors.push(e.stack))
    phone.on('console',m=>{if(m.type()==='error') phoneErrors.push(m.text())})

    // Start with a saved ₹5 balance to test persistence, an unaffordable order and paid help.
    await phone.addInitScript(()=>localStorage.setItem('sunday-hotel-purse','5'))
    await phone.goto(url.href)
    await phone.waitForFunction(()=>window.__SUNDAY__?.ready||window.__SUNDAY__?.error,null,{timeout:30000})
    assert.equal(await phone.evaluate(()=>window.__SUNDAY__.features.hotel.order.purse),5,'Reload did not load saved purse (5)')
    // Held upright, the game first asks to turn the phone: play as it is held.
    await phone.locator('#turn button').tap()

    const atCounter=await placeLocal(phone,[[-.25,-4.45],[-.45,-4.45],[0,-4.55]])
    assert.ok(atCounter,'Phone: could not place near counter')
    await phone.waitForTimeout(260)
    const btnText=await phone.locator('#touch-actions [data-action="ride"] span').textContent()
    assert.equal(btnText,'Order','Touch primary button should say Order near counter')

    // Tap touch Order button -> try to order Porotta (₹60) with ₹5 -> kind joke!
    await tapCenter(phone,'#touch-actions [data-action="ride"]')
    await phone.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='menu',null,{timeout:3000})
    await tapCenter(phone,'#hotel-list [data-plus="porotta"]')
    await tapCenter(phone,'#hotel-submit')
    await waitFrames(phone,4)
    const shortState=await phone.evaluate(()=>window.__SUNDAY__.features.hotel.order)
    assert.equal(shortState.stage,'menu','Short-on-money should stay in menu')
    assert.ok(shortState.shortJoke?.ml&&shortState.shortJoke?.en,'Missing kind joke when short on money')
    assert.equal(shortState.purse,5)

    // Close menu and help carry glasses at the table (+₹40 -> ₹45).
    await tapCenter(phone,'#hotel-close')
    await phone.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='idle',null,{timeout:3000})
    const atTable=await placeLocal(phone,[[1.05,-1.62],[-1.05,-1.62],[0,-.52]])
    assert.ok(atTable,'Phone: could not place near table to carry glasses')
    await phone.waitForTimeout(220)
    assert.equal(await phone.locator('#touch-actions [data-action="ride"] span').textContent(),'Carry','Touch button should say Carry near table')
    await tapCenter(phone,'#touch-actions [data-action="ride"]')
    await waitFrames(phone,4)
    const helped=await phone.evaluate(()=>window.__SUNDAY__.features.hotel.order)
    assert.equal(helped.purse,45,'Helping carry glasses should earn 40 (5 -> 45)')
    assert.equal(helped.helpedCount,1)

    // Complete a whole order by touch: Sulaimani (15) + Parippuvada (12) = 27 -> purse 45 - 27 = 18.
    await walk(phone,'enter')
    await phone.waitForTimeout(220)
    await tapCenter(phone,'#touch-actions [data-action="ride"]')
    await phone.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='menu',null,{timeout:3000})
    await tapCenter(phone,'#hotel-list [data-plus="sulaimani"]')
    await tapCenter(phone,'#hotel-list [data-plus="parippuvada"]')
    await waitFrames(phone,3)
    assert.equal(await phone.evaluate(()=>window.__SUNDAY__.features.hotel.order.total),27)
    await tapCenter(phone,'#hotel-submit')
    await phone.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='eating',null,{timeout:8000})

    await phone.waitForTimeout(450)
    await phone.screenshot({path:'captures/hotel-touch.png'})
    let prevLevel=1.1
    for(let i=0;i<6;i++){
      await phone.waitForTimeout(710)
      await tapCenter(phone,'#hotel-act')
      await waitFrames(phone,4)
      const st=await phone.evaluate(()=>window.__SUNDAY__.features.hotel.order)
      assert.ok(st.glassLevel<prevLevel,'Touch sip did not lower glass level')
      prevLevel=st.glassLevel
      if(st.stage==='paying') break
    }
    assert.equal(await phone.evaluate(()=>window.__SUNDAY__.features.hotel.order.stage),'paying')
    await tapCenter(phone,'#hotel-act')
    await phone.waitForFunction(()=>window.__SUNDAY__.features.hotel.order.stage==='idle',null,{timeout:3000})
    const doneTouch=await phone.evaluate(()=>({
      order:window.__SUNDAY__.features.hotel.order,
      holds:window.__SUNDAY__.game.input.holds.size,
      saved:localStorage.getItem('sunday-hotel-purse'),
    }))
    assert.equal(doneTouch.order.purse,18,'Touch order purse should be 18 (45 - 27)')
    assert.equal(doneTouch.saved,'18')
    assert.equal(doneTouch.holds,0,'Phone holds not released')
    await walk(phone,'exit')
    assert.equal(await phone.evaluate(()=>window.__SUNDAY__.features.hotel.order.inShop),false)
    assert.equal(phoneErrors.length,0,phoneErrors.join('\n'))
    console.log('Touch order + short joke + carry glasses OK:',{purse:doneTouch.order.purse,helped:doneTouch.order.helpedCount})
  }finally{
    await phoneContext.close()
  }
}

await run(async page=>{
  const initial=await page.evaluate(()=>{const s=window.__SUNDAY__;return {gpu:s.renderer,backend:s.backend,size:s.resolution,h:s.features.hotel}})
  console.log(part,initial.gpu,initial.backend,initial.size,initial.h.draws,initial.h.triangles,initial.h.textureBytes)
  const h=initial.h
  assert.ok(h.visible&&h.draws<=25&&h.triangles<=80000&&h.textureBytes<=3000000)
  if(part==='touch') return checkTouchAndHelp(page)
  if(runPart('room')){
    await checkMapAndHint(page)
    const route=await walk(page)
    console.log('Walk in local metres (right, out, floor)',route)
    assert.ok(route.turn>.35&&route.path.at(-1)[1]>.55&&route.path.slice(0,3).every(p=>Math.abs(p[2]-.17)<.012))
  }
  const views=await page.evaluate(async()=>{
    const s=window.__SUNDAY__,room=s.game.person.root.parent.getObjectByName('Hotel')
    // Count actual submissions as well as total scene cost. Moving street traffic varies between loads.
    window.hotelPass={calls:0,triangles:0}
    room.traverse(o=>{
      if(!o.isMesh)return
      o.onBeforeRender=()=>{
        window.hotelPass.calls++
        window.hotelPass.triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
      }
    })
    return (await import('/src/core/cameras.ts')).spots
  })
  if(part==='keyboard')return checkKeyboardAndEarlyExit(page)
  const result={}
  const view=async (name,on)=>{
    await page.evaluate(({name,on,spot})=>{
      if(on)window.__SUNDAY__.setCamera('hotel-'+name)
      else window.__SUNDAY__.spotAt(spot)
    },{name,on,spot:views['hotel-'+name]})
    await page.waitForTimeout(270)
  }
  const shot=name=>page.screenshot({path:'captures/hotel-'+name+'.png'})
  for(const name of shots){
    await view(name,true)
    if(runPart('room')&&name==='table'){
      await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.tilt>.91)
      await shot(name)
      await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.sip===0)
      await shot('table-rest')
    }else if(runPart('room')&&name==='counter'){
      await page.waitForFunction(()=>window.__SUNDAY__.features.hotel.pull>.995)
      await shot(name)
    }else if(runPart('room')&&name!=='far')await shot(name)
    if(name==='far')assert.equal(await page.evaluate(()=>window.__SUNDAY__.features.hotel.draws),0)
    const {calls,tris}=await sample(page,680)
    const peak=await page.evaluate(async()=>{
      let calls=0,triangles=0
      for(let i=0;i<8;i++){
        window.hotelPass.calls=window.hotelPass.triangles=0
        await new Promise(requestAnimationFrame)
        calls=Math.max(calls,window.hotelPass.calls)
        triangles=Math.max(triangles,window.hotelPass.triangles)
      }
      return {hotelCalls:calls,hotelTriangles:triangles}
    })
    assert.ok(peak.hotelCalls<=25&&peak.hotelTriangles<=80000)
    if(name==='far')assert.equal(peak.hotelCalls,0)
    else assert.ok(peak.hotelCalls>0)
    result[name]={calls:paired(calls),triangles:paired(tris),...peak}
  }
  if(runPart('room')){
    await view('table',true)
    const {frames,maxGrip,maxFoot,maxSeat,sip,pull,rest}=await sample(page,15000)
    const fps=1000*frames.length/frames.reduce((a,b)=>a+b)
    console.log('15s inside',{fps,medianMs:median(frames),p95Ms:frames[Math.floor(.95*frames.length)],maxGrip,maxSeat,maxFoot,sip,pull,rest})

    assert.ok(maxGrip<=.02&&maxFoot<.01&&maxSeat<.005&&sip&&pull&&rest,'Grip, seat, soles or animation failed')
    assert.ok(fps>=30,'Below 30 fps')
  }
  if(part==='room'){ console.table(result);return }
  if(runPart('keyboard'))await checkKeyboardAndEarlyExit(page)
  const baseUrl=new URL(page.url())
  baseUrl.searchParams.set('off','menu,hotel')
  baseUrl.searchParams.delete('cam')
  await page.goto(baseUrl.href)
  await page.waitForFunction(()=>window.__SUNDAY__?.ready||window.__SUNDAY__?.error)
  assert.equal(await page.evaluate(()=>window.__SUNDAY__.features.hotel),undefined)
  assert.equal(await page.locator('#map-hotel').count(),0)
  for(const name of shots){
    await view(name,false)
    const {calls,tris}=await sample(page,680)
    const row=result[name]
    row.offCalls=paired(calls);row.offTriangles=paired(tris)
    row.deltaCalls=row.calls-row.offCalls;row.deltaTriangles=row.triangles-row.offTriangles
  }
  console.table(result)
  if(runPart('touch'))await checkTouchAndHelp(page)
  console.log('PASS — hotel')
},settings)
