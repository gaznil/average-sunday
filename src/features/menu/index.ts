// Lane 4: Start screen, loading title sequence handoff, live 3D character studio at Caltex Junction, and seamless Play fly-down.
import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type {Feature, Game} from '../../core/feature'
import {AVATAR_BODIES, randomAvatar, type Avatar} from '../../core/avatar'
import {inRing, surfaceAt} from '../../world/street/geo'
import {apron} from '../../world/street/placements'
import {CATEGORIES, createPanel, type Category} from './panel'

type Mode = 'menu' | 'fly' | 'play'

const INTRO_MIN_MS = 1600
const FLY_DURATION = 1.12
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Hero candidate spots on safe Caltex footpaths looking back across the circle in evening light. */
const HERO_SPOTS: readonly [number, number][] = [
  [10.2, -23.6], [9.4, -24.1], [10.8, -24.6], [12.8, -21.2], [8.4, -23.5],
  [-3.8, 24.4], [1.4, 23.8], [5.2, 24.6],
]

export default {
  start(game: Game) {
    // Fixed camera spot tools (?cam=...) expect an unobstructed shot right away.
    if (game.params.cam) {
      const el = document.getElementById('intro')
      if (el) el.hidden = true
      return
    }

    let mode: Mode = 'menu'
    let placedHero = false
    let heroPos = game.player.p.clone()
    /** Direction from character toward the Caltex circle (world XZ unit vector). */
    let forwardX = -0.38, forwardZ = 0.92
    /** Gameplay heading (0 = -Z, PI = +Z) facing out into the junction. */
    let playHeading = Math.atan2(forwardX, -forwardZ)
    /** Hero facing yaw in Rocketbox space (+Z forward): faces the camera, angled slightly into the sunset key light. */
    let baseCharYaw = Math.atan2(-forwardX, -forwardZ) + 0.18

    // Spring-damped turntable & camera state.
    let targetSpin = 0, charSpin = 0
    let orbitClock = 0
    let zoom = 0, camDist = 2.8, camHeight = 1.0, camFov = 38, camSide = 0.44

    // Fly-down transition snapshot.
    let flyT = 0
    const flyStartPos = new T.Vector3()
    const flyStartQuat = new T.Quaternion()
    let flyStartFov = 38
    let flyStartYaw = 0

    // Pre-allocated scratch vectors (zero per-frame allocations).
    const lookTarget = new T.Vector3()
    const camWant = new T.Vector3()
    const camRight = new T.Vector3()
    const camFwd = new T.Vector3()
    const castDir = new T.Vector3()
    const livePos = new T.Vector3()
    const liveQuat = new T.Quaternion()
    const camBall = new R.Ball(.18)
    let rideHat: T.Mesh | null = null
    let rideHatChecked = false

    // Hold the player while the start screen or Play fly-down is active.
    game.input.holds.add('menu')
    document.body.classList.add('menu-open')

    let introDone = !document.getElementById('intro')
    const introWin = window as unknown as {__INTRO_START__?: number; __INTRO_SKIP__?: boolean}
    const introStart = introWin.__INTRO_START__ ?? performance.now()

    function dismissIntro(instant = false) {
      if (introDone) return
      introDone = true
      const el = document.getElementById('intro')
      if (!el) return
      if (instant || reducedMotion()) {
        el.hidden = true
        return
      }
      el.classList.add('intro-done')
      window.setTimeout(() => { el.hidden = true }, 560)
    }

    function applyDress(patch: Partial<Avatar>) {
      void game.person.dress(patch).then(() => panel.render())
    }

    const panel = createPanel({
      getAvatar: () => game.person.avatar,
      onPatch(patch) {
        applyDress(patch)
      },
      onRandom() {
        const next = randomAvatar()
        applyDress(next)
      },
      onCategory(cat: Category) {
        const info = CATEGORIES.find(c => c.id === cat)
        zoom = info?.portrait ? 1 : 0
      },
      onHelmetPreview(show: boolean) {
        game.person.previewHelmet(show)
      },
      onTurn(deltaRad: number) {
        targetSpin += deltaRad
      },
      onPlay: beginPlay,
    })

    // Quietly prefetch the remaining 7 bodies in the background after startup so switching bodies is instant.
    let prefetched = false

    function pickHeroSpot() {
      placedHero = true
      for (const [x, z] of HERO_SPOTS) {
        const surf = surfaceAt(x, z)
        if (surf !== 'footpath' && !inRing(x, z, apron)) continue
        const tooClose = game.ride.scooters.some(s => Math.hypot(s.x - x, s.z - z) < 1.65)
        if (tooClose) continue
        const tx = -x, tz = -z, len = Math.hypot(tx, tz) || 1
        const hDeg = T.MathUtils.radToDeg(Math.atan2(tx / len, -(tz / len)))
        if (game.place(x, z, hDeg)) {
          heroPos.copy(game.player.p)
          forwardX = tx / len
          forwardZ = tz / len
          playHeading = Math.atan2(forwardX, -forwardZ)
          baseCharYaw = Math.atan2(-forwardX, -forwardZ) + 0.18
          return
        }
      }
      heroPos.copy(game.player.p)
      playHeading = game.input.look.heading
      forwardX = Math.sin(playHeading)
      forwardZ = -Math.cos(playHeading)
      baseCharYaw = Math.atan2(-forwardX, -forwardZ) + 0.18
    }

    function beginPlay() {
      if (mode !== 'menu') return
      dismissIntro(true)
      game.person.previewHelmet(false)
      panel.leave()
      flyStartPos.copy(game.camera.position)
      flyStartQuat.copy(game.camera.quaternion)
      flyStartFov = game.camera.fov
      flyStartYaw = game.person.root.rotation.y
      // Face the player cleanly into Caltex Junction so the camera glides straight behind their shoulders.
      game.player.place(heroPos.x, heroPos.y, heroPos.z, playHeading)
      game.input.look.heading = playHeading
      game.input.look.pitch = .13
      game.input.look.idle = 99
      flyT = 0
      mode = 'fly'
      if (reducedMotion()) finishPlay()
    }

    function finishPlay() {
      mode = 'play'
      panel.hide()
      game.input.holds.delete('menu')
      document.body.classList.remove('menu-open')
    }

    // ---- Pointer drag turntable on the 3D viewport (mouse + touch).
    let activePointer = -1, lastX = 0
    panel.drag.addEventListener('pointerdown', e => {
      if (mode !== 'menu') return
      if (!introDone && game.state.ready) {
        dismissIntro(true)
        return
      }
      activePointer = e.pointerId
      lastX = e.clientX
      panel.drag.setPointerCapture(e.pointerId)
      panel.drag.classList.add('dragging')
      e.stopPropagation()
    })
    panel.drag.addEventListener('pointermove', e => {
      if (e.pointerId !== activePointer || mode !== 'menu') return
      const dx = e.clientX - lastX
      lastX = e.clientX
      targetSpin += dx * .011
      e.stopPropagation()
    })
    const endDrag = (e: PointerEvent) => {
      if (e.pointerId !== activePointer) return
      activePointer = -1
      panel.drag.classList.remove('dragging')
    }
    panel.drag.addEventListener('pointerup', endDrag)
    panel.drag.addEventListener('pointercancel', endDrag)
    panel.drag.addEventListener('dblclick', () => { if (mode === 'menu') targetSpin = 0 })

    // ---- Keyboard shortcuts while start screen or title sequence is active.
    window.addEventListener('keydown', e => {
      if (mode === 'play') return
      if (!introDone) {
        introWin.__INTRO_SKIP__ = true
        if (game.state.ready) {
          dismissIntro(true)
          e.preventDefault()
          e.stopPropagation()
        }
        return
      }
      if (mode !== 'menu' || panel.isTyping()) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      switch (e.code) {
        case 'Enter':
          e.preventDefault()
          beginPlay()
          break
        case 'ArrowUp':
          e.preventDefault()
          panel.stepCategory(-1)
          break
        case 'ArrowDown':
          e.preventDefault()
          panel.stepCategory(1)
          break
        case 'ArrowLeft':
          e.preventDefault()
          panel.stepOption(-1)
          break
        case 'ArrowRight':
          e.preventDefault()
          panel.stepOption(1)
          break
        case 'KeyQ':
          targetSpin -= .65
          break
        case 'KeyE':
          targetSpin += .65
          break
        case 'KeyR':
          if (!e.repeat) {
            const next = randomAvatar()
            applyDress(next)
          }
          break
        case 'KeyH':
          if (!e.repeat) panel.selectCategory('helmet')
          break
      }
    }, true)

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
      } else if (game.ride.phase === 'foot') {
        game.person.previewHelmet(false)
      }
    }

    function updateCameraMenu(dt: number) {
      const calm = reducedMotion()
      if (!calm) orbitClock += dt
      charSpin = T.MathUtils.damp(charSpin, targetSpin, 10, dt)

      const portraitViewport = innerWidth <= 780
      const wantDist = zoom > .5 ? (portraitViewport ? 1.48 : 1.28) : (portraitViewport ? 3.25 : 2.75)
      const wantHeight = zoom > .5 ? (portraitViewport ? 1.32 : 1.50) : (portraitViewport ? .78 : 1.02)
      const wantFov = zoom > .5 ? 34 : 38
      const wantSide = portraitViewport ? 0 : (zoom > .5 ? .24 : .46)

      camDist = T.MathUtils.damp(camDist, wantDist, 6.5, dt)
      camHeight = T.MathUtils.damp(camHeight, wantHeight, 6.5, dt)
      camFov = T.MathUtils.damp(camFov, wantFov, 6.5, dt)
      camSide = T.MathUtils.damp(camSide, wantSide, 6.5, dt)

      // Slow calm drift around the hero angle so evening light breathes across the character and junction.
      const drift = calm ? 0 : Math.sin(orbitClock * .24) * .22
      const baseYaw = Math.atan2(forwardX, forwardZ) + drift
      camFwd.set(Math.sin(baseYaw), 0, Math.cos(baseYaw))
      // Right vector in world XZ: F x Up = (-Fz, 0, Fx).
      camRight.set(-camFwd.z, 0, camFwd.x)

      // Shift target left of the character so the character frames cleanly right-of-center on desktop.
      lookTarget.set(
        heroPos.x - camRight.x * camSide,
        heroPos.y + camHeight,
        heroPos.z - camRight.z * camSide,
      )
      const eyeLift = zoom > .5 ? .04 : .24
      camWant.set(
        lookTarget.x - camFwd.x * camDist,
        lookTarget.y + eyeLift,
        lookTarget.z - camFwd.z * camDist,
      )

      // Keep camera clear of any pole, wall or vehicle collider.
      castDir.subVectors(camWant, lookTarget)
      const dist = castDir.length() || 1
      castDir.divideScalar(dist)
      const hit = game.world.castShape(
        lookTarget, {x: 0, y: 0, z: 0, w: 1}, castDir, camBall, 0, dist, true,
        undefined, undefined, undefined, undefined, c => c !== game.player.body,
      )
      const clearDist = hit ? Math.max(.85, hit.time_of_impact - .05) : dist
      game.camera.position.copy(lookTarget).addScaledVector(castDir, clearDist)
      game.camera.lookAt(lookTarget)
      if (Math.abs(game.camera.fov - camFov) > .01) {
        game.camera.fov = camFov
        game.camera.updateProjectionMatrix()
      }

      game.person.root.visible = true
      game.person.root.position.set(heroPos.x, heroPos.y, heroPos.z)
      game.person.root.rotation.set(0, baseCharYaw + charSpin, 0)
      game.look.motion.blur = 0
    }

    function updateFlyDown(dt: number) {
      flyT = Math.min(1, flyT + dt / FLY_DURATION)
      // Smooth quintic ease-in-out for a luxury camera glide with no abrupt stop.
      const ease = flyT < .5
        ? 16 * flyT * flyT * flyT * flyT * flyT
        : 1 - Math.pow(-2 * flyT + 2, 5) / 2
      const liveFov = game.camera.fov
      livePos.copy(game.camera.position)
      liveQuat.copy(game.camera.quaternion)

      game.camera.position.lerpVectors(flyStartPos, livePos, ease)
      game.camera.position.y += Math.sin(flyT * Math.PI) * .38
      game.camera.quaternion.copy(flyStartQuat).slerp(liveQuat, ease)
      const nextFov = T.MathUtils.lerp(flyStartFov, liveFov, ease)
      if (Math.abs(game.camera.fov - nextFov) > .01) {
        game.camera.fov = nextFov
        game.camera.updateProjectionMatrix()
      }

      const playYaw = Math.PI - playHeading
      const deltaYaw = wrap(playYaw - flyStartYaw)
      game.person.root.visible = true
      game.person.root.rotation.y = flyStartYaw + deltaYaw * ease
      game.look.motion.blur = 0

      if (flyT >= 1) finishPlay()
    }

    return {
      update(dt: number) {
        if (!placedHero) pickHeroSpot()
        if (!introDone && game.state.ready) {
          if (introWin.__INTRO_SKIP__ || performance.now() - introStart >= INTRO_MIN_MS) {
            dismissIntro(!!introWin.__INTRO_SKIP__)
          }
        }
        if (game.state.ready && !prefetched) {
          prefetched = true
          game.person.prefetchBodies()
        }
        if (mode === 'menu') {
          updateCameraMenu(dt)
        } else if (mode === 'fly') {
          updateFlyDown(dt)
        } else {
          syncRideHelmet()
        }
      },
      read() {
        return {
          open: mode !== 'play',
          mode,
          introDone,
          category: panel.category,
          spin: Math.round(charSpin * 1000) / 1000,
          helmetPreview: panel.helmetPreview,
          code: game.person.code,
          avatar: game.person.avatar,
          bodies: AVATAR_BODIES.length,
        }
      },
    }
  },
} satisfies Feature
