import type {Zebra} from "../world/traffic/zebra.ts";
import {gesture} from "./social.ts";
import {groundAt,inBuilding} from "../world/street/geo.ts";
import {routines} from "./roster.ts";
export * from "./roster.ts";

export interface Mover {x:number; z:number; vx?:number; vz?:number}

export const between = (a: number, b: number, t: number) => a + (b - a) * t;
const YAW = Math.PI * 2;
export function angleDelta(target: number, from: number) {
  return Math.atan2(Math.sin(target - from), Math.cos(target - from));
}

export function createRoutines() {
  return routines.map((routine, index) => {
    const points = routine.route ?? [routine.spot!];
    const lengths = [0];
    for (let i = 1; i < points.length; i++) lengths.push(lengths[i-1] + Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    const length = lengths.at(-1)!;
    const phase = routine.phase ?? ((index * .618034 + .09) % 1);
    const at = (s: number, side: number) => {
      if (!length) return points[0];
      let i = 1;
      while (i < lengths.length - 1 && s > lengths[i]) i++;
      const [x,z] = points[i-1], [u,v] = points[i];
      const d = lengths[i]-lengths[i-1], t = (s-lengths[i-1])/d;
      // Fade the sidestep at joints so adjacent segments cannot make the actor jump.
      const off = side * Math.min(1, Math.min(s-lengths[i-1],lengths[i]-s) / .65);
      return [between(x,u,t) -(v-z)/d*off, between(z,v,t) +(u-x)/d*off] as const;
    };
    const s = length * phase;
    const [x,z] = at(s,0);
    const direction=index%2 && !routine.crossing ? -1 : 1;
    const [u,v] = at(Math.max(0,Math.min(length,s+direction*.05)),0);
    const y = groundAt(x,z);
    return {routine,index,length,at,s,x,z,y,gesture:gesture(),side:0,direction,avoid:0,stepX:0,stepZ:0,
      yaw:routine.face ?? Math.atan2(u-x,v-z), distance:0, pause:routine.crossing ? 2 : 0, going:false, turns:0, speed:0, clock:phase*YAW};
  });
}

export type Walker = ReturnType<typeof createRoutines>[number];

function stepAside(p: Walker, people: Walker[], player: Mover, speed: number, dt: number) {
  const [homeX,homeZ] = p.routine.spot!;
  const dx=p.x-player.x, dz=p.z-player.z, near=Math.hypot(dx,dz);
  if (near>3) {
    p.stepX=p.stepZ=0;
  } else if (near<1.5 && near>0 && speed>.3 && !p.stepX && !p.stepZ) {
    const limit=p.routine.stepLimit??.55;
    p.stepX=dx/near*limit;
    p.stepZ=dz/near*limit;
  }
  const u=homeX+p.stepX-p.x, v=homeZ+p.stepZ-p.z, d=Math.hypot(u,v);
  if (!d) return;
  const f=d<.0001 ? Math.min(1,1.1*dt/d) : Math.min(1.1*dt/d,1-Math.exp(-6*dt));
  const x=p.x+u*f, z=p.z+v*f;
  if (groundAt(x,z)!==p.y || inBuilding(x,z,.3) ||
      people.some(q=>q!==p && Math.hypot(x-q.x,z-q.z)<.57)) return;
  p.distance=Math.hypot(x-p.x,z-p.z);
  p.x=x;
  p.z=z;
}

export function advance(people: Walker[], dt: number, player: Mover, zebra: Zebra = {wanted:true,walking:false,clear:true}) {
  const {vx=0,vz=0}=player, speed=Math.hypot(vx,vz);
  const riding=player.vx!==undefined || player.vz!==undefined;
  // The family crosses together: wait at the kerb, ask for the road, walk once it is empty.
  const family=people.filter(p=>p.routine.crossing);
  if (family.length) {
    const ready=family.every(p=>!p.going && p.pause<=0);
    if (ready && zebra.wanted && zebra.clear) for (const p of family) p.going=true;
    zebra.walking=family.some(p=>p.going);
    zebra.wanted=ready || zebra.walking;
  }
  for (const p of people) {
    p.clock += dt;
    p.distance = 0;
    if(p.gesture.controlled || p.gesture.turn && !p.routine.crossing) continue;
    if (!p.length) {
      if (speed>.3 || p.stepX || p.stepZ || p.x!==p.routine.spot![0] || p.z!==p.routine.spot![1])
        stepAside(p,people,player,speed,dt);
      continue;
    }
    if (p.pause > 0) {
      p.pause = Math.max(0,p.pause-dt);
      continue;
    }
    if (p.routine.crossing && !p.going) continue;
    const {routine} = p, direction = p.direction;
    // Look slightly ahead so yaw settles before departing after a pause.
    const peek = p.at(Math.max(0,Math.min(p.length,p.s + direction*.45)),0);
    const center = p.at(p.s,0);
    const facing = Math.atan2(peek[0]-center[0],peek[1]-center[1]);
    const turn = angleDelta(facing,p.yaw);
    p.yaw += turn * (1-Math.exp(-9*dt));
    const dx = player.x-p.x, dz = player.z-p.z;
    const near = Math.hypot(dx,dz);
    const lateral = dx*Math.cos(facing)-dz*Math.sin(facing);
    const yieldTo = near < 1.65;
    // Test both the intended walk and the stopped position. Keep the chosen side
    // until the pass clears so braking cannot repeatedly reverse the decision.
    const pace=routine.speed??1.1;
    const pass=(u:number,v:number)=>{
      const t=Math.max(0,Math.min(1.6,-(dx*u+dz*v)/(u*u+v*v||1)));
      return Math.hypot(dx+t*u,dz+t*v);
    };
    const risk=speed>1.2 && Math.min(pass(vx,vz),pass(vx-pace*Math.sin(facing),vz-pace*Math.cos(facing))) < (p.avoid ? 1.35 : 1.15);
    if (!risk) p.avoid=0;
    else if (!p.avoid) p.avoid=lateral*direction>0 ? 1 : -1;
    const targetSide = p.avoid ? p.avoid*(routine.margin??.22) : yieldTo ? (lateral * direction > 0 ? 1 : -1) * (routine.margin ?? .22) : 0;
    const targetSpeed = risk ? 0 : pace * (yieldTo ? .43 : 1) * Math.max(.12,Math.cos(turn));
    p.speed = between(p.speed,targetSpeed,1-Math.exp(-7*dt));
    const s = Math.max(0,Math.min(p.length,p.s + direction*p.speed*dt));
    const side = between(p.side,targetSide,1-Math.exp(-5*dt));
    const [x,z] = p.at(s,side);
    if ((!riding && yieldTo && Math.hypot(player.x-x,player.z-z)<.48 && Math.hypot(player.x-x,player.z-z)<near) ||
        people.some(q=>q!==p && Math.hypot(x-q.x,z-q.z)<.57)) continue;
    p.distance = Math.hypot(x-p.x,z-p.z);
    Object.assign(p,{x,z,s,side});
    p.y = between(p.y,groundAt(x,z),1-Math.exp(-18*dt));
    if (direction<0 ? s===0 : s===p.length) {
      p.direction *= -1;
      p.speed = 0;
      p.going = false;
      p.turns++;
      p.pause = p.routine.crossing ? 26 : 1.7 + (p.index*.73+p.turns*.62)%4.5;
    }
  }
}
