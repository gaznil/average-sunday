// Lane 4: Start screen, loading title sequence handoff, live 3D character studio at Caltex Junction,
// shot-clear crowd/traffic gating, relaxed idle + reactions + Play wave, and seamless fly-down.
import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type {Feature, Game} from '../../core/feature'
import {AVATAR_BODIES, randomAvatar, type Avatar} from '../../core/avatar'
import {cue} from '../../audio'
import {inRing, surfaceAt} from '../../world/street/geo'
import {apron} from '../../world/street/placements'
import {CATEGORIES, createPanel, type Category} from './panel'

type Mode = 'menu' | 'fly' | 'play'

const INTRO_MIN_MS = 1600
const FLY_DURATION = 1.42
const WAVE_HOLD_T = 0.28
const CLEAR_PEOPLE_DIST = 7.0
const ORBIT_HALF_RAD = 6 * Math.PI / 180 // 12 degrees total slow orbit

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Hero spots on the wide south pedestrian apron facing north toward the Caltex circle & statue:
 * the camera sits further south on the open apron so ALL circle traffic passes strictly behind the character,
 * and the warm west-south-west evening sun gives 3/4 golden key lighting.
 */
const HERO_SPOTS: readonly [number, number][] = [
  [-2.2, 25.4], [-0.8, 25.2], [1.0, 25.6], [-3.8, 25.0], [2.6, 25.8],
  [10.2, -23.6], [9.4, -24.1],
]

type IntroWindow = {
  __INTRO_START__?: number
  __INTRO_SKIP__?: boolean
  __INTRO_PROGRESS__?: (p: number) => void
}

