import assert from 'node:assert/strict'
import {street,gesture,loan,beside,fallTime} from '../../src/people/social.ts'
import {lines} from '../../src/people/dialogue.ts'

const bank=Object.values(lines).flat(2)
assert.equal(new Set(bank).size,bank.length)
assert.ok(bank.length>=90)
let seed=20261227
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const people=Array.from({length:28},(_,index)=>({index,x:index*.7,z:0,yaw:0,length:5,routine:{id:String(index),child:index===27}}))
const s=street(people,rand),last=new Map(),g=gesture()
let seen=null,now=0,spoken=0,falls=0,laughs=0,takes=0
function check(){
  if(!s.speech||s.speech===seen)return
  seen=s.speech
  const {text,who}=s.speech
  assert.ok(!who.routine.child)
  assert.ok(now-(last.get(text)??-Infinity)>=60-1e-7,text)
  last.set(text,now);spoken++
}
const events=['talk','shove','shove','bump','block','close','horn']
for(let i=0;i<4000;i++){
  const p=people[Math.floor(rand()*27)],action=events[Math.floor(rand()*events.length)]
  assert.ok(!s.start(people[27],action))
  const dt=.02+rand()*.08
  if(!s.start(p,action)){s.tick(10);now+=10;assert.ok(s.start(p,action))}
  check()
  if(s.phase==='laugh')laughs++
  const answerAt=rand()*15,homes=people.map(({x,z})=>[x,z])
  // The player stands beside him, sometimes pushes again, sometimes walks off.
  const me={x:p.x,z:p.z+1},leave=rand()<.5?rand()*4:Infinity
  const space={me,foot:true,clear:()=>true,hit:()=>rand()<.2?'down':'hit',
    move(q,x,z){const d=Math.hypot(x-q.x,z-q.z);Object.assign(q,{x,z});return d}}
  let fallen=false,time=0
  const step=()=>{
    if(time>leave)me.z+=4*dt
    s.tick(dt,space);now+=dt;time+=dt
    check()
    s.pose(p,g)
    assert.ok(g.fall>=0&&g.fall<fallTime&&Number.isFinite(p.x+p.z+p.yaw))
    if(g.fall)fallen=true
    s.pose(people[27],g);assert.equal(g.turn+Number(g.controlled),0)
  }
  while(s.target){
    assert.ok(time<70,s.phase)
    if(s.phase==='ask'&&s.age>answerAt){assert.ok(s.answer(rand()<.5?'tea':'bye'));check()}
    if(rand()<.02&&time<=leave&&Math.hypot(me.x-p.x,me.z-p.z)<1.6)s.start(p,'shove',me)
    step()
  }
  if(fallen)falls++
  assert.ok(!s.holding)
  for(let n=0;n<900&&people.some((q,n)=>Math.hypot(q.x-homes[n][0],q.z-homes[n][1])>.13);n++)step()
  people.forEach((q,n)=>{
    assert.ok(Math.hypot(q.x-homes[n][0],q.z-homes[n][1])<=.13,'somebody never came home')
    s.pose(q,g);assert.equal(Number(g.controlled)+g.fall+g.recoil+g.guard+g.swing,0)
    ;[q.x,q.z]=homes[n]
  })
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
assert.ok(falls&&laughs&&takes&&spoken>4000)
console.log({encounters:4000,lines:bank.length,spoken,falls,laughs,takes})
