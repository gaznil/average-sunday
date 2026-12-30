// The player's body: relaxed studio idle, customization reactions, Play wave, walk/run gait, and scooter riding.
// Reuses Rocketbox avatars and Kerala clothes from src/people/ with ONE pre-compiled WebGPU material (<=2 draw calls, zero runtime shader compiles).
import * as T from 'three/webgpu'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {attribute, float, materialColor, materialRoughness, mix, smoothstep, texture, uniform, uv, vec3, vec4, mx_noise_float} from 'three/tsl'
import {inPlace, runClip, runStride as RUN_STRIDE} from '../people/pose'
import {solveLimb} from '../people/feet'
import {makeLoader} from '../people/models'
import {STYLES, costumeCloth, costumeParts, costumeSkin, joinParts, type Part, type Style} from './costumes'
import {fabricGeometry, fitCloth, shoulderDrape, waistRoll, type Fit, type Girth} from '../people/clothes'
import type {Garment} from '../people/routines'
import {reach, relaxArms} from '../world/traffic/rider'
import {SHADOW_ONLY} from '../look/light'
import {
  AVATAR_BODIES, BOTTOM_STYLES, CAP_STYLES, HAIR_TONES, HELMET_COLORS, SCARF_COLORS, SKIN_TONES, TOP_COLORS,
  encodeAvatar, garmentOf, loadSavedAvatar, normalizeAvatar, saveAvatar, type Avatar, type CostumeId,
} from './avatar'

// deno-lint-ignore no-explicit-any
type Node = any

export const WALK = 1.55, RUN = 4.2
/** Where in the walk the left foot swings past the right one. The recorded run starts there. */
const PASSING = .42

export type StudioReaction = 'top' | 'bottom' | 'body' | 'wave'

export interface Gait {
  /** Metres moved over the ground in this frame. */
  distance: number
  speed: number
  /** 0 on foot, 1 on the scooter. */
  seat: number
  /** The left and right grip in the world, while seated: X along the bar to the rider's left, Y up, Z the way the fingers point. */
  grips?: readonly [T.Matrix4, T.Matrix4]
  /** The same grips on foot, 0 to 1: how firmly the hands go there. */
  grab?: number
  /** World place of the left foot when the scooter stands, and how firmly it is down. */
  foot?: T.Vector3
  footDown?: number
  /** World places of the ankles on the footboard. */
  board?: readonly [T.Vector3, T.Vector3]
  /** Bends the back forward, radians. */
  crouch?: number
  /** Rolls the head, radians: riders keep their eyes level in a bend. */
  level?: number
}

export interface Rig {
  readonly root: T.Object3D
  readonly hips: T.Vector3
  readonly head: T.Bone
  /** Metres from the hips to the top of the head, with whatever is on it. */
  readonly tall?: number
  gloved: number
  animate(dt: number, g: Gait): void
}

const isSkinned = (o: T.Object3D): o is T.SkinnedMesh => (o as T.SkinnedMesh).isSkinnedMesh
const getMat = (o: T.SkinnedMesh) => o.material as T.MeshStandardMaterial

/** One body has light brown hair, too close to skin for the shader to tell apart. Dye it in the picture itself. */
function darkenHair(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const picture = ctx.getImageData(x, y, size, size), d = picture.data
  for (let i = 0; i < d.length; i += 4) {
    const tone = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11
    const keep = .2 + .8 * T.MathUtils.smoothstep(tone, 104, 132)
    for (let j = 0; j < 3; j++) d[i + j] = T.MathUtils.lerp(tone, d[i + j], keep) * keep
  }
  ctx.putImageData(picture, x, y)
}

const pictures = new Map<string, ImageData>()
/** The colour of a body's own picture at one place, 0 to 255. Read once per picture. */
function texel(map: T.Texture, u: number, v: number): [number, number, number] {
  let picture = pictures.get(map.uuid)
  if (!picture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 512
    const ctx = canvas.getContext('2d', {willReadFrequently: true})!
    ctx.drawImage(map.image as CanvasImageSource, 0, 0, 512, 512)
    pictures.set(map.uuid, picture = ctx.getImageData(0, 0, 512, 512))
  }
  const at = (Math.min(511, Math.max(0, Math.floor(v * 512))) * 512 + Math.min(511, Math.max(0, Math.floor(u * 512)))) * 4
  return [picture.data[at], picture.data[at + 1], picture.data[at + 2]]
}

/**
 * The pieces a mesh's picture is cut into: hands, a sleeve, the face, the headscarf. Their borders are the real seams, so
 * deciding per piece what is skin and what is cloth gives a clean edge, which a soft mask on a coarse mesh never does.
 */
interface Piece {
  /** Every vertex of the piece, and every corner of its triangles. */
  verts: number[]
  box: T.Box3
  /** Middle colour of the picture over the piece. */
  colour: [number, number, number]
  /** How much of the piece moves with the arms and hands. */
  arms: number
}

function piecesOf(o: T.SkinnedMesh): Piece[] {
  const g = o.geometry, index = g.index!, uv = g.getAttribute('uv'), n = g.getAttribute('position').count
  const joints = g.getAttribute('skinIndex'), weights = g.getAttribute('skinWeight')
  const map = getMat(o).map
  const parent = Array.from({length: n}, (_, i) => i)
  const find = (i: number) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  for (let i = 0; i < index.count; i += 3) for (let j = 1; j < 3; j++) parent[find(index.getX(i + j))] = find(index.getX(i))
  const found = new Map<number, {verts: number[]; samples: [number, number, number][]}>()
  const get = (v: number) => {
    const root = find(v)
    let p = found.get(root)
    if (!p) found.set(root, p = {verts: [], samples: []})
    return p
  }
  for (let i = 0; i < n; i++) get(i).verts.push(i)
  if (map?.image && typeof document !== 'undefined') for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
    get(a).samples.push(texel(map, (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3, (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3))
  }
  const point = new T.Vector3()
  return [...found.values()].map(({verts, samples}) => {
    const box = new T.Box3()
    let arms = 0
    for (const v of verts) {
      box.expandByPoint(o.getVertexPosition(v, point))
      for (let j = 0; j < 4; j++) if (/UpperArm|Forearm|Hand|Finger/.test(o.skeleton.bones[joints.getComponent(v, j)]?.name ?? '')) arms += weights.getComponent(v, j)
    }
    const middle = (k: number) => samples.length ? samples.map(c => c[k]).sort((x, y) => x - y)[samples.length >> 1] : 128
    return {verts, box, colour: [middle(0), middle(1), middle(2)], arms: arms / verts.length}
  })
}

/** Reddish like skin: tan and olive cloth leans further to yellow. */
const skinColoured = ([r, g, b]: Piece['colour']) => r > 60 && r - b > 28 && r - g > 18 && (g - b) / (r - b) < .46

/** Single expandable canvas atlas so all 8 Rocketbox bodies share one texture and one GPU pipeline. */
function createPlayerAtlas() {
  const columns = 8, rows = 4, tile = 256
  const width = columns * tile, height = rows * tile
  const slots = new Map<string, number>()
  let ctx: CanvasRenderingContext2D | null = null
  let atlas: T.Texture
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, tile, tile)
    atlas = new T.CanvasTexture(canvas)
  } else {
    atlas = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    atlas.needsUpdate = true
  }
  atlas.colorSpace = T.SRGBColorSpace
  atlas.flipY = false
  atlas.anisotropy = 4

  function register(map: T.Texture | null, matName: string): number {
    if (!map) return 0
    const key = map.uuid
    const existing = slots.get(key)
    if (existing !== undefined) return existing
    const idx = Math.min(columns * rows - 1, slots.size + 1)
    slots.set(key, idx)
    if (ctx && map.image) {
      const x = (idx % columns) * tile, y = Math.floor(idx / columns) * tile
      ctx.drawImage(map.image as CanvasImageSource, x + 4, y + 4, tile - 8, tile - 8)
      if (/^f018_(head|opacity)/.test(matName)) darkenHair(ctx, x, y, tile)
      atlas.needsUpdate = true
    }
    return idx
  }

  function uvOf(slot: number, u: number, v: number): [number, number] {
    return [
      ((slot % columns) * tile + 4 + u * (tile - 8)) / width,
      (Math.floor(slot / columns) * tile + 4 + v * (tile - 8)) / height,
    ]
  }
  return {atlas, register, uvOf}
}

type PlayerAtlas = ReturnType<typeof createPlayerAtlas>

/**
 * One pre-compiled WebGPU material for body, crisp shirt/jacket + inner T-shirt, trousers/mundu, headscarf,
 * caps, riding gloves, and helmet. Strictly 8 vertex attributes so it fits WebGPU's guaranteed vertex buffer limit.
 */
