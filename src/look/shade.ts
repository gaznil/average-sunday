// The shade below the big rain tree at the auto stand. A grey sky throws no shadow, but a crown of 26 m still takes most of its light.
import type { Texture } from "three/webgpu";
import { float, positionWorld, smoothstep, texture, vec2 } from "three/tsl";

type Node = any;

/** Middle and reach of the crown in metres, seen from above. */
export const CROWN = { x: 30, z: -20.8, reach: 12.8 };

/** 1 in the open, about 0.4 below the crown, with soft light spots. For any material; `noise` is the shared picture of clouds. */
export function canopy(noise?: Texture): Node {
  const at: Node = positionWorld.xz.sub(vec2(CROWN.x, CROWN.z));
  const spots: Node = noise ? texture(noise, positionWorld.xz.mul(0.13)) : null;
  const edge: Node = at.length().add(spots ? spots.x.sub(0.5).mul(5) : 0);
  const inside: Node = smoothstep(CROWN.reach + 1.5, CROWN.reach - 4, edge).mul(smoothstep(8.5, 5.5, positionWorld.y));
  const light: Node = noise ? smoothstep(0.55, 0.8, texture(noise, positionWorld.xz.mul(0.47)).y.mul(0.65).add(spots.z.mul(0.35))).mul(0.42) : float(0.08);
  return inside.mul(light.oneMinus().mul(0.62)).oneMinus();
}
