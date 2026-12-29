// What makes a character somebody: hair, beard, glasses, turban, shawl and props, as plain shapes fitted to the body
// they are worn on. They carry their colour in the vertices and hang on the body's own bones, so the player material
// draws them and no new shader is needed. Friendly likeness by clothes, hair and beard only.
import * as T from 'three/webgpu'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {CostumeId} from './avatar'

export interface Style {
  /** Colours that replace the ones chosen from the lists. */
  hair?: string
  /** Shirt. */
  top?: string
  /** Jacket shell. */
  coat?: string
  pants?: string
  /** 1: a small printed pattern on the shirt. */
  print?: number
  belt?: number
  /** Nothing above the waist. */
  bare?: boolean
  /** No hair on top. */
  bald?: boolean
  /** The body's own hair cards are left off, for hair of our own. */
  ownHair?: boolean
  jacket?: {openX: number; hem: number; sleeveless?: boolean; buttons?: boolean}
  /** How strongly the weave shows: white cloth looks checked with all of it. */
  weave?: number
  /** A long shirt that falls to below the knees. */
  kurta?: string
}

export const STYLES: Record<CostumeId, Style> = {
  gandhiji: {bare: true, bald: true, belt: 0},
  ezhuthachan: {bare: true, belt: 0, hair: '#8d8a85'},
  modi: {hair: '#d6d2ca', top: '#eae7df', coat: '#a86a3c', pants: '#e6e2d8', belt: 0, kurta: '#eae7df', weave: .2,
    jacket: {openX: 0, hem: .024, sleeveless: true, buttons: true}},
  escobar: {hair: '#171210', print: 1, pants: '#38537a', belt: 1, ownHair: true},
  binladen: {hair: '#1a1715', top: '#e8e5dc', coat: '#56593d', pants: '#e3dfd3', belt: 0, weave: .25,
    jacket: {openX: .05, hem: -.12}},
}

/** One shape on the skeleton. `group` says when it is taken off. */
export interface Part {geometry: T.BufferGeometry; group: 'face' | 'hair' | 'prop'}

export interface Wearer {
  scene: T.Object3D
  skeleton: T.Skeleton
  clips: T.AnimationClip[]
}

const hash = (a: number, b: number, c = 0) => {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
  return n - Math.floor(n)
}
const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const isSkinned = (o: T.Object3D): o is T.SkinnedMesh => (o as T.SkinnedMesh).isSkinnedMesh

/** Gives a shape its colour and ties all of it to one bone. */
function dress(g: T.BufferGeometry, bone: number, colour: (p: T.Vector3) => T.Color): T.BufferGeometry {
  if (g.getAttribute('uv')) g.deleteAttribute('uv')
  if (!g.index) g.setIndex([...Array(g.getAttribute('position').count).keys()])
  if (!g.getAttribute('normal')) g.computeVertexNormals()
  const pos = g.getAttribute('position'), n = pos.count
  const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), p = new T.Vector3()
  for (let i = 0; i < n; i++) {
    colour(p.fromBufferAttribute(pos, i)).toArray(col, i * 3)
    si[i * 4] = bone
    sw[i * 4] = 1
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  g.setAttribute('skinIndex', new T.BufferAttribute(si, 4))
  g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4))
  return g
}

const plain = (hex: string) => { const c = new T.Color(hex); return () => c }

/** Hair: fine streaks running downwards, two shades and a share of a third. */
function strands(dark: string, light: string, share: number, seed = 0) {
  const a = new T.Color(dark), b = new T.Color(light), out = new T.Color()
  // Waves too wide for the mesh to break into blotches, leaning with the fall of the hair.
  return (p: T.Vector3) => {
    const wave = Math.sin((p.x + p.z * .7) * 610 + Math.sin(p.y * 90 + seed) * 1.6) * .5 + Math.sin((p.x - p.z) * 290 + p.y * 60 + seed) * .5
    return out.copy(a).lerp(b, T.MathUtils.clamp(share + wave * .3, 0, 1))
  }
}

