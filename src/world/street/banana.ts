import { BufferAttribute, BufferGeometry, DoubleSide, MeshStandardNodeMaterial } from "three/webgpu";
import { float, fwidth, mix as blend, smoothstep, uv, vertexColor } from "three/tsl";
import type { random } from "./kit.ts";

type Rand = ReturnType<typeof random>;
type V = [number, number, number];
type Node = any;

/** Smooth, a little waxy, seen from both sides; the sun shines through a leaf, so its shaded side is never black. */
export function bananaMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, vertexColors: true, roughness: 0.8, metalness: 0 });
  // Fine ribs across a banana leaf, streaks along its stem. uv.x is how strong they are, uv.y counts them; far away they melt into one colour.
  const count: Node = uv().y, line: Node = count.fract().sub(0.5).abs().mul(2);
  const seen: Node = smoothstep(0.7, 0.15, fwidth(count)).mul(uv().x);
  const color: Node = (vertexColor() as Node).rgb.mul(blend(float(1), line.mul(line).mul(0.62).add(0.76), seen));
  material.colorNode = color;
  material.emissiveNode = color.mul(0.16);
  material.name = "banana";
  return material;
}

const GREEN: V = [0.1, 0.24, 0.04], YOUNG: V = [0.22, 0.4, 0.065], RIB: V = [0.36, 0.42, 0.14], DRY: V = [0.23, 0.13, 0.055];
const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a: V, b: V, k: number): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** 2: the player can stand beside it. 1: across the road. 0: far off. Same shape and colours, fewer pieces. */
export type Level = 0 | 1 | 2;

/**
 * A banana clump as it stands in Kerala's yards: a thick stem of old leaf sheaths with a sucker beside it, long paddles that rise
 * on their stalks, bend over and are torn into ribbons by the wind, dry ones hanging down the stem.
 */
