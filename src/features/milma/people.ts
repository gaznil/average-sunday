import * as T from 'three/webgpu'
import {attribute, float, mix, positionGeometry, texture, uv, vec3} from 'three/tsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Game} from '../../core/feature'
import {talk} from '../../audio/talk'
import {NOT_MIRRORED} from '../../look/light'
import {groundAt} from '../../world/street/geo'
import {solidsOf} from '../../people/solid'
import {reach, relaxArms} from '../../world/traffic/rider'
import {benches, pointAt, yaw} from './booth'
import {dressSeat, tailoringReady, trimBody, whiskers} from './tailoring'

const {smoothstep} = T.MathUtils
const patrons = [
  {x: benches[0].x - .48, z: benches[0].z + .06, face: .64, sit: 0, body: 3, shirt: '#536478', id: 'bus queue 1', use: 'smoke'},
  {x: benches[0].x + .46, z: benches[0].z + .07, face: -.61, sit: 0, body: 4, shirt: '#bb9970', id: 'tea customer 1', use: 'tea'},
  {x: benches[1].x - .39, z: benches[1].z + .055, face: -.55, sit: 1, body: 3, shirt: '#526354', id: 'awning conversation 1', use: 'smoke'},
  {x: .88, z: 1.76, face: .92, sit: -1, body: 4, shirt: '#914548', id: 'bus queue 4', use: 'smoke'},
  {x: 1.71, z: 2.23, face: -2.1, sit: -1, body: 1, shirt: '#a7aba0', id: 'office guard', use: 'tea'},
  {x: -.19, z: .11, face: .04, sit: -1, body: 0, shirt: '#ded4b8', id: 'milma', use: ''},
] as const
export type Order = 'tea' | 'smoke' | 'both'

