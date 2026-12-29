// Black marks and smoke where tyres slide (core/ride.ts, handbrake). One draw call for all marks; the oldest go first.
import {DynamicDrawUsage,InstancedBufferAttribute,InstancedMesh,Matrix4,MeshBasicNodeMaterial,PlaneGeometry,Vector3} from 'three/webgpu'
import {attribute,smoothstep,uv,vec3} from 'three/tsl'
import type {Feature,Game} from '../../core/feature'
import {NOT_MIRRORED} from '../../look/light'

const COUNT=360,WIDE={scooter:.09,auto:.11,car:.17,carrier:.17,bus:.26} as Record<string,number>
const strength=new InstancedBufferAttribute(new Float32Array(COUNT),1).setUsage(DynamicDrawUsage)
let mesh:InstancedMesh

function build(ctx:Parameters<NonNullable<Feature['build']>>[0]){
  const g=new PlaneGeometry(1,1).rotateX(-Math.PI/2)
  g.setAttribute('markStrength',strength)
  const material=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  // deno-lint-ignore no-explicit-any
  const across:any=(uv() as any).x.sub(.5).abs().mul(2),k:any=attribute('markStrength','float')
  material.colorNode=vec3(.018,.017,.016)
  material.opacityNode=smoothstep(1,.55,across).mul(k)
  mesh=new InstancedMesh(g,material,COUNT)
  mesh.name='skid marks';mesh.frustumCulled=false;mesh.layers.set(NOT_MIRRORED)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  const none=new Matrix4().makeScale(0,0,0)
  for(let i=0;i<COUNT;i++) mesh.setMatrixAt(i,none)
  ctx.scene.add(mesh)
}

function start(game:Game){
  const last:(Vector3|null)[]=[null,null],now=new Vector3(),m=new Matrix4()
  let next=0,laid=0
  return {
    update(dt:number){
      const {ride,traffic,spray}=game,amount=ride.skid
      const own=game.network?.read().vehicle??-1
      const car=own>=0?traffic.vehicles[own]:traffic.vehicles.find(v=>v.borrowed&&!v.guest)
      const v=ride.phase==='riding'?ride.mine:car
      if(!v||amount<.12){last[0]=last[1]=null;return}
      const kind=car&&ride.phase!=='riding'?car.kind:'scooter',shape=car&&ride.phase!=='riding'?car.model?.drive:undefined
      const rear=-(shape?.rear??.63),half=shape?shape.half.x*.84:0,wide=WIDE[kind]??.15
      for(const i of kind==='scooter'?[0]:[0,1]){
        const side=i?-half:half
        now.set(v.x+Math.sin(v.yaw)*rear+Math.cos(v.yaw)*side,v.y??0,v.z+Math.cos(v.yaw)*rear-Math.sin(v.yaw)*side)
        now.y=(game.floor(now.x,now.y+.35,now.z)?.y??now.y)+.012
        if(!game.params.rain) spray.smoke(900+i,now.x,now.z,dt,amount)
        const from=last[i]
        if(!from){last[i]=now.clone();continue}
        const dx=now.x-from.x,dz=now.z-from.z,long=Math.hypot(dx,dz)
        if(long<.14) continue
        if(long<2.5&&Math.abs(now.y-from.y)<.08){
          m.makeRotationY(Math.atan2(dx,dz))
          const e=m.elements
          for(let c=0;c<3;c++){e[c]*=wide;e[8+c]*=long+.03}
          m.setPosition((now.x+from.x)/2,(now.y+from.y)/2,(now.z+from.z)/2)
          mesh.setMatrixAt(next,m);strength.setX(next,amount*(game.params.rain?.25:.62))
          mesh.instanceMatrix.needsUpdate=strength.needsUpdate=true
          next=(next+1)%COUNT;laid++
        }
        from.copy(now)
      }
    },
    read:()=>({laid}),
  }
}
export default {build,start} satisfies Feature
