// node tools/people/dress-look.mjs [who ...] [key=value ...]   One sheet per person in captures/dress/: front, side, behind, head close-ups.
// A second sheet <name>-poses.png shows a walking step (top row) and the riding pose (bottom row).
// who: a number or name from AVATAR_BODIES (default: all). Keys of the avatar: top=1 bottom=2 topColor=4 hair=1 cap=0 skin=3, helmet=1 shows the helmet.
// Only the player's body on a plain ground, not the whole game, so a run takes under a minute.
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir, writeFile} from 'node:fs/promises'
import {chip} from '../chip.mjs'

const PAGE = `
import * as T from 'three/webgpu'
import {actor} from '/src/core/body.ts'
import {AVATAR_BODIES} from '/src/core/avatar.ts'
const W = 480, H = 900
const renderer = new T.WebGPURenderer({antialias: true})
await renderer.init()
renderer.setSize(W, H)
renderer.toneMapping = T.ACESFilmicToneMapping
document.body.append(renderer.domElement)
const scene = new T.Scene()
scene.background = new T.Color('#8c9ba0')
scene.add(new T.HemisphereLight('#dfeaff', '#8a7458', 1.7))
const key = new T.DirectionalLight('#ffe2b8', 2.6)
key.position.set(1.6, 2.6, 2.2)
scene.add(key)
const camera = new T.PerspectiveCamera(26, W / H, .05, 40)
const person = await actor()
scene.add(person.root)
const still = {distance: 0, speed: 0, seat: 0}
const at = new T.Vector3()
const clock = () => new Promise(d => requestAnimationFrame(d))
window.people = AVATAR_BODIES.map(b => b.label)
window.shoot = async ({patch, helmet, tag}) => {
  await person.dress(patch)
  person.previewHelmet(helmet)
  for (let i = 0; i < 20; i++) person.animate(.1, still)
  person.root.updateMatrixWorld(true)
  person.head.getWorldPosition(at)
  const head = at.y + .07, height = AVATAR_BODIES[person.avatar.body].height, mid = height / 2
  // [turn, distance, look height]
  const views = [[0, 4.3, mid], [-Math.PI / 2, 4.3, mid], [Math.PI, 4.3, mid], [0, 1.45, head - .12], [-.8, 1.45, head - .12], [-Math.PI / 2, 1.45, head - .12], [2.4, 1.45, head - .12], [Math.PI, 1.45, head - .12]]
  const sheet = document.createElement('canvas')
  sheet.width = W * 4; sheet.height = H * 2
  const ctx = sheet.getContext('2d')
  for (const [i, [turn, far, y]] of views.entries()) {
    person.root.rotation.y = turn
    camera.position.set(0, y + far * .06, far)
    camera.lookAt(0, y, 0)
    await clock()
    await renderer.renderAsync(scene, camera)
    ctx.drawImage(renderer.domElement, i % 4 * W, Math.floor(i / 4) * H)
  }
  ctx.fillStyle = '#000'
  ctx.font = '600 34px sans-serif'
  ctx.fillText(tag, 14, 40)
  await clock()
  const stand = sheet.toDataURL('image/png')
  // Arms swing and legs fold: walking above, riding below.
  const poses = [{speed: 1.3, seat: 0, step: .45}, {speed: 0, seat: 1, step: 0}]
  for (const [row, pose] of poses.entries()) {
    for (let i = 0; i < 20; i++) person.animate(.1, {distance: 0, speed: pose.speed, seat: pose.seat})
    person.animate(.001, {distance: pose.step, speed: pose.speed, seat: pose.seat})
    person.root.rotation.y = 0
    person.root.updateMatrixWorld(true)
    person.head.getWorldPosition(at)
    const top = at.y + .07
    for (const [i, [turn, far, y]] of [[0, 3.6, top - .65], [-Math.PI / 2, 3.6, top - .65], [Math.PI, 1.9, top - .35], [-.8, 1.45, top - .25]].entries()) {
      person.root.rotation.y = turn
      camera.position.set(0, y + far * .1, far)
      camera.lookAt(0, y, 0)
      await clock()
      await renderer.renderAsync(scene, camera)
      ctx.drawImage(renderer.domElement, i * W, row * H)
    }
  }
  for (let i = 0; i < 20; i++) person.animate(.1, still)
  ctx.fillStyle = '#000'
  ctx.fillText(tag + ': walking, riding', 14, 40)
  await clock()
  return [stand, sheet.toDataURL('image/png')]
}
window.triangles = async patch => {
  await person.dress(patch)
  let n = 0
  person.root.traverse(o => { if (o.isSkinnedMesh && o.visible && o.name.startsWith('Player')) n += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3 })
  return n
}
window.ready = true
`

const who = [], keys = {}
for (const a of process.argv.slice(2)) {
  const [k, v] = a.split('=')
  if (v === undefined) who.push(k)
  else keys[k] = Number(v)
}
const free = await chip()
let server, browser
try {
  server = await createServer({
    server: {host: '127.0.0.1', port: 5187, strictPort: true, hmr: false, watch: null}, logLevel: 'error',
    plugins: [{
      name: 'dress-look',
      resolveId: id => id === '/@dress-look' ? '\0dress-look' : undefined,
      load: id => id === '\0dress-look' ? PAGE : undefined,
      configureServer(s) {
        s.middlewares.use('/dress-look.html', (_q, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html><meta charset="utf-8"><body style="margin:0"><script type="module" src="/@dress-look"></script>')
        })
      },
    }],
  })
  await server.listen()
  browser = await chromium.launch({channel: 'chrome', headless: !process.env.SHOW, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=d3d11']})
  const page = await browser.newPage({viewport: {width: 480, height: 900}})
  const errors = []
  page.on('pageerror', e => errors.push(e.stack))
  page.on('console', m => { if (m.type() === 'error' && !m.location().url?.endsWith('favicon.ico')) errors.push(m.text() + ' ' + (m.location().url ?? '')) })
  await page.goto('http://127.0.0.1:5187/dress-look.html')
  await page.waitForFunction(() => window.ready, null, {timeout: 60000}).catch(e => { throw Error(errors.join('\n') || e.message) })
  const people = await page.evaluate(() => window.people)
  const chosen = who.length ? who.map(w => /^\d+$/.test(w) ? Number(w) : people.findIndex(p => p.toLowerCase().startsWith(w.toLowerCase()))) : people.map((_, i) => i)
  await mkdir('captures/dress', {recursive: true})
  const {helmet, ...patch} = keys
  const suffix = Object.entries(keys).map(([k, v]) => `-${k}${v}`).join('')
  for (const body of chosen) {
    const full = {body, skin: 3, hair: 0, cap: 0, top: 0, topColor: 3, bottom: 0, helmet: helmet ?? 0, name: people[body], ...patch}
    const tris = await page.evaluate(p => window.triangles(p), full)
    const [url, poses] = await page.evaluate(a => window.shoot(a), {patch: full, helmet: helmet !== undefined, tag: `${people[body]}${suffix} ${tris} tris`})
    const file = `captures/dress/${people[body].toLowerCase().replace(/ /g, '-')}${suffix}.png`
    await writeFile(file, Buffer.from(url.split(',')[1], 'base64'))
    await writeFile(file.replace('.png', '-poses.png'), Buffer.from(poses.split(',')[1], 'base64'))
    console.log(file, tris, 'triangles')
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser?.close()
  await server?.close()
  free()
}
