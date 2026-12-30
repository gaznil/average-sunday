import * as T from "three/webgpu";
import type {createModels} from "./models.ts";
import {angleDelta,type Walker} from "./routines.ts";
import {bodyMotion,solveLimb} from "./feet.ts";
import {scanRoad} from "./pavement.ts";
import recorded from "../core/run.json" with {type:"json"};

type Actor = ReturnType<Awaited<ReturnType<typeof createModels>>["make"]>;
const walkClips = new WeakMap<T.AnimationClip,{clip:T.AnimationClip; stride:number}>();

export function inPlace(walk:T.AnimationClip) {
  const saved=walkClips.get(walk);
  if(saved) return saved;
  const clip=walk.clone();
  const track=clip.tracks.find(t=>t.name==="Bip01_Pelvis.position")!;
  const stride=track.values.at(-1)!-track.values[2];
  for(let i=0;i<track.times.length;i++) track.values[i*3+2]-=stride*track.times[i]/clip.duration;
  const result={clip,stride};
  walkClips.set(walk,result);
  return result;
}

export const runStride=recorded.stride;
export function runClip() {
  const {bones,hips,duration}=recorded;
  const times=hips.map((_,i)=>i*duration/(hips.length-1));
  return new T.AnimationClip("run",duration,[
    new T.VectorKeyframeTrack("Bip01_Pelvis.position",times,hips.flat()),
    ...Object.entries(bones).map(([name,keys])=>new T.QuaternionKeyframeTrack(name+".quaternion",times,keys)),
  ]);
}

