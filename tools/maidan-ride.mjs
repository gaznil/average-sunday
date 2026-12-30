// From Caltex to the lit tree by scooter, once round it and back into town: node tools/maidan-ride.mjs [seed]
// Fails on a stop, a fall, a jump in height, or a gap in the walls anywhere on the way (a flood of steps over the whole region).
import assert from 'node:assert/strict'
import {run} from './browser.mjs'
const {routes}=await import('../src/world/traffic/routes.ts')
const {onWay,TREE,GATE}=await import('../src/world/maidan/area.ts')
const every=(r,from,to)=>{const out=[];for(let i=from;i<=to;i+=4) out.push([r.x[i],r.z[i]]);return out}
const away=routes.find(r=>r.from==='north'&&r.to==='northwest'),home=routes.find(r=>r.from==='northwest'&&r.to==='north')
const pick=(r,test)=>every(r,0,r.length-1).filter(test)
const round=Array.from({length:15},(_,i)=>{const a=.35-i/14*2*Math.PI;return [TREE.x+Math.sin(a+Math.PI)*17,TREE.z+Math.cos(a+Math.PI)*17]})
const back=pick(home,([x])=>x>-383) // the same route goes on out of town to the north: cut where it first reaches the town
const way=[[-9.6,28],[-11,20],[-14,8],[-15,0],...pick(away,([x,z])=>Math.hypot(x,z)>17&&x<0&&z<0&&x>-402),[-411,-101.5],[GATE.x,GATE.z],[-413,-84],[-409,-55],[-402,-26],...round,
  [-403,-30],[-412.5,-82],[GATE.x+.5,GATE.z],[-411,-101.5],[-402,-107],[-391,-113],...back.slice(0,back.findIndex(([x,z])=>Math.hypot(x,z)<95))] // back into town; the junction itself, with its queues, is tools/playtest.mjs
await run(async page=>{
  await page.waitForTimeout(2500)
  // Nobody may slip out between two walls: steps of half a metre from the road, wherever a walker fits.
  const flood=await page.evaluate(({town})=>{
    const g=window.__SUNDAY__.game,shape=g.player.body.shape,none={x:0,y:0,z:0,w:1},S=.5,key=(i,k)=>i*4096+k
    const free=(x,z)=>!g.world.intersectionWithShape({x,y:1.25,z},none,shape,undefined,undefined,g.player.body)
    const seen=new Set(),todo=[[-300,-236]],leaks=[];seen.add(key(-300+2048,-236+2048)) // (-150,-118), on the road
    while(todo.length){
      const [i,k]=todo.pop(),x=i*S,z=k*S
      if(Math.hypot(x,z)<town-8) continue
      const inSchoolYard = x >= -342 && x <= -246 && z >= -188
      const inSouthYard = x >= -358 && x <= -249 && z >= -112 && z <= -34
      if(x<-486||x>-60||z>89||(z<-139&&!inSchoolYard)||(x>-299&&z>-70&&Math.hypot(x,z)>town+2&&!inSouthYard)){leaks.push([x,z]);if(leaks.length>12) break;continue}
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=key(i+a+2048,k+b+2048);if(!seen.has(n)&&free((i+a)*S,(k+b)*S)){seen.add(n);todo.push([i+a,k+b])}}
    }
    return {leaks,cells:seen.size,tree:seen.has(key(-2*392+2048,2*4+2048))}
  },{town:146})
  console.log('walls',JSON.stringify(flood))
  assert(flood.tree,'The tree cannot be reached on foot');assert(!flood.leaks.length,'A gap in the walls')
  const start=await page.evaluate(()=>{const s=window.__SUNDAY__,g=s.game,i=1,{x,z}=g.ride.scooters[i]
    for(let a=0;a<6.3;a+=.3) if(s.place(x+Math.sin(a)*1.35,z+Math.cos(a)*1.35)) return [x,z]})
  assert(start,'No room beside the scooter')
  await page.waitForTimeout(300);await page.keyboard.press('e')
  await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:4000})
  await page.evaluate(way=>{
    const s=window.__SUNDAY__,g=s.game,log=window.__RIDE__={next:0,done:false,stops:[],heights:[],top:0,slow:0,marks:{},began:performance.now(),frames:0,long:0}
    const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));let still=0,last=performance.now(),y=null,back=0
    const step=now=>{
      const dt=(now-last)/1000;last=now
      const c=s.scooter;if(!c){log.lost=true;return}
      log.frames++;if(dt>.12) log.long++
      while(log.next<way.length&&Math.hypot(way[log.next][0]-c.x,way[log.next][1]-c.z)<4.2) log.next++
      if(log.next>=way.length){log.done=true;g.input.stick.forward=0;g.input.stick.right=0;return}
      const [tx,tz]=way[log.next],off=wrap(Math.atan2(tx-c.x,tz-c.z)-c.yaw),far=c.x<-95
      const aim=Math.abs(off)>.5?4:far?12:7
      if(back>now){g.input.stick.forward=-1;g.input.stick.right=Math.sign(off)}
      else{g.input.stick.forward=c.v<aim?1:c.v>aim+2?-.5:0;g.input.stick.right=Math.max(-1,Math.min(1,-off*2.4))}
      const height=g.player.p.y,floorY=g.ride.mine.y
      if(y!==null&&Math.abs(floorY-y)>.12) log.heights.push([c.x,c.z,y,floorY].map(n=>+n.toFixed(2)))
      y=floorY;log.top=Math.max(log.top,c.v)
      still=Math.abs(c.v)<.4?still+dt:0
      if(still>1.2&&log.next>1){log.stops.push([+c.x.toFixed(1),+c.z.toFixed(1),log.next,g.ride.note]);still=0;if(log.stops.length>3) back=now+1300}
      const k=Math.floor(c.x/-40);log.marks[k]??=+c.v.toFixed(1)
      requestAnimationFrame(step)
    };requestAnimationFrame(step)
  },way)
  const end=Date.now()+230000
  for(let shot=0;;){
    const r=await page.evaluate(()=>({...window.__RIDE__,at:window.__SUNDAY__.scooter}))
    if(r.done||r.lost||Date.now()>end||r.stops.length>8){
      console.log(`way point ${r.next} of ${way.length}, ${((Date.now()-end+230000)/1000).toFixed(0)} s, top ${(r.top*3.6).toFixed(0)} km/h, pictures over 120 ms: ${r.long}`)
      console.log('stops',JSON.stringify(r.stops),'jumps in height',JSON.stringify(r.heights.slice(0,8)),'at',JSON.stringify(r.at))
      assert(r.done,'Did not get there and back')
      const out=r.stops.filter(([x,z])=>onWay(x,z)&&!(x>-120))
      assert(!out.length,'Stopped on the way')
      assert(!r.heights.length,'Fell or jumped')
      break
    }
    if(process.env.SHOTS&&r.at&&r.at.x<-90&&shot<6*Number(process.env.SHOTS)) await page.screenshot({path:`captures/maidan-ride-${shot++}.png`})
    await page.waitForTimeout(500)
  }
  console.log('rode there, round the tree and back')
},{scale:'0.8333',time:'evening',...Object.fromEntries(new URLSearchParams(process.env.Q??''))})