function createPlayerMaterial(atlas: T.Texture) {
  const m = new T.MeshStandardNodeMaterial({name: 'Player avatar', roughness: .88, metalness: 0, side: T.DoubleSide})
  const skinU = uniform(new T.Color(SKIN_TONES[3].color))
  const hairU = uniform(new T.Color(HAIR_TONES[0].color))
  const topU = uniform(new T.Color(TOP_COLORS[0].color))
  const teeU = uniform(new T.Color('#e6dfd4'))
  const pantsU = uniform(new T.Color(BOTTOM_STYLES[0].color))
  const detailU = uniform(new T.Color('#ffffff'))
  const jacketU = uniform(0)
  const coatU = uniform(new T.Color(TOP_COLORS[0].color))
  const printU = uniform(0)
  const weaveU = uniform(1)
  const beltU = uniform(1)
  const glovesU = uniform(0)
  const helmetU = uniform(new T.Color(HELMET_COLORS[0].color))
  const stripeU = uniform(new T.Color(HELMET_COLORS[0].stripe))

  const skin: Node = skinU, hair: Node = hairU, topCol: Node = topU, teeCol: Node = teeU, pantsCol: Node = pantsU
  const detail: Node = detailU, jacketAmt: Node = jacketU, beltOn: Node = beltU, gloves: Node = glovesU
  const helmetCol: Node = helmetU, stripeCol: Node = stripeU, coatCol: Node = coatU, print: Node = printU

  const sample: Node = texture(atlas, uv())
  const rgb: Node = sample.rgb
  const coatA: Node = attribute('coatA', 'vec4')
  const coatB: Node = attribute('coatB', 'vec4')
  const colourAttr: Node = attribute('colour', 'vec4')
  const fabric: Node = colourAttr.rgb
  const role: Node = coatA.xyz
  const sewn: Node = coatA.w
  const relY: Node = coatB.x
  const relX: Node = coatB.y
  const relZ: Node = coatB.z
  const glv: Node = coatB.w

  const tone: Node = rgb.dot(vec3(.29, .57, .14))
  const warm: Node = smoothstep(.018, .09, rgb.r.sub(rgb.b))
    .mul(smoothstep(.008, .045, rgb.r.sub(rgb.g)))
    .mul(smoothstep(.008, .055, rgb.g))
    // Strong reds are cloth, not skin. But very light skin is also far from green: measured against its own brightness it stays skin.
    .mul(float(1).sub(smoothstep(.22, .55, rgb.r.sub(rgb.g))).max(float(1).sub(smoothstep(.66, .85, rgb.r.sub(rgb.g).div(rgb.r.max(.05))))))
  const skinMask: Node = warm.mul(role.x.min(1)).max(smoothstep(1.5, 2, role.x))
  // On headscarf bodies, colourAttr.r marks the scarf.
  const scarfMask: Node = role.y.mul(colourAttr.r)
  const hairMask: Node = float(1).sub(smoothstep(.013, .16, tone)).mul(role.y).mul(float(1).sub(skinMask)).mul(float(1).sub(scarfMask))
  const clothMask: Node = role.z.mul(float(1).sub(skinMask))

  // Per-fragment garment masks so borders (collar, buttons, belt, hem, cuffs, shoes) are razor sharp with zero colour bleed.
  const isArm: Node = colourAttr.r.mul(float(1).sub(role.y))
  const isShoe: Node = smoothstep(.45, .55, colourAttr.g).mul(clothMask)
  const neckT: Node = colourAttr.b
  const cuffT: Node = colourAttr.a
  const isFront: Node = smoothstep(.012, .042, relZ)
  const absX: Node = relX.abs()

  const aboveWaist: Node = smoothstep(-.004, .004, relY)
  const inBelt: Node = smoothstep(-.034, -.028, relY)
    .mul(float(1).sub(smoothstep(.006, .012, relY)))
    .mul(float(1).sub(isArm))
    .mul(beltOn)
    .mul(clothMask)
  const topZone: Node = smoothstep(.35, .65, isArm).max(aboveWaist).mul(clothMask).mul(float(1).sub(inBelt)).mul(float(1).sub(isShoe))
  const pantsZone: Node = clothMask.mul(float(1).sub(topZone)).mul(float(1).sub(inBelt)).mul(float(1).sub(isShoe))

  // Compress raw Rocketbox luminance so original western outfit gradients never wash or fade our clean garment colour.
  const microTone: Node = tone.clamp(.18, .72).sub(.44).mul(.20).add(1)
  const weave: Node = (uv() as Node).mul(340).fract().sub(.5).abs()
  const weaveTex: Node = weave.x.add(weave.y).mul(.32).add(.88).sub(1).mul(weaveU as Node).add(1)

  // Procedural cloth folds driven by body-space coordinates.
  const foldTop: Node = relX.mul(36).add(relY.mul(10)).sin().mul(.042)
    .add(relY.mul(22).sub(absX.mul(20)).add(relZ.mul(14)).sin().mul(.030))
    .add(1)
  const foldPants: Node = relX.mul(26).add(relY.mul(7)).sin().mul(.045)
    .add(relY.mul(15).add(relZ.mul(11)).sin().mul(.028))
    .add(1)

  // ---- Shirt: clean single colour, crisp folded collar, front button placket & buttons, waist hem, sleeve cuffs.
  const inCollar: Node = float(1).sub(smoothstep(.16, .21, neckT))
    .mul(float(1).sub(smoothstep(.095, .135, absX)))
    .mul(float(1).sub(isArm))
  const collarCrease: Node = smoothstep(.16, .20, neckT)
    .mul(float(1).sub(smoothstep(.21, .26, neckT)))
    .mul(float(1).sub(smoothstep(.105, .145, absX)))
    .mul(float(1).sub(isArm))
  const placket: Node = isFront
    .mul(float(1).sub(smoothstep(.013, .017, absX)))
    .mul(smoothstep(.018, .032, relY))
    .mul(smoothstep(.19, .24, neckT))
    .mul(float(1).sub(isArm))
  const placketBorder: Node = isFront
    .mul(smoothstep(.012, .015, absX))
    .mul(float(1).sub(smoothstep(.017, .021, absX)))
    .mul(smoothstep(.018, .032, relY))
    .mul(smoothstep(.19, .24, neckT))
    .mul(float(1).sub(isArm))
  const btnY: Node = relY.mul(11.6).fract().sub(.5)
  const btnDist: Node = relX.mul(relX).mul(145).add(btnY.mul(btnY))
  const btnDot: Node = float(1).sub(smoothstep(.007, .018, btnDist)).mul(placket)
  const hemShadow: Node = smoothstep(.004, .010, relY).mul(float(1).sub(smoothstep(.016, .026, relY))).mul(float(1).sub(isArm))
  const cuffShade: Node = smoothstep(.35, .65, cuffT)

  const shirtShade: Node = float(1)
    .add(inCollar.mul(.07))
    .sub(collarCrease.mul(.26))
    .sub(placket.mul(.05))
    .sub(placketBorder.mul(.20))
    .sub(hemShadow.mul(.18))
    .sub(cuffShade.mul(.15))
  const btnTone: Node = topCol.dot(vec3(.29, .57, .14))
  const btnCol: Node = mix(vec3(.84, .80, .74), vec3(.22, .20, .18), smoothstep(.42, .56, btnTone))
  // A printed shirt: small irregular leaves cut from noise in space, which wraps sleeves and sides without stretching.
  const leaf: Node = smoothstep(.24, .4, mx_noise_float(vec3(relX, relY, relZ).mul(120)))
  const cloth: Node = mix(topCol, vec3(.62, .52, .32), leaf.mul(print).mul(.6))
  const shirtCol: Node = mix(cloth.mul(microTone).mul(foldTop).mul(weaveTex).mul(shirtShade), btnCol, btnDot.mul(.88))

  // ---- Inner crew-neck T-shirt revealed through the open front of the 3D jacket.
  const teeCrew: Node = smoothstep(.15, .19, neckT).mul(float(1).sub(smoothstep(.23, .28, neckT))).mul(float(1).sub(isArm))
  const teeColFinal: Node = teeCol.mul(microTone).mul(foldTop).mul(weaveTex).mul(float(1).sub(teeCrew.mul(.18)))
  // Only the open front shows the T-shirt: anywhere else a gap in the shell must show the jacket's own colour.
  const opening: Node = float(1).sub(smoothstep(.068, .078, absX)).mul(smoothstep(0, .012, relZ)).mul(float(1).sub(isArm))
  const underJacket: Node = mix(topCol.mul(microTone).mul(foldTop).mul(weaveTex), teeColFinal, opening)
  const upperDye: Node = mix(shirtCol, underJacket, jacketAmt)

  // ---- Trousers / chinos: clean single colour, sharp waist shadow under belt, subtle outer seam, cloth folds.
  const waistShadow: Node = smoothstep(-.048, -.038, relY).mul(float(1).sub(smoothstep(-.032, -.026, relY))).mul(beltOn)
  const legSeam: Node = float(1).sub(smoothstep(.006, .014, relZ.abs())).mul(smoothstep(.07, .11, absX))
  const lowerDye: Node = pantsCol.mul(microTone).mul(foldPants).mul(weaveTex)
    .mul(float(1).sub(waistShadow.mul(.22)).sub(legSeam.mul(.10)))

  // ---- Belt & metallic front buckle.
  const beltEdge: Node = smoothstep(-.034, -.029, relY).mul(float(1).sub(smoothstep(-.026, -.021, relY)))
    .add(smoothstep(.001, .005, relY).mul(float(1).sub(smoothstep(.007, .011, relY))))
  const buckleMask: Node = isFront
    .mul(float(1).sub(smoothstep(.022, .027, absX)))
    .mul(smoothstep(-.026, -.021, relY))
    .mul(float(1).sub(smoothstep(.000, .005, relY)))
    .mul(inBelt)
  const beltCol: Node = mix(vec3(.072, .054, .042).mul(float(1).sub(beltEdge.mul(.35))), vec3(.48, .44, .38), buckleMask)

  // ---- Shoes.
  const shoeCol: Node = vec3(.055, .048, .044).mul(microTone)

  // ---- Headscarf: clean single scarf colour with soft folds.
  const scarfFold: Node = relX.mul(24).add(relY.mul(14)).sin().mul(.045).add(1)
  const scarfDye: Node = hair.mul(tone.clamp(.20, .94).mul(.38).add(.65)).mul(scarfFold)

  let dyed: Node = mix(rgb, upperDye, topZone.mul(.99))
  dyed = mix(dyed, lowerDye, pantsZone.mul(.99))
  dyed = mix(dyed, beltCol, inBelt.mul(.99))
  dyed = mix(dyed, shoeCol, isShoe.mul(.96))
  dyed = mix(dyed, skin.mul(tone.mul(1.12).add(.63)), skinMask.mul(.88))
  dyed = mix(dyed, hair.mul(tone.mul(2).add(.67)), hairMask.mul(.84))
  dyed = mix(dyed, scarfDye, scarfMask.mul(.96))
  // A bare chest or a bald head (role.x = 3): smooth skin, with a little shape drawn on the front of the chest.
  const front: Node = smoothstep(.03, .08, relZ)
  const under: Node = relY.sub(.27).add(absX.sub(.085).pow(2).mul(2.2)).abs()
  const pectoral: Node = float(1).sub(smoothstep(.004, .03, under)).mul(float(1).sub(smoothstep(.13, .17, absX))).mul(smoothstep(.012, .06, absX))
  const sternum: Node = float(1).sub(smoothstep(.003, .016, absX)).mul(smoothstep(.26, .3, relY)).mul(float(1).sub(smoothstep(.37, .42, relY)))
  const nipple: Node = float(1).sub(smoothstep(.008, .012, vec3(absX.sub(.085), relY.sub(.3), 0).length()))
  const shape: Node = float(1).sub(front.mul(pectoral.mul(.11).add(sternum.mul(.1)).add(nipple.mul(.38))))
  // Our own bare skin (colour.a set) brings the picture of the neck it joins and is shaded just as the head is there;
  // a bald head has none and stays plain.
  const joined: Node = mix(fabric, skin.mul(fabric.dot(vec3(.29, .57, .14)).mul(1.12).add(.63)), .88)
  const plainSkin: Node = skin.mul(tone.sqrt().mul(.12).add(.97))
  dyed = mix(dyed, mix(plainSkin, joined, smoothstep(.5, .9, colourAttr.a)).mul(shape), smoothstep(2.2, 2.9, role.x))

  // Riding gloves when on the scooter (wrist trim matches the helmet accent).
  const onGlove: Node = smoothstep(.5, .56, glv).mul(gloves)
  const gloveTrim: Node = smoothstep(.5, .56, glv).mul(float(1).sub(smoothstep(.8, .86, glv)))
  const gloveWeave: Node = weave.x.add(weave.y).mul(.5).add(.75)
  const gloveCol: Node = mix(
    mix(vec3(.028, .03, .034), vec3(.078, .082, .088), smoothstep(1.35, 1.8, glv)).mul(gloveWeave),
    stripeCol,
    gloveTrim,
  )
  const bodyCol: Node = mix(dyed, gloveCol, onGlove)

  // sewn: 0 body, 1 sewn mundu/sari/caps, 2 lower legs under mundu, 3 helmet shell, 4 helmet stripe/liner, 5 3D jacket shell, 6 3D jacket zip.
  const isCloth: Node = smoothstep(.5, 1.0, sewn)
  const isLegs: Node = smoothstep(1.5, 2.0, sewn)
  const isShell: Node = smoothstep(2.5, 3.0, sewn)
  const isStripe: Node = smoothstep(3.5, 4.0, sewn)
  const isJacketShell: Node = smoothstep(4.5, 5.0, sewn)
  const isZip: Node = smoothstep(5.5, 6.0, sewn)

  const clothCol: Node = fabric.mul(detail)
  const legsCol: Node = fabric.mul(skin).mul(.84)
  const stripeMix: Node = mix(vec3(.055, .055, .06), stripeCol, fabric.r)

  const jFold: Node = relX.mul(30).add(relY.mul(8)).sin().mul(.048)
    .add(relY.mul(19).sub(absX.mul(18)).add(relZ.mul(12)).sin().mul(.034))
    .add(1)
  const jShade: Node = float(1)
    .sub(colourAttr.r.mul(.18))
    .sub(colourAttr.g.mul(.07))
    .sub(colourAttr.b.mul(.24))
  const jacketShellCol: Node = coatCol.mul(jFold).mul(weaveTex).mul(jShade)

  const zipTeeth: Node = relY.mul(240).sin().mul(.18).add(.85)
  const zipCol: Node = vec3(.50, .48, .44).mul(zipTeeth)

  let finalCol: Node = mix(bodyCol, clothCol, isCloth)
  finalCol = mix(finalCol, legsCol, isLegs)
  finalCol = mix(finalCol, helmetCol, isShell)
  finalCol = mix(finalCol, stripeMix, isStripe)
  finalCol = mix(finalCol, jacketShellCol, isJacketShell)
  finalCol = mix(finalCol, zipCol, isZip)
  m.colorNode = vec4(finalCol, 1)

  let rough: Node = float(.88)
  rough = mix(rough, float(.42), inBelt)
  rough = mix(rough, float(.26), buckleMask)
  rough = mix(rough, float(.48), isShoe)
  rough = mix(rough, float(.62), onGlove)
  rough = mix(rough, float(.88), isCloth)
  rough = mix(rough, float(.74), isLegs)
  rough = mix(rough, float(.19), isShell)
  rough = mix(rough, mix(float(.88), float(.24), fabric.r), isStripe)
  rough = mix(rough, mix(float(.62), float(.78), colourAttr.b), isJacketShell)
  rough = mix(rough, float(.25), isZip)
  m.roughnessNode = rough

  let metal: Node = float(0)
  metal = mix(metal, float(.65), buckleMask)
  metal = mix(metal, float(.09), isShell.mul(float(1).sub(isStripe)))
  metal = mix(metal, float(0), isJacketShell)
  metal = mix(metal, float(.74), isZip)
  m.metalnessNode = metal
  m.maskNode = sample.a.greaterThan(.35)

  return {
    material: m,
    uniforms: {skinU, hairU, topU, teeU, pantsU, detailU, jacketU, coatU, printU, weaveU, beltU, glovesU, helmetU, stripeU},
  }
}

/** Measure a body at one height, without its arms or hair (matches src/people/models.ts). */
function girthOf(scene: T.Object3D, y: number): Girth {
  const box = new T.Box3(), point = new T.Vector3()
  scene.traverse(o => {
    if (!isSkinned(o) || !getMat(o).name.endsWith('_body')) return
    const joints = o.geometry.getAttribute('skinIndex'), weights = o.geometry.getAttribute('skinWeight')
    for (let i = 0; i < joints.count; i++) {
      let arm = 0
      for (let j = 0; j < 4; j++) {
        if (/UpperArm|Forearm|Hand|Finger/.test(o.skeleton.bones[joints.getComponent(i, j)]?.name ?? '')) arm += weights.getComponent(i, j)
      }
      o.getVertexPosition(i, point)
      if (arm < .3 && Math.abs(point.y - y) < .035) box.expandByPoint(point)
    }
  })
  const centre = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3())
  return {x: centre.x, z: centre.z, width: size.x / 2 + .008, depth: size.z / 2 + .008}
}

