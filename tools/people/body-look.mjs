// The trial people beside today's in the game's light: node tools/people/body-look.mjs [prefix]   About a minute.
// Saves captures/<prefix>-<view>.png (a row per pair: front, three quarters, side; trial left, today's right) and <prefix>-walk.png.
import {run} from '../browser.mjs'
import {execFileSync} from 'node:child_process'
const prefix = process.argv[2] ?? 'bodies'
const size = {width: 420, height: 600}
await run(async page => {
  await page.setViewportSize(size)
  await page.goto('http://127.0.0.1:5182/tools/people/body-look.html')
  await page.waitForFunction(() => window.people, null, {timeout: 100000})
  const shot = async (what, file) => {
    const info = await page.evaluate(w => window.show(w), what)
    await page.screenshot({path: `captures/${file}.png`})
    return info
  }
  for (let i = 0; i < 6; i++) for (const view of ['whole', 'half', 'face', 'hands']) for (const [k, angle] of [0, 40, 90].entries()) {
    await shot({person: i, view, angle}, `tmp-${view}-${i}-0-${k}`)
    await shot({person: i + 6, view, angle}, `tmp-${view}-${i}-1-${k}`)
  }
  let last
  for (let i = 0; i < 6; i++) for (const [k, time] of [.1, .35, .6, .85].entries()) {
    await shot({person: i, view: 'whole', angle: 90, clip: 'walk', time}, `tmp-walk-${i}-0-${k}`)
    last = await shot({person: i + 6, view: 'whole', angle: 90, clip: 'walk', time}, `tmp-walk-${i}-1-${k}`)
  }
  console.log('tracks without a bone:', last.missing.join(' ') || 'none')
}, {off: 'menu'})
execFileSync('python', ['-I', '-c', `
import sys, os
from PIL import Image, ImageDraw
for view, n in (('whole', 3), ('half', 3), ('face', 3), ('hands', 3), ('walk', 4)):
    w, h = ${size.width}, ${size.height}
    s = Image.new('RGB', (w * n * 2 + 16, h * 6), 'black')
    for i in range(6):
        for side in (0, 1):
            for k in range(n):
                name = f'captures/tmp-{view}-{i}-{side}-{k}.png'
                s.paste(Image.open(name).convert('RGB').resize((w, h)), (side * (w * n + 16) + k * w, i * h))
                os.remove(name)
    s.save(f'captures/{sys.argv[1]}-{view}.png')
`, prefix])
