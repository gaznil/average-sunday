// Can one see through a building? node tools/walls-check.mjs [pictures]
// Stands the player all round every building, takes the camera where the game puts it (own eyes and from
// behind), and sends rays through the picture against what is drawn (one-sided walls count one-sided).
// A ray that gets more than 1.9 m into a building before it meets anything is a hole. One or two rays of the
// millions at one side are a hairline where two walls meet: listed, not failed. Saves captures/walls-*.jpg.
import {run} from './browser.mjs'

const shots=process.argv.includes('pictures')
await run(async page=>{
  const found=await page.evaluate(async()=>{
    const S=window.__SUNDAY__,g=S.game
    const {buildMap}=await import('/src/world/map/index.ts')
    const data=(await import('/data/osm-caltex.json')).default
    const {walkIns}=await import('/src/world/buildings/shells.ts')
    const {LANDMARKS}=await import('/src/world/buildings/landmarks.ts')
    const {building}=await import('/src/world/street/placements.ts')
    // ---- Footprints.
    const at=(p,x,z)=>({x:p.x+x*Math.cos(p.yaw)+z*Math.sin(p.yaw),z:p.z-x*Math.sin(p.yaw)+z*Math.cos(p.yaw)})
    const prints=buildMap(data).buildings.filter(b=>![532550301].includes(b.buildingId)&&b.height>3&&!walkIns.has(b.buildingId)&&!(b.name||'').match(/oil/i))
      .map(b=>({id:String(b.buildingId),h:b.height-(b.buildingId===532563629?.7:0),ring:b.rings[0],yards:b.rings.slice(1)}))
    const corner=[[-6.5,-48],[6.5,-48],[6.5,-3.5]]
    for(let i=1;i<=6;i++){const a=(6-i)*Math.PI/12;corner.push([3+Math.sin(a)*3.5,-3.5+Math.cos(a)*3.5])}
    corner.push([-6.5,0])
    prints.push({id:'corner',h:6.9,ring:corner.map(([x,z])=>at(building,x,z))})
    // The unfinished tower is an open frame: there one does look through.
    for(const [id,m] of Object.entries(LANDMARKS).filter(([id])=>id!=='tower')) prints.push({id,h:m.height,ring:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>at(m,a*m.width/2,id==='arcade'?b*1.8-.56:b*m.depth/2))})
    for(const p of prints){
      const xs=p.ring.map(q=>q.x),zs=p.ring.map(q=>q.z)
      p.box=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
    }
    const inside=(p,x,z)=>{
      if(x<p.box[0]||z<p.box[1]||x>p.box[2]||z>p.box[3]) return false
      let odd=false
      // A courtyard is outside.
      for(const ring of [p.ring,...p.yards??[]]) for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const a=ring[i],b=ring[j]
        if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) odd=!odd
      }
      return odd
    }
    const edge=(p,x,z)=>{
      let best=1e9
      for(const ring of [p.ring,...p.yards??[]]) for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],dx=b.x-a.x,dz=b.z-a.z
        const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)))
        best=Math.min(best,Math.hypot(x-a.x-t*dx,z-a.z-t*dz))
      }
      return best
    }
    // ---- What is drawn, in squares of 2 m.
    const scene=g.person.root.parent,tris=[],cells=new Map(),CELL=2
    scene.updateMatrixWorld(true)
    scene.traverseVisible(o=>{
      const m=o.material
      if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||!m||m.transparent||o.name==='leaves'||o.name==='wire') return
      const geo=o.geometry,pos=geo.attributes.position,index=geo.index,e=o.matrixWorld.elements
      if(!pos) return
      const end=Math.min(index?index.count:pos.count,geo.drawRange.count)
      const flip=o.matrixWorld.determinant()<0,two=m.side===2,back=m.side===1
      for(let i=0;i<end;i+=3){
        const t=[]
        for(let k=0;k<3;k++){
          const n=index?index.getX(i+k):i+k,x=pos.getX(n),y=pos.getY(n),z=pos.getZ(n)
          t.push(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14])
        }
        if(Math.max(t[1],t[4],t[7])<.4) continue // ground
        if(flip!==back) for(let k=0;k<3;k++){const v=t[3+k];t[3+k]=t[6+k];t[6+k]=v}
        t.push(two)
        const id=tris.push(t)-1
        const x0=Math.floor(Math.min(t[0],t[3],t[6])/CELL),x1=Math.floor(Math.max(t[0],t[3],t[6])/CELL)
        const z0=Math.floor(Math.min(t[2],t[5],t[8])/CELL),z1=Math.floor(Math.max(t[2],t[5],t[8])/CELL)
        if((x1-x0)*(z1-z0)>600) continue // the sky and the like
        for(let a=x0;a<=x1;a++) for(let b=z0;b<=z1;b++){
          const key=a*4096+b
          let list=cells.get(key)
          if(!list) cells.set(key,list=[])
          list.push(id)
        }
      }
    })
    function hit(o,d,max){
      let best=max
      const flat=Math.hypot(d[0],d[2]),seen=new Set()
      for(let s=0;s<=best*flat+CELL;s+=CELL/2){
        const u=flat>1e-6?s/flat:0
        for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){
          const key=(Math.floor((o[0]+d[0]*u)/CELL)+a)*4096+Math.floor((o[2]+d[2]*u)/CELL)+b
          if(seen.has(key)) continue
          seen.add(key)
          for(const id of cells.get(key)??[]){
            const t=tris[id]
            const ax=t[3]-t[0],ay=t[4]-t[1],az=t[5]-t[2],bx=t[6]-t[0],by=t[7]-t[1],bz=t[8]-t[2]
            const px=d[1]*bz-d[2]*by,py=d[2]*bx-d[0]*bz,pz=d[0]*by-d[1]*bx,det=ax*px+ay*py+az*pz
            if(t[9]?Math.abs(det)<1e-9:det<1e-9) continue
            const sx=o[0]-t[0],sy=o[1]-t[1],sz=o[2]-t[2],v=(sx*px+sy*py+sz*pz)/det
            if(v<0||v>1) continue
            const qx=sy*az-sz*ay,qy=sz*ax-sx*az,qz=sx*ay-sy*ax,w=(d[0]*qx+d[1]*qy+d[2]*qz)/det
            if(w<0||v+w>1) continue
            const r=(bx*qx+by*qy+bz*qz)/det
            if(r>0&&r<best) best=r
          }
        }
        if(flat<=1e-6) break
      }
      return best
    }
    // ---- Where a player can get to on foot: flood the ground from the start, stopped by every fixed collider.
    const STEP=.45,N=Math.ceil(150/STEP),reach=new Uint8Array((2*N+1)**2),queue=[[0,Math.round(-17.4/STEP)]]
    const mine=c=>!g.ride.scooters.some(s=>s.body===c)&&c!==g.player.body&&c.shape.type!==1
    const through=(x,z,dx,dz)=>{
      for(const side of [-.27,0,.27]) for(const y of [.55,1.3]){
        const ray={origin:{x:x-dz*side,y,z:z+dx*side},dir:{x:dx,y:0,z:dz}}
        if(g.world.castRay(ray,STEP,true,undefined,undefined,undefined,undefined,mine)) return false
      }
      return true
    }
    const key=(i,k)=>(i+N)*(2*N+1)+k+N
    reach[key(...queue[0])]=1
    for(let n=0;n<queue.length;n++){
      const [i,k]=queue[n]
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const j=i+a,l=k+b
        if(Math.hypot(j,l)*STEP>146||reach[key(j,l)]||!through(i*STEP,k*STEP,a,b)) continue
        reach[key(j,l)]=1;queue.push([j,l])
      }
    }
    const walkable=(x,z)=>!!reach[key(Math.round(x/STEP),Math.round(z/STEP))]
    // ---- Look.
    const holes=new Map(),buried=new Map()
    let stands=0,rays=0
    function see(eye,target,fov,view,stand){
      const f=[target[0]-eye[0],target[1]-eye[1],target[2]-eye[2]],fl=Math.hypot(...f)
      const fw=f.map(v=>v/fl),r=[-fw[2],0,fw[0]],rl=Math.hypot(...r)||1
      r[0]/=rl;r[2]/=rl
      const up=[r[1]*fw[2]-r[2]*fw[1],r[2]*fw[0]-r[0]*fw[2],r[0]*fw[1]-r[1]*fw[0]]
      const tall=Math.tan(fov*Math.PI/360),wide=tall*2.2
      const near=prints.filter(p=>p.box[0]<eye[0]+40&&p.box[2]>eye[0]-40&&p.box[1]<eye[2]+40&&p.box[3]>eye[2]-40)
      for(let i=-3;i<=3;i++) for(let j=-2;j<=3;j++){
        const d=[0,1,2].map(k=>fw[k]+r[k]*wide*i/3.2+up[k]*tall*j/3.1),len=Math.hypot(...d)
        d.forEach((v,k)=>d[k]=v/len)
        // Where it goes into a building.
        let p=null,enter=0
        for(let t=.3;t<14&&!p;t+=.3){
          const x=eye[0]+d[0]*t,y=eye[1]+d[1]*t,z=eye[2]+d[2]*t
          if(y<.4) break
          p=near.find(q=>y<q.h-1.3&&inside(q,x,z))||null
          enter=t
        }
        if(!p) continue
        rays++
        const far=hit(eye,d,60)
        if(far<enter-.3) continue
        let deep=0,where=null
        for(let t=enter;t<Math.min(far,enter+14);t+=.25){
          const x=eye[0]+d[0]*t,y=eye[1]+d[1]*t,z=eye[2]+d[2]*t
          if(y>p.h-1.3||y<.2||!inside(p,x,z)) continue
          const k=edge(p,x,z)
          if(k>deep){deep=k;where=[x,y,z]}
        }
        if(deep<=1.9) continue
        // Which side of the building it went in by.
        const x=eye[0]+d[0]*enter,z=eye[2]+d[2]*enter
        let side=0,best=1e9
        p.ring.forEach((a,n)=>{
          const k=edge({ring:[a,p.ring[(n+1)%p.ring.length]]},x,z)
          if(k<best){best=k;side=n}
        })
        const key=p.id+' side '+side
        const h=holes.get(key)??{rays:0,views:{},deep:0}
        h.rays++;h.views[view]=(h.views[view]??0)+1
        if(deep>h.deep) Object.assign(h,{deep:+deep.toFixed(1),eye:eye.map(v=>+v.toFixed(2)),target:[0,1,2].map(k=>+(eye[k]+d[k]*enter).toFixed(2)),stand})
        holes.set(key,h)
      }
    }
    for(const p of prints){
      for(let i=0;i<p.ring.length;i++){
        const a=p.ring[i],b=p.ring[(i+1)%p.ring.length],len=Math.hypot(b.x-a.x,b.z-a.z)
        if(len<.3) continue
        let nx=(b.z-a.z)/len,nz=-(b.x-a.x)/len
        if(inside(p,(a.x+b.x)/2+nx*.1,(a.z+b.z)/2+nz*.1)){nx=-nx;nz=-nz}
        const n=Math.max(1,Math.round(len/1.7))
        for(let k=0;k<n;k++) for(const off of [.6,2.4]){
          const x=a.x+(b.x-a.x)*(k+.5)/n+nx*off,z=a.z+(b.z-a.z)*(k+.5)/n+nz*off
          if(Math.hypot(x,z)>146||!walkable(x,z)||!S.place(x,z,0)) continue
          stands++
          const own=prints.find(q=>inside(q,x,z))
          if(own){buried.set(own.id+' near '+p.id+' side '+i,[+x.toFixed(2),+z.toFixed(2)]);continue}
          // Compass angle that looks at the wall.
          const to=Math.atan2(-nx,nz)
          for(const turn of [-.9,0,.9]){
            const yaw=to+turn,sx=Math.sin(yaw),cz=-Math.cos(yaw)
            // Own eyes.
            for(const pitch of [0,.45]) see([x,1.62,z],[x+sx*Math.cos(pitch),1.62+Math.sin(pitch),z+cz*Math.cos(pitch)],66,'eyes',[x,z])
            // From behind, where the game's own camera goes.
            for(const pitch of [-.3,.13]){
              const y=S.position[1]
              const focus=g.view.update(10,{at:{x,y,z,distanceTo:()=>99},height:1.22,distance:3.2,yaw,pitch,hold:9,fov:50})
              const c=g.camera.position
              const inWall=prints.find(q=>c.y<q.h&&inside(q,c.x,c.z)&&edge(q,c.x,c.z)>1.9)
              if(inWall) buried.set('camera in '+inWall.id+' side '+i,[+x.toFixed(2),+z.toFixed(2),+yaw.toFixed(2)])
              see([c.x,c.y,c.z],[focus.x,focus.y,focus.z],50,'behind',[x,z])
            }
          }
        }
      }
    }
    return {walkable:queue.length,buildings:prints.length,triangles:tris.length,stands,rays,buried:[...buried],holes:[...holes].sort((a,b)=>b[1].rays-a[1].rays)}
  })
  const {holes,buried,...sum}=found
  console.log(sum)
  for(const [name,list] of [['player',buried.filter(([k])=>!k.startsWith('camera'))],['camera',buried.filter(([k])=>k.startsWith('camera'))]])
    console.log('Sides where the '+name+' gets inside a building:',list.length,list.slice(0,10))
  const open=holes.filter(([,h])=>h.rays>2)
  console.log('Sides one can see through:',open.length,'and hairlines of one or two rays:',holes.length-open.length)
  for(const [key,h] of holes.slice(0,30)) console.log(' ',key,JSON.stringify(h))
  if(shots) for(const [i,[key,h]] of holes.slice(0,6).entries()){
    await page.evaluate(([eye,target])=>window.__SUNDAY__.spotAt([eye,target,60]),[h.eye,h.target])
    await page.waitForTimeout(700)
    await page.screenshot({path:`captures/walls-${i}.jpg`,type:'jpeg',quality:70})
    console.log('picture captures/walls-'+i+'.jpg',key)
  }
  if(open.length||buried.length) process.exitCode=1
})
