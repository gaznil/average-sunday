// The body a patron wears, in his own pose: what the cloth is draped over and checked against.
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {load} from './load.mjs'

export async function world() {
  const x = await load()
  const {T} = x
  const pose = await x.get('/src/features/milma/pose.ts')
  const {groundAt} = await x.get('/src/world/street/geo.ts')
  const {bodies} = await x.get('/src/people/routines.ts')
  const raw = new Map()
  async function body(name) {
    if (raw.has(name)) return raw.get(name)
    const file = await readFile(resolve(x.folder, name + '.mid.glb'))
    const gltf = await x.loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
    gltf.scene.updateMatrixWorld(true)
    const verts = [], faces = [], point = new T.Vector3()
    gltf.scene.traverse(o => {
      if (!o.isSkinnedMesh || !o.material.name.endsWith('_body')) return
      const start = verts.length, g = o.geometry, joints = g.attributes.skinIndex, weights = g.attributes.skinWeight
      for (let i = 0; i < joints.count; i++) {
        const influence = []
        let arm = 0
        for (let j = 0; j < 4; j++) {
          const bone = o.skeleton.bones[joints.getComponent(i, j)].name, w = weights.getComponent(i, j)
          if (w) influence.push([bone, w])
          if (/UpperArm|Forearm|Hand|Finger/.test(bone)) arm += w
        }
        o.getVertexPosition(i, point)
        verts.push({p: point.clone(), influence, arm})
      }
      for (let i = 0; i < g.index.count; i += 3)
        faces.push([0, 1, 2].map(j => start + g.index.getX(i + j)))
    })
    const out = {verts, faces}
    raw.set(name, out)
    return out
  }
  function patron(i) {
    const p = pose.patrons[i]
    const person = x.routines.find(q => !q.routine.child && !q.routine.prop && q.routine.body === p.body)
    return {p, actor: x.models.make(person), name: bodies[p.body]}
  }
  /** Skin matrices of a posed skeleton, by bone name. */
  const skin = (actor, bones) => new Map(bones.map((b, i) => [b.name, b.matrixWorld.clone().multiply(actor.skeleton.boneInverses[i])]))
  function skinned(vertex, matrices) {
    const out = new T.Vector3(), part = new T.Vector3()
    for (const [bone, w] of vertex.influence) out.addScaledVector(part.copy(vertex.p).applyMatrix4(matrices.get(bone)), w)
    return out
  }
  return {...x, pose, groundAt, body, patron, skin, skinned}
}