/** A tube that gets thinner along its way. */
function taper(points: T.Vector3[], radius: (t: number) => number, steps = 16, sides = 7): T.BufferGeometry {
  const curve = new T.CatmullRomCurve3(points), frames = curve.computeFrenetFrames(steps)
  const p: number[] = [], idx: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, c = curve.getPointAt(t), r = radius(t)
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2
      const q = c.clone().addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r)
      p.push(q.x, q.y, q.z)
      if (i && j) {
        const d = i * (sides + 1) + j
        idx.push(d - sides - 2, d - 1, d - sides - 1, d - 1, d, d - sides - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.computeVertexNormals()
  return g
}

/** A sheet through rows of points, all rows of the same length. */
function sheet(rows: T.Vector3[][]): T.BufferGeometry {
  const p: number[] = [], idx: number[] = [], w = rows[0].length
  rows.forEach((row, r) => row.forEach((q, c) => {
    p.push(q.x, q.y, q.z)
    if (r && c) {
      const d = r * w + c
      idx.push(d - w - 1, d - 1, d - w, d - w, d - 1, d)
    }
  }))
  const g = new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.computeVertexNormals()
  return g
}

/** Where the face of this body is, measured on its own head. */
function faceOf({scene, skeleton}: Wearer) {
  const boneAt = (name: string) => skeleton.getBoneByName(name)!.getWorldPosition(new T.Vector3())
  const head = skeleton.bones.findIndex(b => b.name === 'Bip01_Head')
  const pos: T.Vector3[] = [], normal: T.Vector3[] = [], tris: number[] = [], eyes: T.Box3[] = []
  scene.traverse(o => {
    if (!isSkinned(o) || !(o.material as T.Material).name.endsWith('_head')) return
    const g = o.geometry, n = g.getAttribute('normal'), index = g.index!, base = pos.length
    for (let i = 0; i < n.count; i++) {
      pos.push(o.getVertexPosition(i, new T.Vector3()))
      normal.push(v3(n.getX(i), n.getY(i), n.getZ(i)))
    }
    for (let i = 0; i < index.count; i++) tris.push(base + index.getX(i))
    // The eyeballs are loose balls of about three centimetres: they say exactly where the eyes are.
    const parent = Array.from({length: n.count}, (_, i) => i)
    const find = (i: number) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
    const seen = new Map<string, number>()
    for (let i = 0; i < n.count; i++) {
      const k = pos[base + i].toArray().map(v => Math.round(v * 5000)).join()
      const first = seen.get(k)
      if (first === undefined) seen.set(k, i)
      else parent[find(i)] = find(first)
    }
    for (let i = 0; i < index.count; i += 3) for (let j = 1; j < 3; j++) parent[find(index.getX(i + j))] = find(index.getX(i))
    const boxes = new Map<number, T.Box3>()
    for (let i = 0; i < n.count; i++) {
      const root = find(i)
      if (!boxes.has(root)) boxes.set(root, new T.Box3())
      boxes.get(root)!.expandByPoint(pos[base + i])
    }
    for (const box of boxes.values()) {
      const s = box.getSize(new T.Vector3())
      if (s.x > .02 && s.x < .045 && s.y > .02 && s.y < .045) eyes.push(box)
    }
  })
  // Vertices split by the picture's seams share one normal, or a shell grown on the head would tear there.
  const sums = new Map<string, T.Vector3>(), key = (i: number) => pos[i].toArray().map(v => Math.round(v * 4000)).join()
  pos.forEach((_, i) => { const k = key(i); (sums.get(k) ?? sums.set(k, new T.Vector3()).get(k)!).add(normal[i]) })
  pos.forEach((_, i) => normal[i].copy(sums.get(key(i))!).normalize())

  const geometry = new T.BufferGeometry().setFromPoints(pos)
  geometry.setIndex(tris)
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({side: T.DoubleSide}))
  const ray = new T.Raycaster()
  const hit = (from: T.Vector3, way: T.Vector3) => { ray.set(from, way); return ray.intersectObject(mesh)[0]?.point }

  const neck = boneAt('Bip01_Neck')
  const eyeY = eyes.length ? eyes[0].getCenter(new T.Vector3()).y : boneAt('Bip01_Head').y + .1
  const eyeX = eyes.length ? Math.abs(eyes[0].getCenter(new T.Vector3()).x - neck.x) : .032
  const eyeZ = eyes.length ? eyes[0].max.z : neck.z + .1
  const cx = neck.x
  let nose = v3(cx, eyeY - .035, eyeZ + .02), top = eyeY, back = neck.z, half = .075
  for (const p of pos) {
    top = Math.max(top, p.y)
    if (Math.abs(p.x - cx) < .012 && p.y < eyeY - .015 && p.y > eyeY - .065 && p.z > nose.z) nose = p.clone()
    if (p.y > eyeY - .03) back = Math.min(back, p.z)
    if (Math.abs(p.y - eyeY - .01) < .02) half = Math.max(half, Math.abs(p.x - cx))
  }
  /** The skin seen from the front at this place. */
  const front = (x: number, y: number, fallback = nose.z - .025) => hit(v3(x, y, nose.z + .2), v3(0, 0, -1))?.z ?? fallback
  const mouthY = nose.y - .03
  // The chin: going down the middle, the last place before the surface falls back to the throat.
  let chinY = mouthY - .045
  const lipZ = front(cx, mouthY)
  for (let y = mouthY - .02; y > mouthY - .075; y -= .004) {
    if (front(cx, y, -9) < lipZ - .03) break
    chinY = y
  }
  return {cx, eyeY, eyeX, eyeZ, nose, mouthY, chinY, top, back, half, earZ: (nose.z + back) / 2 - .012, neck, head, pos, normal, tris, front, hit}
}
type Face = ReturnType<typeof faceOf>

interface Grown {p: T.Vector3; n: T.Vector3}
const between = (a: Grown, b: Grown, t: number): Grown => ({p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize()})

/**
 * A layer grown out of the head itself: the triangles where `inside` is positive, cut along its edge, then pushed out
 * along the skin by `thick`. It fits every face and starts on the skin, so nothing looks glued on.
 */
function grow(f: Face, inside: (p: T.Vector3) => number, thick: (p: T.Vector3, depth: number) => number, fine = 1): T.BufferGeometry {
  const p: number[] = [], idx: number[] = [], seen = new Map<string, number>()
  const put = (v: Grown) => {
    const k = v.p.toArray().map(x => Math.round(x * 4000)).join()
    let at = seen.get(k)
    if (at === undefined) {
      seen.set(k, at = p.length / 3)
      const q = v.p.clone().addScaledVector(v.n, thick(v.p, Math.max(0, inside(v.p))))
      p.push(q.x, q.y, q.z)
    }
    return at
  }
  const emit = (poly: Grown[], depth: number) => {
    if (depth) {
      const [a, b, c] = poly, ab = between(a, b, .5), bc = between(b, c, .5), ca = between(c, a, .5)
      for (const t of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) emit(t, depth - 1)
      return
    }
    const cut: Grown[] = []
    for (let i = 0; i < 3; i++) {
      const a = poly[i], b = poly[(i + 1) % 3], da = inside(a.p), db = inside(b.p)
      if (da >= 0) cut.push(a)
      if ((da >= 0) !== (db >= 0)) cut.push(between(a, b, da / (da - db)))
    }
    const at = cut.map(put)
    for (let j = 2; j < at.length; j++) idx.push(at[0], at[j - 1], at[j])
  }
  for (let i = 0; i < f.tris.length; i += 3) {
    const corner = [0, 1, 2].map(j => ({p: f.pos[f.tris[i + j]], n: f.normal[f.tris[i + j]]}))
    // Eyeballs, teeth and tongue lie inside the head.
    if (corner.every(c => c.p.z > f.nose.z - .05 && Math.abs(c.p.x - f.cx) < .03 && Math.abs(c.p.y - f.mouthY) < .012)) continue
    if (corner.some(c => inside(c.p) > -.012)) emit(corner, fine)
  }
  const g = new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.computeVertexNormals()
  return g
}

