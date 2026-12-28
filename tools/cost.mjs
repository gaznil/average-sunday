// What each part of the picture costs: node tools/cost.mjs ["x,z,heading"]
// Switches parts off and on in short turns within one run, without the 60 Hz limit, so a busy computer disturbs all turns alike.
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {chip} from './chip.mjs'

const free=await chip()
const server=await createServer({server:{host:'127.0.0.1',port:5184,strictPort:true,hmr:false,watch:null},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--window-size=1920,1080','--enable-unsafe-webgpu','--enable-gpu','--use-angle=d3d11','--disable-gpu-vsync','--disable-frame-rate-limit']})
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  await page.goto('http://127.0.0.1:5184/?off=menu&quality=high&scale=0.8333')
  await page.waitForFunction(()=>window.__SUNDAY__?.ready||window.__SUNDAY__?.error,null,{timeout:60000})
  const [x,z,heading]=(process.argv[2]??'0,-17.4,180').split(',').map(Number)
  await page.evaluate(([x,z,h])=>window.__SUNDAY__.place(x,z,h),[x,z,heading])
  await page.waitForTimeout(2500)
  const out=await page.evaluate(async()=>{
    const s=window.__SUNDAY__,g=s.game,scene=g.person.root.parent,groups={}
    const meshes=[];scene.traverse(o=>{if(o.isMesh) meshes.push(o)})
    const shown=o=>{for(let p=o;p;p=p.parent) if(!p.visible) return false;return true}
    const top=o=>{let p=o;const names=[o.name];while(p.parent&&p.parent!==scene){p=p.parent;names.unshift(p.name||p.type)}return names[0]||'(no name) '+(o.material?.name??'')}
    for(const m of meshes){if(!shown(m)) continue;const k=top(m),e=groups[k]??={n:0,tri:0,cast:0,moving:0};e.n++;e.cast+=m.castShadow;e.moving+=!!m.isSkinnedMesh
      const c=m.geometry.index?.count??m.geometry.attributes.position?.count??0;e.tri+=Math.round(c/3*(m.count??1))}
    let sun;scene.traverse(o=>{if(o.isDirectionalLight) sun=o})
    const skinned=meshes.filter(m=>m.isSkinnedMesh&&m.visible)
    const cars=scene.children.filter(o=>/traffic/i.test(o.name))
    const hide=list=>on=>{for(const o of list) o.layers.mask=on?o.__mask??o.layers.mask:(o.__mask??=o.layers.mask,0)}
    const parts={
      shadows:on=>{sun.castShadow=on},
      people:hide(skinned),
      traffic:hide(cars.flatMap(c=>{const l=[];c.traverse(o=>o.isMesh&&l.push(o));return l})),
    }
    for(const name of Object.keys(groups).sort((a,b)=>groups[b].tri-groups[a].tri).slice(0,7)) if(!/traffic|people/i.test(name)) parts['~'+name]=hide(meshes.filter(m=>top(m)===name))
    const frames=ms=>new Promise(done=>{const t=[];let last=0;const end=performance.now()+ms;const tick=n=>{if(last) t.push(n-last);last=n;performance.now()<end?requestAnimationFrame(tick):done(t)};requestAnimationFrame(tick)})
    const wait=ms=>new Promise(r=>setTimeout(r,ms)),mean=l=>l.reduce((a,b)=>a+b,0)/l.length,found={}
    for(let round=0;round<3;round++) for(const [name,set] of Object.entries(parts)){
      await wait(60);const a=mean(await frames(420)),d=s.drawCalls,t=s.triangles
      set(false);await wait(round?90:350);const b=mean(await frames(420)),d2=s.drawCalls,t2=s.triangles;set(true);await wait(round?60:250)
      ;(found[name]??=[]).push([a,b,d-d2,t-t2])
    }
    return {groups,found,draws:s.drawCalls,tris:s.triangles}
  })
  const mid=l=>l.slice().sort((a,b)=>a-b)[Math.floor(l.length/2)]
  console.log('draws',out.draws,'triangles',out.tris)
  for(const [n,e] of Object.entries(out.groups).sort((a,b)=>b[1].n-a[1].n)) console.log(`${n.slice(0,44).padEnd(45)} meshes ${String(e.n).padStart(4)}  casting ${String(e.cast).padStart(4)}  skinned ${e.moving}  triangles ${e.tri}`)
  console.log('\nwith everything / without, ms a frame')
  for(const [n,l] of Object.entries(out.found)) console.log(`${n.slice(0,44).padEnd(45)} ${mid(l.map(r=>r[0])).toFixed(1).padStart(6)} ${mid(l.map(r=>r[1])).toFixed(1).padStart(6)}   costs ${mid(l.map(r=>r[0]-r[1])).toFixed(1)} ms, ${mid(l.map(r=>r[2]))} draws, ${mid(l.map(r=>r[3]))} triangles`)
}finally{await browser.close();await server.close();free()}
