// Verification & screenshots for Lane 4 (Start screen and own character): node tools/menu-check.mjs
// Saves captures/menu-loading.png, captures/menu-hero.png, captures/menu-portrait.png, captures/menu-helmet.png, captures/menu-custom.png, captures/menu-mobile.png, captures/menu-play.png.
import assert from 'node:assert/strict'
import {run, read} from './browser.mjs'

const started = Date.now()

await run(async page => {
  // 0. Capture the real loading title sequence (black, large Sunday, diagonal evening light bars, real progress line, dry Kerala humour).
  await page.goto('http://127.0.0.1:5182/?time=evening', {waitUntil: 'domcontentloaded'})
  await page.waitForSelector('#intro:not([hidden])', {timeout: 3000})
  await page.waitForTimeout(260)
  const introInfo = await page.evaluate(() => ({
    visible: !document.getElementById('intro')?.hidden,
    line: document.getElementById('intro-line')?.textContent?.trim() ?? '',
    linesCount: Array.isArray(window.__INTRO_LINES__) ? window.__INTRO_LINES__.length : 0,
  }))
  assert.equal(introInfo.visible, true, 'Loading intro overlay should be visible during startup')
  assert(introInfo.line.length > 5, 'Loading humour line missing')
  assert.equal(introInfo.linesCount, 8, 'Expected 8 Kerala humour lines, got ' + introInfo.linesCount)
  await page.screenshot({path: 'captures/menu-loading.png'})
  await page.waitForFunction(() => window.__SUNDAY__?.ready || window.__SUNDAY__?.error, null, {timeout: 45000})

  // 1. Verify compact <=24-char avatar codec, 12 curated outfits, and headscarf cap-prevention rule.
  const codecReport = await page.evaluate(async () => {
    const m = await import('/src/core/avatar.ts')
    let maxLen = 0
    for (let i = 0; i < 50; i++) {
      const a = m.randomAvatar()
      const code = m.encodeAvatar(a)
      if (code.length > maxLen) maxLen = code.length
      if (code.length > 24) throw Error('Avatar code exceeded 24 chars: ' + code)
      const back = m.decodeAvatar(code)
      if (!back) throw Error('Failed to decode: ' + code)
      for (const k of ['body', 'skin', 'hair', 'cap', 'top', 'topColor', 'bottom', 'helmet', 'name']) {
        if (back[k] !== a[k]) throw Error(`Mismatch on ${k}: ${a[k]} vs ${back[k]} (${code})`)
      }
      if (m.hasHeadscarf(a.body) && a.cap !== 0) throw Error('Headscarf body received a cap: ' + code)
    }
    const forcedScarf = m.normalizeAvatar({body: 5, cap: 2, hair: 3})
    if (forcedScarf.cap !== 0) throw Error('normalizeAvatar allowed a cap over a headscarf')
    const longCode = m.encodeAvatar({
      body: m.AVATAR_BODIES.length - 1,
      skin: m.SKIN_TONES.length - 1,
      hair: m.HAIR_TONES.length - 1,
      cap: m.CAP_STYLES.length - 1,
      top: m.TOP_STYLES.length - 1,
      topColor: m.TOP_COLORS.length - 1,
      bottom: m.BOTTOM_STYLES.length - 1,
      helmet: m.HELMET_COLORS.length - 1,
      name: 'VeryLongKannurRiderName123456',
    })
    if (longCode.length > 24) throw Error('Long name code exceeded 24 chars: ' + longCode)
    if (m.decodeAvatar('bad') !== null) throw Error('Invalid code should decode to null')
    return {
      bodies: m.AVATAR_BODIES.length,
      curated: m.CURATED_OUTFITS.length,
      maxLen,
      longCodeLen: longCode.length,
    }
  })
  assert(codecReport.bodies >= 6, 'Need at least 6 bodies, got ' + codecReport.bodies)
  assert.equal(codecReport.curated, 12, 'Expected 12 curated outfits, got ' + codecReport.curated)
  assert(codecReport.maxLen <= 24 && codecReport.longCodeLen <= 24, 'Avatar text exceeded 24 chars')

  // 2. Skip title sequence with any key if still showing, verify sunday-menu hides HUD and holds the player.
  await page.waitForTimeout(300)
  let menu = (await read(page)).features.menu
  if (!menu.introDone) {
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__SUNDAY__.features.menu.introDone, null, {timeout: 3000})
  }
  await page.waitForTimeout(550)
  const initial = await read(page)
  menu = initial.features.menu
  assert.equal(menu.open, true, 'Menu should be open on start')
  assert.equal(menu.mode, 'menu', 'Menu should be in menu mode')
  assert(menu.code.length > 0 && menu.code.length <= 24, 'Bad initial avatar code: ' + menu.code)
  const hudCheck = await page.evaluate(() => ({
    held: window.__SUNDAY__.game.input.holds.has('menu'),
    bodyClass: document.body.classList.contains('sunday-menu'),
    mapOpacity: document.getElementById('map-hud') ? getComputedStyle(document.getElementById('map-hud')).opacity : '0',
  }))
  assert.equal(hudCheck.held, true, 'Player must be held with input.holds.add("menu") while menu is open')
  assert.equal(hudCheck.bodyClass, true, 'body.sunday-menu class must be set while menu is open')
  assert.equal(hudCheck.mapOpacity, '0', 'Minimap must be hidden while menu is open')

  // Pressing W while held must not move the player.
  const posBefore = initial.position
  await page.keyboard.down('w')
  await page.waitForTimeout(250)
  await page.keyboard.up('w')
  const posAfterHold = (await read(page)).position
  assert(Math.hypot(posAfterHold[0] - posBefore[0], posAfterHold[2] - posBefore[2]) < .05, 'Player moved while held by menu')

  await page.screenshot({path: 'captures/menu-hero.png'})

  // Purse, light and settings stand together at the top right, and the settings open over the start screen.
  const side = await page.evaluate(() => ({
    purse: document.querySelector('.menu-purse strong')?.textContent,
    lights: [...document.querySelectorAll('.menu-light button')].map(b => `${b.textContent}:${b.getAttribute('aria-checked')}`).join(' '),
  }))
  assert.match(side.purse ?? '', /^\u20b9\d+$/, 'Purse missing on the start screen')
  assert.equal(side.lights, 'Sunny:false Evening:true Rain:false', 'Light choice wrong')
  await page.locator('.menu-settings').click()
  assert.equal(await page.locator('#settings').isVisible(), true, 'Settings did not open from the start screen')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#settings').isVisible(), false, 'Esc did not close the settings')
  assert.equal((await read(page)).features.menu.mode, 'menu', 'Settings must not start the game')

  // 3. Customize live in 3D: Body (Meera headscarf) -> Skin -> Scarf colours (no cap!) -> Portrait shot.
  await page.locator('[data-cat="body"]').click()
  await page.locator('[data-opt="body-5"]').click()
  await page.waitForTimeout(500)
  assert.equal((await read(page)).features.menu.avatar.body, 5, 'Body switch failed')

  await page.locator('[data-cat="skin"]').click()
  await page.locator('[data-opt="skin-2"]').click()
  await page.waitForTimeout(200)
  assert.equal((await read(page)).features.menu.avatar.skin, 2, 'Skin switch failed')

  await page.locator('[data-cat="hair"]').click()
  const scarfCheck = await page.evaluate(() => ({
    tabLabel: document.querySelector('[data-cat="hair"]')?.textContent?.trim(),
    hasCaps: !!document.querySelector('[data-opt="cap-1"]'),
  }))
  assert.equal(scarfCheck.tabLabel, 'Scarf', 'Headscarf body should label Hair tab as Scarf')
  assert.equal(scarfCheck.hasCaps, false, 'Headscarf body must never show cap options')
  await page.locator('[data-opt="hair-2"]').click()
  await page.waitForTimeout(650)
  menu = (await read(page)).features.menu
  assert.equal(menu.avatar.hair, 2, 'Scarf colour switch failed')
  assert.equal(menu.avatar.cap, 0, 'Headscarf body must keep cap = 0')
  await page.screenshot({path: 'captures/menu-portrait.png'})

  // Switch to a male body: test cap + open-front jacket + folded white mundu live.
  await page.locator('[data-cat="body"]').click()
  await page.locator('[data-opt="body-0"]').click()
  await page.waitForTimeout(450)

  await page.locator('[data-cat="hair"]').click()
  await page.locator('[data-opt="hair-0"]').click()
  await page.locator('[data-opt="cap-1"]').click()
  await page.waitForTimeout(250)
  assert.equal((await read(page)).features.menu.avatar.cap, 1, 'Cap switch failed')

  await page.locator('[data-cat="top"]').click()
  await page.locator('[data-opt="top-1"]').click()
  await page.locator('[data-opt="topColor-3"]').click()
  await page.waitForTimeout(350)
  menu = (await read(page)).features.menu
  assert.equal(menu.avatar.top, 1, 'Jacket switch failed')
  assert.equal(menu.avatar.topColor, 3, 'Top colour switch failed')

  await page.locator('[data-cat="bottom"]').click()
  await page.locator('[data-opt="bottom-3"]').click()
  await page.waitForTimeout(550)
  assert.equal((await read(page)).features.menu.avatar.bottom, 3, 'Mundu switch failed')

  // Drag on the 3D canvas to rotate the character and verify spin changes.
  const spinBefore = (await read(page)).features.menu.spin
  await page.mouse.move(1220, 520)
  await page.mouse.down()
  await page.mouse.move(1380, 520, {steps: 8})
  await page.mouse.up()
  await page.waitForTimeout(350)
  const spinAfter = (await read(page)).features.menu.spin
  assert(Math.abs(spinAfter - spinBefore) > .25, `Dragging did not rotate character (${spinBefore} -> ${spinAfter})`)

  // Edit character name inline and verify compact code stays <= 24 chars.
  await page.locator('#menu-name').fill('Kiran')
  await page.locator('#menu-name').blur()
  await page.waitForTimeout(150)
  menu = (await read(page)).features.menu
  assert.equal(menu.avatar.name, 'Kiran', 'Name edit failed')
  assert(menu.code.length <= 24, 'Edited avatar code exceeded 24 chars: ' + menu.code)
  await page.screenshot({path: 'captures/menu-custom.png'})

  // Inspect Helmet tab: helmet preview turns on automatically and camera zooms in.
  await page.locator('[data-cat="helmet"]').click()
  await page.locator('[data-opt="helmet-1"]').click()
  await page.waitForTimeout(650)
  menu = (await read(page)).features.menu
  assert.equal(menu.avatar.helmet, 1, 'Helmet colour switch failed')
  assert.equal(menu.helmetPreview, true, 'Helmet preview should be visible on Helmet tab')
  await page.screenshot({path: 'captures/menu-helmet.png'})

  // The lightest body must take the chosen skin on face, hands and legs alike.
  await page.locator('[data-cat="skin"]').click()
  await page.locator('[data-opt="skin-2"]').click()
  await page.locator('[data-cat="body"]').click()
  await page.locator('[data-opt="body-2"]').click()
  await page.waitForTimeout(900)
  await page.screenshot({path: 'captures/menu-skin.png'})
  await page.locator('[data-opt="body-0"]').click()
  await page.waitForTimeout(500)
  menu = (await read(page)).features.menu

  // Test Random dice button.
  const codeBeforeRandom = menu.code
  let changed = false
  for (let tries = 0; tries < 5 && !changed; tries++) {
    await page.locator('#menu-random').click()
    await page.waitForTimeout(300)
    changed = (await read(page)).features.menu.code !== codeBeforeRandom
  }
  assert(changed, 'Random button did not produce a different avatar')

  // 4. Mobile portrait viewport check.
  await page.locator('[data-cat="bottom"]').click()
  await page.setViewportSize({width: 390, height: 844})
  await page.waitForTimeout(550)
  await page.screenshot({path: 'captures/menu-mobile.png'})
  await page.setViewportSize({width: 1920, height: 1080})
  await page.waitForTimeout(400)

  // 5. Click Play: wave + camera flies down smoothly into live play, releases menu hold, and fades HUD in.
  const playAt = Date.now()
  await page.locator('#menu-play').click()
  await page.waitForFunction(() => window.__SUNDAY__.features.menu.mode === 'play', null, {timeout: 5000})
  const flyMs = Date.now() - playAt
  await page.waitForTimeout(800)
  const afterPlay = await page.evaluate(() => ({
    released: !window.__SUNDAY__.game.input.holds.has('menu'),
    menuClassGone: !document.body.classList.contains('sunday-menu'),
  }))
  assert.equal(afterPlay.released, true, 'Menu hold was not released after Play')
  assert.equal(afterPlay.menuClassGone, true, 'body.sunday-menu class must be removed after Play')
  await page.screenshot({path: 'captures/menu-play.png'})

  // Verify the player can walk immediately after Play finishes.
  const walkStart = (await read(page)).position
  await page.keyboard.down('w')
  await page.waitForTimeout(700)
  await page.keyboard.up('w')
  const walkEnd = (await read(page)).position
  const walked = Math.hypot(walkEnd[0] - walkStart[0], walkEnd[2] - walkStart[2])
  assert(walked > .3, 'Player could not walk after Play: moved ' + walked.toFixed(2) + ' m')

  const endState = await read(page)
  console.log({
    bodies: codecReport.bodies,
    curated: codecReport.curated,
    maxCodeLen: codecReport.maxLen,
    finalCode: endState.features.menu.code,
    drawCalls: endState.drawCalls,
    triangles: endState.triangles,
    flyMs,
    walked: +walked.toFixed(2),
    seconds: +((Date.now() - started) / 1000).toFixed(1),
  })
}, {off: '', time: 'evening'})
