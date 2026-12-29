// Phones only: shapes that stand still lie twice in memory, once for the script and once on the graphics chip.
// Once the chip has them the script's copy is given back.
import {BufferAttribute,StaticDrawUsage,type InstancedMesh,type Mesh,type Scene,type WebGPURenderer} from 'three/webgpu'

export function slim(scene:Scene,renderer:WebGPURenderer){
  const backend=renderer.backend as unknown as {isWebGPUBackend?:boolean;has(key:object):boolean;get(key:object):{buffer?:unknown}}
  if(!backend.isWebGPUBackend) return 0
  // A shape somebody rewrites, cuts or measures keeps its numbers: people, the player, and all that says it changes.
  const uses=new Map<BufferAttribute,boolean>()
  scene.traverse(o=>{
    const mesh=o as Mesh
    if(!mesh.isMesh) return
    const still=!(mesh as unknown as {isSkinnedMesh?:boolean}).isSkinnedMesh&&mesh.geometry.boundingSphere!==null
    for(const a of [...Object.values(mesh.geometry.attributes),mesh.geometry.index] as (BufferAttribute|null)[]) if(a)
      uses.set(a,(uses.get(a)??true)&&still&&a.version===0&&(a as {isInterleavedBufferAttribute?:boolean}).isInterleavedBufferAttribute!==true&&a.usage===StaticDrawUsage)
    const many=mesh as InstancedMesh
    if(many.isInstancedMesh) uses.set(many.instanceMatrix,false)
  })
  let freed=0
  for(const [a,free] of uses) if(free&&a.array.byteLength>4096&&backend.has(a)&&backend.get(a).buffer){
    freed+=a.array.byteLength
    // Same kind, no content. `count` stays, and nobody asks for the numbers again as long as the version stays.
    a.array=new (a.array.constructor as Float32ArrayConstructor)(0)
  }
  return freed
}