export default {
  build() {
    if (typeof window !== 'undefined') {
      (window as unknown as IntroWindow).__INTRO_PROGRESS__?.(.72)
    }
  },
  start(game: Game) {
    const introWin = window as unknown as IntroWindow
    introWin.__INTRO_PROGRESS__?.(.86)

    // Fixed camera spot tools (?cam=...) expect an unobstructed shot right away.
    if (game.params.cam) {
      const el = document.getElementById('intro')
      if (el) el.hidden = true
      return
    }

    let mode: Mode = 'menu'
    let placedHero = false
    const heroPos = game.player.p.clone()
    /** Direction from character toward the Caltex circle/statue (world XZ unit vector). */
    let forwardX = -0.05, forwardZ = -0.998
    /** Gameplay heading (0 = -Z, PI = +Z) facing out into the junction. */
    let playHeading = Math.atan2(forwardX, -forwardZ)
    /** Hero facing yaw in Rocketbox space (+Z forward): faces the camera, angled slightly into the sunset key light. */
    let baseCharYaw = Math.atan2(-forwardX, -forwardZ) + 0.16

    // Spring-damped turntable & camera state (32 deg portrait lens, slightly below eyes, right third).
    let targetSpin = 0, charSpin = 0
    let orbitClock = 0
    let zoom = 0, camDist = 3.55, camLookY = 0.94, camEyeY = 1.40, camFov = 32, camSide = 0.62

    // Fly-down transition snapshot.
    let flyT = 0
    let studioReleased = false
    const flyStartPos = new T.Vector3()
    const flyStartQuat = new T.Quaternion()
    let flyStartFov = 32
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

    // Map each traffic vehicle to its instanced meshes once so clearShot() does zero allocations.
    const trafficByKind = new Map<string, T.InstancedMesh[]>()
    game.traffic.object.traverse(o => {
      if ((o as T.InstancedMesh).isInstancedMesh && o.name.startsWith('traffic-')) {
        const kind = o.name.slice('traffic-'.length)
        const list = trafficByKind.get(kind) ?? []
        list.push(o as T.InstancedMesh)
        trafficByKind.set(kind, list)
      }
    })
    const kindCounter = new Map<string, number>()
    const vehicleLinks = game.traffic.vehicles.map(v => {
      const idx = kindCounter.get(v.kind) ?? 0
      kindCounter.set(v.kind, idx + 1)
      return {v, idx, meshes: trafficByKind.get(v.kind) ?? []}
    })
    const peoplePatches = game.people.object.getObjectByName('Pedestrian contacts') as T.InstancedMesh | null

    // Hold the player & hide gameplay HUD with a single body class while the start screen is open.
    game.input.holds.add('menu')
    document.body.classList.add('sunday-menu')
    game.person.setStudio(true)

    let introDone = !document.getElementById('intro')
    const introStart = introWin.__INTRO_START__ ?? performance.now()

    function dismissIntro(instant = false) {
      if (introDone) return
      introDone = true
      introWin.__INTRO_PROGRESS__?.(1)
      const el = document.getElementById('intro')
      if (!el) return
      if (instant || reducedMotion()) {
        el.hidden = true
        return
      }
      el.classList.add('intro-open')
      window.setTimeout(() => { el.hidden = true }, 900)
    }

    function applyDress(patch: Partial<Avatar>, fromRandom = false) {
      const prev = game.person.avatar
      void game.person.dress(patch).then(() => panel.render())
      if (fromRandom) {
        game.person.react('body')
        return
      }
      if (patch.body !== undefined && patch.body !== prev.body) {
        game.person.react('body')
      } else if (
        (patch.top !== undefined && patch.top !== prev.top)
        || (patch.topColor !== undefined && patch.topColor !== prev.topColor)
      ) {
        game.person.react('top')
      } else if (patch.bottom !== undefined && patch.bottom !== prev.bottom) {
        game.person.react('bottom')
      }
    }

    const panel = createPanel({
      getAvatar: () => game.person.avatar,
      onPatch(patch) {
        applyDress(patch, false)
      },
      onRandom() {
        applyDress(randomAvatar(), true)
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
        // Aim toward the statue & centre of Caltex Circle so it frames behind the character.
        const tx = -1.5 - x, tz = -1 - z, len = Math.hypot(tx, tz) || 1
        const hDeg = T.MathUtils.radToDeg(Math.atan2(tx / len, -(tz / len)))
        if (game.place(x, z, hDeg)) {
          heroPos.copy(game.player.p)
          forwardX = tx / len
          forwardZ = tz / len
          playHeading = Math.atan2(forwardX, -forwardZ)
          baseCharYaw = Math.atan2(-forwardX, -forwardZ) + 0.16
          return
        }
      }
      heroPos.copy(game.player.p)
      playHeading = game.input.look.heading
      forwardX = Math.sin(playHeading)
      forwardZ = -Math.cos(playHeading)
      baseCharYaw = Math.atan2(-forwardX, -forwardZ) + 0.16
    }

    function beginPlay() {
      if (mode !== 'menu') return
      dismissIntro(true)
      game.person.previewHelmet(false)
      game.person.react('wave')
      panel.leave()
      flyStartPos.copy(game.camera.position)
      flyStartQuat.copy(game.camera.quaternion)
      flyStartFov = game.camera.fov
      flyStartYaw = game.person.root.rotation.y
      // Face the player cleanly into Caltex Junction so the camera glides straight behind their shoulders.
      game.player.place(heroPos.x, heroPos.y, heroPos.z, playHeading)
      // Online everybody starts here: step aside if somebody already stands on the spot.
      const others = game.network?.read().others ?? []
      const taken = (x: number, z: number) => others.some(o => Math.hypot(o.x - x, o.z - z) < 1.1)
      if (taken(heroPos.x, heroPos.z)) {
        const turn = Math.random() * Math.PI * 2
        for (let i = 0; i < 16; i++) {
          const r = i < 8 ? 1.5 : 2.4, a = turn + i * Math.PI / 4
          const x = heroPos.x + Math.sin(a) * r, z = heroPos.z + Math.cos(a) * r
          if (taken(x, z) || surfaceAt(x, z) !== 'footpath' && !inRing(x, z, apron)) continue
          if (game.place(x, z, T.MathUtils.radToDeg(playHeading))) break
        }
      }
      game.input.look.heading = playHeading
      game.input.look.pitch = .13
      game.input.look.idle = 99
      flyT = 0
      studioReleased = false
      mode = 'fly'
      if (reducedMotion()) finishPlay()
    }

    function finishPlay() {
      mode = 'play'
      panel.hide()
      game.person.setStudio(false)
      game.input.holds.delete('menu')
      if (reducedMotion()) {
        document.body.classList.remove('sunday-menu')
      } else {
        // Un-hide held HUD controls (view/quality/touch) first, then remove sunday-menu two frames later so all fade in softly together.
        document.body.classList.add('sunday-menu-fade')
        requestAnimationFrame(() => requestAnimationFrame(() => {
          document.body.classList.remove('sunday-menu')
          window.setTimeout(() => document.body.classList.remove('sunday-menu-fade'), 820)
        }))
      }
    }

    // ---- Pointer drag turntable on the 3D viewport (mouse + touch).
    let activePointer = -1, lastX = 0
    panel.drag.addEventListener('pointerdown', e => {
      if (mode !== 'menu') return
      if (!introDone && game.state.ready) {
        dismissIntro(false)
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
          dismissIntro(false)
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
          cue('tap')
          beginPlay()
          break
        case 'ArrowUp':
          e.preventDefault()
          cue('tap')
          panel.stepCategory(-1)
          break
        case 'ArrowDown':
          e.preventDefault()
          cue('tap')
          panel.stepCategory(1)
          break
        case 'ArrowLeft':
          e.preventDefault()
          cue('tap')
          panel.stepOption(-1)
          break
        case 'ArrowRight':
          e.preventDefault()
          cue('tap')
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
            cue('tap')
            applyDress(randomAvatar(), true)
          }
          break
        case 'KeyH':
          if (!e.repeat) {
            cue('tap')
            panel.selectCategory('helmet')
          }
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

    /** Returns true if XZ point (px, pz) lies inside the camera-to-character corridor (width `corridor`). */
    function inShotCorridor(px: number, pz: number, corridor: number): boolean {
      const ax = game.camera.position.x, az = game.camera.position.z
      const bx = heroPos.x, bz = heroPos.z
      const abx = bx - ax, abz = bz - az
      const len2 = abx * abx + abz * abz
      if (len2 < 1e-4) return false
      const t = ((px - ax) * abx + (pz - az) * abz) / len2
      if (t < -.15 || t > 1.08) return false
      const clamped = Math.max(0, Math.min(1, t))
      const cx = ax + abx * clamped, cz = az + abz * clamped
      return Math.hypot(px - cx, pz - cz) < corridor
    }

    /** Hides any pedestrian within 7 m of the character or between camera & character, plus any blocking vehicle. */
    function clearShot() {
      for (const entry of game.people.entries) {
        const px = entry.person.x, pz = entry.person.z
        const nearHero = Math.hypot(px - heroPos.x, pz - heroPos.z) < CLEAR_PEOPLE_DIST
        if (nearHero || inShotCorridor(px, pz, 2.3)) {
          entry.actor.mesh.visible = false
          entry.actor.root.visible = false
        }
      }
      if (peoplePatches && peoplePatches.count > 0) {
        const arr = peoplePatches.instanceMatrix.array as Float32Array
        let dirty = false
        for (let i = 0; i < peoplePatches.count; i++) {
          const base = i * 16
          const px = arr[base + 12], pz = arr[base + 14]
          if (Math.hypot(px - heroPos.x, pz - heroPos.z) < CLEAR_PEOPLE_DIST || inShotCorridor(px, pz, 2.3)) {
            arr[base + 13] = -100
            dirty = true
          }
        }
        if (dirty) peoplePatches.instanceMatrix.needsUpdate = true
      }
      // Safety net: if a vehicle ever crosses between camera and character, hide its instances for this frame.
      for (let i = 0; i < vehicleLinks.length; i++) {
        const {v, idx, meshes} = vehicleLinks[i]
        if (!inShotCorridor(v.x, v.z, 2.8)) continue
        const off = idx * 16 + 13
        for (let m = 0; m < meshes.length; m++) {
          const mesh = meshes[m]
          ;(mesh.instanceMatrix.array as Float32Array)[off] = -200
          mesh.instanceMatrix.needsUpdate = true
        }
      }
    }

    function updateCameraMenu(dt: number) {
      const calm = reducedMotion()
      if (!calm) orbitClock += dt
      charSpin = T.MathUtils.damp(charSpin, targetSpin, 10, dt)

      const h = AVATAR_BODIES[game.person.avatar.body].height
      const portraitPhone = innerWidth <= 780 && innerHeight > innerWidth
      const wantFov = zoom > .5 ? 30 : 32
      const wantDist = zoom > .5 ? (portraitPhone ? 1.85 : 1.62) : (portraitPhone ? 4.05 : 3.55)
      const wantLookY = zoom > .5
        ? (portraitPhone ? h - .32 : h - .19)
        : (portraitPhone ? h * .44 : h * .54)
      // Camera sits a little lower than eye level (~h - 0.12 m) for a heroic portrait perspective.
      const wantEyeY = zoom > .5 ? (h - .25) : (h - .30)

      camDist = T.MathUtils.damp(camDist, wantDist, 6.5, dt)
      camLookY = T.MathUtils.damp(camLookY, wantLookY, 6.5, dt)
      camEyeY = T.MathUtils.damp(camEyeY, wantEyeY, 6.5, dt)
      camFov = T.MathUtils.damp(camFov, wantFov, 6.5, dt)

      // Frame the character cleanly on the right third of desktop & landscape screens, centred on portrait phones.
      const halfH = camDist * Math.tan(T.MathUtils.degToRad(camFov * .5))
      const halfW = halfH * game.camera.aspect
      const wantSide = portraitPhone ? 0 : halfW * (zoom > .5 ? .32 : .34)
      camSide = T.MathUtils.damp(camSide, wantSide, 6.5, dt)

      // Slow gentle orbit of only 12 degrees total (±6°).
      const drift = calm ? 0 : Math.sin(orbitClock * .18) * ORBIT_HALF_RAD
      const baseYaw = Math.atan2(forwardX, forwardZ) + drift
      camFwd.set(Math.sin(baseYaw), 0, Math.cos(baseYaw))
      // Right vector in world XZ: F x Up = (-Fz, 0, Fx).
      camRight.set(-camFwd.z, 0, camFwd.x)

      // Shift lookTarget left of heroPos so the character sits on the right third.
      lookTarget.set(
        heroPos.x - camRight.x * camSide,
        heroPos.y + camLookY,
        heroPos.z - camRight.z * camSide,
      )
      camWant.set(
        lookTarget.x - camFwd.x * camDist,
        heroPos.y + camEyeY,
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
        if (!placedHero) pickHeroSpot()
        if (!introDone && game.state.ready) {
          if (introWin.__INTRO_SKIP__ || performance.now() - introStart >= INTRO_MIN_MS) {
            dismissIntro(false)
          }
        }
        if (game.state.ready && !prefetched) {
          prefetched = true
          game.person.prefetchBodies()
        }
        if (mode === 'menu') {
          updateCameraMenu(dt)
          clearShot()
        } else if (mode === 'fly') {
          updateFlyDown(dt)
          if (flyT < .55) clearShot()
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
