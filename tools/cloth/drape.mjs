// BLENDER=<path to blender> node tools/cloth/drape.mjs <folder> [variant ...]: export, then drape the variants side by side.
import {spawn, execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {variants} from './frame.mjs'

const blender = process.env.BLENDER
if (!blender) throw Error('Set BLENDER to the Blender program')
const folder = resolve(process.argv[2] ?? 'captures/cloth')
const here = name => fileURLToPath(new URL(name, import.meta.url))
execFileSync(process.execPath, [here('export.mjs'), folder], {stdio: 'inherit'})
const names = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(variants)
await Promise.all(names.map(name => new Promise((done, fail) => {
  const run = spawn(blender, ['-b', '-P', here('drape.py'), '--', resolve(folder, name + '.json'),
    resolve(folder, name + '.out.json'), ...(process.env.PREVIEW ? [resolve(folder, name + '.png')] : [])])
  let log = ''
  run.stdout.on('data', d => log += d)
  run.stderr.on('data', d => log += d)
  run.on('close', async () => {
    await writeFile(resolve(folder, name + '.log'), log)
    if (log.includes('DRAPED')) {
      console.log('draped', name)
      done()
    } else fail(Error(name + ' failed, see its log'))
  })
})))
