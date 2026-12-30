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
  await page.waitForFunction(() => window.__SUNDAY__?.lobby || window.__SUNDAY__?.error, null, {timeout: 20000})
  assert.equal((await read(page)).ready, false, 'The street must wait for Play')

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

  // 2. The start screen is there before the street, and nothing of the street's buttons shows.
  await page.waitForFunction(() => document.getElementById('intro').hidden, null, {timeout: 3000})
  let menu = (await read(page)).features.menu
  assert.equal(menu.open, true, 'Menu should be open on start')
  assert.equal(menu.mode, 'menu', 'Menu should be in menu mode')
  assert(menu.code.length > 0 && menu.code.length <= 24, 'Bad initial avatar code: ' + menu.code)
  assert.equal(await page.evaluate(() => document.body.classList.contains('sunday-menu') && document.getElementById('intro').hidden), true, 'Start screen not showing')

  await page.screenshot({path: 'captures/menu-hero.png'})

  // The keys walk through the lines, and every line opens what it says.
  const at = async () => (await read(page)).features.menu
  await page.keyboard.press('ArrowDown'); assert.equal((await at()).line, 'friends', 'Arrow down did not reach Friends only')
  await page.keyboard.press('ArrowUp'); assert.equal((await at()).line, 'play', 'Arrow up did not go back to Play')
  // The test has no server for rooms: a made-up answer stands in for it.
  await page.route('**/room', route => route.fulfill({json: {code: 'KTMPRS'}}))
  await page.locator('#menu-friends').click(); assert.equal((await at()).page, 'friends', 'Friends only did not open')
  await page.waitForFunction(() => document.querySelector('.menu-big')?.textContent === 'KTM PRS', null, {timeout: 3000})
  await page.waitForTimeout(500); await page.screenshot({path: 'captures/menu-friends.png'})
  await page.keyboard.press('Escape'); assert.equal((await at()).page, 'home', 'Escape did not go back')
  assert.equal(await page.locator('#menu-play').textContent(), 'Join your friends', 'With a code, Play must say where it leads')
  await page.evaluate(async () => (await import('/src/online/room.ts')).room.choose(''))
  await page.locator('#menu-code').click(); assert.equal((await at()).page, 'code', 'I have a code did not open')
  await page.keyboard.press('Escape'); assert.equal((await at()).page, 'home', 'Escape did not go back from the code')
  assert.equal(await page.locator('#menu-play').textContent(), 'Play', 'Without a code it is Play again')
  await page.locator('#menu-settings').click(); await page.waitForSelector('#settings:not([hidden])')
  await page.locator('#settings .back').click()
  await page.locator('#menu-character').click(); assert.equal((await at()).page, 'character', 'Your character did not open')
  await page.waitForTimeout(1200)

  // The weather is one of the lists, and another weather is another picture, without loading the page again.
  await page.locator('[data-cat="weather"]').click()
  const weather = await page.evaluate(() => [...document.querySelectorAll('.menu-words .menu-word')].map(b => `${b.textContent}:${b.getAttribute('aria-pressed')}`).join(' '))
  assert.equal(weather, 'Sunny:false Evening:true Rain:false', 'Weather choice wrong')
  await page.locator('.menu-words .menu-word', {hasText: 'Rain'}).click()
  assert.equal((await at()).weather, 'rain', 'Rain did not come')
  await page.locator('.menu-words .menu-word', {hasText: 'Evening'}).click()
  assert.equal((await read(page)).features.menu.weather, 'evening', 'Weather did not change on the start screen')

  // 3. Customize live in 3D: Body (Fathima headscarf) -> Skin -> Scarf colours (no cap!) -> Portrait shot.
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
  // The longest name must be readable whole, also on a narrow phone. A character has no list for the legs.
  for (const [width, body] of [[390, 9], [390, 11], [360, 9], [360, 11]]) {
    await page.setViewportSize({width, height: 700})
    await page.locator('[data-cat="body"]').click()
    await page.locator(`[data-opt="body-${body}"]`).click()
    await page.waitForTimeout(250)
    const [need, has, end, random] = await page.evaluate(() => { const n = document.getElementById('menu-name'), r = document.getElementById('menu-random').getBoundingClientRect(); return [n.scrollWidth, n.clientWidth, n.getBoundingClientRect().right, r.left] })
    assert(need <= has + 1, `The name of person ${body} is cut off at ${width} px: ${need} in ${has}`)
    assert(end <= random, `Name and Random touch at ${width} px`)
    assert.equal(await page.locator('[data-cat="bottom"]').isVisible(), false, 'A character offers a list that changes nothing')
    await page.screenshot({path: `captures/menu-name-${width}-${body}.png`})
  }
  await page.setViewportSize({width: 1920, height: 1080})
  await page.locator('[data-opt="body-0"]').click()
  await page.locator('[data-cat="bottom"]').click()
  await page.setViewportSize({width: 390, height: 844})
  await page.waitForTimeout(550)
  await page.screenshot({path: 'captures/menu-mobile.png'})
  await page.setViewportSize({width: 1920, height: 1080})
  await page.waitForTimeout(400)

  await page.locator('#menu-done').click()
  assert.equal((await at()).page, 'home', 'Done did not go back')
  await page.waitForTimeout(400)

  // 5. Click Play: wave + camera flies down smoothly into live play, releases menu hold, and fades HUD in.
  const codeAtPlay = (await read(page)).features.menu.code
  const playAt = Date.now()
  await page.locator('#menu-play').click()
  await page.waitForFunction(() => window.__SUNDAY__.ready || window.__SUNDAY__.error, null, {timeout: 60000})
  const loadMs = Date.now() - playAt
  assert.equal((await read(page)).time, 'evening', 'The street has another weather than the start screen')
  assert.equal((await read(page)).features.menu.code, codeAtPlay, 'The street has another player than the start screen')
  await page.waitForFunction(() => window.__SUNDAY__.features.menu.mode === 'play', null, {timeout: 8000})
  const flyMs = Date.now() - playAt - loadMs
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
    loadMs,
    flyMs,
    walked: +walked.toFixed(2),
    seconds: +((Date.now() - started) / 1000).toFixed(1),
  })
}, {off: '', time: 'evening'})