/** Ensure every geometry piece has the exact same 8-buffer attribute layout before merging. */
function stampFabric(g: T.BufferGeometry, atlas: PlayerAtlas, sewnCode: number): T.BufferGeometry {
  if (!g.getAttribute('normal')) g.computeVertexNormals()
  const n = g.getAttribute('position').count
  const [u0, v0] = atlas.uvOf(0, .5, .5)
  const uvs = new Float32Array(n * 2)
  const coatA = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    uvs[i * 2] = u0
    uvs[i * 2 + 1] = v0
    coatA[i * 4 + 3] = sewnCode
  }
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setAttribute('coatA', new T.Float32BufferAttribute(coatA, 4))
  g.setAttribute('coatB', new T.Float32BufferAttribute(new Float32Array(n * 4), 4))
  const col = g.getAttribute('color') as T.BufferAttribute | undefined
  const bytes = new Uint8Array(n * 4)
  if (col) {
    for (let i = 0; i < n; i++) {
      bytes[i * 4] = Math.round(T.MathUtils.clamp(col.getX(i), 0, 1) * 255)
      bytes[i * 4 + 1] = Math.round(T.MathUtils.clamp(col.getY(i), 0, 1) * 255)
      bytes[i * 4 + 2] = Math.round(T.MathUtils.clamp(col.getZ(i), 0, 1) * 255)
      bytes[i * 4 + 3] = 255
    }
    g.deleteAttribute('color')
  } else {
    bytes.fill(255)
  }
  g.setAttribute('colour', new T.Uint8BufferAttribute(bytes, 4, true))
  return g
}

function rigidSkin(g: T.BufferGeometry, bone: number, hex: string | [number, number, number]): T.BufferGeometry {
  const c = Array.isArray(hex) ? hex : new T.Color(hex).toArray()
  const n = g.getAttribute('position').count
  const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]
    si[i * 4] = bone; sw[i * 4] = 1
  }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4))
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4))
  return g
}

function lowerLegsFor(skeleton: T.Skeleton, fit: Fit, female: boolean, atlas: PlayerAtlas): T.BufferGeometry[] {
  const result: T.BufferGeometry[] = []
  for (const s of ['L', 'R']) {
    const knee = skeleton.getBoneByName(`Bip01_${s}_Calf`)!
    const ankle = skeleton.getBoneByName(`Bip01_${s}_Foot`)!
    const thigh = knee.parent as T.Bone
    const a = ankle.getWorldPosition(new T.Vector3()), k = knee.getWorldPosition(new T.Vector3())
    const top = fit.hem + .064
    const f = T.MathUtils.clamp((top - a.y) / (k.y - a.y), 0, 1.24)
    const axis = k.clone().sub(a)
    const shade = female ? '#423d48' : '#fff9eb'
    const unskinned = new T.LatheGeometry([
      new T.Vector2(.028, -.05 / axis.length()), new T.Vector2(.031, 0), new T.Vector2(.033, f * .16), new T.Vector2(.046, f * .48), new T.Vector2(.055, f * .72), new T.Vector2(.047, f * .93), new T.Vector2(.05, f),
    ], 16).scale(1, axis.length(), .91)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
      .translate(a.x, a.y, a.z)
    const shin = rigidSkin(unskinned, skeleton.bones.indexOf(knee), shade)
    const p = shin.getAttribute('position'), si = shin.getAttribute('skinIndex'), sw = shin.getAttribute('skinWeight')
    for (let i = 0; i < p.count; i++) {
      const w = T.MathUtils.smoothstep(p.getY(i), k.y - .1, k.y + .05) * .55
      si.setY(i, skeleton.bones.indexOf(thigh)); sw.setX(i, 1 - w); sw.setY(i, w)
    }
    result.push(stampFabric(shin, atlas, female ? 1 : 2))
    const foot = skeleton.bones.indexOf(ankle)
    const sole = a.y - .083, z = a.z + .075
    // Narrow at the heel and ankle, wide and flat at the toes.
    const shape = new T.SphereGeometry(1, 16, 10)
    const p3 = shape.getAttribute('position')
    for (let i = 0; i < p3.count; i++) {
      const along = p3.getZ(i), wide = .036 + .011 * T.MathUtils.smoothstep(along, -.6, .5), high = .034 - .016 * T.MathUtils.smoothstep(along, -.3, .8)
      p3.setXYZ(i, a.x + p3.getX(i) * wide, sole + .019 + high * (p3.getY(i) * .75 + .55), z + along * .112)
    }
    shape.computeVertexNormals()
    result.push(stampFabric(rigidSkin(shape, foot, '#fff9eb'), atlas, 2))
    const sandal = new T.CylinderGeometry(1, 1, .016, 20).scale(.052, 1, .12).translate(a.x, sole + .011, z)
    const strap = new T.TorusGeometry(.044, .007, 6, 16, Math.PI).scale(1, .9, 1).translate(a.x, sole + .02, z + .035)
    for (const part of [sandal, strap]) result.push(stampFabric(rigidSkin(part, foot, '#312b27'), atlas, 1))
  }
  return result
}

interface HeadFit { cx: number; cz: number; browY: number; topY: number; rx: number; rz: number; bone: number }

/** Measure exact skull dome in bind pose so caps, helmets, and headscarf face openings fit every body cleanly. */
function measureHead(scene: T.Object3D, skeleton: T.Skeleton): HeadFit {
  const head = skeleton.getBoneByName('Bip01_Head')!
  const bone = skeleton.bones.indexOf(head)
  const hPos = head.getWorldPosition(new T.Vector3())
  const box = new T.Box3(), pt = new T.Vector3()
  scene.traverse(o => {
    if (!isSkinned(o) || getMat(o).name.endsWith('_opacity')) return
    const joints = o.geometry.getAttribute('skinIndex'), weights = o.geometry.getAttribute('skinWeight')
    for (let i = 0; i < joints.count; i++) {
      let hw = 0
      for (let j = 0; j < 4; j++) {
        if (o.skeleton.bones[joints.getComponent(i, j)]?.name === 'Bip01_Head') hw += weights.getComponent(i, j)
      }
      if (hw < .5) continue
      o.getVertexPosition(i, pt)
      if (pt.y >= hPos.y - .02 && pt.y <= hPos.y + .25 && Math.abs(pt.x - hPos.x) < .13 && Math.abs(pt.z - hPos.z) < .15) {
        box.expandByPoint(pt)
      }
    }
  })
  const c = box.isEmpty() ? hPos.clone().add(new T.Vector3(0, .1, 0)) : box.getCenter(new T.Vector3())
  const s = box.isEmpty() ? new T.Vector3(.18, .2, .21) : box.getSize(new T.Vector3())
  const topY = box.isEmpty() ? hPos.y + .19 : box.max.y
  return {
    cx: c.x,
    cz: c.z,
    topY,
    browY: topY - .072,
    rx: T.MathUtils.clamp(s.x * .5, .084, .106),
    rz: T.MathUtils.clamp(s.z * .5, .094, .118),
    bone,
  }
}

interface ClipVert {
  x: number; y: number; z: number
  nx: number; ny: number; nz: number
  u: number; v: number
  ca: [number, number, number, number]
  cb: [number, number, number, number]
  cr: [number, number, number, number]
  si: [number, number, number, number]
  sw: [number, number, number, number]
}

function lerpClipVert(a: ClipVert, b: ClipVert, t: number): ClipVert {
  const L = T.MathUtils.lerp
  const influence = new Map<number, number>()
  for (const [v, amt] of [[a, 1 - t], [b, t]] as const) {
    for (let j = 0; j < 4; j++) {
      const joint = v.si[j], w = v.sw[j] * amt
      influence.set(joint, (influence.get(joint) ?? 0) + w)
    }
  }
  const best = [...influence].sort((u, v) => v[1] - u[1]).slice(0, 4)
  const sum = best.reduce((acc, j) => acc + j[1], 0) || 1
  return {
    x: L(a.x, b.x, t), y: L(a.y, b.y, t), z: L(a.z, b.z, t),
    nx: L(a.nx, b.nx, t), ny: L(a.ny, b.ny, t), nz: L(a.nz, b.nz, t),
    u: L(a.u, b.u, t), v: L(a.v, b.v, t),
    ca: [L(a.ca[0], b.ca[0], t), L(a.ca[1], b.ca[1], t), L(a.ca[2], b.ca[2], t), L(a.ca[3], b.ca[3], t)],
    cb: [L(a.cb[0], b.cb[0], t), L(a.cb[1], b.cb[1], t), L(a.cb[2], b.cb[2], t), L(a.cb[3], b.cb[3], t)],
    cr: [L(a.cr[0], b.cr[0], t), L(a.cr[1], b.cr[1], t), L(a.cr[2], b.cr[2], t), L(a.cr[3], b.cr[3], t)],
    si: [best[0]?.[0] ?? 0, best[1]?.[0] ?? 0, best[2]?.[0] ?? 0, best[3]?.[0] ?? 0],
    sw: [(best[0]?.[1] ?? 0) / sum, (best[1]?.[1] ?? 0) / sum, (best[2]?.[1] ?? 0) / sum, (best[3]?.[1] ?? 0) / sum],
  }
}

/** Clip a convex polygon against half-space fn(v) >= 0. */
function clipPoly(poly: ClipVert[], fn: (v: ClipVert) => number): ClipVert[] {
  const out: ClipVert[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const da = fn(a), db = fn(b)
    if (da >= 0) out.push(a)
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db)
      out.push(lerpClipVert(a, b, T.MathUtils.clamp(t, 0, 1)))
    }
  }
  return out
}

/** A collar, or another small part of a shirt that stays close round the neck. */
const neckPiece = (box: T.Box3, neckY: number, middle: number) =>
  box.max.y > neckY - .02 && box.min.x > middle - .1 && box.max.x < middle + .1

