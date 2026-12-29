// Who stands and walks where. Only the list, without the map or any behaviour: the online server reads it at every start.
import {byBuilding} from "../world/street/placements.ts";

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
