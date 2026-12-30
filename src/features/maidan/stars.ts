// Paper stars, clay bells and the great star on the top, in one drawing. A bulb burns inside each: paper is brightest in the middle.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshLambertNodeMaterial } from "three/webgpu";
import { attribute, cos, diffuseColor, float, fract, mix, normalize, positionLocal, sin, smoothstep, varying, vec2, vec3, vec4 } from "three/tsl";
import { TREE } from "../../world/maidan/area.ts";
import { random } from "../../world/street/kit.ts";
import { clock, lit, veiled, wind, type Node } from "./air.ts";
import type { TreeShape, V } from "./tree.ts";

const PAPERS: V[] = [[0.93, 0.07, 0.06], [0.93, 0.07, 0.06], [0.95, 0.62, 0.08], [0.9, 0.1, 0.36], [0.12, 0.6, 0.2], [0.95, 0.9, 0.78], [0.12, 0.3, 0.85]];

/** The colour the air round a star takes. */
export const paperOf = (i: number): V => PAPERS[(i * 5 + 3) % PAPERS.length];

export function createStars(hooks: TreeShape["hooks"], evening: boolean) {
  const rand = random(24), position: number[] = [], normal: number[] = [], colour: number[] = [], hook: number[] = [], paper: number[] = [];
  /** `glow`: 1 at the bulb, 0 at the tips. (u, v): place on the paper, for its punched pattern. */
  function corner(p: V, n: V, c: V, at: V, glow: number, u: number, v: number, turn: number) {
    position.push(...p); normal.push(...n); colour.push(...c); hook.push(...at, turn); paper.push(glow, u, v);
  }
  function face(a: V, b: V, c: V, tint: V, at: V, glows: [number, number, number], uv: [number, number][], turn: number) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: V = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    n.forEach((_, i) => { n[i] /= l; });
    [a, b, c].forEach((p, i) => corner(p, n, tint, at, glows[i], uv[i][0], uv[i][1], turn));
  }
  hooks.forEach(({ at, cord, size, kind }, i) => {
    const turn = rand(0, 1), tint = kind === "top" ? [1, 0.93, 0.72] as V : paperOf(i), second = kind === "top" ? tint : PAPERS[(i * 3 + 1) % PAPERS.length], low = -cord - (kind === "bell" ? 0 : size);
    const across = (p: V): V => p;
    if (kind === "bell") {
      const profile: [number, number][] = [[0.12, 0], [0.42, -0.14], [0.5, -0.5], [0.62, -0.86], [0.92, -1.08], [0.84, -1.12]];
      for (let k = 1; k < profile.length; k++) for (let s = 0; s < 8; s++) {
        const p = (j: number, e: number): V => { const a = ((s + e) / 8) * 6.283; return [Math.cos(a) * profile[j][0] * size, low + profile[j][1] * size, Math.sin(a) * profile[j][0] * size]; };
        const clay: V = k === 4 ? [0.92, 0.62, 0.14] : [0.62, 0.2, 0.08], g = k > 3 ? 0.5 : 0.22;
        face(p(k - 1, 0), p(k, 1), p(k, 0), clay, at, [g, g, g], [[0, 0], [0, 0], [0, 0]], turn);
        face(p(k - 1, 0), p(k - 1, 1), p(k, 1), clay, at, [g, g, g], [[0, 0], [0, 0], [0, 0]], turn);
      }
    } else {
      const deep = size * 0.3;
      for (let s = 0; s < 5; s++) for (const half of [-1, 1]) for (const side of [-1, 1]) {
        const a = (s / 5) * 6.283 + Math.PI / 2, b = a + half * Math.PI / 5;
        const mid: V = [0, low, deep * side], tip: V = across([Math.cos(a) * size, low + Math.sin(a) * size, 0]), dent: V = across([Math.cos(b) * size * 0.42, low + Math.sin(b) * size * 0.42, 0]);
        // Every point has one light and one dark half, as folded paper has; stars of two colours change at the fold.
        const shade = half > 0 ? 1 : 0.72, own: V = (i % 3 === 0 && half > 0 ? second : tint).map((q) => q * shade) as V;
        face(mid, tip, dent, own, at, [1, 0.12, 0.62], [[0, 0], [1, 0], [0.42, 0.55]], turn);
      }
      // A paper tail on the lower points.
      if (kind === "star") for (const k of [-1, 1]) {
        const x = Math.cos(-Math.PI / 2 + k * 0.63) * size, y = low + Math.sin(-Math.PI / 2 + k * 0.63) * size;
        face([x - 0.03, y, 0], [x + 0.03, y, 0], [x, y - size * 0.55, 0.02], tint, at, [0.2, 0.2, 0], [[0, 0], [0, 0], [0, 0]], turn);
      }
    }
    if (cord) { const t = 0.02; face([-t, 0, 0], [t, 0, 0], [0, low + size, 0], [0.62, 0.5, 0.32], at, [0.3, 0.3, 0.3], [[0, 0], [0, 0], [0, 0]], turn); }
  });
  const g = new BufferGeometry();
  for (const [name, list, n] of [["position", position, 3], ["normal", normal, 3], ["color", colour, 3], ["aHook", hook, 4], ["aPaper", paper, 3]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), n));

  const m = new MeshLambertNodeMaterial({ name: "Maidan stars" });
  m.side = DoubleSide; m.vertexColors = true; m.fog = false;
  const h: Node = attribute("aHook", "vec4"), seed: Node = h.w.mul(6.283), p: Node = positionLocal;
  // Turning slowly on its cord, and swinging.
  const spin: Node = seed.add(sin(clock.mul(0.31).add(seed)).mul(1.1)), c: Node = cos(spin), s: Node = sin(spin);
  const turned: Node = vec3(p.x.mul(c).add(p.z.mul(s)), p.y, p.z.mul(c).sub(p.x.mul(s)));
  const lean: Node = vec2(sin(clock.mul(0.9).add(seed.mul(3))), sin(clock.mul(0.73).add(seed.mul(5)))).mul(0.05).mul(p.y.negate());
  m.positionNode = turned.add(vec3(lean.x, 0, lean.y)).add(h.xyz).add(wind(h.xyz));
  if (evening) {
    const a: Node = varying(attribute("aPaper", "vec3") as Node), colourNode: Node = (diffuseColor as Node).rgb;
    // Rows of punched holes along each point, where the bulb shines through white.
    const cell: Node = vec2(a.y.mul(9), a.z.mul(9)), hole: Node = smoothstep(0.3, 0.2, fract(cell).sub(0.5).length()).mul(smoothstep(0.1, 0.2, a.y)).mul(smoothstep(0.92, 0.8, a.y));
    const burn: Node = a.x.mul(a.x).mul(2.6).add(a.x.mul(1.1)).add(0.16);
    m.emissiveNode = mix(colourNode, colourNode.mul(0.6).add(vec3(0.5, 0.42, 0.3)), a.x.pow(4).mul(0.55).add(hole.mul(0.5))).mul(burn).mul(lit).mul(sin(clock.mul(0.7).add(seed)).mul(0.08).add(0.95));
  }
  m.outputNode = veiled(0.0014);
  void float; void normalize; void vec4;
  const mesh = new Mesh(g, m);
  mesh.name = "Maidan stars";
  mesh.position.set(TREE.x, 0, TREE.z);
  mesh.frustumCulled = false;
  return { mesh, triangles: position.length / 9 };
}
