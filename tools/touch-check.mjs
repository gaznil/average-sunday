import assert from 'node:assert/strict'
import { run, read } from './browser.mjs'

// Phone touch controls & quality steps check: desktop hidden, then portrait and landscape touch (walk, look, ride, get off, buttons, quality).
const wrapDeg = (a) => ((a + 540) % 360) - 180

async function checkLayout(page, label, driving = false) {
  const layout = await page.evaluate((driving) => {
    const rect = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
    }
    const btns = driving ? ['ride', 'horn', 'view', 'brake'] : ['ride', 'horn', 'view', 'talk', 'push']
    return {
      vw: innerWidth,
      vh: innerHeight,
      stick: rect('#touch-stick'),
      leftPad: rect('#touch-pad-left'),
      actions: rect('#touch-actions'),
      quality: rect('#settings-btn'),
      minimap: rect('#minimap'),
      mapHud: rect('#map-hud'),
      mapNorth: rect('#map-north'),
      barRight: rect('#bar > .right'),
      buttons: btns.map((a) => ({ action: a, rect: rect(`#touch-actions [data-action="${a}"]`) })),
    }
  }, driving)
  const inside = (r, name, minSize = 40) => {
    assert(r && r.width >= minSize && r.height >= minSize, `${label}: missing/tiny ${name}: ${JSON.stringify(r)}`)
    assert(r.left >= 0 && r.top >= 0 && r.right <= layout.vw + 1 && r.bottom <= layout.vh + 1,
      `${label}: ${name} outside viewport ${layout.vw}x${layout.vh}: ${JSON.stringify(r)}`)
  }
  const noOverlap = (a, b, nameA, nameB) => {
    if (!a || !b) return
    const overlap = a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom
    assert(!overlap, `${label}: ${nameA} and ${nameB} overlap: ${JSON.stringify({ [nameA]: a, [nameB]: b })}`)
  }
  inside(layout.stick, 'stick')
  inside(layout.actions, 'actions')
  inside(layout.quality, 'settings')
  inside(layout.minimap, 'minimap')
  inside(layout.mapNorth, 'map-north', 14)
  for (const b of layout.buttons) inside(b.rect, `button ${b.action}`)
  // Stick, minimap, map HUD, action cluster, and settings must not overlap.
  noOverlap(layout.stick, layout.actions, 'stick', 'actions')
  noOverlap(layout.minimap, layout.stick, 'minimap', 'stick')
  noOverlap(layout.minimap, layout.leftPad, 'minimap', 'touch-pad-left')
  noOverlap(layout.minimap, layout.actions, 'minimap', 'actions')
  noOverlap(layout.minimap, layout.quality, 'minimap', 'settings')
  noOverlap(layout.mapHud, layout.stick, 'map-hud', 'stick')
  noOverlap(layout.mapHud, layout.actions, 'map-hud', 'actions')
  noOverlap(layout.mapHud, layout.quality, 'map-hud', 'settings')
}

async function checkDrivingPedalsLayout(page, label, width, height) {
  const driveSelectors = ['#map-hud', '#minimap', '#touch-steer', '#touch-pedals', '#touch-actions', '#settings-btn']
  const boxes = await page.evaluate((sels) => {
    const out = sels.map((s) => {
      const el = document.querySelector(s)
      const r = el?.getBoundingClientRect()
      return { s, r: r ? [r.left, r.top, r.right, r.bottom] : null }
    })
    const meter = document.querySelector('#meter')
    if (meter && !meter.classList.contains('off')) {
      const r = meter.getBoundingClientRect()
      out.push({ s: '#meter', r: [r.left, r.top, r.right, r.bottom] })
    }
    return out
  }, driveSelectors)
  for (const [i, a] of boxes.entries()) {
    assert(a.r && a.r[2] > a.r[0] && a.r[3] > a.r[1], `${label}: missing ${a.s}`)
    assert(a.r[0] >= 0 && a.r[1] >= 0 && a.r[2] <= width + 1 && a.r[3] <= height + 1,
      `${label}: ${a.s} outside the screen ${JSON.stringify(a)}`)
    for (const b of boxes.slice(i + 1)) {
      if ((a.s === '#map-hud' && b.s === '#minimap') || (a.s === '#minimap' && b.s === '#map-hud')) continue
      assert(a.r[2] <= b.r[0] || b.r[2] <= a.r[0] || a.r[3] <= b.r[1] || b.r[3] <= a.r[1],
        `${label}: ${a.s} lies on ${b.s} ${JSON.stringify([a, b])}`)
    }
  }
  const round = await page.evaluate(() => [...document.querySelectorAll('#touch-actions button')].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return [b.dataset.action, r.left, r.top, r.right, r.bottom] }))
  assert.equal(round.length, 4, `${label}: ${round.length} round buttons while driving`)
  for (const [i, a] of round.entries()) for (const b of round.slice(i + 1))
    assert(a[3] <= b[1] || b[3] <= a[1] || a[4] <= b[2] || b[4] <= a[2], `${label}: ${a[0]} lies on ${b[0]} while driving`)
}

