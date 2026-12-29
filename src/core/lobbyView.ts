// Where the player stands on the start screen and from where he is seen. The picture behind him is taken from the same eye
// (tools/lobby-picture.mjs), so character and street fit together exactly.
export const HERO: [number, number, number] = [-2.2, .07, 25.4]
const to = [-1.5 - HERO[0], -1 - HERO[2]], far = Math.hypot(to[0], to[1])
/** From the player towards the circle. */
export const FORWARD: [number, number] = [to[0] / far, to[1] / far]
const BACK = 3.55
export const EYE: [number, number, number] = [HERO[0] - FORWARD[0] * BACK, HERO[1] + 1.4, HERO[2] - FORWARD[1] * BACK]
export const AIM: [number, number, number] = [HERO[0], HERO[1] + .92, HERO[2]]
/** Lens of the whole picture, upright, in degrees, and its shape. The screen shows a part of it. */
export const LENS = 40, SHAPE = 2.9
