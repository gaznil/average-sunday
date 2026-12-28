import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {MeshoptSimplifier} from 'meshoptimizer/simplifier'
import {mundu, type Detail} from './mundu'
import type {Cloth, Dye} from './pose'

export const tailoringReady = MeshoptSimplifier.ready
const point = new T.Vector3()
const {smoothstep, lerp} = T.MathUtils

/** Rolled sleeves; and below the waist of a man in a mundu, nothing of the street body is left. */
export function trimBody(body: T.BufferGeometry, bones: readonly T.Bone[], wrapped: boolean) {
  const {position, normal, role, skinIndex, skinWeight, sewn} = body.attributes
  const forearms = ['L', 'R'].map(side => {
    const elbow = bones.find(b => b.name === 'Bip01_' + side + '_Forearm')!.getWorldPosition(new T.Vector3())
    const wrist = bones.find(b => b.name === 'Bip01_' + side + '_Hand')!.getWorldPosition(new T.Vector3())
    return {elbow, axis: wrist.sub(elbow)}
  })
  for (let v = 0; v < position.count; v++) {
    if (sewn.getX(v) !== 0 || role.getY(v) > .05) continue
    let arm = 0
    for (let j = 0; j < 4; j++) {
      const b = bones[skinIndex.getComponent(v, j)]
      if (/Forearm|Hand|Finger/.test(b.name)) arm += skinWeight.getComponent(v, j)
    }
    const sign = position.getX(v)
    const {elbow, axis} = forearms[(sign < 0) ? 1 : 0]
    point.fromBufferAttribute(position, v).sub(elbow)
    const t = point.dot(axis) / axis.lengthSq()
    if (arm < .36 || t < -.11) continue
    const bare = smoothstep(t, -.09, .09)
    role.setXYZ(v, 1 + bare, 0, 1 - bare)
    if (t > .79) continue
    const radial = point.clone().addScaledVector(axis, -t)
    const radius = lerp(radial.length(), .038 + .008 * Math.sin(Math.PI * t) - t * .015, bare)
    point.copy(elbow).addScaledVector(axis, t).add(radial.setLength(radius))
    position.setXYZ(v, point.x, point.y, point.z)
    if (bare > .7) {
      radial.normalize()
      normal.setXYZ(v, radial.x, radial.y, radial.z)
    }
  }
  if (wrapped) {
    const end = (body.userData.wrapStart as number | undefined) ?? position.count
    const waist = bones.find(b => b.name === 'Bip01_Pelvis')!.getWorldPosition(point).y + .035
    const hidden = (v: number) => {
      let arm = 0
      for (let j = 0; j < 4; j++)
        if (/Forearm|Hand|Finger/.test(bones[skinIndex.getComponent(v, j)].name)) arm += skinWeight.getComponent(v, j)
      return arm < .3 && position.getY(v) < waist
    }
    const old = body.index!, keep: number[] = []
    for (let i = 0; i < old.count; i += 3) {
      const face = [old.getX(i), old.getX(i + 1), old.getX(i + 2)]
      if (face.every(v => v < end && sewn.getX(v) === 0) && !face.every(hidden)) keep.push(...face)
    }
    body.setIndex(keep)
  }
  if (body.index!.count > 14250 && MeshoptSimplifier.supported) {
    const [indices] = MeshoptSimplifier.simplifyWithAttributes(
      Uint32Array.from(body.index!.array), position.array as Float32Array, 3,
      body.attributes.uv.array as Float32Array, 2, [.32, .32], null, 14250, .045, ['Permissive'],
    )
    body.setIndex(new T.Uint32BufferAttribute(indices, 1))
  }
}

function rigid(geometry: T.BufferGeometry, joint: number, colourAt: (v: number) => T.Color) {
  const n = geometry.attributes.position.count
  const ids = new Uint16Array(n * 4), weights = new Float32Array(n * 4), rgb = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    ids[i * 4] = joint
    weights[i * 4] = 1
    colourAt(i).toArray(rgb, i * 3)
  }
  geometry.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2).fill(.032), 2))
  geometry.setAttribute('skinIndex', new T.BufferAttribute(ids, 4))
  geometry.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
  geometry.setAttribute('role', new T.BufferAttribute(new Float32Array(n * 3), 3))
  geometry.setAttribute('sewn', new T.BufferAttribute(new Float32Array(n).fill(1), 1))
  geometry.setAttribute('colour', new T.BufferAttribute(rgb, 3))
  return geometry
}

export function whiskers(bones: readonly T.Bone[], grey: boolean) {
  const head = bones.findIndex(b => b.name === 'Bip01_Head')
  const mouth = bones.find(b => b.name === 'Bip01_LMouthBottom')!.getWorldPosition(new T.Vector3())
  const dark = new T.Color(grey ? '#474039' : '#241d17')
  const patches = [-1, 1].map(side => {
    const path = new T.CatmullRomCurve3([
      new T.Vector3(.003 * side, mouth.y + .016, mouth.z + .011),
      new T.Vector3(.019 * side, mouth.y + .015, mouth.z + .008),
      new T.Vector3(.035 * side, mouth.y + .009, mouth.z - .003),
    ])
    return rigid(new T.TubeGeometry(path, 6, .0045, 5), head, () => dark)
  })
  return mergeGeometries(patches)!
}

