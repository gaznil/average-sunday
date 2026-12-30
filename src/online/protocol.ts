export const reasons=['Harassment','Inappropriate voice','Disrupting play'] as const
/** The code of a friends' street: six capitals, without I, L and O, which look like something else. */
export const LETTERS='ABCDEFGHJKMNPQRSTUVWXYZ',CODE=/^[A-HJKMNP-Z]{6}$/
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
export const messages=['Hello!','Follow me','Wait!','Tea?','Thanks!','Sorry!','Yes','See you!'] as const
export const gestures=['Wave','Namaste','Dance','Clap'] as const
export const choices=[...messages,...gestures] as const
export type Choice=typeof choices[number]
export const actions={bump:['bump','block','horn','close'],talk:['talk','tea','bye'],shove:['shove'],take:['take','return']}
export interface StreetEvent {
  kind:keyof typeof actions;action:string;id:string;x:number;y:number;z:number;vehicleId?:number;text?:string
}
export interface Visitor extends Pose {
  id:string;name:string;bike:number;mic:boolean;avatar:string;vehicle:number;pushing:boolean
  /** Sits with this player, on this place of his vehicle. Empty: with nobody. */
  aboard:string;place:number
}
export interface CarolState {song:string|null;startedAt:number;x:number;z:number;face:number}
export interface Snapshot {people:Visitor[];bikes:(Point|null)[];links:string[];carol?:CarolState}
export type Command =
  | {type:'profile';avatar:string;pushing:boolean}
  | {type:'move';pose:Pose}
  | {type:'take';bike:number}
  | {type:'event';event:StreetEvent}
  | {type:'push';to:string}
  | {type:'board';to:string;place:number}
  | {type:'alight'}
  | {type:'quick';choice:Choice}
  | {type:'carol';song:string|null;x:number;z:number;face:number}
  | {type:'block';to:string}
  | {type:'report';to:string;reason:typeof reasons[number]}
  | {type:'mic';on:boolean}
  | {type:'relay'}
  | {type:'clock';sent:number}
  | {type:'signal';to:string;kind:'offer'|'answer';sdp:string}
export type Reply =
  | {type:'welcome';id:string;room:string;time:number;rtc:RTCConfiguration|null;relay:boolean}
  | {type:'clock';sent:number;time:number}
  | {type:'relay';rtc:RTCConfiguration|null}
  | {type:'snapshot';data:Snapshot}
  | {type:'event';from:string;event:StreetEvent;playerX:number;playerZ:number}
  | {type:'loan';vehicle:number}
  /** You sit there now; without a driver: you stand on your feet again. */
  | {type:'aboard';driver:string;place:number}
  | {type:'push';from:string;to:string}
  | {type:'quick';from:string;choice:Choice}
  | {type:'carol';from:string;carol:CarolState}
  | {type:'take';bike:number}
  | {type:'signal';from:string;kind:'offer'|'answer';sdp:string}
