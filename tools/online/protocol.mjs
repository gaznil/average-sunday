import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {emptyPolicy,moderate,removed,blocked} from '../../server/moderation.ts'
import {relay} from '../../server/relay.ts'
import WebSocket from 'ws'

export async function socket(origin,token=randomBytes(16).toString('hex'),source=origin,start={},avatar='103000121.Rider',street=''){
  const ws=new WebSocket(origin.replace('http','ws')+'/online'+(street&&'?room='+street),['sunday',token],{origin:source,handshakeTimeout:5000})
  const received=[]
  let hello,latest,code,error,taken,aboard
  ws.on('error',e=>{error=e})
  ws.on('close',n=>{code=n})
  ws.on('message',raw=>{
    if(String(raw)==='pong') return
    const m=JSON.parse(raw)
    if(['loan','event','quick','push','clock'].includes(m.type)) received.push(m)
    if(m.type==='welcome') hello=m
    if(m.type==='snapshot') latest=m.data
    if(m.type==='take') taken=m.bike
    if(m.type==='aboard') aboard=m
  })
  await until(()=>hello||error||code,'handshake')
  if(error||!hello) throw error??Error('No greeting')
  const pose={phase:'foot',x:11,y:.17,z:-22,yaw:0,v:0,lean:0,pitch:0,steer:0,seat:0,dx:0,dy:0,dz:0,facing:0,...start}
  const send=msg=>ws.send(JSON.stringify(msg))
  send({type:'profile',avatar,pushing:true})
  send({type:'move',pose})
  return {ws,token,send,pose,received,...hello,get data(){return latest},get closed(){return code},get taken(){return taken},get aboard(){return aboard}}
}
async function until(fn,what){
  for(let i=0;i<120;i++){
    if(fn()) return
    await wait(50)
  }
  throw Error('Timed out waiting for '+what)
}
/** Takes the third scooter, leaves it four metres off and walks away: it must go home (after 3 s here, see LEFT_MS). */
async function homecoming(c,[x,z]){
  const move=(dx,more)=>c.send({type:'move',pose:{...c.pose,x:x+dx,...more}})
  const stands=dx=>()=>{const b=c.data?.bikes[2];return b&&Math.abs(b.x-x-dx)<.1&&Math.abs(b.z-z)<.1}
  await until(stands(0),'the third scooter')
  c.send({type:'take',bike:2})
  await until(()=>c.taken===2,'the claim')
  await wait(200);move(0,{phase:'on'})
  await wait(400);move(4,{phase:'riding',seat:1})
  await wait(200);move(5)
  await until(stands(4),'the scooter left behind')
  for(let dx=6;dx<20;dx++){await wait(260);move(dx)}
  await until(stands(0),'the scooter back at its stand')
  assert.equal(c.closed,undefined)
  c.ws.close()
}
/** A street for friends: made, looked at, entered with the code, closed to everybody else. */
async function friends(origin){
  const make=(from=origin)=>fetch(origin+'/room',{method:'POST',headers:{Origin:from}})
  assert.equal((await make('https://elsewhere.invalid')).status,403)
  const res=await make(),{code}=await res.json()
  assert.equal(res.status,201);assert.match(code,/^[A-HJKMNP-Z]{6}$/)
  const look=c=>fetch(origin+'/room/'+c)
  assert.deepEqual(await (await look(code)).json(),{people:0,full:false})
  const wrong=code.slice(0,5)+(code[5]==='A'?'B':'A')
  assert.equal((await look(wrong)).status,404)
  await assert.rejects(socket(origin,undefined,undefined,{},undefined,wrong),/404/)
  await assert.rejects(socket(origin,undefined,undefined,{},undefined,'abc'),/400/)
  const inside=[],enter=async(x,avatar)=>{const c=await socket(origin,undefined,undefined,{x},avatar,code);inside.push(c);return c}
  try{
    const a=await enter(11),b=await enter(12.5,'103000121.Friend'),stranger=await socket(origin)
    inside.push(stranger)
    assert.equal(a.room,'friends-'+code);assert.equal(b.room,a.room);assert.notEqual(stranger.room,a.room)
    await until(()=>a.data?.people.length===1&&b.data?.people.length===1,'two friends')
    assert.equal(a.data.people[0].name,'Friend');assert.equal(stranger.data?.people.length??0,0)
    // One takes an auto, the other gets in, is carried along, and stands again when he stops driving.
    a.send({type:'event',event:{kind:'take',action:'take',id:'driver',x:11,y:0,z:-22,vehicleId:3}})
    await until(()=>a.received.some(m=>m.type==='loan'&&m.vehicle===3),'the auto')
    b.send({type:'board',to:a.id,place:1})
    await until(()=>b.aboard?.driver===a.id,'a seat')
    stranger.send({type:'board',to:a.id,place:2})
    await until(()=>stranger.aboard&&!stranger.aboard.driver,'no seat for a stranger')
    await wait(300);a.send({type:'move',pose:{...a.pose,x:15,v:5}})
    await until(()=>a.data.people[0].x===15&&a.data.people[0].aboard===a.id&&a.data.people[0].place===1,'the passenger comes along')
    b.send({type:'move',pose:{...b.pose,x:12}});await wait(250)
    assert.equal(a.data.people[0].x,15)
    a.send({type:'event',event:{kind:'take',action:'return',id:'driver',x:15,y:0,z:-22,vehicleId:3}})
    await until(()=>b.aboard?.driver==='','out again')
    for(let i=inside.length;i<17;i++) await enter(11+i*.3)
    assert.deepEqual(await (await look(code)).json(),{people:16,full:true})
    await assert.rejects(enter(20),/409/)
  }finally{for(const c of inside) c.ws.close()}
  await wait(300)
  assert.equal((await look(code)).status,200)
  console.log('A street with a code: made, entered, closed to others, full at 16; riding along')
}
/** Two hundred people at the public door, twenty at the same moment: everybody gets in, no street holds more than sixteen. */
async function crowd(origin){
  const people=[]
  try{
    for(let i=0;i<10;i++) people.push(...await Promise.all(Array.from({length:20},(_,n)=>socket(origin,undefined,undefined,{x:10+n*.4}))))
    const streets=new Map()
    for(const p of people) streets.set(p.room,(streets.get(p.room)??0)+1)
    assert.equal(people.length,200)
    assert(Math.max(...streets.values())<=16,'A street too full: '+[...streets])
    assert(streets.size>=13&&streets.size<=16,'People spread too thin: '+[...streets])
    console.log('Two hundred people in '+streets.size+' public streets')
  }finally{for(const p of people) p.ws.close()}
  await wait(500)
}
export async function protocol(origin){
  assert.equal(await relay({}),null)
  const member=(id,network=id)=>({id,network,joined:100})
  const policy=emptyPolicy(),victim=member('target')
  const vote=(m,t=120100)=>moderate(policy,m,victim,true,t)
  assert(!vote(member('new'),120099))
  assert(blocked(policy,'new','target'))
  assert(!vote(member('self','target')))
  assert(!vote(member('one')))
  assert(!vote(member('one')))
  assert(!vote(member('tab','one')))
  // Three reports from three connections, see tools/online/reports.mjs.
  assert(!vote(member('two')))
  assert(!removed(policy,victim))
  assert(vote(member('three')))
  assert(removed(policy,victim)&&removed(policy,member('fresh','target')))
  assert(!removed(emptyPolicy(),victim))
  console.log('Two-minute boundary, duplicate device/network, room removal, reset and no TURN configuration passed')
  await friends(origin)
  await crowd(origin)
  const clients=[]
  async function join(start){
    const c=await socket(origin,undefined,undefined,start)
    clients.push(c)
    return c
  }
  try{
    await assert.rejects(socket(origin,undefined,'https://elsewhere.invalid'),/403/)
    const [x,z]=[54.8,-37.42]
    await homecoming(await join({x:x-1,z}),[x,z])
    console.log('A scooter left behind goes back to its stand')
    const [target,...others]=await Promise.all(Array.from({length:8},()=>join({x:45.3,z:-34.8})))
    const junk=others.pop()
    await until(()=>clients.slice(1).every(c=>c.room===target.room&&c.data?.people.length===7),'eight members')
    assert(!JSON.stringify(target.data).includes(junk.token))
    const [a,b]=others
    const heard=(type)=>target.received.filter(m=>m.type===type)
    a.send({type:'clock',sent:7})
    await until(()=>a.received.some(m=>m.type==='clock'&&m.sent===7&&Number.isFinite(m.time)),'server clock')
    a.send({type:'profile',avatar:'199999999.Bad',pushing:true})
    a.send({type:'profile',avatar:'103000121.MoreThanFourteenLetters',pushing:true})
    a.send({type:'quick',choice:'Hello!'})
    a.send({type:'quick',choice:'Sorry!'})
    a.send({type:'push',to:target.id})
    b.send({type:'push',to:target.id})
    await until(()=>heard('push').length&&heard('quick').length,'nearby interactions')
    await wait(200)
    assert.equal(heard('push').length,1)
    assert.equal(heard('quick').length,1)
    assert.equal(target.data.people.find(p=>p.id===a.id).avatar,'103000121.Rider')
    const event={id:'bus queue 2',x:45.3,z:-34.85,y:.16,kind:'talk',action:'talk'}
    a.send({type:'event',event:{...event,x:100}})
    for(const kind of ['talk','shove','bump']){
      a.send({type:'event',event:{...event,kind,action:kind,text:'not a game line'}})
      a.send({type:'event',event})
      await wait(310)
    }
    assert.deepEqual(heard('event').map(m=>m.event.kind),['talk','shove','bump'])
    assert(heard('event').every(m=>!m.event.text))
    const loan={...event,kind:'take',id:'driver',action:'take',vehicleId:1}
    a.send({type:'event',event:{...loan,x:75}})
    await until(()=>a.received.some(m=>m.type==='loan'&&m.vehicle===-1),'distant pickup denied')
    a.received.length=0
    for(const c of [a,b]) c.send({type:'event',event:loan})
    await until(()=>[a,b].every(c=>c.received.some(m=>m.type==='loan')),'competing claims')
    const winners=[a,b].filter(c=>c.received.some(m=>m.type==='loan'&&m.vehicle===1))
    assert.equal(winners.length,1)
    await until(()=>target.data.people.filter(p=>p.vehicle===1).length===1,'one holder')
    winners[0].send({type:'event',event:{...loan,action:'return'}})
    await until(()=>target.data.people.every(p=>p.vehicle===-1),'returned')
    await wait(900)
    const pref=(c,pushing)=>c.send({type:'profile',avatar:'103000121.Rider',pushing})
    pref(target,false)
    await until(()=>a.data.people.find(p=>p.id===target.id)?.pushing===false,'opt-out')
    a.send({type:'push',to:target.id})
    target.send({type:'push',to:a.id})
    await wait(150)
    assert.equal(heard('push').length,1)
    pref(target,true)
    await until(()=>a.data.people.find(p=>p.id===target.id)?.pushing,'opt-in')
    a.send({type:'push',to:target.id})
    await until(()=>heard('push').length===2,'cooldown ended')
    console.log('Eight players, avatar validation, three street events, distance, exclusive auto, cooldown and consent passed')
    junk.ws.send('{')
    junk.ws.send('x'.repeat(17000))
    for(const x of [null,300,-65]) junk.send({type:'move',pose:{...junk.pose,x}})
    await until(()=>junk.closed===4000,'invalid sender removed')
    for(const c of others) c.send({type:'report',to:target.id,reason:'Harassment'})
    await until(()=>target.data.people.length===0,'early reports only block')
    assert(!target.closed)
    const more=await Promise.all(Array.from({length:10},()=>join()))
    assert.equal(more.filter(c=>c.room==='caltex-2').length,1)
    console.log('Origins, junk, early report abuse and room overflow passed')
  }finally{for(const c of clients) c.ws.close()}
}
