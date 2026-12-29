import { InstancedMesh } from 'three/webgpu'
import type { Game } from '../../core/feature'
import { light } from '../../core/device'
import { choice } from '../../core/settings'
import type { Look } from '../../core/types'
import type { LookQuality } from '../../look/index.ts'

export type QualityStep = 'high' | 'medium' | 'low'
export type QualityMode = 'auto' | 'manual'

export interface QualitySpec {
  name: QualityStep
  label: string
  /** Multiplier on renderer pixel ratio, applied cleanly through main.ts resize. */
  pixelScale: number
  /** Sun shadow map size in pixels. */
  shadowSize: number
  /** Sun shadow frustum half-extent in metres. */
  shadowHalf: number
  /** Road puddle mirror pass on/off. */
  mirror: boolean
  /** Motion blur pass on/off. */
  blur: boolean
  /** Maximum pedestrians drawn per frame. */
  people: number
}

export const STEPS: Record<QualityStep, QualitySpec> = {
  high:   { name: 'high',   label: 'High',   pixelScale: 1,    shadowSize: 2048, shadowHalf: 38, mirror: true,  blur: true,  people: 25 },
  medium: { name: 'medium', label: 'Medium', pixelScale: 0.8,  shadowSize: 1024, shadowHalf: 28, mirror: false, blur: true,  people: 14 },
  low:    { name: 'low',    label: 'Low',    pixelScale: 0.62, shadowSize: 512,  shadowHalf: 18, mirror: false, blur: false, people: 7  },
}

const ORDER: readonly QualityStep[] = ['high', 'medium', 'low']
const STORAGE_KEY = 'sunday-quality'
const isStep = (value: string | null): value is QualityStep => value === 'high' || value === 'medium' || value === 'low'

type Entry = Game['people']['entries'][number]
const byRange = (a: Entry, b: Entry) => a.range - b.range

export function createQuality(game: Game) {
  const query = new URLSearchParams(location.search)
  const urlQuality = query.get('quality')
  const look = game.look as Look & { setQuality?(q: LookQuality): void }
  const foundPatches = game.people.object.getObjectByName('Pedestrian contacts')
  const patches = foundPatches instanceof InstancedMesh ? foundPatches : null
  const visiblePeople: Entry[] = []

  let mode: QualityMode = 'auto'
  let step: QualityStep = 'high'
  let ceiling: QualityStep = 'high'
  let drawnPeople = 0
  let warmup = light ? .25 : 1.5
  let cooldown = 0
  let sumMs = 0
  let sampleFrames = 0
  let windowSec = 0
  let fastStreak = 0

  // Restore manual preference unless overridden by URL.
  if (isStep(urlQuality)) {
    mode = 'manual'
    step = urlQuality
  } else if (urlQuality === 'auto') {
    mode = 'auto'
    step = 'high'
  } else {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (isStep(saved)) {
        mode = 'manual'
        step = saved
      }
    } catch { /* Storage may be blocked in private mode. */ }
  }

  function apply(next: QualityStep) {
    // A phone has not the memory for the large shadows and the mirror.
    if (light === 2) next = 'low'
    else if (light && next === 'high') next = 'medium'
    step = next
    const spec = STEPS[next]
    if (game.renderer.getPixelRatio() !== spec.pixelScale) {
      game.renderer.setPixelRatio(spec.pixelScale)
      window.dispatchEvent(new Event('resize'))
    }
    look.setQuality?.({
      shadowSize: spec.shadowSize,
      shadowHalf: spec.shadowHalf,
      mirror: spec.mirror,
      blur: spec.blur,
    })
  }

  function choose(value: QualityStep | 'auto') {
    sumMs = 0
    sampleFrames = 0
    windowSec = 0
    fastStreak = 0
    if (value === 'auto') {
      mode = 'auto'
      ceiling = 'high'
      cooldown = 1
      apply('high')
    } else {
      mode = 'manual'
      apply(value)
    }
    if (!urlQuality) {
      try { localStorage.setItem(STORAGE_KEY, value) } catch { /* Storage may be blocked. */ }
    }
  }

  // Apply initial step before look.prepare() runs.
  apply(step)
  choice<QualityStep | 'auto'>('quality', 'Picture', 'Auto keeps the game smooth on this device.',
    // Only what this device can really do.
    ([['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] as [QualityStep | 'auto', string][]).filter(([k]) => !(light && k === 'high') && !(light === 2 && k === 'medium')), () => mode === 'auto' ? 'auto' : step, choose)

  function update(dt: number) {
    const hidden = game.params.cam !== null || game.input.holds.size > 0

    const spec = STEPS[step]
    if (!spec.blur) game.look.motion.blur = 0

    // Enforce drawn pedestrian budget without modifying src/people or allocating per frame.
    const entries = game.people.entries
    visiblePeople.length = 0
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].actor.mesh.visible) visiblePeople.push(entries[i])
    }
    const extra = patches ? Math.max(0, patches.count - visiblePeople.length) : 0
    if (visiblePeople.length + extra > spec.people) {
      const keep = Math.max(0, spec.people - extra)
      if (visiblePeople.length > keep) {
        visiblePeople.sort(byRange)
        for (let i = keep; i < visiblePeople.length; i++) {
          visiblePeople[i].actor.root.visible = visiblePeople[i].actor.mesh.visible = false
        }
      }
      if (patches && patches.count > spec.people) {
        patches.count = spec.people
        patches.visible = spec.people > 0
      }
      drawnPeople = spec.people
    } else {
      drawnPeople = visiblePeople.length + extra
    }

    // Automatic measurement: step down if sustained < 26 fps (respecting 30 fps battery cap).
    if (mode !== 'auto' || !game.state.ready || document.hidden || hidden) return
    if (warmup > 0) { warmup -= dt; return }
    if (cooldown > 0) { cooldown -= dt; return }

    const frameMs = typeof game.state.frameMs === 'number' ? game.state.frameMs : 0
    if (frameMs <= 0 || frameMs > (light ? 500 : 120)) return
    sumMs += frameMs
    sampleFrames++
    windowSec += dt
    if (light ? windowSec < .8 || sampleFrames < 8 : windowSec < 2.5 || sampleFrames < 20) return

    const mean = sumMs / sampleFrames
    sumMs = 0
    sampleFrames = 0
    windowSec = 0

    const index = ORDER.indexOf(step)
    const capIndex = ORDER.indexOf(ceiling)
    if (mean > 38 && index < ORDER.length - 1) {
      const lower = ORDER[index + 1]
      ceiling = lower
      fastStreak = 0
      cooldown = 2.5
      apply(lower)
    } else if (!light && mean < 20 && index > capIndex) {
      fastStreak++
      if (fastStreak >= 2) {
        fastStreak = 0
        cooldown = 2.5
        apply(ORDER[index - 1])
      }
    } else {
      fastStreak = 0
    }
  }

  return {
    get step() { return step },
    get mode() { return mode },
    get spec() { return STEPS[step] },
    get drawnPeople() { return drawnPeople },
    choose,
    update,
  }
}
