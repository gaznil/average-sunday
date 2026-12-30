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
    return {routine,index,length,at,s,x,z,y,gesture:gesture(),side:0,direction,avoid:0,stepX:0,stepZ:0,stalled:0,passSide:0,
      yaw:routine.face ?? Math.atan2(u-x,v-z), distance:0, pause:routine.crossing ? 2 : 0, going:false, turns:0, speed:0, clock:phase*YAW};
  });
}

export type Walker = ReturnType<typeof createRoutines>[number];
export type Blocker = (x: number, z: number, from: Walker) => boolean;

/** When pressed by the player, a standing person turns toward him and shifts a little. */
export function touch(p: Walker, from: Mover) {
  if (p.length || p.gesture.controlled) return;
  const dx=p.x-from.x, dz=p.z-from.z, d=Math.hypot(dx,dz);
  if (d>1e-4 && !p.stepX && !p.stepZ) {
    const limit=Math.min(p.routine.stepLimit??.55,.35);
    p.stepX=dx/d*limit;
    p.stepZ=dz/d*limit;
  }
  p.yaw+=angleDelta(Math.atan2(-dx,-dz),p.yaw)*.25;
}

function faceRoad(p: Walker, dt: number) {
  const peek = p.at(Math.max(0,Math.min(p.length,p.s + p.direction*.45)),0);
  const center = p.at(p.s,0);
  p.yaw += angleDelta(Math.atan2(peek[0]-center[0],peek[1]-center[1]),p.yaw) * (1-Math.exp(-6*dt));
}

function stepAside(p: Walker, people: Walker[], player: Mover, speed: number, dt: number, others?: Blocker) {
  const [homeX,homeZ] = p.routine.spot!;
  const dx=p.x-player.x, dz=p.z-player.z, near=Math.hypot(dx,dz);
  if (near>3) {
    p.stepX=p.stepZ=0;
    if (p.routine.face!==undefined) p.yaw+=angleDelta(p.routine.face,p.yaw)*(1-Math.exp(-4*dt));
  } else if (near<(speed>.3 ? 1.5 : .62) && near>0 && !p.stepX && !p.stepZ) {
    const limit=p.routine.stepLimit??.55;
    p.stepX=dx/near*limit;
    p.stepZ=dz/near*limit;
  }
  const u=homeX+p.stepX-p.x, v=homeZ+p.stepZ-p.z, d=Math.hypot(u,v);
  if (!d) return;
  const f=d<.0001 ? Math.min(1,1.1*dt/d) : Math.min(1.1*dt/d,1-Math.exp(-6*dt));
  const x=p.x+u*f, z=p.z+v*f;
  if (groundAt(x,z)!==p.y || inBuilding(x,z,.3) ||
      people.some(q=>q!==p && Math.hypot(x-q.x,z-q.z)<.57) || others?.(x,z,p)) return;
  p.distance=Math.hypot(x-p.x,z-p.z);
  p.x=x;
  p.z=z;
}

export function advance(people: Walker[], dt: number, player: Mover, zebra: Zebra = {wanted:true,walking:false,clear:true}, others?: Blocker) {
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
      const turned = p.routine.face!==undefined && Math.abs(angleDelta(p.routine.face,p.yaw))>.01;
      if (speed>.3 || Math.hypot(p.x-player.x,p.z-player.z)<.62 || p.stepX || p.stepZ || turned ||
          p.x!==p.routine.spot![0] || p.z!==p.routine.spot![1])
        stepAside(p,people,player,speed,dt,others);
      continue;
    }
    if (p.pause > 0) {
      p.pause = Math.max(0,p.pause-dt);
      if (p.routine.crossing) faceRoad(p,dt);
      continue;
    }
    if (p.routine.crossing && !p.going) {
      faceRoad(p,dt);
      continue;
    }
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
    const margin = routine.margin ?? .22;
    const targetSide = p.avoid ? p.avoid*margin : p.passSide ? p.passSide*margin : yieldTo ? (lateral * direction > 0 ? 1 : -1) * margin : 0;
    const targetSpeed = risk ? 0 : pace * (yieldTo ? .43 : 1) * Math.max(.12,Math.cos(turn));
    p.speed = between(p.speed,targetSpeed,1-Math.exp(-7*dt));
    const s = Math.max(0,Math.min(p.length,p.s + direction*p.speed*dt));
    const side = between(p.side,targetSide,1-Math.exp(-5*dt));
    const [x,z] = p.at(s,side);
    const hitPlayer = (nx: number, nz: number) =>
      !riding && yieldTo && Math.hypot(player.x-nx,player.z-nz)<.48 && Math.hypot(player.x-nx,player.z-nz)<near;
    const blockedAt = (nx: number, nz: number) =>
      people.some(q=>{
        if (q===p) return false;
        const d=Math.hypot(nx-q.x,nz-q.z);
        return d<.57 && d<=Math.hypot(p.x-q.x,p.z-q.z);
      }) || !!others?.(nx,nz,p);
    const crowded = blockedAt(x,z);
    if (hitPlayer(x,z) || crowded) {
      if (crowded) {
        p.stalled += dt;
        // Two walkers nose to nose: take the other side after 1.2 s, turn round after 3 s.
        if (p.stalled >= 3) {
          p.direction *= -1;
          p.speed = 0;
          p.stalled = 0;
          p.passSide = 0;
          continue;
        }
        if (p.stalled >= 1.2 && !p.passSide) {
          const other = people.find(q=>q!==p && Math.hypot(x-q.x,z-q.z)<.57);
          const p0 = p.at(p.s,0), p1 = p.at(p.s,.1);
          const off = other ? (other.x-p.x)*(p1[0]-p0[0]) + (other.z-p.z)*(p1[1]-p0[1]) : 0;
          p.passSide = Math.abs(off)>.002 ? (off>0 ? -1 : 1) : p.side>0 ? -1 : p.side<0 ? 1 : p.direction;
        }
        if (p.passSide) {
          const nextSide = between(p.side,p.passSide*margin,1-Math.exp(-5*dt));
          const [sx,sz] = p.at(p.s,nextSide);
          if (!hitPlayer(sx,sz) && !blockedAt(sx,sz)) {
            p.distance = Math.hypot(sx-p.x,sz-p.z);
            Object.assign(p,{x:sx,z:sz,side:nextSide});
            p.y = between(p.y,groundAt(sx,sz),1-Math.exp(-18*dt));
          }
        }
      }
      continue;
    }
    p.stalled = 0;
    if (p.passSide) {
      const [cx,cz] = p.at(s,0);
      if (!people.some(q=>q!==p && Math.hypot(cx-q.x,cz-q.z)<1.1) && !others?.(cx,cz,p)) p.passSide = 0;
    }
    p.distance = Math.hypot(x-p.x,z-p.z);
    Object.assign(p,{x,z,s,side});
    p.y = between(p.y,groundAt(x,z),1-Math.exp(-18*dt));
    if (direction<0 ? s===0 : s===p.length) {
      p.direction *= -1;
      p.speed = 0;
      p.going = false;
      p.stalled = 0;
      p.passSide = 0;
      p.turns++;
      p.pause = p.routine.crossing ? 26 : 1.7 + (p.index*.73+p.turns*.62)%4.5;
    }
  }
}
