// Opens the published game like a new player, with two visitors: node tools/live-check.mjs https://address
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {chip} from './chip.mjs'

const url = process.argv[2] // also a local one: npx wrangler dev --local --port 5198 --infer-origin-from-routes=false
assert(url, 'Give the address')
const free = await chip()
const browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--window-size=1600,900', '--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=d3d11', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling']})
try {
  mkdirSync('captures/live', {recursive: true})
  const problems = []
  const visit = async name => {
    const page = await (await browser.newContext({viewport: {width: 1600, height: 900}})).newPage()
    page.on('pageerror', e => problems.push(`${name}: ${e.message}`))
    page.on('console', m => { if (m.type() === 'error') problems.push(`${name}: ${m.text()}`) })
    page.on('response', r => { if (r.status() >= 400) problems.push(`${name}: ${r.status()} ${r.url()}`) })
    const begun = Date.now()
    await page.goto(url, {waitUntil: 'domcontentloaded'})
    await page.waitForFunction(() => document.querySelector('.intro-art img')?.complete, null, {timeout: 20000})
    const picture = Date.now() - begun
    await page.screenshot({path: `captures/live/${name}-loading.png`})
    await page.waitForFunction(() => window.__SUNDAY__?.lobby || window.__SUNDAY__?.error, null, {timeout: 60000})
    assert.equal(await page.evaluate(() => window.__SUNDAY__.error), '')
    const start = Date.now() - begun
    await page.waitForTimeout(1200)
    await page.screenshot({path: `captures/live/${name}-start.png`})
    const pressed = Date.now()
    await page.locator('#menu-play').click()
    await page.waitForFunction(() => window.__SUNDAY__.ready || window.__SUNDAY__.error, null, {timeout: 300000})
    assert.equal(await page.evaluate(() => window.__SUNDAY__.error), '')
    const street = Date.now() - pressed
    await page.waitForFunction(() => window.__SUNDAY__.features.menu.mode === 'play', null, {timeout: 20000})
    console.log(`${name}: picture ${picture} ms, start screen ${start} ms, street ${street} ms after Play`)
    return page
  }
  const a = await visit('first')
  // A small first window leaves the graphics chip to the second one while it loads.
  await a.setViewportSize({width: 480, height: 270})
  const b = await visit('second')
  await a.setViewportSize({width: 1600, height: 900})
  await a.waitForFunction(id => window.__SUNDAY__.online?.others.some(p => p.id === id), await b.evaluate(() => window.__SUNDAY__.online.id), {timeout: 20000})
  await b.waitForFunction(id => window.__SUNDAY__.online?.others.some(p => p.id === id), await a.evaluate(() => window.__SUNDAY__.online.id), {timeout: 20000})
  console.log('The two visitors see each other')
  const [[ax, , az], [bx, , bz]] = await Promise.all([a, b].map(p => p.evaluate(() => window.__SUNDAY__.position)))
  const apart = Math.hypot(ax - bx, az - bz)
  console.log(`They stand ${apart.toFixed(2)} m apart: ${[ax, az, bx, bz].map(v => v.toFixed(1))}`)
  assert(apart > .6, 'The two visitors stand inside each other')
  await a.waitForTimeout(1500)
  await a.screenshot({path: 'captures/live/playing.png'})
  assert.equal((await a.request.get(new URL('/credits.txt', url).href)).status(), 200, 'Credits missing')
  assert.deepEqual(problems, [])
  console.log('Live and working')
} finally { await browser.close(); free() }