/** Cheeks, chin and jaw, in front of the ears. Positive inside, in metres from the edge. */
function beardPlace(f: Face) {
  const {smoothstep, lerp, clamp} = T.MathUtils
  return (p: T.Vector3) => {
    const x = Math.abs(p.x - f.cx)
    // The line across the face: under the lip in the middle, up over the cheek to the sideburn.
    const upper = x < .03 ? lerp(f.mouthY - .012, f.mouthY + .004, smoothstep(x, .018, .03)) : lerp(f.mouthY + .004, f.eyeY - .02, clamp((x - .03) / .042, 0, 1) ** 1.6)
    const wavy = Math.sin(p.x * 700) * Math.sin(p.z * 800 + p.y * 300) * .0028 + Math.sin(p.y * 1300 + p.x * 400) * .0012
    return Math.min(upper - p.y + wavy, p.z - f.earZ - .012 + wavy, p.y - f.chinY + .03)
  }
}

/** Thins the colour towards the skin over the last centimetre before an edge, so no plate ends on a hard line. */
function feathered(colour: (p: T.Vector3) => T.Color, inside: (p: T.Vector3) => number) {
  const skin = new T.Color('#70432b'), out = new T.Color()
  return (p: T.Vector3) => out.copy(colour(p)).lerp(skin, T.MathUtils.clamp(1 - inside(p) / .009, 0, 1) * .65)
}

function shortBeard(f: Face, colour: (p: T.Vector3) => T.Color, length: number): T.BufferGeometry {
  const place = beardPlace(f)
  return dress(grow(f, place, (p, d) => {
    const low = T.MathUtils.smoothstep(f.mouthY - p.y, -.01, .05)
    return .0012 + Math.min(1, d / .018) * (length * (.45 + low * .55)) + hash(Math.round(p.x * 420), Math.round(p.y * 420), Math.round(p.z * 420)) * .0011
  }, 2), f.head, feathered(colour, place))
}

/** The part of a long beard that hangs below the chin, ending in locks of unequal length. */
function hangingBeard(f: Face, colour: (p: T.Vector3) => T.Color, long: number): T.BufferGeometry[] {
  const columns = 30, rows = 10, half = .052
  return [0, 1].map(layer => {
    const grid: T.Vector3[][] = []
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, row: T.Vector3[] = []
      for (let c = 0; c <= columns; c++) {
        const u = c / columns * 2 - 1
        const topY = T.MathUtils.lerp(f.chinY + .012, f.mouthY - .004, u * u * u * u)
        const topZ = f.front(f.cx + u * half, topY + .004, f.nose.z - .05) + .006 - layer * .012
        const lock = (c % 3 === 1 ? 1 : .72 + .2 * hash(c, layer)) * (1 - .48 * u * u)
        const y = topY - t * (long * lock + (f.mouthY - f.chinY) * .3)
        const belly = Math.sin(Math.min(1, t * 1.25) * Math.PI) * (.022 - layer * .006) * (1 - u * u * .7)
        const z = T.MathUtils.lerp(topZ, f.nose.z - .012 - layer * .01 - u * u * .028, T.MathUtils.smoothstep(t, 0, .5)) + belly
          + Math.cos(c * 2.1 + t * 7) * .0028 * t
        row.push(v3(f.cx + u * half * (1 - t * t * .45), y, z))
      }
      grid.push(row)
    }
    return dress(sheet(grid), f.head, colour)
  })
}

function moustache(f: Face, colour: (p: T.Vector3) => T.Color, thick: number, droop: number): T.BufferGeometry[] {
  const y = (f.nose.y + f.mouthY) / 2 - .004
  return [-1, 1].map(s => {
    const at = (x: number, height: number, out: number) => v3(f.cx + s * x, height, f.front(f.cx + s * x, height) + out)
    return dress(taper(
      [at(.001, y + .002, .003), at(.012, y + .001, thick * .8), at(.025, y - .006, thick * .6), at(.035, f.mouthY - droop, .002)],
      t => thick * (1 - t * t * .85), 14, 8), f.head, colour)
  })
}

function glasses(f: Face, round: boolean): T.BufferGeometry[] {
  const colour = plain(round ? '#3b2f1f' : '#b9bcc0'), wire = round ? .0015 : .0009
  const w = round ? .0215 : .025, h = round ? .0215 : .0145, y = f.eyeY - (round ? .002 : 0)
  const lensX = f.eyeX + .001, z = Math.max(f.eyeZ + .016, f.front(f.cx + f.eyeX, f.eyeY + .022) + .006)
  const out: T.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    const rim = Array.from({length: 25}, (_, i) => {
      const a = i / 24 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), k = round ? 1 : .55
      return v3(f.cx + s * lensX + Math.sign(c) * Math.abs(c) ** k * w, y + Math.sign(d) * Math.abs(d) ** k * h, z - (c * s > 0 ? c * c * .004 : 0))
    })
    out.push(dress(taper(rim, () => wire, 40, 6), f.head, colour))
    const corner = v3(f.cx + s * (lensX + w), y + .004, z - .004)
    out.push(dress(taper([corner, v3(f.cx + s * (f.half - .004), y + .006, z - .038), v3(f.cx + s * (f.half - .004), y + .006, f.earZ),
      v3(f.cx + s * (f.half - .012), y - .022, f.earZ - .022)], () => .0013, 20, 5), f.head, colour))
  }
  out.push(dress(taper([v3(f.cx - lensX + w, y + .005, z), v3(f.cx, y + .011, z + .003), v3(f.cx + lensX - w, y + .005, z)], () => wire, 10, 6), f.head, colour))
  return out
}

/** Where hair grows: above the brow in front, above the ear at the sides, down to the nape behind. */
function scalpPlace(f: Face) {
  const {smoothstep, lerp} = T.MathUtils
  return (p: T.Vector3) => {
    const sideways = Math.abs(p.x - f.cx)
    const forward = smoothstep(p.z, f.earZ - .01, f.nose.z - .045)
    const backward = smoothstep(f.earZ - p.z, .012, .045)
    const line = lerp(lerp(f.eyeY + .022, f.eyeY - .06, backward), f.eyeY + .05 + Math.max(0, sideways - .04) * .5, forward)
    return p.y - line + Math.sin(p.x * 560 + p.z * 210) * .0035 + Math.sin(p.z * 640 - p.x * 330) * .002
  }
}

const hairLayer = (f: Face, thick: number, colour: (p: T.Vector3) => T.Color) =>
  dress(grow(f, scalpPlace(f), (p, d) => .0015 + Math.min(1, d / .02) * thick + hash(Math.round(p.x * 300), Math.round(p.y * 300), Math.round(p.z * 300)) * .0008), f.head, feathered(colour, scalpPlace(f)))