function buildBodyPieces(
  scene: T.Object3D,
  target: T.Skeleton,
  atlas: PlayerAtlas,
  headFit: HeadFit,
  hasScarf: boolean,
  fit?: Fit,
  style?: Style,
  jacket = false,
): T.BufferGeometry[] {
  const pieces: T.BufferGeometry[] = []
  const pelvisPos = target.getBoneByName('Bip01_Pelvis')!.getWorldPosition(new T.Vector3())
  const neckPos = target.getBoneByName('Bip01_Neck')!.getWorldPosition(new T.Vector3())
  const waistY = pelvisPos.y + .078
  const neckY = neckPos.y
  const torsoX = pelvisPos.x
  const torsoZ = pelvisPos.z

  scene.traverse(o => {
    if (!isSkinned(o)) return
    const mat = getMat(o), isHead = mat.name.endsWith('_head'), isAlpha = mat.name.endsWith('_opacity')
    // Hair cards of the body's own make way for a costume's hair; the lashes, low on the face, stay.
    if (isAlpha && style?.ownHair) {
      o.geometry.computeBoundingBox()
      if (new T.Box3().setFromObject(o).max.y > headFit.topY - .06) return
    }
    const slot = atlas.register(mat.map, mat.name)
    const g = o.geometry, pos = g.getAttribute('position'), sourceUV = g.getAttribute('uv')
    const rawNormal = g.getAttribute('normal'), index = g.index!
    const weights = g.getAttribute('skinWeight'), joints = g.getAttribute('skinIndex')
    const indexMap = o.skeleton.bones.map(b => target.bones.findIndex(bone => bone.name === b.name))
    const position: number[] = [], normals: number[] = [], texcoords: number[] = []
    const coatA: number[] = [], coatB: number[] = [], colourBytes: number[] = []
    const newSkin: number[] = [], newWeights: number[] = [], indices: number[] = []
    const vertex = new T.Vector3()
    const collar = new Uint8Array(pos.count), arm = new Float32Array(pos.count), eye = new Uint8Array(pos.count)

    // What each vertex is, decided for a whole piece of the picture at once.
    const bare = new Uint8Array(pos.count), shod = new Uint8Array(pos.count), scarf = new Uint8Array(pos.count), fringe = new Uint8Array(pos.count)
    for (const piece of piecesOf(o)) {
      const {box, colour} = piece, [r, gr, b] = colour
      const large = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) > .06
      let kind: Uint8Array | null = null
      // Eyeballs, teeth and lashes: white or grey hair must not dye them.
      if ((isHead || isAlpha) && !large) kind = eye
      else if (isAlpha) {
        if (hasScarf && large) kind = fringe
      } else if (isHead) {
        // Anything large, pale and grey in a head's picture is the headscarf. Eyes and teeth are small.
        if (hasScarf && large && !skinColoured(colour) && Math.max(r, gr, b) - Math.min(r, gr, b) < 40 && r > 110) kind = scarf
      } else if (box.max.y < .17) kind = shod
      else if (skinColoured(colour) && (piece.arms > .45 || (box.max.y > neckY - .12 && box.min.y > neckY - .42))) kind = bare
      // A hood that is part of the dress.
      else if (hasScarf && box.max.y > neckY + .1) kind = scarf
      // Under a jacket the shirt's collar leaves would poke through it in scraps: the tips go, and of the other parts round
      // the neck only what shows in the jacket's opening stays.
      if (jacket && !isHead && !isAlpha && neckPiece(box, neckY, torsoX)) for (const v of piece.verts) {
        const at = o.getVertexPosition(v, vertex)
        if (box.min.y > neckY - .11 || (Math.abs(at.x - torsoX) > .062 && at.y < neckY - .012)) collar[v] = 1
      }
      if (kind) for (const v of piece.verts) kind[v] = 1
    }

    for (let i = 0; i < pos.count; i++) {
      o.getVertexPosition(i, vertex)
      position.push(vertex.x, vertex.y, vertex.z)
      normals.push(rawNormal.getX(i), rawNormal.getY(i), rawNormal.getZ(i))
      const y = vertex.y
      let hands = 0, fingers = 0, arms = 0, forearm = 0, foot = 0
      for (let j = 0; j < 4; j++) {
        const k = joints.getComponent(i, j), w = weights.getComponent(i, j)
        const name = o.skeleton.bones[k]?.name ?? ''
        newSkin.push(Math.max(0, indexMap[k]))
        newWeights.push(w)
        if (/Hand|Finger/.test(name)) hands += w
        if (/Finger/.test(name)) fingers += w
        if (/Clavicle|UpperArm|Forearm/.test(name)) arms += w
        if (/Forearm/.test(name)) forearm += w
        if (/Foot|Toe/.test(name)) foot += w
      }
      // coatA.x: 1 = the shader tells skin from hair by colour (heads), 2 = all skin. y: may be hair or scarf. z: cloth.
      const headOrHair = (isHead || isAlpha) && !scarf[i]
      const shaved = !!style?.bald && isHead && !eye[i]
        && (y > headFit.browY - .022 || (vertex.z < headFit.cz + .03 && y > headFit.browY - .06) || (vertex.z < headFit.cz - .03 && y > headFit.browY - .1))
      coatA.push(
        shaved ? 3 : headOrHair ? (isHead ? 1 : 0) : bare[i] ? 2 : 0,
        !shaved && !eye[i] && (scarf[i] || (headOrHair && !hasScarf)) ? 1 : 0,
        isHead || isAlpha || bare[i] || scarf[i] ? 0 : 1,
        0,
      )
      arm[i] = hands
      // Store exact bind-pose body coordinates so fragment shader borders stay millimeter sharp.
      coatB.push(y - waistY, vertex.x - torsoX, vertex.z - torsoZ, hands + fingers)

      // Red channel: the scarf on a head or hood, otherwise how much of the vertex belongs to an arm.
      const rChan = scarf[i] ? 1 : isHead || isAlpha ? 0 : T.MathUtils.smoothstep(arms, .25, .55)
      const isShoe = shod[i]
      const neckT = T.MathUtils.clamp((neckY - y) / .26, 0, 1)
      const cuffT = T.MathUtils.smoothstep(forearm, .55, .85) * T.MathUtils.smoothstep(hands, .02, .28)
      colourBytes.push(
        Math.round(T.MathUtils.clamp(rChan, 0, 1) * 255),
        Math.round(isShoe * 255),
        Math.round(neckT * 255),
        Math.round(T.MathUtils.clamp(cuffT, 0, 1) * 255),
      )
      texcoords.push(...atlas.uvOf(slot, sourceUV.getX(i), sourceUV.getY(i)))
    }

    const cutoff = fit ? fit.waist - .024 : 0
    const edges = new Map<number, number>()
    function cut(a: number, b: number) {
      const key = Math.min(a, b) * pos.count + Math.max(a, b)
      const former = edges.get(key)
      if (former !== undefined) return former
      const t = (cutoff - position[a * 3 + 1]) / (position[b * 3 + 1] - position[a * 3 + 1])
      const next = position.length / 3
      edges.set(key, next)
      const lerpArr = (arr: number[], stride: number, round = false) => {
        for (let j = 0; j < stride; j++) {
          const val = T.MathUtils.lerp(arr[a * stride + j], arr[b * stride + j], t)
          arr.push(round ? Math.round(val) : val)
        }
      }
      lerpArr(position, 3); lerpArr(normals, 3); lerpArr(coatA, 4)
      lerpArr(coatB, 4); lerpArr(colourBytes, 4, true); lerpArr(texcoords, 2)
      const influence = new Map<number, number>()
      for (const [idx, amt] of [[a, 1 - t], [b, t]] as const) {
        for (let j = 0; j < 4; j++) {
          const joint = newSkin[idx * 4 + j], w = newWeights[idx * 4 + j] * amt
          influence.set(joint, (influence.get(joint) ?? 0) + w)
        }
      }
      const best = [...influence].sort((u, v) => v[1] - u[1]).slice(0, 4)
      const sum = best.reduce((acc, j) => acc + j[1], 0) || 1
      for (let j = 0; j < 4; j++) { newSkin.push(best[j]?.[0] ?? 0); newWeights.push((best[j]?.[1] ?? 0) / sum) }
      return next
    }
    for (let i = 0; i < index.count; i += 3) {
      const face = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
      // The fringe of a headscarf shows as a torn edge at this size: the cloth ends in its own clean hem without it.
      if (face.some(v => fringe[v]) || face.every(v => collar[v])) continue
      // Bare above the waist: only the hands are kept; torso and arms are made as plain skin of their own.
      if ((style?.bare || style?.jacket?.buttons) && !isHead && !isAlpha && face.every(v => arm[v] < .35 && position[v * 3 + 1] > waistY - .03)) continue
      if (!fit) { indices.push(...face); continue }
      const clipped: number[] = []
      for (let j = 0; j < 3; j++) {
        const a = face[j], b = face[(j + 1) % 3], inside = position[a * 3 + 1] >= cutoff
        if (inside) clipped.push(a)
        if (inside !== (position[b * 3 + 1] >= cutoff)) clipped.push(cut(a, b))
      }
      for (let j = 2; j < clipped.length; j++) indices.push(clipped[0], clipped[j - 1], clipped[j])
    }
    const out = new T.BufferGeometry()
    out.setIndex(indices)
    out.userData.body = !isHead && !isAlpha
    out.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    out.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    out.setAttribute('uv', new T.Float32BufferAttribute(texcoords, 2))
    out.setAttribute('skinIndex', new T.Uint16BufferAttribute(newSkin, 4))
    out.setAttribute('skinWeight', new T.Float32BufferAttribute(newWeights, 4))
    out.setAttribute('coatA', new T.Float32BufferAttribute(coatA, 4))
    out.setAttribute('coatB', new T.Float32BufferAttribute(coatB, 4))
    out.setAttribute('colour', new T.Uint8BufferAttribute(new Uint8Array(colourBytes), 4, true))
    pieces.push(out)
  })
  return pieces
}

/** Smooth normals across vertices that share a place, so cut and unshared triangles still look like soft cloth. */
function weldNormals(g: T.BufferGeometry) {
  const pos = g.getAttribute('position'), index = g.index!, sums = new Map<string, T.Vector3>()
  const key = (i: number) => `${Math.round(pos.getX(i) * 2500)},${Math.round(pos.getY(i) * 2500)},${Math.round(pos.getZ(i) * 2500)}`
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
  for (let i = 0; i < index.count; i += 3) {
    const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    a.fromBufferAttribute(pos, ids[0]); b.fromBufferAttribute(pos, ids[1]).sub(a); c.fromBufferAttribute(pos, ids[2]).sub(a)
    b.cross(c)
    for (const id of ids) {
      const k = key(id), sum = sums.get(k)
      if (sum) sum.add(b)
      else sums.set(k, b.clone())
    }
  }
  const out = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) (sums.get(key(i)) ?? a.set(0, 0, 1)).clone().normalize().toArray(out, i * 3)
  g.setAttribute('normal', new T.BufferAttribute(out, 3))
}

/**
 * Builds a real 3D open-front jacket with padded shoulders, rising collar, and metallic zipper tracks
 * skinned to the exact same skeleton (merged into Player body for zero extra draw calls).
 */
function buildJacketPieces(
  scene: T.Object3D,
  target: T.Skeleton,
  atlas: PlayerAtlas,
  hasScarf: boolean,
  wrapped: boolean,
  cut?: Style['jacket'],
): T.BufferGeometry[] {
  const pelvisPos = target.getBoneByName('Bip01_Pelvis')!.getWorldPosition(new T.Vector3())
  const neckPos = target.getBoneByName('Bip01_Neck')!.getWorldPosition(new T.Vector3())
  const waistY = pelvisPos.y + .078
  const hemY = waistY + (cut?.hem ?? (wrapped ? .046 : -.022)) // above the rolled band of a mundu
  const neckY = neckPos.y
  const torsoX = pelvisPos.x
  const torsoZ = pelvisPos.z
  const openX = cut?.openX ?? .056
  const armhole = Math.abs(target.getBoneByName('Bip01_L_UpperArm')!.getWorldPosition(new T.Vector3()).x - torsoX) + .012
  const [u0, v0] = atlas.uvOf(0, .5, .5)

  const posOut: number[] = [], normOut: number[] = [], uvOut: number[] = []
  const caOut: number[] = [], cbOut: number[] = [], colOut: number[] = []
  const siOut: number[] = [], swOut: number[] = [], idxOut: number[] = []

  const emitPoly = (poly: ClipVert[]) => {
    if (poly.length < 3) return
    const base = posOut.length / 3
    for (const v of poly) {
      const rx = v.x - torsoX, ry = v.y - waistY, rz = v.z - torsoZ
      const absX = Math.abs(rx)
      const isFront = rz > .01
      // Outward push: smoothed blend of vertex normal + horizontal torso radial so edges never tear.
      const radLen = Math.hypot(rx, rz) || 1
      let dx = v.nx * .72 + (rx / radLen) * .28
      let dy = v.ny * .72
      let dz = v.nz * .72 + (rz / radLen) * .28
      const dLen = Math.hypot(dx, dy, dz) || 1
      dx /= dLen; dy /= dLen; dz /= dLen

      const shY = T.MathUtils.smoothstep(v.y, neckY - .16, neckY - .055) * (1 - T.MathUtils.smoothstep(v.y, neckY - .015, neckY + .04))
      const shX = T.MathUtils.smoothstep(absX, .095, .185)
      const shoulder = shY * shX
      const collar = T.MathUtils.smoothstep(v.y, neckY - .072, neckY - .026) * (1 - T.MathUtils.smoothstep(absX, .095, .145)) * (1 - T.MathUtils.smoothstep(rz, -.01, .04))

      const outAmt = cut ? .014 : hasScarf ? .006 + collar * .004 : .016 + shoulder * .015
      const upAmt = cut || hasScarf ? 0 : shoulder * .006
      const px = v.x + dx * outAmt
      const py = v.y + dy * outAmt + upAmt
      const pz = v.z + dz * outAmt

      const lapelEdge = Math.max(
        isFront ? (1 - T.MathUtils.smoothstep(Math.abs(absX - openX), .004, .022)) : 0,
        collar * .85,
      )
      const ribTrim = Math.max(
        1 - T.MathUtils.smoothstep(v.y, hemY + .018, hemY + .046),
        v.cr[3],
      )

      posOut.push(px, py, pz)
      normOut.push(v.nx, v.ny, v.nz)
      uvOut.push(u0, v0)
      caOut.push(0, 0, 0, 5)
      cbOut.push(ry, rx, rz, v.cb[3])
      colOut.push(
        Math.round(T.MathUtils.clamp(lapelEdge, 0, 1) * 255),
        Math.round(T.MathUtils.clamp(shoulder, 0, 1) * 255),
        Math.round(T.MathUtils.clamp(ribTrim, 0, 1) * 255),
        255,
      )
      siOut.push(v.si[0], v.si[1], v.si[2], v.si[3])
      swOut.push(v.sw[0], v.sw[1], v.sw[2], v.sw[3])
    }
    for (let j = 2; j < poly.length; j++) idxOut.push(base, base + j - 1, base + j)
  }

  scene.traverse(o => {
    if (!isSkinned(o)) return
    const mat = getMat(o)
    if (mat.name.endsWith('_head') || mat.name.endsWith('_opacity')) return
    const g = o.geometry, pos = g.getAttribute('position'), rawNormal = g.getAttribute('normal'), index = g.index!
    const weights = g.getAttribute('skinWeight'), joints = g.getAttribute('skinIndex')
    const indexMap = o.skeleton.bones.map(b => target.bones.findIndex(bone => bone.name === b.name))
    const verts: ClipVert[] = []
    const pt = new T.Vector3()
    const isHandVert = new Uint8Array(pos.count), hood = new Uint8Array(pos.count)
    // Left out of the shell: a hood, and the shirt's own collar, which puffed outwards stands up in torn-looking flaps.
    for (const {box, verts: own} of piecesOf(o)) {
      if ((hasScarf && box.max.y > neckY + .1) || neckPiece(box, neckY, torsoX)) for (const v of own) hood[v] = 1
    }

    for (let i = 0; i < pos.count; i++) {
      o.getVertexPosition(i, pt)
      let hands = 0, fingers = 0, forearm = 0
      const si: [number, number, number, number] = [0, 0, 0, 0]
      const sw: [number, number, number, number] = [0, 0, 0, 0]
      for (let j = 0; j < 4; j++) {
        const k = joints.getComponent(i, j), w = weights.getComponent(i, j)
        const name = o.skeleton.bones[k]?.name ?? ''
        si[j] = Math.max(0, indexMap[k])
        sw[j] = w
        if (/Hand|Finger/.test(name)) hands += w
        if (/Finger/.test(name)) fingers += w
        if (/Forearm/.test(name)) forearm += w
      }
      if (hands > .42) isHandVert[i] = 1
      const cuffT = T.MathUtils.smoothstep(forearm, .55, .85) * T.MathUtils.smoothstep(hands, .02, .32)
      verts.push({
        x: pt.x, y: pt.y, z: pt.z,
        nx: rawNormal.getX(i), ny: rawNormal.getY(i), nz: rawNormal.getZ(i),
        u: u0, v: v0,
        ca: [0, 0, 0, 5],
        cb: [pt.y - waistY, pt.x - torsoX, pt.z - torsoZ, hands + fingers],
        cr: [0, 0, 0, cuffT],
        si, sw,
      })
    }

    for (let i = 0; i < index.count; i += 3) {
      const ia = index.getX(i), ib = index.getX(i + 1), ic = index.getX(i + 2)
      if (isHandVert[ia] || isHandVert[ib] || isHandVert[ic] || hood[ia] || hood[ib] || hood[ic]) continue
      const va = verts[ia], vb = verts[ib], vc = verts[ic]
      if (va.y < hemY && vb.y < hemY && vc.y < hemY) continue
      // The neckline is one level cut, a little lower in front than behind.
      const neckline = (v: ClipVert) => cut
        ? neckY - .012 - Math.max(0, v.z - torsoZ) * .28 - v.y
        : neckY - (v.z > torsoZ ? Math.min(.04, (v.z - torsoZ) * .5) : 0) + .005 - v.y
      let clippedHem = clipPoly(clipPoly([va, vb, vc], v => v.y - hemY), neckline)
      // Without sleeves: the arms, held out in the modelled pose, are cut off in one straight line at each shoulder.
      if (cut?.sleeveless) clippedHem = clipPoly(clippedHem, v => armhole - Math.abs(v.x - torsoX))
      if (clippedHem.length < 3) continue
      const front = clippedHem.some(v => v.z > torsoZ + .005)
      if (!front) {
        emitPoly(clippedHem)
        continue
      }
      // Open-front cutout: split front torso cleanly at x = torsoX - openX and x = torsoX + openX.
      const leftPart = clipPoly(clippedHem, v => (torsoX - openX) - v.x)
      if (leftPart.length >= 3) emitPoly(leftPart)
      const rightPart = clipPoly(clippedHem, v => v.x - (torsoX + openX))
      if (rightPart.length >= 3) emitPoly(rightPart)
    }
  })

  const pieces: T.BufferGeometry[] = []
  if (idxOut.length > 0) {
    const shell = new T.BufferGeometry()
    shell.setIndex(idxOut)
    shell.setAttribute('position', new T.Float32BufferAttribute(posOut, 3))
    shell.setAttribute('normal', new T.Float32BufferAttribute(normOut, 3))
    shell.setAttribute('uv', new T.Float32BufferAttribute(uvOut, 2))
    shell.setAttribute('skinIndex', new T.Uint16BufferAttribute(siOut, 4))
    shell.setAttribute('skinWeight', new T.Float32BufferAttribute(swOut, 4))
    shell.setAttribute('coatA', new T.Float32BufferAttribute(caOut, 4))
    shell.setAttribute('coatB', new T.Float32BufferAttribute(cbOut, 4))
    shell.setAttribute('colour', new T.Uint8BufferAttribute(new Uint8Array(colOut), 4, true))
    weldNormals(shell)
    pieces.push(shell)
  }
  // No zip strips: the open front ends in one plain hem.
  return pieces
}

