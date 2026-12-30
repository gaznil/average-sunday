// node tools/cars-look.mjs   Every kind of car of the town where it is just now, the one nearest to the circle (far out the mist hides them), from the front and from behind: captures/cars/town.jpg
import {mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {run} from './browser.mjs'
mkdirSync('captures/cars',{recursive:true})
await run(async page=>{
  await page.waitForTimeout(1500)
  const list=await page.evaluate(()=>{
    const seen=new Map()
    window.__SUNDAY__.game.traffic.vehicles.forEach((v,i)=>{
      const key=v.kind==='car'?String(v.model?.drive.base):v.kind
      const far=Math.hypot(v.x,v.z)
      if(['car','auto','scooter'].includes(v.kind)&&!(seen.get(key)?.far<far)) seen.set(key,{i,far})
    })
    return [...seen.entries()].map(([k,{i,far}])=>[k,i,Math.round(far)])
  })
  console.log(list.map(([k,i,far])=>k+' #'+i+' '+far+' m').join(', '))
  let n=0
  for(const [,i] of list) for(const side of [.62,Math.PI-.62]){
    await page.evaluate(([i,side])=>{
      const v=window.__SUNDAY__.game.traffic.vehicles[i],a=v.yaw+side,y=v.y??0
      window.__SUNDAY__.spotAt([[v.x+Math.sin(a)*5.2,y+1.75,v.z+Math.cos(a)*5.2],[v.x,y+.75,v.z]])
      return new Promise(d=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>d()))))
    },[i,side])
    await page.screenshot({path:`captures/cars/town-${String(n++).padStart(2,'0')}.jpg`,type:'jpeg',quality:85})
  }
  execFileSync('python',['-c',`
from PIL import Image
n=${n};w,h=640,360
s=Image.new('RGB',(w*4,h*((n+3)//4)))
for i in range(n): s.paste(Image.open('captures/cars/town-%02d.jpg'%i).resize((w,h)),((i%4)*w,(i//4)*h))
s.save('captures/cars/town.jpg',quality=88)`])
},{online:0,scale:'0.8333'})
