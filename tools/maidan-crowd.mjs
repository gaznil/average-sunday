// Draws eight of our own street people from eight sides into one small picture, for the far crowd round the tree:
// node tools/maidan-crowd.mjs     Writes src/features/maidan/crowd.webp. Run it again when the people change.
import {writeFileSync} from 'node:fs'
import {run} from './browser.mjs'
await run(async page=>{
  const data=await page.evaluate(async()=>{
    const [T,{createModels,makeLoader},{createRoutines},{reach}]=await Promise.all(['/node_modules/.vite/deps/three_webgpu.js','/src/people/models.ts','/src/people/routines.ts','/src/world/traffic/rider.ts'].map((u,i)=>i?import(u):fetch('/src/people/models.ts').then(r=>r.text()).then(t=>import(t.match(/from "([^"]*three_webgpu[^"]*)"/)[1]))))
    const loader=makeLoader().setPath('/assets/people/'),models=await createModels(n=>loader.loadAsync(n+'.glb'),false)
    const W=128,H=256,DIRS=8,canvas=document.createElement('canvas'),r=new T.WebGPURenderer({canvas,alpha:true,antialias:true})
    await r.init();r.setPixelRatio(1);r.setSize(W*2,H*2,false);r.setClearColor(0,0);r.toneMapping=T.NoToneMapping
    const sheet=document.createElement('canvas');sheet.width=W*DIRS;sheet.height=H*8
    const g=sheet.getContext('2d');g.imageSmoothingQuality='high'
    const target=new T.RenderTarget(W*2,H*2,{samples:4}),half=document.createElement('canvas');half.width=W*2;half.height=H*2
    const pen=half.getContext('2d'),srgb=v=>255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)
    /** Read back rather than copied from the canvas, which may be empty by then. Colours come out linear and multiplied by their cover. */
    async function shoot(scene,cam){
      r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null)
      const raw=await r.readRenderTargetPixelsAsync(target,0,0,W*2,H*2),img=pen.createImageData(W*2,H*2);let full=0
      for(let i=0;i<img.data.length;i+=4){const a=raw[i+3]/255;if(a>.5) full++;for(let c=0;c<3;c++) img.data[i+c]=a?srgb(Math.min(1,raw[i+c]/255/a)):0;img.data[i+3]=raw[i+3]}
      pen.putImageData(img,0,0);return full
    }
    const cam=new T.OrthographicCamera(-.5,.5,1.94,-.06,.1,20)
    // [who, clip, moment, phone held up]
    const WHO=[['bus queue 1','idle_breathe',.2,1],['bus queue 2','idle',.4,0],['bus queue 3','idle_breathe',.6,1],['bus queue 4','idle_look_around',.3,0],['shop browser 1','idle',.1,0],['shop browser 2','idle_breathe',.5,1],['phone call','idle_look_around',.7,1],['awning conversation 2','idle_breathe',.3,0]]
    const people=createRoutines(),seen=[]
    for(const [row,[id,clip,moment,phone]] of WHO.entries()){
      const person=people.find(p=>p.routine.id===id)
      person.routine={...person.routine,prop:undefined}
      const a=models.make(person),mixer=new T.AnimationMixer(a.root),c=T.AnimationClip.findByName(a.clips,clip)??a.clips[0]
      const act=mixer.clipAction(c);act.play();mixer.setTime(moment*c.duration)
      a.root.position.y=-a.sole;a.root.updateMatrixWorld(true)
      const scene=new T.Scene();scene.add(a.root);a.mesh.visible=a.root.visible=true
      scene.add(new T.HemisphereLight(0xffffff,0x9a9088,2.3));const sun=new T.DirectionalLight(0xffffff,1.1);scene.add(sun,sun.target)
      if(phone){
        const h=person.height??1.65,grip=new T.Vector3(-.05,h*.93,.36);reach(a.root,'R',grip);reach(a.root,'L',new T.Vector3(.06,h*.91,.35));a.root.updateMatrixWorld(true)
        const box=new T.Mesh(new T.BoxGeometry(.17,.085,.012),new T.MeshBasicMaterial({color:0x08080a}));box.position.set(0,h*.96,.4);scene.add(box)
        const lit=new T.Mesh(new T.PlaneGeometry(.16,.078).rotateY(Math.PI),new T.MeshBasicMaterial({color:0xffffff}));lit.position.set(0,h*.96,.39);scene.add(lit)
      }
      let full=0
      for(let d=0;d<DIRS;d++){
        // Column d: the eye stands d eighths of a turn round from the face.
        const t=d/DIRS*2*Math.PI;cam.position.set(Math.sin(t)*8,0,Math.cos(t)*8);cam.rotation.set(0,t,0);cam.updateMatrixWorld()
        sun.position.set(Math.sin(t+.5)*5,7,Math.cos(t+.5)*5)
        if(!row&&!d){await shoot(scene,cam);await new Promise(q=>setTimeout(q,1500))}
        full=await shoot(scene,cam)
        g.drawImage(half,d*W,row*H,W,H)
      }
      seen.push([id,c.name,full])
    }
    return {url:sheet.toDataURL('image/webp',.82),seen,clips:models.make(people[0]).clips.map(c=>c.name)}
  })
  const bytes=Buffer.from(data.url.split(',')[1],'base64')
  writeFileSync('src/features/maidan/crowd.webp',bytes)
  console.log(JSON.stringify(data.seen),(bytes.length/1024).toFixed(0)+' KB',data.clips.join(' '))
},{off:'menu,christmas'})
