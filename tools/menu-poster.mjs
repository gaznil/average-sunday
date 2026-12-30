import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdir, stat} from 'node:fs/promises'
import {run} from './browser.mjs'

// One browser per invocation and one frame from the same scene used by the menu.
const sizes = {wide: [1688, 780], tall: [624, 1350]}
const shape = process.argv[2]
assert(shape in sizes, 'Usage: node tools/menu-poster.mjs wide|tall')
const [width, height] = sizes[shape]
const folder = 'src/features/menu/art'
const file = `${folder}/hill-${shape}.webp`
await mkdir(folder, {recursive: true})
await run(async page => {
  await page.setViewportSize({width, height})
  await page.addStyleTag({content: '#intro, #menu-home, #menu-root, output {visibility:hidden!important}'})
  await page.waitForFunction(([w,h]) => innerWidth === w && innerHeight === h &&
    window.__SUNDAY__.resolution[0] === w, sizes[shape], {timeout: 5000})
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const pixels = await page.locator('body > canvas').screenshot({timeout: 7000})
  const encode = spawnSync('python', ['-c', `
from PIL import Image
from io import BytesIO
import sys
image = Image.open(BytesIO(sys.stdin.buffer.read())).convert('RGB')
image.thumbnail((1240, 1096), Image.Resampling.LANCZOS)
for quality in range(88, 30, -2):
    encoded = BytesIO()
    image.save(encoded, 'WEBP', quality=quality, method=6)
    if encoded.tell() < 90000:
        with open(sys.argv[1], 'wb') as file:
            file.write(encoded.getvalue())
        break
else:
    raise RuntimeError("The hill frame exceeds 90 KB")
`, file], {input: pixels})
  assert.equal(encode.status, 0, encode.stderr?.toString() || encode.error?.message)
  console.log(`${file} ${(await stat(file)).size} bytes`)
}, {off: '', menuPoster: '1', online: '0'})
