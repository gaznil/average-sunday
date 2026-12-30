import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

const VIRTUAL_ID = 'virtual:rapier-wasm-url'
const RESOLVED_VIRTUAL_ID = '\0' + VIRTUAL_ID
const RAPIER_MJS_SUFFIX = '@dimforge/rapier3d-compat/dist/rapier.mjs'
const CALL_PREFIX = 'oC.toByteArray("'
const MAGIC_PREFIX = `${CALL_PREFIX}AGFzbQ`
const CALL_SUFFIX = '").buffer'

interface WasmAsset {
  wasmBuffer: Buffer
  hash: string
  fileName: string
}

function findBase64Range(code: string, sourcePath: string): { start: number; end: number; base64: string } {
  const start = code.indexOf(MAGIC_PREFIX)
  if (start === -1) {
    throw new Error(`rapier-wasm: could not find ${MAGIC_PREFIX}...") in ${sourcePath}`)
  }
  const b64Start = start + CALL_PREFIX.length
  const b64End = code.indexOf(CALL_SUFFIX, b64Start)
  if (b64End === -1) {
    throw new Error(`rapier-wasm: could not find closing ${CALL_SUFFIX} in ${sourcePath}`)
  }
  return {
    start,
    end: b64End + CALL_SUFFIX.length,
    base64: code.slice(b64Start, b64End),
  }
}

export function rapierWasm(): Plugin {
  let isBuild = false
  let cached: WasmAsset | undefined

  function ensureWasm(): WasmAsset {
    if (cached) return cached
    const req = createRequire(import.meta.url)
    const rapierMjsPath = join(dirname(req.resolve('@dimforge/rapier3d-compat')), 'rapier.mjs')
    const source = readFileSync(rapierMjsPath, 'utf8')
    const { base64 } = findBase64Range(source, rapierMjsPath)
    const wasmBuffer = Buffer.from(base64, 'base64')
    if (wasmBuffer[0] !== 0x00 || wasmBuffer[1] !== 0x61 || wasmBuffer[2] !== 0x73 || wasmBuffer[3] !== 0x6d) {
      throw new Error(`rapier-wasm: decoded buffer from ${rapierMjsPath} is not valid WASM`)
    }
    const hash = createHash('sha256').update(wasmBuffer).digest('hex').slice(0, 8)
    cached = {
      wasmBuffer,
      hash,
      fileName: `assets/rapier-${hash}.wasm`,
    }
    return cached
  }

  function getWasmUrl(): string {
    return isBuild ? `/${ensureWasm().fileName}` : '/assets/rapier-dev.wasm'
  }

  return {
    name: 'rapier-wasm',
    configResolved(config) {
      isBuild = config.command === 'build'
    },
    buildStart() {
      if (!isBuild) return
      const { fileName, wasmBuffer } = ensureWasm()
      this.emitFile({ type: 'asset', fileName, source: wasmBuffer })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/assets/rapier-dev.wasm') return next()
        const { wasmBuffer } = ensureWasm()
        res.setHeader('Content-Type', 'application/wasm')
        res.setHeader('Content-Length', String(wasmBuffer.byteLength))
        res.end(wasmBuffer)
      })
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_VIRTUAL_ID
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_ID) {
        return `export default ${JSON.stringify(getWasmUrl())}`
      }
    },
    transform(code, id) {
      const cleanId = id.split('?')[0].replaceAll('\\', '/')
      if (!cleanId.endsWith(RAPIER_MJS_SUFFIX)) return null
      const { start, end } = findBase64Range(code, id)
      const replaced = code.slice(0, start) + JSON.stringify(getWasmUrl()) + code.slice(end)
      return { code: replaced, map: null }
    },
  }
}
