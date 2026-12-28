// One test at a time on the graphics chip, across all worktrees: a second one makes every speed number wrong.
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'

const main=dirname(resolve(execFileSync('git',['rev-parse','--git-common-dir'],{encoding:'utf8'}).trim()))
const LOCK=join(main,'.worktrees','.chip')
/** A number can be given to another program after a test was cut off, so it must also be a node process. */
const alive=pid=>{
  try{process.kill(pid,0)}catch(e){if(e.code!=='EPERM') return false}
  if(process.platform!=='win32') return true
  try{return /node\.exe/i.test(execFileSync('tasklist',['/FI',`PID eq ${pid}`,'/NH','/FO','CSV'],{encoding:'utf8'}))}catch{return true}
}
/** Waits for its turn, at most `minutes`. Gives back the function that lets the next one in. */
export async function chip(minutes=20){
  const end=Date.now()+minutes*6e4
  mkdirSync(dirname(LOCK),{recursive:true})
  for(let told=false;;){
    try{
      mkdirSync(LOCK);writeFileSync(join(LOCK,'pid'),String(process.pid))
      let held=true
      const free=()=>{if(held){held=false;rmSync(LOCK,{recursive:true,force:true})}}
      process.once('exit',free)
      return free
    }catch(e){if(e.code!=='EEXIST') throw e}
    let owner=0
    try{owner=Number(readFileSync(join(LOCK,'pid'),'utf8'))}catch{}
    if(owner&&!alive(owner)){rmSync(LOCK,{recursive:true,force:true});continue}
    if(Date.now()>end) throw Error('The graphics chip stayed busy (process '+owner+')')
    if(!told){told=true;console.error('waiting for the graphics chip')}
    await new Promise(r=>setTimeout(r,1500))
  }
}
