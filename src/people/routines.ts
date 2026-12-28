import type {Zebra} from "../world/traffic/zebra.ts";
import {gesture} from "./social.ts";
import {groundAt,inBuilding} from "../world/street/geo.ts";
import {byBuilding} from "../world/street/placements.ts";

export interface Mover {x:number; z:number; vx?:number; vz?:number}
export type Point = readonly [x: number, z: number];
export type Garment = "white" | "cream" | "blue" | "green" | "maroon" | "kameez" | "drape";
type Activity = "idle" | "idle_breathe" | "idle_look_around" | "drink" | "newspaper" | "talk" | "listen" | "phone_talk" | "phone_text";
type Prop = "tea" | "paper" | "phone" | "umbrella";
export const bodies = [
  "Business_Male_06", "Business_Male_07", "Male_Adult_08", "Male_Adult_11", "Male_Adult_12", "Male_Adult_14", "Male_Adult_15",
  "Female_Adult_06", "Female_Adult_10", "Female_Adult_14", "Female_Adult_15",
] as const;

interface Routine {
  child?:boolean;
  id: string;
  body: number;
  height: number;
  activities: readonly Activity[];
  spot?: Point;
  face?: number;
  route?: readonly Point[];
  speed?: number;
  garment?: Garment;
  folded?: boolean;
  prop?: Prop;
  crossing?: boolean;
  phase?: number;
  margin?: number;
  // Conservative radius around the spot, leaving .35 m to furniture (checked against layout).
  stepLimit?: number;
}

const tea = (x: number, z: number): Point => {
  const p = byBuilding(x - 4.75, z);
  return [p.x, p.z];
};
const shop = (x: number, z: number): Point => {
  const p = byBuilding(x, z);
  return [p.x, p.z];
};
const zebra = (a: number, t: number): Point => [18 - .98013 * t + .19834 * a, 25 + .19834 * t + .98013 * a];
const walk = ["idle_breathe", "idle_look_around"] as const;
const queue = ["idle_look_around", "idle_breathe", "listen"] as const;