/** The bare legs and sandalled feet that show under a mundu, on the straight body. */
export function legs(bones: readonly T.Bone[]) {
  const where = (name: string) => bones.find(b => b.name === 'Bip01_' + name)!.getWorldPosition(new T.Vector3())
  const joint = (name: string) => bones.findIndex(b => b.name === 'Bip01_' + name)
  const skin = new T.Color('#fff9eb'), leather = new T.Color('#312b27')
  const flesh = (g: T.BufferGeometry, bone: number) => {
    const out = rigid(g, bone, () => skin)
    ;(out.getAttribute('sewn').array as Float32Array).fill(2)
    return out
  }
  const up = new T.Vector3(0, 1, 0)
  const parts = ['L', 'R'].flatMap(side => {
    const hip = where(side + '_Thigh'), knee = where(side + '_Calf'), ankle = where(side + '_Foot')
    const limb = (from: T.Vector3, to: T.Vector3, radii: readonly (readonly [number, number])[]) => {
      const axis = to.clone().sub(from)
      return new T.LatheGeometry(radii.map(([r, t]) => new T.Vector2(r, t * axis.length())), 9)
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize())).translate(from.x, from.y, from.z)
    }
    const foot = joint(side + '_Foot'), sole = ankle.y - .083, z = ankle.z + .075
    const boot = (g: T.BufferGeometry, colour: T.Color) => rigid(g, foot, () => colour)
    const toes = flesh(new T.SphereGeometry(1, 10, 6).scale(.049, .037, .118).translate(ankle.x, sole + .047, z), foot)
    return [
      flesh(limb(knee, hip, [[.047, -.02], [.051, .12], [.062, .42], [.068, .66]]), joint(side + '_Thigh')),
      flesh(limb(ankle, knee, [[.031, 0], [.035, .2], [.049, .58], [.051, .74], [.043, .9], [.047, 1.02]]), joint(side + '_Calf')),
      toes,
      boot(new T.BoxGeometry(.098, .016, .23).translate(ankle.x, sole + .011, z), leather),
      boot(new T.CylinderGeometry(.054, .054, .026, 10, 1, true).rotateX(Math.PI / 2).scale(.92, .61, 1)
        .translate(ankle.x, sole + .055, z + .035), leather),
    ]
  })
  const out = mergeGeometries(parts)!
  parts.forEach(g => g.dispose())
  return out
}

/**
 * The draped mundu, laid on a posed man and taken back to the straight body so that his skeleton carries it.
 * Seated it rides on the hips; standing, its lower part also follows the legs a little.
 */
export function wrap(root: T.Object3D, bones: readonly T.Bone[], inverses: readonly T.Matrix4[],
  cloth: Cloth, dye: Dye, detail: Detail, seated: boolean) {
  const find = (n: string) => bones.findIndex(b => b.name === 'Bip01_' + n)
  const hips = find('Pelvis')
  const shape = mundu(cloth, detail, dye)
  const geo = shape.geometry
  const centre = bones[hips].getWorldPosition(new T.Vector3())
  const turn = root.getWorldQuaternion(new T.Quaternion())
  // A taller or shorter man than the one it was draped on gets it in proportion.
  const bindHip = new T.Vector3().setFromMatrixPosition(inverses[hips].clone().invert())
  const size = root.scale.x * bindHip.y / shape.pelvis
  const matrices = bones.map((b, i) => b.matrixWorld.clone().multiply(inverses[i]))
  const knee = bones[find('L_Calf')].getWorldPosition(new T.Vector3()).y
  const chain = [hips, find('L_Thigh'), find('R_Thigh'), find('L_Calf'), find('R_Calf')]
  const p = geo.attributes.position, normal = geo.attributes.normal
  const ids = new Uint16Array(p.count * 4), weights = new Float32Array(p.count * 4)
  const blend = new T.Matrix4(), turned = new T.Matrix3(), local = new T.Vector3(), n = new T.Vector3()
  for (let i = 0; i < p.count; i++) {
    local.fromBufferAttribute(p, i)
    point.copy(local).multiplyScalar(size).applyQuaternion(turn).add(centre)
    let share = [1, 0, 0, 0]
    let used = [hips, 0, 0, 0]
    if (!seated) {
      const loose = smoothstep(-local.y, 0, .34)
      const left = .5 + .5 * smoothstep(Math.abs(local.x), 0, .12) * Math.sign(local.x)
      // Bip01 faces +Z, so the left leg is on the +X side.
      const low = smoothstep(knee - point.y, -.06, .12)
      const leg = low < .5 ? [chain[1], chain[2]] : [chain[3], chain[4]]
      used = [hips, leg[0], leg[1], 0]
      share = [1 - loose * .85, loose * .85 * left, loose * .85 * (1 - left), 0]
    }
    blend.elements.fill(0)
    for (let j = 0; j < 4; j++) {
      ids[i * 4 + j] = used[j]
      weights[i * 4 + j] = share[j]
      for (let e = 0; e < 16; e++) blend.elements[e] += matrices[used[j]].elements[e] * share[j]
    }
    blend.invert()
    point.applyMatrix4(blend)
    p.setXYZ(i, point.x, point.y, point.z)
    turned.setFromMatrix4(blend)
    n.fromBufferAttribute(normal, i).applyQuaternion(turn).applyMatrix3(turned).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  const count = p.count
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(count * 2).fill(.032), 2))
  geo.setAttribute('skinIndex', new T.BufferAttribute(ids, 4))
  geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
  geo.setAttribute('role', new T.BufferAttribute(new Float32Array(count * 3), 3))
  geo.setAttribute('sewn', new T.BufferAttribute(new Float32Array(count).fill(1), 1))
  return geo
}