function rigBatch(game: Game) {
  const bones: T.Bone[] = [], inverses: T.Matrix4[] = [], pieces: T.BufferGeometry[] = []
  let atlas: T.Texture | undefined
  const crowd = patrons.map((p, i) => {
    const {actor} = game.people.entries.find(({person}) => !person.routine.child && !person.routine.prop && person.routine.body === p.body)!
    const source = actor.mesh.material as T.MeshStandardNodeMaterial
    source.maskNode?.traverse(node => { if (node instanceof T.TextureNode) atlas = node.value })
    const root = actor.root.clone()
    root.visible = true
    const copy = actor.skeleton.bones.map(bone => root.getObjectByName(bone.name) as T.Bone)
    root.position.set(0, 0, 0)
    root.rotation.set(0, 0, 0)
    root.scale.setScalar(1)
    new T.Skeleton(copy, actor.skeleton.boneInverses).pose()
    root.updateMatrixWorld(true)
    const sitting = p.sit >= 0, selling = p.id === 'milma'
    const body = actor.geometries.mid.clone()
    trimBody(body, copy, sitting, i === 3)
    const beard = i !== 1 ? whiskers(copy, i === 2 || i === 4) : null
    const meshParts = beard ? [body, beard] : [body]
    const bone = (name: string) => root.getObjectByName('Bip01_' + name) as T.Bone
    const mixer = new T.AnimationMixer(root)
    const clip = T.AnimationClip.findByName(actor.clips, sitting ? 'sit_chair_idle' : 'idle_breathe')!
    const action = mixer.clipAction(clip).play()
    action.time = clip.duration * (i * .37 % 1)
    action.timeScale = sitting ? .32 : .65 + .08 * i
    const at = pointAt(p.x, 0, p.z)
    // A seated hip is over the slab. Probe the pavement in front of the bench, not the slab.
    const paved = pointAt(p.x, 0, p.z + (sitting ? .64 : 0))
    const ground = groundAt(paved.x, paved.z)
    const floor = game.floor(paved.x, .25, paved.z)?.y ?? ground
    at.y = selling ? at.y + .075 : sitting ? Math.max(ground, floor) + .008 : floor
    root.scale.setScalar(actor.scale * [.99, 1, .96, .98, .94, 1.02][i])
    root.rotation.set(0, yaw + p.face, 0)
    root.position.copy(at)
    mixer.update(0)
    if (sitting) {
      const pelvis = bone('Pelvis').getWorldPosition(new T.Vector3())
      root.position.y += pointAt(p.x, benches[p.sit].y, p.z).y + .528 - pelvis.y
    } else root.position.y -= actor.sole
    solidsOf(game.world)?.add('milma ' + i, root.position)
    root.updateMatrixWorld(true)
    const seat = sitting ? dressSeat(root, copy, actor.skeleton.boneInverses, at.y, yaw + p.face, i === 1) : null
    if (seat) meshParts.push(seat.cloth)
    const geometry = mergeGeometries(meshParts)!
    meshParts.forEach(g => g.dispose())
    const skinIndex = geometry.getAttribute('skinIndex')
    for (let v = 0; v < skinIndex.count; v++) {
      for (let j = 0; j < 4; j++) skinIndex.setComponent(v, j, skinIndex.getComponent(v, j) + bones.length)
    }
    const depth = new Float32Array(skinIndex.count).fill(p.id === 'milma' ? .64 : 1)
    geometry.setAttribute('milmaLight', new T.BufferAttribute(depth, 1))
    geometry.setAttribute('milmaChecks', new T.BufferAttribute(new Float32Array(skinIndex.count).fill(i === 0 ? .29 : i === 2 ? .21 : .04), 1))
    const shades = {
      milmaSkin: ['#654638', '#875740', '#694230', '#744630', '#78533d', '#694c3c'][i],
      milmaShirt: p.shirt,
      milmaHair: ['#272320', '#211b17', '#48423b', '#231c18', '#302a23', '#2a201a'][i],
    }
    for (const [key, hex] of Object.entries(shades)) {
      const color = new T.Color(hex), values = new Float32Array(skinIndex.count * 3)
      for (let j = 0; j < skinIndex.count; j++) color.toArray(values, j * 3)
      geometry.setAttribute(key, new T.BufferAttribute(values, 3))
    }
    bones.push(...copy)
    inverses.push(...actor.skeleton.boneInverses)
    pieces.push(geometry)
    const jaw = bone('LMouthBottom')
    return {root, mixer, locks: seat?.locks, head: bone('Head'), hand: bone('R_Hand'), jaw, jawRest: jaw.position.y,
      id: p.id, use: p.use, source: {x: at.x, y: at.y, z: at.z, height: sitting ? 1.30 : 1.69}, face: yaw + p.face}
  })
  if (!atlas) throw Error('Milma crowd needs the street people atlas')
  const material = new T.MeshStandardNodeMaterial({roughness: .92, side: T.DoubleSide})
  const texel = texture(atlas, uv()), rgb = texel.rgb
  const role = attribute('role', 'vec3')
  const skin = attribute('milmaSkin', 'vec3'), shirt = attribute('milmaShirt', 'vec3'), hair = attribute('milmaHair', 'vec3')
  const tone = rgb.dot(vec3(.29, .57, .14))
  const warm = rgb.r.sub(rgb.b).smoothstep(.018, .09).mul(rgb.r.sub(rgb.g).smoothstep(.008, .045))
    .mul(rgb.g.smoothstep(.008, .055)).mul(rgb.r.sub(rgb.g).smoothstep(.22, .55).oneMinus())
  const skinMask = warm.mul(role.x)
  const hairMask = tone.smoothstep(.013, .16).oneMinus().mul(role.y).mul(skinMask.oneMinus())
  const weave = positionGeometry.x.mul(113).sin().smoothstep(.61, .91)
    .add(positionGeometry.y.mul(124).sin().smoothstep(.61, .91)).mul(attribute('milmaChecks', 'float'))
  const fabricDye = shirt.mul(tone.mul(.77).add(.68)).mul(weave.oneMinus())
  const dyedShirt = mix(rgb, fabricDye, role.z.mul(skinMask.oneMinus()).mul(.92))
  const dyed = mix(mix(dyedShirt, skin.mul(tone.mul(1.12).add(.63)), skinMask.mul(.87)),
    hair.mul(tone.mul(.85).add(.62)), hairMask.mul(.96).max(role.y.clamp(0, 1).mul(positionGeometry.y.smoothstep(1.67, 1.745)).mul(.87)))
  const sewn = attribute('sewn', 'float'), fabric = attribute('colour', 'vec3')
  const clothed = mix(mix(dyed, fabric.mul(.93), sewn.min(1)), fabric.mul(skin).mul(1.12), sewn.smoothstep(1, 2))
  material.colorNode = mix(clothed, skin.mul(tone.mul(.7).add(.91)), role.x.sub(1).clamp(0, 1).mul(sewn.oneMinus().clamp(0, 1)))
    .mul(attribute('milmaLight', 'float'))
  material.maskNode = texel.a.greaterThan(.35)
  const geometry = mergeGeometries(pieces)!
  pieces.forEach(g => g.dispose())
  // WebGPU allows eight vertex buffers. Pack the atlas masks and dyes in one stream.
  const fields = ['role', 'sewn', 'colour', 'milmaSkin', 'milmaShirt', 'milmaHair', 'milmaLight', 'milmaChecks']
  const attributes = fields.map(name => geometry.getAttribute(name))
  const stride = attributes.reduce((sum, a) => sum + a.itemSize, 0)
  const packed = new T.InterleavedBuffer(new Float32Array(stride * attributes[0].count), stride)
  let offset = 0
  for (const [i, source] of attributes.entries()) {
    const target = new T.InterleavedBufferAttribute(packed, source.itemSize, offset)
    for (let v = 0; v < source.count; v++)
      for (let c = 0; c < source.itemSize; c++) target.setComponent(v, c, source.getComponent(v, c))
    geometry.setAttribute(fields[i], target)
    offset += source.itemSize
  }
  const mesh = new T.SkinnedMesh(geometry, material)
  mesh.bind(new T.Skeleton(bones, inverses), new T.Matrix4())
  mesh.bindMode = T.DetachedBindMode
  mesh.frustumCulled = false
  mesh.layers.set(NOT_MIRRORED)
  mesh.name = 'Milma people'
  return {crowd, mesh}
}

