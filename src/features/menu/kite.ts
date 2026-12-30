// A paper kite on a string: two halves of paper on two sticks, with a cloth tail that hangs in the wind. The own one follows the
// finger or the mouse a little; those of friends stand further off.
import * as T from 'three/webgpu'
import {attribute, cameraPosition, dot, normalize, normalWorld, positionLocal, positionWorld, pow, saturate, smoothstep, uniform, vec4, mix} from 'three/tsl'
import type {Hill} from './hill'

// deno-lint-ignore no-explicit-any
type Node = any
const TAIL = 18, LINE = 26, W = .56, UP = .44, DOWN = .62

/** A flat strip along a row of points, turned to the eye. */
function ribbon(points: number, material: T.Material) {
  const g = new T.BufferGeometry(), pos = new T.BufferAttribute(new Float32Array(points * 6), 3), along = new Float32Array(points * 2), index: number[] = []
  pos.setUsage(T.DynamicDrawUsage)
  for (let i = 0; i < points; i++) { along[i * 2] = along[i * 2 + 1] = i / (points - 1); if (i < points - 1) { const a = i * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) } }
  g.setAttribute('position', pos); g.setAttribute('along', new T.BufferAttribute(along, 1)); g.setIndex(index)
  const mesh = new T.Mesh(g, material), way = new T.Vector3(), eye = new T.Vector3(), side = new T.Vector3()
  mesh.frustumCulled = false
  return {mesh, draw(row: readonly T.Vector3[], camera: T.Vector3, wide: (i: number, far: number) => number) {
    for (let i = 0; i < points; i++) {
      const a = row[Math.max(0, i - 1)], b = row[Math.min(points - 1, i + 1)], p = row[i]
      eye.subVectors(p, camera)
      side.crossVectors(way.subVectors(b, a), eye).normalize().multiplyScalar(wide(i, eye.length()))
      pos.setXYZ(i * 2, p.x - side.x, p.y - side.y, p.z - side.z); pos.setXYZ(i * 2 + 1, p.x + side.x, p.y + side.y, p.z + side.z)
    }
    pos.needsUpdate = true
  }}
}

