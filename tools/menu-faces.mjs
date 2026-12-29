// The pictures in the choice panel of the character screen, taken from the game: node tools/menu-faces.mjs   Under a minute.
// Writes public/assets/menu/pick/*.webp in the main folder (not in git). Again after every change to people or clothes.
import {execFileSync} from 'node:child_process'
import {mkdirSync,readdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {run} from './browser.mjs'
const main=dirname(resolve(execFileSync('git',['rev-parse','--git-common-dir'],{encoding:'utf8'}).trim())),out=main+'/public/assets/menu/pick'
mkdirSync('captures/pick',{recursive:true});mkdirSync(out,{recursive:true})
await run(async page=>{
  await page.setViewportSize({width:900,height:900})
  await page.waitForFunction(()=>window.__SUNDAY__.features.menu.introDone)
  await page.locator('#menu-character').click()
  const names=await page.evaluate(async()=>{const m=await import('/src/core/avatar.ts');return {bodies:m.PERSON_ORDER.map(i=>i),caps:m.CAP_STYLES.length,tops:m.TOP_STYLES.length,bottoms:m.BOTTOM_STYLES.length}})
  await page.addStyleTag({content:'#menu-root,#menu-drag{opacity:0!important}'})
  // The person looks straight at the eye and stands still in the middle; the kite's hill stays behind him.
  const shoot=async(name,box)=>{await page.evaluate(b=>window.__SUNDAY__.pick?.(b),box);await page.waitForTimeout(430);await page.screenshot({path:`captures/pick/${name}.png`})}
  const click=opt=>page.evaluate(o=>document.querySelector(o)?.click(),opt)
  const HEAD=[1.0,.2],TORSO=[.76,.3],LEGS=[.36,.46]
  await page.evaluate(()=>window.__SUNDAY__.pick([.93,.2]));await page.waitForTimeout(1500)
  for(const i of names.bodies){await click(`[data-opt="body-${i}"]`);await page.waitForFunction(b=>window.__SUNDAY__.features.menu.avatar.body===b,i);await page.waitForTimeout(500);await shoot('body-'+i,[.93,.2])}
  await click('[data-opt="body-0"]');await page.waitForTimeout(500)
  await click('[data-cat="top"]');for(let i=0;i<names.tops;i++){await click(`[data-opt="top-${i}"]`);await page.waitForTimeout(200);await shoot('top-'+i,TORSO)}
  await click('[data-opt="top-0"]');await click('[data-cat="bottom"]');for(let i=0;i<names.bottoms;i++){await click(`[data-opt="bottom-${i}"]`);await page.waitForTimeout(200);await shoot('bottom-'+i,LEGS)}
  await click('[data-opt="bottom-0"]');await click('[data-cat="hair"]');for(let i=0;i<names.caps;i++){await click(`[data-opt="cap-${i}"]`);await page.waitForTimeout(200);await shoot('cap-'+i,[.955,.14])}
},{off:''})
execFileSync('python',['-c',`
import glob,os
from PIL import Image
for f in glob.glob('captures/pick/*.png'):
    i=Image.open(f).convert('RGB');w=int(900*132/150);i=i.crop(((900-w)//2,0,(900+w)//2,900)).resize((264,300),Image.LANCZOS)
    i.save(r'${out}/'+os.path.basename(f)[:-4]+'.webp',quality=74,method=6)
fs=sorted(glob.glob(r'${out}/*.webp'));s=Image.new('RGB',(264*7,300*((len(fs)+6)//7)))
for k,f in enumerate(fs): s.paste(Image.open(f),(k%7*264,k//7*300))
s.save('captures/pick.jpg',quality=85);print(len(fs),'pictures',sum(os.path.getsize(f) for f in fs)//1000,'KB')`],{stdio:'inherit'})
