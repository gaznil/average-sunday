import { SRGBColorSpace, TextureLoader } from 'three/webgpu'
import { light } from '../../core/device.ts'
import type { Feature } from '../../core/feature.ts'
import { makeHoardings } from './geometry.ts'

const atlas = new URL('./atlas.webp', import.meta.url).href
let hoardings: ReturnType<typeof makeHoardings>

export default {
  async build(ctx, parts) {
    const texture = await new TextureLoader().loadAsync(light ? '/assets/phone/atlas.webp' : atlas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    hoardings = makeHoardings(texture, ctx.params.time === 'evening')
    parts.push({ object: hoardings.object, colliders: hoardings.colliders })
  },
  start(game) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    return {
      update: (_dt, time) => hoardings.update(game.camera, time, reduced.matches),
      read: hoardings.read,
    }
  },
} satisfies Feature

