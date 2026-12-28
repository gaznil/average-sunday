import assert from 'node:assert/strict'
import {street,gesture,loan,beside} from '../../src/people/social.ts'
import {lines} from '../../src/people/dialogue.ts'

const bank=Object.values(lines).flat(2)
assert.equal(new Set(bank).size,bank.length)
assert.ok(bank.length>=90)
let seed=20261227
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const people=Array.from({length:28},(_,index)=>({index,x:index*.7,z:0,yaw:0,length:5,routine:{id:String(index),child:index===27}}))
const s=street(people,rand),last=new Map(),g=gesture()
let now=0,spoken=0,whistles=0,laughs=0,takes=0
function check(){
  if(!s.speech)return
  const {text,who}=s.speech
  assert.ok(!who.routine.child)
  assert.ok(now-(last.get(text)??-Infinity)>=60-1e-7,text)
  last.set(text,now);spoken++
}
const events=['talk','shove','shove','bump','block','close','horn']
for(let i=0;i<10000;i++){
  const p=people[Math.floor(rand()*27)],action=events[Math.floor(rand()*events.length)]
  assert.ok(!s.start(people[27],action))
  const dt=.02+rand()*.08
  if(!s.start(p,action)){s.tick(10);now+=10;assert.ok(s.start(p,action))}
  check()
  const fight=s.fight
  if(s.phase==='laugh')laughs++
  const answerAt=rand()*15
  let count=0,fallen=false
  while(s.target){
    assert.ok(s.age<12.1)
    if(s.phase==='ask'&&s.age>answerAt){assert.ok(s.answer(rand()<.5?'tea':'bye'));check()}
    s.tick(dt);now+=dt
    s.pose(p,g)
    if(g.fall===1)fallen=true
    if(s.whistle){check();count++;whistles++}
    s.pose(people[27],g);assert.equal(g.turn,0)
  }
  assert.equal(count,Number(fight));assert.equal(fallen,fight)
  assert.ok(!s.holding)
  for(const q of people){s.pose(q,g);assert.equal(g.turn+g.gather+g.fall+g.back+g.reach,0)}
  if(rand()<.3){
    const trip=loan(),v={x:0,z:0,yaw:0,id:i,v:0,waited:1,kind:rand()<.5?'car':'auto'}
    const me={x:1.3,z:0}
    assert.ok(beside(me,{...v,v:2.8})&&beside(me,{...v,kind:'bus'}))
    assert.ok(!beside({x:3,z:0},v))
    assert.ok(trip.take(v)&&!trip.take(v))
    const give=rand()*60
    while(!trip.returning){
      assert.ok(trip.age<60.11)
      trip.tick(.1)
      if(trip.age>1)v.z+=rand()
      if(trip.age>give)trip.give()
    }
    trip.finish();assert.equal(trip.vehicle,null);takes++
  }
}
for(const [why,z,speed,riding,horn] of [['bump',.5,1,false,false],['block',1,0,false,false],['horn',7,1,true,true],['close',2,3,true,false]]){
  const test=street([people[0]])
  assert.equal(test.nearby({x:0,z},speed,riding,horn,.8),why)
}
assert.ok(whistles&&laughs&&takes&&spoken>10000)
console.log({encounters:10000,lines:bank.length,spoken,whistles,laughs,takes})
