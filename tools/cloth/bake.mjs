// node tools/cloth/bake.mjs <folder>: the draped scenes become src/features/milma/mundu.json.
import {readFile, writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {world} from './body.mjs'
import {variants, frameOf} from './frame.mjs'
import {standIn} from './fit.mjs'

const from = resolve(process.argv[2] ?? 'captures/cloth')
const to = new URL('../../src/features/milma/mundu.json', import.meta.url)
const w = await world()
const {T} = w
const {STEP} = await w.get('/src/features/milma/mundu.ts')
const sizes = {near: [42, 17], far: [20, 8]}
const START = 1 - .4 / Math.PI // the covered end stops a little inside the overlap
const out = {}

for (const [name, v] of Object.entries(variants)) {
  const sim = JSON.parse(await readFile(resolve(from, name + '.out.json'), 'utf8'))
  const scene = JSON.parse(await readFile(resolve(from, name + '.json'), 'utf8'))
  const {cols, rows} = sim, n = cols + 1
  const grid = sim.verts.map(p => new T.Vector3(...p))
  const at = (r, c) => grid[T.MathUtils.clamp(r, 0, rows) * n + T.MathUtils.clamp(c, 0, cols)]

  // Shade from the shape: the bottom of a fold sees less sky than its ridge.
  const light = grid.map((p, i) => {
    const r = Math.floor(i / n), c = i % n
    const normal = at(r + 1, c).clone().sub(at(r - 1, c)).cross(at(r, c + 1).clone().sub(at(r, c - 1))).normalize()
    let hollow = 0
    for (const d of [2, 4]) {
      const mean = at(r, c - d).clone().add(at(r, c + d)).multiplyScalar(.5)
      hollow += mean.sub(p).dot(normal) / d
    }
    const under = c / cols < 1 / 3 ? .9 : 1
    return T.MathUtils.clamp(.93 - hollow * 75 - (1 - T.MathUtils.smoothstep(r / rows, 0, .12)) * .1, .58, 1) * under
  })
  const sample = (values, u, t, mix) => {
    const x = u * cols, y = t * rows, c = Math.min(cols - 1, Math.floor(x)), r = Math.min(rows - 1, Math.floor(y))
    const k = r * n + c
    return mix(mix(values[k], values[k + 1], x - c), mix(values[k + n], values[k + n + 1], x - c), y - r)
  }

  const {actor} = w.patron(v.patron)
  const posed = w.pose.posePatron(actor, v.patron, () => undefined)
  const frame = frameOf(T, posed)
  const scale = posed.root.scale.x
  const pelvis = frame.into(posed.bone('Pelvis').getWorldPosition(new T.Vector3()))
  const inverse = actor.skeleton.boneInverses[actor.skeleton.bones.findIndex(b => b.name === 'Bip01_Pelvis')]
  const legs = await standIn(w, v.patron, scene)

  out[name] = {pelvis: +new T.Vector3().setFromMatrixPosition(inverse.clone().invert()).y.toFixed(4)}
  for (const [detail, [c, r]] of Object.entries(sizes)) {
    const points = [], shades = []
    for (let row = 0; row <= r; row++) for (let col = 0; col <= c; col++) {
      const u = START + (1 - START) * col / c, t = row / r
      points.push(sample(grid, u, t, (a, b, k) => a.clone().lerp(b, k)))
      shades.push(sample(light, u, t, T.MathUtils.lerp))
    }
    const moved = legs.cover(points, c, r)
    const steps = new Int16Array(points.length * 3)
    points.forEach((p, i) => p.clone().sub(pelvis).divideScalar(scale * STEP).toArray().forEach((x, k) => steps[i * 3 + k] = Math.round(x)))
    out[name][detail] = {cols: c, rows: r, p: Buffer.from(steps.buffer).toString('base64'),
      s: Buffer.from(shades.map(x => Math.round(x * 255))).toString('base64')}
    console.log(name, detail, 'pushed out', moved.count, 'by at most', (moved.most * 100).toFixed(1), 'cm')
  }
}
await writeFile(to, JSON.stringify(out) + '\n')
console.log('mundu.json', (JSON.stringify(out).length / 1024).toFixed(1), 'KB')
await w.close()
