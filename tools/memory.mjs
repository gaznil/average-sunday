// How much memory the game holds on a phone-sized screen: node tools/memory.mjs [address-options] [--webgl] [--play] [--tight] [--heap]
// iPhone Safari ends a page that takes too much and says "A problem repeatedly occurred". This adds up what we ask for.
import {mkdirSync, writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {chip} from './chip.mjs'

const args = process.argv.slice(2), webgl = args.includes('--webgl'), play = args.includes('--play')
const options = args.find(a => !a.startsWith('--')) ?? ''
const free = await chip()
const outside = options.startsWith('http')
const server = outside ? null : await createServer({configLoader:'runner',cacheDir:'build/.vite',server: {host: '127.0.0.1', port: 5183, strictPort: true, hmr: false, watch: null}, logLevel: 'error'})
let browser
/** Runs in the page before the game: wraps the calls that take memory on the graphics chip. */
const spy = ({webgl}) => {
  if (webgl) Object.defineProperty(navigator, 'gpu', {value: undefined})
  const live = new Map(), mem = window.__MEM__ = {live, peak: 0, now: 0, images: 0, bitmaps: 0}
  const add = (o, bytes, label) => { live.set(o, {bytes, label}); mem.now += bytes; mem.peak = Math.max(mem.peak, mem.now) }
  const drop = o => { const was = live.get(o); if (was) { mem.now -= was.bytes; live.delete(o) } }
  const per = f => /^bc[1-4]|^bc4/.test(f) ? .5 : /^(bc|astc|etc2)/.test(f) ? 1 : /rgba32/.test(f) ? 16 : /rgba16|rg32/.test(f) ? 8 : /^r8/.test(f) ? 1 : /^(rg8|r16|depth16)/.test(f) ? 2 : /depth32float-stencil8/.test(f) ? 8 : 4
  if (window.GPUDevice) {
    const D = GPUDevice.prototype, tex = D.createTexture, buf = D.createBuffer
    D.createTexture = function (d) {
      const t = tex.call(this, d), [w, h = 1, l = 1] = Array.isArray(d.size) ? d.size : [d.size.width, d.size.height, d.size.depthOrArrayLayers]
      let bytes = 0
      for (let i = 0; i < (d.mipLevelCount ?? 1); i++) bytes += Math.max(1, w >> i) * Math.max(1, h >> i) * l
      add(t, bytes * per(d.format) * (d.sampleCount ?? 1), `${d.label || 'texture'} ${w}x${h}x${l} ${d.format}${d.sampleCount > 1 ? ' x' + d.sampleCount : ''}`)
      return t
    }
    D.createBuffer = function (d) { const b = buf.call(this, d); add(b, d.size, 'buffer ' + (d.label || '').replace(/[\d.]+/g, '#').slice(0, 40)); return b }
    for (const P of [GPUTexture.prototype, GPUBuffer.prototype]) { const end = P.destroy; P.destroy = function () { drop(this); return end.call(this) } }
  }
  const G = WebGL2RenderingContext.prototype
  const bound = new Map()
  for (const [n, slot] of [['bindTexture', 't'], ['bindBuffer', 'b'], ['bindRenderbuffer', 'r']]) { const f = G[n]; G[n] = function (target, o) { bound.set(slot + target, o); return f.call(this, target, o) } }
  const st = G.texStorage2D; G.texStorage2D = function (t, levels, f, w, h) { const bytesPer = {0x881A: 8, 0x8814: 16, 0x8C43: 4, 0x8058: 4, 0x8229: 1, 0x822B: 2, 0x81A5: 2}[f] ?? 4; let b = 0; for (let i = 0; i < levels; i++) b += Math.max(1, w >> i) * Math.max(1, h >> i); const o = bound.get('t' + t); drop(o); add(o, b * bytesPer * (t === 0x8513 ? 6 : 1), `gltexture ${w}x${h} ${f.toString(16)}`); return st.apply(this, arguments) }
  const ti = G.texImage2D; G.texImage2D = function (t, l, f, w, h) { if (l === 0 && typeof w === 'number' && typeof h === 'number' && arguments.length > 6) { const o = bound.get('t' + t); drop(o); add(o, w * h * 4, `gltexture image ${w}x${h}`) } return ti.apply(this, arguments) }
  const bd = G.bufferData; G.bufferData = function (t, d) { const o = bound.get('b' + t); drop(o); add(o, typeof d === 'number' ? d : d?.byteLength ?? 0, 'glbuffer'); return bd.apply(this, arguments) }
  const rs = G.renderbufferStorageMultisample; G.renderbufferStorageMultisample = function (t, s, f, w, h) { const o = bound.get('r' + t); drop(o); add(o, w * h * 4 * Math.max(1, s), `glrender ${w}x${h} x${s}`); return rs.apply(this, arguments) }
  const dt = G.deleteTexture; G.deleteTexture = function (o) { drop(o); return dt.call(this, o) }
  const db = G.deleteBuffer; G.deleteBuffer = function (o) { drop(o); return db.call(this, o) }
  mem.list = () => { const sum = {}; for (const {bytes, label} of live.values()) { const s = sum[label] ??= {label, n: 0, bytes: 0}; s.n++; s.bytes += bytes } return Object.values(sum).sort((a, b) => b.bytes - a.bytes) }
}
try {
  if (server) await server.listen()
  browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=d3d11', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--disable-renderer-backgrounding']})
  const page = await (await browser.newContext({viewport: {width: 390, height: 664}, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'})).newPage()
  await page.addInitScript(spy, {webgl})
  page.on('pageerror', e => console.log('ERROR', e.message))
  const cdp = await page.context().newCDPSession(page)
  let most = 0, down = 0
  page.on('response', async r => { down += Number(r.headers()['content-length'] ?? 0) })
  await page.goto(outside ? options : `http://127.0.0.1:5183/${options ? '?' + options : ''}`)
  // --tight: throw away what is no longer used before every reading, so that only what the game really needs counts.
  const tight = args.includes('--tight')
  const read = async label => {
    if (tight) await cdp.send('HeapProfiler.collectGarbage')
    const {jsHeapUsedSize} = await cdp.send('Runtime.getHeapUsage').then(h => ({jsHeapUsedSize: h.usedSize + (h.backingStorageSize ?? 0)}))
    const gpu = await page.evaluate(() => ({now: __MEM__.now, peak: __MEM__.peak}))
    const total = jsHeapUsedSize + gpu.now
    most = Math.max(most, total)
    if (label) console.log(`${label}: script ${(jsHeapUsedSize / 1e6).toFixed(0)} MB, graphics ${(gpu.now / 1e6).toFixed(0)} MB (most ${(gpu.peak / 1e6).toFixed(0)}), highest together so far ${(most / 1e6).toFixed(0)} MB, downloaded ${(down / 1e6).toFixed(0)} MB`)
  }
  const until = async what => { const begun = Date.now()
    for (let done = false; !done && Date.now() - begun < 75000;) { await read(); done = await page.evaluate(w => !!(window.__SUNDAY__?.[w] || window.__SUNDAY__?.error), what); await page.waitForTimeout(200) }
    return ((Date.now() - begun) / 1000).toFixed(1) }
  mkdirSync('build/fast-captures/phone', {recursive: true})
  if (!/off=menu/.test(options)) {
    await read(`Start screen after ${await until('lobby')} s`)
    await page.waitForTimeout(1200)
    await page.screenshot({path: 'build/fast-captures/phone/start.png'})
    await page.locator('#menu-play').click()
    await page.waitForTimeout(1500)
    await page.screenshot({path: 'build/fast-captures/phone/loading.png'})
  }
  await read(`Street ready ${await until('ready')} s later`)
  if (args.includes('--heap')) {
    const parts = []; cdp.on('HeapProfiler.addHeapSnapshotChunk', c => parts.push(c.chunk))
    await cdp.send('HeapProfiler.takeHeapSnapshot', {reportProgress: false}); mkdirSync('build/fast-captures/phone', {recursive: true}); writeFileSync('build/fast-captures/phone/heap.heapsnapshot', parts.join(''))
  }
  console.log(await page.evaluate(() => [__SUNDAY__.backend, __SUNDAY__.resolution.join('x'), __SUNDAY__.error].join(' ')))
  await page.waitForTimeout(play ? 6000 : 3500)
  await read('Playing')
  await page.screenshot({path: 'build/fast-captures/phone/play.png'})
  await cdp.send('HeapProfiler.collectGarbage')
  await read('After clearing up')
  const list = await page.evaluate(() => __MEM__.list())
  for (const {label, n, bytes} of list.slice(0, 32)) console.log(`${(bytes / 1e6).toFixed(1).padStart(8)} MB  ${String(n).padStart(4)} x  ${label}`)
    // What the game itself keeps in script memory: shapes and pictures that already lie on the graphics chip.
  console.log(await page.evaluate(() => {
    const g = window.__SUNDAY__.game, seen = new Set(), out = {}
    const add = (label, a) => { const b = a?.buffer ?? a; if (!b?.byteLength || seen.has(b)) return; seen.add(b); out[label] = (out[label] ?? 0) + b.byteLength }
    const scene = g?.camera && window.__SUNDAY__.game.person.root.parent
    let meshes = 0
    scene?.traverse(o => { if (!o.isMesh) return; meshes++
      let top = o; while (top.parent && top.parent !== scene) top = top.parent
      for (const [n, a] of Object.entries(o.geometry.attributes)) add('shape ' + (top.name || top.type), a.array ?? a.data?.array)
      add('shape ' + (top.name || top.type), o.geometry.index?.array); add('instances', o.instanceMatrix?.array)
      for (const list of Object.values(o.geometry.morphAttributes ?? {})) for (const a of list) add('morphs', a.array) })
    return JSON.stringify({meshes, ...Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, (v / 1e6).toFixed(1)]))})
  }))
  console.log(await cdp.send('Runtime.getHeapUsage'))
  writeFileSync('build/fast-captures/phone/memory.json', JSON.stringify(list, null, 1))
} finally { await browser?.close(); await server?.close(); free() }
