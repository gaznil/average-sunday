import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { PerspectiveCamera, Texture } from 'three/webgpu'
import { boards, BUS_HOLD, flipAngle, FLIP_STEP, SLATS } from '../../src/features/hoardings/boards.ts'
import { inBuilding, surfaceAt } from '../../src/world/street/geo.ts'
import { makeHoardings } from '../../src/features/hoardings/geometry.ts'
import atlas from '../../src/features/hoardings/atlas.json' with { type: 'json' }

const bytes = statSync(new URL('../../src/features/hoardings/atlas.webp', import.meta.url)).size
assert(bytes < 2_500_000)
assert.equal(Object.keys(atlas.rects).length, 16)
for (const [x, y, w, h] of Object.values(atlas.rects)) {
  assert(x >= 8 && y >= 8 && x + w + 8 <= atlas.width && y + h + 8 <= atlas.height)
  assert(w <= 1024)
}
assert(boards.length >= 8)
const scene = makeHoardings(new Texture(), true)
for (const { center: [x, , z] } of scene.colliders) {
  assert(surfaceAt(x, z) !== 'asphalt' && !inBuilding(x, z), 'Ground support in a road or building')
}
const camera = new PerspectiveCamera(50, 16 / 9, 0.05, 420)
function face(name) {
  const b = boards.find(board => board.art === name)
  camera.position.set(b.x + Math.sin(b.yaw) * 20, 2, b.z + Math.cos(b.yaw) * 20)
  camera.lookAt(b.x, b.y, b.z)
}

let triangles = 0
assert.equal(scene.object.children.length, 3)
for (const mesh of scene.object.children) {
  for (const a of Object.values(mesh.geometry.attributes)) assert(a.array.every(Number.isFinite), mesh.name)
  triangles += mesh.geometry.getAttribute('position').count / 3
}
face('bus1')
for (const [time, bus] of [[0, 'bus1'], [BUS_HOLD, 'bus2'], [BUS_HOLD * 2, 'bus3'], [BUS_HOLD * 3, 'bus1']]) {
  scene.update(camera, time)
  assert.equal(scene.read().led, bus)
}
face('mundu')
scene.update(camera, 4.55)
const staggered = scene.read().angles
assert(staggered[0] > staggered.at(-1))
const slats = scene.object.children[2].geometry.getAttribute('position')
const turned = slats.array.slice()
for (const step of [1, 2, 3]) {
  scene.update(camera, step * 6 + 0.1)
  assert(scene.read().angles.every(angle => Math.abs(angle - (step % 3) * FLIP_STEP) < 0.000001))
}
assert(turned.some((value, i) => value !== slats.array[i]))
assert.equal(slats.count / SLATS, 24)
// Adjacent prisms must clear each other throughout the staggered rotation.
const radius = 0.93 / Math.sqrt(3)
for (let time = 4.15; time < 5.75; time += 0.01) {
  const extent = i => [0, 1, 2].map(k => Math.sin(flipAngle(time, i) + Math.PI + k * FLIP_STEP) * radius)
  for (let i = 0; i < SLATS - 1; i++) assert(Math.max(...extent(i)) - Math.min(...extent(i + 1)) < 1)
}
face('tea')
scene.update(camera, 4)
assert.equal(scene.read().tea, 4)
camera.lookAt(100, 55, -300)
scene.update(camera, 5)
assert(!scene.read().visible.tea)
assert.equal(scene.read().tea, 4)
face('tea')
scene.update(camera, 6, true)
assert.equal(scene.read().tea, 0)
console.log(boards.length, 'boards, 3 meshes,', triangles, 'triangles,', bytes, 'atlas bytes. Motion and culling pass.')