/** Build a curved peak/brim strip pointing toward +Z. */
function curvedPeak(cx: number, y: number, zStart: number, halfWidth: number, length: number, drop: number): T.BufferGeometry {
  const cols = 12, rows = 4
  const p: number[] = [], idx: number[] = []
  for (let r = 0; r <= rows; r++) {
    const v = r / rows
    const w = halfWidth * (1 - v * v * .32)
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1
      const arch = (1 - u * u) * .014 * (1 - v * .35)
      const curveZ = Math.cos(u * 1.15) * .022 * (1 - v * .5)
      p.push(cx + u * w, y + arch - v * drop, zStart + curveZ + v * length)
      if (r && c) {
        const d = r * (cols + 1) + c, a = d - cols - 2, b = d - cols - 1, e = d - 1
        idx.push(a, e, b, e, d, b)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.computeVertexNormals()
  return g
}

/** Pre-builds the 3 cap styles + 1 open-face helmet skinned to `Bip01_Head` for one body. */
function buildHeadwear(fit: HeadFit, atlas: PlayerAtlas) {
  const {cx, cz, browY, rx, rz, bone} = fit

  // 1. Cricket / baseball cap
  const capDome = new T.LatheGeometry([
    new T.Vector2(1.06, -.008), new T.Vector2(1.09, .018), new T.Vector2(1.02, .056),
    new T.Vector2(.76, .088), new T.Vector2(.36, .103), new T.Vector2(0, .107),
  ], 20).scale(rx, 1, rz).translate(cx, browY, cz - .006)
  const capPeak = curvedPeak(cx, browY + .004, cz + rz * .72, rx * 1.06, .084, .019)
  const capBtn = new T.CylinderGeometry(.009, .009, .006, 8).translate(cx, browY + .108, cz - .006)
  const cap1 = mergeGeometries([
    stampFabric(rigidSkin(capDome, bone, CAP_STYLES[1].color), atlas, 1),
    stampFabric(rigidSkin(capPeak, bone, '#171a20'), atlas, 1),
    stampFabric(rigidSkin(capBtn, bone, '#d89428'), atlas, 1),
  ])!

  // 2. Ribbed knit beanie
  const beanieDome = new T.LatheGeometry([
    new T.Vector2(1.08, -.026), new T.Vector2(1.13, -.016), new T.Vector2(1.14, .018),
    new T.Vector2(1.06, .022), new T.Vector2(1.04, .062), new T.Vector2(.82, .098),
    new T.Vector2(.44, .118), new T.Vector2(0, .125),
  ], 24).scale(rx, 1, rz)
  const bPos = beanieDome.getAttribute('position')
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i), z = bPos.getZ(i), a = Math.atan2(x, z)
    const rib = 1 + Math.cos(a * 20) * .018
    bPos.setX(i, x * rib + cx); bPos.setY(i, bPos.getY(i) + browY); bPos.setZ(i, z * rib + cz - .008)
  }
  beanieDome.computeVertexNormals()
  const cap2 = stampFabric(rigidSkin(beanieDome, bone, CAP_STYLES[2].color), atlas, 1)

  // 3. Flat cap
  const flatTop = new T.LatheGeometry([
    new T.Vector2(1.04, -.005), new T.Vector2(1.10, .022), new T.Vector2(1.08, .054),
    new T.Vector2(.82, .074), new T.Vector2(.38, .082), new T.Vector2(0, .084),
  ], 20).scale(rx * 1.04, 1, rz * 1.15).rotateX(.10).translate(cx, browY + .004, cz + .012)
  const flatPeak = curvedPeak(cx, browY + .004, cz + rz * .80, rx * .92, .048, .016)
  const cap3 = mergeGeometries([
    stampFabric(rigidSkin(flatTop, bone, CAP_STYLES[3].color), atlas, 1),
    stampFabric(rigidSkin(flatPeak, bone, '#3b3228'), atlas, 1),
  ])!

  // Open-face scooter helmet (sewn = 3 glossy shell, sewn = 4 accent stripe & dark liner/visor).
  const hrX = rx + .040, hrZ = rz + .042, hy = browY + .008, hz = cz - .008
  const smooth = (points: [number, number][], n: number) => new T.SplineCurve(points.map(p => new T.Vector2(...p))).getPoints(n)
  const shellDome = new T.LatheGeometry(smooth([
    [.94, -.02], [1.0, .012], [1.0, .042], [.90, .078], [.70, .101], [.40, .115], [.0001, .119],
  ], 16), 34).scale(hrX, 1, hrZ).rotateX(-.16).translate(cx, hy, hz)
  const shellSkirt = new T.LatheGeometry(smooth([
    [.84, -.150], [.93, -.128], [.99, -.075], [1.01, -.022], [1.0, .024],
  ], 10), 30, Math.PI * .34, Math.PI * 1.32).scale(hrX, 1, hrZ).rotateX(-.16).translate(cx, hy, hz)
  const stripeBand = new T.LatheGeometry([
    new T.Vector2(1.012, .012), new T.Vector2(1.020, .026), new T.Vector2(1.010, .042),
  ], 34).scale(hrX, 1, hrZ).rotateX(-.16).translate(cx, hy, hz)
  const browVisor = new T.LatheGeometry([
    new T.Vector2(1.02, -.024), new T.Vector2(1.035, .016),
  ], 18, -Math.PI * .34, Math.PI * .68).scale(hrX, 1, hrZ).rotateX(-.14).translate(cx, hy + .004, hz + .004)
  const liner = new T.LatheGeometry([
    new T.Vector2(.82, -.148), new T.Vector2(.91, -.06), new T.Vector2(.94, .015),
  ], 26, Math.PI * .34, Math.PI * 1.32).scale(hrX, 1, hrZ).rotateX(-.16).translate(cx, hy, hz)

  const helmetGeom = mergeGeometries([
    stampFabric(rigidSkin(shellDome, bone, [1, 1, 1]), atlas, 3),
    stampFabric(rigidSkin(shellSkirt, bone, [1, 1, 1]), atlas, 3),
    stampFabric(rigidSkin(stripeBand, bone, [1, 1, 1]), atlas, 4),
    stampFabric(rigidSkin(browVisor, bone, [0, 0, 0]), atlas, 4),
    stampFabric(rigidSkin(liner, bone, [0, 0, 0]), atlas, 4),
  ])!

  return {caps: [null, cap1, cap2, cap3] as const, helmet: helmetGeom}
}

interface BodySource {
  scene: T.Object3D
  rig: T.SkinnedMesh
  scale: number
  sole: number
  headFit: HeadFit
  headwear: ReturnType<typeof buildHeadwear>
  geometries: Map<string, T.BufferGeometry>
  clips: T.AnimationClip[]
  /** The character this body is dressed as, and its shapes once built. */
  costume?: CostumeId
  parts?: Part[]
  heads: Map<string, T.BufferGeometry | null>
}

