// Join before Social registers G. The network starts only after the first smooth frames.
import type {Feature} from '../../core/feature'
import {prepare} from '../../online/world'

export default {
  start:prepare
} satisfies Feature
