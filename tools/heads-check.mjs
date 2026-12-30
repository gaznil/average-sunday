import assert from 'node:assert/strict'
import { run } from './browser.mjs'

await run(async page=>{
  const results=await page.evaluate(async()=>{
    const [{AVATAR_BODIES},{actor},{sitIn,placesIn},{MODELS,vehicleGeometry},{CAR_SPECS}] = await Promise.all([
      import('/src/core/avatar.ts'),import('/src/core/body.ts'),import('/src/core/seats.ts'),import('/src/world/traffic/index.ts'),import('/src/world/street/car.ts'),
    ])
    const {ride}=window.__SUNDAY__.game
    const body=await actor()
    const point=body.root.position.clone(),a=point.clone(),b=point.clone(),c=point.clone()
    const head=point.clone(),towards=point.clone()

    function roofTriangles(geometry){
      const p=geometry.getAttribute('position')
      const triangles=[]
      for(let i=0;i<p.count;i+=3){
        a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2)
        if(Math.min(a.y,b.y,c.y)<.9) continue
        const normal=b.clone().sub(a).cross(c.clone().sub(a))
        if(Math.abs(normal.y)<normal.length()*.45) continue
        triangles.push([a.clone(),b.clone(),c.clone()])
      }
      return triangles
    }
    // Barycentric vertical intersection in the XZ plane. Start below the roof so protrusion yields negative clearance.
    function ceiling(triangles,x,z){
      let y=Infinity
      for(const [a,b,c] of triangles){
        const u=b.x-a.x,v=b.z-a.z,w=c.x-a.x,q=c.z-a.z
        const det=u*q-v*w
        if(Math.abs(det)<1e-8) continue
        const s=((x-a.x)*q-(z-a.z)*w)/det,t=(u*(z-a.z)-v*(x-a.x))/det
        if(s>=-1e-5&&t>=-1e-5&&s+t<=1.00001) y=Math.min(y,a.y+s*(b.y-a.y)+t*(c.y-a.y))
      }
      return y
    }
    const open=new Set(['scooter','motorcycle'])
    const names=Object.keys(MODELS).filter(name=>!open.has(name))
    const cabins=names.map(name=>{
      const {body,glass}=vehicleGeometry(name,false)
      const model=MODELS[name]
      const kind=['auto','bus','carrier'].includes(name)?name:'car'
      const roof=roofTriangles(body).filter(tri=>tri.every(p=>p.y>=model.height-.19))
      const positions=glass.getAttribute('position')
      const glazing=[]
      for(let j=0;j<positions.count;j+=3){
        a.fromBufferAttribute(positions,j);b.fromBufferAttribute(positions,j+1);c.fromBufferAttribute(positions,j+2)
        const origin=a.clone(),ab=b.clone().sub(a),ac=c.clone().sub(a)
        const normal=ab.clone().cross(ac),uu=ab.dot(ab),uv=ab.dot(ac),vv=ac.dot(ac),det=uu*vv-uv*uv
        if(det>1e-12) glazing.push({origin,ab,ac,normal,uu,uv,vv,det})
      }
      const hip=CAR_SPECS[name]?.hip
      const wheelTop=hip?hip[1]+.515:{auto:1.01,bus:2.17,carrier:1.31}[name]
      const wheelZ=hip?hip[2]+.425:{auto:.45,bus:4.64,carrier:1.396}[name]
      return {name,roof,glazing,wheelTop,wheelZ,wheelClips:0,vehicle:{kind,model,x:0,y:0,z:0,yaw:0},each:{},margin:Infinity,missing:0,clips:0,count:0}
    })
    // Track the actual deformed skull and headwear, including the tallest body's turban.
    for(let i=0;i<AVATAR_BODIES.length;i++){
      for(const cap of AVATAR_BODIES[i].costume?[0]:[0,1,2,3,4]){
        await body.dress({body:i,cap,top:0,bottom:0})
        for(const cabin of cabins) for(let seat=0;seat<placesIn(cabin.vehicle.kind);seat++){
          body.previewHelmet(cap===4)
          sitIn(cabin.vehicle,seat,body,.1,ride)
          body.root.updateMatrixWorld(true)
          body.head.getWorldPosition(head)
          let found=false
          body.root.traverse(mesh=>{
            if(!mesh.isSkinnedMesh||!mesh.visible) return
            const p=mesh.geometry.getAttribute('position')
            // A local head sample is sufficient to find contact with the actual roof and glazing.
            for(let index=0;index<p.count;index++){
              mesh.getVertexPosition(index,point).applyMatrix4(mesh.matrixWorld)
              if(point.y<head.y-.021||point.distanceToSquared(head)>.105) continue
              found=true
              if(seat===0 && point.y<=cabin.wheelTop && Math.abs(point.z-cabin.wheelZ)<.14) cabin.wheelClips++
              const limit=ceiling(cabin.roof,point.x,point.z)
              if(Number.isFinite(limit)){
                const margin=limit-point.y
                const who=i+'/'+cap+(seat>1?'r':'f');cabin.each[who]=Math.min(cabin.each[who]??9,margin)
                if(margin<cabin.margin){cabin.margin=margin;cabin.worst=[i,cap,seat]}
              }else cabin.missing++
              // Segment from the head joint to its skin or headwear must stay inside the glass.
              for(const {origin,ab,ac,normal,uu,uv,vv,det} of cabin.glazing){
                const outside=normal.dot(towards.copy(point).sub(origin)),inside=normal.dot(towards.copy(head).sub(origin))
                if(inside*outside>=0) continue
                towards.copy(head).lerp(point,inside/(inside-outside)).sub(origin)
                const pu=towards.dot(ab),pv=towards.dot(ac)
                const s=(vv*pu-uv*pv)/det,t=(uu*pv-uv*pu)/det
                if(s>=0&&t>=0&&s+t<=1) cabin.clips++
              }
            }
          })
          if(!found) throw Error('No skinned head vertices sampled')
          cabin.count++
        }
      }
    }
    const openResults=[]
    const tallest=AVATAR_BODIES.reduce((a,b,i)=>b.height>AVATAR_BODIES[a].height?i:a,0)
    await body.dress({body:tallest,cap:0,top:0,bottom:0})
    body.previewHelmet(false)
    for(const name of open){
      const vehicle={kind:'scooter',model:MODELS[name],x:0,y:0,z:0,yaw:0,v:2}
      let lowest=Infinity
      for(let place=0;place<placesIn('scooter');place++){
        if(!sitIn(vehicle,place,body,.1,ride)) throw Error(name+' has no seat '+place)
        body.root.updateMatrixWorld(true)
        body.head.getWorldPosition(head)
        lowest=Math.min(lowest,head.y)
      }
      openResults.push({name,mm:Math.round((lowest-MODELS[name].height)*1000),missing:0,clips:0,count:2,wheelClips:0,worst:'above roofless bodywork'})
    }
    return openResults.concat(cabins.map(({name,each,margin,missing,clips,wheelClips,count,worst})=>({name,mm:Math.round(margin*1000),missing,clips,wheelClips,count,worst,low:Object.entries(each).filter(([,m])=>m<.045).sort((a,b)=>a[1]-b[1]).slice(0,9).map(([w,m])=>w+' '+Math.round(m*1000)).join(', ')})))
  })
  console.table(results)
  for(const row of results){
    assert(row.mm>=30,`${row.name} leaves only ${row.mm} mm`)
    assert.equal(row.missing,0,`${row.name} head leaves the roof footprint`)
    assert.equal(row.wheelClips,0,`${row.name} head reaches the steering wheel or handlebar`)
    assert.equal(row.clips,0,`${row.name} head crosses its glazing`)
  }
},{online:0,light:1})
