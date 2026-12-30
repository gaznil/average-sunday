// Where the offers stand (docs/briefs/41, part 3): node tools/offers-check.mjs   About a minute.
// Every kind at once, on two computers and a phone held both ways: nothing over the player or in the middle third, nothing on
// anything else, and nothing that is offered twice. Pictures of real moments go to captures/offers-*.png.
import assert from 'node:assert/strict'
import {run} from './browser.mjs'

/** In one go, so that no feature can take its offer away meanwhile. */
const all=()=>{
  const box=document.querySelector('#offers'),buttons=[...box.querySelectorAll('button')],was=buttons.map(b=>[b,b.hidden,b.querySelector('span').textContent])
  const words={'street-R':'Get out','street-1':'Tea?','street-2':'See you!','carol-stop':'Stop',carol:'Ask for a song','push-player':'Push player',hotel:'Order at the counter',milma:'Tea and more','street-F':'Talk','street-G':'Push','street-H':'Horn','street-E':'Take',ride:'Ride'}
  const per=new Map(),game=window.__SUNDAY__.game,foot=game.ride.phase==='foot'
  // One of each key, as in the game: the one with the most words.
  for(const b of buttons){
    const label=words[b.dataset.offer]??b.dataset.offer
    b.hidden=true
    // Nobody answers a talk or asks for a song while he drives.
    if(!foot&&!/ride|street-[RH]|carol-stop/.test(b.dataset.offer)) continue
    b.classList.remove('known');b.querySelector('span').textContent=label
    if(!per.has(b.dataset.key)||(words[per.get(b.dataset.key).dataset.offer]??'').length<label.length) per.set(b.dataset.key,b)
  }
  for(const b of per.values()) b.hidden=false
  const note=document.createElement('p');note.textContent='The driver is stopping';box.prepend(note)
  const rect=e=>{const r=e.getBoundingClientRect();return {id:e.dataset.offer??e.dataset.action??e.id??e.tagName,text:e.querySelector('span')?.textContent.trim()??'',l:r.left,t:r.top,r:r.right,b:r.bottom}}
  const seen=e=>e.checkVisibility({visibilityProperty:true})&&e.getBoundingClientRect().width>1
  const offers=[...box.children].filter(seen).map(rect)
  const others=[...document.querySelectorAll('#bar>div>*,#minimap,#meter:not(.off),#keys,#touch-stick,#touch-actions button,#touch-steer,#touch-pedals')].filter(seen).map(rect)
  const p=window.__SUNDAY__.game.player.p.clone(),cam=window.__SUNDAY__.game.camera
  const feet=p.clone().project(cam),head=p.clone();head.y+=1.8;head.project(cam)
  const tall=(head.y-feet.y)/2*innerHeight,x=(feet.x+1)/2*innerWidth
  // Seen from outside only: from inside the helmet he fills the whole picture.
  const outside=foot&&game.person.root.visible&&cam.position.distanceTo(p)>2
  // Arms and shoulders, and below them the narrower legs.
  const player=!outside?{l:0,r:0,t:0,b:0}:{l:x-tall*.18,r:x+tall*.18,t:(1-head.y)/2*innerHeight,b:(1-feet.y)/2*innerHeight}
  const waist=player.t+(player.b-player.t)*.62,legs={...player,l:x-tall*.125,r:x+tall*.125,t:waist}
  player.b=waist
  note.remove()
  for(const [b,hidden,text] of was){b.hidden=hidden;b.querySelector('span').textContent=text}
  const bad=[],hits=(a,b)=>Math.min(a.r,b.r)-Math.max(a.l,b.l)>1&&Math.min(a.b,b.b)-Math.max(a.t,b.t)>1
  const on=hits,over=o=>outside&&(hits(o,player)||hits(o,legs))
  for(const [i,o] of offers.entries()){
    const name=o.id||'note'
    if(o.l<0||o.t<0||o.r>innerWidth||o.b>innerHeight) bad.push(name+' off the screen')
    if(o.l<innerWidth*2/3-1) bad.push(`${name} in the middle third (${Math.round(o.l)} of ${innerWidth})`)
    if(over(o)) bad.push(name+' over the player')
    for(const x of [...offers.slice(i+1),...others]) if(on(o,x)) bad.push(name+' on '+x.id)
  }
  // The round buttons are offers too. The other controls under the thumbs are not.
  for(const o of others.filter(o=>/^(talk|push|ride)$/.test(o.id))){
    if(o.l<innerWidth*2/3-1) bad.push(`round ${o.id} in the middle third (${Math.round(o.l)} of ${innerWidth})`)
    if(over(o)) bad.push(`round ${o.id} over the player`)
  }
  const dot=document.querySelector('#use')
  if(dot&&seen(dot)&&over(rect(dot))&&game.ride.offer?.ready) bad.push('the dot over the player')
  const said=[...offers,...others].map(o=>o.text).filter(Boolean)
  for(const [i,t] of said.entries()) if(said.indexOf(t)!==i) bad.push('two buttons say '+t)
  return {bad,outside,offers:offers.map(o=>o.text||'note')}
}
const wrong=[]
async function look(page,name){
  const {bad,offers,outside}=await page.evaluate(all)
  console.log(name.padEnd(18),outside?'player seen;':'',offers.join(', ')||'none drawn',bad.length?bad:'ok')
  wrong.push(...bad.map(b=>name+': '+b))
}
const band=page=>page.evaluate(()=>{
  const s=window.__SUNDAY__,[x,,z]=s.features.christmas.carol.position
  for(let a=0;a<6.3;a+=.4) if(s.place(x+Math.sin(a)*3,z+Math.cos(a)*3,a*57.3+180)) return true
})
const scooter=page=>page.evaluate(()=>{
  const s=window.__SUNDAY__,q=s.game.ride.scooters[0]
  for(let i=0;i<20;i++) if(s.place(q.x+Math.sin(i)*1.2,q.z+Math.cos(i)*1.2,0)) return true
})
const SIZES={computer:[[1920,1080],[1280,640]],phone:[[844,390],[390,844]]}
// node tools/offers-check.mjs phone   only that half
await run(async page=>{
  for(const kind of process.argv[2]?[process.argv[2]]:['computer','phone']){
    if(kind==='phone'){
      const url=new URL(page.url());url.searchParams.set('touch','1')
      await page.goto(url.href)
      await page.waitForFunction(()=>window.__SUNDAY__?.ready,null,{timeout:60000})
    }
    const each=async what=>{for(const [w,h] of SIZES[kind]){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(350);await look(page,`${what} ${w}x${h}`);await page.screenshot({path:`captures/offers-${what}-${w}.png`})}}
    assert(await page.evaluate(()=>window.__SUNDAY__.place(0,-17.4,180)||window.__SUNDAY__.place(6,-16.8,180)));await page.waitForTimeout(900);await each('open')
    assert(await band(page),'no room beside the band');await page.waitForTimeout(500);await each('band')
    assert(await scooter(page));await page.waitForTimeout(500)
    await each('scooter')
    // Behind the open map the scooter is offered to nobody, and E does not get on it.
    await page.keyboard.press('m');await page.locator('#map-big').waitFor({state:'visible'});await page.waitForTimeout(300)
    const behind=await page.evaluate(()=>[...document.querySelectorAll('#offers button')].filter(b=>b.checkVisibility()).map(b=>b.dataset.offer))
    await page.keyboard.press('e');await page.waitForTimeout(400)
    const phase=await page.evaluate(()=>window.__SUNDAY__.phase)
    if(behind.length||phase!=='foot') wrong.push(`${kind}: behind the map ${behind} was offered, then ${phase}`)
    if(await page.locator('#map-big').isVisible()) await page.keyboard.press('m')
    await page.locator('#map-big').waitFor({state:'hidden'});await page.waitForTimeout(300)
    await page.keyboard.press('e')
    await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:5000})
    await each('riding')
  }
},{online:'0',time:'evening'})
assert.equal(wrong.length,0,wrong.join('\n'))
console.log('offers ok')
