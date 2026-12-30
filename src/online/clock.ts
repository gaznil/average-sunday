import type { Context } from '../core/types.ts';

const clocks = new WeakMap<Context['scene'], () => number | null>();

/** Registers a room-synced clock reader for the given scene. */
export function setServerTime(scene: Context['scene'], reader: () => number | null): void {
  clocks.set(scene, reader);
}

/** Returns synced server epoch ms for this scene when online, or null when solo. */
export function serverTime(scene: Context['scene']): number | null {
  return clocks.get(scene)?.() ?? null;
}
