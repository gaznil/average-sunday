// Shared first/third-person view switch (V key + on-screen button), remembered in localStorage for foot and scooter.
import type { Game } from '../../core/feature.ts'

const KEY_FOOT = 'sunday-view-foot'
const KEY_RIDE = 'sunday-view-ride'

const STYLE = `
#view-toggle{position:fixed;top:14px;left:14px;z-index:10;height:44px;border:1px solid #ffb02e40;border-radius:22px;padding:0 14px 0 8px;
  display:flex;align-items:center;gap:8px;background:#14110ee0;color:#fff;font:600 14px/1 system-ui;cursor:pointer;
  transition:background .18s,border-color .18s,transform .15s}
#view-toggle:hover{background:#231d17f0;border-color:#ffb02e99}
#view-toggle:active{transform:scale(.97)}
#view-toggle:focus-visible{outline:3px solid #ffb02e;outline-offset:2px}
#view-toggle[hidden]{display:none}
#view-toggle kbd{display:inline-grid;place-items:center;min-width:26px;height:26px;border-radius:13px;padding:0 7px;
  background:#ffb02e;color:#1d1303;font:700 13px/1 system-ui}
#view-toggle svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
@media (max-width:620px){#view-toggle{top:12px;left:12px;padding:0 12px 0 7px;gap:6px}}
@media (prefers-reduced-motion:reduce){#view-toggle{transition:none}}`

const EYE_ICON = '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.8"/>'
const PERSON_ICON = '<circle cx="12" cy="6.5" r="2.6"/><path d="M6.5 19.5a5.5 5.5 0 0 1 11 0"/>'

function readSaved(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key)
    if (raw === '1') return true
    if (raw === '0') return false
  } catch { /* private browsing */ }
  return fallback
}

function writeSaved(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? '1' : '0')
  } catch { /* private browsing */ }
}

export interface ViewSwitch {
  toggle(): void
  update(): void
  read(): { foot: 'first' | 'third'; ride: 'first' | 'third'; active: 'first' | 'third' }
}

export function createView(game: Game): ViewSwitch {
  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)

  // Foot defaults to third person; scooter defaults to first person (matches brief 16 & playtest).
  let footFirst = readSaved(KEY_FOOT, false)
  let rideFirst = readSaved(KEY_RIDE, true)
  game.player.snapView(footFirst)
  game.ride.first = rideFirst

  const button = document.createElement('button')
  button.id = 'view-toggle'
  button.type = 'button'
  button.title = 'Switch view (V)'
  button.innerHTML = `<kbd>V</kbd><svg viewBox="0 0 24 24" aria-hidden="true"></svg><span></span>`
  document.body.append(button)

  const icon = button.querySelector('svg')!
  const label = button.querySelector('span')!
  let shownFirst: boolean | null = null
  let shownHidden = false

  function currentFirst(): boolean {
    return game.ride.phase === 'foot' ? game.player.first : game.ride.first
  }

  function render(force = false): void {
    const hide = !!game.params.cam || game.input.holds.size > 0
    if (force || hide !== shownHidden) {
      button.hidden = hide
      shownHidden = hide
    }
    const on = currentFirst()
    if (!force && on === shownFirst) return
    shownFirst = on
    icon.innerHTML = on ? EYE_ICON : PERSON_ICON
    label.textContent = on ? '1st' : '3rd'
    button.setAttribute('aria-pressed', String(on))
    button.setAttribute('aria-label', on ? 'First-person view · switch to third person (V)' : 'Third-person view · switch to first person (V)')
  }

  function toggle(): void {
    if (game.params.cam || game.input.holds.size > 0) return
    if (game.ride.phase === 'foot') {
      footFirst = !game.player.first
      game.player.first = footFirst
      writeSaved(KEY_FOOT, footFirst)
    } else {
      rideFirst = !game.ride.first
      game.ride.first = rideFirst
      writeSaved(KEY_RIDE, rideFirst)
    }
    render(true)
  }

  button.addEventListener('click', () => {
    toggle()
    button.blur()
  })

  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyV' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
    if (e.target instanceof HTMLElement && e.target.isContentEditable) return
    toggle()
  })

  render(true)

  return {
    toggle,
    update() {
      // When riding, reset on-foot transition so dismounting smoothly glides back into first person if enabled.
      if (game.ride.phase !== 'foot' && game.player.through > 0) game.player.resetThrough()
      render()
    },
    read() {
      const foot = game.player.first ? 'first' : 'third'
      const ride = game.ride.first ? 'first' : 'third'
      return { foot, ride, active: game.ride.phase === 'foot' ? foot : ride }
    },
  }
}