const TALK = (() => { const [a,b] = [shop(7.55,-18.7),shop(7.8,-19.6)]; return {dx:b[0]-a[0], dz:b[1]-a[1]}; })();
// Facing follows the road for the queue, and the other person's position for a conversation.
const roster: readonly (Omit<Routine,"activities"> & {activities?:Routine["activities"]})[] = [
  {id:"tea seller", body:0, height:1.70, stepLimit:.07, spot:tea(0,.64), face:2.59, activities:["talk","listen"], garment:"white"},
  {id:"tea customer 1", body:3, height:1.63, stepLimit:.46, spot:tea(.55,2.94), face:5.43, activities:["drink","listen"], garment:"blue", folded:true, prop:"tea"},
  {id:"tea customer 2", body:6, height:1.74, stepLimit:.37, spot:tea(-.7,2.85), face:5.88, activities:["listen","drink"], garment:"cream", prop:"tea"},
  {id:"newspaper reader", body:5, height:1.67, spot:tea(-3.2,3.1), face:2.8, activities:["newspaper"], garment:"white", prop:"paper"},
  {id:"awning conversation 1", body:5, height:1.72, spot:shop(7.55,-18.7), face:Math.atan2(TALK.dx,TALK.dz), activities:["talk","listen"], garment:"green"},
  {id:"awning conversation 2", body:8, height:1.58, spot:shop(7.8,-19.6), face:Math.atan2(-TALK.dx,-TALK.dz), activities:["listen","talk"]},
  {id:"bus queue 1", stepLimit:.35, body:2, height:1.73, spot:[44.4,-34.98], face:1.2, activities:queue, garment:"white"},
  {id:"bus queue 2", stepLimit:.35, body:7, height:1.62, spot:[45.3,-34.85], face:1.46, activities:queue, garment:"kameez"},
  {id:"bus queue 3", stepLimit:.35, body:10, height:1.59, spot:[46.35,-35.0], face:1.04, activities:queue, garment:"drape"},
  {id:"bus queue 4", stepLimit:.35, body:4, height:1.76, spot:[47.6,-34.9], face:1.52, activities:queue, garment:"maroon", folded:true},
  {id:"bus queue 5", stepLimit:.35, body:0, height:1.65, spot:[48.9,-35.0], face:1.3, activities:queue, garment:"cream"},
  {id:"phone call", body:9, height:1.60, spot:[51,-34.05], face:.79, activities:["phone_talk"], garment:"kameez", prop:"phone"},
  {id:"office guard", body:1, height:1.78, spot:[-34.25,6.5], face:1.35, activities:["idle_look_around","idle"]},
  {id:"shop browser 1", body:10, height:1.57, spot:shop(6,3.3), face:5.3, activities:["idle_look_around","idle_breathe"], garment:"drape"},
  {id:"shop browser 2", body:2, height:1.68, spot:shop(5,3.7), face:5.65, activities:["idle","phone_text"], prop:"phone"},
  {id:"apron walker 1", body:2, height:1.72, route:[[-10,27],[-6,24],[-1,22.3],[3,22.8],[7.4,28.8]], speed:1.09, garment:"blue"},
  {id:"apron walker 2", body:7, height:1.61, route:[[-13,31.8],[-8.2,27.6],[-5,26.1],[-1,25.8],[3.5,26]], speed:1.02, garment:"kameez", prop:"umbrella"},
  {id:"apron walker 3", body:3, height:1.69, route:[[8,32],[11.7,35.5],[13.8,41],[15,46]], speed:1.21, garment:"white", folded:true},
  {id:"apron walker 4", body:5, height:1.66, route:[[-15,36],[-20.3,42],[-24.5,47],[-28,52]], speed:1.00, garment:"green"},
  {id:"apron walker 5", body:9, height:1.55, route:[[-19,39],[-14,34],[-11,32],[-8.4,31.9]], speed:1.15, garment:"kameez", prop:"umbrella"},
  {id:"west walker 1", body:4, height:1.75, route:[[-36.8,-1.6],[-36.3,0],[-34.35,2.4],[-34.35,3],[-32.5,6.5],[-31.7,11],[-31.2,16]], speed:1.18, garment:"maroon", margin:.12},
  {id:"west walker 2", body:8, height:1.64, route:[[-31.4,17],[-31.5,20],[-32.4,22.5],[-33,25],[-34,28.8]], speed:1.03, margin:.12},
  {id:"bus pavement walker 1", body:6, height:1.76, route:[[38,-31.6],[43,-31.7],[48,-32],[53,-32.1],[56,-32.4]], speed:1.16, garment:"cream"},
  {id:"bus pavement walker 2", body:10, height:1.63, route:[[57,-33.1],[61,-33.5],[66,-34.1],[72,-34.55]], speed:1.08, garment:"kameez", prop:"umbrella"},
  {id:"bus pavement walker 3", body:0, height:1.70, route:[[39,-34.17],[42.1,-34.7],[43.15,-34.8]], speed:.98, garment:"white"},
  {id:"crossing family 1", body:4, height:1.73, route:[zebra(.47,8.2),zebra(.47,-4.65)], speed:1.04, garment:"blue", crossing:true, phase:0, margin:.02},
  {id:"crossing family 2", body:8, height:1.62, route:[zebra(-.34,9),zebra(-.34,-4.1)], speed:1.04, crossing:true, phase:0, margin:.02},
  {id:"crossing family 3", child:true, body:9, height:1.50, route:[zebra(-.92,9.65),zebra(-.92,-4.45)], speed:1.04, garment:"kameez", crossing:true, phase:0, margin:.02},
];
export const routines:readonly Routine[]=roster.map(r=>({ ...r, activities:r.activities??walk }));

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
