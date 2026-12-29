// Usage, from the repo root: node tools/audio/check.mjs   (no graphics chip; port 5191)
// Renders the parts side by side, saves captures/audio/ride.wav and place.wav, and fails on anything out of bounds.
import {execFile} from 'node:child_process'
import {existsSync,mkdirSync,readdirSync,statSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {promisify} from 'node:util'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'

const folder=['public/assets/sound','../../public/assets/sound'].find(existsSync)
const winget=join(process.env.LOCALAPPDATA??'','Microsoft/WinGet/Packages')
const ffmpeg=(existsSync(winget)&&readdirSync(winget).filter(n=>n.startsWith('Gyan.FFmpeg')).flatMap(n=>readdirSync(join(winget,n)).map(v=>join(winget,n,v,'bin/ffmpeg.exe'))).find(existsSync))||'ffmpeg'
// A worktree has a public/ of its own without the downloaded sounds, which are in the main folder's.
const publicDir=existsSync('public/assets/sound')?'public':'../../public'
const server=await createServer({publicDir,server:{host:'127.0.0.1',port:5191,strictPort:true,hmr:false,watch:null},logLevel:'error'})
const errors=[],result={}
let browser
function watch(page){
  page.setDefaultTimeout(55000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='warning'||m.type()==='error') errors.push(m.text())})
  return page
}
async function open(){
  const page=watch(await browser.newPage())
  await page.goto('http://127.0.0.1:5191/tools/audio/check.html')
  await page.waitForFunction(()=>window.parts)
  return page
}
// The button (M belongs to the map), the remembered choice and the click.
async function controls(){
  const page=await open()
  await page.evaluate(()=>window.controls())
  await page.locator('#settings-btn').click()
  const button=page.locator('#settings [data-sound=on]')
  const expect=async(on,what)=>{if(await button.getAttribute('aria-checked')!==String(on)||await page.evaluate(()=>document.documentElement.classList.contains('sunday-muted'))===on) errors.push('button: '+what)}
  const box=await button.boundingBox()
  if(!box||box.width<44||box.height<44) errors.push('button: smaller than 44 px')
  await expect(true,'wrong first choice')
  await page.locator('#settings .back').click()
  await page.keyboard.press('m')
  await expect(true,'M belongs to the map and must not mute')
  await page.locator('#settings-btn').click()
  await page.locator('#settings [data-sound=off]').click()
  await expect(false,'click did not mute')
  await page.reload()
  await page.waitForFunction(()=>window.controls)
  await page.evaluate(()=>window.controls())
  await expect(false,'choice not remembered')
  await page.locator('#settings-btn').click()
  await button.click()
  await expect(true,'click did not unmute')
  // Let it play for a moment so that any runtime error shows.
  await page.waitForTimeout(2500)
}
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
  await Promise.all([controls(),...['ride','place','throttle','bus','cues','loops'].map(async name=>{
    let page=await open()
    // Chrome sometimes never finishes an offline render: close the page and try once more; then fail, not hang.
    for(let attempt=1;;attempt++){
      let timer
      try{
        result[name]=await Promise.race([page.evaluate(n=>window.parts[n](),name),
          new Promise((_,no)=>{timer=setTimeout(()=>no(Error(name+': not finished in 25 s')),240000)})])
        return
      }catch(error){
        if(attempt===2) throw error
        await page.close()
        page=await open()
      }finally{clearTimeout(timer)}
    }
  })])
}finally{await browser?.close();await server.close()}

