// Who sits where in a vehicle, and how: the player, the other players and their passengers all use these places.
// Place 0 drives. The numbers are the hips in the vehicle's own space: +Z forward, +X the driver's left.
import * as T from 'three/webgpu'
import type {Rig} from './body'
import type {Ride,Scooter} from './ride'
import type {Vehicle} from '../world/traffic/drive'
import {BIKE_BASE} from '../world/street/vehicles'
import {CAR_SPECS,type CarShape} from '../world/street/car'
import {relaxArms} from '../world/traffic/rider'

type Place=readonly[number,number,number]
const SEATS:Record<string,readonly Place[]>={
  scooter:[[0,0,0],[0,0,0]], // The saddle itself is in ride.ts.
  auto:[[0,.645,.049],[-.252,.641,-.831],[.252,.641,-.831]],
  car:[[-.364,.724,.065],[.364,.724,.065],[.36,.724,-.76],[-.36,.724,-.76]],
  carrier:[[-.364,.869,.847],[.364,.869,.847]],
  // Free places between the people who sit there already.
  bus:[[-.74,1.615,4.3],[.88,1.545,2.95],[-.88,1.545,1.9],[.88,1.545,.85],[-.88,1.545,-1.3],[.88,1.545,-2.36]],
}
export const placesIn=(kind:string)=>SEATS[kind]?.length??1
/** Somebody of the street sits here in an auto from the traffic: he makes room. See `seated` in world/traffic/drive.ts. */
export const neighbour=(kind:string,place:number)=>kind!=='auto'?-1:place===2?1:place===1?2:-1

function carSeat([x,y,z]:readonly number[],place:number,row:number):Place|undefined{
  if(place<0||place>=4) return;
  return [place===0||place===3?x:-x,y-.045,z-(place>=2?row:0)];
}

/** Metres from the hips to the roof lining, less a hand's breadth of 3.5 cm. Whoever is taller, with turban or helmet, sinks lower. */
const ROOM:Record<string,number>={auto:.862,carrier:.954,hatch:.878,sedan:.903,van:.949,mpv:.964,classic:.914}

const at=new T.Vector3(),turn=new T.Quaternion(),lean=new T.Euler(),one=new T.Vector3(1,1,1),frame=new T.Matrix4(),local=new T.Matrix4()
const localLean=new T.Quaternion(),axis=new T.Vector3(1,0,0)
const rim=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3()
const grips=[new T.Matrix4(),new T.Matrix4()] as const,board=[new T.Vector3(),new T.Vector3()] as const

/** Puts a body on its place, hands on the wheel or the bar if it drives. False if this vehicle has no such place. */
export function sitIn(v:Vehicle,place:number,body:Rig,dt:number,ride:Ride,own=false){
  const bike=v.kind==='scooter' && v.model?.drive.base===BIKE_BASE
  const shape=v.kind==='car' ? (Object.keys(CAR_SPECS) as CarShape[]).find(name=>CAR_SPECS[name].size[3]===v.model?.drive.base) : undefined;
  const spec=shape && CAR_SPECS[shape];
  const seat:Place|undefined=bike ? (place===0?[0,.795,-.307]:place===1?[0,.795,-.612]:undefined) : spec ? carSeat(spec.hip,place,shape==='classic'?.72:.76) : SEATS[v.kind]?.[place];
  if(!seat) return false
  const {steer=0,lean:roll=0,pitch=0}=v.wheels??{}
  if(v.kind==='scooter'&&!bike){
    ride.saddle({x:v.x,y:v.y??0,z:v.z,yaw:v.yaw,v:v.v,steer,lean:roll,pitch} as Scooter,place,body,dt,own)
    return true
  }
  turn.setFromEuler(lean.set(pitch,v.yaw,bike?roll:roll*.16,'YXZ'))
  frame.compose(at.set(v.x,v.y??0,v.z),turn,one)
  const recline=bike?.10:v.kind==='car'?-.13:v.kind==='auto'?-.052:-.07;
  body.root.quaternion.copy(turn).multiply(localLean.setFromAxisAngle(axis,recline));
  const low=Math.max(0,(body.tall??0)-(ROOM[shape??v.kind]??9));
  body.root.position.set(seat[0],seat[1]-low,seat[2]).applyMatrix4(frame).sub(at.copy(body.hips).applyQuaternion(body.root.quaternion))
  relaxArms(body.root)
  const drives=place===0,bar=v.kind==='auto'||bike,wide=bike?.317:bar?.22:spec ? .161 : .167
  const high=bike?.24:bar?.31:spec ? .39 : v.kind==='carrier'?.267:.31
  const far=bike?.682:bar?.389:spec ? .425 : v.kind==='carrier'?.549:.385
  if(drives) for(const i of [0,1]){
    const side=i?-1:1,a=T.MathUtils.clamp(steer*(bar?.6:1.1),-.7,.7)
    // An auto's bar turns like that of a scooter; a wheel turns in its own plane, which leans back.
    if(bar) rim.set(side*wide*Math.cos(a),0,-side*wide*Math.sin(a))
    else rim.set(side*wide*Math.cos(a),side*wide*Math.sin(-a)*.9,side*wide*Math.sin(-a)*-.4)
    // Along what the hand holds, towards the driver's left. On a wheel that is the rim, which falls away to the side.
    x.set(1,bar?0:-side*.55,bar?0:side*.2).normalize()
    y.set(0,1,0).addScaledVector(x,-x.y).normalize();z.crossVectors(x,y)
    local.makeBasis(x,y,z).setPosition(seat[0]+rim.x,seat[1]+high+rim.y,seat[2]+far+rim.z)
    grips[i].multiplyMatrices(frame,local)
  }
  const spread=bar&&drives?.135:.1,ahead=bar&&drives?.39:.36
  for(const i of [0,1]) board[i].set(seat[0]+(i?-spread:spread),seat[1]-(bike?.416:.31),seat[2]+(bike?.23:ahead)).applyMatrix4(frame)
  body.gloved=0
  body.animate(dt,{distance:0,speed:0,seat:1,grips:drives?grips:undefined,board})
  return true
}
