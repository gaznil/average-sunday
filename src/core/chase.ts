// The follow camera: heavy enough to feel the movement, and never on the far side of a wall.
import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'

export interface View {
  /** Feet or wheels. */
  at:T.Vector3
  height:number
  distance:number
  /** Compass angle the camera looks along, and how far down it looks. */
  yaw:number
  pitch:number
  /** How closely it follows, per second. */
  hold:number
  fov:number
}

export function chase(world:R.World,camera:T.PerspectiveCamera,skip:(c:R.Collider)=>boolean){
  const trail=new T.Vector3(NaN),focus=new T.Vector3(),dir=new T.Vector3(),ball=new R.Ball(.2),near=new R.Ball(.1),probe=new R.Ball(.05)
  let reach=NaN,distance=NaN,height=NaN,fov=50
  const place=new T.Vector3(),turn=new T.Quaternion()
  return {
    get reach(){return reach},
    /** Nothing solid at the lens. For the tests. */
    clear:()=>!world.intersectionWithShape(camera.position,{x:0,y:0,z:0,w:1},probe,undefined,undefined,undefined,undefined,skip),
    update(dt:number,v:View){
      if(!(trail.distanceTo(v.at)<6)){trail.copy(v.at);reach=distance=v.distance;height=v.height}
      const k=1-Math.exp(-v.hold*dt)
      trail.x+=(v.at.x-trail.x)*k
      trail.z+=(v.at.z-trail.z)*k
      // Kerbs are hard steps for the feet. The camera glides over them.
      trail.y=T.MathUtils.damp(trail.y,v.at.y,7,dt)
      distance=T.MathUtils.damp(distance,v.distance,4,dt)
      height=T.MathUtils.damp(height,v.height,6,dt)
      if(Math.abs(fov-v.fov)>.01||camera.fov!==fov){
        fov=T.MathUtils.damp(fov,v.fov,3,dt)
        camera.fov=fov
        camera.updateProjectionMatrix()
      }
      focus.set(v.at.x,trail.y+height,v.at.z)
      dir.set(-Math.sin(v.yaw)*Math.cos(v.pitch),Math.sin(v.pitch),Math.cos(v.yaw)*Math.cos(v.pitch)).multiplyScalar(distance)
      dir.x+=trail.x;dir.y+=focus.y;dir.z+=trail.z
      dir.sub(focus)
      const length=dir.length()
      dir.divideScalar(length)
      const hit=world.castShape(focus,{x:0,y:0,z:0,w:1},dir,ball,0,length,true,undefined,undefined,undefined,undefined,skip)
      const free=hit?Math.max(.001,hit.time_of_impact-.02):length
      // In at once, out slowly.
      reach=Math.min(free,Number.isNaN(reach)?free:T.MathUtils.damp(reach,free,5,dt))
      camera.position.copy(focus).addScaledVector(dir,reach)
      camera.lookAt(focus)
      return focus
    },
    /** Into the rider's eyes: `part` 0 is the view from behind, 1 is all the way. Call after `update`. `chest` is a place in the rider's own free space. */
    onboard(chest:T.Vector3,eye:T.Vector3,facing:T.Quaternion,wide:number,part:number){
      place.copy(camera.position).lerp(eye,part).sub(chest)
      // Leaning over beside a bus or a wall, the head stops short of it.
      const length=place.length()
      place.divideScalar(length||1)
      const hit=world.castShape(chest,{x:0,y:0,z:0,w:1},place,near,0,length,true,undefined,undefined,undefined,undefined,skip)
      camera.position.copy(chest).addScaledVector(place,hit?Math.max(0,hit.time_of_impact-.02):length)
      camera.quaternion.copy(turn.copy(camera.quaternion).slerp(facing,part))
      const want=T.MathUtils.lerp(fov,wide,part)
      if(Math.abs(camera.fov-want)>.005){camera.fov=want;camera.updateProjectionMatrix()}
    },
  }
}
export type Chase=ReturnType<typeof chase>
