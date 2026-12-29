// The scene behind the start menu: a windy hill above the clouds. Everything is made here in code, no picture is loaded.
// One light, one wind: grass, tail of the kite, clouds and seeds all move with the same gusts.
import * as T from 'three/webgpu'
import {
  attribute, cameraPosition, cos, dot, exp, float, instanceIndex, length, max, mix, normalize, positionGeometry, positionLocal, positionWorld,
  pow, saturate, sin, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4,
} from 'three/tsl'
import type {Weather} from './panel'

// deno-lint-ignore no-explicit-any
type Node = any

interface Air {
  /** Compass of the sun seen from the person: 0 straight ahead (-z), positive to the right. Degrees. */
  sunAt: number
  sunUp: number
  sun: string
  /** How bright the sun is in the picture, and as a lamp on the person. */
  power: number
  lamp: number
  zenith: string
  middle: string
  horizon: string
  glow: string
  cloudLight: string
  cloudShade: string
  /** 0 clear, 1 closed. */
  cover: number
  haze: string
  /** Share lost per metre. */
  thick: number
  grassRoot: string
  grassTip: string
  woods: string
  /** Light from the sky on the person, from above and from below. */
  above: string
  below: string
  fill: number
  wind: number
  rain: number
  exposure: number
}

const AIR: Record<Weather, Air> = {
  sunny: {
    sunAt: 24, sunUp: 19, sun: '#ffeed2', power: 1, lamp: 6.4, zenith: '#1d5b8f', middle: '#5d9fbf', horizon: '#f0dcb0', glow: '#ffd48a',
    cloudLight: '#fff3dc', cloudShade: '#88a5b8', cover: .47, haze: '#b9d0cf', thick: .0062, grassRoot: '#0f2712', grassTip: '#8fb03c', woods: '#24543f',
    above: '#cfe2f2', below: '#6c7a3c', fill: 2.7, wind: .8, rain: 0, exposure: 1,
  },
  evening: {
    sunAt: 17, sunUp: 6.5, sun: '#ffd9b0', power: 1.05, lamp: 6, zenith: '#1a3450', middle: '#7a6f86', horizon: '#f7a263', glow: '#ff9f52',
    cloudLight: '#ffb878', cloudShade: '#5b5470', cover: .45, haze: '#a97c76', thick: .0068, grassRoot: '#0b1d16', grassTip: '#7f9040', woods: '#1c3340',
    above: '#a9b4d0', below: '#6a4a34', fill: 2.6, wind: .9, rain: 0, exposure: 1.05,
  },
  rain: {
    sunAt: 24, sunUp: 24, sun: '#dfe9ee', power: .28, lamp: 2.6, zenith: '#2c3d47', middle: '#5d727c', horizon: '#a9babd', glow: '#c8d4d2',
    cloudLight: '#a5b4b8', cloudShade: '#566670', cover: .2, haze: '#8b9ea3', thick: .015, grassRoot: '#0c1f17', grassTip: '#4f7a3c', woods: '#28443e',
    above: '#cfdade', below: '#55624e', fill: 3.6, wind: 1.5, rain: 1, exposure: .95,
  },
}

/** Height of the ground. The person stands on the crest at 0, 0. */
export const ground = (x: number, z: number) => {
  const r = x * x + z * z
  return -.0062 * r / (1 + r * .00022) + (Math.sin(x * .19 + .6) * Math.cos(z * .15) * .55 - .35) * (r / (r + 90))
}

