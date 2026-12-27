import { DoubleSide, InstancedMesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from "three/webgpu";
import {
  cameraPosition, cross, fract, hash, instanceIndex, normalize, positionLocal, smoothstep, time, uniform, uv, vec3, vec4,
} from "three/tsl";

type Node = any;

const COUNT = 2600;
const BOX = vec3(26, 14, 26);

/** Falling streaks in a box that follows the camera. Positions are worked out on the graphics chip. */
export function createRain() {
  const material = new MeshBasicNodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.side = DoubleSide;
  const id: Node = instanceIndex;
  const seed: Node = vec3(hash(id), hash(id.add(7919)), hash(id.add(15485)));
  const fall: Node = vec3(0.6, -9.5, 0.25);
  const moving: Node = seed.mul(BOX).add(fall.mul(time).mul(seed.x.mul(0.25).add(0.9)));
  const centre: Node = fract(moving.sub(cameraPosition).div(BOX)).sub(0.5).mul(BOX).add(cameraPosition);
  // Riding into it, the rain comes from the front and draws longer lines.
  const travel = uniform(new Vector3()), seen: Node = fall.sub(travel), along: Node = normalize(seen);
  const side: Node = normalize(cross(along, centre.sub(cameraPosition)));
  material.positionNode = centre
    .add(side.mul(positionLocal.x.mul(0.004)))
    .add(along.mul(positionLocal.y.mul(seed.y.mul(0.1).add(0.13)).mul(seen.length().div(9.5))));
  const distance: Node = centre.sub(cameraPosition).length();
  const ends: Node = uv().y.mul(uv().y.oneMinus()).mul(4);
  material.colorNode = vec4(0.72, 0.75, 0.8, 1);
  material.opacityNode = ends.mul(seen.length().sub(9.5).mul(0.014).add(0.16).clamp(0.16, 0.34)).mul(smoothstep(1.1, 2.4, distance)).mul(smoothstep(13, 8, distance));
  material.fog = false;
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, COUNT);
  mesh.frustumCulled = false;
  mesh.name = "rain";
  return { mesh, follow: (velocity: Vector3) => void travel.value.copy(velocity) };
}
