// node tools/cloth/export.mjs <folder>: one scene file per variant for tools/cloth/drape.py.
import {mkdir, writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {world} from './body.mjs'
import {variants, frameOf} from './frame.mjs'

const out = resolve(process.argv[2] ?? 'captures/cloth')
await mkdir(out, {recursive: true})
const w = await world()
const {T} = w
const COLS = 96, TURN = Math.PI * 3
const booth = await w.get('/src/features/milma/booth.ts')

for (const [name, v] of Object.entries(variants)) {
  const {actor, name: bodyName} = w.patron(v.patron)
  const posed = w.pose.posePatron(actor, v.patron, () => undefined)
  const raw = await w.body(bodyName)
  const frame = frameOf(T, posed, actor)
  const local = point => frame.into(point)
  const sitting = name.startsWith('sit')
  const scale = posed.root.scale.x

  const matrices = w.skin(actor, posed.bones)
  // Legs, hips and belly only: hanging arms would snag the cloth.
  const bind = raw.verts
  const pelvisBind = new T.Vector3().setFromMatrixPosition(actor.skeleton.boneInverses[actor.skeleton.bones.findIndex(b => b.name === 'Bip01_Pelvis')].clone().invert())
  const waist = pelvisBind.y + .102
  const keep = raw.faces.filter(f => f.every(i => bind[i].arm < .3 && bind[i].p.y < waist + .03))
  const used = [...new Set(keep.flat())], index = new Map(used.map((i, k) => [i, k]))
  const collide = used.map(i => local(w.skinned(bind[i], matrices)).toArray())
  const faces = keep.map(f => f.map(i => index.get(i)))

  // The waist ring, measured once on the straight body and carried by the pelvis.
  const radii = new Array(64).fill(0)
  // A level cut through the trunk at the waist, so that sparse bodies still give a whole ring.
  const ring = []
  for (const f of raw.faces) for (let e = 0; e < 3; e++) {
    const p = bind[f[e]], q = bind[f[(e + 1) % 3]]
    if (p.arm > .2 || q.arm > .2 || (p.p.y < waist) === (q.p.y < waist)) continue
    ring.push(p.p.clone().lerp(q.p, (waist - p.p.y) / (q.p.y - p.p.y)))
  }
  const span = k => [Math.min(...ring.map(q => q[k])), Math.max(...ring.map(q => q[k]))]
  const xr = span('x'), zr = span('z')
  const centre = [(xr[0] + xr[1]) / 2, (zr[0] + zr[1]) / 2]
  for (const q of ring) {
    const dx = q.x - centre[0], dz = q.z - centre[1]
    const k = Math.round((Math.atan2(dx, dz) / Math.PI / 2 + 1) * 64) % 64
    radii[k] = Math.max(radii[k], Math.hypot(dx, dz))
  }
  for (let k = 0; k < 64; k++) if (!radii[k]) {
    let a = 1, b = 1
    while (!radii[(k - a + 64) % 64]) a++
    while (!radii[(k + b) % 64]) b++
    radii[k] = (radii[(k - a + 64) % 64] * b + radii[(k + b) % 64] * a) / (a + b)
  }
  for (let pass = 0; pass < 3; pass++) {
    const old = [...radii]
    for (let k = 0; k < 64; k++) {
      radii[k] = Math.max(old[k], [-2, -1, 0, 1, 2].reduce((sum, d) => sum + old[(k + d + 64) % 64] / 5, 0))
    }
  }
  const radius = a => {
    const t = (a / Math.PI / 2 + 2) * 64 % 64, k = Math.floor(t)
    return T.MathUtils.lerp(radii[k], radii[(k + 1) % 64], t - k)
  }
  const ringAt = (theta, y, grow, m) => {
    const a = theta - Math.PI / 2, r = radius(a) + grow
    return local(new T.Vector3(centre[0] + Math.sin(a) * r, y, centre[1] + Math.cos(a) * r).applyMatrix4(m.get('Bip01_Pelvis')))
  }
  const layer = theta => .006 + .019 * theta / TURN
  const top = Array.from({length: COLS + 1}, (_, j) => ringAt(j / COLS * TURN, waist, layer(j / COLS * TURN), matrices))

  // The way the cloth falls: down from the waist, and for a seated man along the thighs and down the shins.
  const at = bone => {
    const k = actor.skeleton.bones.findIndex(b => b.name === bone)
    return local(new T.Vector3().setFromMatrixPosition(actor.skeleton.boneInverses[k].clone().invert()).applyMatrix4(matrices.get(bone)))
  }
  const middle = (a, b) => at(a).add(at(b)).multiplyScalar(.5)
  const hip = middle('Bip01_L_Thigh', 'Bip01_R_Thigh'), knee = middle('Bip01_L_Calf', 'Bip01_R_Calf'), ankle = middle('Bip01_L_Foot', 'Bip01_R_Foot')
  const waistAt = top.reduce((c, q) => c.addScaledVector(q, 1 / top.length), new T.Vector3())
  const corners = sitting ? [waistAt, new T.Vector3(0, hip.y + .02, hip.z), new T.Vector3(0, knee.y, knee.z), new T.Vector3(0, ankle.y, ankle.z)]
    : [waistAt, new T.Vector3(waistAt.x, ankle.y, waistAt.z)]
  corners[0] = new T.Vector3(0, waistAt.y, sitting ? hip.z : waistAt.z)
  const line = new T.CurvePath()
  const round = .09
  let pen = corners[0]
  for (let i = 1; i < corners.length; i++) {
    const end = corners[i], next = corners[i + 1]
    const way = end.clone().sub(pen), reach = way.length()
    if (!next) {
      line.add(new T.LineCurve3(pen, end))
      break
    }
    const enter = end.clone().addScaledVector(way.normalize(), -Math.min(round, reach * .8))
    const leave = end.clone().lerp(next, Math.min(.5, round / next.distanceTo(end)))
    line.add(new T.LineCurve3(pen, enter))
    line.add(new T.QuadraticBezierCurve3(enter, end, leave))
    pen = leave
  }
  const whole = line.getLength()
  const toKnee = sitting ? corners[0].distanceTo(corners[1]) + corners[1].distanceTo(corners[2]) - .04 : waistAt.y - knee.y
  const length = v.length === 'full' ? whole - .01 : toKnee + v.length
  const rows = Math.round(length / .021)

  // How wide the man is along that way.
  const samples = 200
  const path = Array.from({length: samples + 1}, (_, k) => {
    const u = k / samples, p = line.getPointAt(u), t = line.getTangentAt(u)
    return {p, t, front: new T.Vector3(0, t.z, -t.y).normalize(), box: null}
  })
  const body = collide.map(q => new T.Vector3(...q))
  for (const q of body) {
    let best = 0, near = Infinity
    path.forEach((s, k) => {
      const d = s.p.distanceToSquared(q)
      if (d < near) {
        near = d
        best = k
      }
    })
    const reach = Math.round(.05 / whole * samples)
    for (let k = Math.max(0, best - reach); k <= Math.min(samples, best + reach); k++) {
      const s = path[k], away = q.clone().sub(s.p)
      const x = away.x, z = away.dot(s.front)
      s.box ??= [x, x, z, z]
      s.box = [Math.min(s.box[0], x), Math.max(s.box[1], x), Math.min(s.box[2], z), Math.max(s.box[3], z)]
    }
  }
  path.forEach((s, k) => s.box ??= path.slice(0, k).reverse().find(o => o.box)?.box ?? path.find(o => o.box).box)
  const reach = Math.round(.07 / whole * samples)
  const wide = path.map((_, k) => {
    const near = path.slice(Math.max(0, k - reach), k + reach + 1).map(s => s.box)
    const mean = i => near.reduce((sum, b) => sum + b[i], 0) / near.length
    const [x0, x1, z0, z1] = [mean(0), mean(1), mean(2), mean(3)]
    return {x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2 + .026, hz: (z1 - z0) / 2 + .026}
  })
  const benchTop = sitting ? booth.benches[w.pose.patrons[v.patron].sit].y : 0
  let seat = null, bench = null
  if (sitting) {
    const slab = booth.benches[w.pose.patrons[v.patron].sit]
    const box = []
    for (const dy of [.33, .425]) for (const [dx, dz] of [[-.775, -.19], [.775, -.19], [.775, .19], [-.775, .19]])
      box.push(local(booth.pointAt(slab.x + dx, benchTop + dy, slab.z + dz)))
    bench = box.map(q => q.toArray())
    seat = {y: box[4].y, front: Math.max(...box.map(q => q.z))}
  }
  // Pleats: what a wrapped sheet keeps from being folded and tied, so it hangs in folds and not as a pipe.
  const pleat = (theta, k) => k * (.007 * Math.sin(theta * 9) + .004 * Math.sin(theta * 17 + 1.3))
  const cloth = [], rest = []
  for (let row = 0; row <= rows; row++) {
    const d = row / rows * length, k = T.MathUtils.smoothstep(d, 0, .13)
    const u = Math.min(1, d / whole), i = Math.round(u * samples), s = path[i], wrap = wide[i]
    for (let j = 0; j <= COLS; j++) {
      const theta = j / COLS * TURN, a = theta - Math.PI / 2, grow = layer(theta) + pleat(theta, k)
      const on = s.p.clone()
      on.x += wrap.x + Math.sin(a) * (wrap.hx + grow)
      on.addScaledVector(s.front, wrap.z + Math.cos(a) * (wrap.hz + grow))
      const tight = top[j].clone().addScaledVector(s.t, d)
      const q = tight.lerp(on, k)
      if (seat && q.z < seat.front + .01) q.y = Math.max(q.y, seat.y + .004 + .009 * theta / TURN)
      q.y = Math.max(q.y, .004)
      cloth.push(q.toArray())
      // The flat sheet, rolled straight, as the lengths the cloth wants to keep.
      const hips = wide[Math.round(samples * Math.min(1, .2 / whole))]
      const straight = new T.Vector3(Math.sin(a) * (T.MathUtils.lerp(radius(a), hips.hx, k) + grow), -d,
        Math.cos(a) * (T.MathUtils.lerp(radius(a), hips.hx * .78, k) + grow))
      rest.push(straight.toArray())
    }
  }
  await writeFile(resolve(out, name + '.json'), JSON.stringify({cols: COLS, rows, cloth, rest: sitting ? rest : null, collide, faces, bench}))
  console.log(name, bodyName, 'length', length.toFixed(2), 'rows', rows, 'body', faces.length, 'way', whole.toFixed(2), 'ring', Math.min(...radii).toFixed(3), Math.max(...radii).toFixed(3))
}
await w.close()
