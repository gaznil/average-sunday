import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Collider, Look} from '../../core/types'
import {NOT_MIRRORED} from '../../look/light'
import {groundAt} from '../../world/street/geo'
import {box, bar, contact, cylinder, random} from '../../world/street/kit'
import {stalls} from '../../world/street/placements'
import {artCells, paint} from './art'

const stall = stalls[0]
export const site = new T.Vector3(stall.x, groundAt(stall.x, stall.z), stall.z)
export const yaw = stall.yaw
const rotation = new T.Matrix4().makeRotationY(yaw)
export const pointAt = (x: number, y: number, z: number) =>
  new T.Vector3(x, y, z).applyMatrix4(rotation).add(site)

function benchAt(x: number, z: number) {
  const p = new T.Vector3(x, groundAt(x, z), z).sub(site).applyAxisAngle(new T.Vector3(0, 1, 0), -yaw)
  return {x: p.x, y: p.y, z: p.z}
}
export const benches = [benchAt(31.7, -35.9), benchAt(33.56, -36.05)]
export const freeSeat = {x: benches[1].x + .37, y: benches[1].y + .44, z: benches[1].z + .64}

export function buildBooth(look: Look) {
  const group = new T.Group()
  group.name = 'Milma booth'
  group.position.copy(site)
  group.rotation.y = yaw
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  paint(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshStandardNodeMaterial({map, vertexColors: true, roughness: .87, side: T.DoubleSide})
  const glassMaterial = new T.MeshStandardNodeMaterial({
    vertexColors: true, roughness: .26, transparent: true, opacity: .14, depthWrite: false, side: T.DoubleSide,
  })
  glassMaterial.forceSinglePass = true
  const opaque: T.BufferGeometry[] = [], glass: T.BufferGeometry[] = [], colliders: Collider[] = []
  const rand = random(140)
  const blue = '#28638d', steel = '#a5a9a3', trim = '#55534b', dark = '#252824'
  const packetColours = ['#b63333', '#d49b2c', '#6e9b43', '#b96531', '#6778b1', '#c693a0', '#dbccb3']
  const tint = new T.Color()
  function put(geo: T.BufferGeometry, colour: string, cell: keyof typeof artCells = 'plain', dest = opaque) {
    geo.clearGroups()
    if (!geo.index) geo.setIndex(Array.from({length: geo.getAttribute("position").count}, (_, i) => i))
    const count = geo.getAttribute('position').count
    const uv = geo.getAttribute('uv') ?? new T.BufferAttribute(new Float32Array(count * 2), 2)
    geo.setAttribute('uv', uv)
    const rgb = new Float32Array(count * 3)
    const [x, y, w, h] = artCells[cell]
    tint.set(colour)
    const p = geo.getAttribute('position')
    const shade = rand(.89, 1.09)
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x + 1 + (cell === "plain" ? .5 : uv.getX(i)) * (w - 2)) / canvas.width,
        1 - (y + 1 + (cell === "plain" ? .5 : 1 - uv.getY(i)) * (h - 2)) / canvas.height)
      const inside = p.getY(i) > .15 && Math.abs(p.getX(i)) < 1.73
        ? T.MathUtils.lerp(.48, 1, T.MathUtils.smoothstep(p.getZ(i), -.9, .91)) : 1
      tint.toArray(rgb, i * 3)
      rgb[i * 3] *= shade * inside
      rgb[i * 3 + 1] *= shade * inside
      rgb[i * 3 + 2] *= shade * inside
    }
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    dest.push(geo)
  }
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string) =>
    put(box(w, h, d, [x, y, z]), colour)
  const pane = (w: number, h: number, x: number, y: number, z: number, cell: keyof typeof artCells, colour = '#ffffff') =>
    put(new T.PlaneGeometry(w, h).translate(x, y, z), colour, cell)
  const round = (top: number, bottom: number, h: number, x: number, y: number, z: number, colour: string, sides = 10) =>
    put(cylinder(bottom, top, h, sides, [x, y, z]), colour)
  function solid(w: number, h: number, d: number, x: number, y: number, z: number) {
    colliders.push({center: [x, y, z], half: [w / 2, h / 2, d / 2]})
  }
  function window(w: number, h: number, x: number, y: number, z: number) {
    put(new T.PlaneGeometry(w, h).translate(x, y, z), '#a5c3ca', 'plain', glass)
    // Reflections in the panes taper out before their lower edges.
    put(new T.PlaneGeometry(w * .055, h * .72).rotateZ(-.18).translate(x - w * .27, y + h * .08, z + .003),
      '#ecf2dc', 'plain', glass)
  }
  function mesh(parts: T.BufferGeometry[], mat: T.Material, name: string) {
    const geometry = mergeGeometries(parts)!
    parts.forEach(g => g.dispose())
    const m = new T.Mesh(geometry, mat)
    m.name = name
    m.layers.set(NOT_MIRRORED)
    return m
  }

  block(3.6, .12, 2.36, 0, .015, 0, '#878070')
  block(3.56, 2.27, .08, 0, 1.18, -1.13, '#302f2a')
  block(.07, 2.24, 2.31, -1.76, 1.18, 0, '#39596a')
  block(.07, 1.33, 2.31, 1.76, .72, 0, '#42647a')
  block(3.74, .86, .074, 0, 2.61, 1.26, '#656052')
  pane(3.66, .8, 0, 2.61, 1.30, 'sign')
  // Sloping zinc with actual folds along the eave.
  const roof = new T.PlaneGeometry(3.94, 2.55, 132, 1).rotateX(-Math.PI / 2)
  const roofPos = roof.getAttribute('position')
  for (let i = 0; i < roofPos.count; i++) {
    const x = roofPos.getX(i), z = roofPos.getZ(i)
    roofPos.setXYZ(i, x, 2.31 - z * .075 + Math.cos(x * 105) * .014, z + .01)
  }
  roof.computeVertexNormals()
  put(roof, '#8b8d82')
  block(3.64, .078, .075, 0, 2.17, 1.17, blue)
  for (const x of [-1.75, 1.75]) for (const z of [-1.08, 1.16]) {
    round(.035, .039, 2.18, x, .055, z, blue)
    round(.043, .047, .15, x, .055, z, '#704a34')
  }
  // Keep the seller's bay solid and the pavement in front open.
  solid(3.55, 2.2, 2.32, 0, 1.12, 0)
  block(2.42, .89, .6, -.5, .52, .77, '#35779d')
  block(2.48, .082, .65, -.5, 1.002, .77, '#57544c')
  pane(2.38, .77, -.50, .53, 1.074, 'counter', '#e7dfd6')
  block(2.42, .085, .025, -.50, .13, 1.081, '#4e4e43')

  const caseX = -1.08, caseZ = .88
  block(.96, .045, .4, caseX, 1.065, caseZ, trim)
  for (const x of [caseX - .47, caseX + .47]) for (const z of [caseZ - .19, caseZ + .19])
    block(.024, .395, .025, x, 1.28, z, steel)
  for (const z of [caseZ - .19, caseZ + .19]) block(.96, .026, .023, caseX, 1.478, z, steel)
  for (const x of [caseX - .47, caseX + .47]) {
    block(.023, .026, .4, x, 1.478, caseZ, steel)
    put(new T.PlaneGeometry(.38, .38).rotateY(Math.PI / 2).translate(x, 1.28, caseZ), '#bbccca', 'plain', glass)
  }
  window(.93, .38, caseX, 1.28, caseZ + .193)
  put(new T.PlaneGeometry(.93, .38).rotateX(-Math.PI / 2).translate(caseX, 1.476, caseZ), '#a8c4c5', 'plain', glass)
  for (let i = 0; i < 84; i++) {
    const x = rand(-1.49, -.68), z = rand(.73, 1.027)
    const y = 1.105 + .13 * Math.sin((x + 1.5) * 12) ** 2 * rand(0, 1)
    const fritter = new T.IcosahedronGeometry(1, 0)
      .scale(rand(.04, .071), rand(.025, .044), rand(.033, .052)).rotateY(rand(0, 6)).translate(x, y, z)
    put(fritter, ['#a85c22', '#c98532', '#a25527', '#d29748'][i % 4])
  }

  for (let i = 0; i < 4; i++) {
    const x = -.51 + i * .143, h = .17 + i % 2 * .044
    round(.049, .052, h, x, 1.046, .96, ['#af8652', '#a66c43', '#9f583a', '#b29661'][i])
    for (let j = 0; j < 4; j++) round(.048, .048, .008, x, 1.077 + j * .023, .96, '#67472d')
    round(.058, .056, .024, x, 1.046 + h, .96, i % 2 ? '#88433a' : '#a39565')
    put(new T.CylinderGeometry(.056, .056, h - .012, 10, 1, true).translate(x, 1.05 + h / 2, .96), '#d9e6d7', 'plain', glass)
  }
  for (let i = 0; i < 6; i++) {
    const x = .155 + i % 2 * .136, y = 1.064 + Math.floor(i / 2) * .038
    block(.124, .034, .142, x, y, .98, packetColours[i])
    pane(.116, .029, x, y, 1.052, 'packet', packetColours[i])
  }
  put(new T.PlaneGeometry(.30, .20).rotateZ(-.065).translate(.39, 1.26, 1.08), '#fff1d8', 'cash')
  block(.075, .017, .009, .39, 1.36, 1.085, '#b7a782')

  // A fridge with a deep door frame and real packets behind its glazing.
  const fx = 1.34, fz = .4
  block(.68, 1.93, .56, fx, 1.01, fz - .32, '#8e9691')
  block(.61, 1.50, .02, fx, 1.12, fz - .025, '#293f48')
  for (const x of [fx - .313, fx + .313]) block(.053, 1.88, .24, x, 1.01, fz + .06, '#b8bcb4')
  for (const y of [.23, 1.90]) block(.66, .17, .26, fx, y, fz + .06, '#b8bcb4')
  for (let row = 0; row < 4; row++) {
    const y = .41 + row * .365
    block(.58, .023, .22, fx, y, fz + .06, '#9ba8a4')
    for (let i = 0; i < 5; i++) {
      const x = fx - .23 + i * .11, h = rand(.10, .20), colour = packetColours[(i + row * 2) % 7]
      block(.098, h, .095, x, y + h / 2, fz + .05, colour)
      pane(.092, h * .82, x, y + h / 2, fz + .099, 'packet', colour)
    }
  }
  window(.566, 1.5, fx, 1.08, fz + .182)
  block(.027, .24, .038, fx - .26, 1.00, fz + .209, '#3c4d55')

  for (let row = 0; row < 3; row++) {
    const y = .74 + row * .45
    block(2.94, .055, .29, -.11, y, -.92, '#564637')
    for (let i = 0; i < 16; i++) {
      const x = -1.49 + i * .172, h = rand(.09, .27)
      const colour = packetColours[(i + row * 3) % 7]
      if (i % 3) block(rand(.066, .145), h, .096, x, y + h / 2, -.87, colour)
      else round(.029, .035, h, x, y + .028, -.85, colour, 7)
    }
  }
  // Steel urn with a rolled rim, lid and tap; a shallow cigarette display behind the seller.
  block(.62, .07, .42, -1.25, .84, -.24, '#625846')
  round(.162, .168, .39, -1.25, .875, -.24, '#a5a9a1', 18)
  round(.182, .171, .034, -1.25, 1.251, -.24, '#ced0c0', 18)
  round(.034, .04, .055, -1.25, 1.282, -.24, trim)
  block(.042, .036, .091, -1.25, .986, -.053, steel)
  block(.05, .013, .039, -1.25, 1.025, -.015, '#762e25')
  block(.53, .38, .031, .60, 1.55, -.745, '#494139')
  for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
    const x = .383 + i * .071, y = 1.405 + row * .12
    block(.062, .092, .031, x, y, -.715, packetColours[(row + i) % 7])
    pane(.06, .024, x, y + .021, -.698, 'plain', '#ddd0ac')
  }

  for (let strip = 0; strip < 5; strip++) {
    const x = [-1.53, -1.40, .43, .56, .68][strip]
    block(.009, .51, .008, x, 1.93, 1.12, '#87775e')
    for (let i = 0; i < 4 + strip % 2; i++) {
      const y = 2.117 - i * .117, z = 1.133 + rand(-.015, .015)
      const c = packetColours[(strip * 2 + i) % 7]
      block(.09, .102, .019, x, y, z, c)
      put(new T.PlaneGeometry(.082, .094).rotateZ(rand(-.10, .10)).translate(x, y, z + .011), c, 'packet')
    }
  }
  let prev: [number, number, number] = [-1.73, 2.19, 1.247]
  for (let i = 1; i <= 12; i++) {
    const x = -1.73 + i * 3.46 / 12, y = 2.19 - .102 * Math.sin(Math.PI * i / 12)
    const next: [number, number, number] = [x, y, 1.247]
    put(bar(prev, next, .009), dark)
    if (i % 2) {
      round(.012, .012, .037, x, y - .039, 1.247, dark)
      put(new T.SphereGeometry(.027, 8, 5).scale(.76, 1.2, .76).translate(x, y - .056, 1.247), '#fff0bd')
    }
    prev = next
  }

  function crate(x: number, y: number, z: number) {
    const w = .44, d = .32, h = .219
    const c = ['#254f9a', '#3465ae', '#3d74b9'][Math.floor(rand(0, 3))]
    block(w, .022, d, x, y + .012, z, c)
    for (const sy of [.044, h - .024, h]) {
      for (const sz of [-1, 1]) block(w, .016, .019, x, y + sy, z + sz * d / 2, c)
      for (const sx of [-1, 1]) block(.019, .016, d, x + sx * w / 2, y + sy, z, c)
    }
    for (let i = 0; i <= 8; i++) for (const sz of [-1, 1])
      block(.014, h - .027, .017, x - w / 2 + i * w / 8, y + h / 2, z + sz * d / 2, c)
    for (let i = 1; i < 6; i++) for (const sx of [-1, 1])
      block(.017, h - .027, .014, x + sx * w / 2, y + h / 2, z - d / 2 + i * d / 6, c)
    for (const sz of [-1, 1]) block(w, .012, .017, x, y + .105, z + sz * d / 2, c)
  }
  for (const [x, z, n] of [[1.44, 1.35, 4], [1.65, .90, 3]]) {
    for (let i = 0; i < n; i++) crate(x + (i % 2) * .008, .046 + i * .227, z)
    solid(.46, n * .227, .34, x, .046 + n * .1135, z)
  }
  for (let i = 0; i < 2; i++) {
    const x = -1.49 + i * .36, z = 1.33 - i * .067
    const red = i ? '#763b2e' : '#9b5535'
    round(.146, .14, .48, x, .02, z, red, 14)
    round(.081, .146, .09, x, .5, z, red, 14)
    round(.103, .103, .043, x, .016, z, '#664837')
    round(.025, .029, .05, x, .584, z, steel)
    for (const dx of [-.054, .054]) block(.025, .064, .082, x + dx, .610, z, red)
    block(.132, .022, .082, x, .647, z, red)
    for (let j = 0; j < 13; j++) {
      const a = rand(0, Math.PI * 2), r = .145
      put(box(rand(.007, .035), rand(.006, .037), .004, [0, 0, r]).rotateY(a)
        .translate(x, rand(.06, .42), z), '#654d3f')
    }
    solid(.30, .64, .28, x, .32, z)
  }
  round(.14, .103, .36, 2.08, .025, .59, '#555c54', 12)
  round(.147, .147, .025, 2.08, .37, .59, '#32382f', 12)
  solid(.27, .39, .27, 2.08, .21, .59)

  function tea(x: number, y: number, z: number) {
    round(.024, .019, .052, x, y, z, '#a96834', 8)
    put(new T.CylinderGeometry(.028, .021, .071, 8, 1, true).translate(x, y + .0355, z), '#d1e1d9', 'plain', glass)
  }
  tea(.56, 1.046, .81)
  tea(.47, 1.046, .67)
  for (const [i, bench] of benches.entries()) {
    const {x, y, z} = bench
    const c = i ? '#a39b89' : '#787465'
    block(1.55, .092, .38, x, y + .395, z, c)
    for (const dx of [-.53, .53]) block(.19, .36, .31, x + dx, y + .18, z, c)
    for (let j = 0; j < 46; j++) {
      const dx = rand(-.72, .72), dz = rand(-.17, .17)
      block(rand(.013, .09), .001, rand(.003, .014), x + dx, y + .442, z + dz, j % 3 ? '#8d8373' : '#6e695d')
    }
    solid(1.55, .44, .38, x, y + .22, z)
    tea(x + (i ? -.69 : .07), y + .443, z + .082)
  }
  for (let i = 0; i < 19; i++) {
    const x = benches[0].x + rand(-.85, 2.25), z = benches[0].z + rand(.35, 1.28)
    const at = pointAt(x, 0, z), y = groundAt(at.x, at.z) - site.y + .007
    const turn = rand(0, 6.28)
    if (i % 5 === 0) put(new T.CylinderGeometry(.034, .025, .061, 7).rotateX(1.23).rotateY(turn)
      .translate(x, y + .02, z), i % 2 ? '#c1ad94' : '#c0bbab')
    else {
      put(box(.027, .009, .009, [0, 0, 0]).rotateY(turn).translate(x, y, z), '#cbbfa5')
      put(box(.012, .009, .009, [.018, 0, 0]).rotateY(turn).translate(x, y, z), '#9a613b')
    }
  }
  const fixed = mesh(opaque.splice(0), material, 'Milma architecture and stock')
  const glazing = mesh(glass, glassMaterial, 'Milma glazing')
  const near = new T.Group()
  const contacts = [contact(3.9, 2.70, [0, -.021, .03]), contact(.96, .55, [-1.35, -.012, 1.34]),
    contact(1.02, .99, [1.49, -.012, 1.29])]
  for (const {x, y, z} of benches) contacts.push(contact(1.8, .78, [x, y - .012, z]))
  const patches = new T.Mesh(mergeGeometries(contacts)!, look.surface('contact'))
  patches.layers.set(NOT_MIRRORED)
  near.add(fixed, glazing, patches)
  contacts.forEach(g => g.dispose())
  block(3.56, 1.13, 2.32, 0, .60, 0, '#3b6982')
  block(3.56, 1.16, .07, 0, 1.72, -1.14, dark)
  block(.08, 1.16, 2.32, -1.75, 1.72, 0, '#436778')
  block(3.78, .077, 2.52, 0, 2.26, 0, '#77766a')
  block(3.74, .86, .074, 0, 2.61, 1.26, '#656052')
  pane(3.66, .8, 0, 2.61, 1.30, 'sign')
  const far = mesh(opaque, material, 'Milma distant booth')
  far.visible = false
  group.add(near, far)
  return {group, near, far, colliders}
}