/** Short thick curls: a full layer with many small locks standing out of it. */
function curls(f: Face): T.BufferGeometry[] {
  const colour = strands('#120d0b', '#35271f', .2)
  const layer = grow(f, scalpPlace(f), (_, d) => .002 + Math.min(1, d / .025) * .014)
  const pos = layer.getAttribute('position'), normal = layer.getAttribute('normal')
  const locks: T.BufferGeometry[] = [], taken: T.Vector3[] = []
  for (let n = 0; n < pos.count && taken.length < 150; n++) {
    const i = (n * 37) % pos.count, p = v3(pos.getX(i), pos.getY(i), pos.getZ(i))
    if (scalpPlace(f)(p) < .002 || taken.some(q => q.distanceToSquared(p) < .016 ** 2)) continue
    taken.push(p)
    const out = v3(normal.getX(i), normal.getY(i), normal.getZ(i))
    const lock = new T.TorusGeometry(.0065, .0038, 4, 6, Math.PI * 1.6)
    lock.applyQuaternion(new T.Quaternion().setFromUnitVectors(v3(0, 0, 1), out))
      .applyQuaternion(new T.Quaternion().setFromAxisAngle(out, hash(i, 3) * 6.28))
    lock.translate(p.x + out.x * .002, p.y + out.y * .002, p.z + out.z * .002)
    locks.push(dress(lock, f.head, colour))
  }
  return [dress(layer, f.head, feathered(colour, scalpPlace(f))), ...locks]
}

/** Long hair drawn up into a knot on the top of the head, the old Kerala way. */
function knot(f: Face): T.BufferGeometry[] {
  const colour = strands('#45413d', '#8f8b84', .4, 4)
  const at = v3(f.cx + .022, f.top + .02, f.back + .07)
  const bun = new T.SphereGeometry(1, 28, 18)
  const p = bun.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), wrap = 1 + Math.sin(a * 3 + p.getY(i) * 9) * .09
    p.setXYZ(i, p.getX(i) * .043 * wrap, p.getY(i) * .032, p.getZ(i) * .043 * wrap)
  }
  bun.computeVertexNormals()
  bun.rotateZ(-.25).translate(at.x, at.y, at.z)
  const tie = new T.TorusGeometry(.031, .0045, 8, 28).rotateX(Math.PI / 2).rotateZ(-.25).translate(at.x + .006, at.y - .02, at.z)
  return [hairLayer(f, .008, colour), dress(bun, f.head, colour), dress(tie, f.head, plain('#7c6a4e'))]
}

/** Cloth wound round the head: a crown and bands laid across each other. */
function turban(f: Face): T.BufferGeometry[] {
  const base = new T.Color('#e9e5da'), shade = base.clone().multiplyScalar(.82), out = new T.Color()
  const folds = (p: T.Vector3) => out.copy(base).lerp(shade, T.MathUtils.smoothstep(Math.sin(p.y * 520 + p.x * 90), .45, 1))
  const low = f.eyeY + .034, high = Math.max(f.top + .03, low + .09)
  const cz = (f.nose.z - .02 + f.back) / 2, rx = f.half + .008, rz = (f.nose.z - .012 - f.back) / 2 + .01
  const crown = new T.LatheGeometry([[.98, 0], [1.08, .22], [1.12, .48], [1.02, .72], [.78, .9], [.45, .99], [0, 1.02]]
    .map(([r, y]) => new T.Vector2(r, y * (high - low))), 40).scale(rx, 1, rz).rotateX(-.12).translate(f.cx, low, cz)
  const parts = [dress(crown, f.head, folds)]
  // Each band goes all round, tipped its own way.
  for (const [up, size, tipX, tipZ] of [[.006, 1.04, -.13, 0], [.03, 1.08, -.05, .16], [.042, 1.08, -.16, -.17], [.062, .98, -.1, .1]]) {
    const ring = Array.from({length: 49}, (_, i) => {
      const a = i / 48 * Math.PI * 2 + Math.PI
      return v3(Math.sin(a) * rx * size, Math.sin(a) * rx * tipZ + Math.cos(a) * rz * -tipX, Math.cos(a) * rz * size).add(v3(f.cx, low + up, cz))
    })
    parts.push(dress(taper(ring, t => .0135 + Math.sin(t * Math.PI * 6) * .0015, 64, 9), f.head, folds))
  }
  // The end hangs at the back.
  const tail = sheet(Array.from({length: 8}, (_, r) => Array.from({length: 5}, (_, c) => {
    const t = r / 7
    const x = f.cx + .028 + (c / 4 - .5) * (.036 + t * .022), y = low + .03 - t * .17
    // It lies on the hair and the back of the neck.
    const skin = f.hit(v3(x, y, f.back - .2), v3(0, 0, 1))?.z ?? f.neck.z - .06
    return v3(x, y, T.MathUtils.lerp(cz - rz - .008, skin - .011, T.MathUtils.smoothstep(t, .05, .4)) + Math.cos(c * 2.4) * .002)
  })))
  parts.push(dress(tail, f.head, folds))
  return parts
}

interface Hit {point: T.Vector3; distance: number; bones: number[]; shares: number[]}
type Cast = (from: T.Vector3, way: T.Vector3) => Hit | undefined

/** Rays find this shape, and say which bones carry the place they strike. */
function caster(list: T.BufferGeometry[]): Cast {
  const ray = new T.Raycaster()
  const meshes = list.map(g => new T.Mesh(g, new T.MeshBasicMaterial({side: T.DoubleSide})))
  return (from, way) => {
    ray.set(from, way)
    const found = ray.intersectObjects(meshes, false)[0]
    if (!found) return
    const g = (found.object as T.Mesh).geometry, j = g.getAttribute('skinIndex'), w = g.getAttribute('skinWeight')
    const at = [found.face!.a, found.face!.b, found.face!.c], p = g.getAttribute('position'), q = new T.Vector3()
    const v = at.reduce((best, i) => q.fromBufferAttribute(p, i).distanceTo(found.point) < new T.Vector3().fromBufferAttribute(p, best).distanceTo(found.point) ? i : best, at[0])
    return {point: found.point, distance: found.distance, bones: [0, 1, 2, 3].map(k => j.getComponent(v, k)), shares: [0, 1, 2, 3].map(k => w.getComponent(v, k))}
  }
}

