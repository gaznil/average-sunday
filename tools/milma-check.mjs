import assert from 'node:assert/strict'
import {run} from './browser.mjs'
import {lines} from '../src/people/dialogue.ts'
import {characters} from '../src/people/characters.ts'
import {recording} from '../src/people/spoken.ts'

const storageKey = 'sunday-hotel-purse'
const speechPaths = [
  characters.milma.own.talk[0],
  lines.cash[0][0],
].map(line => '/assets/voice/' + recording('male', line) + '.mp3')
const state = page => page.evaluate(() => window.__SUNDAY__.features.milma)
const wait = (page, stage) => page.waitForFunction(stage => window.__SUNDAY__.features.milma.stage === stage, stage, {timeout: 4000})
const move = (page, [x, , z], heading = 8) =>
  page.evaluate(([x, z, heading]) => window.__SUNDAY__.place(x, z, heading), [x, z, heading])


await run(async page => {
  await page.mouse.click(970, 400)
  const first = await state(page)
  assert.ok(first, 'Milma was discovered by the game')
  assert.ok(await move(page, first.approach), 'Counter pavement is walkable')
  await page.waitForFunction(() => window.__SUNDAY__.features.milma.nearCounter, null, {timeout: 4000})
  const near = await state(page)
  assert.ok(near.visible && near.draws <= 6, JSON.stringify(near))
  const {row} = near
  assert.ok(row?.triangles > 0, 'The pink row is present')
  // The SBI board is already in the shared sign atlas batch.
  const triangles = row.triangles + near.shop.triangles + 2
  const draws = row.draws + near.shop.draws
  assert.ok(draws <= 6 && triangles <= 45_000, JSON.stringify({row, shop: near.shop}))
  assert.ok(await page.evaluate(async () => {
    const {place, features} = window.__SUNDAY__
    const [x, , z] = features.milma.approach
    return !place(x, z - 1.17, 0)
  }), 'The serving counter collides with the player')

  const spoken = speechPaths.map(path => page.waitForResponse(r => r.url().endsWith(path), {timeout: 8000}).catch(() => null))
  await page.keyboard.press('e')
  await wait(page, 'order')
  await page.locator('#milma-ui').getByRole('button', {name: 'Tea and cigarette'}).click({timeout: 4000})
  await wait(page, 'pay')
  await page.locator('#milma-ui').getByRole('button', {name: 'GPay', exact: true}).click({timeout: 4000})
  const refused = await state(page)
  assert.equal(refused.refused, 1)
  assert.equal(refused.lastTopic, 'cash')
  assert.equal(refused.calls, 2)
  assert.equal(refused.balance, near.balance)
  assert.equal(refused.stage, 'pay')
  assert.equal(await page.locator('#milma-ui .subtitle').isVisible(), false)

  await page.locator('#milma-ui').getByRole('button', {name: 'Cash', exact: true}).click({timeout: 4000})
  await wait(page, 'ready')
  const paid = await state(page)
  assert.equal(paid.order, 'both')
  assert.equal(paid.bought, 1)
  assert.equal(paid.balance, near.balance - 30)
  assert.equal(await page.evaluate(() => window.__SUNDAY__.features.hotel.order.purse), paid.balance,
    'The tea shop sees the purchase immediately in the same game')
  assert.equal(await page.evaluate(key => Number(localStorage.getItem(key)), storageKey), paid.balance)

  await page.keyboard.press('e')
  await wait(page, 'using')
  assert.equal((await state(page)).seated, false)
  await page.keyboard.press('e')
  await wait(page, 'idle')
  assert.equal(await page.evaluate(() => window.__SUNDAY__.game.input.holds.has('milma')), false)

  await page.keyboard.press('e')
  await wait(page, 'order')
  await page.locator('#milma-ui').getByRole('button', {name: /^Tea\s*₹12$/}).click({timeout: 4000})
  await page.locator('#milma-ui').getByRole('button', {name: 'Cash', exact: true}).click({timeout: 4000})
  await wait(page, 'ready')
  assert.ok(await move(page, first.seat, 180), 'Bench has a walkable approach')
  await page.waitForFunction(() => window.__SUNDAY__.features.milma.nearSeat, null, {timeout: 4000})
  await page.keyboard.press('e')
  await wait(page, 'using')
  assert.equal((await state(page)).seated, true)
  await page.keyboard.down('w')
  try { await wait(page, 'idle') } finally { await page.keyboard.up('w') }
  assert.equal((await state(page)).seated, false)

  assert.ok(await move(page, [0, 0, 17.4]), 'Can leave for the junction')
  await page.waitForFunction(() => !window.__SUNDAY__.features.milma.visible, null, {timeout: 4000})
  const far = await state(page)
  assert.deepEqual(far.shop, near.shop)
  assert.equal(far.draws, near.shop.draws, 'Only the crowd leaves the scene at a distance')
  for (const response of await Promise.all(spoken)) assert.ok(response?.ok(), 'Recorded voice was requested successfully')
  assert.ok(await page.evaluate(() => performance.now()) < 60_000, 'Milma browser check ran over 60 seconds')
  console.log('PASS · solid counter, GPay refused, shared purse debited, speech requested, standing and seated use, leaving')
  console.log('Pink row, Milma and kiosk:', triangles, 'triangles,', draws, 'batches plus the shared sign atlas')
}, {online: 0, scale: .65, quality: 'low', mirror: 0, off: 'menu,hoardings,christmas,birds'})
