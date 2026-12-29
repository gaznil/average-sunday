// Who sits where in a vehicle, and how: the player, the other players and their passengers all use these places.
// Place 0 drives. The numbers are the hips in the vehicle's own space: +Z forward, +X the driver's left.
import * as T from 'three/webgpu'
import type {Rig} from './body'
import type {Ride,Scooter} from './ride'
import type {Vehicle} from '../world/traffic/drive'
import {relaxArms} from '../world/traffic/rider'

type Place=readonly[number,number,number]
const SEATS:Record<string,readonly Place[]>={
  scooter:[[0,0,0],[0,0,0]], // The saddle itself is in ride.ts.
  auto:[[0,.708,.063],[-.265,.703,-.885],[.267,.705,-.873]],
  car:[[-.364,.724,.065],[.364,.724,.065],[.36,.724,-.76],[-.36,.724,-.76]],
  carrier:[[-.364,.945,.907],[.364,.945,.907]],
  // Free places between the people who sit there already.
  bus:[[-.74,1.615,4.3],[.88,1.545,2.95],[-.88,1.545,1.9],[.88,1.545,.85],[-.88,1.545,-1.3],[.88,1.545,-2.36]],
}
export const placesIn=(kind:string)=>SEATS[kind]?.length??1
/** Somebody of the street sits here in an auto from the traffic: he makes room. See `seated` in world/traffic/drive.ts. */
export const neighbour=(kind:string,place:number)=>kind!=='auto'?-1:place===2?1:place===1?2:-1

const at=new T.Vector3(),turn=new T.Quaternion(),lean=new T.Euler(),one=new T.Vector3(1,1,1),frame=new T.Matrix4(),local=new T.Matrix4()
const rim=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3()
const grips=[new T.Matrix4(),new T.Matrix4()] as const,board=[new T.Vector3(),new T.Vector3()] as const

/** Puts a body on its place, hands on the wheel or the bar if it drives. False if this vehicle has no such place. */
export function sitIn(v:Vehicle,place:number,body:Rig,dt:number,ride:Ride,own=false){
  const seat=SEATS[v.kind]?.[place]
  if(!seat) return false
  const {steer=0,lean:roll=0,pitch=0}=v.wheels??{}
  if(v.kind==='scooter'){
    ride.saddle({x:v.x,y:v.y??0,z:v.z,yaw:v.yaw,v:v.v,steer,lean:roll,pitch} as Scooter,place,body,dt,own)
    return true
  }
  turn.setFromEuler(lean.set(pitch,v.yaw,roll*.16,'YXZ'))
  frame.compose(at.set(v.x,v.y??0,v.z),turn,one)
  body.root.quaternion.copy(turn)
  body.root.position.set(...seat).applyMatrix4(frame).sub(at.copy(body.hips).applyQuaternion(turn))
  relaxArms(body.root)
  const drives=place===0,bar=v.kind==='auto',wide=bar?.22:.185,high=bar?.25:.31,far=bar?.375:.385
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
  for(const i of [0,1]) board[i].set(seat[0]+(i?-spread:spread),seat[1]-.31,seat[2]+ahead).applyMatrix4(frame)
  body.gloved=0
  body.animate(dt,{distance:0,speed:0,seat:1,grips:drives?grips:undefined,board})
  return true
}
