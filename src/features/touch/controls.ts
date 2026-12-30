import type { Game } from '../../core/feature'
import { sense, choice } from '../../core/settings'
import { screenChoice } from '../../core/screen'
import { top } from '../../core/use'

const LOOK_X = 0.0065
const LOOK_Y = 0.005
const DEADZONE = 0.12
const RUN_AT = 0.82

const STYLE = `
.finger :is(#map-big,#carol-menu) .key{display:none!important}
#touch-ui{position:fixed;inset:0;pointer-events:none;user-select:none;-webkit-user-select:none;font:600 12px/1 system-ui}
#touch-ui[hidden]{display:none}
#touch-look{position:fixed;inset:0;z-index:5;pointer-events:auto;touch-action:none}
#touch-pad-left{position:fixed;left:0;bottom:0;z-index:6;width:min(45vw,230px);height:min(46vh,250px);pointer-events:auto;touch-action:none}
#touch-stick{position:fixed;left:max(18px,env(safe-area-inset-left));bottom:max(24px,env(safe-area-inset-bottom));width:120px;height:120px;border-radius:50%;
  background:#14110ea6;border:2px solid #ffffff2e;box-shadow:0 4px 18px #0006;pointer-events:none;box-sizing:border-box;transition:border-color .15s,box-shadow .15s}
#touch-stick.run{border-color:#ffb02e;box-shadow:0 0 0 3px #ffb02e44,0 4px 18px #0006}
#touch-stick::before,#touch-stick::after{content:'';position:absolute;background:#ffffff24;border-radius:2px}
#touch-stick::before{left:50%;top:12px;bottom:12px;width:2px;transform:translateX(-50%)}
#touch-stick::after{top:50%;left:12px;right:12px;height:2px;transform:translateY(-50%)}
#touch-knob{position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;
  background:#ffffffd9;border:2px solid #14110e66;box-shadow:0 3px 10px #0007;box-sizing:border-box;transition:background .12s,border-color .12s}
#touch-stick.active #touch-knob{background:#fff;border-color:#ffb02e}
#touch-stick.run #touch-knob{background:#ffb02e;border-color:#14110e80}
#touch-stick.locked{border-color:#ffb02e;box-shadow:0 0 0 3px #ffb02e55,0 4px 18px #0006}
#touch-autorun{position:fixed;left:calc(max(18px,env(safe-area-inset-left)) + 60px);bottom:calc(max(24px,env(safe-area-inset-bottom)) + 132px);
  width:42px;height:42px;margin-left:-21px;padding:0;border-radius:50%;border:2px solid #ffffff38;background:#14110ee0;color:#fff;
  display:grid;place-items:center;box-sizing:border-box;box-shadow:0 4px 14px #0006;cursor:pointer;pointer-events:none;
  opacity:0;transform:translate3d(0,8px,0) scale(.85);transition:opacity .15s,transform .15s,background .15s,border-color .15s,box-shadow .15s}
#touch-autorun::before{content:'';position:absolute;left:50%;top:100%;width:16px;height:14px;margin-left:-8px;border-radius:0 0 8px 8px;
  background:#14110e80;border:1.5px solid #ffffff24;border-top:0;pointer-events:none}
#touch-autorun svg{width:18px;height:18px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
#touch-autorun.show{opacity:1;transform:translate3d(0,0,0) scale(1)}
#touch-autorun.primed{opacity:1;background:#ffb02e;color:#1d1303;border-color:#ffd584;
  box-shadow:0 0 0 4px #ffb02e44,0 4px 16px #ffb02e55;transform:translate3d(0,0,0) scale(1.08)}
#touch-autorun.locked{opacity:1;pointer-events:auto;background:#ffb02e;color:#1d1303;border-color:#ffd584;
  box-shadow:0 0 0 3px #ffb02e44,0 4px 14px #0006;transform:translate3d(0,0,0) scale(1)}
#touch-autorun.primed::before,#touch-autorun.locked::before{border-color:#ffb02e88;background:#ffb02e33}

#touch-actions{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));z-index:9;
  display:grid;grid-template-columns:48px 48px 58px;grid-template-rows:48px 58px;gap:10px;align-items:center;justify-items:center;pointer-events:none}
#touch-actions button{pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent;
  width:48px;height:48px;padding:0;border:1.5px solid #ffffff2b;border-radius:50%;background:#14110ee0;color:#fff;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
  font:600 10px/1 system-ui;letter-spacing:.01em;cursor:pointer;box-shadow:0 4px 14px #0006;
  transition:transform .1s,background .15s,border-color .15s,opacity .15s}
#touch-actions button svg{width:18px;height:18px;stroke:currentColor;stroke-width:1.9;fill:none;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
#touch-actions button span{pointer-events:none}
#touch-actions button:focus-visible{outline:3px solid #ffb02e;outline-offset:2px}
#touch-actions button.pressed{transform:scale(.9);background:#2d241be8}
#touch-actions button.dim{opacity:.48}
#touch-actions button.lit{border-color:#ffb02e}
#touch-actions button.primary{width:58px;height:58px;font-size:11px;grid-column:3;grid-row:2}
#touch-actions button.primary svg{width:20px;height:20px}
#touch-actions button.accent{background:#ffb02e;color:#1d1303;border-color:#ffd584}
#touch-actions button.accent.pressed{background:#e5991e}
#touch-actions button[data-action="talk"]{grid-column:1;grid-row:1}
#touch-actions button[data-action="push"]{grid-column:2;grid-row:1}
#touch-actions button[data-action="view"]{grid-column:3;grid-row:1}
#touch-actions button[data-action="horn"]{grid-column:2;grid-row:2}
#touch-actions button[data-action="brake"]{grid-column:1;grid-row:2}
#touch-actions button[hidden],#touch-steer[hidden],#touch-pedals[hidden],#touch-pad-left[hidden]{display:none}

/* Driving with arrows and pedals: steering under the left thumb, gas and brake under the right one. */
#touch-steer,#touch-pedals{position:fixed;z-index:9;bottom:max(20px,env(safe-area-inset-bottom));display:flex;align-items:flex-end;touch-action:none;pointer-events:auto;-webkit-tap-highlight-color:transparent}
#touch-steer{left:max(14px,env(safe-area-inset-left));gap:8px}
#touch-pedals{right:max(14px,env(safe-area-inset-right));gap:10px}
#touch-steer i,#touch-pedals i{box-sizing:border-box;width:72px;height:76px;border-radius:20px;border:1.5px solid #ffffff2b;background:#14110ec4;color:#fff;
  display:grid;place-content:center;justify-items:center;gap:4px;font:600 12px/1 system-ui;font-style:normal;box-shadow:0 4px 14px #0006;pointer-events:none;transition:transform .08s,background .12s}
#touch-pedals i{pointer-events:auto;touch-action:none}
#touch-pedals [data-pedal=gas]{width:68px;height:104px}
#touch-steer svg,#touch-pedals svg{width:28px;height:28px;stroke:currentColor;stroke-width:2.4;fill:none;stroke-linecap:round;stroke-linejoin:round}
#touch-steer i.on,#touch-pedals i.on{background:#ffb02e;color:#1d1303;transform:scale(.95)}
body.touch-pedals #touch-actions{bottom:calc(max(20px,env(safe-area-inset-bottom)) + 118px);grid-template-columns:repeat(4,48px);grid-template-rows:48px;align-items:end}
body.touch-pedals #touch-actions button{grid-row:1!important;width:48px;height:48px;font-size:10px}
body.touch-pedals #touch-actions button[data-action=horn]{grid-column:2}
body.touch-pedals #touch-actions button[data-action=view]{grid-column:3}
body.touch-pedals #touch-actions button.primary{grid-column:4}

/* Keep existing HUD clear of the thumb stick and action buttons on phones. */
body.sunday-touch #keys{display:none!important}
body.sunday-touch #meter{top:122px;right:max(14px,env(safe-area-inset-right));bottom:auto;left:auto;width:88px;height:88px}
body.sunday-touch>a{left:50%;right:auto;transform:translateX(-50%);font-size:9px;opacity:.75}

@media (orientation:landscape) and (max-height:520px){
  #touch-pad-left{width:min(36vw,230px);height:min(50dvh,calc(100dvh - 118px))}
  #touch-stick{left:max(18px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));width:clamp(84px,29dvh,112px);height:clamp(84px,29dvh,112px)}
  #touch-knob{width:42%;height:42%;margin:-21% 0 0 -21%}
  #touch-autorun{left:calc(max(18px,env(safe-area-inset-left)) + clamp(84px,29dvh,112px) / 2);
    bottom:calc(max(12px,env(safe-area-inset-bottom)) + clamp(84px,29dvh,112px) + 8px);width:36px;height:36px;margin-left:-18px}
  #touch-autorun::before{height:10px}
  #touch-autorun svg{width:16px;height:16px}
  #touch-steer,#touch-pedals{bottom:max(12px,env(safe-area-inset-bottom))}
  #touch-steer{left:max(14px,env(safe-area-inset-left));gap:8px}
  #touch-pedals{right:max(14px,env(safe-area-inset-right));gap:8px}
  #touch-steer i{width:clamp(58px,19dvh,72px);height:clamp(58px,20dvh,76px);border-radius:16px}
  #touch-pedals i{width:clamp(56px,18dvh,70px);height:clamp(56px,19dvh,74px);border-radius:16px}
  #touch-pedals [data-pedal=gas]{width:clamp(56px,18dvh,68px);height:clamp(74px,26dvh,100px)}
  #touch-actions{right:max(16px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));gap:7px;
    grid-template-columns:44px 44px 54px;grid-template-rows:44px 54px}
  #touch-actions button{width:44px;height:44px}
  #touch-actions button.primary{width:54px;height:54px}
  body.touch-pedals #touch-actions{bottom:calc(max(12px,env(safe-area-inset-bottom)) + clamp(74px,26dvh,100px) + 10px);
    grid-template-columns:repeat(4,44px);grid-template-rows:44px}
  body.touch-pedals #touch-actions button{width:44px;height:44px}
  body.sunday-touch #meter{top:auto;left:50%;right:auto;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);width:clamp(66px,22dvh,86px);height:clamp(66px,22dvh,86px)}
  body.sunday-touch #meter.off{transform:translateX(-50%) translateY(14px) scale(.94)}
}
@media (orientation:landscape) and (max-height:340px){
  #touch-autorun{bottom:calc(max(12px,env(safe-area-inset-bottom)) + clamp(84px,29dvh,112px) + 6px);width:32px;height:32px;margin-left:-16px}
  #touch-autorun::before{height:8px}
  #touch-autorun svg{width:14px;height:14px}
  #touch-actions{gap:6px;grid-template-columns:42px 42px 50px;grid-template-rows:42px 50px}
  #touch-actions button{width:42px;height:42px;font-size:9px}
  #touch-actions button.primary{width:50px;height:50px;font-size:10px}
  body.touch-pedals #touch-actions{grid-template-columns:repeat(4,42px);grid-template-rows:42px}
  body.touch-pedals #touch-actions button{width:42px;height:42px}
}

/* Held upright the player fills the middle down to the feet: two columns at the edge. */
@media (orientation:portrait) and (max-width:520px){
  #touch-actions{gap:10px 6px;grid-template-columns:48px 58px;grid-template-rows:48px 48px 58px}
  #touch-actions button[data-action="talk"]{grid-area:1/1}
  #touch-actions button[data-action="view"]{grid-area:1/2}
  #touch-actions button[data-action="push"]{grid-area:2/1}
  #touch-actions button[data-action="horn"]{grid-area:2/2}
  #touch-actions button[data-action="brake"]{grid-area:3/1}
  #touch-actions button.primary{grid-area:3/2}
  body.touch-pedals #touch-actions{grid-template-columns:48px 48px;grid-template-rows:48px 48px}
  body.touch-pedals #touch-actions button[data-action=brake]{grid-area:1/1!important}
  body.touch-pedals #touch-actions button[data-action=view]{grid-area:1/2!important}
  body.touch-pedals #touch-actions button[data-action=horn]{grid-area:2/1!important}
  body.touch-pedals #touch-actions button.primary{grid-area:2/2!important}
}

@media (prefers-reduced-motion:reduce){
  #touch-steer i,#touch-pedals i{transition:none}
  #touch-stick,#touch-knob,#touch-autorun,#touch-actions button{transition:none}
}`

