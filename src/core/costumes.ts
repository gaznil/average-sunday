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
  modi: {ownHair: true, hair: '#d6d2ca', top: '#eae7df', coat: '#a86a3c', pants: '#e6e2d8', belt: 0, kurta: '#eae7df', weave: .2,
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
    return Math.min(upper - p.y + wavy, p.z - f.earZ - .012 + wavy, p.y - f.chinY + .018)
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
  }, 1), f.head, feathered(colour, place))
}

/** The part of a long beard that hangs below the chin, ending in locks of unequal length. */
function hangingBeard(f: Face, colour: (p: T.Vector3) => T.Color, long: number): T.BufferGeometry[] {
  const columns = 24, rows = 8, half = .052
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
  const y = (f.nose.y + f.mouthY) / 2 - .004, half = .034
  // `u` runs from one end to the other. The height follows the upper lip: full in the middle, falling to the corners.
  const line = (u: number) => y + .002 * (1 - u * u) - (y - f.mouthY + droop) * Math.abs(u) ** 2.6
  const at = (u: number, up: number, out: number) => {
    const x = f.cx + u * half, height = line(u) + up
    return v3(x, height, f.front(x, height) + out)
  }
  const body = (u: number) => thick * (1 - .8 * u * u * u * u)
  // One piece right across, so no dark line parts it, its outline broken up like the outside of a bunch of hair.
  const roll = taper(Array.from({length: 9}, (_, i) => at(i / 4 - 1, 0, body(i / 4 - 1) * .55)), t => body(t * 2 - 1) * (.86 + .14 * Math.sin(t * 150)), 22, 6)
  const hairs = Array.from({length: 26}, (_, i) => {
    const u = (i + .5) / 13 - 1, side = Math.sign(u), r = body(u), lean = side * (.1 + hash(i, 7) * .12)
    return dress(taper([at(u - lean * .3, r * .75, r * .55), at(u + lean * .4, 0, r * 1.5 + .0004), at(u + lean, -r * (1 + hash(i, 9) * .7), r * .5)],
      t => .00115 * (1 - t * .85), 3, 3), f.head, colour)
  })
  return [dress(roll, f.head, colour), ...hairs]
}