/** The body's meshes of one kind, standing as modelled; `keep` chooses triangles by how much of them is arm. */
function meshesOf({scene}: Wearer, suffix: '_body' | '_head', keep: (arm: number) => boolean = () => true): T.BufferGeometry[] {
  const out: T.BufferGeometry[] = []
  scene.traverse(o => {
    if (!isSkinned(o) || !(o.material as T.Material).name.endsWith(suffix)) return
    const joints = o.geometry.getAttribute('skinIndex'), weights = o.geometry.getAttribute('skinWeight'), all = o.geometry.index!
    const arm = (v: number) => {
      let w = 0
      for (let k = 0; k < 4; k++) if (/UpperArm|Forearm|Hand|Finger/.test(o.skeleton.bones[joints.getComponent(v, k)]?.name ?? '')) w += weights.getComponent(v, k)
      return w
    }
    const kept: number[] = []
    for (let i = 0; i < all.count; i += 3) {
      const t = [all.getX(i), all.getX(i + 1), all.getX(i + 2)]
      if (keep(Math.max(...t.map(arm)))) kept.push(...t)
    }
    const g = new T.BufferGeometry().setFromPoints(Array.from({length: joints.count}, (_, i) => o.getVertexPosition(i, new T.Vector3())))
    g.setIndex(kept)
    g.setAttribute('skinIndex', joints)
    g.setAttribute('skinWeight', weights)
    out.push(g)
  })
  return out
}

const trunkOf = (w: Wearer) => caster(meshesOf(w, '_body', arm => arm <= .6))
const boneAt = ({skeleton}: Wearer, name: string) => skeleton.getBoneByName(name)!.getWorldPosition(new T.Vector3())

interface Point {p: T.Vector3; bones: number[]; shares: number[]}

/** Rows of points joined into one smooth surface; `round` closes each row on itself. */
function surface(grid: Point[][], round: boolean, colour?: (i: number, j: number) => T.Color): T.BufferGeometry {
  const w = grid[0].length, index: number[] = []
  for (let i = 1; i < grid.length; i++) for (let j = round ? 0 : 1; j < w; j++) {
    const d = i * w + j, left = i * w + (j + w - 1) % w
    index.push(left - w, d - w, left, d - w, d, left)
  }
  const flat = grid.flat(), g = new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position', new T.Float32BufferAttribute(flat.flatMap(v => v.p.toArray()), 3))
  if (colour) g.setAttribute('color', new T.Float32BufferAttribute(grid.flatMap((row, i) => row.flatMap((_, j) => colour(i, j).toArray())), 3))
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(flat.flatMap(v => v.bones), 4))
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(flat.flatMap(v => v.shares), 4))
  g.computeVertexNormals()
  return g
}

/** Fills places a ray missed from their neighbours, then eases out hollows and bumps without sinking under the body. */
function ease(r: number[][], round: boolean, outward = 4) {
  const rows = r.length, cols = r[0].length
  const near = (i: number, j: number) => [r[i - 1]?.[j], r[i + 1]?.[j], r[i][round ? (j + 1) % cols : j + 1], r[i][round ? (j + cols - 1) % cols : j - 1]]
    .filter(v => v !== undefined && !Number.isNaN(v))
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
  for (let pass = 0; pass < rows + cols && r.some(row => row.some(Number.isNaN)); pass++) {
    const found: [number, number, number][] = []
    r.forEach((row, i) => row.forEach((v, j) => { if (Number.isNaN(v) && near(i, j).length) found.push([i, j, mean(near(i, j))]) }))
    for (const [i, j, v] of found) r[i][j] = v
  }
  for (let pass = 0; pass < outward + 2; pass++) for (let i = 1; i < rows - 1; i++) for (let j = 0; j < cols; j++) {
    const m = mean(near(i, j))
    r[i][j] = pass < outward ? Math.max(r[i][j], m) : (r[i][j] + m) / 2
  }
}

/** One ring per height round a standing axis: how far the body reaches in each direction. */
function rings(cast: Cast, x: number, z: number, heights: number[], sides: number, reach: number) {
  const hits = heights.map(y => Array.from({length: sides}, (_, j) => {
    const a = j / sides * Math.PI * 2, way = v3(Math.sin(a), 0, Math.cos(a))
    return cast(v3(x, y, z).addScaledVector(way, reach), way.clone().negate())
  }))
  return {hits, r: hits.map(row => row.map(h => h && h.distance < reach ? reach - h.distance : NaN))}
}

/** The neck as a ring of distances, measured on the head's own mesh. */
function neckRing(w: Wearer, sides: number) {
  const neck = boneAt(w, 'Bip01_Neck')
  const y = neck.y + .03, {hits, r} = rings(caster(meshesOf(w, '_head')), neck.x, neck.z + .005, [y - .001, y, y + .001], sides, .15)
  ease(r, true, 0)
  return {neck, y, r: r[1].map(v => Math.min(v, .075)), hit: hits[1].find(Boolean)}
}

/** The open lower edge of the head's mesh, one point for each direction: what a neck of our own has to meet. */
function neckEdge(w: Wearer, sides: number): T.Vector3[] | undefined {
  const neck = boneAt(w, 'Bip01_Neck')
  const uses = new Map<string, {a: T.Vector3; b: T.Vector3; n: number}>(), key = (p: T.Vector3) => p.toArray().map(v => Math.round(v * 2000)).join()
  for (const g of meshesOf(w, '_head')) {
    const p = g.getAttribute('position'), index = g.index!
    for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k++) {
      const a = new T.Vector3().fromBufferAttribute(p, index.getX(i + k)), b = new T.Vector3().fromBufferAttribute(p, index.getX(i + (k + 1) % 3))
      const id = [key(a), key(b)].sort().join('|'), found = uses.get(id)
      if (found) found.n++
      else uses.set(id, {a, b, n: 1})
    }
  }
  const open = [...uses.values()].filter(e => e.n === 1).flatMap(e => [0, .25, .5, .75].map(t => e.a.clone().lerp(e.b, t)))
    .filter(p => p.y < neck.y + .09 && p.y > neck.y - .09 && Math.hypot(p.x - neck.x, p.z - neck.z) < .13)
  if (open.length < 12) return
  const angle = (p: T.Vector3) => Math.atan2(p.x - neck.x, p.z - neck.z - .01)
  return Array.from({length: sides}, (_, j) => {
    const a = j / sides * Math.PI * 2
    const off = (p: T.Vector3) => Math.abs(Math.atan2(Math.sin(angle(p) - a), Math.cos(angle(p) - a)))
    return open.reduce((best, p) => off(p) < off(best) ? p : best, open[0])
  })
}

