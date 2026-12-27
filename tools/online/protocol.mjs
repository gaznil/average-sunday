import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import WebSocket from 'ws'

export async function socket(origin,token=randomBytes(16).toString('hex'),source=origin){
  const ws=new WebSocket(origin.replace('http','ws')+'/online',['sunday',token],{origin:source,handshakeTimeout:5000})
  let hello,latest,code,error
  ws.on('error',e=>{error=e})
  ws.on('close',n=>{code=n})
  ws.on('message',raw=>{
    if(String(raw)==='pong') return
    const m=JSON.parse(raw)
    if(m.type==='welcome') hello=m
    if(m.type==='snapshot') latest=m.data
  })
  await until(()=>hello||error||code,'handshake')
  if(error||!hello) throw error??Error('No greeting')
  const pose={phase:'foot',x:11,y:.17,z:-22,yaw:0,v:0,lean:0,pitch:0,steer:0,seat:0,dx:0,dy:0,dz:0,facing:0}
  const send=msg=>ws.send(JSON.stringify(msg))
  send({type:'move',pose})
  return {ws,token,send,pose,...hello,get data(){return latest},get closed(){return code}}
}
async function until(fn,what){
  for(let i=0;i<120;i++){
    if(fn()) return
    await wait(50)
  }
  throw Error('Timed out waiting for '+what)
}
export async function protocol(origin){
  const clients=[]
  async function join(){
    const c=await socket(origin)
    clients.push(c)
    return c
  }
  try{
    await assert.rejects(socket(origin,undefined,'https://elsewhere.invalid'),/403/)
    const [target,...others]=await Promise.all(Array.from({length:5},join))
    const junk=others.pop()
    await until(()=>target.data?.people.length===4,'five members')
    assert(!JSON.stringify(target.data).includes(junk.token))
    junk.ws.send('{')
    junk.ws.send('x'.repeat(17000))
    for(const x of [null,300,-65]) junk.send({type:'move',pose:{...junk.pose,x}})
    await until(()=>junk.closed===4000,'invalid sender removed')
    for(const c of others) c.send({type:'report',to:target.id,reason:'Harassment'})
    await until(()=>target.closed===4003,'third report')
    await assert.rejects(socket(origin,target.token),/403/)
    const more=await Promise.all(Array.from({length:14},join))
    assert.equal(more.filter(c=>c.room==='caltex-2').length,1)
    console.log('Origins, junk, three reports, ban on rejoin and room overflow passed')
  }finally{for(const c of clients) c.ws.close()}
}
