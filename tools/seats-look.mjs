// node tools/seats-look.mjs [scooter,auto,car,bus,carrier] [address options]   Everybody on his seat, seen from outside: captures/seats/<kind>-*.png
import {mkdir} from 'node:fs/promises'
import {run} from './browser.mjs'
const kinds=(process.argv[2]||'scooter,auto,car,bus,carrier').split(','),more=Object.fromEntries(new URLSearchParams(process.argv[3]??''))
await mkdir('captures/seats',{recursive:true})
await run(async page=>{
  await page.setViewportSize({width:1280,height:800})
  await page.evaluate(async()=>{
    const [{actor},seats,{decodeAvatar}]=await Promise.all([import('/src/core/body.ts'),import('/src/core/seats.ts'),import('/src/core/avatar.ts')])
    const s=window.__SUNDAY__,g=s.game,scene=g.person.root.parent
    const crew=await Promise.all([0,1,2].map(()=>actor()))
    for(const [i,a] of crew.entries()){await a.dress({body:[1,3,5][i]});scene.add(a.root);a.root.visible=false}
    window.look={v:null,crew,show(id,lean,steer,view){
      const v=g.traffic.vehicles[id]
      if(!this.home){this.home={x:v.x,z:v.z,yaw:v.yaw,id}}
      Object.assign(v,{borrowed:true,guest:true,occupied:false,v:0,x:-4,z:17,y:.03,yaw:1.2,wheels:{steer,lean,pitch:0,spin:0,rearSpin:0}})
      this.v=v
      const n=seats.placesIn(v.kind);v.seated=crew.map((_,i)=>seats.neighbour(v.kind,i)).filter(k=>k>=0)
      crew.forEach((a,i)=>{a.root.visible=i<n;a.previewHelmet(v.kind==='scooter')})
      const [side,ahead,up,at]=view,c=Math.cos(v.yaw),q=Math.sin(v.yaw)
      s.spotAt([[v.x+side*c+ahead*q,up,v.z-side*q+ahead*c],[v.x,at,v.z],42])
      return v.kind
    },done(){const v=this.v;Object.assign(v,{x:v.x,z:90+Math.random()*9});delete v.guest;delete v.wheels;delete v.borrowed;delete v.seated;v.left=0}}
    const tick=()=>{requestAnimationFrame(tick);const v=window.look.v;if(!v)return
      Object.assign(v,{x:-4,z:17,yaw:1.2,v:0});crew.forEach((a,i)=>{if(a.root.visible) seats.sitIn(v,i,a,.016,g.ride)})}
    tick()
  })
  const views={scooter:[[2.6,.3,1.3,.85],[0,-3,1.6,.9],[-1.9,2,1.4,.9]],auto:[[2.6,1.4,1.4,1],[-2.4,2.2,1.4,1]],car:[[2.7,1.9,1.5,1],[-2.8,.6,1.4,1]],bus:[[-3.2,8.5,2.4,2],[3.6,4,2.4,2]],carrier:[[2.7,2.6,1.6,1.3]]}
  for(const kind of kinds){
    const id=await page.evaluate(kind=>window.__SUNDAY__.game.traffic.vehicles.find(v=>v.kind===kind).id,kind)
    for(const [i,view] of views[kind].entries()){
      const lean=kind==='scooter'&&i===1?-.42:0
      await page.evaluate(([id,lean,view])=>window.look.show(id,lean,lean?.12:0,view),[id,lean,view])
      await page.waitForTimeout(450)
      await page.screenshot({path:`captures/seats/${kind}-${i}.png`})
    }
    await page.evaluate(()=>{window.look.done();window.look.v=null})
  }
},{time:'sunny',scale:'1',...more})