const around = (x: number, y: number, z: number, j: number, sides: number, radius: number) => {
  const a = j / sides * Math.PI * 2
  return v3(x + Math.sin(a) * radius, y, z + Math.cos(a) * radius)
}

/**
 * Which bones carry a place on the back and chest. The bare skin and the cloth lying on it both ask here, so they bend
 * together and neither shows through the other, and a swinging arm never drags either.
 */
function carriedBy(w: Wearer) {
  const {smoothstep} = T.MathUtils
  const neck = boneAt(w, 'Bip01_Neck'), shoulder = boneAt(w, 'Bip01_L_UpperArm'), waist = boneAt(w, 'Bip01_Pelvis').y + .1
  const bone = (name: string) => Math.max(0, w.skeleton.bones.findIndex(b => b.name === name))
  const spine = bone('Bip01_Spine'), mid = bone('Bip01_Spine1'), chest = bone('Bip01_Spine2')
  const clavicles = [bone('Bip01_L_Clavicle'), bone('Bip01_R_Clavicle')], left = Math.sign(shoulder.x - neck.x)
  return (p: T.Vector3) => {
    const low = 1 - smoothstep(p.y, waist - .04, waist + .08), up = smoothstep(p.y, waist + .08, shoulder.y - .08)
    const out = .45 * smoothstep(Math.abs(p.x - neck.x), .05, .16) * up
    const clavicle = clavicles[Math.sign(p.x - neck.x) === left ? 0 : 1]
    return {bones: [chest, mid, clavicle, spine], shares: [up * (1 - out), (1 - up) * (1 - low), up * out, (1 - up) * low]}
  }
}

/**
 * A bare chest, back and shoulders of our own: the body's shirt has a button line, hems and a collar modelled into it, so
 * it is left off and this smooth skin takes its place, the same size, running up into the neck.
 */
function torso(w: Wearer): T.BufferGeometry {
  const sides = 40, collar = neckRing(w, sides), {neck} = collar
  const x = neck.x, z = neck.z - .015, pelvis = boneAt(w, 'Bip01_Pelvis').y
  const shoulder = boneAt(w, 'Bip01_L_UpperArm'), slope = shoulder.y - .02, widest = Math.abs(shoulder.x - neck.x) - .004
  const carried = carriedBy(w)
  // It starts just inside the waist of the mundu, a little narrower there, so that it never shows through.
  const heights = Array.from({length: 30}, (_, i) => T.MathUtils.lerp(pelvis + .055, slope, i / 29))
  const {r} = rings(trunkOf(w), x, z, heights, sides, .35)
  ease(r, true, 3)
  const grid: Point[][] = heights.map((y, i) => r[i].map((radius, j) => {
    const p = around(x, y, z, j, sides, radius - .012 * Math.max(0, 1 - i / 5))
    // Never wider than the shoulder joints, where the arms take over.
    p.x = T.MathUtils.clamp(p.x, neck.x - widest, neck.x + widest)
    return {p, ...carried(p)}
  }))
  // From the shoulders up to the neck: a plain slope, so that no collar shows its shape.
  const top = grid[grid.length - 1], head = collar.hit!, edge = neckEdge(w, sides)
  for (let k = 1; k <= 8; k++) {
    const t = k / 8
    grid.push(top.map((from, j) => {
      // Just inside the head's own lower edge, and a little up behind it, so that no gap can open.
      const to = edge ? edge[j].clone().lerp(v3(neck.x, edge[j].y, neck.z + .01), .08).setY(edge[j].y + .005)
        : around(neck.x, collar.y, neck.z + .005, j, sides, collar.r[j] - .003)
      const across = 1 - (1 - t) ** 2.2
      const p = v3(T.MathUtils.lerp(from.p.x, to.x, across), T.MathUtils.lerp(from.p.y, to.y, t ** 1.35), T.MathUtils.lerp(from.p.z, to.z, across))
      return {p, ...(t < .8 ? carried(p) : {bones: head.bones, shares: head.shares})}
    }))
  }
  return surface(grid, true)
}

/** A bare arm, shoulder to wrist, so that no sleeve is left on it. */
function arm(w: Wearer, side: 'L' | 'R'): T.BufferGeometry {
  const at = (part: string) => boneAt(w, `Bip01_${side}_${part}`)
  const index = (part: string) => w.skeleton.bones.findIndex(b => b.name === `Bip01_${side}_${part}`)
  const shoulder = at('UpperArm'), elbow = at('Forearm'), wrist = at('Hand')
  const upper = index('UpperArm'), lower = index('Forearm'), clavicle = index('Clavicle'), hand = index('Hand')
  const sides = 18, grid: Point[][] = []
  // Distance along the arm in two lengths (0 shoulder, 1 elbow, 2 wrist) and how thick it is there.
  const profile = [[-.2, .001], [-.07, .046], [.08, .054], [.3, .047], [.6, .045], [.85, .037], [1, .034], [1.2, .039], [1.45, .035], [1.75, .028], [2, .025], [2.08, .024]]
  const size = T.MathUtils.clamp(shoulder.distanceTo(elbow) / .28, .9, 1.12)
  for (let i = 0; i <= 30; i++) {
    const t = -.2 + i / 30 * 2.28
    const k = Math.max(0, profile.findIndex(p => p[0] >= t) - 1), [a, ra] = profile[k], [b, rb] = profile[k + 1]
    const radius = T.MathUtils.lerp(ra, rb, T.MathUtils.clamp((t - a) / (b - a), 0, 1)) * size
    const from = t < 1 ? shoulder : elbow, to = t < 1 ? elbow : wrist
    const centre = from.clone().lerp(to, t < 1 ? t : t - 1)
    const along = to.clone().sub(from).normalize()
    const u = v3(0, 0, 1).addScaledVector(along, -along.z).normalize(), v = along.clone().cross(u)
    const share = t < .25 ? [[upper, T.MathUtils.clamp(.45 + t * 2.2, .3, 1)], [clavicle, 0]]
      : t < 1.75 ? [[lower, T.MathUtils.smoothstep(t, .8, 1.2)], [upper, 0]] : [[hand, T.MathUtils.smoothstep(t, 1.75, 2.1)], [lower, 0]]
    share[1][1] = 1 - share[0][1]
    grid.push(Array.from({length: sides}, (_, j) => {
      const c = j / sides * Math.PI * 2
      return {p: centre.clone().addScaledVector(u, Math.cos(c) * radius).addScaledVector(v, Math.sin(c) * radius),
        bones: [share[0][0], share[1][0], 0, 0], shares: [share[0][1], share[1][1], 0, 0]}
    }))
  }
  const g = surface(grid, true)
  // The two arms run opposite ways: the surface must face outwards on both.
  const n = g.getAttribute('normal'), p = g.getAttribute('position'), i = 15 * sides
  if (v3(n.getX(i), n.getY(i), n.getZ(i)).dot(v3(p.getX(i), p.getY(i), p.getZ(i)).sub(grid[15].reduce((sum, q) => sum.add(q.p), v3(0, 0, 0)).divideScalar(sides))) < 0) {
    g.setIndex([...g.index!.array].reverse())
    g.computeVertexNormals()
  }
  return g
}

