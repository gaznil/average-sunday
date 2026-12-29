import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { buildMap, type OsmData, type MeshData } from '../world/map'
import data from '../../data/osm-caltex.json'
import { createBuildings } from '../world/buildings'
import type { Collider,Context,Part,SurfaceName } from './types'
import { inRing } from '../world/street/geo'
import { apron,PAVEMENT } from '../world/street/placements'

/** What is under a point, looking down from `from`. Null over nothing. */
export type Floor=(x:number,from:number,z:number)=>{y:number,name:SurfaceName}|null

export function worldFor(ctx:Context,parts:Part[],replaced:number[]){
  const {scene,look}=ctx
  const world=new R.World({x:0,y:0,z:0})
  const grounds=new Map<number,SurfaceName>()
  const map=buildMap(data as OsmData)
  // Large pieces: the time goes into the number of drawings, not into the few triangles of flat ground behind the player.
  const CELL=200
  const cells=new Map<string,{material:T.Material,p:number[],uv:number[]}>()
  function add(name:SurfaceName,{positions:p,uvs}:MeshData){
    const material=look.surface(name)
    // Map exports triangle soup. Keep whole triangles together across cell boundaries.
    for(let i=0;i<p.length;i+=9){
      const key=[material.id,Math.floor(p[i]/CELL+.5),Math.floor(p[i+2]/CELL+.5)].join('/')
      if(!cells.has(key)) cells.set(key,{material,p:[],uv:[]})
      const cell=cells.get(key)!
      for(let j=i;j<i+9;j++) cell.p.push(p[j])
      for(let j=i*2/3;j<i*2/3+6;j++) cell.uv.push(uvs[j])
    }
    if(name!=='marking'&&p.length) solid(name,p)
  }
  function solid(name:SurfaceName,p:ArrayLike<number>){
    const indices=Uint32Array.from({length:p.length/3},(_,i)=>i)
    grounds.set(world.createCollider(R.ColliderDesc.trimesh(Float32Array.from(p),indices,R.TriMeshFlags.FIX_INTERNAL_EDGES)).handle,name)
  }
  for(const [key,mesh] of Object.entries(map.surfaces)) add(key as SurfaceName,mesh)
  const shells=map.buildings.filter(b=>!replaced.includes(b.buildingId))
  for(const {geometry:{positions:p}} of shells)
    world.createCollider(R.ColliderDesc.trimesh(p,Uint32Array.from({length:p.length/3},(_,i)=>i),R.TriMeshFlags.FIX_INTERNAL_EDGES))
  parts.push(createBuildings(ctx,shells))
  for(const cell of cells.values()){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(cell.p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(cell.uv,2))
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,cell.material)
    mesh.receiveShadow=true
    scene.add(mesh)
  }
  const ground=new T.Mesh(new T.PlaneGeometry(800,800).rotateX(-Math.PI/2),look.surface('soil'))
  ground.position.y=-.025; ground.receiveShadow=true
  scene.add(ground)
  world.createCollider(R.ColliderDesc.cuboid(400,.5,400).setTranslation(0,-.525,0))
  for(const {object,colliders,ground} of parts){
    for(const [name,p] of Object.entries(ground??{})) solid(name as SurfaceName,p)
    scene.add(object)
    object.updateMatrixWorld(true)
    for(const box of colliders??[]){
      const p=new T.Vector3(...box.center).applyMatrix4(object.matrixWorld)
      const q=object.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),box.yaw??0))
      const half=new T.Vector3(...box.half).multiply(object.scale)
      world.createCollider(R.ColliderDesc.cuboid(...half.toArray()).setRotation(q).setTranslation(...p.toArray()))
    }
  }
  const moving:R.Collider[]=[]
  /** Scooters and the player: things that stand on the ground and are not ground. */
  const loose=new Set<number>()
  const isGround=(c:R.Collider)=>!loose.has(c.handle)
  const ray=new R.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0})
  const floor:Floor=(x,from,z)=>{
    ray.origin={x,y:from,z}
    const hit=world.castRay(ray,2,true,undefined,undefined,undefined,undefined,isGround)
    if(!hit) return null
    const y=from-hit.timeOfImpact,name=grounds.get(hit.collider.handle)
    // The shop paving is drawn by the street, not the map, so it has no ground of its own to stand on.
    if(!name&&inRing(x,z,apron)) return {y:Math.max(y,PAVEMENT),name:'footpath'}
    return {y,name:name??'soil'}
  }
  /** Keeps solid boxes on things that drive. Same list, same order, every frame. */
  function follow(solids:readonly Collider[]){
    solids.forEach(({center:[x,y,z],half,yaw=0},i)=>{
      if(!moving[i]) loose.add((moving[i]=world.createCollider(R.ColliderDesc.cuboid(...half))).handle)
      moving[i].setTranslation({x,y,z})
      moving[i].setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
    })
    world.step()
  }
  return {world,floor,loose,follow}
}
