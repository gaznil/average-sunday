// Usage, from the repo root: node tools/audio/check.mjs   (no graphics chip; port 5191)
import {existsSync,readdirSync,statSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'

const folder=['public/assets/sound','../../public/assets/sound'].find(existsSync)
const bytes=folder?readdirSync(folder).reduce((n,f)=>n+statSync(folder+'/'+f).size,0):0
const server=await createServer({server:{host:'127.0.0.1',port:5191,strictPort:true},logLevel:'error'})
let browser,result
const errors=[]
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
  const page=await browser.newPage()
  page.setDefaultTimeout(50000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='warning'||m.type()==='error') errors.push(m.text())})
  await page.goto('http://127.0.0.1:5191/tools/audio/check.html')
  await page.waitForFunction(()=>window.check)
  result=await page.evaluate(()=>window.check())
  // The button, the M key and the remembered choice.
  await page.evaluate(()=>window.controls())
  const button=page.locator('#sound')
  const expect=async(label,what)=>{if(await button.getAttribute('aria-label')!==label) errors.push('button: '+what)}
  const box=await button.boundingBox()
  if(!box||box.width<44||box.height<44) errors.push('button: smaller than 44 px')
  await expect('Mute sound','wrong first label')
  await page.keyboard.press('m')
  await expect('Unmute sound','M did not mute')
  await page.reload()
  await page.waitForFunction(()=>window.controls)
  await page.evaluate(()=>window.controls())
  await expect('Unmute sound','choice not remembered')
  await button.click()
  await expect('Mute sound','click did not unmute')
  // Let it play for a moment so that any runtime error shows.
  await page.waitForTimeout(2500)
}finally{await browser?.close();await server.close()}

const fails=[...errors]
for(const name of ['evening','rain']){
  const r=result[name]
  console.log(`${name}: peak ${r.peak.toFixed(2)}, seconds ${r.quietest.toFixed(1)} to ${r.loudest.toFixed(1)} dBFS, ${r.loaded}/${result.files.length} files`)
  if(r.quietest<-50) fails.push(name+': silence')
  if(r.peak>.95) fails.push(name+': clipping')
  if(r.loaded<result.files.length) fails.push(name+': files missing')
}
console.log('loop joints (jump at the joint / usual jumps):',result.joints.map(j=>`${j.name} ${j.ratio.toFixed(2)}`).join(', '))
for(const j of result.joints) if(j.ratio>1.5) fails.push(j.name+': loop click')
console.log(`load: ${(bytes/1e6).toFixed(2)} MB`)
if(bytes>3e6) fails.push('load over 3 MB')
console.log(fails.length?'FAIL\n'+fails.join('\n'):'PASS')
process.exitCode=fails.length?1:0
