import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type { Level } from "./banana.ts";
import type { random } from "./kit.ts";

type Rand = ReturnType<typeof random>;
type V = [number, number, number];

const GREEN: V = [0.105, 0.2, 0.035], YOUNG: V = [0.24, 0.36, 0.07], DRY: V = [0.27, 0.16, 0.07], RIB: V = [0.34, 0.36, 0.12];
const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a: V, b: V, k: number): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * Crown of a young coconut palm around the origin: fronds that rise, arch over and hang, each with a pale rib and many narrow
 * leaflets that bend down at their tips. Drawn with the banana's leaf material (vertex colours, light through the leaf).
 */
export function palmCrown(rand: Rand, reach: number, level: Level = 2): BufferGeometry {
  const fine = level === 2;
  const position: number[] = [], normal: number[] = [], color: number[] = [];
  const tri = (a: V, b: V, c: V, n: V, ca: V, cb: V, cc: V) => {
    position.push(...a, ...b, ...c); normal.push(...n, ...n, ...n); color.push(...ca, ...cb, ...cc);
  };
  const fronds = [7, 8, 12][level], steps = [3, 4, 9][level], pairs = [6, 8, 23][level];
  for (let f = 0; f < fronds; f++) {
    const age = f / (fronds - 1), dry = f === fronds - 1, yaw = f * 2.39996 + rand(-0.2, 0.2);
    const out: V = [Math.cos(yaw), 0, Math.sin(yaw)], side: V = [-out[2], 0, out[0]];
    const length = reach * (0.8 + 0.3 * Math.sin(Math.PI * Math.min(1, age + 0.25))) * rand(0.92, 1.08);
    const rise = 1.42 - age * 1.25, end = 0.55 - age * 1.75, body = dry ? DRY : mix(YOUNG, GREEN, Math.min(1, age * 2)), tone = rand(0.88, 1.12);
    const at: V[] = [[0, 0, 0]], along: V[] = [], up: V[] = [];
    for (let k = 0; k <= steps; k++) {
      const angle = rise + (end - rise) * (k / steps) ** 1.35;
      along.push([out[0] * Math.cos(angle), Math.sin(angle), out[2] * Math.cos(angle)]);
      up.push([-out[0] * Math.sin(angle), Math.cos(angle), -out[2] * Math.sin(angle)]);
      if (k < steps) at.push(add(at[k], along[k], length / steps));
    }
    const rib = dry ? DRY : RIB;
    for (let k = 0; k < steps; k++) {
      const w0 = 0.028 * (1.1 - k / steps), w1 = 0.028 * (1.1 - (k + 1) / steps);
      const a = add(at[k], side, -w0), b = add(at[k], side, w0), c = add(at[k + 1], side, w1), d = add(at[k + 1], side, -w1);
      tri(a, b, c, up[k], rib, rib, rib); tri(a, c, d, up[k], rib, rib, rib);
    }
    for (let i = 0; i < pairs; i++) {
      const t = 0.2 + (i / (pairs - 1)) * 0.79, where = Math.min(steps - 1e-4, t * steps), k = Math.floor(where), m = where - k;
      const root = add(at[k], add(at[k + 1], at[k], -1), m), fwd = along[k], top = up[k];
      // Longest a third of the way out, short at the tip.
      const long = length * 0.31 * Math.sin(Math.PI * (0.22 + t * 0.7)) ** 0.8, wide = (0.017 + long * 0.02) * [3, 2.3, 1][level];
      for (const s of [-1, 1]) {
        if (rand() < (dry ? 0.3 : 0.03)) continue;
        const lift = 0.34 - age * 0.45 + rand(-0.12, 0.12), lean = 0.55 + t * 0.55 + rand(-0.08, 0.08), sag = rand(0.28, 0.5) + age * 0.25;
        const go = unit(add(add([side[0] * s, 0, side[2] * s], fwd, lean), top, lift));
        const middle = add(root, go, long * 0.52), tip: V = add(add(root, go, long * 0.94), [0, -1, 0], long * sag);
        const flat = unit(cross(go, top)), face = unit(cross(flat, go)), n: V = face[1] < 0 ? [-face[0], -face[1], -face[2]] : face;
        const shade = tone * rand(0.82, 1.14), c0 = body.map((v) => v * shade * 0.8) as V, c1 = body.map((v) => v * shade) as V;
        const c2 = mix(c1, DRY, dry ? 0 : age * rand(0, 0.5));
        const a = add(root, flat, -wide * 0.5), b = add(root, flat, wide * 0.5), c = add(middle, flat, wide), d = add(middle, flat, -wide);
        // From afar one long blade does; close by it bends.
        if (!fine) { tri(a, b, tip, n, c0, c0, c1); continue; }
        tri(a, b, c, n, c0, c0, c1); tri(a, c, d, n, c0, c1, c1); tri(d, c, tip, n, c1, c1, c2);
      }
    }
  }
  const g = new BufferGeometry(), count = position.length / 3;
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(count * 2), 2));
  g.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  return g;
}
