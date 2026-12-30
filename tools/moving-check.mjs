// Does the player always move when a key is held?   node tools/moving-check.mjs [seconds, 60] [seed]
// Plays at random as a person would: walks, runs, talks, pushes, opens the map, takes scooters and vehicles, rides into
// things. A key held for 2 s must give movement, or the screen must say why not. In front of a wall another way must be open.
import {run} from './browser.mjs'
import assert from 'node:assert/strict'

const length=Number(process.argv[2])||60,seed=Number(process.argv[3])||Date.now()%100000
let rolled=seed
const random=(low=0,high=1)=>{rolled=(rolled*16807+11)%2147483647;return low+(high-low)*(rolled/2147483647)}
const pick=list=>list[Math.floor(random(0,list.length))]
const SPOTS=[[0,-17.4],[13,-18],[-9,27],[57,-33],[0,24],[-25,-20],[25,17],[-60,-60],[90,-60],[-20,60],[17,-2],[40,-30]]
console.log('seed',seed)

await run(async page=>{
  const key=page.keyboard,held=new Set(),count={foot:0,riding:0,driving:0,walls:0,said:0,talks:0,rides:0},wrong=[]
  const hold=async wanted=>{
    for(const k of [...held]) if(!wanted.includes(k)){await key.up(k);held.delete(k)}
    for(const k of wanted) if(!held.has(k)){await key.down(k);held.add(k)}
  }
  const see=()=>page.evaluate(()=>{
    const s=window.__SUNDAY__,g=s.game,mine=g.ride.mine
    return {phase:s.features.social?.vehicle!=null?'driving':s.phase,p:mine?[mine.x,mine.z]:[s.position[0],s.position[2]],v:s.speed,holds:[...g.input.holds],
      note:document.querySelector('#keys')?.hidden?'':document.querySelector('#keys')?.textContent??'',held:g.ride.held??'',
      focus:document.activeElement?.id||document.activeElement?.tagName,offer:!!s.offer?.ready,
      near:g.traffic.vehicles.filter(v=>Math.hypot(v.x-s.position[0],v.z-s.position[2])<5).map(v=>`${v.kind} v${v.v.toFixed(1)}`)}})
  const far=(a,b)=>Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1])
  /** Holds keys for `ms` and tells how far that went. */
  async function go(keys,ms=2000){
    const from=await see();let last=from,reach=0,said=''
    await hold(keys)
    const until=Date.now()+ms
    while(Date.now()<until){
      await page.waitForTimeout(100)
      last=await see();reach=Math.max(reach,far(from,last))
      if(last.held) said=last.note
      if(reach>.6) break
    }
    return {reach,last,said}
  }
  const turn=heading=>page.evaluate(h=>{window.__SUNDAY__.game.input.look.heading=h},heading)

  const end=Date.now()+length*1000
  while(Date.now()<end&&wrong.length<6){
    const did=[],settled=async()=>{const from=Date.now();let s=await see();while(!['foot','riding','driving'].includes(s.phase)&&Date.now()-from<4000){await page.waitForTimeout(80);s=await see()}return s}
    // Taking or sitting down is a movement of its own: at most 4 s.
    let s=await settled()
    if(s.phase==='foot'){
      // Where things happen: beside a person, a vehicle or a free scooter, or anywhere.
      const go=pick(['person','person','vehicle','scooter','scooter','spot','stay'])
      if(go!=='stay'){
        did.push(go)
        const at=await page.evaluate(([go,r,spot])=>{
          const g=window.__SUNDAY__.game,me=window.__SUNDAY__.position,close=l=>l.filter(o=>Math.hypot(o.x,o.z)<120)
          const list=go==='person'?close(g.people.map(p=>p.root?.position??p.position??p).filter(p=>Number.isFinite(p.x))):go==='vehicle'?close(g.traffic.vehicles):go==='scooter'?g.ride.scooters:[]
          const o=list.length?list[Math.floor(r*list.length)]:{x:spot[0],z:spot[1]}
          for(let i=0;i<24;i++){const a=r*50+i*.8,d=1.1+(i%4)*.35,x=o.x+Math.sin(a)*d,z=o.z+Math.cos(a)*d
            if(window.__SUNDAY__.place(x,z,Math.atan2(o.x-x,-(o.z-z))*180/Math.PI)) return true}
          return false},[go,random(),pick(SPOTS)])
        if(!at) did.push('no room')
        await page.waitForTimeout(250)
        if(go==='scooter'||go==='vehicle'){did.push('take');await key.press('e');await page.waitForTimeout(500)}
      }
      if((await see()).phase==='foot'&&random()<.75){const k=pick(['e','e','g','g','m','c','v','h']);did.push(k);await key.press(k);await page.waitForTimeout(random(60,900))
        // Close only what did open: Escape with nothing open opens Settings, which holds the player, rightly.
        if((k==='m'||k==='c')&&(await see()).holds.length){await key.press(k==='m'?pick(['m','Escape']):'Escape');did.push('close')}}
      s=await settled()
    }
    if(s.phase==='foot'){
      count.foot++
      const run=random()<.4?['Shift']:[],h=random(0,6.28)
      let moved=false,tries=[]
      for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
        await turn(h+a)
        const r=await go(['w',...run],a?1000:2000)
        tries.push(r)
        if(r.reach>.4||r.last.phase!=='foot'){moved=true;break}
        // Held by something: walls do not matter then.
        if(r.last.holds.length) break
        count.walls++
      }
      if(!moved){const l=tries.at(-1).last;wrong.push({where:'foot',did,at:l.p.map(n=>+n.toFixed(1)),holds:l.holds,focus:l.focus,note:l.note,near:l.near})}
      await hold([])
      if(tries.at(-1).last.holds.length) await key.press('Escape')
    }else if(s.phase==='riding'||s.phase==='driving'){
      const kind=s.phase
      count[kind]++
      const steer=pick([[],[],['a'],['d']])
      const ahead=await go(['w',...steer],2000)
      if(ahead.reach<.4&&ahead.last.phase===kind){
        if(ahead.said) count.said++
        const back=await go(['s'],2000)
        if(!ahead.said||back.reach<.25) wrong.push({where:kind,did,at:ahead.last.p.map(n=>+n.toFixed(1)),ahead:+ahead.reach.toFixed(2),back:+back.reach.toFixed(2),held:ahead.last.held,said:ahead.said,back_held:back.last.held,holds:back.last.holds,near:back.last.near})
      }else if(random()<.7) await go(['w',...steer],pick([1500,3000]))
      if(random()<(kind==='driving'?.6:.25)){await go(['s'],900);await hold([]);await key.press('e');count.rides++}
    }else wrong.push({where:'between',phase:s.phase,did,at:s.p,holds:s.holds})
  }
  await hold([])
  console.log(count);for(const w of wrong) console.log(JSON.stringify(w))
  await page.screenshot({path:'captures/moving.jpg',type:'jpeg',quality:70})
  assert.equal(wrong.length,0,`${wrong.length} times a key gave no movement`)
  console.log('moving passed: '+(count.foot+count.riding+count.driving)+' tries')
})
