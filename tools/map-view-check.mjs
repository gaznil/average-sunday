// Check for Lane 2 (view and map): 10-place map accuracy (< 1 m), one-canvas rendering, big map (M),
// OSM road/place names, first/third person on foot & scooter (V + button + localStorage), body visibility, steps, and wall safety.
import assert from 'node:assert/strict'
import { read, run } from './browser.mjs'

/** Ten real places around Caltex Junction (target x, z, heading, label). */
const TEN_PLACES = [
  { name: 'Circle North', x: 0, z: -17.4, h: 180 },
  { name: 'Circle East', x: 17.4, z: 0, h: 270 },
  { name: 'Circle South', x: 0, z: 17.4, h: 0 },
  { name: 'Circle West', x: -17.4, z: 0, h: 90 },
  { name: 'NH 66 North', x: 30, z: -64, h: 25 },
  { name: 'NH 66 South', x: 26.8, z: 62.3, h: 155 },
  { name: 'East Road', x: 54, z: -27.3, h: 90 },
  { name: 'NW Approach', x: -68, z: -33, h: 315 },
  { name: 'SW Approach', x: -55.6, z: 63.7, h: 215 },
  { name: 'Near Shops', x: -4, z: 26, h: 160 },
]

async function placeNear(page, tx, tz, heading) {
  return page.evaluate(({ tx, tz, heading }) => {
    const s = window.__SUNDAY__
    // place moves the player immediately. The already queued game frame updates
    // s.position and both maps together, sometimes after a long first draw.
    const placed = () => new Promise(resolve => requestAnimationFrame(() => resolve(s.position)))
    if (s.place(tx, tz, heading)) return placed()
    for (let r = 1; r <= 12; r += 1.5) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        if (s.place(tx + Math.cos(a) * r, tz + Math.sin(a) * r, heading)) return placed()
      }
    }
    return null
  }, { tx, tz, heading })
}