interface ButtonSpec {
  action: 'ride' | 'horn' | 'view' | 'talk' | 'push' | 'brake'
  code: string
  key: string
  label: string
  icon: string
  primary?: boolean
}

const BUTTONS: readonly ButtonSpec[] = [
  {
    action: 'talk', code: 'KeyF', key: 'f', label: 'Talk',
    icon: '<path d="M5 17l-1 4 4-1h9a4 4 0 0 0 4-4V8a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v5a4 4 0 0 0 2 4Z"/>',
  },
  {
    action: 'push', code: 'KeyG', key: 'g', label: 'Push',
    icon: '<path d="M5 12h11m-4-5 5 5-5 5M19 6v12"/>',
  },
  {
    action: 'view', code: 'KeyV', key: 'v', label: 'View',
    icon: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/>',
  },
  {
    action: 'horn', code: 'KeyH', key: 'h', label: 'Horn',
    icon: '<path d="M4 13v-2a1 1 0 0 1 1-1h3l6-4v12l-6-4H5a1 1 0 0 1-1-1Zm13-2.5a3.5 3.5 0 0 1 0 3m2.5-5.5a7 7 0 0 1 0 8"/>',
  },
  {
    action: 'brake', code: 'Space', key: ' ', label: 'Drift',
    icon: '<circle cx="12" cy="12" r="5.500"/><path d="M12 9.300v3.400M12 15v.010M4.500 5.500a10 10 0 0 0 0 13M19.500 5.500a10 10 0 0 1 0 13"/>',
  },
  {
    action: 'ride', code: 'KeyE', key: 'e', label: 'Ride', primary: true,
    icon: '<circle cx="6.5" cy="17" r="2.5"/><circle cx="17.5" cy="17" r="2.5"/><path d="M9 17h4l3-7h-4l-1.5 3.5M14 7h3l2 4"/>',
  },
]