export function createKite(hill: Hill, {paper, cross, tail: cloth, size = 1, seed = 0, close = false}: {paper: string, cross: string, tail: string, size?: number, seed?: number, close?: boolean}) {
  const group = new T.Group(), show = uniform(1) as Node, {uniforms: u} = hill
  // ---- Paper: bowed back at the side corners, so that light and shadow meet in the middle.
  const g = new T.BufferGeometry(), pos: number[] = [], index: number[] = [], N = 8
  const corner: [number, number, number][] = [[0, UP, 0], [W, 0, -.13], [0, -DOWN, 0], [-W, 0, -.13]]
  for (let q = 0; q < 4; q++) {
    const [ax, ay, az] = corner[q], [bx, by, bz] = corner[(q + 1) % 4], from = pos.length / 3
    for (let i = 0; i <= N; i++) for (let k = 0; k <= N - i; k++) {
      const s = i / N, t = k / N, belly = s * t * .34
      pos.push(ax * s + bx * t, ay * s + by * t, az * s + bz * t - belly)
    }
    const at = (i: number, k: number) => from + i * (N + 1) - i * (i - 1) / 2 + k
    for (let i = 0; i < N; i++) for (let k = 0; k < N - i; k++) { index.push(at(i, k), at(i + 1, k), at(i, k + 1)); if (k < N - i - 1) index.push(at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)) }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals()
  const c1 = uniform(new T.Color(paper)) as Node, c2 = uniform(new T.Color(cross)) as Node
  const m = new T.MeshBasicNodeMaterial({side: T.DoubleSide, transparent: true})
  {
    const p: Node = positionLocal, n: Node = normalWorld, view: Node = normalize((positionWorld as Node).sub(cameraPosition))
    // A sun cut out of the second colour, as on the title; the sticks show through the paper as darker lines.
    const r: Node = p.xy.sub(vec4(0, -.02, 0, 0).xy).length(), eye: Node = smoothstep(.172, .165, r)
    const base: Node = mix(c1, c2, eye.max(smoothstep(-.4, -.404, p.y)))
    const stick: Node = smoothstep(.0135, .008, p.x.abs()).max(smoothstep(.0135, .008, p.y.add(p.x.mul(p.x).mul(.14)).abs()))
    const face: Node = dot(n, u.to), front: Node = saturate(face.abs().mul(.75).add(.3)), through: Node = pow(saturate(dot(view, u.to)), 1.5).mul(.7)
    const lit: Node = base.mul(front.mul(.72).add(.22)).add(base.mul(u.sun).mul(through).mul(u.power))
    m.colorNode = vec4(close ? lit.mul(stick.mul(-.62).add(1)) : hill.air(lit.mul(stick.mul(-.62).add(1))), 1)
    m.opacityNode = show
  }
  const sheet = new T.Mesh(g, m)
  sheet.scale.setScalar(size); sheet.frustumCulled = false; sheet.renderOrder = 3
  // ---- Tail and string.
  const clothMat = new T.MeshBasicNodeMaterial({side: T.DoubleSide, transparent: true}), c3 = uniform(new T.Color(cloth)) as Node, a: Node = attribute('along', 'float')
  {
    const band: Node = smoothstep(.46, .54, a.mul(6).fract()), view: Node = normalize((positionWorld as Node).sub(cameraPosition))
    const c: Node = mix(c3, c1, band)
    clothMat.colorNode = vec4((close ? (n: Node) => n : hill.air)(c.mul(.7).add(c.mul(u.sun).mul(pow(saturate(dot(view, u.to)), 2)).mul(u.power).mul(.9))), 1)
    clothMat.opacityNode = show
  }
  const lineMat = new T.MeshBasicNodeMaterial({side: T.DoubleSide, transparent: true})
  lineMat.colorNode = vec4(hill.air(mix(u.cloudLight, u.glow, .35).mul(.8)), 1)
  lineMat.opacityNode = show.mul(smoothstep(1, .55, a).mul(.5).add(.38))
  const tail = ribbon(TAIL, clothMat), string = ribbon(LINE, lineMat)
  tail.mesh.renderOrder = 3; string.mesh.renderOrder = 4
  group.add(sheet, tail.mesh, string.mesh)
  hill.scene.add(group)

  const at = new T.Vector3(), speed = new T.Vector3(), want = new T.Vector3(), pull = new T.Vector3()
  const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), basis = new T.Matrix4(), spin = new T.Quaternion(), bank = new T.Quaternion(), forth = new T.Vector3(0, 0, 1)
  const row = Array.from({length: TAIL}, () => new T.Vector3()), was = Array.from({length: TAIL}, () => new T.Vector3()), line = Array.from({length: LINE}, () => new T.Vector3())
  let clock = seed * 13.7, placed = false, roll = 0
  return {
    group, at,
    set shown(k: number) { show.value = k; group.visible = k > .004 },
    update(dt: number, goal: T.Vector3, hand: T.Vector3, camera: T.Vector3) {
      const w = hill.wind; clock += dt
      // It is never quite still: slow figures of eight, quick shivers in the gusts.
      want.copy(goal).add(pull.set(Math.sin(clock * .53 + seed) * .55 + Math.sin(clock * 1.31) * .16, Math.sin(clock * 1.06 + seed * 2) * .3 + Math.sin(clock * 2.3) * .06, Math.sin(clock * .37) * .3).multiplyScalar(.45 + w * .45))
      if (!placed) { at.copy(want); speed.set(0, 0, 0) }
      for (let left = Math.min(dt, .1); left > 1e-5; left -= .008) {
        const h = Math.min(left, .008)
        speed.addScaledVector(pull.subVectors(want, at), 7.5 * h).multiplyScalar(Math.exp(-3.1 * h)); at.addScaledVector(speed, h)
      }
      Z.subVectors(hand, at).normalize(); Z.y -= .1; Z.normalize()
      X.crossVectors(Y.set(0, 1, 0), Z).normalize(); Y.crossVectors(Z, X)
      const across = speed.dot(X)
      roll = T.MathUtils.damp(roll, T.MathUtils.clamp(-across * .34, -.95, .95) + Math.sin(clock * 1.7 + seed) * .1 * w, 5, dt)
      spin.setFromRotationMatrix(basis.makeBasis(X, Y, Z)).multiply(bank.setFromAxisAngle(forth, roll))
      sheet.position.copy(at); sheet.quaternion.copy(spin)
      // Tail: a chain with the wind in it.
      const gap = .135 * size, foot = pull.set(0, -DOWN * size, 0).applyQuaternion(spin).add(at)
      if (!placed) { row.forEach((p, i) => { p.set(foot.x + i * gap * .45, foot.y - i * gap * .8, foot.z - i * gap * .3); was[i].copy(p) }); placed = true }
      const h = Math.min(dt, .034)
      for (let i = 1; i < TAIL; i++) {
        const p = row[i], q = was[i], vx = (p.x - q.x) * .94, vy = (p.y - q.y) * .94, vz = (p.z - q.z) * .94, k = i / TAIL
        q.copy(p)
        p.x += vx + (hill.along.x * 3.4 * w + Math.sin(clock * 5.1 - i * .62) * 3.2 * k) * h * h * 1.6
        p.y += vy + (-3.1 + Math.cos(clock * 4.3 - i * .7) * 2.6 * k * w) * h * h * 1.6
        p.z += vz + (hill.along.y * 3.4 * w + Math.sin(clock * 3.7 - i * .5 + 2) * 2 * k) * h * h * 1.6
      }
      for (let pass = 0; pass < 5; pass++) {
        row[0].copy(foot)
        for (let i = 1; i < TAIL; i++) { const a = row[i - 1], b = row[i], d = b.distanceTo(a) || 1e-4, f = (d - gap) / d; if (i === 1) b.lerp(a, f); else { X.subVectors(b, a).multiplyScalar(f * .5); a.add(X); b.sub(X) } }
      }
      row[0].copy(foot)
      tail.draw(row, camera, i => (.036 - .016 * i / TAIL) * size)
      // String: hangs a little, less in strong wind.
      const sag = hand.distanceTo(at) * (.075 - Math.min(.05, w * .03))
      line.forEach((p, i) => { const t = i / (LINE - 1); p.lerpVectors(hand, at, t); p.y -= 4 * sag * t * (1 - t) })
      string.draw(line, camera, (_, far) => Math.max(.0011, far * .00062))
    },
    dispose() { group.removeFromParent() },
  }
}
export type Kite = ReturnType<typeof createKite>
