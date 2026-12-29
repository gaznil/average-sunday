// A studio in the game's own light: the trial bodies and today's, one at a time, moved by today's clips. Driven by body-look.mjs.
import * as T from 'three/webgpu'
import {float, mix, step, texture, uv} from 'three/tsl'
import {createLook} from '../../src/look/index.ts'
import {createModels, makeLoader} from '../../src/people/models.ts'

const canvas = document.querySelector('canvas')
const renderer = new T.WebGPURenderer({canvas, reversedDepthBuffer: true})
await renderer.init()
const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, innerWidth / innerHeight, .05, 420)
renderer.setSize(innerWidth, innerHeight, false)
const look = await createLook({scene, camera, renderer, params: {time: 'sunny', rain: false, cam: null}})
const ground = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.MeshStandardNodeMaterial({color: '#6f6a63', roughness: .95}))
ground.receiveShadow = true
scene.add(ground)

const loader = makeLoader()
const clips = {}
for (const sex of ['male', 'female']) clips[sex] = (await loader.loadAsync(`/assets/people/rocketbox-anims-${sex}.glb`)).animations
const today = await createModels(n => loader.loadAsync(`/assets/people/${n}.glb`), false)
const trial = await (await fetch('/assets/trial/bodies.json')).json()
// Six of today's: three men, three women, at the same heights as the trial's.
const best = [2, 4, 0, 7, 8, 10]
const people = []
// A plain loader: the crowd's drops the normal map.
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js')
const {MeshoptDecoder} = await import('three/addons/libs/meshopt_decoder.module.js')
const plain = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const missing = new Set()
for (const body of trial) {
  const root = (await plain.loadAsync(`/assets/trial/${body.name}.glb`)).scene
  root.traverse(o => {
    if (!o.isSkinnedMesh) return
    const old = o.material
    old.map.anisotropy = 4
    const m = new T.MeshStandardNodeMaterial({roughness: .84, metalness: 0, side: T.DoubleSide, normalMap: old.normalMap})
    // Skin has its own shine: its picture is the square at the top left of the atlas (make-body.py, RECTS).
    const skin = float(1).sub(step(1280 / 2048, uv().x)).mul(float(1).sub(step(1280 / 2048, uv().y)))
    m.roughnessNode = mix(float(.9), float(.66), skin)
    m.colorNode = texture(old.map, uv())
    m.maskNode = texture(old.map, uv()).a.greaterThan(.35)
    o.material = m
    o.castShadow = o.receiveShadow = true
    o.frustumCulled = false
  })
  people.push({name: body.name, root, source: clips[body.rig], mine: true})
}
for (const [i, b] of best.entries()) {
  const actor = today.make({index: i, routine: {body: b, height: trial[i].height, id: 'studio ' + i, activities: ['idle']}})
  actor.mesh.castShadow = true
  people.push({name: 'today ' + trial[i].name, root: actor.root, source: actor.clips})
}
/** Today's clips on another body: every bone keeps its own length, only the hips' place follows the clip, at this body's height. */
function fit(person, name) {
  const clip = T.AnimationClip.findByName(person.source, name).clone()
  if (!person.mine) return clip
  const hips = person.root.getObjectByName('Bip01_Pelvis'), rest = hips.userData.rest ??= hips.position.clone()
  const first = person.source.find(c => c.name === 'idle').tracks.find(t => t.name === 'Bip01_Pelvis.position')
  const scale = rest.y / first.values[1]
  clip.tracks = clip.tracks.filter(t => !t.name.endsWith('.position') || t.name === 'Bip01_Pelvis.position')
  for (const t of clip.tracks) {
    if (t.name === 'Bip01_Pelvis.position') t.values = t.values.map(v => v * scale)
    if (!person.root.getObjectByName(t.name.split('.')[0])) missing.add(t.name)
  }
  return clip
}

const sun = 254 * Math.PI / 180
const towards = Math.atan2(Math.sin(sun), -Math.cos(sun)) - .55
let shown
window.show = async ({person, view, angle = 0, clip = 'idle_breathe', time = 1}) => {
  const p = people[person]
  if (shown) scene.remove(shown.root)
  shown = p
  scene.add(p.root)
  p.root.position.set(0, 0, 0)
  p.root.rotation.y = towards + angle * Math.PI / 180
  p.mixer ??= new T.AnimationMixer(p.root)
  p.mixer.stopAllAction()
  p.mixer.uncacheRoot(p.root)
  p.mixer = new T.AnimationMixer(p.root)
  p.mixer.clipAction(fit(p, clip)).play()
  p.mixer.setTime(time)
  p.root.updateMatrixWorld(true)
  const at = name => p.root.getObjectByName(name).getWorldPosition(new T.Vector3())
  const head = at('Bip01_Head'), hips = at('Bip01_Pelvis')
  // The walk carries the body forward: the view goes with it.
  const target = new T.Vector3(hips.x, .9, hips.z)
  let far = 4.6
  if (view === 'half') { target.set(head.x, head.y - .3, head.z); far = 2.1 }
  if (view === 'face') { target.set(head.x, head.y + .06, head.z); far = .85 }
  if (view === 'hands') { target.copy(at('Bip01_R_Hand')); target.y -= .05; far = .75 }
  camera.position.set(target.x + Math.sin(towards) * far, target.y + (view === 'whole' ? .25 : 0), target.z + Math.cos(towards) * far)
  camera.lookAt(target)
  for (let i = 0; i < 6; i++) {
    look.update(.016, target)
    look.render()
    await new Promise(requestAnimationFrame)
  }
  return {missing: [...missing], head: head.y, feet: [at('Bip01_L_Toe0').y, at('Bip01_R_Toe0').y]}
}
window.people = people.map(p => p.name)
