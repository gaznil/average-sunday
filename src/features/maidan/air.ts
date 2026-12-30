// What all things on the maidan share: the clock, the wind in the tree, the light of the strings and the evening mist.
import { Vector2, Vector3 } from "three/webgpu";
import { cameraPosition, exp, float, max, mix, output, positionWorld, renderGroup, sin, smoothstep, uniform, vec3, vec4 } from "three/tsl";
import { TREE } from "../../world/maidan/area.ts";

// TSL's published types reject many valid node combinations, so shader graphs are built untyped.
export type Node = any;
const shared = (value: unknown): Node => (uniform(value as never) as Node).setGroup(renderGroup);

/** Seconds; stands still for those who asked for less movement. */
export const clock: Node = shared(0);
/** Metres one pixel covers at a distance of one metre. */
export const pixel: Node = shared(0.001);
/** 0 strings dark, 1 lit. */
export const lit: Node = shared(0);
/** Colour of the mist far away. */
export const mist: Node = shared(new Vector3(0.25, 0.22, 0.20));
/** 1 the light the town has, less the later it gets on the way out. */
export const day: Node = shared(1);
/** The player's place, so that people step aside. */
export const me: Node = shared(new Vector2(0, 0));

/** Middle of the crown in the world. */
export const heart: Node = vec3(TREE.x, 17, TREE.z);

/** How the wind moves a place in the crown (`p` measured from the foot of the trunk). Wood, leaves, strings and stars use the same one. */
export function wind(p: Node): Node {
  const out: Node = p.xz.length(), free: Node = smoothstep(5, 38, out).mul(smoothstep(4, 12, p.y));
  const slow: Node = sin(clock.mul(0.62).add(p.x.mul(0.06)).add(p.z.mul(0.045)));
  const quick: Node = sin(clock.mul(1.45).add(p.x.mul(0.19)).sub(p.z.mul(0.23)));
  return vec3(slow.mul(0.2).add(quick.mul(0.05)), slow.mul(0.11).add(quick.mul(0.045)), quick.mul(0.06).add(slow.mul(0.13))).mul(free);
}

/** Slow waves of gold that run outwards through the ice-white strings: 0 ice, 1 gold. `p` from the foot of the trunk. */
export function wave(p: Node): Node {
  const r: Node = p.xz.length();
  return smoothstep(0.35, 0.95, sin(r.mul(0.16).sub(clock.mul(0.55)).add(p.x.mul(0.045)).add(p.y.mul(0.05))).mul(0.5).add(0.5));
}

export const ICE: Node = vec3(0.78, 0.96, 1.38), GOLD: Node = vec3(1.55, 0.92, 0.34);

/** Light that falls from the lit crown on a place in the world. Strongest under the tree, gone a hundred metres away. */
export function treeLight(world: Node): Node {
  const p: Node = world.sub(vec3(TREE.x, 0, TREE.z)), r: Node = p.xz.length();
  const pool: Node = float(1).div(r.div(33).pow(2.5).add(1));
  return mix(ICE, GOLD, wave(p).mul(0.45).add(smoothstep(16, 3, r).mul(0.5)).add(0.12)).mul(pool).mul(lit);
}

/** Mist by distance, thinner than the town's: the tree has to be seen from the junction. */
export function through(amount: number): Node {
  const d: Node = positionWorld.sub(cameraPosition).length();
  return exp(d.mul(-amount));
}
export const veiled = (amount: number): Node => vec4(mix(mist.mul(day), (output as Node).rgb, max(through(amount * 0.45), 0.45)), (output as Node).a);