export function bananaClump(rand: Rand, scale: number, level: Level = 2): BufferGeometry {
  const fine = level === 2;
  const position: number[] = [], normal: number[] = [], color: number[] = [], lines: number[] = [];
  const put = (p: V, n: V, c: V, strong = 0, count = 0) => { position.push(...p); normal.push(...n); color.push(...c); lines.push(strong, count); };
  const quad = (a: V, b: V, c: V, d: V, n: V, ca: V, cb: V, cc: V, cd: V, far: V = n, strong = 0, from = 0, to = 0) => {
    put(a, n, ca, strong, from); put(b, n, cb, strong, from); put(c, far, cc, strong, to);
    put(a, n, ca, strong, from); put(c, far, cc, strong, to); put(d, far, cd, strong, to);
  };

  const leaf = (from: V, yaw: number, length: number, rise: number, end: number, age: number) => {
    const out: V = [Math.cos(yaw), 0, Math.sin(yaw)], side: V = [-out[2], 0, out[0]], steps = length < scale * 1.3 ? [4, 5, 8][level] : [4, 6, 12][level], blade = fine ? 2 : 1;
    const dry = age > 1, wide = length * (dry ? 0.055 : 0.145 + rand(-0.012, 0.014)), body = dry ? DRY : mix(YOUNG, GREEN, Math.min(1, age * 1.5));
    const tone = rand(0.85, 1.15), at: V[] = [[...from]], up: V[] = [], along: V[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, angle = rise + (end - rise) * t ** 1.6;
      up.push([-out[0] * Math.sin(angle), Math.cos(angle), -out[2] * Math.sin(angle)]);
      along.push([out[0] * Math.cos(angle), Math.sin(angle), out[2] * Math.cos(angle)]);
      if (k < steps) at.push(add(add(at[k], out, Math.cos(angle) * length / steps), [0, 1, 0], Math.sin(angle) * length / steps));
    }
    // The stalk and the pale rib below the blade.
    for (let k = 0; fine && k < steps; k++) {
      const w0 = 0.021 * scale * (1.25 - k / steps), w1 = 0.021 * scale * (1.25 - (k + 1) / steps), c = dry ? DRY : RIB;
      const a = add(at[k], up[k], -0.006), b = add(at[k + 1], up[k + 1], -0.006);
      quad(add(a, side, -w0), add(a, side, w0), add(b, side, w1), add(b, side, -w1), up[k], c, c, c, c);
    }
    const half = (k: number) => wide * Math.max(0.06, Math.sin(Math.PI * Math.min(0.985, (k - blade + 0.35) / (steps - blade + 0.35))) ** 0.55);
    for (const s of [-1, 1]) {
      let last: { edge: V; fold: number } | null = null;
      for (let k = blade; k < steps; k++) {
        const torn = !last || rand() < (dry ? 0.9 : age * 0.5);
        // Whole parts stand up from the rib like an open book, torn ribbons hang.
        const fold: number = torn ? 0.32 - age * rand(0.25, 1.15) : last!.fold - rand(0, 0.08);
        const edge = (j: number, forward: number): V => {
          const w = half(j);
          return add(add(add(at[j], side, s * w * Math.cos(fold)), up[j], w * Math.sin(fold)), along[j], forward * w);
        };
        const gap = torn && last ? rand(0.1, 0.28) : 0;
        const e0: V = torn || !last ? add(edge(k, 0.16), along[k], gap * length / steps) : last.edge, e1 = edge(k + 1, 0.16);
        const face = (j: number): V => [up[j][0] * Math.cos(fold) - side[0] * s * Math.sin(fold), up[j][1] * Math.cos(fold), up[j][2] * Math.cos(fold) - side[2] * s * Math.sin(fold)];
        const shade = tone * rand(0.9, 1.1), inner = mix(body, RIB, dry ? 0 : 0.2).map((v) => v * shade) as V;
        const outer = mix(body, DRY, dry ? 0 : age * rand(0, 0.55)).map((v) => v * shade * 0.94) as V;
        const ribs = (length / steps) * 34;
        quad(at[k], e0, e1, at[k + 1], face(k), inner, outer, outer, inner, face(k + 1), dry ? 0.5 : 1, k * ribs, (k + 1) * ribs);
        last = { edge: e1, fold };
      }
    }
  };

  const plant = (x: number, z: number, height: number, thick: number, leaves: number, size: number) => {
    const lean: V = [rand(-0.07, 0.07), 1, rand(-0.07, 0.07)], sides = [4, 6, 10][level], rings = level ? [0, 0.3, 0.68, 1] : [0, 1];
    const wall = (r: number, i: number): [V, V] => {
      const a = (i / sides) * Math.PI * 2, w = thick * (1.12 - rings[r] * 0.42), h = rings[r] * height - 0.03;
      return [[x + lean[0] * h + Math.cos(a) * w, h, z + lean[2] * h + Math.sin(a) * w], [Math.cos(a), 0, Math.sin(a)]];
    };
    for (let i = 0; i < sides; i++) {
      // Each sheath has its own colour: pale green above, old and brown below.
      const own = rand(), low = mix([0.09, 0.05, 0.026], [0.22, 0.15, 0.07], own), high = mix([0.15, 0.1, 0.05], [0.2, 0.29, 0.1], own);
      for (let r = 0; r < rings.length - 1; r++) {
        const [a, n] = wall(r, i), [b, m] = wall(r, i + 1), [c] = wall(r + 1, i + 1), [d] = wall(r + 1, i), c0 = mix(low, high, rings[r]), c1 = mix(low, high, rings[r + 1]);
        put(a, n, c0, 0.9, i * 3); put(b, m, c0, 0.9, i * 3 + 3); put(c, m, c1, 0.9, i * 3 + 3);
        put(a, n, c0, 0.9, i * 3); put(c, m, c1, 0.9, i * 3 + 3); put(d, n, c1, 0.9, i * 3);
      }
    }
    const top: V = [x + lean[0] * height, height - 0.08, z + lean[2] * height], turn = rand(0, 6.28);
    for (let f = 0; f < leaves; f++) {
      const age = f / (leaves - 1);
      leaf(add(top, [0, 1, 0], -0.1 * age), turn + f * 2.39996 + rand(-0.25, 0.25), size * (f === 0 ? 0.8 : rand(0.88, 1.1)),
        1.5 - age * rand(0.42, 0.6), 1.35 - age * rand(1.75, 2.35), 0.05 + age * 0.9);
    }
    for (let f = 0; f < level; f++) leaf(add(top, [0, 1, 0], -0.16 - f * 0.12), rand(0, 6.28), size * rand(0.5, 0.68), -0.35, -1.5, 1.2);
  };

  plant(0, 0, rand(1.55, 1.95) * scale, 0.115 * scale, Math.round(rand(8, 10)) - (2 - level) * 2, 2.05 * scale);
  const a = rand(0, 6.28);
  if (fine) plant(Math.cos(a) * 0.34, Math.sin(a) * 0.34, rand(0.5, 0.85) * scale, 0.06 * scale, 4, 1.05 * scale);

  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(lines), 2));
  g.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  return g;
}
