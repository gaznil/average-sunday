// node tools/cloth/check.mjs: offline. Every patron's mundu is built as the game builds it, skinned in his pose,
// and no thigh, knee or calf may stick through it. Also the triangle and file limits.
import {statSync} from 'node:fs'
import assert from 'node:assert/strict'
import {world} from './body.mjs'
import {standIn} from './fit.mjs'
import {variants} from './frame.mjs'

const w = await world()
const {T} = w
const tailoring = await w.get('/src/features/milma/tailoring.ts')
const {mundu} = await w.get('/src/features/milma/mundu.ts')
const limits = {near: 1800, far: 450}
const failures = []

for (const name of Object.keys(variants)) for (const detail of ['near', 'far']) {
  const triangles = mundu(name, detail, 'white').geometry.index.count / 3
  if (triangles > limits[detail]) failures.push(`${name} ${detail}: ${triangles} triangles`)
  console.log(name.padEnd(12), detail.padEnd(5), triangles, 'triangles')
}
const wearers = w.pose.patrons.map((p, i) => ({...p, i}))
for (const {i, id, cloth, dye, sit} of wearers) for (const detail of ['near', 'far']) {
  const legs = await standIn(w, i)
  const {posed, actor, matrices, frame} = legs
  const geometry = tailoring.wrap(posed.root, posed.bones, actor.skeleton.boneInverses, cloth, dye, detail, sit >= 0)
  const p = geometry.attributes.position, ids = geometry.attributes.skinIndex, share = geometry.attributes.skinWeight
  const points = Array.from({length: p.count}, (_, v) => {
    const out = new T.Vector3(), part = new T.Vector3()
    for (let j = 0; j < 4; j++) if (share.getComponent(v, j))
      out.addScaledVector(part.fromBufferAttribute(p, v).applyMatrix4(matrices[ids.getComponent(v, j)]), share.getComponent(v, j))
    return frame.into(out)
  })
  assert.ok(points.every(q => Number.isFinite(q.x + q.y + q.z)), id + ': broken vertex')
  const faces = []
  for (let k = 0; k < geometry.index.count; k += 3) faces.push([0, 1, 2].map(j => geometry.index.getX(k + j)))
  let worst = 0
  const through = new Set()
  legs.crossings(points, faces, 0, (_f, short, _d, _hit, probe) => {
    worst = Math.max(worst, short)
    through.add(probe)
  })
  // The man seated in front of the seller reuses a shape draped on the same or another body.
  const low = Math.min(...points.map(q => q.y))
  console.log(id.padEnd(24), detail.padEnd(5), 'through', through.size, 'of', legs.probes.length, 'worst', (worst * 100).toFixed(1), 'cm, hem', (low * 100).toFixed(0), 'cm')
  if (through.size) failures.push(`${id} ${detail}: ${through.size} leg points outside, ${(worst * 100).toFixed(1)} cm`)
  if (low < -.02) failures.push(`${id} ${detail}: cloth ${(low * 100).toFixed(1)} cm under the pavement`)
}
const size = statSync(new URL('../../src/features/milma/mundu.json', import.meta.url)).size
console.log('mundu.json', (size / 1024).toFixed(1), 'KB')
if (size > 150 * 1024) failures.push('mundu.json over 150 KB')
await w.close()
if (failures.length) {
  console.error('FAIL\n' + failures.join('\n'))
  process.exit(1)
}
console.log('PASS')
