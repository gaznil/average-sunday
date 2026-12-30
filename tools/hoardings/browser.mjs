import assert from 'node:assert/strict'
import { run } from '../browser.mjs'

await run(async page => {
  const state = () => page.evaluate(() => window.__SUNDAY__.features.hoardings)
  const aim = (eye, target) => page.evaluate(([eye, target]) => window.__SUNDAY__.spotAt([eye, target, 42]), [eye, target])
  await aim([-0.1, 1.65, -16], [-5.4, 12.8, 41.2])
  await page.waitForFunction(() => window.__SUNDAY__.features.hoardings.visible.bus1)
  const start = await state()
  assert.equal(start.count, 9)
  const seen = new Set([start.led])
  while (seen.size < 3) {
    await page.waitForFunction(frames => !frames.includes(window.__SUNDAY__.features.hoardings.led), [...seen], { timeout: 14000 })
    seen.add((await state()).led)
  }
  assert.notEqual((await state()).scan, start.scan)
  await page.screenshot({ path: 'captures/hoardings-corner.jpg', type: 'jpeg' })

  await aim([-13, 1.65, 18], [-5.4, 11, 41.2])
  await page.screenshot({ path: 'captures/hoardings-led.jpg', type: 'jpeg' })

  await aim([7, 1.65, 10], [25.65, 5.65, 5.3])
  await page.waitForFunction(() => {
    const { visible, angles } = window.__SUNDAY__.features.hoardings
    return visible.mundu && Math.abs(angles[0] - angles.at(-1)) > 0.15
  }, undefined, { timeout: 13000 })
  await page.screenshot({ path: 'captures/hoardings-flip.jpg', type: 'jpeg' })

  await aim([-24, 1.65, 36], [-39, 5.9, 30])
  await page.waitForFunction(() => window.__SUNDAY__.features.hoardings.visible.tea)
  const tea = (await state()).tea
  await page.waitForFunction(tea => window.__SUNDAY__.features.hoardings.tea !== tea, tea)
  await page.screenshot({ path: 'captures/hoardings-tea.jpg', type: 'jpeg' })
  await aim([44, 1.65, -28], [56, 8.1, -19.45])
  await page.screenshot({ path: 'captures/hoardings-viral.jpg', type: 'jpeg' })
  console.log('Three bus frames, scan, staggered flip and tea animation passed in', await page.evaluate(() => window.__SUNDAY__.backend))
}, { online: 0 })



