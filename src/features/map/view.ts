// Shared first/third-person view switch (V key + settings), remembered in localStorage for foot and scooter.
import type { Game } from '../../core/feature.ts'
import { choice, learn } from '../../core/settings.ts'

const KEY_FOOT = 'sunday-view-foot'
const KEY_RIDE = 'sunday-view-ride'

/** Who else holds the player still. The settings do not count: there the view is chosen. */
const held = (game: Game) => [...game.input.holds].some(h => h !== 'settings')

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
  // Foot defaults to third person; scooter defaults to first person (matches brief 16 & playtest).
  let footFirst = readSaved(KEY_FOOT, false)
  let rideFirst = readSaved(KEY_RIDE, true)
  game.player.snapView(footFirst)
  game.ride.first = rideFirst

  function currentFirst(): boolean {
    return game.ride.phase === 'foot' ? game.player.first : game.ride.first
  }

  function toggle(): void {
    if (game.params.cam || held(game)) return
    if (game.ride.phase === 'foot') {
      footFirst = !game.player.first
      game.player.first = footFirst
      writeSaved(KEY_FOOT, footFirst)
    } else {
      rideFirst = !game.ride.first
      game.ride.first = rideFirst
      writeSaved(KEY_RIDE, rideFirst)
    }
    learn('V')
    show()
  }

  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyV' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
    if (e.target instanceof HTMLElement && e.target.isContentEditable) return
    toggle()
  })

  const show = choice('view', 'View', '', [['first', 'First person'], ['third', 'Third person']],
    () => currentFirst() ? 'first' : 'third', v => { if ((v === 'first') !== currentFirst()) toggle() })

  return {
    toggle,
    update() {
      // When riding, reset on-foot transition so dismounting smoothly glides back into first person if enabled.
      if (game.ride.phase !== 'foot' && game.player.through > 0) game.player.resetThrough()
    },
    read() {
      const foot = game.player.first ? 'first' : 'third'
      const ride = game.ride.first ? 'first' : 'third'
      return { foot, ride, active: game.ride.phase === 'foot' ? foot : ride }
    },
  }
}
