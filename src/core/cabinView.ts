// The view for whoever sits in a vehicle, at the wheel or beside it: from behind, or through his own eyes.
import {MathUtils,Vector3} from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type {Game} from './feature'
import type {Vehicle} from '../world/traffic/drive'

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),upright={x:0,y:0,z:0,w:1},up=new Vector3(0,1,0)
export function cabinView(game:Game){
  const {input,camera,player,world}=game,lens=new R.Ball(.19)
  const from=new Vector3(),focus=new Vector3(),direction=new Vector3()
  let lastYaw=0
  return {
    /** Someone just sat down: the view comes round behind the vehicle. */
    begin(yaw:number){lastYaw=yaw;input.look.idle=99},
    /** `eye` in the vehicle's own space. `body`: its collider, which the camera looks through. `drift`: how far it slides, radians. */
    update(v:Vehicle,eye:readonly[number,number,number],body:R.Collider|undefined,dt:number,drift=0){
      const model=v.model,height=model?.height??1.16,long=model?.drive.half.z??.94,y=v.y??0,first=player.first
      // Stays behind the vehicle, unless the mouse or the thumb turns it. It comes back by itself, as on the scooter.
      // In a slide it looks where the vehicle goes, not where its nose points: then the slide is seen.
      const L=input.look,behind=Math.PI-(v.yaw-(first?0:drift*.8))
      L.idle+=dt
      input.limits.min=-.45;input.limits.max=.44
      if(first){
        L.heading-=wrap(v.yaw-lastYaw)
        const aside=MathUtils.clamp(wrap(L.heading-behind),-2.1,2.1)
        L.heading=behind+(L.idle>1.1?MathUtils.damp(aside,0,4.5,dt):aside)
      }else{
        const pull=L.idle<1.4?0:Math.min(1,.25+Math.abs(v.v)/4)*3.4
        L.heading+=wrap(behind-L.heading)*(1-Math.exp(-pull*dt))
      }
      if(L.idle>1.4) L.pitch=MathUtils.damp(L.pitch,.13,1.5,dt)
      lastYaw=v.yaw
      if(first){
        from.set(...eye).applyAxisAngle(up,v.yaw);from.x+=v.x;from.y+=y;from.z+=v.z
        const down=MathUtils.clamp((v.kind==='scooter'||v.kind==='auto'?.235:.13)+(L.pitch-.13)*1.5,-.6,.85)
        direction.set(Math.sin(L.heading)*Math.cos(down),-Math.sin(down),-Math.cos(L.heading)*Math.cos(down))
        camera.position.copy(from);camera.lookAt(focus.copy(from).add(direction))
      }else{
        focus.set(v.x,y+height+.12,v.z)
        const above=MathUtils.clamp(.143+L.pitch,-.04,.75)
        direction.set(-Math.sin(L.heading)*Math.cos(above),Math.sin(above),Math.cos(L.heading)*Math.cos(above))
        const distance=MathUtils.clamp(3.4+long*1.12+Math.abs(v.v)*.09,4.4,10.6)
        const hit=world.castShape(focus,upright,direction,lens,0,distance,true,undefined,undefined,body,undefined,c=>{
          if(c===player.body) return false
          // Not the roof of the vehicle itself.
          const t=c.translation()
          return !game.loose.has(c.handle)||Math.hypot(t.x-v.x,t.z-v.z)>.4
        })
        camera.position.copy(focus).addScaledVector(direction,hit?Math.max(.05,hit.time_of_impact-.04):distance)
        camera.lookAt(focus.set(v.x,y+height*.58,v.z))
      }
      const fov=first?68:54
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    },
  }
}