/** `wear`: gloves and jacket for the ride. Used by visitors.ts (wear=false) and standalone rigs. */
export function animateBody(root: T.Object3D, animations: T.AnimationClip[], wear = false, scale = 1) {
  const find = (name: string) => T.AnimationClip.findByName(animations, name)!
  const findOpt = (name: string) => T.AnimationClip.findByName(animations, name) ?? null
  const bone = (name: string) => root.getObjectByName('Bip01_' + name) as T.Bone
  const boneOpt = (name: string) => (root.getObjectByName('Bip01_' + name) as T.Bone | undefined) ?? null
  const mixer = new T.AnimationMixer(root)
  const {clip, stride} = inPlace(find('walk'))
  const run = runClip()
  root.updateMatrixWorld(true)
  // Measure lift in the rig's own unscaled space so the run pelvis track matches the sole.
  const invScale = scale ? 1 / scale : 1
  const toeWorld = bone('L_Toe0').getWorldPosition(new T.Vector3())
  const lift = (toeWorld.y - root.position.y) * invScale
  const hipTrack = run.tracks[0]
  for (let i = 1; i < hipTrack.values.length; i += 3) hipTrack.values[i] += lift

  const idleBase = findOpt('idle_breathe') ?? find('idle')
  const lookClip = findOpt('idle_look_around')
  const waveClip = findOpt('wave')
  const [idle, walking, running, sitting] = [idleBase, clip, run, find('sit_chair_idle')].map(c => mixer.clipAction(c).play())
  const lookAct = lookClip ? mixer.clipAction(lookClip).play() : null
  const waveAct = waveClip ? mixer.clipAction(waveClip) : null
  if (lookAct) { lookAct.weight = 0; lookAct.timeScale = .82 }
  if (waveAct) { waveAct.weight = 0; waveAct.loop = T.LoopOnce; waveAct.clampWhenFinished = true }
  idle.timeScale = .92
  walking.timeScale = running.timeScale = sitting.timeScale = 0
  sitting.time = 1
  for (const a of [idle, walking, running]) a.weight = 0
  mixer.update(0)
  root.updateMatrixWorld(true)

  // Hips offset in world metres relative to the character's ground origin.
  const hips = bone('Pelvis').getWorldPosition(new T.Vector3())
  if (root.parent) root.parent.worldToLocal(hips)

  const pelvis = bone('Pelvis')
  const spine = bone('Spine')
  const spine1 = boneOpt('Spine1')
  const neck = bone('Neck')
  const head = bone('Head')
  const hands = [bone('L_Hand'), bone('R_Hand')]
  const leftFoot = bone('L_Foot'), feet = [leftFoot, bone('R_Foot')]
  const lUpper = bone('L_UpperArm'), rUpper = bone('R_UpperArm')
  const lFore = bone('L_Forearm'), rFore = bone('R_Forearm')

  root.rotation.order = 'YXZ'
  root.traverse(o => { o.receiveShadow = o.castShadow = true; o.frustumCulled = false })
  const fingers = ['L', 'R'].flatMap(s => [0, 1, 2, 3, 4].flatMap(n => ['', '1', '2'].map(k => bone(`${s}_Finger${n}${k}`))))
  const corrected = [
    pelvis, spine, ...(spine1 ? [spine1] : []), neck, head, ...fingers,
    ...['L', 'R'].flatMap(s => ['UpperArm', 'Forearm', 'Hand'].map(n => bone(`${s}_${n}`))),
    ...['L', 'R'].flatMap(s => ['Thigh', 'Calf', 'Foot'].map(n => bone(`${s}_${n}`))),
  ]
  const clean = corrected.map(b => b.quaternion.clone()), cleanPelvis = pelvis.position.clone()
  const palms = ['L', 'R'].map((s, i) => {
    const f = new T.Vector3()
    for (const n of [1, 2, 3, 4]) f.add(bone(`${s}_Finger${n}`).position)
    const length = f.multiplyScalar(.25).length(), z = f.clone().normalize()
    const x = bone(`${s}_Finger1`).position.clone().sub(bone(`${s}_Finger4`).position).multiplyScalar(i ? 1 : -1)
    x.addScaledVector(z, -x.dot(z)).normalize()
    return {length, back: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z)).invert()}
  })
  const CLOSE = [[0, 0, 0], ...Array(4).fill([1.0, 1.25, .7])]
  const THUMB = [[.75, -.3, .6], [.75, -.55, .35], [.6, -.4, .7]] as const, still = new T.Quaternion()
  const gripAt = new T.Vector3(), gripTurn = new T.Quaternion(), size = new T.Vector3(), along = new T.Vector3()
  const target = new T.Vector3(), side = new T.Vector3(), parent = new T.Quaternion(), bend = new T.Quaternion(), worldQ = new T.Quaternion()
  const collarAt = new T.Vector3(), tmpRight = new T.Vector3(), tmpFwd = new T.Vector3(), tmpUp = new T.Vector3()

  function hold(i: number, grip: T.Matrix4, k: number) {
    const hand = hands[i], palm = palms[i]
    grip.decompose(gripAt, gripTurn, size)
    gripAt.add(size.set(0, .043, -palm.length * .8).applyQuaternion(gripTurn))
    reach(root, i ? 'R' : 'L', hand.getWorldPosition(target).lerp(gripAt, k))
    hand.quaternion.slerp(bend.copy(gripTurn).multiply(palm.back).premultiply(hand.parent!.getWorldQuaternion(parent).invert()), k)
    hand.updateMatrixWorld(true)
    along.set(1, 0, 0).applyQuaternion(gripTurn)
    CLOSE.forEach((joints, n) => joints.forEach((angle: number, j: number) => {
      const f = fingers[i * 15 + n * 3 + j]
      f.parent!.getWorldQuaternion(parent).invert()
      f.quaternion.premultiply(bend.setFromAxisAngle(side.copy(along).applyQuaternion(parent), angle * k))
      f.updateMatrixWorld(true)
    }))
    THUMB.forEach(([x, y, z], j) => {
      const f = fingers[i * 15 + j], next = fingers[i * 15 + Math.min(2, j + 1)]
      f.parent!.getWorldQuaternion(parent)
      along.copy(j < 2 ? next.position : f.position).normalize().applyQuaternion(f.quaternion).applyQuaternion(parent)
      side.set(i ? x : -x, y, z).normalize().applyQuaternion(gripTurn)
      bend.setFromUnitVectors(along, side); bend.slerp(still.identity(), 1 - k)
      f.quaternion.premultiply(parent).premultiply(bend).premultiply(parent.invert())
      f.updateMatrixWorld(true)
    })
  }

  let phase = 0, moving = 0, crouch = 0
  let studioOn = false, studioBlend = 0, studioClock = 0
  let reactKind: StudioReaction | null = null, reactAge = 0, reactDur = 0

  function rotateBoneWorld(b: T.Bone, ax: number, ay: number, az: number, angle: number) {
    if (Math.abs(angle) < 1e-4) return
    b.parent!.getWorldQuaternion(parent).invert()
    root.getWorldQuaternion(worldQ)
    side.set(ax, ay, az).applyQuaternion(worldQ).applyQuaternion(parent)
    b.quaternion.premultiply(bend.setFromAxisAngle(side, angle))
    b.updateMatrixWorld(true)
  }
  const tilt = (b: T.Bone, angle: number) => rotateBoneWorld(b, 1, 0, 0, angle)
  const yawBone = (b: T.Bone, angle: number) => rotateBoneWorld(b, 0, 1, 0, angle)
  const roll = (b: T.Bone, angle: number) => rotateBoneWorld(b, 0, 0, 1, angle)

  const ankles = [new T.Vector3(), new T.Vector3()], facing = new T.Quaternion(), from = new T.Vector3(), to = new T.Vector3()
  const legs = feet.map(f => ({foot: f, calf: f.parent as T.Bone, thigh: f.parent!.parent as T.Bone}))
  /** The way from one joint to the next as the body sees it: x to its left, y up, z forward. */
  const way = (a: T.Object3D, b: T.Object3D) => { root.getWorldQuaternion(worldQ).invert(); return tmpUp.subVectors(b.getWorldPosition(to), a.getWorldPosition(from)).applyQuaternion(worldQ) }
  /** Turns a bone so that the next joint lies that way. */
  function point(b: T.Bone, next: T.Object3D, x: number, y: number, z: number, k: number) {
    root.getWorldQuaternion(worldQ)
    tmpUp.subVectors(next.getWorldPosition(to), b.getWorldPosition(from)).normalize()
    bend.identity().slerp(parent.setFromUnitVectors(tmpUp, to.set(x, y, z).normalize().applyQuaternion(worldQ)), k)
    b.parent!.getWorldQuaternion(parent)
    b.quaternion.premultiply(parent).premultiply(bend).premultiply(parent.invert())
    b.updateMatrixWorld(true)
  }
  /** Hips over the ankles, legs nearly straight, back upright, head over the shoulders. `k`: how much of it. */
  function stand(k: number, arms: number) {
    head.getWorldQuaternion(facing)
    feet.forEach((f, i) => f.getWorldPosition(ankles[i]))
    // Both hips level and square to the front.
    let v = way(legs[1].thigh, legs[0].thigh)
    yawBone(pelvis, Math.atan2(v.z, v.x) * k)
    v = way(legs[1].thigh, legs[0].thigh)
    roll(pelvis, -Math.atan2(v.y, v.x) * k)
    // The hips go where the legs are almost stretched.
    root.getWorldQuaternion(worldQ); root.getWorldPosition(from)
    const mid = tmpRight.copy(ankles[0]).add(ankles[1]).multiplyScalar(.5), hip = pelvis.getWorldPosition(tmpFwd)
    let rise = Infinity
    legs.forEach(({calf, foot, thigh}, i) => {
      const at = thigh.getWorldPosition(from), knee = calf.getWorldPosition(to), length = at.distanceTo(knee) + knee.distanceTo(foot.getWorldPosition(collarAt))
      const wide = Math.hypot(at.x - hip.x + mid.x - ankles[i].x, at.z - hip.z + mid.z - ankles[i].z)
      rise = Math.min(rise, ankles[i].y + Math.sqrt(Math.max(.01, (length * .9988) ** 2 - wide * wide)) - at.y)
    })
    collarAt.set(0, 0, .012).applyQuaternion(worldQ).add(mid)
    hip.lerp(collarAt.setY(hip.y + rise), k)
    pelvis.position.copy(pelvis.parent!.worldToLocal(hip))
    pelvis.updateMatrixWorld(true)
    v = way(spine, neck)
    tilt(spine, (-.012 - Math.atan2(v.z, v.y)) * k)
    v = way(spine, neck)
    roll(spine, Math.atan2(v.x, v.y) * k)
    v = way(neck, head)
    tilt(neck, (.13 - Math.atan2(v.z, v.y)) * k)
    // He still looks where the recording looks.
    head.quaternion.slerp(facing.premultiply(head.parent!.getWorldQuaternion(parent).invert()), k)
    head.updateMatrixWorld(true)
    // The arms hang beside the body, a little bent.
    point(lUpper, lFore, .2, -1, -.03, arms); point(rUpper, rFore, -.2, -1, -.03, arms)
    point(lFore, hands[0], .1, -1, .2, arms); point(rFore, hands[1], -.1, -1, .2, arms)
    feet.forEach((f, i) => solveLimb(f, ankles[i], k))
    pelvis.updateMatrixWorld(true)
  }

  /** What the own eyes see: on foot everything below the neck, in the saddle only arms, hands and legs. */
  const whole: T.SkinnedMesh[] = [], limbs: T.SkinnedMesh[] = [], saddle: T.SkinnedMesh[] = []
  root.traverse(o => { if (isSkinned(o)) whole.push(o) })
  const gloves = uniform(0), dressed = new Map<T.Material, T.Material>()
  let gloveLevel = 0
  if (wear) for (const mesh of whole) {
    const g = mesh.geometry, bones = g.getAttribute('skinIndex'), weights = g.getAttribute('skinWeight'), n = g.getAttribute('position').count, part = new Float32Array(n * 3)
    const names = mesh.skeleton.bones.map(b => b.name)
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
      const name = names[bones.getComponent(i, k)], w = weights.getComponent(i, k)
      if (/Hand|Finger/.test(name)) part[i * 3] += w
      if (/Finger/.test(name)) part[i * 3 + 1] += w
      if (/Spine|Clavicle|UpperArm|Forearm/.test(name)) part[i * 3 + 2] += w
    }
    g.setAttribute('glove', new T.BufferAttribute(part, 3))
    const old = mesh.material as T.MeshStandardMaterial
    if (!dressed.has(old)) {
      const m = new T.MeshStandardNodeMaterial()
      // deno-lint-ignore no-explicit-any
      for (const key in old) if (!/^(uuid|id|type|version|is.*)$/.test(key)) try { (m as any)[key] = (old as any)[key] } catch { /* read only */ }
      const at: Node = attribute('glove', 'vec3'), on: Node = smoothstep(.5, .56, at.x).mul(gloves), trim: Node = smoothstep(.5, .56, at.x).mul(float(1).sub(smoothstep(.8, .86, at.x)))
      const weave: Node = (uv() as Node).mul(420).fract().sub(.5).abs(), cloth: Node = weave.x.add(weave.y).mul(.5).add(.75), blend = mix as Node
      const glove: Node = blend((blend(vec3(.028, .03, .034), vec3(.075, .078, .084), smoothstep(.35, .8, at.y)) as Node).mul(cloth), vec3(.8, .3, .012), trim)
      const own: Node = (materialColor as Node).rgb, jacket: Node = smoothstep(.45, .52, at.z).mul(on.oneMinus()).mul(gloves)
      const slate: Node = (vec3 as Node)(.05, .062, .085).mul(own.g.mul(1.5).add(.35)).mul(cloth)
      m.colorNode = vec4(blend(blend(own, slate, jacket), glove, on), 1)
      m.roughnessNode = mix(materialRoughness as Node, float(.62), on.max(jacket))
      dressed.set(old, m)
    }
    mesh.material = dressed.get(old)!
  }
  function makeLimbs(targets: T.SkinnedMesh[], into: T.SkinnedMesh[]) {
    // Exclude neck and head (plus all facial/eye/jaw descendants of head), never the clavicles or torso.
    const excluded=new Set<T.Object3D>([neck])
    head.traverse(o=>excluded.add(o))
    const headMesh=/(?:^|_)(head|hair|eye|eyelash|lash|opacity|teeth|tongue|brow)/i
    for(const mesh of targets){
      const matName=(mesh.material as T.Material|undefined)?.name??''
      if(headMesh.test(matName)||headMesh.test(mesh.name)) continue
      const g=mesh.geometry,bones=g.getAttribute('skinIndex'),weights=g.getAttribute('skinWeight'),index=g.index
      const cut=mesh.skeleton.bones.map(b=>excluded.has(b))
      // A rider's lens sits over the hips, behind the chest: shirt, jacket, collar and scarf would hang right in front of it.
      const chest=mesh.skeleton.bones.map(b=>into===saddle&&/Spine[12]|Clavicle/.test(b.name))
      const drop=(i:number)=>{let sum=0,torso=0;for(let k=0;k<4;k++){const b=bones.getComponent(i,k),w=weights.getComponent(i,k);if(cut[b]) sum+=w;if(chest[b]) torso+=w}return sum>.15||torso>.4}
      const n=index?index.count:g.getAttribute('position').count,at=(i:number)=>index?index.getX(i):i,list:number[]=[]
      for(let i=0;i<n;i+=3){const t=[at(i),at(i+1),at(i+2)];if(!t.some(drop)) list.push(...t)}
      if(!list.length) continue
      const part=new T.BufferGeometry()
      for(const [name,a] of Object.entries(g.attributes)) part.setAttribute(name,a)
      part.setIndex(list)
      const limb = new T.SkinnedMesh(part, mesh.material)
      limb.bind(mesh.skeleton, mesh.bindMatrix)
      limb.frustumCulled = false; limb.receiveShadow = true; limb.castShadow = false; limb.visible = false
      mesh.parent!.add(limb)
      into.push(limb)
    }
  }

  function rebuildLimbs() {
    for (const l of [...limbs, ...saddle]) { l.geometry.dispose(); l.removeFromParent() }
    limbs.length = saddle.length = 0
  }

  function triggerReaction(kind: StudioReaction) {
    reactKind = kind
    reactAge = 0
    reactDur = kind === 'wave' ? 1.25 : kind === 'body' ? 1.05 : 1.38
    if (kind === 'wave' && waveAct) {
      waveAct.reset().play()
      waveAct.timeScale = 1.15
    }
  }

  const walkStride = stride * scale, runStride = RUN_STRIDE * scale
  return {
    root, hips, head, rebuildLimbs,
    setStudio(on: boolean) { studioOn = on },
    react: triggerReaction,
    get gloved(): number { return gloveLevel },
    set gloved(k: number) { gloveLevel = k; gloves.value = k },
    eyes(on: boolean, bodyMeshes = whole, riding = false) {
      if (on && !limbs.length) { makeLimbs(bodyMeshes, limbs); makeLimbs(bodyMeshes, saddle) }
      for (const m of bodyMeshes) m.layers.set(on ? SHADOW_ONLY : 0)
      for (const m of limbs) m.visible = on && !riding
      for (const m of saddle) m.visible = on && riding
    },
    animate(dt: number, g: Gait) {
      const fast = T.MathUtils.smoothstep(g.speed, WALK + .25, RUN - .7)
      moving = T.MathUtils.damp(moving, T.MathUtils.smoothstep(g.speed, .05, .75), 14, dt)
      phase = (phase + g.distance / T.MathUtils.lerp(walkStride, runStride, fast)) % 1
      walking.time = phase * clip.duration
      running.time = ((phase - PASSING + 1) % 1) * run.duration

      studioBlend = T.MathUtils.damp(studioBlend, studioOn ? 1 : 0, 5.5, dt)
      if (studioBlend > .001 || reactKind) studioClock += dt

      let reactEnv = 0
      let waveW = 0
      if (reactKind) {
        reactAge += dt
        if (reactAge >= reactDur) {
          reactKind = null
          if (waveAct) waveAct.weight = 0
        } else if (reactKind === 'wave') {
          waveW = T.MathUtils.smoothstep(reactAge, 0, .18) * (1 - T.MathUtils.smoothstep(reactAge, reactDur - .32, reactDur))
          reactEnv = waveW
        } else {
          reactEnv = T.MathUtils.smoothstep(reactAge, 0, .24) * (1 - T.MathUtils.smoothstep(reactAge, reactDur - .44, reactDur))
        }
      }

      const afoot = 1 - g.seat
      const idleAmt = afoot * (1 - moving)
      // Gentle periodic look-around mixed into breathing idle while on the character screen.
      const lookCycle = (studioClock % 9.5)
      const lookPulse = studioBlend * (reactKind ? 0 : 1)
        * T.MathUtils.smoothstep(lookCycle, 2.4, 3.6) * (1 - T.MathUtils.smoothstep(lookCycle, 6.2, 7.6)) * .52
      if (lookAct) lookAct.weight = idleAmt * lookPulse * (1 - waveW)
      if (waveAct) waveAct.weight = afoot * waveW

      sitting.weight = g.seat
      idle.weight = idleAmt * (1 - lookPulse) * (1 - waveW)
      walking.weight = afoot * moving * (1 - fast)
      running.weight = afoot * moving * fast
      corrected.forEach((b, i) => b.quaternion.copy(clean[i])); pelvis.position.copy(cleanPelvis)
      relaxArms(root)
      mixer.update(dt)
      corrected.forEach((b, i) => clean[i].copy(b.quaternion)); cleanPelvis.copy(pelvis.position)

      crouch = T.MathUtils.damp(crouch, g.crouch ?? 0, 7, dt)
      root.updateMatrixWorld(true)

      // The recorded idle pushes the hips forward, bends the knees and hangs the head. Whoever stands, stands upright.
      if (idleAmt > .002) stand(idleAmt, idleAmt * (1 - waveW))

      // Character screen: slow breathing, a touch of sway, and reactions.
      const sWeight = studioBlend * idleAmt * (1 - waveW * .85)
      if (sWeight > .002) {
        const breath = Math.sin(studioClock * 1.45)
        roll(spine, Math.sin(studioClock * .58) * .008 * sWeight)
        tilt(spine, breath * .007 * sWeight)
        if (spine1) tilt(spine1, breath * -.009 * sWeight)
        // Gentle curious gaze drift when no customization reaction is playing.
        const gazeScale = sWeight * (1 - reactEnv)
        yawBone(neck, (.07 + Math.sin(studioClock * .41) * .08) * gazeScale)
        tilt(head, Math.sin(studioClock * .29 + 1.1) * .024 * gazeScale)
      }

      if (reactKind && reactEnv > .001 && afoot > .5) {
        if (reactKind === 'top') {
          // Hand smoothly reaches up to adjust the shirt collar / jacket lapel.
          tilt(neck, .09 * reactEnv)
          tilt(head, .15 * reactEnv)
          yawBone(head, -.14 * reactEnv)
          root.getWorldQuaternion(worldQ)
          neck.getWorldPosition(collarAt)
          tmpRight.set(1, 0, 0).applyQuaternion(worldQ)
          tmpFwd.set(0, 0, 1).applyQuaternion(worldQ)
          tmpUp.set(0, 1, 0).applyQuaternion(worldQ)
          collarAt
            .addScaledVector(tmpRight, -.068)
            .addScaledVector(tmpFwd, .132)
            .addScaledVector(tmpUp, -.072)
          solveLimb(hands[1], collarAt, reactEnv * .90)
        } else if (reactKind === 'bottom') {
          // Relaxed glance down at the legs / mundu / trousers.
          tilt(spine, .10 * reactEnv)
          yawBone(spine, .11 * reactEnv)
          tilt(neck, .22 * reactEnv)
          tilt(head, .26 * reactEnv)
        } else if (reactKind === 'body') {
          // Small confident shoulder turn while eyes hold the camera.
          yawBone(spine, .24 * reactEnv)
          yawBone(head, -.14 * reactEnv)
        } else if (reactKind === 'wave' && !waveAct) {
          // Procedural fallback wave if a clip pack omits `wave`.
          root.getWorldQuaternion(worldQ)
          head.getWorldPosition(collarAt)
          tmpRight.set(1, 0, 0).applyQuaternion(worldQ)
          tmpFwd.set(0, 0, 1).applyQuaternion(worldQ)
          tmpUp.set(0, 1, 0).applyQuaternion(worldQ)
          collarAt
            .addScaledVector(tmpRight, -.28 + Math.sin(reactAge * 13) * .09)
            .addScaledVector(tmpFwd, .22)
            .addScaledVector(tmpUp, .12)
          solveLimb(hands[1], collarAt, waveW * .95)
        }
      }

      if (Math.abs(crouch) > .001) {
        tilt(spine, crouch)
        tilt(neck, -crouch * .8)
      }
      if (g.level) roll(neck, g.level)
      if (g.grips && (g.seat > .35 || g.grab)) {
        const k = g.grab ?? T.MathUtils.smoothstep(g.seat, .35, 1)
        g.grips.forEach((grip, i) => hold(i, grip, k))
      }
      if (g.board && g.seat > .35) feet.forEach((f, i) => solveLimb(f, g.board![i], T.MathUtils.smoothstep(g.seat, .35, 1)))
      root.updateMatrixWorld(true)
      if (g.foot && g.footDown) solveLimb(leftFoot, g.foot, g.footDown)
    },
  }
}

