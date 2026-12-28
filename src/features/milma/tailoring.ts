import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {MeshoptSimplifier} from 'meshoptimizer/simplifier'
import {solveLimb} from '../../people/feet'

export const tailoringReady = MeshoptSimplifier.ready
const point = new T.Vector3()
const {smoothstep, lerp} = T.MathUtils

export function trimBody(body: T.BufferGeometry, bones: readonly T.Bone[], seat: boolean, cream: boolean) {
  const {position, normal, role, skinIndex, skinWeight, sewn, colour} = body.attributes
  const forearms = ['L', 'R'].map(side => {
    const elbow = bones.find(b => b.name === 'Bip01_' + side + '_Forearm')!.getWorldPosition(new T.Vector3())
    const wrist = bones.find(b => b.name === 'Bip01_' + side + '_Hand')!.getWorldPosition(new T.Vector3())
    return {elbow, axis: wrist.sub(elbow)}
  })
  const fabric = new T.Color('#ded6bd')
  for (let v = 0; v < position.count; v++) {
    if (cream && v >= (body.userData.wrapStart as number)) {
      const stripe = colour.getX(v) > colour.getY(v) * 2.4 ? .89 : .63
      colour.setXYZ(v, fabric.r * stripe, fabric.g * stripe, fabric.b * stripe)
    }
    if (sewn.getX(v) === 2 && position.getY(v) > .21) {
      const joint = bones[skinIndex.getX(v)]
      if (joint.name.endsWith('_Calf')) {
        const ankle = joint.children.find(b => b.name.endsWith('_Foot'))!.getWorldPosition(new T.Vector3())
        const k = joint.getWorldPosition(new T.Vector3()).sub(ankle)
        point.fromBufferAttribute(position, v).sub(ankle)
        const t = point.dot(k) / k.lengthSq()
        const axisPoint = k.multiplyScalar(t)
        point.sub(axisPoint).multiplyScalar(1 + .34 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))))
          .add(axisPoint).add(ankle)
        position.setXYZ(v, point.x, point.y, point.z)
      }
    }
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
  if (seat) {
    const end = body.userData.wrapStart as number, old = body.index!, keep: number[] = []
    for (let i = 0; i < old.count; i += 3) {
      const a = old.getX(i), b = old.getX(i + 1), c = old.getX(i + 2)
      if (a < end && b < end && c < end) keep.push(a, b, c)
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

export function dressSeat(root: T.Object3D, bones: readonly T.Bone[], inverses: readonly T.Matrix4[],
  ground: number, face: number, folded: boolean) {
  const find = (n: string) => bones.find(b => b.name === 'Bip01_' + n)!
  const hips = find('Pelvis')
  const legs = ['L', 'R'].map(side => find(side + '_Foot'))
  const horizontal = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), face)
  for (const foot of legs) {
    const target = foot.parent!.getWorldPosition(new T.Vector3())
    target.add(new T.Vector3(0, 0, .028).applyQuaternion(horizontal))
    target.y = ground + .081 * root.scale.x
    solveLimb(foot, target, 1)
    const bindFacing = new T.Quaternion().setFromRotationMatrix(inverses[bones.indexOf(foot)].clone().invert())
    foot.quaternion.copy(foot.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(horizontal).multiply(bindFacing))
  }
  root.updateMatrixWorld(true)
  const locks = legs.flatMap(foot => [foot, foot.parent as T.Bone, foot.parent!.parent as T.Bone])
    .map(bone => ({bone, pose: bone.quaternion.clone()}))
  const centre = hips.getWorldPosition(new T.Vector3())
  const joint = bones.indexOf(hips)
  const toBind = inverses[joint].clone().invert().multiply(hips.matrixWorld.clone().invert())
  const knee = legs[0].parent!.getWorldPosition(new T.Vector3()).lerp(legs[1].parent!.getWorldPosition(new T.Vector3()), .5)
  knee.sub(centre).applyQuaternion(horizontal.clone().invert())
  const rows = [
    [.092, -.124, .113, .177],
    [.032, -.154, Math.max(.20, knee.z * .68), .222],
    [-.035, -.159, knee.z + .105, .249],
    [knee.y - .026, -.119, knee.z + .113, .245],
    [knee.y - (folded ? .080 : .174), -.030, knee.z + .103, .237],
    [knee.y - (folded ? .099 : .194), -.025, knee.z + .099, .233],
  ]
  const sides = 36
  const geo = new T.PlaneGeometry(1, 1, sides, rows.length - 1)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const row = Math.floor(i / (sides + 1)), a = i % (sides + 1) * Math.PI * 2 / sides
    const [y, back, front, width] = rows[row]
    const fold = Math.sin(a * 9 + row * .46) * (.004 + row * .0015)
    point.set(Math.sin(a) * (width + fold), y + Math.sin(a * 3) * .013,
      (front + back) / 2 + Math.cos(a) * ((front - back) / 2 + fold))
    point.applyQuaternion(horizontal).add(centre).applyMatrix4(toBind)
    p.setXYZ(i, point.x, point.y, point.z)
  }
  geo.computeVertexNormals()
  const base = new T.Color(folded ? '#e4dcc7' : '#c9c1ad')
  const stripe = new T.Color(folded ? '#746548' : '#475560')
  const cloth = rigid(geo, joint, i => {
    const row = Math.floor(i / (sides + 1))
    return (row === rows.length - 2 ? stripe : base).clone().multiplyScalar(.91 + .09 * Math.sin(i % (sides + 1) * 1.56))
  })
  return {cloth, locks}
}
