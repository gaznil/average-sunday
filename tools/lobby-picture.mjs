// The still street behind the start screen, taken from the game itself: node tools/lobby-picture.mjs [sunny|evening|rain]
// Same eye and lens as src/core/lobby.ts, so that the living character stands exactly in it. Turned into webp by Python (Pillow).
import {mkdirSync} from 'node:fs'
import {run} from './browser.mjs'
const WEATHER = {sunny: {}, evening: {time: 'evening'}, rain: {time: 'overcast', rain: 1}}
mkdirSync('captures/lobby', {recursive: true}); mkdirSync('public/assets/menu', {recursive: true})
const name = process.argv[2] ?? 'sunny'
await run(async page => {
  await page.setViewportSize({width: 2900, height: 1000})
  await page.addStyleTag({content: 'body>*:not(canvas){visibility:hidden!important}'})
  await page.evaluate(async () => {
    const {EYE, AIM, LENS} = await import('/src/core/lobbyView.ts')
    __SUNDAY__.spotAt([EYE, AIM, LENS])
  })
  // Nobody passes behind the character: the place itself is the picture.
  await page.evaluate(() => { const g = __SUNDAY__.game; for (const o of [g.world && g.person.root.parent.getObjectByName('Junction people'), ...g.person.root.parent.children.filter(c => c.getObjectByName?.('traffic-bus') || c.name === 'traffic' || c.name === 'Birds')]) if (o) { o.visible = false; Object.defineProperty(o, 'visible', {get: () => false, set() {}}) } })
  await page.waitForTimeout(3500)
  await page.screenshot({path: `captures/lobby/${name}.png`})
  const {execFileSync} = await import('node:child_process')
  execFileSync('python', ['-c', `from PIL import Image; Image.open('captures/lobby/${name}.png').convert('RGB').save('public/assets/menu/street-${name}.webp', quality=72, method=6)`])
}, {quality: 'high', scale: 1, blur: 0, ...WEATHER[name]})
