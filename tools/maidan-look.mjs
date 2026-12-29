// The lit tree from everywhere that matters: node tools/maidan-look.mjs [mood ...] [--only name,name] [--at "x,y,z,tx,ty,tz" ...]
// Moods: evening, sunny, rain, phone (evening on a phone held sideways). Pictures and one sheet per mood in captures/maidan/.
import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {run,read} from './browser.mjs'
const args=process.argv.slice(2),at=[],moods=[];let only=null
for(let i=0;i<args.length;i++) if(args[i]==='--only') only=args[++i].split(',');else if(args[i]==='--at') at.push(args[++i]);else moods.push(args[i])
const VIEWS={
  junction:'-14,1.65,-16,-120,9,-45',roofs:'-9,1.65,-17,-393,32,30',road:'-128,1.65,-81,-190,4,-117',bend:'-215,1.65,-113,-300,4,-112',nearing:'-350,1.65,-112.5,-399,17,12',
  gate:'-410,1.65,-108,-401,11,12',inside:'-412.5,1.65,-85,-399,15,12',far60:'-375,1.65,-52,-399,14,12',near20:'-387,1.65,-5,-401,11,14',below:'-393,1.6,5,-401,16,18',crowd:'-384,1.6,1,-402,3.4,10',
  trunk:'-395,1.6,4.5,-399,4,12',back:'-406,1.65,46,-380,6,-48',end:'-425,1.65,-101,-480,3,-90',west:'-336,1.65,22,-466,8,-8',
}
const MOODS={evening:{time:'evening'},sunny:{time:'sunny'},rain:{time:'overcast',rain:'1'},phone:{time:'evening'}}
mkdirSync('captures/maidan',{recursive:true})
for(const mood of moods.length?moods:Object.keys(MOODS)) await run(async page=>{
  if(mood==='phone') await page.setViewportSize({width:844,height:390})
  const names=at.length?at.map((_,i)=>'at'+i):only??Object.keys(VIEWS),files=[]
  for(const [i,name] of names.entries()){
    const w=(at[i]??VIEWS[name]).split(',').map(Number)
    await page.evaluate(n=>{const s=window.__SUNDAY__;s.setCamera?.(null);s.place(n[0],n[2],180);s.spotAt([n.slice(0,3),n.slice(3,6)])},w)
    await page.waitForTimeout(i?900:4000)
    await page.waitForFunction(()=>window.__SUNDAY__.features.maidan?.settled!==false,null,{timeout:60000})
    await page.waitForTimeout(1300)
    const file=`captures/maidan/${mood}-${name}.png`;files.push(file)
    await page.screenshot({path:file})
  }
  console.log(mood,JSON.stringify((await read(page)).features.maidan))
  if(!at.length&&!only) execFileSync('python',['tools/sheet.py',`captures/maidan/sheet-${mood}.jpg`,'3','900',...files])
},{scale:'0.8333',rain:'0',quality:'high',...MOODS[mood],...Object.fromEntries(new URLSearchParams(process.env.Q??''))})
