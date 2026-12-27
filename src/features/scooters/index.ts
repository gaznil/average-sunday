// Scooters parked in rows: the nearest ones detailed, all others cheap. Two drawings, whatever their number.
import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Feature} from '../../core/feature'
import {NOT_MIRRORED} from '../../look/light'
import {rows} from '../../world/street/fleet'
import {scooterParts} from '../../world/street/vehicles'
import {dress,OWN} from '../../world/traffic'

const NEAR=8,RANGE=15

export default {start({scene,camera,traffic}){
  const make=(lite:boolean,count:number)=>{
    const g=mergeGeometries([...scooterParts(lite)].map(([name,part])=>dress(name,part,name==='paint'?OWN:1)))
    const own=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
    g.setAttribute('own',own)
    const mesh=new T.InstancedMesh(g,traffic.coat,count)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    mesh.name=lite?'Rows of scooters, far':'Rows of scooters, near'
    scene.add(mesh)
    let n=0
    return {mesh,begin(){n=0},put({at,colour}:(typeof rows)[number]){
      mesh.setMatrixAt(n,at)
      if(typeof colour==='number') own.setXYZ(n,colour,colour,colour)
      else own.setXYZ(n,...colour)
      n++
    },end(){mesh.count=n;mesh.instanceMatrix.needsUpdate=own.needsUpdate=true}}
  }
  const far=make(true,rows.length),near=make(false,NEAR)
  near.mesh.layers.set(NOT_MIRRORED)
  const list=rows.map(row=>({row,x:row.at.elements[12],z:row.at.elements[14],range:0}))
  const was=new T.Vector3(Infinity)
  function sort(){
    was.copy(camera.position)
    for(const s of list) s.range=Math.hypot(s.x-was.x,s.z-was.z)
    list.sort((a,b)=>a.range-b.range)
    near.begin();far.begin()
    list.forEach((s,i)=>(i<NEAR&&s.range<RANGE?near:far).put(s.row))
    near.end();far.end()
  }
  sort()
  return {update(){if(camera.position.distanceToSquared(was)>.5) sort()},read:()=>({near:near.mesh.count,far:far.mesh.count})}
}} satisfies Feature
