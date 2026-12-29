// A shop with its lights on: glass with a room behind it, slim frame, counter, and light on the pavement.
import { BufferAttribute, type BufferGeometry, type Matrix4 } from "three/webgpu";
import type { SurfaceName } from "../../core/types.ts";
import { quad, type Tint } from "./kit.ts";

interface Adds { add(name: SurfaceName, g: BufferGeometry, tint: Tint, at: Matrix4): void }

/** Brightest at the sill, gone after three metres. The front is at z = 0 and faces +Z. */
export function shopLight(batch: Adds, place: Matrix4, a: number, b: number): void {
  const out = 3.4, side = 0.9, y = 0.19;
  const g = quad([a - side, y, 0.05], [b + side, y, 0.05], [b + side, y, out], [a - side, y, out]);
  g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2));
  batch.add("spill", g, [0.5, 0.32, 0.15], place);
}

/** Fills the opening from `a` to `b`. `glass` false when the wall already has its pane. */
export function openShop(batch: Adds, place: Matrix4, a: number, b: number, low: number, high: number, depth: number, warmth: number, glass = true): void {
  const w = b - a;
  if (glass) {
    batch.add("window", quad([a, low, -depth], [b, low, -depth], [b, high, -depth], [a, high, -depth]), 0.8, place);
    // The sides, ceiling and floor of the step back: without them a slanted look goes past the glass into the hollow house.
    batch.add("wallWhite", quad([a, low, 0], [a, low, -depth], [a, high, -depth], [a, high, 0]), 0.45, place);
    batch.add("wallWhite", quad([b, low, -depth], [b, low, 0], [b, high, 0], [b, high, -depth]), 0.45, place);
    batch.add("wallWhite", quad([a, high, -depth], [b, high, -depth], [b, high, 0], [a, high, 0]), 0.35, place);
    batch.add("concrete", quad([a, low, 0], [b, low, 0], [b, low, -depth], [a, low, -depth]), 0.6, place);
  }
  // Flat strips and a two-sided counter: nobody sees more of them.
  const flat = (x0: number, x1: number, y0: number, y1: number, z: number) => quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  for (const k of [0.36, 0.72]) batch.add("metalDark", flat(a + w * k - 0.025, a + w * k + 0.025, low, high, -depth + 0.03), 0.9, place);
  const c0 = a + w * 0.05, c1 = a + w * 0.67, top = low + 0.8, front = -depth + 0.18;
  batch.add("wallWhite", flat(c0, c1, low, top, front), [0.5 * warmth, 0.32 * warmth, 0.2 * warmth], place);
  batch.add("metalDark", quad([c0, top, front + 0.02], [c1, top, front + 0.02], [c1, top, -depth], [c0, top, -depth]), 2, place);
  shopLight(batch, place, a, b);
}