await run(async page => {
  const t0 = Date.now()
  // View changes advance in simulation steps capped at 100 ms per frame.
  // A long frame can outlast a wall-clock sleep without finishing the change.
  const viewAt = (part, target) => page.evaluate(async ([part, target]) => {
    const s = window.__SUNDAY__, view = s.game[part], start = performance.now()
    const limit = target === 'between' ? 140 : part === 'player' ? 550 : 650
    let elapsed = 0
    while (target === 'between' ? !(view.through > 0.05 && view.through < 0.95) : view.through !== target) {
      const wall = performance.now() - start
      if (elapsed >= limit || wall > 8000) throw Error(`${part} view stuck at ${view.through}, wanted ${target} after ${elapsed} ms game / ${wall} ms real`)
      await new Promise(requestAnimationFrame)
      elapsed += Math.min(100, s.frameMs)
    }
  }, [part, target])
  await page.waitForTimeout(400)

  // 1. Minimap HUD & one static canvas check
  const init = await page.evaluate(() => {
    const map = window.__SUNDAY__.features?.map
    const canvases = document.querySelectorAll('#map-world canvas').length
    const mini = document.querySelector('#minimap')?.getBoundingClientRect()
    const pois = document.querySelectorAll('.map-poi').length
    const scooters = document.querySelectorAll('.map-scooter').length
    const north = !!document.querySelector('#map-north')
    const viewBtn = !!document.querySelector('#settings [data-view=first]')
    return { map, canvases, mini: mini && { left: mini.left, bottom: innerHeight - mini.bottom, w: mini.width, h: mini.height }, pois, scooters, north, viewBtn }
  })
  assert(init.map, 'Map feature missing from window.__SUNDAY__.features')
  assert.equal(init.canvases, 1, 'Map must use exactly one canvas')
  assert.equal(init.map.draws, 1, 'Static map canvas should be drawn once')
  assert(init.mini && init.mini.left < 60 && init.mini.bottom < 60 && init.mini.w >= 210 && init.mini.w <= 250 && Math.abs(init.mini.w - init.mini.h) <= 2,
    'Minimap must be a ~230 px circle at bottom-left: ' + JSON.stringify(init.mini))
  assert(init.pois >= 10, 'Too few POI signs on map: ' + init.pois)
  assert.equal(init.scooters, 3, 'Expected 3 free scooter markers')
  assert(init.north, 'Missing North mark')
  assert(init.viewBtn, 'Missing on-screen View button')
  await page.screenshot({ path: 'captures/map-mini.png' })

  // 1b. Verify the REAL rendered small-map screen position across all 10 places (marker getBoundingClientRect + DOMMatrix)
  let maxMiniRectErrPx = 0
  let maxMiniMatrixErrPx = 0
  for (const spot of TEN_PLACES) {
    const placed = await placeNear(page, spot.x, spot.z, spot.h)
    assert(placed, `Could not place player near ${spot.name} (${spot.x}, ${spot.z})`)
    const miniSample = await page.evaluate(() => {
      const m = window.__SUNDAY__.features.map
      const miniRect = document.querySelector('#minimap').getBoundingClientRect()
      const planeEl = document.querySelector('#minimap-plane')
      const worldEl = document.querySelector('#map-world')
      const meRect = document.querySelector('#map-me-point').getBoundingClientRect()
      const circleRect = document.querySelector('#map-circle-point').getBoundingClientRect()
      const northRect = document.querySelector('#map-north').getBoundingClientRect()
      const miniCx = miniRect.left + miniRect.width * 0.5
      const miniCy = miniRect.top + miniRect.height * 0.5
      const meCx = meRect.left + meRect.width * 0.5
      const meCy = meRect.top + meRect.height * 0.5
      const circleCx = circleRect.left + circleRect.width * 0.5
      const circleCy = circleRect.top + circleRect.height * 0.5
      const northCx = northRect.left + northRect.width * 0.5
      const northCy = northRect.top + northRect.height * 0.5
      const mat = new DOMMatrix(getComputedStyle(worldEl).transform)
      const mapped = mat.transformPoint(new DOMPoint(m.player.cx, m.player.cy))
      const rectErrPx = Math.hypot(meCx - miniCx, meCy - miniCy)
      const matrixErrPx = Math.hypot(mapped.x - planeEl.clientWidth * 0.5, mapped.y - planeEl.clientHeight * 0.5)
      const dx = (0 - m.player.x) * m.scale, dz = (0 - m.player.z) * m.scale
      const ch = Math.cos(m.player.heading), sh = Math.sin(m.player.heading)
      const expectedCircleX = m.zoom * (ch * dx + sh * dz)
      return {
        rectErrPx,
        matrixErrPx,
        circleOffset: [circleCx - miniCx, circleCy - miniCy],
        expectedCircleX,
        northOffset: [northCx - miniCx, northCy - miniCy],
        miniR: miniRect.width * 0.5,
        draws: m.draws,
      }
    })
    maxMiniRectErrPx = Math.max(maxMiniRectErrPx, miniSample.rectErrPx)
    maxMiniMatrixErrPx = Math.max(maxMiniMatrixErrPx, miniSample.matrixErrPx)
    assert(miniSample.rectErrPx < 2.0, `${spot.name}: minimap player point off centre by ${miniSample.rectErrPx.toFixed(2)} px (>= 2 px)`)
    assert(miniSample.matrixErrPx < 1.0, `${spot.name}: minimap DOMMatrix off centre by ${miniSample.matrixErrPx.toFixed(2)} px (>= 1 px)`)
    assert.equal(miniSample.draws, 1, 'Canvas redrew during minimap position test')
    if (spot.name === 'Circle North') {
      // Standing north of Caltex Circle facing south: circle centre must lie straight ahead (above centre), North at bottom of ring.
      assert(miniSample.circleOffset[1] < -20 && Math.abs(miniSample.circleOffset[0] - miniSample.expectedCircleX) < 4,
        'Circle North facing south should show Caltex Circle straight ahead on minimap: ' + JSON.stringify(miniSample))
      assert(Math.abs(miniSample.northOffset[0]) < 4 && Math.abs(miniSample.northOffset[1] - miniSample.miniR) < 4,
        'North mark not riding on bottom of minimap ring when facing south: ' + JSON.stringify(miniSample))
    }
  }
  await placeNear(page, 0, -17.4, 180)
  await page.waitForTimeout(120)

  // 2. Compare 10 real places against both data coordinates and rendered big-map screen pixels (< 1 m error)
  const mutedBefore = await page.evaluate(() => localStorage.getItem('average-sunday.muted'))
  await page.keyboard.press('m')
  await page.waitForTimeout(150)
  const bigState = await page.evaluate(() => {
    const card = document.querySelector('#map-big-card')?.getBoundingClientRect()
    return {
      open: window.__SUNDAY__.features.map.open,
      visible: !document.querySelector('#map-big').hidden,
      held: window.__SUNDAY__.game.input.holds.has('map'),
      labels: document.querySelectorAll('#map-labels .map-lbl').length,
      muted: localStorage.getItem('average-sunday.muted'),
      cardH: card?.height ?? 0,
      winH: innerHeight,
    }
  })
  assert(bigState.open && bigState.visible && bigState.held, 'M did not open big map ' + JSON.stringify(bigState))
  assert(bigState.cardH >= bigState.winH * 0.80, 'Big map should use most of window height: ' + JSON.stringify(bigState))
  assert(bigState.labels >= 12, 'Big map missing place/road labels: ' + bigState.labels)
  assert.equal(bigState.muted, mutedBefore, 'Pressing M must not mute audio')
  await page.screenshot({ path: 'captures/map-big.png' })

  let maxError = 0
  const roadChecks = {}
  for (const spot of TEN_PLACES) {
    const placed = await placeNear(page, spot.x, spot.z, spot.h)
    assert(placed, `Could not place player near ${spot.name} (${spot.x}, ${spot.z})`)
    const sample = await page.evaluate(() => {
      const s = window.__SUNDAY__, m = s.features.map
      const cRect = document.querySelector('#map-canvas').getBoundingClientRect()
      const pRect = document.querySelector('#map-me-big').getBoundingClientRect()
      const pxPerM = cRect.width / (m.canvasSize / m.scale)
      const cx = cRect.left + cRect.width * 0.5
      const cy = cRect.top + cRect.height * 0.5
      const px = pRect.left + pRect.width * 0.5
      const py = pRect.top + pRect.height * 0.5
      const mapWorldX = (px - cx) / pxPerM
      const mapWorldZ = (py - cy) / pxPerM
      const dataWorldX = (m.player.cx - m.origin[0]) / m.scale
      const dataWorldZ = (m.player.cy - m.origin[1]) / m.scale
      return {
        real: [s.position[0], s.position[2]],
        rendered: [mapWorldX, mapWorldZ],
        data: [dataWorldX, dataWorldZ],
        road: m.road,
        place: m.place,
        draws: m.draws,
      }
    })
    const domErr = Math.hypot(sample.rendered[0] - sample.real[0], sample.rendered[1] - sample.real[1])
    const dataErr = Math.hypot(sample.data[0] - sample.real[0], sample.data[1] - sample.real[1])
    maxError = Math.max(maxError, domErr, dataErr)
    assert(domErr < 1.0, `${spot.name}: rendered map error ${domErr.toFixed(3)} m (>= 1 m)`)
    assert(dataErr < 0.1, `${spot.name}: data map error ${dataErr.toFixed(3)} m`)
    assert.equal(sample.draws, 1, 'Canvas redrew during position test')
    roadChecks[spot.name] = { road: sample.road, place: sample.place }
  }
  assert(roadChecks['Circle North'].road.includes('Caltex Circle (Gandhi Circle)'), 'Circle road name wrong: ' + JSON.stringify(roadChecks['Circle North']))
  assert(roadChecks['NH 66 North'].road.includes('NH 66') && roadChecks['NH 66 North'].road.includes('Kasargod-Kannur-Calicut Highway'), 'NH 66 north name wrong: ' + JSON.stringify(roadChecks['NH 66 North']))
  assert(roadChecks['NH 66 South'].road.includes('NH 66') && roadChecks['NH 66 South'].road.includes('Kannur-Calicut-Valanchery Highway'), 'NH 66 south name wrong: ' + JSON.stringify(roadChecks['NH 66 South']))
  assert.equal(roadChecks['NW Approach'].road, '', 'Unnamed OSM road must stay nameless: ' + JSON.stringify(roadChecks['NW Approach']))

  // Close big map with Escape, test button open/close
  await page.keyboard.press('Escape')
  await page.waitForTimeout(100)
  assert.equal((await read(page)).features.map.open, false, 'Escape did not close big map')
  await page.locator('#map-expand').click()
  await page.waitForTimeout(100)
  assert.equal((await read(page)).features.map.open, true, 'Map button did not open big map')
  await page.locator('#map-big-controls .close').click()
  await page.waitForTimeout(100)
  assert.equal((await read(page)).features.map.open, false, 'Close button did not close big map')
  assert.equal((await read(page)).features.map.draws, 1, 'Canvas redrew when toggling big map')

  // 3. First-person on foot: smooth V transition, own body looking down without inside-of-head, step bob, wall safety, localStorage
  await placeNear(page, 0, -17.4, 180)
  await page.waitForTimeout(150)
  assert.equal(await page.evaluate(() => window.__SUNDAY__.game.player.through), 0, 'Foot should start in third person')
  await page.keyboard.press('v')
  await viewAt('player', 'between')
  await viewAt('player', 1)
  const fp = await page.evaluate(() => {
    const { player, person, view } = window.__SUNDAY__.game
    const meshes = []
    person.root.traverse(o => { if (o.isSkinnedMesh) meshes.push({ mask: o.layers.mask, visible: o.visible, tris: (o.geometry.index?.count ?? 0) / 3 }) })
    return {
      through: player.through,
      rootVisible: person.root.visible,
      clear: view.clear(),
      saved: localStorage.getItem('sunday-view-foot'),
      meshes,
    }
  })
  assert.equal(fp.through, 1, 'Foot did not reach first person')
  assert(fp.rootVisible, 'person.root must stay visible in first person on foot')
  assert(fp.clear, 'Camera not clear in first person on foot')
  assert.equal(fp.saved, '1', 'Foot view choice not saved in localStorage')
  // Whole body meshes must be on SHADOW_ONLY (mask 4), limb-only mesh visible on layer 0 (mask 1) -> body visible without inside of head
  assert(fp.meshes.some(m => m.mask === 1 && m.visible && m.tris > 0), 'Limb mesh not visible in first person ' + JSON.stringify(fp.meshes))
  assert(fp.meshes.every(m => m.mask !== 1 || m.tris < Math.max(...fp.meshes.map(x => x.tris))), 'Full head/body mesh still on camera layer ' + JSON.stringify(fp.meshes))
  await page.screenshot({ path: 'captures/fp-foot.png' })

  // Look straight down at own body and walk to verify steps in the view and wall clearance
  await page.evaluate(() => { window.__SUNDAY__.game.input.look.pitch = 1.15 })
  await page.waitForTimeout(120)
  await page.screenshot({ path: 'captures/fp-foot-down.png' })
  await page.keyboard.down('w')
  let blind = 0
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(40)
    if (!await page.evaluate(() => window.__SUNDAY__.game.view.clear())) blind++
  }
  await page.keyboard.up('w')
  assert.equal(blind, 0, `First-person camera clipped a wall ${blind} times`)

  // Measure step bob directly from camera eyeY while walking forward in first person
  await placeNear(page, 0, -17.4, 90)
  await page.evaluate(() => { window.__SUNDAY__.game.input.look.pitch = 0.08 })
  await page.keyboard.down('w')
  const bobRange = await page.evaluate(async () => {
    let lo = Infinity, hi = -Infinity
    const start = performance.now()
    while (performance.now() - start < 900) {
      await new Promise(r => requestAnimationFrame(r))
      const y = window.__SUNDAY__.features.map.player.eyeY
      if (y < lo) lo = y
      if (y > hi) hi = y
    }
    return { lo, hi, span: hi - lo }
  })
  await page.keyboard.up('w')
  assert(bobRange.span > 0.01, 'No step motion observed in first-person camera ' + JSON.stringify(bobRange))

  // Walk straight into the central island wall in first person and verify never inside wall
  await placeNear(page, 0, -11.5, 180)
  await page.keyboard.down('w')
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(50)
    assert(await page.evaluate(() => window.__SUNDAY__.game.view.clear()), 'First-person camera penetrated island wall')
  }
  await page.keyboard.up('w')

  // Reload to verify localStorage remembers first-person on foot
  await page.reload()
  await page.waitForFunction(() => window.__SUNDAY__?.ready)
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(() => window.__SUNDAY__.game.player.through), 1, 'Reload did not remember first-person on foot')

  // Switch back to third person using the on-screen button
  await page.locator('#settings-btn').click()
  await page.locator('#settings [data-view=third]').click()
  await page.keyboard.press('Escape')
  await viewAt('player', 0)
  assert.equal(await page.evaluate(() => window.__SUNDAY__.game.player.through), 0, 'View button did not switch foot back to third person')
  assert.equal(await page.evaluate(() => localStorage.getItem('sunday-view-foot')), '0', 'Foot third-person choice not saved')

  // 4. Scooter view toggle (button + V + localStorage) & speed-based minimap zoom
  const mounted = await page.evaluate(() => {
    const { x, z } = window.__SUNDAY__.game.ride.scooters[0]
    for (let a = 0; a < 6.3; a += 0.3) if (window.__SUNDAY__.place(x + Math.sin(a) * 1.35, z + Math.cos(a) * 1.35)) return true
    return false
  })
  assert(mounted, 'Could not place beside free scooter 0')
  await page.waitForTimeout(200)
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.__SUNDAY__.phase === 'riding', null, { timeout: 4000 })
  await viewAt('ride', 1)
  const rideStart = await page.evaluate(() => ({ through: window.__SUNDAY__.game.ride.through, zoom: window.__SUNDAY__.features.map.zoom }))
  assert.equal(rideStart.through, 1, 'Scooter did not start in first person')

  // Accelerate and verify minimap zooms out with speed
  await page.keyboard.down('w')
  let zoomFast = { zoom: rideStart.zoom, speed: 0 }
  const rideT = Date.now()
  while (Date.now() - rideT < 14000) {
    await page.waitForTimeout(100)
    zoomFast = await page.evaluate(() => ({ zoom: window.__SUNDAY__.features.map.zoom, speed: window.__SUNDAY__.speed }))
    if (zoomFast.speed > 5.5 && zoomFast.zoom < rideStart.zoom - 0.04) break
  }
  await page.keyboard.up('w')
  assert(zoomFast.speed > 4 && zoomFast.zoom < rideStart.zoom - 0.03, 'Minimap did not zoom out with speed ' + JSON.stringify({ rideStart, zoomFast }))

  // Button toggles scooter view to third person, V toggles back to first person
  await page.locator('#settings-btn').click()
  await page.locator('#settings [data-view=third]').click()
  await page.keyboard.press('Escape')
  await viewAt('ride', 0)
  assert.equal(await page.evaluate(() => window.__SUNDAY__.game.ride.through), 0, 'View button did not switch scooter to third person')
  assert.equal(await page.evaluate(() => localStorage.getItem('sunday-view-ride')), '0', 'Scooter third-person not saved')
  await page.keyboard.press('v')
  await viewAt('ride', 1)
  assert.equal(await page.evaluate(() => window.__SUNDAY__.game.ride.through), 1, 'V did not switch scooter back to first person')
  assert.equal(await page.evaluate(() => localStorage.getItem('sunday-view-ride')), '1', 'Scooter first-person not saved')
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.__SUNDAY__.phase === 'foot', null, { timeout: 8000 })

  // 5. Verify online panel no longer binds V to microphone
  await page.locator('#company').click()
  await page.waitForTimeout(100)
  const micText = await page.locator('#nearby button').first().textContent()
  assert(!micText?.includes('· V'), 'Online mic button still mentions V: ' + micText)
  await page.keyboard.press('Escape')

  console.log({
    places: TEN_PLACES.length,
    maxMiniRectErrPx: Number(maxMiniRectErrPx.toFixed(2)),
    maxMiniMatrixErrPx: Number(maxMiniMatrixErrPx.toFixed(2)),
    maxMapErrorM: Number(maxError.toFixed(3)),
    canvasDraws: (await read(page)).features.map.draws,
    pois: init.pois,
    labels: bigState.labels,
    zoomIdle: rideStart.zoom,
    zoomFast: zoomFast.zoom,
    seconds: Math.round((Date.now() - t0) / 1000),
  })
})