export async function actor() {
  const loader = makeLoader(true).setPath('/assets/people/')
  const atlas = createPlayerAtlas()
  const {material, uniforms} = createPlayerMaterial(atlas.atlas)
  const animCache = new Map<boolean, Promise<T.AnimationClip[]>>()
  const sourceCache = new Map<number, Promise<BodySource>>()
  // Characters are made from the same files as other people: each is fetched and held once.
  const files = new Map<string, ReturnType<typeof loader.loadAsync>>()
  const loadFile = (name: string) => {
    let p = files.get(name)
    if (!p) files.set(name, p = loader.loadAsync(`${name}.mid.glb`))
    return p
  }

  const loadAnims = (female: boolean) => {
    let p = animCache.get(female)
    if (!p) {
      p = loader.loadAsync(`rocketbox-anims-${female ? 'female' : 'male'}.glb`).then(g => g.animations)
      animCache.set(female, p)
    }
    return p
  }

  const loadSource = (bodyIdx: number) => {
    let p = sourceCache.get(bodyIdx)
    if (!p) {
      const info = AVATAR_BODIES[bodyIdx]
      p = Promise.all([loadFile(info.file), loadAnims(info.female)]).then(([{scene}, clips]) => {
        scene.updateMatrixWorld(true)
        let rig!: T.SkinnedMesh
        const bounds = new T.Box3(), pt = new T.Vector3()
        scene.traverse(o => {
          if (!isSkinned(o)) return
          rig ??= o
          const pos = o.geometry.getAttribute('position')
          for (let i = 0; i < pos.count; i++) bounds.expandByPoint(o.getVertexPosition(i, pt))
        })
        const scale = info.height / Math.max(.5, bounds.max.y - bounds.min.y)
        const sole = bounds.min.y * scale
        const headFit = measureHead(scene, rig.skeleton)
        const headwear = buildHeadwear(headFit, atlas)
        return {scene, rig, scale, sole, headFit, headwear, geometries: new Map(), clips, costume: info.costume, heads: new Map()}
      })
      sourceCache.set(bodyIdx, p)
    }
    return p
  }

  const wearer = (source: BodySource) => ({scene: source.scene, skeleton: source.rig.skeleton, clips: source.clips})

  /** The lower half of a kurta: the crowd's long tunic, in one plain colour. It hangs from the hips and follows the legs. */
  /** A shape drawn as bare skin in whatever tone is chosen, with the chest's own shading. */
  function stampSkin(g: T.BufferGeometry, source: BodySource): T.BufferGeometry {
    stampFabric(g, atlas, 0)
    const pelvis = source.rig.skeleton.getBoneByName('Bip01_Pelvis')!.getWorldPosition(new T.Vector3())
    const p = g.getAttribute('position'), role = g.getAttribute('coatA'), at = g.getAttribute('coatB')
    for (let i = 0; i < p.count; i++) {
      role.setX(i, 3)
      at.setXYZ(i, p.getY(i) - pelvis.y - .078, p.getX(i) - pelvis.x, p.getZ(i) - pelvis.z)
    }
    // The colour bytes carry the picture of the neck this skin joins, so that the material shades both alike.
    const colour = g.getAttribute('colour').array as Uint8Array, texel = g.getAttribute('texel')
    for (let i = 0; i < p.count; i++) colour.set([texel.getX(i), texel.getY(i), texel.getZ(i), 1].map(v => Math.round(v * 255)), i * 4)
    g.deleteAttribute('texel')
    return g
  }

  function longShirt(source: BodySource, hex: string) {
    const skel = source.rig.skeleton
    const g = fabricGeometry(skel, fitCloth(skel, 'kameez', false, y => girthOf(source.scene, y)), 'kameez', false)
    const colour = g.getAttribute('color'), base = new T.Color(hex)
    for (let i = 0; i < colour.count; i++) {
      const shade = .93 + .07 * Math.cos(i * .9)
      colour.setXYZ(i, base.r * shade, base.g * shade, base.b * shade)
    }
    // Its top goes under the jacket, so it is drawn in there and never shows through.
    const at = g.getAttribute('position'), hips = skel.getBoneByName('Bip01_Pelvis')!.getWorldPosition(new T.Vector3())
    for (let i = 0; i < at.count; i++) {
      const under = T.MathUtils.smoothstep(at.getY(i), hips.y + .045, hips.y + .12)
      at.setXYZ(i, hips.x + (at.getX(i) - hips.x) * (1 - .22 * under), at.getY(i), hips.z + (at.getZ(i) - hips.z) * (1 - .24 * under))
    }
    return g
  }

  /** A character's hair, beard, glasses and what it holds. The helmet takes the place of hair and turban; a rider holds nothing. */
  function costumeHead(source: BodySource, helmet: boolean, seated: boolean) {
    const key = `${helmet ? 1 : 0}${seated ? 1 : 0}`
    let g = source.heads.get(key)
    if (g !== undefined) return g
    source.parts ??= costumeParts(source.costume!, wearer(source)).map(part => ({...part, geometry: stampFabric(part.geometry, atlas, 1)}))
    g = joinParts(source.parts.filter(part => !(helmet && part.group === 'hair') && !(seated && part.group === 'prop')).map(part => part.geometry))
    source.heads.set(key, g)
    return g
  }

  function geometryFor(
    source: BodySource,
    female: boolean,
    hasScarf: boolean,
    garment: Garment | null,
    folded: boolean,
    jacket: boolean,
  ): T.BufferGeometry {
    const key = `${garment ?? 'pants'}/${folded ? 1 : 0}/${jacket ? 1 : 0}`
    let g = source.geometries.get(key)
    if (g) return g
    const skel = source.rig.skeleton
    const fit = garment ? fitCloth(skel, garment, folded, y => girthOf(source.scene, y)) : undefined
    const style = source.costume ? STYLES[source.costume] : undefined
    const pieces = buildBodyPieces(source.scene, skel, atlas, source.headFit, hasScarf, fit, style, jacket)
    const drape = fit && garment === 'drape' && shoulderDrape(skel, fit, pieces.filter(p => p.userData.body), false)
    if (fit) pieces.push(...lowerLegsFor(skel, fit, female, atlas))
    if (fit && garment) {
      pieces.push(stampFabric(fabricGeometry(skel, fit, garment, false), atlas, 1))
      pieces.push(stampFabric(waistRoll(skel, fit, garment, false), atlas, 1))
    }
    if (drape) pieces.push(stampFabric(drape, atlas, 1))
    if (jacket && !style?.jacket?.buttons) pieces.push(...buildJacketPieces(source.scene, skel, atlas, hasScarf, !!garment, style?.jacket))
    if (style?.kurta) pieces.push(stampFabric(longShirt(source, style.kurta), atlas, 1))
    if (source.costume) {
      const skin = costumeSkin(source.costume, wearer(source))
      pieces.push(...costumeCloth(source.costume, wearer(source)).map(part => stampFabric(part, atlas, 1)))
      pieces.push(...skin.map(part => stampSkin(part, source)))
    }
    g = mergeGeometries(pieces)!
    source.geometries.set(key, g)
    return g
  }

  // Stable outer group: main.ts, walker(), and ride.ts all hold references to `root` and `hips`.
  const root = new T.Group()
  root.name = 'Player'
  root.rotation.order = 'YXZ'
  const hips = new T.Vector3()

  let current = loadSavedAvatar()
  let activeBodyIdx = -1
  let activeGarmentKey = ''
  let activeRig: ReturnType<typeof animateBody> | null = null
  let activeInner: T.Object3D | null = null
  let activeBodyMesh: T.SkinnedMesh | null = null
  let activeCapMesh: T.SkinnedMesh | null = null
  let activeHelmetMesh: T.SkinnedMesh | null = null
  let activeSource: BodySource | null = null
  let glovedVal = 0
  let eyesOn = false, inSaddle = false
  let helmetShown = false
  let seated = false
  let studioOn = false
  let dressSeq = 0

  function applyUniforms(a: Avatar) {
    const info = AVATAR_BODIES[a.body]
    const {garment} = garmentOf(a)
    const style: Style = info.costume ? STYLES[info.costume] : {}
    uniforms.skinU.value.set(SKIN_TONES[a.skin].color)
    uniforms.hairU.value.set(style.hair ?? (info.headscarf ? SCARF_COLORS[a.hair].color : HAIR_TONES[a.hair].color))
    const top = style.top ?? TOP_COLORS[a.topColor].color
    uniforms.topU.value.set(top)
    uniforms.coatU.value.set(style.coat ?? top)
    uniforms.printU.value = style.print ?? 0
    uniforms.weaveU.value = style.weave ?? 1
    // Choose a clean high-contrast inner crew-neck T-shirt beneath open jackets (dark under light jackets, crisp off-white under dark).
    const lightTop = a.topColor === 1 || a.topColor === 2
    uniforms.teeU.value.set(style.top ?? (lightTop ? '#24262b' : '#ebe4d8'))
    uniforms.pantsU.value.set(style.pants ?? BOTTOM_STYLES[a.bottom].color)
    uniforms.jacketU.value = a.top === 1 ? 1 : 0
    uniforms.beltU.value = style.belt ?? (garment === null ? 1 : 0)
    uniforms.glovesU.value = glovedVal
    uniforms.detailU.value.set(garment === 'drape' ? '#f5efe2' : '#ffffff')
    uniforms.helmetU.value.set(HELMET_COLORS[a.helmet].color)
    uniforms.stripeU.value.set(HELMET_COLORS[a.helmet].stripe)
  }

  function syncHeadwear() {
    if (!activeSource || !activeCapMesh || !activeHelmetMesh) return
    const scarf = !!AVATAR_BODIES[current.body].headscarf
    // A character wears its own head things in the cap's place, so there is no extra draw call.
    const own = activeSource.costume
    const capGeom = own ? costumeHead(activeSource, helmetShown, seated) : scarf ? null : activeSource.headwear.caps[current.cap]
    activeCapMesh.visible = !!capGeom && (!!own || !helmetShown)
    if (capGeom && activeCapMesh.geometry !== capGeom) activeCapMesh.geometry = capGeom
    activeHelmetMesh.visible = helmetShown
    const layer = eyesOn ? SHADOW_ONLY : 0
    activeCapMesh.layers.set(layer)
    activeHelmetMesh.layers.set(layer)
  }

  function mountBody(bodyIdx: number, source: BodySource, garment: Garment | null, folded: boolean, jacket: boolean) {
    const info = AVATAR_BODIES[bodyIdx]
    const bodyGeom = geometryFor(source, info.female, !!info.headscarf, garment, folded, jacket)
    const garmentKey = `${garment ?? 'pants'}/${folded ? 1 : 0}/${jacket ? 1 : 0}`

    if (activeBodyIdx === bodyIdx && activeBodyMesh && activeRig) {
      if (activeGarmentKey !== garmentKey) {
        activeBodyMesh.geometry = bodyGeom
        activeRig.rebuildLimbs()
        if (eyesOn) activeRig.eyes(true, [activeBodyMesh], inSaddle)
        activeGarmentKey = garmentKey
      }
      syncHeadwear()
      return
    }

    if (activeInner) {
      activeRig?.rebuildLimbs()
      activeInner.removeFromParent()
    }
    const inner = clone(source.scene)
    const originals: T.SkinnedMesh[] = []
    inner.traverse(o => { if (isSkinned(o)) originals.push(o) })
    const skeleton = originals[0].skeleton
    inner.updateMatrixWorld(true)
    skeleton.boneInverses = []
    skeleton.calculateInverses()
    for (const o of originals) o.removeFromParent()

    const bodyMesh = new T.SkinnedMesh(bodyGeom, material)
    bodyMesh.bind(skeleton, new T.Matrix4())
    bodyMesh.castShadow = bodyMesh.receiveShadow = true
    bodyMesh.frustumCulled = false
    bodyMesh.name = 'Player body'
    inner.add(bodyMesh)

    const capMesh = new T.SkinnedMesh(source.headwear.caps[1], material)
    capMesh.bind(skeleton, new T.Matrix4())
    capMesh.castShadow = capMesh.receiveShadow = true
    capMesh.frustumCulled = false
    capMesh.visible = false
    capMesh.name = 'Player cap'
    inner.add(capMesh)

    const helmetMesh = new T.SkinnedMesh(source.headwear.helmet, material)
    helmetMesh.bind(skeleton, new T.Matrix4())
    helmetMesh.castShadow = helmetMesh.receiveShadow = true
    helmetMesh.frustumCulled = false
    helmetMesh.visible = false
    helmetMesh.name = 'Player helmet'
    inner.add(helmetMesh)

    inner.scale.setScalar(source.scale)
    inner.position.set(0, -source.sole, 0)
    // Temporarily measure seated hips in local space independent of outer root world transform.
    const savedPos = root.position.clone(), savedQuat = root.quaternion.clone()
    root.position.set(0, 0, 0); root.quaternion.identity()
    root.add(inner)
    root.updateMatrixWorld(true)
    const rig = animateBody(inner, source.clips, false, source.scale)
    rig.setStudio(studioOn)
    hips.copy(rig.hips)
    root.position.copy(savedPos); root.quaternion.copy(savedQuat)
    root.updateMatrixWorld(true)

    activeBodyIdx = bodyIdx
    activeGarmentKey = garmentKey
    activeRig = rig
    activeInner = inner
    activeBodyMesh = bodyMesh
    activeCapMesh = capMesh
    activeHelmetMesh = helmetMesh
    activeSource = source
    if (eyesOn) rig.eyes(true, [bodyMesh], inSaddle)
    syncHeadwear()
  }

  // Initial load: only the starting body (2 files), keeping first-load time unchanged.
  const firstSource = await loadSource(current.body)
  const firstCloth = garmentOf(current)
  mountBody(current.body, firstSource, firstCloth.garment, firstCloth.folded, current.top === 1)
  applyUniforms(current)
  const introWin = typeof window !== 'undefined' ? (window as unknown as {__INTRO_PROGRESS__?: (p: number) => void}) : null
  introWin?.__INTRO_PROGRESS__?.(.48)

  let prefetched = false
  function prefetchBodies() {
    if (prefetched) return
    prefetched = true
    void (async () => {
      for (let i = 0; i < AVATAR_BODIES.length; i++) {
        if (i !== activeBodyIdx) {
          try { await loadSource(i) } catch { /* ignore prefetch error */ }
        }
      }
    })()
  }

  async function dress(patch: Partial<Avatar>): Promise<Avatar> {
    const seq = ++dressSeq
    const prevBody = current.body
    current = normalizeAvatar({...current, ...patch})
    saveAvatar(current)
    applyUniforms(current)
    const {garment, folded} = garmentOf(current)
    const jacket = current.top === 1
    const needBody = current.body !== activeBodyIdx
    const needCloth = `${garment ?? 'pants'}/${folded ? 1 : 0}/${jacket ? 1 : 0}` !== activeGarmentKey
    if (needBody || needCloth) {
      const source = await loadSource(current.body)
      if (seq !== dressSeq) return current
      mountBody(current.body, source, garment, folded, jacket)
      if (needBody && prevBody !== current.body && studioOn) activeRig?.react('body')
    } else {
      syncHeadwear()
    }
    return current
  }

  return {
    root,
    hips,
    get head(): T.Bone { return activeRig!.head },
    get avatar(): Avatar { return {...current} },
    get tall(): number {
      const pelvis = activeBodyMesh!.skeleton, bone = pelvis.bones.findIndex(b => b.name === 'Bip01_Pelvis')
      const hip = new T.Matrix4().copy(pelvis.boneInverses[bone]).invert().elements[13]
      let top = hip
      for (const mesh of [activeBodyMesh, activeCapMesh, activeHelmetMesh]) if (mesh?.visible) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
        top = Math.max(top, mesh.geometry.boundingBox!.max.y)
      }
      return (top - hip) * activeSource!.scale
    },
    get code(): string { return encodeAvatar(current) },
    get helmetMesh(): T.SkinnedMesh | null { return activeHelmetMesh },
    get gloved(): number { return glovedVal },
    set gloved(k: number) {
      glovedVal = k
      uniforms.glovesU.value = k
    },
    setStudio(on: boolean) {
      studioOn = on
      activeRig?.setStudio(on)
    },
    react(kind: StudioReaction) {
      activeRig?.react(kind)
    },
    eyes(on: boolean, riding = false) {
      eyesOn = on
      inSaddle = riding
      if (activeRig && activeBodyMesh) activeRig.eyes(on, [activeBodyMesh], riding)
      syncHeadwear()
    },
    previewHelmet(show: boolean) {
      helmetShown = show
      syncHeadwear()
    },
    dress,
    prefetchBodies,
    animate(dt: number, g: Gait) {
      // In the saddle and with both hands on something, a stick or a bundle is put away.
      const busy = g.seat > .5 || (g.grab ?? 0) > .05
      if (seated !== busy) {
        seated = busy
        syncHeadwear()
      }
      activeRig?.animate(dt, g)
    },
  }
}

export type Actor = Awaited<ReturnType<typeof actor>>
