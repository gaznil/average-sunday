// The arrival: the player steps out of the start screen (lobby.ts) into the finished street. The first look is the start screen's
// own, then the camera glides down behind his shoulders. Also keeps the chosen helmet colour on the scooter.
import * as T from 'three/webgpu'
import type {Feature, Game} from '../../core/feature'
import {AVATAR_BODIES} from '../../core/avatar'
import {AIM, EYE, HERO} from '../../core/lobbyView'
import {inRing, surfaceAt} from '../../world/street/geo'
import {apron} from '../../world/street/placements'

type Mode = 'wait' | 'fly' | 'play'

const FLY_DURATION = 1.42
const WAVE_HOLD_T = 0.28

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Places on the wide south apron, facing the circle. The first is the one in the picture of the start screen. */
const HERO_SPOTS: readonly [number, number][] = [
  [HERO[0], HERO[2]], [-0.8, 25.2], [1.0, 25.6], [-3.8, 25.0], [2.6, 25.8],
  [10.2, -23.6], [9.4, -24.1],
]

export default {
  start(game: Game) {
    // Fixed camera spots (?cam=...) show the street at once, without anybody arriving.
    if (game.params.cam) return

    let mode: Mode = 'wait'
    let playHeading = 0
    let flyT = 0
    let studioReleased = false
    const flyStartPos = new T.Vector3()
    const flyStartQuat = new T.Quaternion()
    let flyStartFov = 32
    let flyStartYaw = 0
    const livePos = new T.Vector3()
    const liveQuat = new T.Quaternion()
    let rideHat: T.Mesh | null = null
    let rideHatChecked = false

    // Hold the player and keep the buttons of the street hidden until he has arrived.
    game.input.holds.add('menu')
    document.body.classList.add('sunday-menu')
    game.person.setStudio(true)

    const alone = import.meta.env.DEV || new URLSearchParams(location.search).get('online') === '0'
    /** Aims at the circle from a free place. Online everybody starts here: step aside if somebody already stands there. */
    function stand() {
      const others = game.network?.read().others ?? []
      const taken = (x: number, z: number) => others.some(o => Math.hypot(o.x - x, o.z - z) < 1.1)
        || game.ride.scooters.some(s => Math.hypot(s.x - x, s.z - z) < 1.65)
      const free = (x: number, z: number) => (surfaceAt(x, z) === 'footpath' || inRing(x, z, apron)) && !taken(x, z)
      const round = HERO_SPOTS.flatMap(([x, z]) => [[x, z], ...Array.from({length: 8}, (_, i) => [x + Math.sin(i * Math.PI / 4) * 1.5, z + Math.cos(i * Math.PI / 4) * 1.5])])
      // Friends who come at the same moment do not know of each other yet. So everybody begins with another place of a grid, a
      // step apart, on the side the still picture shows. Tests always begin with the same place.
      if (!alone) {
        const grid = Array.from({length: 40}, (_, i) => [HERO[0] - 3.8 + i % 8 * 1.15, HERO[2] - 1.6 + Math.floor(i / 8) * 1.15])
        for (let i = grid.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [grid[i], grid[k]] = [grid[k], grid[i]] }
        round.unshift(...grid)
      }
      for (const [x, z] of round) {
        if (!free(x, z)) continue
        playHeading = Math.atan2(-1.5 - x, 1 + z)
        if (game.place(x, z, T.MathUtils.radToDeg(playHeading))) return
      }
      playHeading = game.input.look.heading
    }
    stand()

    let waited = 0, known = 0
    /** Behind the loading picture, a moment to hear who is already here, so that nobody arrives inside somebody. Never long. */
    function met(dt: number) {
      if (alone) return true
      waited += dt
      if (game.network?.read().state === 'online') known += dt
      return known > .4 || waited > 1.6
    }

    let settled = alone, here = 0
    const arrived = new T.Vector3()
    /** The line was slow and somebody already stands in this very place: step aside, as long as the player has not walked. */
    function settle(dt: number) {
      if (!here) arrived.copy(game.player.p)
      here += dt
      if (here > 12 || game.ride.phase !== 'foot' || arrived.distanceTo(game.player.p) > .3) { settled = true; return }
      if (game.network?.read().state !== 'online') return
      if (game.network.read().others.some(o => Math.hypot(o.x - game.player.p.x, o.z - game.player.p.z) < .6)) {
        const look = game.input.look.heading
        stand()
        game.input.look.heading = look
        settled = true
      }
    }

    function arrivalView() {
      const p = game.player.p, dx = p.x - HERO[0], dy = p.y - HERO[1], dz = p.z - HERO[2]
      game.camera.position.set(EYE[0] + dx, EYE[1] + dy, EYE[2] + dz)
      game.camera.lookAt(AIM[0] + dx, AIM[1] + dy, AIM[2] + dz)
      game.person.root.visible = true
      game.person.root.rotation.y = -playHeading + .16
      game.look.motion.blur = 0
    }

    function setOff() {
      stand()
      arrivalView()
      flyStartPos.copy(game.camera.position)
      flyStartQuat.copy(game.camera.quaternion)
      flyStartFov = game.camera.fov
      flyStartYaw = Math.PI - playHeading + Math.PI + .16
      game.input.look.heading = playHeading
      game.input.look.pitch = .13
      game.input.look.idle = 99
      game.person.react('wave')
      ;(window as unknown as {__INTRO_CLOSE__?: () => void}).__INTRO_CLOSE__?.()
      mode = 'fly'
      if (reducedMotion()) finishPlay()
    }

    function finishPlay() {
      mode = 'play'
      game.person.setStudio(false)
      game.input.holds.delete('menu')
      if (reducedMotion()) {
        document.body.classList.remove('sunday-menu')
      } else {
        // The buttons come in softly together: first the transition, two pictures later the change.
        document.body.classList.add('sunday-menu-fade')
        requestAnimationFrame(() => requestAnimationFrame(() => {
          document.body.classList.remove('sunday-menu')
          window.setTimeout(() => document.body.classList.remove('sunday-menu-fade'), 820)
        }))
      }
    }

    /** Keeps the player's chosen helmet colour visible during scooter rides too. */
    function syncRideHelmet() {
      if (!rideHatChecked) {
        rideHatChecked = true
        const group = game.scene.getObjectByName('Free scooters')
        if (group) {
          for (const child of group.children) {
            if ((child as T.Mesh).isMesh && !(child as T.InstancedMesh).isInstancedMesh && child.castShadow) {
              rideHat = child as T.Mesh
              break
            }
          }
        }
      }
      if (!rideHat) return
      const ridingShow = rideHat.visible
      if (ridingShow) {
        rideHat.visible = false
        game.person.previewHelmet(true)
        const own = game.person.helmetMesh
        if (own) own.layers.mask = rideHat.layers.mask
      } else if (game.ride.phase === 'foot' && game.state.phase !== 'scooter' && !game.network?.aboard) {
        game.person.previewHelmet(false)
      }
    }

    function updateFlyDown(dt: number) {
      flyT = Math.min(1, flyT + dt / FLY_DURATION)
      if (!studioReleased && flyT >= WAVE_HOLD_T) {
        studioReleased = true
        game.person.setStudio(false)
      }
      // Smooth quintic ease-in-out for a luxury glide; hold hero facing briefly while the Play wave lands.
      const moveT = T.MathUtils.clamp((flyT - .12) / .88, 0, 1)
      const ease = moveT < .5
        ? 16 * moveT * moveT * moveT * moveT * moveT
        : 1 - Math.pow(-2 * moveT + 2, 5) / 2
      const turnT = T.MathUtils.clamp((flyT - WAVE_HOLD_T) / (1 - WAVE_HOLD_T), 0, 1)
      const turnEase = turnT * turnT * (3 - 2 * turnT)

      const liveFov = game.camera.fov
      livePos.copy(game.camera.position)
      liveQuat.copy(game.camera.quaternion)

      game.camera.position.lerpVectors(flyStartPos, livePos, ease)
      game.camera.position.y += Math.sin(moveT * Math.PI) * .36
      game.camera.quaternion.copy(flyStartQuat).slerp(liveQuat, ease)
      const nextFov = T.MathUtils.lerp(flyStartFov, liveFov, ease)
      if (Math.abs(game.camera.fov - nextFov) > .01) {
        game.camera.fov = nextFov
        game.camera.updateProjectionMatrix()
      }

      const playYaw = Math.PI - playHeading
      const deltaYaw = wrap(playYaw - flyStartYaw)
      game.person.root.visible = true
      game.person.root.rotation.y = flyStartYaw + deltaYaw * turnEase
      game.look.motion.blur = 0

      if (flyT >= 1) finishPlay()
    }

    return {
      update(dt: number) {
        if (mode === 'wait') {
          // Warm up from the arrival camera while the hill still covers the street.
          arrivalView()
          if (game.state.ready && met(dt)) setOff()
        }
        if (mode === 'fly') updateFlyDown(dt)
        else if (mode === 'play') {
          if (!settled) settle(dt)
          syncRideHelmet()
        }
      },
      read() {
        return {
          open: mode !== 'play',
          mode: mode === 'wait' ? 'fly' : mode,
          introDone: mode !== 'wait',
          code: game.person.code,
          avatar: game.person.avatar,
          bodies: AVATAR_BODIES.length,
        }
      },
    }
  },
} satisfies Feature
