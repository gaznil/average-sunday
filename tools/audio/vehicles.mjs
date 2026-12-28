// Every kind of vehicle through idle, pulling away, steady and stopping, and every horn (no graphics chip; port 5193).
// Saves captures/sound/<kind>.wav to listen to (12 s of driving, then its horns) and fails on clicks, clipping,
// silence, or kinds that measure the same.
// Usage, from the repo root: node tools/audio/vehicles.mjs
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'

const RATE=32000
const KINDS=['auto','scooter','motorbike','car','bus','ksrtc','carrier']
const STAGES=[['idle',1,3],['pull away',3.6,6],['steady',7,9],['stop',9.4,12]]
// A worktree has a public/ of its own without the downloaded sounds, which are in the main folder's.
const publicDir=existsSync('public/assets/sound')?'public':'../../public'
const server=await createServer({publicDir,server:{host:'127.0.0.1',port:5193,strictPort:true,hmr:false,watch:null},logLevel:'error'})
const errors=[],rendered={}
let browser,loops
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
  const open=async()=>{
    const page=await browser.newPage()
    page.setDefaultTimeout(45000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='warning'||m.type()==='error') errors.push(m.text())})
    await page.goto('http://127.0.0.1:5193/tools/audio/check.html')
    await page.waitForFunction(()=>window.kind)
    return page
  }
  // Chrome sometimes never finishes an offline render: try once more on a new page, then fail.
  const run=async(work,arg)=>{
    for(let attempt=1;;attempt++){
      const page=await open()
      let timer
      try{
        return await Promise.race([page.evaluate(work,arg),new Promise((_,no)=>{timer=setTimeout(()=>no(Error('not finished in 40 s')),40000)})])
      }catch(error){if(attempt===2) throw error}
      finally{clearTimeout(timer);await page.close()}
    }
  }
  await Promise.all([...KINDS.map(async name=>{rendered[name]=await run(n=>window.kind(n),name)}),
    (async()=>{loops=await run(()=>window.parts.loops())})()])
}finally{await browser?.close();await server.close()}

/** Left channel as floats. */
const samples=text=>{
  const b=Buffer.from(text,'base64')
  return Float32Array.from({length:b.length/4},(_,i)=>b.readInt16LE(i*4)/32767)
}
const db=v=>20*Math.log10(v||1e-9)
const rms=d=>Math.sqrt(d.reduce((s,v)=>s+v*v,0)/d.length)
const peak=d=>d.reduce((m,v)=>Math.max(m,Math.abs(v)),0)
/** In-place radix-2 transform. */
function fft(re,im){
  const n=re.length
  for(let i=1,j=0;i<n;i++){
    let bit=n>>1
    for(;j&bit;bit>>=1) j^=bit
    j^=bit
    if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}
  }
  for(let size=2;size<=n;size*=2){
    const angle=-2*Math.PI/size
    for(let start=0;start<n;start+=size) for(let k=0;k<size/2;k++){
      const c=Math.cos(angle*k),s=Math.sin(angle*k),a=start+k,b=a+size/2
      const x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c
      re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y
    }
  }
}
/** The centre of the spectrum in Hz, by energy. */
function centre(d){
  const n=4096
  let top=0,all=0
  for(let from=0;from+n<=d.length;from+=n/2){
    const re=Float64Array.from({length:n},(_,i)=>d[from+i]*(.5-.5*Math.cos(2*Math.PI*i/n))),im=new Float64Array(n)
    fft(re,im)
    for(let k=1;k<n/2;k++){const p=re[k]*re[k]+im[k]*im[k];top+=p*k*RATE/n;all+=p}
  }
  return all?top/all:0
}
function save(file,parts){
  const data=Buffer.concat(parts),head=Buffer.alloc(44)
  head.write('RIFF');head.writeUInt32LE(36+data.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20)
  head.writeUInt16LE(2,22);head.writeUInt32LE(RATE,24);head.writeUInt32LE(RATE*4,28);head.writeUInt16LE(4,32);head.writeUInt16LE(16,34)
  head.write('data',36);head.writeUInt32LE(data.length,40)
  writeFileSync(file,Buffer.concat([head,data]))
}

const fails=[...errors]
const must=(good,what)=>{if(!good) fails.push(what)}
mkdirSync('captures/sound',{recursive:true})
const measured={},horns=new Map()
console.log('kind        stage: dBFS / spectrum centre Hz'.padEnd(92)+'peak dB')
for(const name of KINDS){
  const r=rendered[name],d=samples(r.wav)
  measured[name]=STAGES.map(([,a,b])=>{const part=d.subarray(a*RATE,b*RATE);return {level:db(rms(part)),hz:centre(part)}})
  console.log(name.padEnd(11)+STAGES.map(([stage],i)=>`${stage} ${measured[name][i].level.toFixed(0)}/${measured[name][i].hz.toFixed(0)}`.padEnd(21)).join('')+db(peak(d)).toFixed(1))
  must(peak(d)<.89,name+': peak over -1 dB')
  for(const [i,[stage]] of STAGES.entries()) must(measured[name][i].level>-45,`${name}: ${stage} silent`)
  must(measured[name][1].level>measured[name][0].level,name+': pulling away not louder than idle')
  // Gentle sudden steps only: a jump far above the usual ones would be a click.
  const jumps=Float32Array.from({length:d.length-1},(_,i)=>Math.abs(d[i+1]-d[i])).sort()
  const ratio=jumps[jumps.length-1]/(jumps[Math.floor(jumps.length*.999)]||1)
  must(ratio<6,`${name}: a jump ${ratio.toFixed(1)} times the usual (click?)`)
  const gap=Buffer.alloc(RATE*4*.5)
  save(`captures/sound/${name}.wav`,[Buffer.from(r.wav,'base64'),...r.horns.flatMap(h=>[gap,Buffer.from(h.wav,'base64')])])
  for(const h of r.horns) horns.set(h.name,samples(h.wav))
}
console.log('horns:',[...horns].map(([name,d])=>`${name.replace('v-horn-','')} ${db(rms(d)).toFixed(0)} dB, ${db(peak(d)).toFixed(0)} peak, ${centre(d).toFixed(0)} Hz`).join(' | '))
for(const [name,d] of horns) must(rms(d)>.02,name+': silent')
// Any two kinds differ clearly at some stage, in level or in colour of sound.
for(const [i,a] of KINDS.entries()) for(const b of KINDS.slice(i+1))
  must(measured[a].some((s,k)=>Math.abs(Math.log2(s.hz/measured[b][k].hz))>.15||Math.abs(s.level-measured[b][k].level)>3),`${a} and ${b} measure the same`)
const joints=loops.joints.filter(j=>j.name.startsWith('v-'))
console.log('loop joints (jump at the joint / usual jumps):',joints.map(j=>`${j.name.slice(2)} ${j.ratio.toFixed(2)}`).join(', '))
for(const j of joints) must(j.ratio<=1.5,j.name+': click')
console.log('saved: captures/sound/'+KINDS.join('.wav, ')+'.wav')
console.log(fails.length?'FAIL\n'+fails.join('\n'):'PASS')
process.exitCode=fails.length?1:0
