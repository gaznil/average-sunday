import { MeshBasicNodeMaterial, type Texture } from 'three/webgpu'
import { attribute, float, Fn, fwidth, If, mix, smoothstep, texture, uniform, uv, vec2, vec3, renderGroup } from 'three/tsl'
import atlas from './atlas.json' with { type: 'json' }

export type Tile = keyof typeof atlas.rects

/** Atlas origin at the bottom left of the usable texels, followed by its usable width and height. */
export function tile(name: Tile) {
  const [x, y, w, h] = atlas.rects[name]
  return [(x + 0.5) / atlas.width, 1 - (y + h - 0.5) / atlas.height,
    (w - 1) / atlas.width, (h - 1) / atlas.height] as const
}

export function pictures(map: Texture, evening: boolean) {
  const ledFrame = uniform(0).setGroup(renderGroup), scanPhase = uniform(0).setGroup(renderGroup), teaTime = uniform(0).setGroup(renderGroup)
  const [ux, uy, uw, uh] = tile('steam')
  const [, , tw, th] = tile('tea')
  const busStride = tile('bus2')[0] - tile('bus1')[0]
  const material = new MeshBasicNodeMaterial({ toneMapped: false })
  material.colorNode = Fn(() => {
    const local = attribute('pictureUV', 'vec2')
    const mode = attribute('pictureKind', 'float')
    const sample = uv().toVar()
    const steam = float(0).toVar()
    If(mode.equal(1), () => {
      sample.x.addAssign(ledFrame.mul(busStride))
    }).ElseIf(mode.equal(2), () => {
      const plume = local.sub(vec2(0.646, 0.385)).div(vec2(0.17, 0.32))
      const envelope = smoothstep(0.0, 0.16, plume.y).mul(smoothstep(0.0, 0.29, float(1).sub(plume.y)))
        .mul(smoothstep(0.0, 0.16, plume.x)).mul(smoothstep(0.0, 0.16, float(1).sub(plume.x)))
      const flow = plume.y.mul(1.45).sub(teaTime.mul(0.19)).fract()
      const wisp = texture(map, vec2(ux, uy).add(vec2(plume.x.clamp(), flow).mul(vec2(uw, uh)))).level(float(0)).r
      steam.assign(wisp.mul(envelope))
      sample.addAssign(vec2(flow.mul(6.283).sin(), flow.mul(6.283).cos()).mul(vec2(tw * 0.009, th * 0.008)).mul(steam))
    })
    const colour = texture(map, sample).rgb.mul(attribute('pictureShade', 'float')).toVar()
    // Calculate derivatives before the per-picture branch so the dot mask fades smoothly in the distance.
    const grid = local.mul(vec2(112, 63))
    const pixel = fwidth(grid.x).max(fwidth(grid.y))
    If(mode.equal(1), () => {
      const radius = grid.fract().sub(0.5).length()
      const dots = mix(float(1).sub(smoothstep(0.28, 0.48, radius)), float(0.82), smoothstep(0.3, 0.82, pixel))
      const scan = local.y.sub(scanPhase).add(1).fract().sub(0.5).abs()
      colour.mulAssign(dots.mul(0.75).add(0.34).mul(float(0.95).add(float(1).sub(smoothstep(0, 0.1, scan)).mul(0.1))))
      colour.addAssign(vec3(0.006, 0.004, 0.002))
    }).Else(() => {
      const dx = local.x.sub(0.27).abs().min(local.x.sub(0.73).abs())
      const beam = dx.mul(4.0).pow(2).add(local.y.add(0.1).mul(2.5).pow(2)).negate().exp()
      colour.mulAssign(evening ? 0.73 : 0.89)
      colour.mulAssign(vec3(1.15, 0.82, 0.43).mul(beam).mul(evening ? 0.66 : 0.21).add(1))
      colour.assign(mix(colour, vec3(0.70, 0.65, 0.58), steam.mul(0.32)))
    })
    return colour
  })()
  return { material, ledFrame, scanPhase, teaTime }
}