/**
 * A length of cloth over one shoulder: up the front from `from`, over the top, down the back to `to`. Each end is given
 * as sideways from the middle, height above the waist and width. It is a smooth strip of its own, a finger above `on`.
 */
function shawl(w: Wearer, on: Cast, side: 1 | -1, from: [number, number, number], to: [number, number, number], border: string): T.BufferGeometry {
  const {lerp, smoothstep} = T.MathUtils
  const neck = boneAt(w, 'Bip01_Neck'), shoulder = boneAt(w, 'Bip01_L_UpperArm'), waist = boneAt(w, 'Bip01_Pelvis').y + .1
  const over = {x: (shoulder.x - neck.x) * .58, wide: .09}
  const axisY = shoulder.y - .09, axisZ = neck.z - .02, reach = .4
  const across = [-.5, -.46, -.452, -.36, -.27, -.18, -.09, 0, .09, .18, .27, .36, .452, .46, .5]
  const steps: {aim: T.Vector3; way: T.Vector3; s: number; t: number}[][] = []
  const rows = 48
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    steps.push(across.map(s => {
      const u = t < .4 ? t / .4 : t < .6 ? 1 : 1 - (t - .6) / .4, end = t < .5 ? from : to
      const x = neck.x + side * lerp(end[0], over.x, u) + s * lerp(end[2], over.wide, u)
      const a = smoothstep(t, .4, .6) * Math.PI
      const y = t < .4 || t > .6 ? lerp(waist + end[1], axisY, u) : axisY
      return {aim: v3(x, y, axisZ), way: v3(0, Math.sin(a), Math.cos(a)), s, t}
    }))
  }
  const hits = steps.map(row => row.map(({aim, way}) => on(aim.clone().addScaledVector(way, reach), way.clone().negate())))
  const r = hits.map(row => row.map(h => h && h.distance < reach ? reach - h.distance : NaN))
  ease(r, false, 8)
  const carried = carriedBy(w)
  const grid: Point[][] = steps.map((row, i) => row.map(({aim, way, s, t}, j) => {
    const fold = Math.cos(s * 24) * .0045 + Math.sin(t * 19 + s * 5) * .0016
    const p = aim.clone().addScaledVector(way, r[i][j] + .019 + fold)
    return {p, ...carried(p)}
  }))
  const base = new T.Color('#ebe6d9'), edge = new T.Color(border)
  return surface(grid, false, (_, j) => j < 2 || j > across.length - 3 ? edge : base.clone().multiplyScalar(.93 + .07 * Math.cos(across[j] * 24)))
}

/** Small round buttons down the closed front of a jacket. */
function buttons(w: Wearer): T.BufferGeometry[] {
  const at = (name: string) => w.skeleton.getBoneByName(name)!.getWorldPosition(new T.Vector3())
  const neck = at('Bip01_Neck'), waist = at('Bip01_Pelvis').y + .078, cast = trunkOf(w), out: T.BufferGeometry[] = []
  for (let i = 0; i < 5; i++) {
    const y = neck.y - .12 - i * (neck.y - .15 - waist) / 4
    const found = cast(v3(neck.x, y, neck.z + .7), v3(0, 0, -1))
    if (!found) continue
    const bone = found.bones[found.shares.indexOf(Math.max(...found.shares))]
    out.push(dress(new T.SphereGeometry(.0085, 10, 8).scale(1, 1, .55).translate(neck.x, y, found.point.z + .019), bone, plain('#3d2a1c')))
  }
  return out
}

/**
 * Something held in a hand. It is shaped where the hand is while standing, then moved back to the pose the body was
 * modelled in, so that the bone carries it to the right place.
 */
function held(w: Wearer, boneName: string, make: (hand: T.Vector3) => [T.BufferGeometry, string][]): T.BufferGeometry[] {
  const posed = clone(w.scene)
  const mixer = new T.AnimationMixer(posed)
  const idle = T.AnimationClip.findByName(w.clips, 'idle_breathe') ?? T.AnimationClip.findByName(w.clips, 'idle')
  mixer.clipAction(idle!).play()
  mixer.update(.01)
  posed.updateMatrixWorld(true)
  const now = posed.getObjectByName(boneName)!
  const index = w.skeleton.bones.findIndex(b => b.name === boneName)
  const back = w.skeleton.bones[index].matrixWorld.clone().multiply(now.matrixWorld.clone().invert())
  const palm = now.getWorldPosition(new T.Vector3())
  const finger = posed.getObjectByName(boneName.replace('Hand', 'Finger2'))
  if (finger) palm.lerp(finger.getWorldPosition(new T.Vector3()), .75)
  return make(palm).map(([g, hex]) => dress(g, index, plain(hex)).applyMatrix4(back))
}