async function touchDrag(page, cdp, x0, y0, x1, y1, steps = 8, holdMs = 0) {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(x0), y: Math.round(y0), id: 1 }],
  })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: Math.round(x0 + (x1 - x0) * t), y: Math.round(y0 + (y1 - y0) * t), id: 1 }],
    })
    await page.waitForTimeout(24)
  }
  if (holdMs > 0) await page.waitForTimeout(holdMs)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
}

async function centerOf(page, selector) {
  const r = await page.locator(selector).boundingBox()
  assert(r, `Missing element ${selector}`)
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, width: r.width, height: r.height }
}

async function testOrientation(page, cdp, name, width, height, scooterIndex) {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(300)
  const initial = await read(page)
  const wantOrient = width >= height ? 'landscape' : 'portrait'
  assert.equal(initial.features?.touch?.active, true, `${name}: touch UI not active`)
  assert.equal(initial.features?.touch?.orientation, wantOrient, `${name}: wrong orientation`)
  await checkLayout(page, name)

  // 1. Place on open road and walk with left thumb stick.
  const placedWalk = await page.evaluate(() => {
    const s = window.__SUNDAY__
    return s.place(0, -17.4, 180) || s.place(0, -18.2, 180) || s.place(6, -16.8, 180)
  })
  assert(placedWalk, `${name}: could not place walker`)
  await page.waitForTimeout(150)
  const beforeWalk = await read(page)
  const stick = await centerOf(page, '#touch-stick')
  await touchDrag(page, cdp, stick.x, stick.y, stick.x, stick.y - 46, 6, 650)
  await page.waitForTimeout(120)
  const afterWalk = await read(page)
  const walked = Math.hypot(afterWalk.position[0] - beforeWalk.position[0], afterWalk.position[2] - beforeWalk.position[2])
  assert(walked > 0.7, `${name}: left thumb stick did not walk (moved ${walked.toFixed(2)} m)`)
  assert.equal(afterWalk.features.touch.stick.forward, 0, `${name}: stick forward did not reset`)
  assert.equal(afterWalk.features.touch.stick.right, 0, `${name}: stick right did not reset`)

  // 2. Look around with right thumb drag.
  const beforeLook = await page.evaluate(() => ({
    heading: window.__SUNDAY__.heading,
    pitch: window.__SUNDAY__.game.input.look.pitch,
  }))
  await touchDrag(page, cdp, width * 0.68, height * 0.42, width * 0.44, height * 0.34, 8, 0)
  await page.waitForTimeout(100)
  const afterLook = await page.evaluate(() => ({
    heading: window.__SUNDAY__.heading,
    pitch: window.__SUNDAY__.game.input.look.pitch,
  }))
  const turned = Math.abs(wrapDeg(afterLook.heading - beforeLook.heading))
  const pitched = Math.abs(afterLook.pitch - beforeLook.pitch)
  assert(turned > 10, `${name}: right thumb drag did not turn heading (${turned.toFixed(1)} deg)`)
  assert(pitched > 0.03, `${name}: right thumb drag did not change pitch (${pitched.toFixed(3)} rad)`)

  // 3. Place beside a scooter, tap Ride, drive with stick, tap Horn & View, tap Off.
  const placedRide = await page.evaluate((idx) => {
    const s = window.__SUNDAY__
    const bikes = s.game.ride.scooters
    for (const k of [idx, 0, 1, 2]) {
      const b = bikes[k % bikes.length]
      for (let a = 0; a < 6.3; a += 0.3) {
        if (s.place(b.x + Math.sin(a) * 1.35, b.z + Math.cos(a) * 1.35)) return true
      }
    }
    return false
  }, scooterIndex)
  assert(placedRide, `${name}: could not place player beside a scooter`)
  await page.waitForTimeout(200)
  assert((await read(page)).offer?.ready, `${name}: scooter offer not ready`)

  const rideBtn = await centerOf(page, '#touch-actions [data-action="ride"]')
  await page.touchscreen.tap(rideBtn.x, rideBtn.y)
  await page.waitForFunction(() => window.__SUNDAY__.phase === 'riding', null, { timeout: 4000 })
  await page.waitForTimeout(450)
  const rideLabel = await page.locator('#touch-actions [data-action="ride"] span').textContent()
  assert.equal(rideLabel, 'Get off', `${name}: ride button did not switch to Get off`)

  // Arrows and pedals: the usual way to drive. Gas goes, the right arrow turns right, brake stops.
  await page.waitForFunction(() => document.body.classList.contains('touch-pedals'))
  await page.evaluate(() => {
    const s = window.__SUNDAY__.game.ride.mine
    if (!s) return
    Object.assign(s, { x: 0, y: 0, z: -18.5, yaw: Math.PI, v: 0, steer: 0, lean: 0, pitch: 0 })
    s.body.setTranslation({ x: s.x, y: s.y + 0.8, z: s.z })
    s.body.setRotation({ x: 0, y: Math.sin(s.yaw / 2), z: 0, w: Math.cos(s.yaw / 2) })
  })
  await page.waitForTimeout(120)
  await checkDrivingPedalsLayout(page, name, width, height)
  const gas = await centerOf(page, '[data-pedal=gas]'), brakes = await centerOf(page, '[data-pedal=brake]'), steer = await centerOf(page, '#touch-steer')
  const finger = (x, y, id) => ({ x: Math.round(x), y: Math.round(y), id })
  const before = await read(page), yaw = () => page.evaluate(() => window.__SUNDAY__.game.ride.mine.yaw), from = await yaw()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger(gas.x, gas.y, 1)] })
  await page.waitForTimeout(700)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [finger(gas.x, gas.y, 1), finger(steer.x + steer.width / 4, steer.y, 2)] })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `captures/touch-pedals-${name}.png` })
  const held = await page.evaluate(() => ({ ...window.__SUNDAY__.game.input.stick })), turnedBy = (await yaw()) - from
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  assert.deepEqual([held.forward, held.right], [1, 1], `${name}: gas and right arrow not both pressed`)
  assert(Math.atan2(Math.sin(turnedBy), Math.cos(turnedBy)) < -.05, `${name}: the right arrow did not turn right (${turnedBy})`)
  assert(Math.hypot((await read(page)).position[0] - before.position[0], (await read(page)).position[2] - before.position[2]) > .8, `${name}: gas did not go`)
  await touchDrag(page, cdp, brakes.x, brakes.y, brakes.x, brakes.y, 1, 900)
  assert.equal((await read(page)).features.touch.stick.forward, 0, `${name}: pedal stayed down`)
  await page.evaluate(() => document.querySelector('[data-driving=stick]').click())
  await page.waitForFunction(() => !document.body.classList.contains('touch-pedals'))

  // Drive scooter forward with thumb stick (reset to clear open road so pedals turn doesn't face a kerb/wall).
  await page.evaluate(() => {
    const s = window.__SUNDAY__.game.ride.mine
    if (!s) return
    Object.assign(s, { x: 0, y: 0, z: -18.5, yaw: Math.PI, v: 0, steer: 0, lean: 0, pitch: 0 })
    s.body.setTranslation({ x: s.x, y: s.y + 0.8, z: s.z })
    s.body.setRotation({ x: 0, y: Math.sin(s.yaw / 2), z: 0, w: Math.cos(s.yaw / 2) })
  })
  await page.waitForTimeout(120)
  const beforeDrive = await read(page)
  const stickRide = await centerOf(page, '#touch-stick')
  await touchDrag(page, cdp, stickRide.x, stickRide.y, stickRide.x + 8, stickRide.y - 46, 6, 850)
  const afterDrive = await read(page)
  const stickDiag = await page.evaluate(() => ({ held: window.__SUNDAY__.game.ride.held, note: window.__SUNDAY__.game.ride.note }))
  const rode = Math.hypot(afterDrive.position[0] - beforeDrive.position[0], afterDrive.position[2] - beforeDrive.position[2])
  assert(rode > 1.2, `${name}: scooter did not move with thumb stick (${rode.toFixed(2)} m, ${JSON.stringify(stickDiag)})`)

  // Tap Horn and View while riding.
  const hornBtn = await centerOf(page, '#touch-actions [data-action="horn"]')
  const hornSeen = await page.evaluate(() => {
    window.__HORN_OK = false
    const onKey = (e) => { if (e.code === 'KeyH') { window.__HORN_OK = true; window.removeEventListener('keydown', onKey) } }
    window.addEventListener('keydown', onKey)
    return true
  })
  assert(hornSeen)
  await page.touchscreen.tap(hornBtn.x, hornBtn.y)
  assert.equal(await page.evaluate(() => window.__HORN_OK), true, `${name}: Horn button did not dispatch KeyH`)

  const throughBefore = await page.evaluate(() => window.__SUNDAY__.game.ride.through)
  const viewBtn = await centerOf(page, '#touch-actions [data-action="view"]')
  await page.touchscreen.tap(viewBtn.x, viewBtn.y)
  await page.waitForTimeout(650)
  const throughAfter = await page.evaluate(() => window.__SUNDAY__.game.ride.through)
  assert(Math.abs(throughAfter - throughBefore) > 0.5, `${name}: View button did not switch camera (${throughBefore} -> ${throughAfter})`)
  await page.screenshot({ path: `captures/touch-${name}.png` })
  await page.touchscreen.tap(viewBtn.x, viewBtn.y)
  await page.waitForTimeout(550)

  // Get off with touch button.
  await page.evaluate(() => document.querySelector('[data-driving=pedals]').click())
  await page.waitForFunction(() => document.body.classList.contains('touch-pedals'))
  await page.waitForTimeout(120)
  const off = await centerOf(page, '#touch-actions [data-action="ride"]')
  rideBtn.x = off.x; rideBtn.y = off.y
  await page.touchscreen.tap(rideBtn.x, rideBtn.y)
  await page.waitForFunction(() => window.__SUNDAY__.phase === 'foot', null, { timeout: 15000 })
  await page.waitForTimeout(200)
  const landed = await read(page)
  assert(landed.position.every(Number.isFinite) && landed.position[1] > -0.05 && landed.position[1] < 0.35,
    `${name}: invalid ground height after getting off: ${landed.position}`)

  // Talk (KeyF) and Push (KeyG) dispatch their keyboard events.
  await page.evaluate(() => {
    window.__KEYS_SEEN = []
    window.__KEY_REC = (e) => window.__KEYS_SEEN.push(e.code)
    window.addEventListener('keydown', window.__KEY_REC)
  })
  const talkBtn = await centerOf(page, '#touch-actions [data-action="talk"]')
  const pushBtn = await centerOf(page, '#touch-actions [data-action="push"]')
  await page.touchscreen.tap(talkBtn.x, talkBtn.y)
  await page.touchscreen.tap(pushBtn.x, pushBtn.y)
  const seenKeys = await page.evaluate(() => {
    window.removeEventListener('keydown', window.__KEY_REC)
    return window.__KEYS_SEEN
  })
  assert(seenKeys.includes('KeyF'), `${name}: Talk button did not dispatch KeyF`)
  assert(seenKeys.includes('KeyG'), `${name}: Push button did not dispatch KeyG`)

  // The large map: open with a finger, two fingers apart make it larger, one finger moves it.
  const small = await centerOf(page, '#minimap')
  await page.touchscreen.tap(small.x, small.y)
  await page.locator('#map-big').waitFor({ state: 'visible' })
  const chart = async () => (await read(page)).features.map.big, opened = await chart(), cx = width / 2, cy = height / 2
  await page.waitForTimeout(350)
  await page.screenshot({ path: `captures/touch-map-${name}.png` })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger(cx - 30, cy, 1), finger(cx + 30, cy, 2)] })
  for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [finger(cx - 30 - i * 10, cy, 1), finger(cx + 30 + i * 10, cy, 2)] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const larger = await chart()
  assert(larger.zoom > opened.zoom * 1.7, `${name}: two fingers did not make the map larger ${JSON.stringify([opened, larger])}`)
  await touchDrag(page, cdp, cx, cy, cx + 90, cy + 40, 5)
  const aside = await chart()
  assert(aside.x < larger.x - 3 && aside.z < larger.z - 1, `${name}: one finger did not move the map`)
  await page.locator('#map-big [data-act=close]').tap()
  await page.locator('#map-big').waitFor({ state: 'hidden' })

  console.log(`${name} (${width}x${height}): walked ${walked.toFixed(2)}m, turned ${turned.toFixed(0)}deg, rode ${rode.toFixed(2)}m, off ok`)
}