export function createPose(actor:Actor,person:Walker) {
  const mixer=new T.AnimationMixer(actor.root);
  const source=(name:string)=>T.AnimationClip.findByName(actor.clips,name)!;
  const {clip,stride}=inPlace(source("walk"));
  const walking=mixer.clipAction(clip).play();
  const actions=person.routine.activities.map(clip=>mixer.clipAction(source(clip)));
  const seed=((person.index+1)*.61803398875)%1;
  walking.time=seed*clip.duration;
  walking.weight=0;
  // Whoever chases or runs away uses the player's recorded run, lifted onto his own legs. Made when first needed.
  let running:T.AnimationAction|undefined, fast=0;
  function run(){
    if(running) return running;
    const clip=runClip(), hips=clip.tracks[0].values;
    for(let i=1;i<hips.length;i+=3) hips[i]+=toeHeight;
    running=mixer.clipAction(clip).play();
    running.timeScale=0;
    return running;
  }
  let current=actions[0], previous=current;
  const start=(action:T.AnimationAction,offset:number)=>{
    action.reset().play();
    action.time=offset*action.getClip().duration;
    action.timeScale=.88+seed*.21;
  };
  start(current,seed*.84);
  let change=person.clock+5+seed*11;
  let blend=1, gait=0, gaze=0;
  const head=actor.skeleton.getBoneByName("Bip01_Head")!;
  const neckAxis=new T.Vector3();
  const inverse=new T.Quaternion();
  const q=new T.Quaternion();
  const feet=["L","R"].map(s=>actor.skeleton.getBoneByName(`Bip01_${s}_Foot`)!);
  const up = new T.Vector3(0,1,0);
  actor.root.updateMatrixWorld(true);
  const toeHeight=(actor.skeleton.getBoneByName("Bip01_L_Toe0")!.getWorldPosition(new T.Vector3()).y-actor.root.position.y)/actor.scale;
  const motion=bodyMotion(actor.root,name=>actor.skeleton.getBoneByName("Bip01_"+name)!);
  const locks=feet.map(()=>({point:new T.Vector3(),held:false}));
  const hand=actor.skeleton.getBoneByName("Bip01_R_Hand")!;
  const left=actor.skeleton.getBoneByName("Bip01_L_Hand")!;
  const face=["MJaw","LInnerEyebrow","RInnerEyebrow","LMouthCorner","RMouthCorner"].map(name=>{
    const bone=actor.skeleton.getBoneByName("Bip01_"+name)!;
    return {bone,rest:bone.position.clone()};
  });
  const cleanHead=new T.Quaternion(),lift=new T.Vector3();
  let expressive=false;
  const grip=new T.Vector3();
  // The mocap's left and right contacts have different heel-strike times.
  const windows=person.routine.body<7 ? [[.70,1.16],[.19,.65]] : [[.22,.71],[.74,1.22]];
  const contacts=(phase:number)=>windows.map(([start,end])=>{
    const t=phase<start-.05 ? phase+1 : phase;
    return T.MathUtils.smoothstep(t,start,start+.05)*(1-T.MathUtils.smoothstep(t,end-.07,end));
  });
  return {hips:actor.skeleton.getBoneByName("Bip01_Pelvis")!,feet,walking,stride,contacts,skip(dt:number,distance:number) {
    walking.time=(walking.time+distance*clip.duration/(actor.scale*stride))%clip.duration;
    current.time=(current.time+dt*current.timeScale)%current.getClip().duration;
    for (const lock of locks) lock.held=false;
  },update(dt:number,distance:number,player:{x:number;z:number}) {
    if (person.clock>=change && actions.length>1) {
      change=person.clock+10+seed*14;
      if (previous!==current) previous.stop();
      previous=current;
      current=actions[(actions.indexOf(current)+1)%actions.length];
      start(current,.1+seed*.55);
      blend=0;
    }
    blend=Math.min(1,blend+dt*2.8);
    gait=distance>.0001 ? 1 : T.MathUtils.damp(gait,0,15,dt);
    const g=person.gesture;
    fast=T.MathUtils.damp(fast,T.MathUtils.smoothstep(g.pace,1.9,3.1),9,dt);
    if(fast>.001||running){
      const r=run(), length=r.getClip().duration;
      r.weight=gait*fast;
      r.time=(r.time+distance*length/(actor.scale*runStride))%length;
    }
    if(previous!==current) previous.weight=(1-blend)*(1-gait);
    current.weight=blend*(1-gait);
    walking.weight=gait*(1-fast);
    walking.timeScale=dt ? (distance/actor.scale)*clip.duration/(stride*dt) : 0;
    if(expressive){
      head.quaternion.copy(cleanHead);
      for(const f of face) f.bone.position.copy(f.rest);
      expressive=false;
    }
    motion.restore();
    mixer.update(dt);
    motion.keep(g);
    cleanHead.copy(head.quaternion);
    const stance=contacts(walking.time/clip.duration);
    for(const [i,foot] of feet.entries()) {
      const lock=locks[i], weight=stance[i]*gait*(1-fast)*Number(!g.fall);
      if(weight>.001) {
        if(!lock.held) foot.getWorldPosition(lock.point);
        solveLimb(foot,lock.point,weight);
        lock.held=true;
      } else {
        lock.held=false;
      }
    }
    const dx=player.x-person.x,dz=player.z-person.z;
    const dist=Math.hypot(dx,dz);
    const localFacing=angleDelta(Math.atan2(dx,dz),actor.root.rotation.y);
    const look=dist<3 && Math.abs(localFacing)<2.2 ? T.MathUtils.clamp(localFacing,-.72,.72)*(1-dist/3)*1.35 : 0;
    const target=person.routine.crossing && !person.going ? T.MathUtils.clamp(look+scanRoad(person.clock),-1.05,1.05) : look;
    gaze=T.MathUtils.damp(gaze,target,5,dt);
    if (Math.abs(gaze)>.001) {
      neckAxis.copy(up).applyQuaternion(head.getWorldQuaternion(inverse).invert());
      head.quaternion.multiply(q.setFromAxisAngle(neckAxis,gaze));
    }
    motion.apply(g,person.y);
    const t=g.speech;
    if(t>0){
      expressive=true;
      const weight=Math.min(1,t*6,Math.max(0,(g.lasts-t)*3));
      const smile=g.mood==="joking"?1:g.mood==="kind"?.5:-.45;
      const brow=g.mood==="annoyed"?-1:g.mood==="worried"?1:.4;
      head.rotateZ(weight*smile*.13);
      head.rotateX(weight*(.055*Math.sin(t*(smile>0?9:5))-.08*brow));
      for(let i=0;i<face.length;i++){
        const {bone,rest}=face[i];
        const dy=i===0?-.013*(g.mouth??.7*Math.abs(Math.sin(t*13))):i<3?.005*brow:.006*smile;
        lift.copy(up).applyQuaternion(bone.parent!.getWorldQuaternion(inverse).invert());
        bone.position.copy(rest).addScaledVector(lift,dy*weight/actor.scale);
      }
      if(!g.guard&&!g.swing&&!g.recoil&&!g.fall&&!g.pace&&!person.routine.prop){
        grip.set(.34,1.12+.18*brow+.08*Math.sin(7*t),.38).divideScalar(actor.scale);
        solveLimb(left,actor.root.localToWorld(grip),weight*.8);
      }
    }
    if(actor.grip) solveLimb(hand,head.localToWorld(grip.copy(actor.grip)),1);
  }};
}
