import assert from 'node:assert/strict'
import { run } from './browser.mjs'

await run(async page=>{
  const results=await page.evaluate(async()=>{
    const [{AVATAR_BODIES},{actor},{sitIn,placesIn},{MODELS,vehicleGeometry}] = await Promise.all([
      import('/src/core/avatar.ts'),import('/src/core/body.ts'),import('/src/core/seats.ts'),import('/src/world/traffic/index.ts'),
    ])
    const {ride}=window.__SUNDAY__.game
    const body=await actor()
    const point=body.root.position.clone(),a=point.clone(),b=point.clone(),c=point.clone()
    const head=point.clone(),towards=point.clone(),up=point.clone().set(0,1,0)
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
    const names=Object.keys(MODELS).filter(name=>name!=='scooter')
    const cabins=names.map(name=>{
      const {body,glass}=vehicleGeometry(name,false)
      const model=MODELS[name]
      const kind=['auto','bus','carrier'].includes(name)?name:'car'
      const roof=roofTriangles(body).filter(tri=>tri.every(p=>p.y>=model.height-.19))
      const glazing=glass.getAttribute('position')
      return {name,roof,glazing,vehicle:{kind,model,x:0,y:0,z:0,yaw:0},margin:Infinity,missing:0,clips:0,count:0}
    })
    // Track the actual deformed skull and headwear, including the tallest body's turban.
    for(let i=0;i<AVATAR_BODIES.length;i++){
      for(const cap of AVATAR_BODIES[i].costume?[0]:[0,1,2,3,4]){
        await body.dress({body:i,cap,top:0,bottom:0})
        for(const cabin of cabins) for(let seat=0;seat<placesIn(cabin.vehicle.kind);seat++){
          body.previewHelmet(cap===4)
          for(let n=0;n<7;n++) sitIn(cabin.vehicle,seat,body,.1,ride)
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
              const limit=ceiling(cabin.roof,point.x,point.z)
              if(Number.isFinite(limit)){
                const margin=limit-point.y
                if(margin<cabin.margin){cabin.margin=margin;cabin.worst=[i,cap,seat]}
              }else cabin.missing++
              // Segment from the head joint to its skin or headwear must stay inside the glass.
              for(let j=0;j<cabin.glazing.count;j+=3){
                a.fromBufferAttribute(cabin.glazing,j);b.fromBufferAttribute(cabin.glazing,j+1);c.fromBufferAttribute(cabin.glazing,j+2)
                const normal=b.clone().sub(a).cross(c.clone().sub(a))
                const outside=normal.dot(towards.copy(point).sub(a)),inside=normal.dot(towards.copy(head).sub(a))
                if(inside*outside>=0) continue
                towards.copy(head).lerp(point,inside/(inside-outside)).sub(a)
                const ab=b.clone().sub(a),ac=c.clone().sub(a),d=ab.dot(ab)*ac.dot(ac)-ab.dot(ac)**2
                if(d<1e-12) continue
                const s=(ac.dot(ac)*towards.dot(ab)-ab.dot(ac)*towards.dot(ac))/d
                const t=(ab.dot(ab)*towards.dot(ac)-ab.dot(ac)*towards.dot(ab))/d
                if(s>=0&&t>=0&&s+t<=1) cabin.clips++
              }
            }
          })
          if(!found) throw Error('No skinned head vertices sampled')
          cabin.count++
        }
      }
    }
    return cabins.map(({name,margin,missing,clips,count,worst})=>({name,mm:Math.round(margin*1000),missing,clips,count,worst}))
  })
  console.table(results)
  for(const row of results){
    assert(row.mm>=30,`${row.name} leaves only ${row.mm} mm`)
    assert.equal(row.missing,0,`${row.name} head leaves the roof footprint`)
    assert.equal(row.clips,0,`${row.name} head crosses its glazing`)
  }
},{online:0,light:1})
