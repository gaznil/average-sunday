import { byBuilding } from '../../world/street/placements.ts'

export const FLIP_STEP = Math.PI * 2 / 3
export const FLIP_PERIOD = 6
export const SLATS = 28
export const BUS_HOLD = 3.8
export const flipPictures = ['mundu', 'gold', 'umbrella'] as const
const roof = (y: number, forward: number) => ({ ...byBuilding(
  1.8 + Math.sin(32 * Math.PI / 180) * forward,
  -3.8 + Math.cos(32 * Math.PI / 180) * forward,
  32 * Math.PI / 180,
), y })

export const boards = [
  { ...roof(18.15, 0.55), w: 13.8, foot: 7.12, art: 'maker' },
  { ...roof(10.98, 0.63), w: 11.7, foot: 7.12, art: 'bus1' },
  { x: 40.5, y: 5.65, z: 10.5, yaw: -2.15, w: 12.8, foot: 0.03, art: 'mundu' },
  { x: -39, y: 5.9, z: 30, yaw: 1.15, w: 8.6, foot: 0.17, art: 'tea' },
  { x: -48, y: 6.15, z: 43, yaw: 1.08, w: 8.6, foot: 0.03, art: 'pickle' },
  { x: 70.8, y: 10.1, z: -17.1, yaw: -3.10, w: 6.7, foot: 6.28, art: 'mattress' },
  { x: -42.4, y: 6.55, z: 1.0, yaw: 1.16, w: 8.2, foot: 0.03, art: 'driving' },
  { ...byBuilding(-6.72, -7.3, -Math.PI / 2, 10.3), y: 10.3, w: 8.0, foot: 7.12, art: 'coconut' },
  { x: 56, y: 8.1, z: -19.45, yaw: -2.93, w: 9.2, foot: 0.03, art: 'viral' },
] as const

export function flipAngle(time: number, slat: number) {
  const step = Math.floor(time / FLIP_PERIOD)
  const t = Math.min(1, Math.max(0, (time % FLIP_PERIOD - 4.15 - slat * 0.025) / 0.85))
  return (step % 3 + t * t * (3 - 2 * t)) * FLIP_STEP
}



