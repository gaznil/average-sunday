// The start screen: the player with a kite on a windy hill, the menu over it, and the character screen a turn of the camera away.
// Only the player's own files are loaded. It opens in seconds; the street comes after Play.
import * as T from 'three/webgpu'
import {float, fract, pass, screenCoordinate, screenUV, sin, smoothstep, uniform, vec2, vec4} from 'three/tsl'
import {cue} from '../../audio'
import type {Actor} from '../../core/body'
import {AVATAR_BODIES, randomAvatar, type Avatar} from '../../core/avatar'
import {lastEnded, light} from '../../core/device'
import {fetchQuietly} from '../../core/files'
import {turn} from '../../core/screen'
import {openSettings, settingsOpen, settingsRemote, waitingRows} from '../../core/settings'
import {params, state, type Stage} from '../../core/stage'
import {createHill, ground} from './hill'
import {tellFullscreen} from './fullscreen'
import {createHome, type Line} from './home'
import {createKite} from './kite'
import {CATEGORIES, createPanel, type Category, type Weather} from './panel'

// deno-lint-ignore no-explicit-any
type Node = any
const intro = window as Window & {
  __INTRO_STREET__?: (canvas: HTMLCanvasElement) => void
  __INTRO_CLOSE__?: () => void
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Where the camera stands: compass round the person (0 behind him, half a turn in front), metres away, height, what it looks at,
 *  half the height of the picture at one metre, and where the person stands across the screen when it looks at him. */
interface Shot {round: number, far: number, high: number, x: number, y: number, z: number, tall: number, across: number}

export async function openLobby({renderer, camera}: Stage, person: Actor, canvas: HTMLCanvasElement) {
  const poster = import.meta.env.DEV && new URLSearchParams(location.search).has('menuPoster')
  const still = calm() || poster
  const hill = createHill({blades: light ? 15000 : 42000, still})
  const {scene} = hill
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.NeutralToneMapping
  scene.add(person.root)
  person.setStudio(true)
  person.root.visible = !poster
  person.root.position.set(0, ground(0, 0), 0)

  // ---- The picture: smooth edges for every blade, darker towards the corners.
  const pipeline = new T.RenderPipeline(renderer), view: Node = pass(scene, camera, {samples: 4})
  if (renderer.reversedDepthBuffer) view.renderTarget.depthTexture.type = T.FloatType
  const dim = uniform(0) as Node
  {
    const from: Node = (screenUV as Node).sub(.5), edge: Node = smoothstep(.34, .82, from.length())
    // A grain too fine to see: without it the wide smooth sky shows steps.
    const grain: Node = (fract((sin((screenCoordinate as Node).dot(vec2(12.9898, 78.233))) as Node).mul(43758.5453)) as Node).sub(.5).mul(.016).add(1)
    pipeline.outputNode = vec4(view.rgb.mul(grain).mul(float(1).sub(edge.mul(.5))).mul(float(1).sub(dim)), 1)
  }

  // ---- Kites: the own one, and those of others.
  const own = createKite(hill, {paper: '#ff8a00', cross: '#ffe6b0', tail: '#c9301f', close: true})
  const others = [
    {paper: '#d3362b', cross: '#ffe3b4', tail: '#ffd9a0', size: .92, near: [2.5, 4.9, -10], far: [9, 9, -34], from: [5, -3, -30]},
    {paper: '#1f8f86', cross: '#ffe9c0', tail: '#ffe3b4', size: .92, near: [-1.9, 3.7, -11.5], far: [-9, 12, -44], from: [-9, -4, -34]},
    {paper: '#f4ead2', cross: '#c9382c', tail: '#c9382c', size: .92, near: [4.9, 4.2, -13], far: [21, 11, -52], from: [15, -5, -40]},
  ].slice(0, light ? 2 : 3).map((k, i) => ({...k, kite: createKite(hill, {...k, seed: i + 1}), goal: new T.Vector3(...k.far as [number, number, number]), hand: new T.Vector3(...k.from as [number, number, number])}))

  // ---- Weather.
  let weather: Weather = params.rain ? 'rain' : params.time === 'evening' ? 'evening' : 'sunny'
  function setWeather(next: Weather, at = false) {
    weather = next
    params.time = next === 'rain' ? 'overcast' : next
    params.rain = next === 'rain'
    hill.setWeather(next, at)
  }
  setWeather(weather, true)

  // ---- Words.
  let zoom = false, helmet = false, targetSpin = 0, spin = 0, start!: () => void, leaving = false, page: 'home' | 'character' = 'home', focus: Line = 'play'
  const play = new Promise<void>(done => { start = done })
  function dress(patch: Partial<Avatar>, all = false) {
    const was = person.avatar
    void person.dress(patch).then(() => panel.render())
    if (pick) return
    if (all || patch.body !== undefined && patch.body !== was.body) person.react('body')
    else if (patch.top !== undefined && patch.top !== was.top || patch.topColor !== undefined && patch.topColor !== was.topColor) person.react('top')
    else if (patch.bottom !== undefined && patch.bottom !== was.bottom) person.react('bottom')
  }
  const panel = createPanel({
    getAvatar: () => person.avatar,
    onPatch: patch => dress(patch),
    onRandom: () => dress(randomAvatar(), true),
    onCategory(cat: Category) { zoom = !!CATEGORIES.find(c => c.id === cat)?.portrait },
    onHelmetPreview(show) { helmet = show; person.previewHelmet(show && page === 'character') },
    onTurn(by) { targetSpin += by },
    onDone: () => go('home'),
    getWeather: () => weather,
    onWeather: next => setWeather(next),
  })
  const home = createHome({
    onPlay: leave,
    onCharacter: () => go('character'),
    onSettings: () => openSettings(),
    onFocus(line) { focus = line },
    name: () => person.avatar.name,
  })
  document.body.classList.add('sunday-menu')
  waitingRows()
  if (lastEnded && light) home.say('Last time the street was too heavy for this phone. It now loads a lighter one.')
  let told = () => {}
  function go(next: typeof page) {
    page = next
    if (next !== 'home') told()
    targetSpin = 0
    panel.show(next === 'character')
    home.show(next === 'home', 3)
    person.previewHelmet(next === 'character' && helmet)
  }
  go('home'); home.show(true, 0)

  function leave() {
    if (leaving) return
    leaving = true
    told()
    void turn()
    person.previewHelmet(false)
    home.show(false)
    // The next hill frame becomes the loading backdrop. Stop rendering while the street builds.
    home.root.inert = true
  }

  // ---- Finger and mouse: turn the person on his own page, lead the kite and part the grass on the first.
  let pointer = -1, lastX = 0, touched = 0
  const seen = new T.Vector2(0, 0), led = new T.Vector2(0, 0)
  panel.drag.addEventListener('pointerdown', e => {
    pointer = e.pointerId; lastX = e.clientX
    panel.drag.setPointerCapture(e.pointerId); panel.drag.classList.add('dragging')
  })
  panel.drag.addEventListener('pointermove', e => { if (e.pointerId === pointer) { targetSpin += (e.clientX - lastX) * .011; lastX = e.clientX } })
  const end = (e: PointerEvent) => { if (e.pointerId === pointer) { pointer = -1; panel.drag.classList.remove('dragging') } }
  panel.drag.addEventListener('pointerup', end); panel.drag.addEventListener('pointercancel', end)
  panel.drag.addEventListener('dblclick', () => { targetSpin = 0 })
  const move = (e: PointerEvent) => { seen.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); touched = 1 }
  window.addEventListener('pointermove', move, {passive: true}); window.addEventListener('pointerdown', move, {passive: true})

  const HOME: Record<string, () => void> = {ArrowUp: () => home.step(-1), ArrowDown: () => home.step(1), Enter: () => home.press(), Escape: () => { home.back() }}
  const CHARACTER: Record<string, () => void> = {
    Enter: () => go('home'), Escape: () => go('home'), ArrowUp: () => panel.stepCategory(-1), ArrowDown: () => panel.stepCategory(1), ArrowLeft: () => panel.stepOption(-1), ArrowRight: () => panel.stepOption(1),
    KeyQ: () => { targetSpin -= .65 }, KeyE: () => { targetSpin += .65 }, KeyR: () => dress(randomAvatar(), true), KeyH: () => panel.selectCategory('helmet'),
  }
  function keys(e: KeyboardEvent) {
    const map = page === 'home' ? HOME : CHARACTER, act = map[e.code]
    if (!state.lobby || leaving || settingsOpen() || panel.isTyping() || home.typing() || e.ctrlKey || e.metaKey || e.altKey || !act || e.repeat && !e.code.startsWith('Arrow')) return
    // Enter on another button or a link presses that one.
    const on = document.activeElement
    if (e.code === 'Enter' && (on instanceof HTMLAnchorElement || on instanceof HTMLButtonElement && !on.closest('.menu-list'))) return
    if (on instanceof HTMLElement && on.closest('.menu-list')) on.blur()
    e.preventDefault(); cue('tap'); act()
  }
  window.addEventListener('keydown', keys)

  // ---- Camera.
  const upright = () => innerWidth <= 780 && innerHeight > innerWidth
  /** Only for tools/menu-faces.mjs: which height of the body, and how much of it. */
  let pick: [number, number] | null = null
  if (import.meta.env.DEV) Object.assign(state, {pick: (box: [number, number]) => { pick = box },
    /** For tools/menu-stance.mjs: where the joints are, in centimetres, to the side and to the front of the point between the ankles. */
    /** For tools/arms-check.mjs: length of both arms in centimetres, shoulder to wrist. */
    arms: () => ['L', 'R'].map(s => { const at = (n: string) => person.root.getObjectByName(`Bip01_${s}_${n}`)!.getWorldPosition(new T.Vector3()); return (at('UpperArm').distanceTo(at('Forearm')) + at('Forearm').distanceTo(at('Hand'))) * 100 }),
    stance: () => {
      const at = (name: string) => person.root.worldToLocal(person.root.getObjectByName('Bip01_' + name)!.getWorldPosition(new T.Vector3())).multiplyScalar(100)
      const l = at('L_Foot'), r = at('R_Foot'), mid = l.clone().add(r).divideScalar(2)
      return Object.fromEntries(['L_Foot', 'R_Foot', 'L_Calf', 'R_Calf', 'Pelvis', 'Spine2', 'Neck', 'Head'].map(n => { const p = at(n).sub(mid); return [n, [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10, Math.round((p.y + mid.y) * 10) / 10]] }))
    }})
  function shot(): Shot {
    if (page === 'character') {
      const size = AVATAR_BODIES[person.avatar.body].height
      if (pick) return {round: Math.PI - .25, far: 3.55, high: size * pick[0] + .04, x: 0, y: size * pick[0], z: 0, tall: pick[1] / 1.9, across: .5}
      const up = zoom ? size - (upright() ? .3 : .19) : size * (upright() ? .3 : .5)
      return {round: Math.PI - .16, far: 3.55, high: zoom ? size - .08 : 1.12, x: 0, y: up, z: 0, tall: zoom ? (upright() ? .17 : .145) : upright() ? .43 : .305, across: upright() ? .5 : innerHeight < 540 ? .4 : .45}
    }
    return upright()
      ? {round: -.2, far: 6, high: 1.1, x: .35, y: 1.7, z: -4.2, tall: .52, across: .5}
      : {round: -.2, far: 5.3, high: .92, x: 1.1, y: 1.95, z: -3.6, tall: .385, across: .5}
  }
  const cam = shot(), pace = Object.fromEntries(Object.keys(cam).map(k => [k, 0])) as unknown as Shot, aim = new T.Vector3()
  /** Speeds up and slows down softly, however far it has to go. */
  function glide(key: keyof Shot, to: number, dt: number, time: number) {
    const w = 2 / time, x = w * dt, k = 1 / (1 + x + .48 * x * x + .235 * x * x * x), off = cam[key] - to, step = (pace[key] + w * off) * dt
    pace[key] = (pace[key] - w * step) * k
    cam[key] = to + (off + step) * k
  }
  function frame(dt: number) {
    const to = shot()
    for (const key of Object.keys(cam) as (keyof Shot)[]) dt && !still && !pick ? glide(key, to[key], dt, .52) : (cam[key] = to[key], pace[key] = 0)
    const x = Math.sin(cam.round) * cam.far, z = Math.cos(cam.round) * cam.far, face = T.MathUtils.smoothstep(Math.abs(cam.round), 1.2, 2.8)
    // A little of the hand: the picture is never dead still.
    const t = clock, hand = still || clock < .7 ? 0 : T.MathUtils.smoothstep(clock, .7, 2) * (1 - face * .75)
    camera.position.set(x + (Math.sin(t * .31) * .05 + led.x * .1) * hand, Math.max(ground(x, z) + .5, cam.high + (Math.sin(t * .43 + 1) * .03 + led.y * .05) * hand), z)
    camera.lookAt(aim.set(cam.x + Math.sin(t * .23) * .05 * hand, cam.y + Math.sin(t * .29 + 2) * .035 * hand, cam.z))
    camera.fov = T.MathUtils.radToDeg(Math.atan(cam.tall)) * 2
    camera.aspect = innerWidth / innerHeight
    camera.setViewOffset(innerWidth, innerHeight, (.5 - cam.across) * innerWidth, 0, innerWidth, innerHeight)
    camera.updateMatrixWorld()
    return face
  }
  function resize() {
    const fine = Math.min(devicePixelRatio || 1, Math.sqrt((light ? 1.05e6 : 2.1e6) / (innerWidth * innerHeight)))
    renderer.setPixelRatio(1)
    renderer.setSize(Math.round(innerWidth * fine), Math.round(innerHeight * fine), false)
    state.resolution = [canvas.width, canvas.height]
  }
  window.addEventListener('resize', resize)
  resize()

  // ---- Hands on the string.
  const grips = [new T.Matrix4(), new T.Matrix4()] as const, held = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), at = new T.Vector3(), up = new T.Vector3(0, 1, 0)
  const goal = new T.Vector3(), ray = new T.Vector3(), spot = new T.Vector3()
  function grip(i: 0 | 1, size: number, clock: number) {
    const pull = Math.sin(clock * (i ? 1.9 : 1.3) + i) * .03
    const s = size / 1.75
    at.set((i ? -.47 : .16) * s, (i ? 1.72 : 1.2) * s + pull, (i ? .33 : .36) * s).applyMatrix4(person.root.matrixWorld)
    Z.subVectors(own.at, at).normalize().lerp(ray.set(0, 0, 1).transformDirection(person.root.matrixWorld), i ? .45 : .8).normalize()
    X.crossVectors(up, Z).normalize(); Y.crossVectors(Z, X)
    grips[i].makeBasis(X, Y, Z).setPosition(at)
    if (i) held.copy(at).addScaledVector(Y, .03).addScaledVector(Z, .02)
  }

  let last = 0, open = true, clock = 0, flying = 1, wide = 0, near = 0
  function draw(now: number) {
    if (!open) return
    const dt = Math.min(.1, last ? (now - last) / 1000 : 0), step = still ? 0 : dt
    last = now; clock += step
    const face = frame(dt)
    hill.face = face
    led.lerp(seen, 1 - Math.exp(-3 * step))
    touched = Math.max(0, touched - step * .5)
    // The kite stands where the eye of the first page sees it, and leans towards the finger.
    const tall = upright()
    if (page === 'home') {
      ray.set((tall ? .3 : .48 / camera.aspect) + (led.x > 0 ? .08 : .2) * led.x, (tall ? .3 : .5) + led.y * .16, .5).unproject(camera).sub(camera.position).normalize()
      if (face < .1) goal.copy(camera.position).addScaledVector(ray, tall ? 9.5 : 8.6)
    }
    flying = T.MathUtils.damp(flying, page === 'home' ? 1 : 0, page === 'home' ? 3 : 7, dt)
    if (still || pick) flying = page === 'home' ? 1 : 0
    const size = AVATAR_BODIES[person.avatar.body].height
    spin = T.MathUtils.damp(spin, targetSpin, 10, dt)
    // On his page he looks at the eye, on the first one after his kite.
    const after = Math.atan2(own.at.x, -own.at.z) * .55
    person.root.rotation.set(0, Math.PI - after * (1 - face) + spin + .1 * face, 0)
    person.root.updateMatrixWorld(true)
    grip(0, size, clock); grip(1, size, clock)
    person.animate(step || .0001, {distance: 0, speed: 0, seat: 0, grips, grab: T.MathUtils.smoothstep(flying, 0, 1)})
    hill.update(step, camera, focus === 'settings' || settingsOpen() ? .3 : page === 'character' ? .6 : 1)
    own.shown = T.MathUtils.smoothstep(1 - face, .35, .8)
    own.update(step || .016, goal, held, camera.position)
    // More kites the more company the marked line means.
    wide = T.MathUtils.damp(wide, focus === 'friends' ? 1 : focus === 'code' ? .7 : 0, 1.6, dt)
    near = T.MathUtils.smootherstep(wide, 0, 1)
    others.forEach(({kite, goal: to, hand, near: a, far: b, from}, i) => {
      const k = focus === 'code' && i ? near * .25 : near
      to.set(T.MathUtils.lerp(b[0], a[0], k), T.MathUtils.lerp(b[1], a[1], k), T.MathUtils.lerp(b[2], a[2], k))
      hand.set(T.MathUtils.lerp(from[0], a[0] * .7, k), T.MathUtils.lerp(from[1], -1.2, k), T.MathUtils.lerp(from[2], a[2] * .8, k))
      kite.shown = T.MathUtils.smoothstep(1 - face, .35, .8)
      kite.update(step || .016, to, hand, camera.position)
    })
    // The wind of the finger in the grass.
    const u = hill.uniforms
    ray.set(led.x, led.y, .5).unproject(camera).sub(camera.position).normalize()
    if (ray.y < -.02) { spot.copy(camera.position).addScaledVector(ray, Math.min(14, (camera.position.y + .1) / -ray.y)); u.finger.value.copy(spot) }
    u.touch.value = T.MathUtils.damp(u.touch.value, page === 'home' && ray.y < -.02 ? touched : 0, 4, dt)
    dim.value = T.MathUtils.damp(dim.value, settingsOpen() ? .3 : 0, 6, dt)
    renderer.toneMappingExposure = hill.exposure
    pipeline.render()
    if (leaving) {
      intro.__INTRO_STREET__?.(canvas)
      start()
      return
    }
    requestAnimationFrame(draw)
  }
  Object.defineProperty(state, 'features', {enumerable: true, configurable: true, get: () => ({menu: read()})})
  function read() {
    return {open: true, mode: leaving ? 'fly' : 'menu', introDone: state.lobby, page: page === 'home' ? home.page : page, line: home.line, category: panel.category, spin: Math.round(spin * 1000) / 1000,
      helmetPreview: panel.helmetPreview, code: person.code, avatar: person.avatar, bodies: AVATAR_BODIES.length, weather, kite: own.at.toArray().map(v => Math.round(v * 100) / 100)}
  }
  frame(0)
  await renderer.compileAsync(scene, camera)
  requestAnimationFrame(draw)
  // Two pictures later the player really stands there.
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => {
    state.lobby = true
    told = tellFullscreen()
    home.root.inert = false
    intro.__INTRO_CLOSE__?.()
    if (!light) person.prefetchBodies()
    void import('../../core/street')
    void quiet()
  })))
  /** The street's files come in while somebody chooses. The browser keeps them. */
  const quiet = fetchQuietly(() => params)

  return {
    play,
    /** Waits for the rest of the files. */
    files: (tell: (part: number) => void) => quiet(tell),
    /** Everything of the start screen goes, except the player. */
    close() {
      open = false
      window.removeEventListener('resize', resize); window.removeEventListener('keydown', keys)
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', move)
      settingsRemote()
      panel.hide(); panel.root.remove(); panel.drag.remove(); home.remove()
      scene.remove(person.root)
      person.root.rotation.set(0, 0, 0)
      hill.dispose()
      view.dispose?.(); pipeline.dispose()
      camera.clearViewOffset()
      // The start screen's own full-size picture on the graphics chip: 38 MB on a phone. Internal to three 0.187.
      const kept = (renderer as unknown as {_frameBufferTargets?: Map<unknown, T.RenderTarget>})._frameBufferTargets
      for (const target of kept?.values() ?? []) target.dispose()
    },
  }
}
