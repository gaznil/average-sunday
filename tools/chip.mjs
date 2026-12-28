// One test at a time on the graphics chip, across all worktrees: a second one makes every speed number wrong.
import {execFileSync} from 'node:child_process'
import {mkdirSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'

const main=dirname(resolve(execFileSync('git',['rev-parse','--git-common-dir'],{encoding:'utf8'}).trim()))
const LOCK=join(main,'.worktrees','.chip')
/** Whoever holds the chip signs again every 4 seconds. Not checked by process: a builder in a sandbox cannot see the others' processes. */
const SIGN=4000,STALE=45000
const signed=()=>{for(const at of [join(LOCK,'pid'),LOCK]) try{return Date.now()-statSync(at).mtimeMs}catch{}return null}
/** Waits for its turn, at most `minutes`. Gives back the function that lets the next one in. */
export async function chip(minutes=20){
  const end=Date.now()+minutes*6e4
  mkdirSync(dirname(LOCK),{recursive:true})
  for(let told=false;;){
    try{
      mkdirSync(LOCK);const sign=()=>{try{writeFileSync(join(LOCK,'pid'),String(process.pid))}catch{}}
      sign();const again=setInterval(sign,SIGN);again.unref()
      let held=true
      const free=()=>{if(held){held=false;clearInterval(again);rmSync(LOCK,{recursive:true,force:true})}}
      process.once('exit',free)
      return free
    }catch(e){if(e.code!=='EEXIST') throw e}
    const age=signed()
    if(age!==null&&age>STALE){rmSync(LOCK,{recursive:true,force:true});continue}
    if(Date.now()>end) throw Error('The graphics chip stayed busy')
    if(!told){told=true;console.error('waiting for the graphics chip')}
    await new Promise(r=>setTimeout(r,1500))
  }
}
