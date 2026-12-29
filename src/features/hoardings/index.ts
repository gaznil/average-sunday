import { CanvasTexture, SRGBColorSpace, TextureLoader, type Texture } from 'three/webgpu'
import { light } from '../../core/device.ts'
import type { Feature } from '../../core/feature.ts'
import { makeHoardings } from './geometry.ts'

const atlas = new URL('./atlas.webp', import.meta.url).href
/** Phones: half the width and height, 13 MB on the graphics chip in place of 51. */
async function small(): Promise<Texture> {
  const whole = await createImageBitmap(await (await fetch(atlas)).blob())
  const canvas = document.createElement('canvas')
  canvas.width = whole.width >> 1
  canvas.height = whole.height >> 1
  const g = canvas.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(whole, 0, 0, canvas.width, canvas.height)
  whole.close()
  return new CanvasTexture(canvas)
}
let hoardings: ReturnType<typeof makeHoardings>

export default {
  async build(ctx, parts) {
    const texture = light ? await small() : await new TextureLoader().loadAsync(atlas)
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