function vapour() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(16, 16, 1, 16, 16, 15)
  gradient.addColorStop(0, '#e0e2dfb0')
  gradient.addColorStop(.5, '#dde0df60')
  gradient.addColorStop(1, '#dde0df00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 32, 32)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicNodeMaterial({map, transparent: true, depthWrite: false})
  const geometry = new T.PlaneGeometry()
  const fades = new T.InstancedBufferAttribute(new Float32Array(52), 1)
  geometry.setAttribute('milmaFade', fades)
  material.opacityNode = float(attribute('milmaFade', 'float')).mul(.28)
  const mesh = new T.InstancedMesh(geometry, material, fades.count)
  mesh.name = 'Milma smoke'
  mesh.layers.set(NOT_MIRRORED)
  mesh.frustumCulled = false
  return {mesh, fades}
}

export async function buildPeople(game: Game) {
  await tailoringReady
  const {crowd, mesh} = rigBatch(game)
  const propGeometry = new T.CylinderGeometry(1, .79, 1, 9)
  const embers = new T.InstancedBufferAttribute(new Float32Array(19), 1)
  propGeometry.setAttribute('milmaEmber', embers)
  const propMaterial = new T.MeshStandardNodeMaterial({roughness: .58})
  propMaterial.emissiveNode = vec3(1, .12, .013).mul(attribute('milmaEmber', 'float'))
  const props = new T.InstancedMesh(propGeometry, propMaterial, embers.count)
  props.name = 'Milma cups and cigarettes'
  props.frustumCulled = false
  props.layers.set(NOT_MIRRORED)
  const smoke = vapour()
  const group = new T.Group()
  group.add(mesh, props, smoke.mesh)
  game.scene.add(group)

  const matrix = new T.Matrix4(), size = new T.Vector3(), at = new T.Vector3()
  const aim = new T.Vector3(), lip = new T.Vector3(), offset = new T.Vector3(), hand = new T.Vector3()
  const turn = new T.Quaternion(), upright = new T.Quaternion(), cross = new T.Quaternion()
  const up = new T.Vector3(0, 1, 0)
  const colors = ['#b9763e', '#e5d6b6', '#aa8153', '#ff6a23'].map(c => new T.Color(c))
  let propCount = 0, puffCount = 0
  function item(x: number, y: number, z: number, r: number, h: number, q: T.Quaternion, color: T.Color, ember = 0) {
    props.setMatrixAt(propCount, matrix.compose(at.set(x, y, z), q, size.set(r, h, r)))
    embers.setX(propCount, ember)
    props.setColorAt(propCount++, color)
  }
  function tea() {
    item(hand.x, hand.y + .013, hand.z, .028, .062, upright, colors[0])
    item(hand.x, hand.y + .043, hand.z, .0285, .008, upright, colors[1])
  }
  function cigarette(t: number, face: number, phase: number, draw: number, seed: number) {
    cross.setFromAxisAngle(up, face)
    offset.set(.24, 0, .97).applyQuaternion(cross).normalize()
    turn.setFromUnitVectors(up, offset)
    at.copy(hand).addScaledVector(offset, .035)
    item(at.x, at.y, at.z, .004, .045, turn, colors[1])
    at.copy(hand).addScaledVector(offset, .008)
    item(at.x, at.y, at.z, .0042, .014, turn, colors[2])
    at.copy(hand).addScaledVector(offset, .059)
    item(at.x, at.y, at.z, .0048 + draw * .0016, .005, turn, colors[3], .45 + draw * 1.6)
    const exhales = phase > 3.15 && phase < 5.3
    const origin = exhales ? lip : at
    for (let i = 0; i < 13; i++) {
      const life = (t * .61 + seed + i / 13) % 1
      const span = exhales ? .60 : .39
      const width = .024 + life * (exhales ? .085 : .052)
      const x = origin.x + life * (.14 + (exhales ? offset.x * .25 : 0)) + .032 * life * Math.sin(life * 8 + t + seed)
      const z = origin.z + life * (.06 + (exhales ? offset.z * .34 : 0))
      matrix.compose(aim.set(x, origin.y + life * span, z), game.camera.quaternion, size.set(width, width * 1.8, 1))
      smoke.mesh.setMatrixAt(puffCount, matrix)
      smoke.fades.setX(puffCount++, Math.sin(life * Math.PI) * (exhales ? .53 : .33))
    }
  }
  function gesture(root: T.Object3D, head: T.Bone, fingers: T.Object3D, face: number, phase: number, drinking: boolean) {
    const draw = smoothstep(phase, .9, 2.15) * (1 - smoothstep(phase, 3.1, 4.26))
    cross.setFromAxisAngle(up, face)
    head.getWorldPosition(lip).add(offset.set(0, -.036, .083).applyQuaternion(cross))
    {
      relaxArms(root)
      fingers.getWorldPosition(aim)
      const target = lip.clone().add(offset.set(-.055, drinking ? -.088 : -.028, .025).applyQuaternion(cross))
      const hold = hand.copy(lip).add(offset.set(-.19, drinking ? -.32 : -.24, .07).applyQuaternion(cross))
      aim.lerp(hold, .73).lerp(target, draw)
      reach(root, 'R', aim)
    }
    fingers.getWorldPosition(hand).add(offset.set(-.013, -.014, .046).applyQuaternion(cross))
    return draw
  }
  function update(dt: number, time: number, order: Order | null, eatingFor: number) {
    propCount = puffCount = 0
    crowd.forEach((p, i) => {
      p.mixer.update(dt)
      for (const lock of p.locks ?? []) lock.bone.quaternion.copy(lock.pose)
      p.jaw.position.y = p.jawRest - (talk.mouth(p.id) ?? 0) * .006
      p.root.updateMatrixWorld(true)
      if (p.use) {
        const phase = (time + (i === 4 ? 2.65 : i * 2.6)) % (9 + i * .73)
        const draw = gesture(p.root, p.head, p.hand, p.face, phase, p.use === 'tea')
        if (p.use === 'tea') tea()
        else cigarette(time, p.face, phase, draw, i * .67)
      }
    })
    if (order) {
      const {root, head} = game.person
      const fingers = root.getObjectByName('Bip01_R_Hand')
      if (fingers) {
        const drinking = order === 'tea' || (order === 'both' && Math.floor(eatingFor / 6) % 2 === 0)
        const phase = (eatingFor + 1) % 6
        const draw = gesture(root, head, fingers, root.rotation.y, phase, drinking)
        if (drinking) tea()
        else cigarette(time, root.rotation.y, phase, draw, .34)
      }
    }
    props.count = propCount
    props.instanceMatrix.needsUpdate = embers.needsUpdate = true
    if (props.instanceColor) props.instanceColor.needsUpdate = true
    smoke.mesh.count = puffCount
    smoke.mesh.instanceMatrix.needsUpdate = smoke.fades.needsUpdate = true
  }
  update(0, 0, null, 0)
  return {group, crowd, update}
}
