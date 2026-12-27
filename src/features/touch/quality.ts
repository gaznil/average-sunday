import { InstancedMesh } from 'three/webgpu'
import type { Game } from '../../core/feature'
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

const STYLE = `
#quality-wrap{position:fixed;top:max(14px,env(safe-area-inset-top));left:calc(max(14px,env(safe-area-inset-left)) + 128px);z-index:11;font:600 13px/1 system-ui}
#quality-wrap[hidden]{display:none}
#quality-btn{display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 14px 0 11px;border:0;border-radius:20px;background:#14110ee0;color:#fff;font:600 13px/1 system-ui;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent;transition:background .15s,transform .1s}
#quality-btn:hover{background:#2a221be8}
#quality-btn:active{transform:scale(.96)}
#quality-btn:focus-visible,#quality-menu button:focus-visible{outline:3px solid #ffb02e;outline-offset:2px}
#quality-btn svg{width:16px;height:16px;stroke:currentColor;stroke-width:1.9;fill:none;stroke-linecap:round;stroke-linejoin:round;flex:none}
#quality-btn .tag{font-size:11px;font-weight:700;padding:2px 6px;border-radius:8px;background:#ffb02e2b;color:#ffb02e}
#quality-menu{margin-top:6px;min-width:164px;padding:6px;border-radius:18px;background:#14110ef0;box-shadow:0 8px 24px #0008;display:flex;flex-direction:column;gap:4px}
#quality-menu[hidden]{display:none}
#quality-menu button{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;padding:0 12px;border:0;border-radius:12px;background:#ffffff12;color:#fff;font:600 14px/1 system-ui;cursor:pointer;text-align:left;touch-action:none;-webkit-tap-highlight-color:transparent;transition:background .12s}
#quality-menu button:hover{background:#ffffff24}
#quality-menu button[aria-checked="true"]{background:#ffb02e;color:#1d1303}
#quality-menu small{font-size:11px;font-weight:600;opacity:.78}
body.sunday-touch #quality-btn{height:44px;border-radius:22px;padding:0 15px 0 12px}
@media (prefers-reduced-motion:reduce){#quality-btn,#quality-menu button{transition:none}}`

const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="#14110e"/><circle cx="15" cy="17" r="2.5" fill="#14110e"/></svg>'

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
  let warmup = 1.5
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

  // ---- UI: top-left compact pill and popover menu.
  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)

  const wrap = document.createElement('div')
  wrap.id = 'quality-wrap'
  const button = document.createElement('button')
  button.id = 'quality-btn'
  button.type = 'button'
  button.setAttribute('aria-haspopup', 'menu')
  button.setAttribute('aria-expanded', 'false')
  button.setAttribute('aria-controls', 'quality-menu')

  const menu = document.createElement('div')
  menu.id = 'quality-menu'
  menu.setAttribute('role', 'menu')
  menu.setAttribute('aria-label', 'Graphics quality')
  menu.hidden = true

  const choices: { value: QualityStep | 'auto'; el: HTMLButtonElement }[] = []
  const options: { value: QualityStep | 'auto'; label: string; hint: string }[] = [
    { value: 'auto', label: 'Auto', hint: 'Measured' },
    { value: 'high', label: 'High', hint: 'Full' },
    { value: 'medium', label: 'Medium', hint: 'Balanced' },
    { value: 'low', label: 'Low', hint: 'Fast' },
  ]
  for (const opt of options) {
    const item = document.createElement('button')
    item.type = 'button'
    item.dataset.quality = opt.value
    item.setAttribute('role', 'menuitemradio')
    item.innerHTML = `<span>${opt.label}</span><small>${opt.hint}</small>`
    item.addEventListener('pointerdown', (e) => e.stopPropagation())
    item.addEventListener('click', (e) => {
      e.stopPropagation()
      choose(opt.value)
      closeMenu()
      button.blur()
    })
    menu.append(item)
    choices.push({ value: opt.value, el: item })
  }

  wrap.append(button, menu)
  document.body.append(wrap)

  function renderUI() {
    const spec = STEPS[step]
    const tag = mode === 'auto' ? '<span class="tag">Auto</span>' : ''
    button.innerHTML = `${ICON}<span>${spec.label}</span>${tag}`
    button.setAttribute('aria-label', `Quality: ${spec.label}${mode === 'auto' ? ' (Auto)' : ''}`)
    for (const { value, el } of choices) {
      const checked = value === 'auto' ? mode === 'auto' : mode === 'manual' && step === value
      el.setAttribute('aria-checked', String(checked))
      if (value === 'auto') {
        const small = el.querySelector('small')
        if (small) small.textContent = mode === 'auto' ? spec.label : 'Measured'
      }
    }
  }

  function closeMenu() {
    if (menu.hidden) return
    menu.hidden = true
    button.setAttribute('aria-expanded', 'false')
  }

  function toggleMenu() {
    const open = menu.hidden
    menu.hidden = !open
    button.setAttribute('aria-expanded', String(open))
  }

  button.addEventListener('pointerdown', (e) => e.stopPropagation())
  button.addEventListener('click', (e) => {
    e.stopPropagation()
    toggleMenu()
    button.blur()
  })
  window.addEventListener('pointerdown', (e) => {
    if (!menu.hidden && e.target instanceof Node && !wrap.contains(e.target)) closeMenu()
  })
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !menu.hidden) closeMenu()
  })

  function apply(next: QualityStep) {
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
    renderUI()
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

  function update(dt: number) {
    const hidden = game.params.cam !== null || game.input.holds.size > 0
    if (wrap.hidden !== hidden) {
      wrap.hidden = hidden
      if (hidden) closeMenu()
    }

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
    if (frameMs <= 0 || frameMs > 120) return
    sumMs += frameMs
    sampleFrames++
    windowSec += dt
    if (windowSec < 2.5 || sampleFrames < 20) return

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
    } else if (mean < 20 && index > capIndex) {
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
