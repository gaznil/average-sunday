import {inRing} from '../world/street/geo'
import {apron,PAVEMENT} from '../world/street/placements'
import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import R from '@dimforge/rapier3d-compat'
import type {SurfaceName} from './types'

export async function actor(){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setPath('/assets/people/')
  const [{scene:root},{animations}]=await Promise.all(['Male_Adult_08.mid','rocketbox-anims-male'].map(n=>loader.loadAsync(n+'.glb')))
  const clip=T.AnimationClip.findByName(animations,'walk')!
  const track=clip.tracks.find(t=>t.name==='Bip01_Pelvis.position')!
  const stride=track.values.at(-1)!-track.values[2]
  for(let i=0;i<track.times.length;i++) track.values[i*3+2]-=stride*track.times[i]/clip.duration
  const mixer=new T.AnimationMixer(root)
  const walk=mixer.clipAction(clip).play()
  const idle=mixer.clipAction(T.AnimationClip.findByName(animations,'idle')!).play()
  root.traverse(o=>{o.receiveShadow=o.castShadow=true})
  return {root,animate(dt:number,distance:number){
    walk.timeScale=dt?distance*clip.duration/(stride*dt):0
    walk.weight=T.MathUtils.damp(walk.weight,distance>.0001?1:0,20,dt)
    idle.weight=1-walk.weight
    mixer.update(dt)
  }}
}

export function controller(world:R.World,{root,animate}:Awaited<ReturnType<typeof actor>>,camera:T.Camera,canvas:HTMLCanvasElement,grounds:Map<number,SurfaceName>){
  const keys=new Set<string>()
  let heading=Math.PI,pitch=.13
  window.addEventListener('keydown',e=>keys.add(e.code))
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>keys.clear())
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId)) return
    heading+=e.movementX*.005
    pitch=T.MathUtils.clamp(pitch+e.movementY*.004,-.45,.44)
  }
  const down=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
  const p=root.position.set(0,0,-17.4)
  // Sweep the torso above step height. Probe vertically at the feet so the
  // many tiny triangles across a kerb cannot catch the character on a seam.
  const body=world.createCollider(R.ColliderDesc.cylinder(.72,.29).setTranslation(p.x,.94,p.z))
  const kcc=world.createCharacterController(.01)
  world.step()
  const lag=p.clone()
  const focus=new T.Vector3()
  let moved=0,ground:SurfaceName='asphalt'
  function update(dt:number,override?:number){
    const forward=down('KeyW','ArrowUp')-down('KeyS','ArrowDown')
    const right=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
    const angle=override??heading+Math.atan2(right,forward)
    const speed=down('ShiftLeft','ShiftRight')?2.65:1.55
    let distance=0
    if(override!==undefined||forward||right){
      const steps=Math.ceil(dt/.016)
      for(let i=0;i<steps;i++){
        const d=speed*dt/steps
        kcc.computeColliderMovement(body,{x:d*Math.sin(angle),y:0,z:-d*Math.cos(angle)})
        const delta=kcc.computedMovement()
        const x=p.x+delta.x,z=p.z+delta.z
        if(Math.hypot(x,z)>150) break
        const ray=new R.Ray({x,y:p.y+.215,z},{x:0,y:-1,z:0})
        const hit=world.castRay(ray,1,true,undefined,undefined,body)
        if(!hit) break
        ground=grounds.get(hit.collider.handle)??'soil'
        let y=ray.pointAt(hit.timeOfImpact).y
        // The shop paving is drawn by the street, not the map, so it has no ground of its own to stand on.
        if(!grounds.has(hit.collider.handle)&&inRing(x,z,apron)){y=Math.max(y,PAVEMENT);ground='footpath'}
        p.set(x,y,z)
        body.setTranslation({x,y:p.y+.94,z})
        distance+=Math.hypot(delta.x,delta.z)
      }
      const turn=Math.PI-angle-root.rotation.y
      root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-15*dt))
    }
    moved=distance
    animate(dt,distance)
    lag.lerp(p,1-Math.exp(-12*dt))
    const yaw=override??heading
    focus.copy(p); focus.y+=1.18
    const dir=new T.Vector3(-Math.sin(yaw),0,Math.cos(yaw)).multiplyScalar(3.2*Math.cos(pitch)).add(lag)
    dir.y+=1.18+3.2*Math.sin(pitch)
    dir.sub(focus)
    const length=dir.length()
    dir.normalize()
    const hit=world.castShape(focus,{x:0,y:0,z:0,w:1},dir,new R.Ball(.12),0,length,true,undefined,undefined,body)
    const reach=hit?Math.max(.001,hit.time_of_impact-.01):length
    camera.position.copy(focus).addScaledVector(dir,reach)
    camera.lookAt(focus)
    root.visible=reach>.48
    return focus
  }
  return {p,update,get heading(){return heading},get moved(){return moved},get ground(){return ground}}
}
