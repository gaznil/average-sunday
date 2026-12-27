import { DoubleSide, InstancedMesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import {
  cameraPosition, cross, fract, hash, instanceIndex, normalize, positionLocal, smoothstep, time, uv, vec3, vec4,
} from "three/tsl";

type Node = any;

const COUNT = 2600;
const BOX = vec3(26, 14, 26);

/** Falling streaks in a box that follows the camera. Positions are worked out on the graphics chip. */
export function createRain(): InstancedMesh {
  const material = new MeshBasicNodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.side = DoubleSide;
  const id: Node = instanceIndex;
  const seed: Node = vec3(hash(id), hash(id.add(7919)), hash(id.add(15485)));
  const fall: Node = vec3(0.6, -9.5, 0.25);
  const moving: Node = seed.mul(BOX).add(fall.mul(time).mul(seed.x.mul(0.25).add(0.9)));
  const centre: Node = fract(moving.sub(cameraPosition).div(BOX)).sub(0.5).mul(BOX).add(cameraPosition);
  const along: Node = normalize(fall);
  const side: Node = normalize(cross(along, centre.sub(cameraPosition)));
  material.positionNode = centre
    .add(side.mul(positionLocal.x.mul(0.006)))
    .add(along.mul(positionLocal.y.mul(seed.y.mul(0.25).add(0.3))));
  const distance: Node = centre.sub(cameraPosition).length();
  const ends: Node = uv().y.mul(uv().y.oneMinus()).mul(4);
  material.colorNode = vec4(0.72, 0.75, 0.8, 1);
  material.opacityNode = ends.mul(0.28).mul(smoothstep(0.6, 2, distance)).mul(smoothstep(13, 8, distance));
  material.fog = false;
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, COUNT);
  mesh.frustumCulled = false;
  mesh.name = "rain";
  return mesh;
}
