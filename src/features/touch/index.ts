import type { Feature, Game, Live } from '../../core/feature'
import { createTouchControls } from './controls'
import { createQuality } from './quality'

export default {
  start(game: Game): Live {
    const quality = createQuality(game)
    const controls = createTouchControls(game)
    return {
      update(dt: number) {
        controls.update()
        quality.update(dt)
      },
      read() {
        return {
          active: controls.active,
          enabled: controls.enabled,
          orientation: innerWidth >= innerHeight ? 'landscape' : 'portrait',
          quality: quality.step,
          mode: quality.mode,
          spec: quality.spec,
          drawnPeople: quality.drawnPeople,
          stick: {
            right: Number(game.input.stick.right.toFixed(3)),
            forward: Number(game.input.stick.forward.toFixed(3)),
            run: game.input.stick.run,
          },
        }
      },
    }
  },
} satisfies Feature
