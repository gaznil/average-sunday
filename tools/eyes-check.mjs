// node tools/eyes-check.mjs [folder] [seat|foot]   Through the player's own eyes: every body in every kind of clothes, on the scooter and on foot, straight, down and aside.
// Measures how much of the picture the own body fills and how near it comes to the lens, and saves small pictures: captures/eyes/<folder>/.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {run} from './browser.mjs'
const [name='now',part='']=process.argv.slice(2),to='captures/eyes/'+name
await mkdir(to,{recursive:true})
const BODIES=[0,1,2,3,4,5,6,7],TOPS=[0,1],BOTTOMS=[0,2,3,5]
/** The most of the picture the own body may fill, of the upper half, and the nearest it may come to the lens in metres. */
const LIMIT={seat:{all:.27,upper:.01,near:.16},'seat-down':{all:.62,upper:.35,near:.14},'seat-aside':{all:.3,upper:.03,near:.12},
  foot:{all:.05,upper:0,near:.16},'foot-down':{all:.45,upper:.42,near:.12},'foot-run':{all:.14,upper:.02,near:.12}}
const rows=[],bad=[]
await run(async page=>{
  await page.setViewportSize({width:960,height:540})
  /** Draws the own body's triangles, as posed now, into a coarse grid. */
  const measure=()=>page.evaluate(()=>{
    const {person,camera}=window.__SUNDAY__.game,W=96,H=54,grid=new Uint8Array(W*H);let near=9
    camera.updateMatrixWorld()
    const v=person.root.position.clone(),e=camera.projectionMatrix.elements,NEAR=.05
    person.root.traverse(o=>{
      if(!o.isSkinnedMesh||!o.visible||!camera.layers.test(o.layers)) return
      const n=o.geometry.getAttribute('position').count,p=new Float32Array(n*3),ix=o.geometry.index
      for(let i=0;i<n;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);p.set([v.x,v.y,v.z],i*3)}
      for(let t=0;t<ix.count;t+=3){
        const c=[0,1,2].map(k=>{const i=ix.getX(t+k)*3;return [p[i],p[i+1],p[i+2]]}),poly=[]
        for(let k=0;k<3;k++){const a=c[k],b=c[(k+1)%3],ia=a[2]<-NEAR,ib=b[2]<-NEAR;if(ia)poly.push(a);if(ia!==ib){const s=(-NEAR-a[2])/(b[2]-a[2]);poly.push([a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s,-NEAR])}}
        if(poly.length<3) continue
        const q=poly.map(([x,y,z])=>[(e[0]*x/-z*.5+.5)*W,(.5-e[5]*y/-z*.5)*H,Math.hypot(x,y,z)])
        const seen=q.some(([x,y])=>x>0&&x<W&&y>0&&y<H)
        if(seen) near=Math.min(near,...q.filter(([x,y])=>x>0&&x<W&&y>0&&y<H).map(r=>r[2]))
        for(let k=1;k<q.length-1;k++){
          const [a,b,d]=[q[0],q[k],q[k+1]],area=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);if(!area) continue
          const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],d[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],d[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],d[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],d[1])))
          for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
            const X=x+.5,Y=y+.5,s=((b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]))/area,r=((X-a[0])*(d[1]-a[1])-(Y-a[1])*(d[0]-a[0]))/area
            if(s>=0&&r>=0&&s+r<=1) grid[y*W+x]=1
          }
        }
      }
    })
    let all=0,upper=0
    grid.forEach((g,i)=>{all+=g;if(i<W*H/2) upper+=g})
    return {all:all/W/H,upper:upper/(W*H/2),near}
  })
  const frames=n=>page.evaluate(n=>new Promise(done=>{const next=()=>n--?requestAnimationFrame(next):done();next()}),n)
  const look=(pitch,aside)=>page.evaluate(([pitch,aside])=>{const g=window.__SUNDAY__.game,L=g.input.look,s=g.ride.mine
    L.idle=-1e6;L.pitch=pitch;L.heading=(s?Math.PI-s.yaw:Math.PI*1.5)+aside},[pitch,aside])
  const shot=async(kind,who)=>{
    await frames(3)
    const m=await measure(),l=LIMIT[kind],ok=m.all<=l.all&&m.upper<=l.upper&&m.near>=l.near
    rows.push({kind,who,all:+m.all.toFixed(3),upper:+m.upper.toFixed(3),near:+m.near.toFixed(3),ok})
    if(!ok) bad.push(kind+' '+who)
    // Pictures of what is wrong, and of two outfits a body.
    if(!ok&&bad.length<=24||/00$|12$/.test(who)) await page.screenshot({path:`${to}/${kind}-${who}.jpg`,type:'jpeg',quality:70})
  }
  const everyone=async take=>{for(const body of BODIES) for(const top of TOPS) for(const bottom of BOTTOMS){
    // Every bottom once per body with a shirt, two kinds with the jacket.
    if(top&&bottom!==0&&bottom!==2) continue
    await page.evaluate(a=>window.__SUNDAY__.game.person.dress(a),{body,top,bottom})
    await take([body,top,bottom].join(''))
  }}
  if(part!=='foot'){
    await page.evaluate(()=>{const s=window.__SUNDAY__,{x,z}=s.game.ride.scooters[0];for(let a=0;a<6.3;a+=.3) if(s.place(x+Math.sin(a)*1.35,z+Math.cos(a)*1.35)) return})
    await page.waitForTimeout(200);await page.keyboard.press('e')
    await page.waitForFunction(()=>window.__SUNDAY__.phase==='riding',null,{timeout:4000});await page.waitForTimeout(900)
    await everyone(async who=>{for(const [kind,p,a] of [['seat',.13,0],['seat-down',.6,0],['seat-aside',.13,1.2]]){await look(p,a);await shot(kind,who)}})
    await page.keyboard.press('e');await page.waitForFunction(()=>window.__SUNDAY__.phase==='foot',null,{timeout:8000})
  }
  if(part!=='seat'){
    await page.evaluate(()=>{const s=window.__SUNDAY__;s.place(-20,17,270)||s.place(0,-17.4,270);s.game.player.snapView(true)})
    await everyone(async who=>{
      for(const [kind,p] of [['foot',.13],['foot-down',1.1]]){await look(p,0);await shot(kind,who)}
      await look(.13,0);await page.keyboard.down('Shift');await page.keyboard.down('w');await page.waitForTimeout(220);await shot('foot-run',who)
      await page.keyboard.up('w');await page.keyboard.up('Shift')
      await page.evaluate(()=>window.__SUNDAY__.place(-20,17,270)||window.__SUNDAY__.place(0,-17.4,270))
    })
  }
},{time:'evening',scale:'0.8333'})
await writeFile(to+'/numbers.json',JSON.stringify(rows,null,1))
for(const kind of Object.keys(LIMIT)){const r=rows.filter(r=>r.kind===kind);if(r.length) console.log(kind.padEnd(11),'body fills',Math.min(...r.map(x=>x.all)),'to',Math.max(...r.map(x=>x.all)),' upper half up to',Math.max(...r.map(x=>x.upper)),' nearest',Math.min(...r.map(x=>x.near)),` ${r.filter(x=>x.ok).length} of ${r.length} good`)}
assert.equal(bad.length,0,'The own body stands in the view: '+bad.join(', '))
console.log('first-person view passed:',rows.length,'views')
