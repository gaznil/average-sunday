import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {setTimeout as wait} from 'node:timers/promises'
import {build} from 'vite'
import {protocol} from './protocol.mjs'
import {browsers} from './browsers.mjs'

process.env.WRANGLER_SEND_METRICS='false'
const origin='http://127.0.0.1:5195',win=process.platform==='win32'
// Works in the main folder and in a worktree, whose packages lie two folders up.
const program=(name,file)=>createRequire(import.meta.url).resolve(name+'/package.json').replace(/package\.json$/,file)
const started=Date.now()
let worker
function run(args){
  return spawn(process.execPath,args,{stdio:['ignore','inherit','inherit'],windowsHide:true,detached:!win})
}
async function start(){
  worker=run([program('wrangler','bin/wrangler.js'),'dev','--local','--ip','127.0.0.1','--port','5195',
    '--inspector-port','5184','--persist-to','build/online-'+started,'--log-level','error','--var','LEFT_MS:3000','--show-interactive-dev-session=false'])
  for(let i=0;i<120&&worker.exitCode===null;i++){
    if(await fetch(origin,{signal:AbortSignal.timeout(1000)}).then(r=>r.ok,()=>false)) return
    await wait(200)
  }
  throw Error('Local room failed to start')
}
async function stop(){
  if(!worker||worker.exitCode!==null) return
  const done=once(worker,'exit')
  // A child that has already ended makes taskkill complain; the exit below is what counts.
  if(win) try{execFileSync('taskkill',['/PID',String(worker.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'})}catch{}
  else process.kill(-worker.pid,'SIGTERM')
  await done
  worker=null
}
async function types(){
  const [code]=await once(run([program('typescript','bin/tsc'),'--noEmit']),'exit')
  if(code!==0) throw Error('TypeScript failed')
  console.log('TypeScript passed')
}
try{
  const typecheck=types().catch(e=>e)
  await build({logLevel:'error'})
  console.log('Build passed')
  await start()
  const jobs=[]
  // One after the other: both fill the same rooms.
  for(const part of [()=>protocol(origin),()=>browsers(origin,stop,start)]) jobs.push(...await Promise.allSettled([part()]))
  const errors=jobs.filter(j=>j.status==='rejected').map(j=>j.reason)
  const failure=await typecheck
  if(failure) errors.push(failure)
  if(errors.length) throw new AggregateError(errors,'Online check failed')
  console.log('Online passed in',Math.round((Date.now()-started)/1000),'s')
}finally{await stop()}