const fails=[...errors]
const must=(good,what)=>{if(!good) fails.push(what)}
mkdirSync('captures/audio',{recursive:true})
for(const name of ['ride','place']){
  const r=result[name],data=Buffer.from(r.wav,'base64'),head=Buffer.alloc(44),file=`captures/audio/${name}.wav`
  head.write('RIFF');head.writeUInt32LE(36+data.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20)
  head.writeUInt16LE(2,22);head.writeUInt32LE(32000,24);head.writeUInt32LE(128000,28);head.writeUInt16LE(4,32);head.writeUInt16LE(16,34)
  head.write('data',36);head.writeUInt32LE(data.length,40)
  writeFileSync(file,Buffer.concat([head,data]))
  const {stderr}=await promisify(execFile)(ffmpeg,['-nostats','-i',file,'-af','ebur128=peak=true','-f','null','-'],{maxBuffer:1e7})
  const summary=stderr.slice(stderr.lastIndexOf('Summary:'))
  const lufs=+summary.match(/I:\s+(-?[\d.]+) LUFS/)[1],peak=+summary.match(/Peak:\s+(-?[\d.]+) dBFS/)[1]
  console.log(`${name}.wav: ${lufs} LUFS, true peak ${peak} dB, seconds ${r.quietest.toFixed(1)} to ${r.loudest.toFixed(1)} dBFS`)
  must(lufs>=-23&&lufs<=-17,name+': loudness not about -20 LUFS')
  must(peak<-1,name+': true peak over -1 dB')
  must(r.quietest>-50,name+': silence')
  must(r.loudest-r.quietest>4,name+': no quiet moments')
}
const t=result.throttle,ms=s=>Math.round(s*1000)+' ms'
console.log(`throttle: pitch ${t.hz.map(v=>v.toFixed(0)).join(' > ')} Hz (test tone), level ${t.db.map(v=>v.toFixed(1)).join(' > ')} dB; on: pitch ${ms(t.rise.pitch)}, level ${ms(t.rise.level)}; off: pitch ${ms(t.fall.pitch)}, level ${ms(t.fall.level)}`)
must(t.hz[1]>t.hz[0]*1.2&&t.hz[2]<t.hz[1]/1.2,'throttle: pitch does not follow')
must(t.db[1]>t.db[0]+2&&t.db[2]<t.db[1]-2,'throttle: level does not follow')
for(const [when,r] of [['on',t.rise],['off',t.fall]]) for(const [what,s] of Object.entries(r)) must(s<=.15,`throttle ${when}: ${what} later than 150 ms`)
const b=result.bus
console.log(`bus passing: ${b.coming.toFixed(1)} Hz coming, ${b.going.toFixed(1)} Hz going (test tone 200), ${b.far.toFixed(0)} dB far, ${b.near.toFixed(0)} dB near`)
must(b.going<b.coming*.97,'bus: pitch does not fall')
must(b.near>b.far+6,'bus: not louder when near')
const c=result.cues
console.log('cues (loudest 50 ms, dB):',Object.entries(c.heard).map(([n,v])=>`${n} ${v.toFixed(0)}`).join(', '),`| squeak: hard stop ${c.squeaks.hard}, gentle ${c.squeaks.gentle}`)
for(const [name,v] of Object.entries(c.heard)) must(v>(['tap','join','leave','other steps'].includes(name)?-46:-36),name+': not audible')
must(c.squeaks.hard===1&&c.squeaks.gentle===0,'brake squeak wrong')
const l=result.loops
console.log('joints (jump at the joint / usual jumps):',l.joints.map(j=>`${j.name} ${j.ratio.toFixed(2)}`).join(', '))
for(const j of l.joints) must(j.ratio<=1.5,j.name+': click')
// Only what the game asks for: older files may still lie in the folder.
const bytes=l.files.reduce((n,f)=>n+(existsSync(`${folder}/${f}.mp3`)?statSync(`${folder}/${f}.mp3`).size:0),0)
console.log(`load: ${(bytes/1e6).toFixed(2)} MB, ${l.loaded}/${l.files.length} files`)
must(l.loaded===l.files.length,'files missing')
must(bytes<=4e6,'load over 4 MB')
console.log(fails.length?'FAIL\n'+fails.join('\n'):'PASS')
process.exitCode=fails.length?1:0