async function testNarrowLandscape(page, name, width, height, scooterIndex) {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(300)
  const initial = await read(page)
  assert.equal(initial.features?.touch?.active, true, `${name}: touch UI not active`)
  assert.equal(initial.features?.touch?.orientation, 'landscape', `${name}: wrong orientation`)
  await checkLayout(page, `${name}-foot`)
  if (name === 'se-bar') await page.screenshot({ path: 'captures/touch-foot-se-bar.png' })

  const placedRide = await page.evaluate((idx) => {
    const s = window.__SUNDAY__
    const bikes = s.game.ride.scooters
    for (const k of [idx, 0, 1, 2]) {
      const b = bikes[k % bikes.length]
      for (let a = 0; a < 6.3; a += 0.3) {
        if (s.place(b.x + Math.sin(a) * 1.35, b.z + Math.cos(a) * 1.35)) return true
      }
    }
    return false
  }, scooterIndex)
  assert(placedRide, `${name}: could not place player beside a scooter`)
  await page.waitForTimeout(200)
  assert((await read(page)).offer?.ready, `${name}: scooter offer not ready`)

  const rideBtn = await centerOf(page, '#touch-actions [data-action="ride"]')
  await page.touchscreen.tap(rideBtn.x, rideBtn.y)
  await page.waitForFunction(() => window.__SUNDAY__.phase === 'riding', null, { timeout: 4000 })
  await page.waitForTimeout(450)
  await page.waitForFunction(() => document.body.classList.contains('touch-pedals'))
  await checkDrivingPedalsLayout(page, `${name}-pedals`, width, height)
  await page.screenshot({ path: `captures/touch-pedals-${name}.png` })

  await page.evaluate(() => document.querySelector('[data-driving=stick]').click())
  await page.waitForFunction(() => !document.body.classList.contains('touch-pedals'))
  await checkLayout(page, `${name}-stick`, true)

  await page.evaluate(() => document.querySelector('[data-driving=pedals]').click())
  await page.waitForFunction(() => document.body.classList.contains('touch-pedals'))
  const off = await centerOf(page, '#touch-actions [data-action="ride"]')
  await page.touchscreen.tap(off.x, off.y)
  await page.waitForFunction(() => window.__SUNDAY__.phase === 'foot', null, { timeout: 8000 })
  await page.waitForTimeout(200)
  console.log(`${name} (${width}x${height}): foot + pedals + stick layout ok`)
}