/** Short white hair combed back flat: a thin close layer and many fine strands lying along it from brow to nape. */
function combed(f: Face, colour: (p: T.Vector3) => T.Color): T.BufferGeometry[] {
  const usual = scalpPlace(f), {smoothstep} = T.MathUtils
  // It comes lower at the temples and the nape than other hair, over what the face's picture has of its own; not over the ears.
  const place = (p: T.Vector3) => {
    const ear = Math.abs(p.x - f.cx) > f.half - .006 && p.y < f.eyeY + .016 && Math.abs(p.z - f.earZ) < .026
    return ear ? -.02 : usual(p) + .023 * (1 - smoothstep(p.z, f.earZ + .035, f.nose.z - .028))
  }
  const layer = grow(f, place, (_, d) => .0012 + smoothstep(d, 0, .02) * .0026, 0)
  const at = layer.getAttribute('position'), taken: T.Vector3[] = [], strandsOf: T.BufferGeometry[] = []
  const middle = v3(f.cx, f.eyeY + .02, (f.nose.z + f.back) / 2)
  /** The same way from the middle of the skull, `lift` above the skin. */
  const onSkin = (q: T.Vector3, lift: number) => {
    const way = q.clone().sub(middle).normalize()
    const found = f.hit(middle.clone().addScaledVector(way, .3), way.clone().negate())
    return found ? found.addScaledVector(way, lift) : q
  }
  const tones = ['#f4f2ec', '#a5a097', '#87827a']
  for (let n = 0; n < at.count && taken.length < 115; n++) {
    const p = new T.Vector3().fromBufferAttribute(at, (n * 41) % at.count)
    if (place(p) < .004 || taken.some(q => q.distanceToSquared(p) < .0105 ** 2)) continue
    taken.push(p)
    // Back and a little down; beside the parting, away from it.
    const side = p.x - f.cx > .03 ? .007 : -.001
    const step = (k: number) => p.clone().add(v3(side * k, -.004 * k * k, -.012 * k))
    const points = [onSkin(p, .0038), onSkin(step(1.5), .0054), onSkin(step(3.1), .004)]
    if (points.some(q => place(q) < -.004)) continue
    strandsOf.push(dress(taper(points, t => .0013 * (1 - t * .7), 2, 2), f.head, plain(tones[n % 3])))
  }
  return [dress(layer, f.head, feathered(colour, place)), ...strandsOf]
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
    out.push(dress(taper(rim, () => wire, 28, 5), f.head, colour))
    const corner = v3(f.cx + s * (lensX + w), y + .004, z - .004)
    out.push(dress(taper([corner, v3(f.cx + s * (f.half - .004), y + .006, z - .038), v3(f.cx + s * (f.half - .004), y + .006, f.earZ),
      v3(f.cx + s * (f.half - .012), y - .022, f.earZ - .022)], () => .0013, 14, 4), f.head, colour))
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

/** The head's own lower edge: its vertices in order round the neck, with the normals, weights and colour they have. */
function neckLoop(w: Wearer) {
  const neck = boneAt(w, 'Bip01_Neck')
  const key = (p: T.Vector3) => p.toArray().map(v => Math.round(v * 2000)).join()
  interface Edge {p: T.Vector3; normal: T.Vector3; bones: number[]; shares: number[]; texel: T.Color; next: Set<string>}
  const points = new Map<string, Edge>(), uses = new Map<string, number>(), normals = new Map<string, T.Vector3>()
  w.scene.traverse(o => {
    if (!isSkinned(o) || !(o.material as T.Material).name.endsWith('_head')) return
    const g = o.geometry, index = g.index!, uv = g.getAttribute('uv'), n = g.getAttribute('normal')
    const joints = g.getAttribute('skinIndex'), weights = g.getAttribute('skinWeight')
    const image = (o.material as T.MeshStandardMaterial).map!.image as ImageBitmap
    const canvas = new OffscreenCanvas(256, 256), ctx = canvas.getContext('2d', {willReadFrequently: true})!
    ctx.drawImage(image, 0, 0, 256, 256)
    const texels = ctx.getImageData(0, 0, 256, 256).data
    const at = (i: number) => o.getVertexPosition(i, new T.Vector3())
    for (let i = 0; i < n.count; i++) {
      const k = key(at(i))
      ;(normals.get(k) ?? normals.set(k, new T.Vector3()).get(k)!).add(v3(n.getX(i), n.getY(i), n.getZ(i)))
    }
    for (let t = 0; t < index.count; t += 3) for (let c = 0; c < 3; c++) {
      const ends = [index.getX(t + c), index.getX(t + (c + 1) % 3)], keys = ends.map(i => key(at(i)))
      const id = [...keys].sort().join('|')
      uses.set(id, (uses.get(id) ?? 0) + 1)
      ends.forEach((i, e) => {
        if (points.has(keys[e])) return
        const s = (Math.floor(T.MathUtils.euclideanModulo(uv.getY(i), 1) * 255) * 256 + Math.floor(T.MathUtils.euclideanModulo(uv.getX(i), 1) * 255)) * 4
        const c = new T.Color().setRGB(texels[s] / 255, texels[s + 1] / 255, texels[s + 2] / 255, T.SRGBColorSpace)
        points.set(keys[e], {p: at(i), normal: v3(0, 0, 0), texel: c, next: new Set(),
          bones: [0, 1, 2, 3].map(q => joints.getComponent(i, q)), shares: [0, 1, 2, 3].map(q => weights.getComponent(i, q))})
      })
    }
  })
  for (const [id, count] of uses) {
    const [a, b] = id.split('|')
    if (count === 1) { points.get(a)!.next.add(b); points.get(b)!.next.add(a) }
  }
  // Of the open edges (the eyes have some too), the neck's is the one that goes round the neck bone.
  const seen = new Set<string>()
  let best: Edge[] = []
  for (const [k, v] of points) {
    if (seen.has(k) || !v.next.size) continue
    const stack = [k], loop: Edge[] = []
    seen.add(k)
    while (stack.length) {
      const at = stack.pop()!
      loop.push(points.get(at)!)
      for (const m of points.get(at)!.next) if (!seen.has(m)) { seen.add(m); stack.push(m) }
    }
    if (loop.some(e => e.p.x < neck.x - .03) && loop.some(e => e.p.x > neck.x + .03) && loop.length > best.length) best = loop
  }
  for (const e of best) e.normal.copy(normals.get(key(e.p))!).normalize()
  const cx = best.reduce((s, e) => s + e.p.x, 0) / best.length, cz = best.reduce((s, e) => s + e.p.z, 0) / best.length
  const angle = (p: T.Vector3) => Math.atan2(p.x - cx, p.z - cz)
  best.sort((a, b) => angle(a.p) - angle(b.p))
  const exact = (a: number) => {
    let j = best.findIndex(e => angle(e.p) > a)
    if (j < 0) j = 0
    const to = best[j], from = best[(j + best.length - 1) % best.length]
    const span = T.MathUtils.euclideanModulo(angle(to.p) - angle(from.p), Math.PI * 2) || 1
    const t = T.MathUtils.clamp(T.MathUtils.euclideanModulo(a - angle(from.p), Math.PI * 2) / span, 0, 1)
    const reach = (e: Edge) => Math.hypot(e.p.x - cx, e.p.z - cz)
    return {y: T.MathUtils.lerp(from.p.y, to.p.y, t), r: T.MathUtils.lerp(reach(from), reach(to), t), texel: from.texel.clone().lerp(to.texel, t), near: t < .5 ? from : to}
  }
  /** Height and reach of the edge in one direction, looked up: this is asked a hundred thousand times. */
  const table = Array.from({length: 129}, (_, i) => exact(i / 128 * Math.PI * 2 - Math.PI))
  const toward = (a: number) => table[Math.round((a / Math.PI + 1) * 64)]
  return {edge: best, cx, cz, angle, toward, texel: best.reduce((s, e) => s.add(e.texel), new T.Color(0, 0, 0)).multiplyScalar(1 / best.length)}
}

/** Two shapes melted into one over the distance `k`. */
const melt = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k
  return Math.min(a, b) - h * h * k / 4
}

