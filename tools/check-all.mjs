// Every check, one command: node tools/check-all.mjs [offline|sound|online|play|speed ...]     Without names it runs all, in this order.
// offline: side by side, no graphics chip. Then, one at a time because they share the chip or the sound renderer: sound, online, play, speed.
import {spawn} from 'node:child_process'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const tsc=fileURLToPath(import.meta.resolve('typescript/package.json')).replace(/package\.json$/,'bin/tsc')
const GROUPS={
  offline:{together:true,jobs:[[tsc,'--noEmit'],['tools/map/check.mjs'],['tools/street/check.mjs'],['tools/buildings/check.mjs'],['tools/traffic/check.mjs'],['tools/people/check.mjs']]},
  sound:{jobs:[['tools/audio/check.mjs']]},
  online:{jobs:[['tools/online/check.mjs']]},
  play:{jobs:[['tools/playtest.mjs']]},
  speed:{jobs:[['tools/measure.mjs','--seconds','60','--ride']]},
}
const wanted=process.argv.slice(2),unknown=wanted.filter(n=>!GROUPS[n])
if(unknown.length){console.error('Unknown: '+unknown+'. Choose from '+Object.keys(GROUPS));process.exit(2)}
mkdirSync('captures/checks',{recursive:true})

function run(args){
  const name=args[0]===tsc?'types':args[0].replace(/^tools\/|\.mjs$|\/check/g,'').replace('/','-')
  if(args[0]!==tsc&&!existsSync(args[0])) return Promise.resolve({name,ok:false,seconds:0,out:'missing: '+args[0]})
  return new Promise(done=>{
    const begun=Date.now(),child=spawn(process.execPath,args)
    let out=''
    child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>out+=d)
    child.on('close',code=>{
      const seconds=Math.round((Date.now()-begun)/1000)
      writeFileSync(`captures/checks/${name}.txt`,out)
      console.log(`${code?'FAIL':'ok  '} ${name} (${seconds} s)`)
      done({name,ok:!code,seconds,out})
    })
  })
}
const results=[]
for(const [group,{together,jobs}] of Object.entries(GROUPS)){
  if(wanted.length&&!wanted.includes(group)) continue
  if(together) results.push(...await Promise.all(jobs.map(run)))
  else for(const job of jobs) results.push(await run(job))
}
const failed=results.filter(r=>!r.ok)
for(const r of failed) console.log(`\n--- ${r.name}\n${r.out.trim().split('\n').slice(-20).join('\n')}`)
console.log(failed.length?`\n${failed.length} of ${results.length} failed`:`\nAll ${results.length} passed. Full output: captures/checks/`)
process.exitCode=failed.length?1:0
