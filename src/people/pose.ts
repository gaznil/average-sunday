import * as T from "three/webgpu";
import type {createModels} from "./models.ts";
import {angleDelta,type Walker} from "./routines.ts";
import {solveLimb} from "./feet.ts";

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

export function createPose(actor:Actor,person:Walker) {
  const mixer=new T.AnimationMixer(actor.root);
  const source=(name:string)=>T.AnimationClip.findByName(actor.clips,name)!;
  const {clip,stride}=inPlace(source("walk"));
  const walking=mixer.clipAction(clip).play();
  const actions=person.routine.activities.map(clip=>mixer.clipAction(source(clip)));
  const seed=((person.index+1)*.61803398875)%1;
  walking.time=seed*clip.duration;
  walking.weight=0;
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
  const locks=feet.map(()=>({point:new T.Vector3(),held:false}));
  const hand=actor.skeleton.getBoneByName("Bip01_R_Hand")!;
  const grip=new T.Vector3();
  // The mocap's left and right contacts have different heel-strike times.
  const windows=person.routine.body<7 ? [[.70,1.16],[.19,.65]] : [[.22,.71],[.74,1.22]];
  const contacts=(phase:number)=>windows.map(([start,end])=>{
    const t=phase<start-.05 ? phase+1 : phase;
    return T.MathUtils.smoothstep(t,start,start+.05)*(1-T.MathUtils.smoothstep(t,end-.07,end));
  });
  return {feet,walking,stride,contacts,skip(dt:number,distance:number) {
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
    if(previous!==current) previous.weight=(1-blend)*(1-gait);
    current.weight=blend*(1-gait);
    walking.weight=gait;
    walking.timeScale=dt ? (distance/actor.scale)*clip.duration/(stride*dt) : 0;
    mixer.update(dt);
    const stance=contacts(walking.time/clip.duration);
    for(const [i,foot] of feet.entries()) {
      const lock=locks[i], weight=stance[i]*gait;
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
    const localFacing=angleDelta(Math.atan2(dx,dz),person.yaw);
    const target=dist<3 && Math.abs(localFacing)<2.2 ? T.MathUtils.clamp(localFacing,-.72,.72)*(1-dist/3)*1.35 : 0;
    gaze=T.MathUtils.damp(gaze,target,5,dt);
    if (Math.abs(gaze)>.001) {
      neckAxis.copy(up).applyQuaternion(head.getWorldQuaternion(inverse).invert());
      head.quaternion.multiply(q.setFromAxisAngle(neckAxis,gaze));
    }
    if(actor.grip) solveLimb(hand,head.localToWorld(grip.copy(actor.grip)),1);
  }};
}