/** A rod with round ends, thicker at one than the other. */
function rod(a: T.Vector3, ra: number, b: T.Vector3, rb: number) {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = x * x + y * y + z * z
  return (p: T.Vector3) => {
    const t = T.MathUtils.clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / l, 0, 1)
    const dx = p.x - a.x - x * t, dy = p.y - a.y - y * t, dz = p.z - a.z - z * t
    // Not Math.hypot: this line runs a few hundred thousand times and hypot is several times slower.
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - ra - (rb - ra) * t
  }
}

/**
 * A lean bare body of our own, as one shape: rounded forms along the bones (ribcage, belly, shoulder caps, collar bones,
 * arms, neck) melted into each other. `far` is how far a place is from the skin, `carry` which bones move it.
 */
function bareShape(w: Wearer) {
  const {lerp, smoothstep, clamp} = T.MathUtils
  const loop = neckLoop(w), neck = boneAt(w, 'Bip01_Neck'), pelvis = boneAt(w, 'Bip01_Pelvis').y
  const base = v3(neck.x, neck.y, neck.z)
  const from = (x: number, y: number, z: number) => v3(base.x + x, base.y + y, base.z + z)
  // Belly and ribs: ovals one above the other, as wide and deep as the body under the shirt was.
  const low = pelvis + .05 - neck.y
  const heights = [low, lerp(low, -.13, .25), lerp(low, -.13, .5), lerp(low, -.13, .75), -.13]
  const reach = heights.map(() => ({side: .08, front: neck.z + .05, back: neck.z - .08}))
  for (const g of meshesOf(w, '_body', arm => arm <= .6)) {
    const p = g.getAttribute('position')
    for (const i of g.index!.array) heights.forEach((h, k) => {
      if (Math.abs(p.getY(i) - neck.y - h) > .06) return
      const r = reach[k]
      r.side = Math.max(r.side, Math.abs(p.getX(i) - neck.x))
      r.front = Math.max(r.front, p.getZ(i))
      r.back = Math.min(r.back, p.getZ(i))
    })
  }
  const shoulder = boneAt(w, 'Bip01_L_UpperArm'), wide = Math.abs(shoulder.x - neck.x)
  const ovals = reach.map((r, i) => ({
    a: Math.min(r.side, wide - .035) - (i ? .008 : .014),
    b: (r.front - r.back) / 2 - [.02, .017, .015, .013, .012][i],
    z: (r.front + r.back) / 2,
  }))
  // The trunk mesh is coarse: each level takes a little from its neighbours, so that no waist is pinched into the belly.
  for (let i = 1; i < ovals.length - 1; i++) ovals[i].b = Math.max(ovals[i].b, (ovals[i - 1].b + ovals[i + 1].b) / 2)
  const ribs = (p: T.Vector3) => {
    const y = p.y - neck.y
    let i = 0
    while (i < heights.length - 2 && y > heights[i + 1]) i++
    const t = clamp((y - heights[i]) / (heights[i + 1] - heights[i]), 0, 1), m = ovals[i], n = ovals[i + 1]
    const a = lerp(m.a, n.a, t), b = lerp(m.b, n.b, t)
    const d = (Math.sqrt(((p.x - neck.x) / a) ** 2 + ((p.z - lerp(m.z, n.z, t)) / b) ** 2) - 1) * Math.min(a, b)
    // Rounded over at the top, gently: a short rounding leaves a ledge under the chest.
    const over = y + .175
    return over > 0 ? Math.sqrt(Math.max(0, d + .1) ** 2 + over * over) - .1 + Math.min(0, d + .1) : d
  }
  const top = ovals[ovals.length - 1]
  const sidesOf = [1, -1].map(s => {
    const side = s * Math.sign(shoulder.x - neck.x) > 0 ? 'L' : 'R'
    const at = (part: string) => boneAt(w, `Bip01_${side}_${part}`)
    const index = (part: string) => w.skeleton.bones.findIndex(b => b.name === `Bip01_${side}_${part}`)
    const sh = at('UpperArm'), el = at('Forearm'), wr = at('Hand'), out = Math.sign(sh.x - neck.x)
    const size = clamp(sh.distanceTo(el) / .28, .92, 1.08)
    const on = (t: number) => (t < 1 ? sh.clone().lerp(el, t) : el.clone().lerp(wr, t - 1))
    const profile: [number, number][] = [[.04, .044], [.3, .041], [.62, .042], [.9, .033], [1.02, .031], [1.25, .035], [1.55, .03], [1.85, .024], [2.12, .023]]
    const arm = profile.slice(1).map(([t, radius], i) => rod(on(profile[i][0]), profile[i][1] * size, on(t), radius * size))
    const inward = (p: T.Vector3, d: number, down = 0) => p.clone().add(v3(-out * d, -down, 0))
    const forms = [
      // The slope from the neck to the point of the shoulder, the cap of the shoulder, the collar bone and the shoulder blade.
      rod(from(out * .022, -.028, -.03), .036, inward(sh, .045, -.004), .033),
      rod(inward(sh, .05, .026), .047, inward(sh, .006, .012), .046),
      rod(from(out * .014, -.09, top.z - neck.z + top.b - .02), .0125, inward(sh, .03, .004), .014),
      rod(from(out * .022, -.075, top.z - neck.z - .02), .058, inward(sh, .065, .055), .05),
      rod(from(out * .05, -.15, top.z - neck.z + top.b - .074), .068, inward(sh, .07, .07), .045),
    ]
    const dir = el.clone().sub(sh), length = dir.length()
    dir.divideScalar(length)
    const fore = wr.clone().sub(el), foreLength = fore.length()
    fore.divideScalar(foreLength)
    return {s: out, sh, el, dir, length, fore, foreLength, forms,
      arm: (p: T.Vector3) => arm.reduce((d, f) => Math.min(d, f(p)), 9),
      bones: {upper: index('UpperArm'), lower: index('Forearm'), hand: index('Hand'), clavicle: index('Clavicle')}}
  })
  const sideOf = (p: T.Vector3) => sidesOf[sidesOf[0].s * (p.x - neck.x) >= 0 ? 0 : 1]
  const trunkFar = (p: T.Vector3) => {
    let d = ribs(p)
    for (const side of sidesOf) {
      if (side.s * (p.x - neck.x) < -.06) continue
      d = melt(d, side.forms.reduce((v, f) => melt(v, f(p), .035), 9), .035)
    }
    return d
  }
  const neckFar = (p: T.Vector3) => {
    const radial = Math.sqrt((p.x - loop.cx) ** 2 + (p.z - loop.cz) ** 2)
    if (radial > .16 || p.y < neck.y - .14) return 9
    const e = loop.toward(Math.atan2(p.x - loop.cx, p.z - loop.cz))
    const d = radial - (e.r - .0015 + .008 * smoothstep(e.y - p.y, .025, .09))
    return Math.max(d, p.y - e.y - .025, neck.y - .11 - p.y)
  }
  const armFar = (p: T.Vector3) => sideOf(p).arm(p)
  const far = (p: T.Vector3) => melt(melt(trunkFar(p), neckFar(p), .022), armFar(p), .026)

  const carried = carriedBy(w)
  const carry = (p: T.Vector3) => {
    const side = sideOf(p), {bones} = side
    const along = (p.x - side.sh.x) * side.dir.x + (p.y - side.sh.y) * side.dir.y + (p.z - side.sh.z) * side.dir.z
    const s = along / side.length
    const nearArm = smoothstep(Math.min(trunkFar(p), neckFar(p)) - armFar(p), -.025, .03)
    const armness = smoothstep(s, -.16, .34) * nearArm
    const share = new Map<number, number>()
    const add = (bone: number, v: number) => { if (v > 0) share.set(bone, (share.get(bone) ?? 0) + v) }
    const torso = carried(p)
    torso.bones.forEach((b, i) => add(b, torso.shares[i] * (1 - armness)))
    const t = s < .8 ? s : 1 + ((p.x - side.el.x) * side.fore.x + (p.y - side.el.y) * side.fore.y + (p.z - side.el.z) * side.fore.z) / side.foreLength
    const lower = smoothstep(t, .78, 1.22), hand = smoothstep(t, 1.75, 2.1)
    add(bones.upper, armness * (1 - lower))
    add(bones.lower, armness * lower * (1 - hand))
    add(bones.hand, armness * lower * hand)
    // Near the edge of the head it moves as the head's own edge does.
    const e = loop.toward(Math.atan2(p.x - loop.cx, p.z - loop.cz))
    const up = smoothstep(p.y, e.y - .06, e.y - .008) * (1 - smoothstep(Math.hypot(p.x - loop.cx, p.z - loop.cz), e.r + .012, e.r + .045))
    if (up > 0) {
      for (const [b, v] of share) share.set(b, v * (1 - up))
      e.near.bones.forEach((b, i) => add(b, e.near.shares[i] * up))
    }
    const best = [...share].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((v, b) => v + b[1], 0)
    while (best.length < 4) best.push([0, 0])
    return {bones: best.map(b => b[0]), shares: best.map(b => b[1] / sum)}
  }
  /** The way out of the shape at this place, from four looks around it. */
  const q = new T.Vector3()
  const normal = (p: T.Vector3) => {
    const e = .002
    const a = far(q.set(p.x + e, p.y - e, p.z - e)), b = far(q.set(p.x - e, p.y - e, p.z + e))
    const c = far(q.set(p.x - e, p.y + e, p.z - e)), d = far(q.set(p.x + e, p.y + e, p.z + e))
    return v3(a - b - c + d, -a - b + c + d, -a + b - c + d).normalize()
  }
  const span = Math.max(...sidesOf.map(s => Math.abs(boneAt(w, `Bip01_${s.s === Math.sign(shoulder.x - neck.x) ? 'L' : 'R'}_Hand`).x - neck.x)))
  return {loop, neck, pelvis, sidesOf, far, trunkFar, armFar, normal, carry, raw: undefined as Float32Array | undefined,
    box: new T.Box3(from(-span - .06, low - .03, -.2), from(span + .06, .1, .2))}
}

