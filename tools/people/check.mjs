// From the worktree: node tools/people/check.mjs [path to public/assets/people]
import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as T from "three/webgpu";
import { assemblePeople, drawLimit, triangleLimit, nearLOD } from "../../src/people/index.ts";
import { createModels, makeLoader } from "../../src/people/models.ts";
import { createPose, inPlace } from "../../src/people/pose.ts";
import { groundAt, inBuilding } from "../../src/world/street/geo.ts";
import { advance, createRoutines } from "../../src/people/routines.ts";
import { clearLayout, pavementAt, crossingAt } from "./layout.mjs";
import "./social.mjs";
import {street} from "../../src/people/social.ts";
import assert from "node:assert/strict";

const started = performance.now();
const local = fileURLToPath(new URL("../../public/assets/people/",import.meta.url));
const main = fileURLToPath(new URL("../../../../public/assets/people/",import.meta.url));
const root = process.argv[2] ? resolve(process.argv[2]) : await access(local).then(()=>local,()=>main);
const loader = makeLoader().register(parser=>({
  name:"headless-material",
  loadMaterial: index => new T.MeshStandardMaterial({name:parser.json.materials[index].name}),
}));
async function load(name) {
  const file = await readFile(resolve(root,name+".glb"));
  return loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),"");
}
const models = await createModels(load,true);
const failures = new Map();
function fail(check,detail) { if(!failures.has(check)) failures.set(check,detail); }
const camera=new T.PerspectiveCamera(50,16/9,.05,420);
const player=new T.Vector3();
const ctx={camera,look:{surface:()=>new T.MeshBasicMaterial()},params:{rain:true}};
const assembled=assemblePeople(ctx,player,models);
const {entries}=assembled;
// Hold a moving adult for a whole conversation, then let the route advance again.
{
  const cast=createRoutines(), social=street(cast), p=cast.find(q=>q.length&&!q.routine.crossing)
  const start=p.s,away={x:110,z:110}
  assert.ok(social.start(p,'talk'))
  for(let i=0;i<390;i++){
    social.tick(1/30)
    social.pose(p,p.gesture)
    advance(cast,1/30,away)
    if(i<350) assert.equal(p.s,start)
  }
  assert.notEqual(p.s,start)
  for(const {person,pose,actor} of entries){
    if(person.routine.child) continue
    Object.assign(person.gesture,{speech:.4,reach:.6,turn:1})
    pose.update(.03,0,away)
    actor.root.updateMatrixWorld(true)
    assert.ok(actor.skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)))
    Object.assign(person.gesture,{speech:0,reach:0,turn:0})
    pose.update(.03,0,away)
  }
}
let minSolid=Infinity,minPair=Infinity,maxTriangles=0,maxDraws=0,maxSlide=0,maxCloth=0,stances=0,clothFrames=0,clothSamples=0;
// Every outfit at both detail levels must keep a full head on its shoulders.
for(const {person,actor} of entries) for(const lod of ["mid","low"]) {
  const g=actor.geometries[lod], role=g.attributes.role, y=g.attributes.position;
  let faces=0,top=0;
  for(let i=0;i<g.index.count;i+=3) {
    const v=g.index.getX(i);
    if(role.getX(v)===1&&role.getY(v)===1) {faces++;top=Math.max(top,y.getY(v));}
  }
  if(faces<1000||top<1.6) fail("Heads",`${person.routine.id} ${lod}: ${faces} faces, top ${top.toFixed(2)} m`);
}
const travel=new Float64Array(entries.length);
const men=entries.filter(e=>e.person.routine.body<7);
if (men.filter(e=>e.person.routine.garment).length/men.length<.6) fail("Routines","Less than 60% of men have local clothes");
const seen=new Set();
const routes=createRoutines();
function walkable(person,x,z) {
  return pavementAt(x,z)!==undefined || (person.routine.crossing && crossingAt(x,z));
}
for(const p of routes) {
  const count=Math.max(1,Math.ceil(p.length/.07));
  for(let i=0;i<=count;i++) for(const offset of p.length?[0,-(p.routine.margin??.22),p.routine.margin??.22]:[0]){
    const [x,z]=p.at(p.length*i/count,offset);
    if(!walkable(p,x,z)) fail("Walkable corridor",`${p.routine.id} at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    minSolid=Math.min(minSolid,clearLayout(x,z));
  }
}

const bounds=[
  [-7,1.6,-15,-17.4,5,34], [8,2.4,31,-4,1,35], [-19,2.6,32,-29,1,28],
  [-30,2.2,12,-34,1,3], [55,2,-32,44,1,-34], [0,65,4,-2,0,18],
  [25,2.1,25,12,1,26], [52,64,-50,2,0,-4], [4,2.3,45,-4,1,27], [74,2,-34,62,1,-34],
];
const dt=1/30;
let passes=0, steps=0;
for(const speed of [6,1.5]) for(const {index,routine,length} of routes) {
  const people=createRoutines(), p=people[index];
  const check=(ok,rule)=>{if(!ok) fail(rule,routine.id+" at "+speed+" m/s");};
  passes++;
  if(length) {
    // Meet head on, slightly to the right, away from a route joint.
    p.s=length*.37;
    p.direction=1;
    p.pause=0;
    p.going=true;
    p.speed=routine.speed;
    const [x,z]=p.at(p.s,0), [u,v]=p.at(p.s+.05,0);
    p.x=x; p.z=z; p.yaw=Math.atan2(u-x,v-z);
    const fx=Math.sin(p.yaw), fz=Math.cos(p.yaw);
    for(let i=0;i<150;i++) {
      const d=speed*(1-i*dt), before=p.speed, ox=p.x, oz=p.z;
      advance([p],dt,{x:x+d*fx+.25*fz,z:z+d*fz-.25*fx,vx:-speed*fx,vz:-speed*fz});
      check(Math.abs(p.side)<=(routine.margin??.22),"Route margin");
      check(Math.hypot(p.x-ox,p.z-oz)<.08,"Walker jump");
      if(i===0) check(p.speed>0 && p.speed<before,"Eased braking");
      if(i===25) check(p.speed<.01 && p.side>0,"Wait and shift away");
      if(i<30) check(p.side>=0,"Side reversal");
      if(i===90) check(p.speed>.5,"Resume after pass");
    }
    if(routine.crossing) {
      const [px,pz]=p.at(p.s+.4,0);
      for(let i=0;i<600 && !p.turns;i++) advance([p],dt,{x:px,z:pz,vx:0,vz:0});
      check(p.turns===1,"Finish crossing beside parked rider");
    }
    continue;
  }
  const standing=people.filter(q=>!q.length), [x,z]=routine.spot;
  const limit=routine.stepLimit??.55;
  check(clearLayout(x,z)>=limit+.35-1e-8,"Safe step radius");
  let peak=0;
  for(let i=0;i<180;i++) {
    const rider={x:x+speed*(i*dt-1),z:z+.45,vx:speed,vz:0};
    const ox=p.x, oz=p.z;
    advance(standing,dt,rider);
    const moved=Math.hypot(p.x-ox,p.z-oz), offset=Math.hypot(p.x-x,p.z-z);
    check(moved<=1.1*dt+1e-8 && Math.abs(p.distance-moved)<1e-8,"Step speed and animation");
    check(offset<=.55+1e-8 && groundAt(p.x,p.z)===p.y && !inBuilding(p.x,p.z,.3),"Step bounds");
    if(moved) check(clearLayout(p.x,p.z)>=.35-1e-8,"Furniture");
    check(standing.every(q=>q===p || Math.hypot(p.x-q.x,p.z-q.z)>=.57),"Standing separation");
    if(!peak && moved) check((p.x-ox)*(ox-rider.x)+(p.z-oz)*(oz-rider.z)>0,"Step away");
    if(Math.hypot(ox-rider.x,oz-rider.z)<=3) check(offset>=peak-1e-8,"Hold step");
    peak=Math.max(peak,offset);
  }
  if(peak) steps++;
  check(peak>0,"Standing response");
  check(Math.hypot(p.x-x,p.z-z)<.001,"Return home");
}
// A scooter already approaching the kerb must not turn a stationary starter around.
for(const p of createRoutines().filter(p=>p.routine.crossing)) {
  p.pause=0;
  const [x,z]=p.at(1,0);
  advance([p],dt,{x,z,vx:6*(p.x-x),vz:6*(p.z-z)});
  if(p.turns || p.s!==0 || !p.going) fail("Wait at zebra",p.routine.id);
}
console.log({passes,steps});
for(let frame=0;frame<120/dt;frame++){
  const t=frame*dt;
  const [x,y,z,u,v,w]=bounds[Math.floor(t/3)%bounds.length];
  camera.position.set(x,y,z);
  camera.lookAt(u,v,w);
  player.set(-11+(t%22)*.85,0,30+Math.sin(t*.59)*5);
  assembled.update(dt);
  let triangles=0,draws=0;
  assembled.object.traverseVisible(o=>{
    if(o.isMesh) {
      const instances=o.isInstancedMesh?o.count:1;
      triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*instances;
      draws++;
      if(o.isSkinnedMesh) seen.add(o.name);
    }
  });
  maxDraws=Math.max(maxDraws,draws);
  maxTriangles=Math.max(maxTriangles,triangles);
  for(const [i,{person:p,actor,range}] of entries.entries()){
    travel[i]+=p.distance;
    if((frame+i)%6===0){
      minSolid=Math.min(minSolid,clearLayout(p.x,p.z));
      if(!walkable(p,p.x,p.z)) fail("Walkable corridor",`${p.routine.id} at ${t.toFixed(1)} seconds`);
    }
    if(actor.root.visible) {
      if(range>=80 || actor.mesh.geometry!==actor.geometries[range<nearLOD?"mid":"low"]) fail("LOD and shadows",p.routine.id);
      if(actor.mesh.castShadow!==!!(p.length&&range<25)) fail("LOD and shadows",p.routine.id);
    }
    for(let j=0;j<i;j++) {
      const q=entries[j].person;
      minPair=Math.min(minPair,Math.hypot(p.x-q.x,p.z-q.z));
    }
  }
}
for(const {person:p} of entries) if(p.length && travel[p.index]<p.length*1.2) fail("Routines",`${p.routine.id} travelled ${travel[p.index].toFixed(2)} m on a ${p.length.toFixed(2)} m route`);
if(seen.size!==entries.length) fail("Routines",`Outside surveyed views: ${entries.filter(e=>!seen.has(e.person.routine.id)).map(e=>e.person.routine.id).join(", ")}`);
if(minSolid<.35) fail("Solid clearance",`${minSolid.toFixed(3)} m`);
if(minPair<.35) fail("Person clearance",`${minPair.toFixed(3)} m`);
if(maxDraws>drawLimit) fail("Main-view draws",String(maxDraws));
if(maxTriangles>triangleLimit) fail("Main-view triangles",String(maxTriangles));

const planted=new T.Vector3(), sample=new T.Vector3();
const deformed=new T.Vector3(), left=new T.Vector3(), right=new T.Vector3();
for(const person of createRoutines()){
  if(!person.length) continue;
  const actor=models.make(person), pose=createPose(actor,person);
  const {clip,stride}=inPlace(T.AnimationClip.findByName(actor.clips,"walk"));
  const step=clip.duration/72;
  const anchors=[new T.Vector3(),new T.Vector3()];
  const inContact=[false,false];
  const probe={x:200,z:200};
  person.yaw=0;
  actor.root.rotation.set(0,0,0);
  // Walk straight for two cycles. Continuously measure ankle drift within each planted interval.
  for(let i=0;i<145;i++){
    actor.root.position.set(0,-actor.sole,stride*actor.scale*i/72);
    pose.update(step,stride*actor.scale/72,probe);
    actor.root.updateMatrixWorld(true);
    const phase=pose.walking.time/clip.duration;
    const weights=pose.contacts(phase);
    for(let j=0;j<2;j++){
      const contact=weights[j]>.999;
      if(contact) {
        pose.feet[j].getWorldPosition(sample);
        if(!inContact[j]) {anchors[j].copy(sample);stances++;}
        planted.copy(anchors[j]);
        const slide=Math.hypot(planted.x-sample.x,planted.z-sample.z);
        maxSlide=Math.max(maxSlide,slide);
        if(slide>.03) fail("Planted foot slide",`${person.routine.id} ${(slide*100).toFixed(1)} cm`);
      }
      inContact[j]=contact;
    }
    if(!actor.fit)continue;
    // Sample the actual skinned vertices at the cut edge of each retained leg.
    // Deep inside the skirt, a retained thigh/calf vertex must stay inside the cloth's section.
    for(const lod of ["mid","low"]){
      const geometry=actor.mesh.geometry=actor.geometries[lod];
      const probeData=geometry.userData.clothProbes;
      if(!probeData) throw Error("Missing cloth probes for "+person.routine.id);
      const pos=geometry.attributes.position;
      for(const {vertex,near,far,back,blend} of probeData){
        deformed.fromBufferAttribute(pos,vertex); actor.mesh.applyBoneTransform(vertex,deformed);
        left.fromBufferAttribute(pos,near); actor.mesh.applyBoneTransform(near,left);
        right.fromBufferAttribute(pos,far); actor.mesh.applyBoneTransform(far,right);
        left.lerp(right,blend);
        right.fromBufferAttribute(pos,back); actor.mesh.applyBoneTransform(back,right);
        right.subVectors(left,right);right.y=0;right.normalize();
        const cut=deformed.sub(left).dot(right)*actor.scale;
        maxCloth=Math.max(maxCloth,cut);
        if(cut>.01) fail("Cloth clearance",`${person.routine.id} ${lod} ${(cut*100).toFixed(1)} cm`);
      }
      clothSamples+=probeData.length;
      clothFrames++;
    }
  }
}
if(!stances) fail("Planted foot slide","No stance intervals were sampled");
if(!clothSamples) fail("Cloth clearance","No retained leg vertices were sampled");
const seconds=(performance.now()-started)/1000;
if(seconds>=60) fail("Runtime",seconds.toFixed(1)+" s");
const rows=[
  ["Routines",`${entries.length}, 120 s`], ["Walkable corridor","Checked including sidesteps"],
  ["Solid clearance",minSolid.toFixed(3)+" m"],["Person clearance",minPair.toFixed(3)+" m"],
  ["Planted foot slide",`${(maxSlide*100).toFixed(2)} cm across ${stances} contacts`],["Cloth clearance",`${(maxCloth*100).toFixed(2)} cm cut across ${clothFrames} poses`],
  ["Main-view draws",`${maxDraws} / ${drawLimit}`],["Main-view triangles",`${maxTriangles} / ${triangleLimit}`],
  ["Heads","Every outfit, both detail levels"],["LOD and shadows","Checked"],["Runtime",seconds.toFixed(1)+" s"],
];
console.table(rows.map(([check,value])=>({check,value,result:failures.has(check)?"FAIL":"PASS"})));
for(const [key,message] of failures) console.error(key+" — "+message);
process.exitCode=failures.size ? 1 : 0;
