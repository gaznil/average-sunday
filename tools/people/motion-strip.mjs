// node tools/people/motion-strip.mjs [person]   Freezes a fall, a punch, a shove, a stagger and a run and puts the pictures side by side: captures/motion.jpg
import {run} from '../browser.mjs'
const who=process.argv[2]||'west walker 1'
const rest={controlled:true,turn:0,guard:0,swing:0,shove:false,recoil:0,fall:0,side:0,room:1,pace:0}
const poses=[...[.12,.28,.45,.65,.9,1.2,1.45,1.7].map(fall=>({fall})),...[.12,.3,.7,1.2].map(fall=>({fall,side:-.9})),
  {recoil:.8},{recoil:.5},{guard:1},{guard:1,swing:.13},{guard:1,swing:.33},{guard:1,swing:.34,shove:true},{pace:3.9,n:7},{pace:3.9,n:12}]
await run(async page=>{
  await page.evaluate(id=>{
    const g=window.__SUNDAY__.game,p=g.people.find(p=>p.routine.id===id),a=p.yaw+1.15
    const at=[p.x,p.z]
    // In front of the camera, on free ground beside his way.
    const cam=[at[0]+3.1*Math.sin(a),p.y+1.35,at[1]+3.1*Math.cos(a)]
    window.pose=null
    const last=g.camera.updateMatrixWorld
    g.camera.updateMatrixWorld=function(...x){this.position.set(...cam);this.lookAt(at[0],p.y+.72,at[1]);if(this.fov!==42){this.fov=42;this.updateProjectionMatrix()}last.apply(this,x)}
    const loop=()=>{if(window.pose){Object.assign(p.gesture,window.pose);p.x=at[0];p.z=at[1]}requestAnimationFrame(loop)}
    loop()
    document.querySelectorAll('body > *:not(canvas)').forEach(e=>{if(!e.querySelector('canvas'))e.style.display='none'})
  },who)
  const shots=[]
  for(const {n=4,...pose} of poses){
    await page.evaluate(async([pose,n])=>{window.pose=pose;for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)},[{...rest,...pose},n])
    shots.push((await page.screenshot({type:'jpeg',quality:85,clip:{x:510,y:90,width:900,height:900}})).toString('base64'))
  }
  // The sheet replaces the game page, so nothing of it may run on.
  await page.goto('about:blank')
  await page.setViewportSize({width:1680,height:Math.ceil(shots.length/6)*280})
  await page.setContent('<body style="margin:0;font-size:0">'+shots.map(s=>`<img width=280 src="data:image/jpeg;base64,${s}">`).join(''))
  await page.screenshot({path:'captures/motion.jpg',type:'jpeg',quality:88})
},{online:0,scale:.7,mirror:0,blur:0})