const shapes = new WeakMap<T.Object3D, ReturnType<typeof bareShape>>()
const shapeOf = (w: Wearer) => shapes.get(w.scene) ?? shapes.set(w.scene, bareShape(w)).get(w.scene)!

/**
 * The shape, `lift` metres out from the skin, made into triangles once (one vertex in every small box it passes through,
 * pulled onto it) and cut to where `kept` is positive. The vertices of the cut marked true by `kept` are the rim.
 */
function march(w: Wearer, lift: number, kept: (p: T.Vector3) => [number, boolean]) {
  const shape = shapeOf(w), {neck, far, normal, box} = shape
  const cell = .022, size = box.getSize(new T.Vector3())
  const nx = Math.ceil(size.x / 2 / cell) * 2 + 1, ny = Math.ceil(size.y / cell) + 1, nz = Math.ceil(size.z / cell) + 1
  const x0 = neck.x - (nx - 1) / 2 * cell
  const corner = (i: number, j: number, k: number) => v3(x0 + i * cell, box.min.y + j * cell, box.min.z + k * cell)
  const id = (i: number, j: number, k: number) => (k * ny + j) * nx + i, q = new T.Vector3()
  if (!shape.raw) {
    shape.raw = new Float32Array(nx * ny * nz)
    // Most of the box is far from the skin: one look at the middle of each small block settles it.
    for (let c = 0; c < nz; c += 4) for (let b = 0; b < ny; b += 4) for (let a = 0; a < nx; a += 4) {
      const middle = far(q.set(x0 + (a + 1.5) * cell, box.min.y + (b + 1.5) * cell, box.min.z + (c + 1.5) * cell)), near = Math.abs(middle) < cell * 4.5
      for (let k = c; k < Math.min(c + 4, nz); k++) for (let j = b; j < Math.min(b + 4, ny); j++) for (let i = a; i < Math.min(a + 4, nx); i++)
        shape.raw[id(i, j, k)] = near ? far(q.set(x0 + i * cell, box.min.y + j * cell, box.min.z + k * cell)) : middle
    }
  }
  const field = shape.raw.map(v => v - lift)
  const at = new Int32Array(nx * ny * nz).fill(-1), points: T.Vector3[] = []
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const sum = v3(0, 0, 0)
    let n = 0
    for (let c = 0; c < 8; c++) for (const axis of [1, 2, 4]) {
      if (c & axis) continue
      const d = c | axis, a = field[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2 & 1))], b = field[id(i + (d & 1), j + (d >> 1 & 1), k + (d >> 2 & 1))]
      if ((a < 0) === (b < 0)) continue
      sum.add(corner(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2 & 1)).lerp(corner(i + (d & 1), j + (d >> 1 & 1), k + (d >> 2 & 1)), a / (a - b)))
      n++
    }
    if (!n) continue
    const p = sum.divideScalar(n)
    // One step is enough: the average of the crossings already lies close.
    p.addScaledVector(normal(p), -T.MathUtils.clamp(far(p) - lift, -cell / 2, cell / 2))
    at[id(i, j, k)] = points.push(p) - 1
  }
  const tris: number[] = []
  const step = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) for (let a = 0; a < 3; a++) {
    const here = field[id(i, j, k)] < 0, [dx, dy, dz] = step[a]
    if (here === field[id(i + dx, j + dy, k + dz)] < 0) continue
    const [ux, uy, uz] = step[(a + 1) % 3], [vx, vy, vz] = step[(a + 2) % 3]
    const quad = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([u, v]) => at[id(i - u * ux - v * vx, j - u * uy - v * vy, k - u * uz - v * vz)])
    if (quad.includes(-1)) continue
    if (!here) quad.reverse()
    // Split along the shorter way across.
    const short = points[quad[0]].distanceToSquared(points[quad[2]]) < points[quad[1]].distanceToSquared(points[quad[3]])
    tris.push(...(short ? [quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]] : [quad[0], quad[1], quad[3], quad[1], quad[2], quad[3]]))
  }

  const values = points.map(kept), crossings = new Map<string, number>(), rim = new Set<number>(), final: number[] = []
  const crossing = (a: number, b: number) => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`
    let found = crossings.get(key)
    if (found === undefined) {
      const [va, neckA] = values[a], [vb, neckB] = values[b]
      found = points.push(points[a].clone().lerp(points[b], va / (va - vb))) - 1
      crossings.set(key, found)
      if (va < 0 ? neckA : neckB) rim.add(found)
    }
    return found
  }
  for (let t = 0; t < tris.length; t += 3) {
    const poly: number[] = []
    for (let c = 0; c < 3; c++) {
      const a = tris[t + c], b = tris[t + (c + 1) % 3], inA = values[a][0] >= 0
      if (inA) poly.push(a)
      if (inA !== values[b][0] >= 0) poly.push(crossing(a, b))
    }
    for (let c = 2; c < poly.length; c++) final.push(poly[0], poly[c - 1], poly[c])
  }
  return {points, final, rim}
}

/** Bare skin of the shape, cut off inside the waist, the hands and under the head, and joined to the head's own lower edge. */
function bareSkin(w: Wearer): T.BufferGeometry {
  const {smoothstep} = T.MathUtils
  const {loop, pelvis, sidesOf, normal, carry} = shapeOf(w)
  /** How far inside the part that is kept; the second value says the cut here is the one under the head. */
  const kept = (p: T.Vector3): [number, boolean] => {
    const e = loop.toward(Math.atan2(p.x - loop.cx, p.z - loop.cz))
    const under = e.y - .014 - p.y + Math.max(0, Math.hypot(p.x - loop.cx, p.z - loop.cz) - .105) * 4
    let rest = p.y - pelvis - .055
    for (const side of sidesOf) {
      const t = ((p.x - side.el.x) * side.fore.x + (p.y - side.el.y) * side.fore.y + (p.z - side.el.z) * side.fore.z) / side.foreLength
      if (side.s * (p.x - side.el.x) > -.02 && t > .5) rest = Math.min(rest, (1.04 - t) * side.foreLength)
    }
    return under < rest ? [under, true] : [rest, false]
  }
  const {points, final, rim} = march(w, 0, kept)

  interface Skin {p: T.Vector3; n: T.Vector3; bones: number[]; shares: number[]; texel: T.Color}
  const used = new Map<number, number>(), verts: Skin[] = [], index: number[] = []
  const put = (i: number) => {
    let found = used.get(i)
    if (found === undefined) {
      const p = points[i], e = loop.toward(Math.atan2(p.x - loop.cx, p.z - loop.cz))
      const near = 1 - smoothstep(e.y - p.y, .01, .09)
      used.set(i, found = verts.push({p, n: normal(p), ...carry(p), texel: loop.texel.clone().lerp(e.texel, near)}) - 1)
    }
    return found
  }
  for (const i of final) index.push(put(i))
  // The join: from the cut under the head up to the head's own edge, the two rows walked round together.
  const lower = [...rim].filter(i => used.has(i)).sort((a, b) => loop.angle(points[a]) - loop.angle(points[b])).map(i => used.get(i)!)
  const upper = loop.edge.map(e => verts.push({p: e.p, n: e.normal, bones: e.bones, shares: e.shares, texel: e.texel}) - 1)
  const turn = (v: number) => loop.angle(verts[v].p)
  for (let a = 0, b = 0; a < lower.length || b < upper.length;) {
    const l = lower[a % lower.length], u = upper[b % upper.length]
    const nextL = a < lower.length ? turn(lower[(a + 1) % lower.length]) + (a + 1 === lower.length ? Math.PI * 2 : 0) : 9
    const nextU = b < upper.length ? turn(upper[(b + 1) % upper.length]) + (b + 1 === upper.length ? Math.PI * 2 : 0) : 9
    if (nextL < nextU) { index.push(l, lower[++a % lower.length], u) }
    else { index.push(l, upper[++b % upper.length], u) }
  }
  const g = new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position', new T.Float32BufferAttribute(verts.flatMap(v => v.p.toArray()), 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(verts.flatMap(v => v.n.toArray()), 3))
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(verts.flatMap(v => v.bones), 4))
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(verts.flatMap(v => v.shares), 4))
  g.setAttribute('texel', new T.Float32BufferAttribute(verts.flatMap(v => v.texel.toArray()), 3))
  return g
}

/**
 * A length of cloth over one shoulder: up the front from `from`, over the top, down the back to `to`. Each end is given
 * as sideways from the middle, height above the waist and width; `over` is the same at the top of the shoulder. It is laid
 * on the bare shape itself and carried by the same bones, so no gap opens and no skin comes through.
 */
function shawl(w: Wearer, side: 1 | -1, from: [number, number, number], over: [number, number], to: [number, number, number], border: string): T.BufferGeometry {
  const {lerp, smoothstep} = T.MathUtils
  const {neck, far, normal, carry} = shapeOf(w)
  const shoulder = boneAt(w, 'Bip01_L_UpperArm'), waist = boneAt(w, 'Bip01_Pelvis').y + .1
  const axisY = shoulder.y - .1, axisZ = neck.z - .02, reach = .4
  const across = [-.5, -.46, -.452, -.39, -.33, -.27, -.21, -.15, -.09, -.03, .03, .09, .15, .21, .27, .33, .39, .452, .46, .5]
  const rows = 46
  const grid: Point[][] = Array.from({length: rows + 1}, (_, i) => {
    const t = i / rows
    const u = smoothstep(t < .4 ? t / .4 : t < .6 ? 1 : 1 - (t - .6) / .4, 0, 1) * .5 + (t < .4 ? t / .4 : t < .6 ? 1 : 1 - (t - .6) / .4) * .5
    const end = t < .5 ? from : to
    return across.map(s => {
      const x = neck.x + side * lerp(end[0], over[0], u) + s * lerp(end[2], over[1], u)
      const a = smoothstep(t, .36, .64) * Math.PI
      const y = t < .36 ? lerp(waist + end[1], axisY, t / .36) : t > .64 ? lerp(waist + end[1], axisY, (1 - t) / .36) : axisY
      const way = v3(0, Math.sin(a), Math.cos(a)), p = v3(x, y, axisZ).addScaledVector(way, reach)
      const fold = Math.max(0, Math.cos(s * 24)) * .006 + Math.sin(t * 19 + s * 5) * .0012
      // A little higher over the back of the shoulder, where the skin curves most and would come through.
      const lift = .0135 + fold + .004 * Math.max(0, 1 - Math.abs(t - .6) / .14)
      // In from outside until the cloth's height above the skin is reached.
      for (let step = 0, gone = 0; step < 60 && gone < reach; step++) {
        const d = far(p) - lift
        if (d < .001) break
        p.addScaledVector(way, -Math.max(.002, d * .8))
        gone += Math.max(.002, d * .8)
      }
      const n = normal(p)
      return {p, ...carry(p.clone().addScaledVector(n, -lift))}
    })
  })
  const base = new T.Color('#ebe6d9'), edge = new T.Color(border)
  return surface(grid, false, (_, j) => j < 2 || j > across.length - 3 ? edge : base.clone().multiplyScalar(.9 + .1 * Math.cos(across[j] * 24)))
}

/**
 * A closed, sleeveless jacket with a band collar over a long-sleeved shirt, all of it cut from the same shape as the bare
 * body, so it is one clean surface from hem to throat and bends as a body does.
 */
function closedJacket(w: Wearer, coatHex: string, shirtHex: string): T.BufferGeometry[] {
  const {loop, pelvis, sidesOf, far, trunkFar, armFar, normal, carry, neck} = shapeOf(w)
  const sideOf = (p: T.Vector3) => sidesOf[sidesOf[0].s * (p.x - neck.x) >= 0 ? 0 : 1]
  const down = (p: T.Vector3) => {
    const a = sideOf(p)
    return ((p.x - a.sh.x) * a.dir.x + (p.y - a.sh.y) * a.dir.y + (p.z - a.sh.z) * a.dir.z) / a.length
  }
  const cloth = (lift: number, hex: string, kept: (p: T.Vector3) => [number, boolean]) => {
    const {points, final, rim} = march(w, lift, kept)
    const used = new Map<number, number>(), verts: T.Vector3[] = []
    const index = final.map(i => used.get(i) ?? (used.set(i, verts.length), verts.push(points[i]) - 1))
    const base = new T.Color(hex), carried = verts.map(carry)
    const g = new T.BufferGeometry()
    g.setIndex(index)
    g.setAttribute('position', new T.Float32BufferAttribute(verts.flatMap(p => p.toArray()), 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(verts.flatMap(p => normal(p).toArray()), 3))
    // Faint upright creases, so that a plain cloth does not look like paint.
    g.setAttribute('color', new T.Float32BufferAttribute(verts.flatMap(p => base.clone().multiplyScalar(.96 + .04 * Math.sin(p.x * 120 + Math.sin(p.y * 23) * 2)).toArray()), 3))
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(carried.flatMap(c => c.bones), 4))
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(carried.flatMap(c => c.shares), 4))
    return {g, points, rim: rim.size ? [...rim].filter(i => used.has(i)) : []}
  }
  const lift = .017
  const coat = cloth(lift, coatHex, p => {
    const e = loop.toward(Math.atan2(p.x - loop.cx, p.z - loop.cz))
    const under = e.y - .012 - p.y + Math.max(0, Math.hypot(p.x - loop.cx, p.z - loop.cz) - .11) * 4
    // Below the neckline, above the hem, and not down the arm.
    // The armhole stops short of the point of the shoulder, so that no cap of cloth hangs over the sleeve.
    const side = sideOf(p), across = Math.abs(side.sh.x - neck.x) - .026 - Math.abs(p.x - neck.x) + .5 * Math.max(0, side.sh.y - .12 - p.y)
    const rest = Math.min(p.y - pelvis - .085, across, Math.max((.03 - down(p)) * side.length, armFar(p) - trunkFar(p) - .012))
    return under < rest ? [under, true] : [rest, false]
  })
  // The sleeves take in the whole shoulder, so that the armhole always has shirt under it.
  const sleeves = cloth(.0155, shirtHex, p => {
    const a = sideOf(p), t = ((p.x - a.el.x) * a.fore.x + (p.y - a.el.y) * a.fore.y + (p.z - a.el.z) * a.fore.z) / a.foreLength
    const lateral = Math.abs(p.x - neck.x) - Math.abs(a.sh.x - neck.x) + (p.y > a.sh.y - .05 ? .08 : .045)
    return [Math.min(lateral, (1.03 - t) * a.foreLength, Math.max(down(p) * a.length - .03, p.y - a.sh.y + .075)), false]
  })
  // It widens towards the hem, to lie over the top of the long shirt.
  const hem = coat.g.getAttribute('position')
  for (let i = 0; i < hem.count; i++) {
    const wide = 1 - T.MathUtils.smoothstep(hem.getY(i), pelvis + .09, pelvis + .27)
    hem.setXYZ(i, neck.x + (hem.getX(i) - neck.x) * (1 + .07 * wide), hem.getY(i), neck.z + (hem.getZ(i) - neck.z) * (1 + .07 * wide))
  }
  // The collar stands up from the very points the neckline was cut at, and turns in to meet the neck.
  const angle = (p: T.Vector3) => Math.atan2(p.x - loop.cx, p.z - loop.cz)
  const rim = coat.rim.map(i => coat.points[i]).sort((a, b) => angle(a) - angle(b))
  const toNeck = (out: number, up: number) => rim.map(p => {
    const a = angle(p), e = loop.toward(a)
    return {p: v3(loop.cx + Math.sin(a) * (e.r + out), e.y + up, loop.cz + Math.cos(a) * (e.r + out)), bones: e.near.bones, shares: e.near.shares}
  })
  const stand = toNeck(.008, .014), turn = toNeck(.004, .017), inner = toNeck(-.003, .008)
  const tones = [1, .97, .97, 1.12, .5].map(k => new T.Color(coatHex).multiplyScalar(k))
  const collar = surface([rim.map(p => ({p, ...carry(p)})), stand, stand, turn, inner], true, i => tones[i])
  const buttons = Array.from({length: 5}, (_, i) => {
    const y = neck.y - .085 - i * (neck.y - .085 - pelvis - .13) / 4, p = v3(neck.x, y, neck.z + .3)
    for (let step = 0; step < 80 && far(p) > lift; step++) p.z -= Math.max(.001, (far(p) - lift) * .7)
    const bone = carry(p)
    return dress(new T.SphereGeometry(.0075, 6, 4).scale(1, 1, .5).translate(p.x, p.y, p.z + .002), bone.bones[bone.shares.indexOf(Math.max(...bone.shares))], plain('#3d2a1c'))
  })
  return [coat.g, sleeves.g, collar, ...buttons]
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
    const white = strands('#8f8b84', '#eceae4', .65, 3)
    const under = strands('#b5b1a9', '#d6d3cb', .6, 8)
    return [...face([...glasses(f, false), shortBeard(f, white, .0062), ...moustache(f, white, .0058, .008)]), ...hair(combed(f, under))]
  }
  if (id === 'escobar') return [...face(moustache(f, strands('#0f0b09', '#2d211b', .25, 5), .0092, .012)), ...hair(curls(f))]
  const dark = strands('#120e0c', '#3d3631', .4, 6)
  const chin = strands('#3a3430', '#a29c92', .55, 7)
  return [...face([shortBeard(f, dark, .012), ...hangingBeard(f, (p: T.Vector3) => Math.abs(p.x - f.cx) < .019 ? chin(p) : dark(p), .17),
    ...moustache(f, dark, .0062, .02)]), ...hair(turban(f))]
}

/** Cloth that belongs to the body and stays on in the saddle. */
export function costumeCloth(id: CostumeId, w: Wearer): T.BufferGeometry[] {
  if (STYLES[id].bare) {
    // Gandhiji's two lengths cover both shoulder caps; Ezhuthachan's one lies over the left.
    if (id === 'gandhiji') return [1, -1].map(side => shawl(w, side as 1 | -1, [.06, .01, .105], [.147, .145], [.055, 0, .12], '#c9bfa4'))
    return [shawl(w, 1, [-.075, .01, .11], [.137, .125], [.05, .01, .13], '#9c7b3c')]
  }
  if (!STYLES[id].jacket) return []
  if (STYLES[id].jacket!.buttons) return closedJacket(w, STYLES[id].coat!, STYLES[id].top!)
  // A band collar, which also closes the gap between the neck and the shirt.
  const sides = 32, collar = neckRing(w, sides), {neck} = collar, head = collar.hit!
  const colour = new T.Color(STYLES[id].top!)
  const profile = [[-.09, 1.5], [-.065, 1.5], [-.035, 1.25], [-.008, 1.11], [.022, 1.05]]
  const reach = profile.map(([, wide]) => collar.r.map(radius => radius * wide + .003))
  ease(reach, true, 3)
  const ring = (i: number) => reach[i].map((radius, j) =>
    ({p: around(neck.x, neck.y + profile[i][0], neck.z + .005, j, sides, radius), bones: head.bones, shares: head.shares}))
  const edge = neckEdge(w, sides)
  const inner = collar.r.map((radius, j) => ({
    p: edge ? edge[j].clone().lerp(v3(neck.x, edge[j].y, neck.z + .01), .08).setY(edge[j].y + .005) : around(neck.x, neck.y + .03, neck.z + .005, j, sides, radius - .003),
    bones: head.bones, shares: head.shares,
  }))
  // The ring at the change of colour is there twice, so the edge is a clean line.
  const tones = [colour, colour, colour, colour, colour, colour, colour.clone().multiplyScalar(.9), new T.Color('#4a2d1e')]
  return [surface([ring(0), ring(1), ring(2), ring(3), ring(3), ring(4), ring(4), inner], true, i => tones[i])]
}

const skins = new WeakMap<T.Object3D, T.BufferGeometry>()

/** Bare skin of our own, in place of the shirt. */
export function costumeSkin(id: CostumeId, w: Wearer): T.BufferGeometry[] {
  if (!STYLES[id].bare) return []
  // Both bare characters are the same body underneath: it is made once.
  const made = skins.get(w.scene) ?? skins.set(w.scene, bareSkin(w)).get(w.scene)!
  return [made.clone()]
}

/** Join parts into the one shape a single draw call shows. */
export const joinParts = (list: T.BufferGeometry[]) => list.length ? mergeGeometries(list)! : null
