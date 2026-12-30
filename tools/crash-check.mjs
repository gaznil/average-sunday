// Is solid solid? node tools/crash-check.mjs
// Drives scooter, auto, car and bus into each kind of thing at 5 to 70 km/h, with smooth and with long frames,
// without waiting for pictures. Fixed: the middle of the vehicle never passes through it. Loose: it flies.
// Also: a kerb costs pace only at its edge (D46), and ten presses of a horn are no louder than one.
import {run} from './browser.mjs'

await run(async page=>{
  const found=await page.evaluate(async()=>{
    const {test}=await import('/src/features/wreck/index.ts')
    const R=test.R,g=test.game,{ride,world,traffic,input}=g
    const PACES=[5,15,30,50,70],DTS=[.016,.1]
    const vehicles=[{name:'scooter',shape:undefined},...['auto','car','bus'].map(name=>({name,shape:traffic.vehicles.find(v=>v.kind===name&&v.model)?.model.drive}))]
    const size=v=>v.shape?.half??{x:.29,y:.46,z:.92}
    const body=ride.scooters[0].body,was={half:body.halfExtents(),at:body.translation(),turn:body.rotation()}
    const quat=yaw=>({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
    const fixed=c=>!g.loose.has(c.handle)&&c!==g.player.body
    const floorAt=(x,z)=>g.floor(x,1.2,z)

    // ---- The things, a few of each kind.
    const things=[]
    const kinds={'stop pad':h=>Math.abs(h.x-2.25)<.01&&Math.abs(h.z-.2)<.01,'end wall':h=>Math.abs(h.z-.15)<.001&&h.x>2&&h.y>.6,
      'pole':h=>Math.abs(h.x-.17)<.001&&Math.abs(h.z-.17)<.001,'low wall or railing':h=>h.x>1.2&&h.z<=.21&&h.y<=.6,
      'compound wall':h=>h.x>1&&Math.abs(h.z-.2)<.001&&h.y>.7}
    const seen={}
    world.forEachCollider(c=>{
      if(!fixed(c)||c.shapeType()!==R.ShapeType.Cuboid) return
      const h=c.halfExtents(),p=c.translation(),q=c.rotation()
      for(const [kind,is] of Object.entries(kinds)) if(is(h)&&(kind!=='stop pad'||h.x>2)){
        (seen[kind]??=[]).push({kind,x:p.x,z:p.z,yaw:2*Math.atan2(q.y,q.w),collider:c,thick:Math.min(h.x,h.z)});break
      }
    })
    // Building walls: the thing is wherever the first ray from the street ends.
    for(let a=0;a<360;a+=3){
      const x=Math.sin(a*Math.PI/180)*17.4,z=Math.cos(a*Math.PI/180)*17.4
      const hit=world.castRayAndGetNormal(new R.Ray({x,y:1.2,z},{x:x/17.4,y:0,z:z/17.4}),60,true,undefined,undefined,undefined,undefined,fixed)
      if(hit&&hit.collider.shapeType()===R.ShapeType.TriMesh){
        const n=hit.normal,d=hit.timeOfImpact
        ;(seen['building wall']??=[]).push({kind:'building wall',x:x+x/17.4*d,z:z+z/17.4*d,yaw:Math.atan2(n.x,n.z),collider:hit.collider,thick:0})
      }
    }
    // A loose prop must move on screen as well as in physics. Its vertices must return exactly.
    const checkpoints=g.scene.getObjectByName('checkpoints')
    const paint=checkpoints.getObjectByName('paint').geometry.getAttribute('position')
    const original=paint.array.slice()
    const verified=new Set()
    function checkDrawing(t){
      let moved=false
      for(let i=0;i<paint.count;i++){
        const j=3*i
        if(Math.abs(original[j]-t.x)>1.1||Math.abs(original[j+2]-t.z)>1.1)continue
        if(Math.hypot(paint.getX(i)-original[j],paint.getY(i)-original[j+1],paint.getZ(i)-original[j+2])>.1){moved=true;break}
      }
      if(!moved)throw Error(t.kind+' physics moved without the paint')
      test.reset()
      if(!original.every((v,i)=>paint.array[i]===v))throw Error(t.kind+' did not return exactly')
      verified.add(t.kind)
    }
    const loose=test.read().props
    for(const kind of ['barrier','cone']) seen[kind]=loose.filter(p=>p.kind===kind).map(p=>({kind,x:p.x,z:p.z,yaw:p.yaw,loose:true,thick:.3}))
    // Parked scooters belong to the traffic.
    seen['parked scooter']=traffic.vehicles.filter(v=>v.parked&&v.kind==='scooter').map(v=>({kind:'parked scooter',x:v.x,z:v.z,yaw:v.yaw,loose:true,thick:.4,vehicle:v}))

    /** A clear straight way at it for this vehicle: from where and which way. */
    function approach(t,v){
      const half=size(v)
      for(const turn of [0,Math.PI,Math.PI/2,-Math.PI/2]) for(const far of [6,3.5]){
        // Thin walls are met across their thickness.
        if(!t.loose&&t.kind!=='pole'&&turn%Math.PI) continue
        const n=t.yaw+turn,back=far+half.z+t.thick,x=t.x+Math.sin(n)*back,z=t.z+Math.cos(n)*back,under=floorAt(x,z)
        if(!under||under.y>.3||Math.hypot(x,z)>146) continue
        const heading=Math.atan2(t.x-x,t.z-z),shape=new R.Cuboid(half.x,.5,half.z),from={x,y:under.y+.8,z}
        // At 5 km/h the driver waits for people, who stand still throughout the wall test.
        if(t.kind==='building wall'&&g.people.entries.some(({person:p})=>{
          const dx=p.x-x,dz=p.z-z,along=dx*Math.sin(heading)+dz*Math.cos(heading)
          return along>0&&along<back+1&&Math.abs(dx*Math.cos(heading)-dz*Math.sin(heading))<half.x+.43
        })) continue
        if(world.intersectionWithShape(from,quat(heading),shape,undefined,undefined,body,undefined,c=>c!==g.player.body)) continue
        const hit=world.castShape(from,quat(heading),{x:Math.sin(heading),y:0,z:Math.cos(heading)},shape,0,back+.3,false,undefined,undefined,body,undefined,c=>c!==g.player.body)
        const first=hit?.collider.translation()
        // A parked scooter has to be the first thing in the way; a cone has no collider to meet.
        if(t.collider?hit?.collider.handle!==t.collider.handle:t.vehicle?!first||Math.hypot(first.x-t.x,first.z-t.z)>.05:hit&&hit.time_of_impact<back-half.z-1) continue
        return {x,y:under.y,z,yaw:heading,back}
      }
      return null
    }
    const scooter=(a,v)=>({x:a.x,y:a.y,z:a.z,yaw:a.yaw,v:0,steer:0,lean:0,pitch:0,spin:0,rearSpin:0,home:{...a},body,left:0,boxed:false,shape:v.shape})
    function drive(t,v,kmh,dt){
      test.reset();world.step()
      const a=approach(t,v)
      if(!a) throw Error('Lost clear approach for '+v.name+' against '+t.kind+' at '+kmh)
      const h=size(v)
      body.setHalfExtents({x:h.x,y:.55,z:h.z})
      const s=scooter(a,v)
      body.setTranslation({x:s.x,y:s.y+.8,z:s.z});body.setRotation(quat(s.yaw))
      world.step()
      s.v=kmh/3.6
      let through=false,met=0,top=0
      input.stick.forward=1
      for(let time=0;time<(a.back+9)/(kmh/3.6)&&time<9;time+=dt){
        const x=s.x,z=s.z,speed=Math.abs(s.v)
        ride.drive(s,dt);test.step(dt,[s]);world.step()
        const dx=s.x-x,dz=s.z-z,d=Math.hypot(dx,dz)
        if(!met&&test.read().hardest>0){met=test.read().hardest;top=speed}
        if(d>.01&&world.castRay(new R.Ray({x,y:s.y+.6,z},{x:dx/d,y:0,z:dz/d}),d,true,undefined,undefined,body,undefined,fixed)) through=true
        if(t.loose&&!t.vehicle&&test.read().props.some(p=>p.down&&p.x===t.x&&p.z===t.z&&p.moved>.6)) break
      }
      input.stick.forward=0
      // Let what was hit land.
      for(let time=0;time<1.5;time+=.05) test.step(.05,[])
      const flew=t.vehicle?+Math.hypot(t.vehicle.x-t.x,t.vehicle.z-t.z).toFixed(1):t.loose?test.read().props.find(p=>p.kind===t.kind&&p.x===t.x&&p.z===t.z).moved:null
      // A parked scooter goes over, and slides if nothing stands behind it. At walking pace it only rocks.
      const fell=!!t.vehicle&&(t.vehicle.wheels?.lean??0)>1
      return {through,met:Math.round(met*3.6),flew,fell,way:+Math.hypot(s.x-a.x,s.z-a.z).toFixed(1),need:+(a.back-h.z-t.thick).toFixed(1),dt,left:+s.v.toFixed(2),at:[+s.x.toFixed(1),+s.z.toFixed(1)],ok:t.loose?fell||flew>(t.vehicle?Math.min(.5,kmh/30):.6):!through&&(met>0||Math.hypot(s.x-a.x,s.z-a.z)>a.back-h.z-t.thick-.5)}
    }

    const table=[],tried={}
    for(const [kind,list] of Object.entries(seen)) for(const v of vehicles){
      test.reset();world.step()
      const t=list.find(t=>approach(t,v))
      if(!t){table.push({thing:kind,vehicle:v.name,cells:'no clear way at any'});continue}
      const cells={}
      for(const kmh of PACES) for(const dt of DTS){
        const r=drive(t,v,kmh,dt)
        if(t.loose&&!t.vehicle&&r.flew>.6&&!verified.has(t.kind))checkDrawing(t)
        const cell=cells[kmh]??={ok:true,through:false,met:0,flew:null,fell:false}
        cell.fell||=r.fell
        cell.ok&&=r.ok;if(!r.ok)(cell.why??=[]).push(r);cell.through||=r.through;cell.met=Math.max(cell.met,r.met)
        if(r.flew!==null) cell.flew=Math.max(cell.flew??0,r.flew)
      }
      table.push({thing:kind,vehicle:v.name,cells})
    }
    test.reset()
    if(!verified.has("cone")||!verified.has("barrier"))throw Error("Loose drawing checks incomplete")
    body.setHalfExtents(was.half);body.setTranslation(was.at);body.setRotation(was.turn)

    // ---- The kerb.
    let kerb=null
    const flat=new R.Cuboid(.29,.3,.92)
    search: for(let r=20;r<80;r+=1) for(let a=0;a<360;a+=5) for(const turn of [Math.PI/2,-Math.PI/2,0,Math.PI]){
      const x=Math.sin(a*Math.PI/180)*r,z=Math.cos(a*Math.PI/180)*r,yaw=a*Math.PI/180+turn,fx=Math.sin(yaw),fz=Math.cos(yaw)
      let good=true
      for(let d=-1;d<=22&&good;d+=.5){
        const under=floorAt(x+fx*d,z+fz*d)
        good=!!under&&(d<6?under.name==='asphalt'&&under.y<.08:d<8?true:under.name==='footpath')
      }
      if(!good||world.castShape({x,y:1,z},quat(yaw),{x:fx,y:0,z:fz},flat,0,22,false,undefined,undefined,body,undefined,c=>c!==g.player.body)) continue
      kerb={x,z,yaw};break search
    }
    let pace=null
    if(kerb){
      const s=scooter({x:kerb.x,y:floorAt(kerb.x,kerb.z).y,z:kerb.z,yaw:kerb.yaw},vehicles[0])
      body.setTranslation({x:s.x,y:s.y+.8,z:s.z});body.setRotation(quat(s.yaw));world.step()
      s.v=8;input.stick.forward=1
      const log=[]
      for(let t=0;t<2.4;t+=.016){ride.drive(s,.016);world.step();log.push({t,v:s.v,y:s.y})}
      input.stick.forward=0
      const edge=log.find(p=>p.y>.09)
      pace=edge&&{before:+log.find(p=>p.t>=edge.t-.2).v.toFixed(1),lowest:+Math.min(...log.filter(p=>p.t>=edge.t-.2&&p.t<edge.t+.3).map(p=>p.v)).toFixed(1),
        after:+(log.find(p=>p.t>=edge.t+1)??log.at(-1)).v.toFixed(1)}
      body.setTranslation(was.at);body.setRotation(was.turn)
    }

    // ---- The horn: a steady tone for a recording, ten presses a tenth of a second apart against one.
    const {honk}=await import('/src/audio/vehicles.ts')
    async function sound(presses){
      const rate=22050,ctx=new OfflineAudioContext(1,rate*3,rate),tone=ctx.createBuffer(1,rate*3,rate),data=tone.getChannelData(0)
      for(let i=0;i<data.length;i++) data[i]=Math.sin(i/rate*2*Math.PI*420)
      const all={get:()=>tone}
      let cut=null
      const press=()=>{cut?.();cut=honk(ctx,all,'car',0,ctx.destination,.3,()=>.5)?.cut}
      press()
      for(let i=1;i<presses;i++) ctx.suspend(i*.1).then(()=>{press();ctx.resume()})
      return Math.max(...(await ctx.startRendering()).getChannelData(0).map(Math.abs))
    }
    const horn={one:+(await sound(1)).toFixed(3),ten:+(await sound(10)).toFixed(3)}
    return {table,pace,horn,loose:['barrier','cone','parked scooter'].map(k=>k+' '+(seen[k]?.length??0))}
  })
  console.log('Loose things:',found.loose.join(', '))
  console.log('thing                 vehicle  '+[5,15,30,50,70].map(n=>(n+' km/h').padEnd(12)).join(''))
  let failed=0,untried=0
  const why=[]
  for(const row of found.table){
    let line=row.thing.padEnd(22)+row.vehicle.padEnd(9)
    if(typeof row.cells==='string'){untried++;line+=row.cells}
    else for(const c of Object.values(row.cells)){
      if(!c.ok) failed++
      if(!c.ok) why.push(`${row.thing}, ${row.vehicle}: ${JSON.stringify(c.why)}`)
      line+=((c.ok?c.fell&&c.flew<.5?'falls':c.flew!==null?'flies '+c.flew.toFixed(1):'stops '+c.met:c.through?'THROUGH':c.flew!==null?'STAYS':'not met')).padEnd(12)
    }
    console.log(line)
  }
  console.log('("stops N": the pace in km/h it was met with; "flies N": metres it went)')
  console.log('Kerb, m/s:',found.pace??'no straight way from road to footpath found')
  console.log('Horn, loudest sample: one press',found.horn.one,', ten presses',found.horn.ten)
  for(const line of why) console.log(line)
  console.log('Failed cells:',failed,' rows without a clear way:',untried)
  if(failed||!found.pace||found.pace.after<found.pace.before-1||found.horn.ten>found.horn.one*1.15) process.exitCode=1
})