/** Soft noise that repeats without a seam: red wide, green middle, blue fine, alpha a second wide one. */
function noise(size = 256) {
  const data = new Uint8Array(size * size * 4)
  let seed = 7
  const random = () => (seed = seed * 48271 % 2147483647) / 2147483647
  const layer = (cells: number) => {
    const g = Float32Array.from({length: cells * cells}, random)
    return (x: number, y: number) => {
      const u = x / size * cells, v = y / size * cells, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j
      const s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10), at = (p: number, q: number) => g[(q % cells) * cells + p % cells]
      return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
    }
  }
  const fbm = (from: number) => { const all = [0, 1, 2, 3].map(k => layer(from << k)); return (x: number, y: number) => all.reduce((sum, f, k) => sum + f(x, y) * .5 ** (k + 1), 0) / .9375 }
  const parts = [fbm(4), fbm(8), fbm(16), fbm(5)]
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) parts.forEach((f, k) => {
    data[(y * size + x) * 4 + k] = Math.max(0, Math.min(255, Math.round(((f(x, y) - .5) * 1.7 + .5) * 255)))
  })
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function createHill({blades, still}: {blades: number, still: boolean}) {
  const scene = new T.Scene(), map = noise()
  let seed = 4711
  const random = () => (seed = seed * 48271 % 2147483647) / 2147483647
  const spread = (a: number, b: number) => a + (b - a) * random()

  // ---- What the weather sets. Everything glides from one weather to the next.
  const colour = (hex: string) => uniform(new T.Color(hex)) as Node
  const start = AIR.sunny
  const u = {
    sun: colour(start.sun), zenith: colour(start.zenith), middle: colour(start.middle), horizon: colour(start.horizon), glow: colour(start.glow),
    cloudLight: colour(start.cloudLight), cloudShade: colour(start.cloudShade), haze: colour(start.haze), root: colour(start.grassRoot), tip: colour(start.grassTip), woods: colour(start.woods),
    power: uniform(1) as Node, cover: uniform(.5) as Node, thick: uniform(.006) as Node, wind: uniform(1) as Node, rain: uniform(0) as Node,
    to: uniform(new T.Vector3(0, .3, -1)) as Node, time: uniform(0) as Node, blown: uniform(0) as Node,
    finger: uniform(new T.Vector3(0, 0, -999)) as Node, touch: uniform(0) as Node, portrait: uniform(0) as Node,
  }
  const pic = (at: Node, level?: number): Node => level === undefined ? texture(map, at) as Node : (texture(map, at) as Node).level(level)

  // ---- Air between the eye and a thing: thicker with distance and in the valleys, warm towards the sun.
  const view: Node = normalize((positionWorld as Node).sub(cameraPosition))
  const toSun: Node = saturate(dot(view, u.to))
  const warm: Node = mix(u.haze, u.glow, pow(toSun, 5).mul(.85).mul(u.power))
  const air = (c: Node, deep: Node = float(0)): Node => {
    const far: Node = length((positionWorld as Node).sub(cameraPosition))
    // On the page of the person the land behind him steps back into shade.
    return mix(c, warm, saturate(float(1).sub(exp(far.mul(u.thick).negate())).add(deep))).mul(float(1).sub(smoothstep(9, 60, far).mul(u.portrait).mul(.5)))
  }

  // ---- Sky.
  const skyMat = new T.MeshBasicNodeMaterial({side: T.BackSide, depthWrite: false, fog: false})
  {
    const d: Node = normalize((positionWorld as Node).sub(cameraPosition)), up: Node = max(d.y, 0), s: Node = saturate(dot(d, u.to))
    let c: Node = mix(u.horizon, u.middle, smoothstep(.0, .22, up))
    c = mix(c, u.zenith, smoothstep(.14, .72, up))
    // Away from the sun the horizon is cooler.
    c = mix(c, mix(u.middle, u.haze, .35), (smoothstep(.2, -.9, dot(d, u.to)) as Node).mul(smoothstep(.4, 0, up)).mul(.75))
    const halo: Node = pow(s, 9).mul(.42).add(pow(s, 60).mul(.5)).add(pow(s, 700).mul(2.2)).mul(u.power)
    const at: Node = d.xz.div(up.add(.2)).mul(.085), drift: Node = vec2(u.blown.mul(.0021), u.blown.mul(-.0009))
    const cloud = (p: Node): Node => pic(p.add(drift)).r.mul(.6).add(pic(p.mul(2.7).add(drift.mul(1.8))).g.mul(.27)).add(pic(p.mul(6.1).add(drift.mul(2.6))).b.mul(.13))
    const n: Node = cloud(at), lit: Node = saturate(n.sub(cloud(at.add(u.to.xz.mul(.012)))).mul(5).add(.52))
    const body: Node = (smoothstep(u.cover, u.cover.add(.2), n) as Node).mul(smoothstep(.015, .13, up)).mul(float(1).sub(smoothstep(.982, .9975, s).mul(smoothstep(.4, .9, u.power)).mul(.96)))
    const lining: Node = pow(s, 7).mul(float(1).sub(body)).mul(1.5).mul(u.power)
    const cloudColour: Node = mix(u.cloudShade, u.cloudLight, lit).add(u.glow.mul(lining))
    c = mix(c.add(u.glow.mul(halo)), mix(cloudColour, c, smoothstep(.16, .02, up)), body.mul(.93))
    const disc: Node = (smoothstep(.9995, .99994, s) as Node).mul(smoothstep(.4, .9, u.power)).mul(float(1).sub(body.mul(.85)))
    skyMat.colorNode = vec4(mix(c, vec3(2.1, 1.95, 1.6), disc).mul(float(1).sub(u.portrait.mul(.28))), 1)
  }
  const sky = new T.Mesh(new T.SphereGeometry(400, 48, 24), skyMat)
  sky.frustumCulled = false; sky.renderOrder = -10
  scene.add(sky)

  // ---- Mountains: real slopes, so that the low sun models them; the valleys are full of mist.
  const ridge = (() => {
    const px = map.image.data as Uint8Array, size = map.image.width
    const at = (x: number, y: number, k: number) => {
      const fx = ((x % 1) + 1) % 1 * size, fy = ((y % 1) + 1) % 1 * size, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j
      const g = (p: number, q: number) => px[((q % size) * size + p % size) * 4 + k] / 255
      return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b
    }
    return (x: number, z: number) => {
      const r = Math.hypot(x, z), wide = at(x * .00105 + .37, z * .00105 + .11, 0), sharp = 1 - Math.abs(at(x * .0009 + .2, z * .0009 + .4, 3) * 2 - 1), fine = at(x * .0021, z * .0021, 0)
      const grow = T.MathUtils.smoothstep(r, 90, 350)
      return -50 + (wide * .85 + sharp * .42) * (34 + grow * 74) + fine * 9 - (1 - T.MathUtils.smoothstep(r, 45, 130)) * 26
    }
  })()
  {
    const rings = 84, turns = 340, pos: number[] = [], index: number[] = []
    for (let i = 0; i <= rings; i++) for (let k = 0; k <= turns; k++) {
      const r = 46 + (i / rings) ** 1.6 * 330, a = k / turns * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r
      pos.push(x, ridge(x, z), z)
    }
    for (let i = 0; i < rings; i++) for (let k = 0; k < turns; k++) { const a = i * (turns + 1) + k, b = a + turns + 1; index.push(a, b, a + 1, a + 1, b, b + 1) }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals()
    const m = new T.MeshBasicNodeMaterial({side: T.DoubleSide})
    const nrm: Node = normalize(varying(attribute('normal', 'vec3') as Node)), w: Node = positionWorld
    const light: Node = saturate(dot(nrm, u.to)), grain: Node = pic(w.xz.add(w.y.mul(.7)).mul(.011)).g.mul(.55).add(pic(w.xz.sub(w.y.mul(.9)).mul(.034)).b.mul(.45))
    let c: Node = u.woods.mul(grain.mul(.9).add(.35)).mul(.75)
    c = c.add(u.sun.mul(light).mul(u.power).mul(vec3(.34, .36, .16)).mul(grain.add(.3)))
    // Mist: a level surface that breathes slowly.
    const level: Node = pic(w.xz.mul(.0042).add(vec2(u.blown.mul(.0016), 0))).a.mul(15).sub(27)
    m.colorNode = vec4(air(c, (smoothstep(level.add(9), level.sub(5), w.y) as Node)), 1)
    const mesh = new T.Mesh(g, m)
    mesh.frustumCulled = false; mesh.renderOrder = -5
    scene.add(mesh)
  }

  // ---- The hill under the grass.
  {
    const g = new T.CircleGeometry(66, 72).rotateX(-Math.PI / 2), rings = new T.RingGeometry(.01, 66, 80, 30).rotateX(-Math.PI / 2), p = rings.getAttribute('position')
    g.dispose()
    for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)))
    const m = new T.MeshBasicNodeMaterial()
    const w: Node = positionWorld
    m.colorNode = vec4(air(mix(u.root, u.tip, (smoothstep(8, 60, length(w.xz)) as Node).mul(.55).add(pic(w.xz.mul(.06)).g.mul(.12))).mul(.8)), 1)
    const mesh = new T.Mesh(rings, m)
    mesh.renderOrder = -4
    scene.add(mesh)
  }

  // ---- Wind: gusts run over the hill as bright waves.
  const along = new T.Vector2(.86, -.5).normalize()
  const gust = (xz: Node): Node => {
    const p: Node = xz.mul(.021).sub(vec2(along.x, along.y).mul(u.blown.mul(.052)))
    return smoothstep(.36, .74, pic(p, 0).r.mul(.7).add(pic(p.mul(2.6), 0).g.mul(.3)))
  }

  // ---- Grass. A blade is a strip of five steps that bends as a whole; the near ones are fine, the far ones wide.
  function strips(count: number, steps: number, place: (i: number) => [number, number, number, number, number, number]) {
    const g = new T.InstancedBufferGeometry(), pos: number[] = [], index: number[] = []
    for (let i = 0; i < steps; i++) pos.push(-1, i / steps, 0, 1, i / steps, 0)
    pos.push(0, 1, 0)
    for (let i = 0; i < steps - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    index.push(steps * 2 - 2, steps * 2 - 1, steps * 2)
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index)
    const spot = new Float32Array(count * 4), form = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) { const [x, z, tall, wide, turn, tint] = place(i); spot.set([x, ground(x, z), z, tint], i * 4); form.set([tall, wide, turn], i * 3) }
    g.setAttribute('spot', new T.InstancedBufferAttribute(spot, 4)); g.setAttribute('form', new T.InstancedBufferAttribute(form, 3))
    g.instanceCount = count
    return g
  }
  const right = uniform(new T.Vector3(1, 0, 0)) as Node
  function blade(): Record<'pos' | 't' | 'g' | 'tint' | 'spot', Node> {
    const spot: Node = attribute('spot', 'vec4'), form: Node = attribute('form', 'vec3'), t: Node = positionGeometry.y
    const g: Node = gust(spot.xz).mul(u.wind), flutter: Node = sin(u.time.mul(spot.w.mul(3).add(4.6)).add(spot.w.mul(47)).add(spot.x.mul(1.3))).mul(.055).mul(g.add(.25))
    const own: Node = vec2(cos(form.z), sin(form.z))
    // The finger's own wind parts the grass.
    const off: Node = spot.xz.sub(u.finger.xz), part: Node = exp(dot(off, off).mul(-.55)).mul(u.touch)
    const lean: Node = vec2(along.x, along.y).mul(g.mul(.62).add(.1)).add(own.mul(float(.2).add(flutter))).add(normalize(off.add(.0001)).mul(part).mul(.75))
    const bent: Node = pow(t, 1.7).mul(form.x), flat: Node = dot(lean, lean).mul(.42).min(.7)
    const across: Node = normalize(mix(vec3(own.y.negate(), 0, own.x), right, .55)).mul(positionGeometry.x).mul(form.y).mul(float(1).sub(t.mul(.75)))
    return {pos: spot.xyz.add(vec3(lean.x.mul(bent), t.mul(form.x).mul(float(1).sub(flat.mul(t))), lean.y.mul(bent))).add(across), t: varying(t), g: varying(g), tint: varying(spot.w), spot}
  }
  {
    const g = strips(blades, 5, i => {
      // Dense near the person, thinning out to 60 m. Every eighth stands close to the eye.
      const r = .28 + 60 * ((i + random()) / blades) ** 1.75, a = random() * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r
      const patch = .5 + .5 * Math.sin(x * .7 + Math.sin(z * .9) * 1.7), worn = T.MathUtils.smoothstep(r, .25, 1.6)
      return [x, z, (spread(.3, .56) + patch * .16) * (.3 + .7 * worn) * (1 + r * .006), .0052 * (1 + r * .17), random() * 6.283, random()]
    })
    const m = new T.MeshBasicNodeMaterial({side: T.DoubleSide}), b = blade()
    m.positionNode = b.pos
    const field: Node = varying(pic(b.spot.xz.mul(.017), 0).g), shade: Node = varying(smoothstep(.1, 1.15, length(b.spot.xz)))
    let c: Node = mix(u.root, u.tip, pow(b.t, 1.25).mul(b.tint.mul(.35).add(.72)))
    c = mix(c, c.mul(vec3(1.25, .98, .62)), saturate(field.sub(.45).mul(2.4)))
    // Bent blades show their pale side: that is the wave one sees.
    c = c.mul(float(.72).add(b.g.mul(.62).mul(b.t)))
    // The sun shines through the tips when one looks towards it.
    c = c.add(u.glow.mul(u.tip.add(.12)).mul(pow(toSun, 3)).mul(pow(b.t, 2)).mul(u.power).mul(1.7))
    m.colorNode = vec4(air(c.mul(b.t.mul(.72).add(.28)).mul(shade.mul(.6).add(.4))), 1)
    const mesh = new T.Mesh(g, m)
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  // ---- Feather grass: tall stalks whose heads glow against the light.
  {
    const heads = Math.round(blades / 34), hairs = 26
    const at: [number, number, number, number][] = Array.from({length: heads}, (_, i) => {
      const r = 2.1 + 44 * ((i + random()) / heads) ** 1.5
      let a = random() * Math.PI * 2
      // Never right in front of an eye: neither behind the person nor before him.
      if (r < 9) a = (random() < .5 ? 1 : -1) * spread(.75, 2.3)
      const x = Math.sin(a) * r, z = Math.cos(a) * r
      return [x, z, spread(.72, 1.12), random()]
    })
    const g = strips(heads * hairs, 5, i => { const [x, z, tall, tint] = at[Math.floor(i / hairs)], k = i % hairs; return [x, z, tall * (k ? 1 - .36 * k / hairs : 1), k ? k / hairs : 0, random() * 6.283, tint] })
    const m = new T.MeshBasicNodeMaterial({side: T.DoubleSide})
    const spot: Node = attribute('spot', 'vec4'), form: Node = attribute('form', 'vec3'), t: Node = positionGeometry.y
    const w: Node = gust(spot.xz).mul(u.wind), sway: Node = w.mul(.5).add(.12).add(sin(u.time.mul(2.1).add(spot.w.mul(40))).mul(.04))
    const lean: Node = vec2(along.x, along.y).mul(sway)
    // The stalk is hair 0. The other hairs leave it near the top and fall with the wind.
    const hair: Node = smoothstep(0, .02, form.y), s: Node = mix(t, float(1), hair), len: Node = form.x
    const base: Node = vec3(lean.x.mul(pow(s, 1.8)).mul(len), s.mul(len).mul(float(1).sub(dot(lean, lean).mul(.35))), lean.y.mul(pow(s, 1.8)).mul(len))
    const out: Node = vec3(cos(form.z).mul(.026).add(along.x * .055), sin(form.y.mul(9)).mul(.012).add(.085).sub(t.mul(.045)), sin(form.z).mul(.026).add(along.y * .055)).mul(t).mul(hair)
    const wide: Node = right.mul(positionGeometry.x).mul(mix(float(.0022), float(.0024), hair)).mul(float(1).sub(t.mul(.6))).mul(length(spot.xz).mul(.11).add(1))
    m.positionNode = spot.xyz.add(base).add(out).add(wide)
    const h: Node = varying(hair), tip: Node = varying(t)
    const c: Node = mix(mix(u.root, u.tip, .5), mix(u.cloudLight, u.tip, .22).mul(.5), h).add(u.glow.mul(h).mul(pow(toSun, 2.4)).mul(u.power).mul(tip.mul(.5).add(.5)).mul(.95))
    m.colorNode = vec4(air(c), 1)
    const mesh = new T.Mesh(g, m)
    mesh.frustumCulled = false
    scene.add(mesh)
  }

  // ---- Seeds in the light, or rain.
  {
    const count = 170, g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1) as unknown as T.InstancedBufferGeometry)
    g.instanceCount = count
    const m = new T.MeshBasicNodeMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending})
    const id: Node = float(instanceIndex), h = (k: number): Node => (sin(id.mul(12.9898 + k * 7.13)) as Node).mul(43758.5453).fract()
    const box = vec3(17, 5.4, 15), move: Node = vec3(u.blown.mul(.62), sin(u.time.mul(.5).add(h(4).mul(6.3))).mul(.35), u.blown.mul(-.36))
    const p: Node = (vec3(h(1), h(2), h(3)).mul(box).add(move) as Node).mod(box).sub(vec3(8.5, .4, 11))
    const size: Node = h(5).mul(.014).add(.006), up3: Node = vec3(0, 1, 0)
    m.positionNode = p.add(right.mul(positionLocal.x).mul(size)).add(up3.mul(positionLocal.y).mul(size))
    const round: Node = smoothstep(.5, 0, length((uv() as Node).sub(.5)))
    m.colorNode = u.glow.mul(1.6)
    m.opacityNode = round.mul(pow(toSun, 2).mul(.9).add(.1)).mul(float(1).sub(u.rain)).mul(u.power).mul(smoothstep(.6, 2.4, length((positionWorld as Node).sub(cameraPosition))))
    const mesh = new T.Mesh(g, m)
    mesh.frustumCulled = false; mesh.renderOrder = 5
    scene.add(mesh)
  }
  const drops = (() => {
    const count = 1500, g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1) as unknown as T.InstancedBufferGeometry)
    g.instanceCount = count
    const m = new T.MeshBasicNodeMaterial({transparent: true, depthWrite: false})
    const id: Node = float(instanceIndex), h = (k: number): Node => (sin(id.mul(78.233 + k * 3.7)) as Node).mul(43758.5453).fract(), box = vec3(20, 9, 18)
    const p: Node = (vec3(h(1), h(2), h(3)).mul(box).add(vec3(u.time.mul(3.2), u.time.mul(-11), u.time.mul(-1.6))) as Node).mod(box).sub(vec3(10, .5, 12))
    m.positionNode = p.add(right.mul(positionLocal.x).mul(.0075)).add(vec3(.26, -.93, -.13).mul(positionLocal.y).mul(.5))
    m.colorNode = vec3(.72, .8, .82)
    m.opacityNode = u.rain.mul(.42).mul(smoothstep(.5, 0, (uv() as Node).x.sub(.5).abs()))
    const mesh = new T.Mesh(g, m)
    mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false
    scene.add(mesh)
    return mesh
  })()

  // ---- A few white birds far out, in one drawing.
  {
    const count = 11, g = new T.InstancedBufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, .1, 0, 0, -.16, 0, 0, .22, 1, 0, .1], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = count
    const m = new T.MeshBasicNodeMaterial({side: T.DoubleSide}), id: Node = float(instanceIndex), h = (k: number): Node => (sin(id.mul(4.7 + k)) as Node).mul(4358.54).fract()
    const wing: Node = sin(u.time.mul(5.2).add(id.mul(1.7))).mul(.42).add(.12), x: Node = positionGeometry.x
    const row: Node = id.sub(5), path: Node = u.time.mul(1.15).add(20).mod(150).sub(75)
    m.positionNode = vec3(path.add(row.abs().mul(-1.5)), float(13).add(h(1).mul(.8)).add(sin(u.time.mul(.4)).mul(.7)), float(-62).add(row.mul(1.9))).add(vec3(positionGeometry.z.negate(), x.abs().mul(wing), x).mul(.85))
    m.colorNode = vec4(air(u.cloudLight.mul(.95)), 1)
    const mesh = new T.Mesh(g, m)
    mesh.frustumCulled = false
    scene.add(mesh)
  }

  // ---- Lamps for the person. The rest of the scene has its light in its own colours.
  const sun = new T.DirectionalLight(), hemi = new T.HemisphereLight(), back = new T.DirectionalLight('#dfe8f2', .5)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, {left: -1.6, right: 1.6, top: 2.2, bottom: -1.6, near: 1, far: 20})
  sun.shadow.radius = 4; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02
  sun.target.position.set(0, .9, 0); back.target.position.set(0, .9, 0)
  back.position.set(2.4, 3, 5)
  scene.add(sun, sun.target, hemi, back, back.target)

  const now = {...start}, from = {...start}, dir = new T.Vector3(), mixed = new T.Color(), other = new T.Color()
  let to = start, part = 1, wind = start.wind, face = 0
  const lamp = new T.Vector3(), studio = new T.Vector3()
  const PAIRS: [Node, keyof Air][] = [[u.sun, 'sun'], [u.zenith, 'zenith'], [u.middle, 'middle'], [u.horizon, 'horizon'], [u.glow, 'glow'], [u.cloudLight, 'cloudLight'], [u.cloudShade, 'cloudShade'], [u.haze, 'haze'], [u.root, 'grassRoot'], [u.tip, 'grassTip'], [u.woods, 'woods']]
  function apply() {
    const k = T.MathUtils.smootherstep(part, 0, 1)
    for (const key of Object.keys(now) as (keyof Air)[]) {
      const a = from[key], b = to[key]
      ;(now as unknown as Record<string, unknown>)[key] = typeof a === 'number' ? T.MathUtils.lerp(a, b as number, k) : '#' + mixed.set(a).lerp(other.set(b), k).getHexString()
    }
    for (const [node, key] of PAIRS) node.value.set(now[key])
    u.power.value = now.power; u.cover.value = now.cover; u.thick.value = now.thick; u.rain.value = now.rain
    drops.visible = now.rain > .01
    const a = T.MathUtils.degToRad(now.sunAt), e = T.MathUtils.degToRad(now.sunUp)
    dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e))
    u.to.value.copy(dir)
    sun.color.set(now.sun)
    hemi.color.set(now.above); hemi.groundColor.set(now.below)
    lamps()
  }
  /** From behind he stands against the sun. From the front the light comes from one side, with a cool edge on the other. */
  function lamps() {
    lamp.copy(dir).lerp(studio.set(.86, .5, -.42), face).normalize()
    sun.position.copy(lamp).multiplyScalar(9).add(sun.target.position)
    sun.intensity = now.lamp * (1 - .18 * face)
    hemi.intensity = now.fill * (1 - .42 * face)
    back.position.set(T.MathUtils.lerp(2.4, -3.4, face), 3, T.MathUtils.lerp(5, 2.6, face))
    back.intensity = .5 + 2.3 * face * Math.min(1, now.lamp / 5)
  }

  return {
    scene, map,
    /** The direction the sun is in, and the wind of this moment, for the kite. */
    get sun() { return dir }, get wind() { return wind }, get exposure() { return now.exposure }, uniforms: u, air, along,
    setWeather(next: Weather, at = false) {
      if (AIR[next] === to && !at) return
      Object.assign(from, now); to = AIR[next]; part = at || still ? 1 : 0
      apply()
    },
    /** 0: seen from behind, on the start screen. 1: seen from the front, on his own page. */
    set face(k: number) { if (Math.abs(k - face) > .0005) { face = u.portrait.value = k; lamps() } },
    /** `calm` lets the wind drop, for the quiet pages. */
    update(dt: number, camera: T.Camera, calm = 1) {
      if (part < 1) { part = Math.min(1, part + dt / 1.6); apply() }
      wind = T.MathUtils.damp(wind, now.wind * calm, 1.2, dt)
      u.wind.value = wind
      if (!still) { u.time.value += dt; u.blown.value += dt * (.55 + wind * .85) }
      right.value.setFromMatrixColumn(camera.matrixWorld, 0)
      sky.position.copy(camera.position)
    },
    dispose() {
      scene.traverse(o => { const m = o as T.Mesh; if (m.isMesh && !(m as unknown as T.SkinnedMesh).isSkinnedMesh) { m.geometry.dispose(); (m.material as T.Material).dispose() } })
      sun.dispose(); back.dispose(); hemi.dispose(); map.dispose()
    },
  }
}
export type Hill = ReturnType<typeof createHill>
