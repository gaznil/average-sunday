export const reasons=['Harassment','Inappropriate voice','Disrupting play'] as const
export interface Point {x:number;y:number;z:number;yaw:number}
export interface Pose extends Point {
  phase:'foot'|'on'|'riding'|'off'
  v:number
  lean:number
  pitch:number
  steer:number
  seat:number
  // Animated root relative to the vehicle during mounting and dismounting.
  dx:number;dy:number;dz:number;facing:number
}
export interface Visitor extends Pose {id:string;name:string;bike:number;mic:boolean;look:number}
export interface Snapshot {people:Visitor[];bikes:(Point|null)[];links:string[]}
export type Command =
  | {type:'move';pose:Pose}
  | {type:'take';bike:number}
  | {type:'block';to:string}
  | {type:'report';to:string;reason:typeof reasons[number]}
  | {type:'mic';on:boolean}
  | {type:'signal';to:string;kind:'offer'|'answer';sdp:string}
export type Reply =
  | {type:'welcome';id:string;room:string;rtc:RTCConfiguration|null}
  | {type:'snapshot';data:Snapshot}
  | {type:'take';bike:number}
  | {type:'signal';from:string;kind:'offer'|'answer';sdp:string}
