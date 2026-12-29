import assert from 'node:assert/strict'
import {mkdir, readFile, stat} from 'node:fs/promises'
import {run} from './browser.mjs'

const screens = {desk: [1920, 1080], side: [844, 390], phone: [390, 844]}
const screen = process.argv[2] ?? 'desk'
assert(screen in screens, 'Usage: node tools/loading-look.mjs desk|side|phone')
const [width, height] = screens[screen]
const folder = `captures/scene-verified/${screen}`
await mkdir(folder, {recursive: true})
for (const shape of ['wide', 'tall']) assert((await stat(`src/features/menu/art/hill-${shape}.webp`)).size < 90000)
const credits = (await readFile('CREDITS.md', 'utf8')).split(/\r?\n/)
  .filter(line => line.startsWith('|')).map(line => line.trim().slice(1, -1).split('|').map(text => text.trim()))
  .filter(([asset, author]) => author !== 'Author' && !/^-+$/.test(asset))
const plain = text => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')

await run(async page => {
  page.setDefaultTimeout(5000)
  await page.setViewportSize({width, height})
  const touch = screen === 'desk' ? null : await page.context().newCDPSession(page)
  await touch?.send('Emulation.setTouchEmulationEnabled', {enabled: true})
  const tap = async locator => {
    if (!touch) return locator.click()
    await locator.scrollIntoViewIfNeeded()
    const {x, y, width, height} = await locator.boundingBox()
    await touch.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: x + width / 2, y: y + height / 2}]})
    await touch.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []})
  }
  const shot = name => page.screenshot({path: `${folder}/${name}.jpg`, type: 'jpeg', quality: 88, timeout: 5000})
  const box = selector => page.locator(selector).boundingBox()
  const title = () => box('#menu-home .menu-title img')
  const surface = '#credits .credits-list'
  const allInView = async selectors => {
    const clipped = await page.evaluate(selectors => selectors.filter(selector => {
      const el = document.querySelector(selector)
      const r = el?.getBoundingClientRect()
      return !r?.width || !r.height || r.left < -1 || r.top < -1 ||
        r.right > innerWidth + 1 || r.bottom > innerHeight + 1
    }), selectors)
    assert.deepEqual(clipped, [], 'Elements fall outside the viewport')
  }

  let releaseStreet
  const streetGate = new Promise(resolve => { releaseStreet = resolve })
  await page.route('**/src/core/street.ts', async route => {
    await streetGate
    await route.continue()
  })

  let releaseModule
  const startup = new Promise(resolve => { releaseModule = resolve })
  const main = async route => { await startup; await route.continue() }
  await page.route('**/src/core/main.ts', main)
  try {
    await page.reload({waitUntil: 'commit', timeout: 5000})
    await page.waitForFunction(() => {
      const img = document.querySelector('.intro-art img')
      return img?.complete && img.naturalWidth > 1 && !window.__SUNDAY__
    }, null, {timeout: 6000})
    const first = await title()
    const listFirst = await box('#menu-home .menu-list')
    await allInView(['#menu-home .menu-title img','#menu-home .menu-list','#menu-home .menu-foot'])
    await shot('01-first-paint')
    releaseModule()
    await page.waitForFunction(() => window.__SUNDAY__?.lobby && document.querySelector('#intro').hidden, null, {timeout: 14000})
    const live = await title()
    assert.deepEqual(live, first, 'The title moves between the poster and the live menu')
    const listLive = await box('#menu-home .menu-list')
    assert(Math.abs(listLive.y - listFirst.y) < 1, 'The list moves between the poster and the live menu')
  } finally {
    releaseModule()
    await page.unroute('**/src/core/main.ts', main)
  }
  await shot('02-live-menu')
  await page.locator('#menu-character').click()
  await page.waitForTimeout(750)
  await allInView(['.menu-who','.menu-cats','.menu-options','#menu-done'])
  await shot('03-character')
  await page.locator('#menu-done').click()

  const menuLink = page.locator('#menu-home [data-credits]')
  await menuLink.waitFor({state: 'visible'})
  if (touch) await tap(menuLink)
  else await menuLink.press('Enter')
  await page.waitForSelector(`${surface}[data-loaded]`, {timeout: 5000})
  assert.deepEqual(await page.locator(`${surface} h2`).allTextContents(), ['Map','People','Textures','Sounds','Music','Pictures','Code'])
  const rows = await page.locator(`${surface} li`).evaluateAll(nodes => nodes.map(row => [
    row.querySelector('[data-author]').textContent, row.querySelector('[data-source]').textContent, row.querySelector('[data-licence]').textContent,
    ...[...row.querySelectorAll('a')].map(link => link.getAttribute('href')),
  ]))
  assert.deepEqual(rows, credits.map(([, author, source, licence]) => [
    ...[author, source, licence].map(plain),
    ...[author, source, licence].flatMap(field => [...field.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map(match => match[1])),
  ]))
  await page.locator(surface).focus()
  await page.keyboard.press('End')
  await page.waitForFunction(selector => document.querySelector(selector).scrollTop > 0, surface, {timeout: 2500})
  await page.locator(surface).evaluate(el => { el.scrollTop = 0 })
  await page.locator('#credits button').focus()
  await shot('04-credits')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.activeElement?.matches('#menu-home [data-credits]'), null, {timeout: 3000})
  await page.locator('#menu-settings').click()
  const settingsLink = page.locator('#settings a[href="/credits.txt"]')
  for (let n = 0; n < 34 && !await settingsLink.evaluate(el => el === document.activeElement); n++) await page.keyboard.press('Tab')
  assert(await settingsLink.evaluate(el => el === document.activeElement), 'Settings Credits is outside the Tab order')
  await page.keyboard.press('Enter')
  await tap(page.locator('#credits[open] button'))
  await page.waitForFunction(() => document.activeElement?.matches('#settings a[href="/credits.txt"]'), null, {timeout: 3000})
  await page.keyboard.press('Escape')

  // Keep the actual Play frame and show three representative progress values independently of network speed.
  await page.evaluate(() => {
    const close = window.__INTRO_CLOSE__
    const progress = window.__INTRO_PROGRESS__
    window.__INTRO_PROGRESS__ = () => {}
    window.__INTRO_CLOSE__ = () => {}
    window.previewLoad = progress
    window.endLoadPreview = () => {
      window.__INTRO_PROGRESS__ = progress
      window.__INTRO_CLOSE__ = close
      close()
    }
  })
  await page.locator('#menu-play').click()
  await page.locator('#intro.intro-street .intro-hold').waitFor({state: 'visible', timeout: 6000})
  const snapshot = await page.locator('.intro-hold').evaluate(canvas => {
    const sample = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    return sample.some((value, index) => index % 4 !== 3 && value > 32)
  })
  assert(snapshot, 'Play backdrop is blank')
  await page.addStyleTag({content:'#intro .intro-kite, #intro-fill{transition:none}'})
  for (const percent of [5, 50, 95]) {
    await page.evaluate(n => window.previewLoad(n / 100), percent)
    await allInView(['.intro-load .menu-title img','#intro-line','.intro-map','.intro-kite'])
    assert.equal(await page.evaluate(() => document.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')), String(percent))
    await shot(`05-loading-${String(percent).padStart(2, '0')}`)
  }
  await page.evaluate(() => {
    window.__INTRO_CLOSE__ = window.endLoadPreview
  })
  releaseStreet()
  await page.waitForFunction(() => window.__SUNDAY__.ready && document.querySelector('#intro').hidden, null, {timeout: 25000})
  await shot('06-street')
  assert.equal(await (await page.request.get(new URL('/credits.txt', page.url()).href)).text(), await readFile('CREDITS.md', 'utf8'))
  console.log(screen, `${credits.length} credits rows checked`, folder)
}, {off: '', online: '0'})