async function testQualitySteps(page) {
  await page.evaluate(() => { window.__NO_RELOAD = 42 })
  const pick = async (value) => {
    const btn = await centerOf(page, '#settings-btn')
    await page.touchscreen.tap(btn.x, btn.y)
    await page.locator(`#settings [data-quality="${value}"]`).waitFor({ state: 'visible' })
    const item = await centerOf(page, `#settings [data-quality="${value}"]`)
    await page.touchscreen.tap(item.x, item.y)
    const back = await centerOf(page, '#settings .back')
    await page.touchscreen.tap(back.x, back.y)
    await page.waitForTimeout(250)
    return page.evaluate(() => {
      const s = window.__SUNDAY__
      const scene = s.game.person.root.parent
      const sun = scene?.children.find((o) => o.isDirectionalLight)
      const peopleGroup = scene?.getObjectByName('Junction people')
      const visibleMeshes = peopleGroup ? peopleGroup.children.filter((c) => c.visible && c.name !== 'Pedestrian contacts').length : 0
      return {
        token: window.__NO_RELOAD,
        touch: s.features.touch,
        resolution: s.resolution,
        blur: s.game.motion.blur,
        shadowSize: sun ? sun.shadow.mapSize.x : 0,
        shadowHalf: sun ? sun.shadow.camera.right : 0,
        visibleMeshes,
      }
    })
  }

  const high = await pick('high')
  const medium = await pick('medium')
  const low = await pick('low')
  const auto = await pick('auto')

  for (const [label, snap] of [['high', high], ['medium', medium], ['low', low], ['auto', auto]]) {
    assert.equal(snap.token, 42, `Page reloaded when switching quality to ${label}`)
  }
  assert.equal(high.touch.quality, 'high')
  assert.equal(medium.touch.quality, 'medium')
  assert.equal(low.touch.quality, 'low')
  assert.equal(auto.touch.mode, 'auto')

  assert(high.resolution[0] > medium.resolution[0] && medium.resolution[0] > low.resolution[0],
    `Picture size did not step down: ${high.resolution[0]} -> ${medium.resolution[0]} -> ${low.resolution[0]}`)
  assert.equal(high.shadowSize, 2048); assert.equal(high.shadowHalf, 38)
  assert.equal(medium.shadowSize, 1024); assert.equal(medium.shadowHalf, 28)
  assert.equal(low.shadowSize, 512); assert.equal(low.shadowHalf, 18)
  assert.equal(high.touch.spec.mirror, true)
  assert.equal(medium.touch.spec.mirror, false)
  assert.equal(low.touch.spec.mirror, false)
  assert.equal(low.touch.spec.blur, false)
  assert.equal(low.blur, 0, 'Motion blur stayed non-zero on low quality')
  assert(medium.visibleMeshes <= 14, `Medium quality drew too many people: ${medium.visibleMeshes}`)
  assert(low.visibleMeshes <= 7, `Low quality drew too many people: ${low.visibleMeshes}`)

  console.log('quality steps:', {
    high: `${high.resolution.join('x')} sh${high.shadowSize}/${high.shadowHalf}m ppl<=${high.touch.spec.people}`,
    medium: `${medium.resolution.join('x')} sh${medium.shadowSize}/${medium.shadowHalf}m ppl<=${medium.touch.spec.people}`,
    low: `${low.resolution.join('x')} sh${low.shadowSize}/${low.shadowHalf}m ppl<=${low.touch.spec.people}`,
  })
}

