import * as T from 'three/webgpu'
import {attribute, vec3} from 'three/tsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Collider, Look} from '../../core/types'
import {NOT_MIRRORED} from '../../look/light'
import {groundAt} from '../../world/street/geo'
import {box, bar, contact, cylinder, quad, random} from '../../world/street/kit'
import {scooterParts} from '../../world/street/vehicles'
import {blueKiosk, stalls} from '../../world/street/placements'
import {artCells, paint} from './art'

const stall = stalls[0]
export const site = new T.Vector3(stall.x, groundAt(stall.x, stall.z), stall.z)
export const yaw = stall.yaw
const rotation = new T.Matrix4().makeRotationY(yaw)
export const pointAt = (x: number, y: number, z: number) =>
  new T.Vector3(x, y, z).applyMatrix4(rotation).add(site)

function atGround(x: number, z: number) {
  const p = new T.Vector3(x, groundAt(x, z), z).sub(site).applyAxisAngle(new T.Vector3(0, 1, 0), -yaw)
  return {x: p.x, y: p.y, z: p.z}
}
export const benches = [atGround(32.15, -39.2), atGround(33.83, -38.84)]
export const freeSeat = {x: benches[1].x + .37, y: benches[1].y + .44, z: benches[1].z + .64}

export function buildBooth(look: Look) {
  const group = new T.Group()
  group.name = 'Milma shop and blue kiosk'
  group.position.copy(site)
  group.rotation.y = yaw
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  paint(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshStandardNodeMaterial({map, vertexColors: true, roughness: .87, side: T.DoubleSide})
  material.emissiveNode = vec3(1.2, .78, .29).mul(attribute('milmaGlow', 'float'))
  const glassMaterial = new T.MeshStandardNodeMaterial({
    vertexColors: true, roughness: .26, transparent: true, opacity: .14, depthWrite: false, side: T.DoubleSide,
  })
  glassMaterial.forceSinglePass = true
  const opaque: T.BufferGeometry[] = [], glass: T.BufferGeometry[] = [], colliders: Collider[] = []
  const rand = random(140)
  const steel = '#a5a9a3', trim = '#55534b', dark = '#252824'
  const packetColours = ['#b63333', '#d49b2c', '#6e9b43', '#b96531', '#6778b1', '#c693a0', '#dbccb3']
  const tint = new T.Color()
  function put(geo: T.BufferGeometry, colour: string, cell: keyof typeof artCells = 'plain', dest = opaque, glow = 0) {
    geo.clearGroups()
    if (!geo.index) geo.setIndex(Array.from({length: geo.getAttribute("position").count}, (_, i) => i))
    const count = geo.getAttribute('position').count
    const uv = geo.getAttribute('uv') ?? new T.BufferAttribute(new Float32Array(count * 2), 2)
    geo.setAttribute('uv', uv)
    const rgb = new Float32Array(count * 3)
    const base = geo.getAttribute('color')
    const [x, y, w, h] = artCells[cell]
    tint.set(colour)
    const p = geo.getAttribute('position')
    const shade = rand(.89, 1.09)
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x + 1 + (cell === "plain" ? .5 : uv.getX(i)) * (w - 2)) / canvas.width,
        1 - (y + 1 + (cell === "plain" ? .5 : 1 - uv.getY(i)) * (h - 2)) / canvas.height)
      const interior = p.getY(i) > .15 && p.getY(i) < 2.7 && p.getX(i) > -2.75 && p.getX(i) < 3.6
      const inside = interior ? T.MathUtils.lerp(.38, .9, T.MathUtils.smoothstep(p.getZ(i), -3.2, 1.33)) : 1
      tint.toArray(rgb, i * 3)
      rgb[i * 3] *= shade * inside * (base?.getX(i) ?? 1)
      rgb[i * 3 + 1] *= shade * inside * (base?.getY(i) ?? 1)
      rgb[i * 3 + 2] *= shade * inside * (base?.getZ(i) ?? 1)
    }
    geo.setAttribute('milmaGlow', new T.BufferAttribute(new Float32Array(count).fill(glow), 1))
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    dest.push(geo)
  }
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string,
    cell: keyof typeof artCells = 'plain') =>
    put(new T.BoxGeometry(w, h, d).translate(x, y, z), colour, cell)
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

  // The shell opening is at z = -2.05. The shop continues behind the old counter position.
  block(6.27, .15, 5.43, .37, -.025, -1.46, '#a19c89', 'cement')
  block(6.25, 2.83, .12, .37, 1.40, -4.14, '#544b46', 'cement')
  block(.15, 2.82, 4.03, -2.75, 1.40, -2.16, '#645a55', 'cement')
  block(.17, 2.82, 4.03, 3.54, 1.40, -2.16, '#66615a', 'cement')
  block(6.28, .12, 3.51, .38, 2.79, -2.39, '#5d5750', 'cement')
  for (const [x, w, cell] of [[-1.44, 2.48, 'sign'], [1.79, 3.72, 'ice']] as const) {
    const left = cell === 'sign'
    const front = left ? 1.15 : 1.29, drop = left ? .055 : 0
    block(w, .79, .097, x, 3.05, -.58, '#494f4d', 'iron')
    pane(w - .06, .73, x, 3.05, -.523, cell)
    block(w + .02, .043, .11, x, 2.65, -.57, '#3a4241')

    const depth = front + .63
    const awning = new T.PlaneGeometry(w + .03, depth, Math.ceil(w / .042), 2).rotateX(-Math.PI / 2)
    const roof = awning.getAttribute('position')
    for (let i = 0; i < roof.count; i++) {
      const u = roof.getX(i), z = roof.getZ(i)
      roof.setXYZ(i, u + x, 2.46 - drop - z * .25 + Math.cos(u * 105) * .019, z + front - depth / 2)
    }
    awning.computeVertexNormals()
    put(awning, '#89857d', 'iron')
    const eave = 2.46 - drop - depth * .125
    block(w, .039, .051, x, eave - .019, front, '#48463e', 'iron')
    const count = Math.round(w / .13), step = w / count
    for (let j = 0; j < count; j++) {
      const a = x - w / 2 + j * step
      for (let k = 0; k < 4; k++) {
        const t = k / 4, next = (k + 1) / 4
        const bottom = (f: number) => eave - .057 - .045 * Math.sin(Math.PI * f)
        put(quad([a + t * step, bottom(t), front + .019], [a + next * step, bottom(next), front + .019],
          [a + next * step, eave, front + .012], [a + t * step, eave, front + .012]),
        j % 2 ? '#525c5a' : '#bfb8a4')
      }
    }
  }
  for (const x of [-2.64, 1.02, 3.42]) {
    block(.071, 2.26, .082, x, 1.15, 1.17, '#718e85')
    block(.094, .28, .106, x, .13, 1.17, '#49685d', 'iron')
    put(bar([x, 2.19, 1.17], [x, 2.64, -.66], .047), '#6d7970')
  }
  // Concrete pole splits the two boards, with a pair of folded notices.
  put(bar([-.11, .04, 1.18], [.08, 5.91, 1.02], .174), '#8b8980')
  block(.21, .31, .035, -.064, 1.99, 1.28, '#b4b2a4', 'iron')
  block(.19, .25, .032, -.06, 2.28, 1.274, '#cbc6b5', 'iron')
  block(.20, .042, .20, -.04, 2.44, 1.16, '#56544a')
  solid(.18, 3.5, .19, -.10, 1.75, 1.17)
  solid(6.20, 2.80, .20, .37, 1.40, -4.10)
  for (const x of [-2.74, 3.53]) solid(.15, 2.8, 4.03, x, 1.40, -2.16)

  // Right-hand serving bay with a concrete counter and deep storage shelving.
  block(2.39, .96, .61, 2.28, .50, .46, '#84877f', 'cement')
  block(2.46, .083, .68, 2.28, .99, .46, '#b7b9ac', 'cement')
  for (const y of [.72, 1.18, 1.66, 2.13]) {
    block(4.92, .058, .43, .39, y, -3.75, '#66574a', 'wood')
    for (let i = 0; i < 16; i++) {
      const h = rand(.13, .32)
      block(rand(.14, .25), h, .155, -1.74 + i * .28, y + h / 2, -3.65, packetColours[i % 7], 'packet')
    }
  }
  solid(2.42, 1.0, .61, -.50, .50, .77)
  solid(2.43, 1.0, .64, 2.28, .50, .46)
  block(2.42, .89, .6, -.5, .52, .77, '#35779d')
  block(2.48, .082, .65, -.5, 1.002, .77, '#57544c')
  pane(2.38, .77, -.50, .53, 1.074, 'counter', '#b6af9e')
  block(2.42, .085, .025, -.50, .13, 1.081, '#4e4e43')

  const caseX = -1.12, caseZ = .85, frame = '#9a7258'
  block(1.04, .053, .45, caseX, 1.068, caseZ, frame, 'wood')
  for (const x of [caseX - .50, caseX + .50]) {
    for (const z of [caseZ - .21, caseZ + .21]) block(.038, .82, .039, x, 1.485, z, frame, 'wood')
    put(new T.PlaneGeometry(.416, .79).rotateY(Math.PI / 2).translate(x, 1.49, caseZ), '#c2d0cd', 'plain', glass)
  }
  for (const y of [1.412, 1.895]) block(1.036, .037, .445, caseX, y, caseZ, frame, 'wood')
  window(.971, .785, caseX, 1.481, caseZ + .212)
  for (let i = 0; i < 41; i++) {
    const x = rand(-1.56, -.68), z = rand(.70, 1.008)
    const y = i < 24 ? rand(1.112, 1.14) : rand(1.446, 1.472)
    const turn = rand(-1.1, 1.1)
    const food = i < 24
      ? new T.TorusGeometry(rand(.027, .034), rand(.010, .014), 4, 8).rotateX(-1.25)
      : new T.IcosahedronGeometry(1, 0).scale(rand(.060, .090), .018, .029)
    put(food.rotateY(turn).translate(x, y, z), ['#b77331', '#cf9237', '#b77123', '#dda44f'][i % 4])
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
  put(new T.PlaneGeometry(.25, .17).rotateZ(-.045).translate(-.786, 1.697, caseZ + .217), '#fff5dc', 'cash')
  for (const x of [-.895, -.676]) block(.042, .024, .004, x, 1.777, caseZ + .220, '#bcaa77')

  function bottle(x: number, y: number, z: number, tall: number, c: string) {
    const profile = [[.032, 0], [.044, .018], [.044, tall * .67], [.024, tall * .79],
      [.018, tall * .82], [.018, tall * .95], [.023, tall * .955], [.023, tall]]
    put(new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), 6).translate(x, y, z), c)
    pane(.071, tall * .33, x, y + tall * .40, z + .044, 'bottle', '#ebe2cd')
    round(.023, .023, .014, x, y + tall - .01, z, '#99988a', 6)
  }

  const fx = 1.34, fz = .61
  block(.73, .95, .54, fx, .53, fz - .15, '#747c77', 'iron')
  block(.76, .78, .48, fx, 1.38, fz - .18, '#babbb0', 'iron')
  block(.662, .633, .019, fx, 1.385, fz + .063, '#293a3a')
  for (const x of [fx - .352, fx + .352]) block(.048, .76, .15, x, 1.38, fz + .13, steel, 'iron')
  for (const y of [1.023, 1.744]) block(.73, .063, .16, fx, y, fz + .132, '#d3d1bd', 'iron')
  for (let row = 0; row < 2; row++) {
    const y = 1.09 + row * .308
    block(.64, .022, .131, fx, y, fz + .132, steel)
    for (let i = 0; i < 5; i++) bottle(fx - .242 + i * .120, y + .01, fz + .144, rand(.192, .266),
      ['#526854', '#4c6a56', '#7b5f37', '#608c80', '#7f5140'][(i + row) % 5])
  }
  window(.65, .676, fx, 1.384, fz + .216)
  block(.021, .164, .03, fx - .293, 1.43, fz + .238, '#3c4d55')

  for (let row = 0; row < 3; row++) {
    const y = .74 + row * .45
    block(2.94, .055, .29, -.11, y, -.92, '#564637')
    for (let i = 0; i < 15; i++) {
      const x = -1.47 + i * .183, h = rand(.09, .27)
      const colour = packetColours[(i + row * 3) % 7]
      if (i % 4 === 0) bottle(x, y + .026, -.84, h, colour)
      else if (i % 4 === 1) {
        round(.038, .041, h * .7, x, y + .026, -.84, '#716243', 8)
        round(.043, .043, .018, x, y + h * .7 + .025, -.84, ['#766448', '#6c3025'][row % 2], 8)
        pane(.066, h * .38, x, y + h * .45, -.796, 'bottle', '#a39883')
      } else {
        block(.108, h, .096, x, y + h / 2 + .026, -.87, colour)
        pane(.095, h * .89, x, y + h / 2 + .026, -.819, 'packet', colour)
      }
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
    const x = [-1.66, -1.54, 1.49, 1.61, 1.72][strip]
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
      put(new T.SphereGeometry(.027, 8, 5).scale(.76, 1.2, .76).translate(x, y - .056, 1.247), '#fff0bd', 'plain', opaque, .93)
    }
    prev = next
  }

  function crate(x: number, y: number, z: number) {
    const w = .44, d = .32, h = .219
    const c = ['#254f9a', '#3465ae', '#3d74b9'][Math.floor(rand(0, 3))]
    block(w, .022, d, x, y + .012, z, c)
    for (const sy of [.044, h - .024, h]) {
      for (const sz of [-1, 1]) block(w, .016, .019, x, y + sy, z + sz * d / 2, c, 'crate')
      for (const sx of [-1, 1]) block(.019, .016, d, x + sx * w / 2, y + sy, z, c, 'crate')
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
    const red = i ? '#70665d' : '#a15137'
    const tank = [[.107, .025], [.142, .062], [.149, .12], [.149, .434], [.138, .515], [.098, .553], [.056, .566]]
    put(new T.LatheGeometry(tank.map(([r, h]) => new T.Vector2(r, h)), 18).translate(x, 0, z), red, 'iron')
    put(new T.CylinderGeometry(.116, .116, .055, 14, 1, true).translate(x, .030, z), '#81634e', 'iron')
    put(new T.TorusGeometry(.077, .009, 6, 16).rotateX(Math.PI / 2).translate(x, .653, z), '#977057', 'iron')
    round(.025, .029, .05, x, .584, z, steel)
    for (const dx of [-.054, .054]) block(.025, .064, .082, x + dx, .610, z, red)
    block(.048, .014, .061, x, .626, z, '#77675b', 'iron')
    round(.031, .03, .014, x, .644, z, '#947251', 8)
    for (let j = 0; j < 13; j++) {
      const a = rand(0, Math.PI * 2), r = .145
      put(new T.PlaneGeometry(rand(.009, .040), rand(.007, .08)).rotateY(a)
        .translate(x + Math.sin(a) * r, rand(.12, .40), z + Math.cos(a) * r), '#7f5738', 'iron')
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
    const c = i ? '#a5a69c' : '#9c9e90'
    const slab = new T.BoxGeometry(1.55, .092, .38, 8, 1, 2)
    const edge = slab.attributes.position
    for (let v = 0; v < edge.count; v++) {
      const x = edge.getX(v), y = edge.getY(v), z = edge.getZ(v)
      const chip = y > 0 && (Math.abs(x) > .77 || Math.abs(z) > .185)
        ? .012 * Math.max(0, Math.sin(83 * x + 41 * z)) : 0
      edge.setXYZ(v, x * (1 - chip * 3), y - chip, z * (1 - chip * 4))
    }
    slab.computeVertexNormals()
    put(slab.translate(x, y + .395, z), c, 'cement')
    for (const dx of [-.53, .53]) block(.19, .36, .31, x + dx, y + .18, z, c, 'cement')
    for (let j = 0; j < 46; j++) {
      const dx = rand(-.72, .72), dz = rand(-.17, .17)
      put(new T.PlaneGeometry(rand(.013, .09), rand(.003, .014)).rotateX(-Math.PI / 2).translate(x + dx, y + .442, z + dz), j % 3 ? '#838278' : '#514f45', 'cement')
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
  const kiosk = atGround(blueKiosk.x, blueKiosk.z)
  const {x: kx, y: ky, z: kz} = kiosk
  block(1.71, 1.98, 1.32, kx, ky + 1.09, kz, '#366c98')
  block(1.75, .11, 1.38, kx, ky + .13, kz, '#40514e', 'iron')
  for (const x of [-.82, .82]) for (const z of [-.61, .61])
    block(.083, 1.98, .083, kx + x, ky + 1.09, kz + z, '#334755')
  for (const y of [.48, 1.07, 1.61, 2.04]) {
    block(1.75, .044, .068, kx, ky + y, kz + .671, '#374d5e')
    block(.054, .047, 1.37, kx - .86, ky + y, kz, '#405662')
  }
  for (const [x, colour] of [[-.39, '#2e5d86'], [.397, '#8aa6ae']] as const) {
    block(.745, 1.84, .032, kx + x, ky + 1.105, kz + .685, colour)
    for (let i = 0; i < 24; i++)
      block(.018, 1.77, .011, kx + x - .345 + i * .0301, ky + 1.10, kz + .705, colour)
  }
  for (let i = 0; i < 25; i++) {
    const x = kx + rand(-.76, .76)
    pane(rand(.012, .057), rand(.022, .15), x, ky + rand(.18, .34), kz + .713, 'iron', '#605e51')
  }
  block(.23, .042, .036, kx, ky + 1.08, kz + .72, '#666757', 'iron')
  for (let i = 0; i < 35; i++) {
    const x = kx - .96 + i * .056
    put(quad([x, ky + 2.10, kz + .78], [x + .056, ky + 2.10, kz + .78],
      [x + .056, ky + 2.27, kz - .77], [x, ky + 2.27, kz - .77]), i % 3 ? '#8b8880' : '#a29a8e', 'iron')
  }
  solid(1.74, 2.04, 1.38, kx, ky + 1.03, kz)

  const signX = kx + 1.095, signZ = kz + .46
  block(.058, 2.39, .067, signX, ky + 1.19, signZ, '#4e5551')
  block(.74, .65, .056, signX, ky + 2.12, signZ + .018, '#77796b', 'iron')
  pane(.70, .61, signX, ky + 2.12, signZ + .051, 'kiosk')
  round(.273, .25, .61, 2.91, .018, 1.1, '#2c659e', 16)
  for (const y of [.11, .48, .62]) round(.278, .278, .028, 2.91, y, 1.1, '#3f73a5', 16)

  // Old concrete patches end before the clear strip of pavement.
  for (const [x, z, w] of [[-.96, 1.65, 2.8], [1.49, 1.63, 1.9], [kx - .10, kz - .19, 1.86]]) {
    put(quad([x - w * .48, .009, z + .51], [x + w * .54, .009, z + .40],
      [x + w * .53, .009, z - .55], [x - w * .50, .009, z - .57]), '#9a9381', 'cement')
    for (let i = 0; i < 6; i++) {
      const u = x + rand(-w * .38, w * .38), v = z + rand(-.36, .36)
      put(quad([u - .09, .011, v + .01], [u + .14, .011, v - .034],
        [u + .18, .011, v - .08], [u - .09, .011, v]), '#605c51')
    }
  }
  const contacts = [contact(6.45, 3.2, [.34, -.012, -.07]), contact(2.08, 1.68, [kx, ky - .010, kz]),
    contact(.71, .71, [2.91, -.010, 1.1])]
  const detailedScooter = scooterParts(), compactScooter = scooterParts(true)
  for (const [wx, wz, heading, colour, model] of [
    [40.35, -38.88, 2.12, '#40484b', detailedScooter],
    [44.03, -37.87, 2.55, '#53585b', detailedScooter],
    [45.21, -37.76, 2.81, '#7a6a64', compactScooter],
  ] as const) {
    const {x, y, z} = atGround(wx, wz)
    const turn = heading - yaw
    for (const [part, geo] of model) {
      const g = geo.clone().rotateY(turn).translate(x, y, z)
      for (const attribute of Object.keys(g.attributes)) {
        if (!['position', 'normal', 'uv', 'color'].includes(attribute)) g.deleteAttribute(attribute)
      }
      const c = part === 'paint' ? colour : part === 'wallWhite' ? '#f5f3e9' :
        part === 'trimRed' ? '#aa342f' : part === 'rubber' ? '#4b4b47' : '#6f7775'
      put(g, c)
    }
    contacts.push(contact(.92, 2.18).rotateY(turn).translate(x, y - .010, z))
    colliders.push({center: [x, y + .52, z], half: [.29, .50, .86], yaw: turn})
  }
  for (const model of [detailedScooter, compactScooter]) for (const geo of model.values()) geo.dispose()
  for (const {x, y, z} of benches) contacts.push(contact(1.8, .78, [x, y - .012, z]))
  const fixed = mesh(opaque, material, 'Milma architecture and stock')
  const glazing = mesh(glass, glassMaterial, 'Milma glazing')
  const patches = new T.Mesh(mergeGeometries(contacts)!, look.surface('contact'))
  patches.layers.set(NOT_MIRRORED)
  group.add(fixed, glazing, patches)
  contacts.forEach(g => g.dispose())
  return {group, colliders}
}