/** For everything that is not getting on something: a hand. */
const HAND = '<path d="M8 12V6a1.500 1.500 0 0 1 3 0v5m0-1V4.500a1.500 1.500 0 0 1 3 0V11m0-4a1.500 1.500 0 0 1 3 0v6.500a7 7 0 0 1-7 7c-3 0-4.300-1.600-5.600-4l-1.700-3.200a1.400 1.400 0 0 1 2.400-1.500L8 14"/>'

function dispatchKey(type: 'keydown' | 'keyup', code: string, key: string) {
  document.body.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true }))
}

function capture(el: Element, id: number) {
  try { el.setPointerCapture(id) } catch { /* Synthetic pointer events may not be capturable. */ }
}

export function createTouchControls(game: Game) {
  const query = new URLSearchParams(location.search)
  const forced = query.get('touch')
  const coarse = window.matchMedia('(pointer: coarse)')

  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)

  const root = document.createElement('div')
  root.id = 'touch-ui'
  root.hidden = true

  const lookPad = document.createElement('div')
  lookPad.id = 'touch-look'
  lookPad.setAttribute('aria-hidden', 'true')

  const leftPad = document.createElement('div')
  leftPad.id = 'touch-pad-left'
  leftPad.setAttribute('aria-hidden', 'true')

  const stickEl = document.createElement('div')
  stickEl.id = 'touch-stick'
  const knobEl = document.createElement('div')
  knobEl.id = 'touch-knob'
  stickEl.append(knobEl)
  const autorunEl = document.createElement('button')
  autorunEl.type = 'button'
  autorunEl.id = 'touch-autorun'
  autorunEl.setAttribute('aria-label', 'Auto-run lock')
  autorunEl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11"/></svg>'
  leftPad.append(stickEl, autorunEl)

  const actionsEl = document.createElement('div')
  actionsEl.id = 'touch-actions'

  const buttons = new Map<ButtonSpec['action'], { el: HTMLButtonElement; labelEl: HTMLSpanElement; release(): void }>()

  for (const spec of BUTTONS) {
    const el = document.createElement('button')
    el.type = 'button'
    el.dataset.action = spec.action
    el.className = spec.primary ? 'primary' : ''
    el.setAttribute('aria-label', spec.label)
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${spec.icon}</svg><span>${spec.label}</span>`
    const labelEl = el.querySelector('span')!

    let activePointer: number | null = null
    /** The finger on it has done its work already: the click that follows, however late on a slow phone, does nothing. */
    let done = false

    const release = () => {
      if (activePointer === null) return
      activePointer = null
      el.classList.remove('pressed')
      dispatchKey('keyup', spec.code, spec.key)
    }

    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      if (activePointer !== null) return
      // Opening a modal on contact lets the later synthetic click land inside it.
      // Offers on foot are single taps. Dispatch once from the click listener below.
      if (spec.action === 'ride' && top('E') && !driving) {
        done = false
        return
      }
      activePointer = e.pointerId
      done = true
      capture(el, e.pointerId)
      el.classList.add('pressed')
      dispatchKey('keydown', spec.code, spec.key)
    })
    el.addEventListener('pointerup', (e) => {
      e.stopPropagation()
      if (e.pointerId === activePointer) release()
    })
    el.addEventListener('pointercancel', (e) => {
      done = false
      if (e.pointerId === activePointer) release()
    })
    el.addEventListener('lostpointercapture', release)
    el.addEventListener('click', (e) => {
      e.stopPropagation()
      // A press from the keyboard has no count of clicks.
      if (done && e.detail > 0) { done = false; return }
      dispatchKey('keydown', spec.code, spec.key)
      dispatchKey('keyup', spec.code, spec.key)
      el.blur()
    })

    actionsEl.append(el)
    buttons.set(spec.action, { el, labelEl, release })
  }

  // ---- Arrows and pedals, for driving.
  const arrow = (d: string) => `<i><svg viewBox="0 0 24 24"><path d="${d}"/></svg></i>`
  const steerEl = document.createElement('div')
  steerEl.id = 'touch-steer'
  steerEl.hidden = true
  steerEl.setAttribute('aria-hidden', 'true')
  steerEl.innerHTML = arrow('M15 5l-7 7 7 7') + arrow('M9 5l7 7-7 7')
  const pedalsEl = document.createElement('div')
  pedalsEl.id = 'touch-pedals'
  pedalsEl.hidden = true
  pedalsEl.setAttribute('aria-hidden', 'true')
  pedalsEl.innerHTML = '<i data-pedal="brake"><svg viewBox="0 0 24 24"><path d="M12 4v14M6 12l6 6 6-6"/></svg>Brake</i><i data-pedal="gas"><svg viewBox="0 0 24 24"><path d="M12 20V6M6 12l6-6 6 6"/></svg>Gas</i>'
  const [leftArrow, rightArrow] = [...steerEl.children] as HTMLElement[]
  const [brakePedal, gasPedal] = [...pedalsEl.children] as HTMLElement[]
  /** Fingers on the arrows (x of each) and on the pedals. */
  const steering = new Map<number, number>()
  const pressed = { gas: new Set<number>(), brake: new Set<number>() }
  function drivePads() {
    const r = steerEl.getBoundingClientRect(), last = [...steering.values()].at(-1)
    const way = last === undefined ? 0 : last < r.left + r.width / 2 ? -1 : 1
    leftArrow.classList.toggle('on', way < 0)
    rightArrow.classList.toggle('on', way > 0)
    gasPedal.classList.toggle('on', pressed.gas.size > 0)
    brakePedal.classList.toggle('on', pressed.brake.size > 0)
    game.input.stick.right = way
    game.input.stick.forward = pressed.brake.size ? -1 : pressed.gas.size ? 1 : 0
    game.input.stick.run = false
  }
  // One pad for both arrows: the thumb slides from left to right without being lifted.
  steerEl.addEventListener('pointerdown', e => { e.stopPropagation(); capture(steerEl, e.pointerId); steering.set(e.pointerId, e.clientX); drivePads() })
  steerEl.addEventListener('pointermove', e => { if (steering.has(e.pointerId)) { steering.set(e.pointerId, e.clientX); drivePads() } })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) steerEl.addEventListener(type, e => { if (steering.delete(e.pointerId)) drivePads() })
  for (const [el, set] of [[gasPedal, pressed.gas], [brakePedal, pressed.brake]] as const) {
    el.addEventListener('pointerdown', e => { e.stopPropagation(); capture(el, e.pointerId); set.add(e.pointerId); drivePads() })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(type, e => { if (set.delete(e.pointerId)) drivePads() })
  }
  function liftPedals() {
    if (!steering.size && !pressed.gas.size && !pressed.brake.size) return
    steering.clear(); pressed.gas.clear(); pressed.brake.clear()
    drivePads()
  }

  root.append(lookPad, leftPad, steerEl, pedalsEl, actionsEl)
  document.body.append(root)

  // ---- Left thumb stick state.
  let stickId: number | null = null
  let anchorX = 0
  let anchorY = 0
  let maxRadius = 42
  let primed = false
  let autoRun = false

  function cancelAutoRun() {
    if (!autoRun && !primed) return
    autoRun = false
    primed = false
    delete root.dataset.autorun
    autorunEl.classList.remove('show', 'primed', 'locked')
    autorunEl.style.transform = ''
    stickEl.classList.remove('locked', 'run')
    knobEl.style.transform = ''
    game.input.stick.right = 0
    game.input.stick.forward = 0
    game.input.stick.run = false
  }

  function engageAutoRun() {
    autoRun = true
    primed = false
    stickId = null
    root.dataset.autorun = '1'
    stickEl.classList.remove('active')
    stickEl.classList.add('locked', 'run')
    stickEl.style.transform = ''
    knobEl.style.transform = `translate3d(0px,${(-maxRadius).toFixed(1)}px,0)`
    autorunEl.classList.remove('show', 'primed')
    autorunEl.classList.add('locked')
    autorunEl.style.transform = ''
    game.input.stick.right = 0
    game.input.stick.forward = 1
    game.input.stick.run = true
  }

  autorunEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    if (autoRun) cancelAutoRun()
  })
  autorunEl.addEventListener('click', (e) => {
    e.stopPropagation()
    if (autoRun) cancelAutoRun()
  })

  function setStick(clientX: number, clientY: number) {
    const dx = clientX - anchorX
    const dy = clientY - anchorY
    const dist = Math.hypot(dx, dy)
    const clamped = Math.min(dist, maxRadius)
    const angle = dist > 0 ? Math.atan2(dy, dx) : 0
    const kx = Math.cos(angle) * clamped
    const ky = Math.sin(angle) * clamped
    knobEl.style.transform = `translate3d(${kx.toFixed(1)}px,${ky.toFixed(1)}px,0)`

    const norm = Math.min(1, dist / maxRadius)
    if (norm < DEADZONE) {
      game.input.stick.right = 0
      game.input.stick.forward = 0
      game.input.stick.run = false
      stickEl.classList.remove('run')
      primed = false
      autorunEl.classList.remove('show', 'primed')
      return
    }
    const scaled = (norm - DEADZONE) / (1 - DEADZONE)
    game.input.stick.right = Math.cos(angle) * scaled
    const forward = -Math.sin(angle) * scaled
    game.input.stick.forward = forward
    const onFoot = !driving && game.state.phase !== 'aboard' && game.ride.phase === 'foot'
    const running = onFoot && norm >= RUN_AT
    game.input.stick.run = running
    stickEl.classList.toggle('run', running)

    const showLock = onFoot && norm >= 0.65 && forward > 0.65
    const inZone = showLock && anchorY - clientY >= maxRadius * 1.42 && Math.abs(clientX - anchorX) <= maxRadius * 0.95
    if (inZone && !primed) navigator.vibrate?.(12)
    primed = inZone
    autorunEl.classList.toggle('show', showLock && !inZone)
    autorunEl.classList.toggle('primed', inZone)
  }

  function resetStick() {
    stickId = null
    primed = false
    autorunEl.classList.remove('show', 'primed')
    autorunEl.style.transform = ''
    if (autoRun) return
    game.input.stick.right = 0
    game.input.stick.forward = 0
    game.input.stick.run = false
    stickEl.classList.remove('active', 'run')
    stickEl.style.transform = ''
    knobEl.style.transform = ''
  }

  leftPad.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    if (stickId !== null) return
    if (autoRun) cancelAutoRun()
    stickId = e.pointerId
    capture(leftPad, e.pointerId)
    stickEl.style.transform = ''
    autorunEl.style.transform = ''
    const rect = stickEl.getBoundingClientRect()
    const homeX = rect.left + rect.width / 2
    const homeY = rect.top + rect.height / 2
    maxRadius = Math.max(30, rect.width * 0.36)
    const distFromHome = Math.hypot(e.clientX - homeX, e.clientY - homeY)
    if (distFromHome <= rect.width * 0.65) {
      anchorX = homeX
      anchorY = homeY
    } else {
      // Float the stick towards where the thumb landed inside the left pad.
      const pad = leftPad.getBoundingClientRect()
      const half = rect.width / 2
      anchorX = Math.max(pad.left + half, Math.min(pad.right - half, e.clientX))
      anchorY = Math.max(pad.top + half, Math.min(pad.bottom - half, e.clientY))
      const tx = (anchorX - homeX).toFixed(1)
      const ty = (anchorY - homeY).toFixed(1)
      stickEl.style.transform = `translate3d(${tx}px,${ty}px,0)`
      autorunEl.style.transform = `translate3d(${tx}px,${Math.max(-24, anchorY - homeY).toFixed(1)}px,0)`
    }
    stickEl.classList.add('active')
    setStick(e.clientX, e.clientY)
  })
  leftPad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return
    e.stopPropagation()
    setStick(e.clientX, e.clientY)
  })
  leftPad.addEventListener('pointerup', (e) => {
    if (e.pointerId !== stickId) return
    if (primed && !driving && game.state.phase !== 'aboard' && game.ride.phase === 'foot') engageAutoRun()
    else resetStick()
  })
  leftPad.addEventListener('pointercancel', (e) => {
    if (e.pointerId === stickId) resetStick()
  })
  leftPad.addEventListener('lostpointercapture', () => {
    if (stickId !== null) resetStick()
  })

  // ---- Right thumb look state.
  let lookId: number | null = null
  let lastLookX = 0
  let lastLookY = 0

  function resetLook() {
    lookId = null
  }

  lookPad.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    if (lookId !== null) return
    lookId = e.pointerId
    lastLookX = e.clientX
    lastLookY = e.clientY
    capture(lookPad, e.pointerId)
  })
  lookPad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return
    e.stopPropagation()
    const dx = e.clientX - lastLookX
    const dy = e.clientY - lastLookY
    lastLookX = e.clientX
    lastLookY = e.clientY
    const look = game.input.look
    look.heading += dx * LOOK_X * sense('finger')
    look.pitch = Math.max(-0.45, Math.min(0.44, look.pitch + dy * LOOK_Y * sense('finger')))
    look.idle = 0
  })
  lookPad.addEventListener('pointerup', (e) => {
    if (e.pointerId === lookId) resetLook()
  })
  lookPad.addEventListener('pointercancel', (e) => {
    if (e.pointerId === lookId) resetLook()
  })
  lookPad.addEventListener('lostpointercapture', resetLook)

  function releaseAll() {
    cancelAutoRun()
    resetStick()
    resetLook()
    liftPedals()
    for (const btn of buttons.values()) btn.release()
  }

  window.addEventListener('blur', releaseAll)
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll() })
  let lastW = innerWidth
  let lastH = innerHeight
  window.addEventListener('resize', () => {
    if (innerWidth !== lastW || innerHeight !== lastH) {
      lastW = innerWidth
      lastH = innerHeight
      if (autoRun) cancelAutoRun()
      if (stickId !== null) resetStick()
    }
  })

  let touchEnabled = forced === '1' || (forced !== '0' && coarse.matches)
  let shown = false
  const PEDALS = 'sunday-pedals'
  let pedals = true
  try { pedals = localStorage.getItem(PEDALS) !== '0' } catch { /* private window */ }
  let lastPhase = ''
  let lastDriving = ''
  let lastReady = false
  let lastHand = false
  let lastThrough = false
  let lastOffer = '', lastNear = ''
  let driving = false

  function syncMode() {
    touchEnabled = forced === '1' || (forced !== '0' && coarse.matches)
    syncVisibility()
  }
  coarse.addEventListener('change', syncMode)

  function syncVisibility() {
    const next = touchEnabled && game.params.cam === null && game.input.holds.size === 0
    if (next === shown) return
    shown = next
    root.hidden = !shown
    document.body.classList.toggle('sunday-touch', shown)
    if (!shown) releaseAll()
  }

  syncVisibility()
  if (touchEnabled) {
    choice('driving', 'Driving', '', [['pedals', 'Arrows and pedals'], ['stick', 'Stick']], () => pedals ? 'pedals' : 'stick', v => {
      pedals = v === 'pedals'
      try { localStorage.setItem(PEDALS, pedals ? '1' : '0') } catch { /* it holds until the page closes */ }
    })
    screenChoice(on => { if (on) game.input.holds.add('turn'); else game.input.holds.delete('turn') })
  }

  const rideBtn = buttons.get('ride')!
  const hornBtn = buttons.get('horn')!
  const viewBtn = buttons.get('view')!
  const talkBtn = buttons.get('talk')!
  const pushBtn = buttons.get('push')!
  const brakeBtn = buttons.get('brake')!

  function update() {
    syncVisibility()
    if (!shown) return

    // On a scooter of his own, or in anything taken from the traffic. Riding along he steers nothing.
    const along = game.state.phase === 'aboard'
    driving = game.ride.phase === 'riding' || (game.ride.phase === 'foot' && game.state.phase !== 'foot' && !along)
    if (autoRun) {
      if (driving || along || game.ride.phase !== 'foot' || game.input.holds.size > 0) cancelAutoRun()
      else {
        game.input.stick.forward = 1
        game.input.stick.right = 0
        game.input.stick.run = true
      }
    }
    const mode = driving ? pedals ? 'pedals' : 'stick' : along ? 'aboard' : 'foot'
    if (mode !== lastDriving) {
      lastDriving = mode
      releaseAll()
      const withPedals = mode === 'pedals'
      document.body.classList.toggle('touch-pedals', withPedals)
      document.body.classList.toggle('touch-driving', driving)
      steerEl.hidden = pedalsEl.hidden = !withPedals
      leftPad.hidden = withPedals || along
      brakeBtn.el.hidden = !driving
      talkBtn.el.hidden = pushBtn.el.hidden = driving || along
      hornBtn.el.hidden = along
      lastPhase = ''
    }
    const phase = driving ? 'riding' : along ? 'aboard' : game.ride.phase
    // The one big button does what is offered now (core/use.ts): its word and picture change, no second button appears.
    const best = phase === 'foot' ? top('E') : null
    const ready = !!best && !best.held
    const through = game.ride.through > 0.5
    const offered = best && !best.held ? best.short : ''
    const near = (top('F') ? 'F' : '') + (top('G') ? 'G' : '')

    if (phase !== lastPhase || ready !== lastReady || offered !== lastOffer || near !== lastNear) {
      lastPhase = phase
      lastReady = ready
      lastOffer = offered
      lastNear = near
      const riding = phase !== 'foot'
      const rideText = driving && game.ride.phase === 'foot' ? 'Get out' : riding ? 'Get off' : offered || 'Ride'
      rideBtn.labelEl.textContent = rideText
      rideBtn.el.setAttribute('aria-label', ready ? best!.label : rideText)
      const hand = ready && best!.name !== 'ride' && best!.name !== 'street-E' && best!.name !== 'aboard'
      if (hand !== lastHand) {
        lastHand = hand
        rideBtn.el.querySelector('svg')!.innerHTML = hand ? HAND : BUTTONS.find(b => b.action === 'ride')!.icon
      }
      rideBtn.el.classList.toggle('accent', ready)
      rideBtn.el.classList.toggle('dim', !riding && !ready)
      rideBtn.el.classList.toggle('lit', riding)
      hornBtn.el.classList.toggle('dim', phase !== 'riding')
      talkBtn.el.classList.toggle('dim', !near.includes('F'))
      pushBtn.el.classList.toggle('dim', !near.includes('G'))
    }
    if (through !== lastThrough) {
      lastThrough = through
      viewBtn.el.classList.toggle('lit', through)
    }
  }

  return {
    get active() { return shown },
    get enabled() { return touchEnabled },
    update,
  }
}