await run(async (desktopPage) => {
  // Desktop with fine pointer and no ?touch=1 must keep touch controls hidden.
  const desktop = await read(desktopPage)
  assert.equal(desktop.features?.touch?.active, false, 'Touch controls should stay hidden on desktop')
  const hidden = await desktopPage.locator('#touch-ui').isHidden()
  assert.equal(hidden, true, '#touch-ui must be hidden on desktop')

  // Pause desktop rendering while testing the phone context on the shared GPU.
  const browser = desktopPage.context().browser()
  await desktopPage.goto('about:blank')

  const phoneContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  })
  const phoneErrors = []
  try {
    const phone = await phoneContext.newPage()
    phone.on('pageerror', (e) => phoneErrors.push(e.stack))
    phone.on('console', (m) => { if (m.type() === 'error') phoneErrors.push(m.text()) })

    // Open WITHOUT ?touch=1: coarse pointer alone must show touch controls.
    await phone.goto('http://127.0.0.1:5182/?online=0&rain=1&off=menu')
    await phone.waitForFunction(() => window.__SUNDAY__?.ready || window.__SUNDAY__?.error, null, { timeout: 90000 })
    const readyState = await read(phone)
    assert(!readyState.error, readyState.error)
    await phone.waitForTimeout(800)

    const cdp = await phoneContext.newCDPSession(phone)
    // Held upright, the game asks to turn the phone, and lets everybody play upright who wants to.
    await phone.locator('#turn').waitFor({ state: 'visible' })
    await phone.screenshot({ path: 'captures/touch-turn.png' })
    await phone.setViewportSize({ width: 844, height: 390 })
    await phone.locator('#turn').waitFor({ state: 'hidden' })
    await phone.setViewportSize({ width: 390, height: 844 })
    await phone.locator('#turn button').tap()
    await phone.locator('#turn').waitFor({ state: 'hidden' })
    await testOrientation(phone, cdp, 'portrait', 390, 844, 0)
    // A phone offers only what it can hold: no High, and it starts on Medium (or steps down to Low on battery).
    assert.notEqual((await read(phone)).features.touch.quality, 'high', 'A phone must not start on High')
    assert.deepEqual(await phone.evaluate(() => [...document.querySelectorAll('#settings [data-quality]')].map(b => b.dataset.quality)), ['auto', 'medium', 'low'])
    await testOrientation(phone, cdp, 'landscape', 844, 390, 1)
    await testNarrowLandscape(phone, 'iphone-bar', 844, 315, 1)
    await testNarrowLandscape(phone, 'se-bar', 667, 290, 1)
    // All three steps by finger, as on a tablet with room enough.
    await phone.setViewportSize({ width: 390, height: 844 })
    await phone.goto('http://127.0.0.1:5182/?online=0&rain=1&off=menu&light=0')
    await phone.waitForFunction(() => window.__SUNDAY__?.ready || window.__SUNDAY__?.error, null, { timeout: 60000 })
    await phone.waitForTimeout(800)
    await testQualitySteps(phone)

    assert.equal(phoneErrors.length, 0, phoneErrors.join('\n'))
  } finally {
    await phoneContext.close()
  }
}, { online: '0' })