/** Everything a character wears over the body it is made from. */
export function costumeParts(id: CostumeId, w: Wearer): Part[] {
  const f = faceOf(w)
  const face = (list: T.BufferGeometry[]) => list.map(geometry => ({geometry, group: 'face' as const}))
  const hair = (list: T.BufferGeometry[]) => list.map(geometry => ({geometry, group: 'hair' as const}))
  const prop = (list: T.BufferGeometry[]) => list.map(geometry => ({geometry, group: 'prop' as const}))
  if (id === 'gandhiji') {
    const white = strands('#a5a19b', '#e8e5df', .65, 1)
    return [...face([...glasses(f, true), ...moustache(f, white, .0068, .006)]),
      ...prop(held(w, 'Bip01_R_Hand', hand => [
        [new T.CylinderGeometry(.0125, .0095, hand.y + .05, 10).translate(hand.x - .012, (hand.y + .05) / 2, hand.z + .012), '#6b4a2b'],
        [new T.SphereGeometry(.018, 12, 10).translate(hand.x - .012, hand.y + .055, hand.z + .012), '#563a20'],
      ]))]
  }
  if (id === 'ezhuthachan') {
    const grey = strands('#8b877f', '#d9d5cc', .6, 2)
    return [...face([shortBeard(f, grey, .011), ...hangingBeard(f, grey, .2), ...moustache(f, grey, .0062, .016)]), ...hair(knot(f)),
      ...prop(held(w, 'Bip01_L_Hand', hand => {
        const leaves: [T.BufferGeometry, string][] = []
        // A bundle of palm leaves between two boards, tied with a cord.
        for (let i = 0; i < 9; i++) leaves.push([new T.BoxGeometry(.05, .0062, .27).translate(hand.x + .012, hand.y - .03 + i * .0066, hand.z + .02),
          i === 0 || i === 8 ? '#5a3a20' : i % 2 ? '#c9ad72' : '#b39457'])
        for (const dz of [-.06, .1]) leaves.push([new T.BoxGeometry(.054, .064, .007).translate(hand.x + .012, hand.y - .004, hand.z + dz), '#7a2a20'])
        return leaves
      }))]
  }
  if (id === 'modi') {
    const white = strands('#a9a59e', '#e6e3dc', .7, 3)
    return face([...glasses(f, false), shortBeard(f, white, .0062), ...moustache(f, white, .0055, .008)])
  }
  if (id === 'escobar') return [...face(moustache(f, strands('#0f0b09', '#2d211b', .25, 5), .0092, .012)), ...hair(curls(f))]
  const dark = strands('#120e0c', '#3d3631', .4, 6)
  const chin = strands('#3a3430', '#a29c92', .55, 7)
  return [...face([shortBeard(f, dark, .012), ...hangingBeard(f, (p: T.Vector3) => Math.abs(p.x - f.cx) < .019 ? chin(p) : dark(p), .17),
    ...moustache(f, dark, .0062, .02)]), ...hair(turban(f))]
}

/** Cloth that belongs to the body and stays on in the saddle. */
export function costumeCloth(id: CostumeId, w: Wearer, skin: T.BufferGeometry[] = []): T.BufferGeometry[] {
  if (STYLES[id].bare) {
    // The shawl lies on the bare skin made above.
    const on = caster(skin)
    if (id === 'gandhiji') return [1, -1].map(side => shawl(w, on, side as 1 | -1, [.062, .01, .105], [.058, 0, .115], '#c9bfa4'))
    return [shawl(w, on, 1, [-.075, .01, .11], [.05, .01, .13], '#9c7b3c')]
  }
  if (!STYLES[id].jacket) return []
  // A band collar, which also closes the gap between the neck and the shirt. A closed jacket carries its own colour up to
  // it, over the points the body's shirt and collar leave under the throat.
  const sides = 32, collar = neckRing(w, sides), {neck} = collar, head = collar.hit!, cast = trunkOf(w)
  const colour = new T.Color(STYLES[id].top!), closed = STYLES[id].jacket!.buttons
  const coat = new T.Color(closed ? STYLES[id].coat! : STYLES[id].top!)
  const profile = [[-.09, 1.5], [-.065, 1.5], [-.035, 1.25], [-.008, 1.11], [.022, 1.05]]
  const reach = profile.map(([up, wide]) => collar.r.map((radius, j) => {
    let out = radius * wide + .003
    // Under the throat it stands just clear of the chest.
    const front = Math.cos(j / sides * Math.PI * 2)
    if (closed && front > .6 && up < 0) {
      const from = around(neck.x, neck.y + up, neck.z + .005, j, sides, .35)
      const found = cast(from, v3(neck.x - from.x, 0, neck.z + .005 - from.z).normalize())
      if (found) out = Math.max(out, Math.min(.35 - found.distance + .02, out + .07))
    }
    return out
  }))
  ease(reach, true, 3)
  const ring = (i: number) => reach[i].map((radius, j) =>
    ({p: around(neck.x, neck.y + profile[i][0], neck.z + .005, j, sides, radius), bones: head.bones, shares: head.shares}))
  const edge = neckEdge(w, sides)
  const inner = collar.r.map((radius, j) => ({
    p: edge ? edge[j].clone().lerp(v3(neck.x, edge[j].y, neck.z + .01), .08).setY(edge[j].y + .005) : around(neck.x, neck.y + .03, neck.z + .005, j, sides, radius - .003),
    bones: head.bones, shares: head.shares,
  }))
  // The ring at the change of colour is there twice, so the edge is a clean line.
  const tones = [coat, coat, coat, coat, colour, colour, colour.clone().multiplyScalar(.9), new T.Color('#4a2d1e')]
  const band = surface([ring(0), ring(1), ring(2), ring(3), ring(3), ring(4), ring(4), inner], true, i => tones[i])
  return closed ? [band, ...buttons(w)] : [band]
}

/** Bare skin of our own, in place of the shirt: the torso first. */
export function costumeSkin(id: CostumeId, w: Wearer): T.BufferGeometry[] {
  return STYLES[id].bare ? [torso(w), arm(w, 'L'), arm(w, 'R')] : []
}

/** Join parts into the one shape a single draw call shows. */
export const joinParts = (list: T.BufferGeometry[]) => list.length ? mergeGeometries(list)! : null
