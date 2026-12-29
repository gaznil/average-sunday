// The lit tree from everywhere that matters: node tools/maidan-look.mjs [mood ...] [--only name,name] [--at "x,y,z,tx,ty,tz" ...]
// Moods: evening, sunny, rain, phone (evening on a phone held sideways). Pictures and one sheet per mood in captures/maidan/.
import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {run,read} from './browser.mjs'
const args=process.argv.slice(2),at=[],moods=[];let only=null
for(let i=0;i<args.length;i++) if(args[i]==='--only') only=args[++i].split(',');else if(args[i]==='--at') at.push(args[++i]);else moods.push(args[i])
const VIEWS={
  junction:'-14,1.65,-16,-120,9,-45',roofs:'-9,1.65,-17,-393,32,30',road:'-128,1.65,-81,-190,4,-117',bend:'-215,1.65,-113,-300,4,-112',nearing:'-338,1.65,-113,-393,17,30',
  gate:'-398,1.65,-111,-394,11,30',inside:'-401,1.65,-88,-393,15,30',far60:'-369,1.65,-34,-393,14,30',near20:'-381,1.65,13,-395,11,32',below:'-387,1.6,23,-395,16,36',crowd:'-378,1.6,19,-396,3.4,28',
  trunk:'-389,1.6,22.5,-393,4,30',back:'-400,1.65,64,-374,6,-30',end:'-425,1.65,-101,-480,3,-90',west:'-330,1.65,40,-460,8,10',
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
