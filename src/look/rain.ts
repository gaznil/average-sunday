import { DoubleSide, InstancedMesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from "three/webgpu";
import {
  cameraPosition, cross, fract, hash, instanceIndex, mix, normalize, positionLocal, smoothstep, step, time, uniform, uv, vec3, vec4, renderGroup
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
  const travel = uniform(new Vector3()).setGroup(renderGroup), seen: Node = fall.sub(travel), along: Node = normalize(seen);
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

/** Small leaves and flower dust in the wind. Standing still they drift; at speed they shoot past and show how fast it goes. */
export function createFlecks() {
  const material = new MeshBasicNodeMaterial(), room = vec3(22, 5, 22);
  material.side = DoubleSide;
  material.transparent = true;
  material.depthWrite = false;
  const id: Node = instanceIndex, seed: Node = vec3(hash(id.add(31)), hash(id.add(4211)), hash(id.add(9973))), kind: Node = hash(id.add(77));
  const travel = uniform(new Vector3()).setGroup(renderGroup), wind: Node = vec3(1.7, -0.35, 0.8);
  const turn: Node = time.mul(seed.x.mul(3).add(1.5)).add(seed.y.mul(40));
  const moving: Node = seed.mul(room).add(wind.mul(time)).add(vec3(turn.sin(), turn.mul(1.3).cos().mul(0.4), turn.cos()).mul(0.3));
  const centre: Node = fract(moving.sub(cameraPosition).div(room)).sub(0.5).mul(room).add(cameraPosition);
  const seen: Node = wind.sub(travel), along: Node = normalize(seen.add(vec3(turn.sin(), turn.cos(), 0.2).mul(1.2)));
  const side: Node = normalize(cross(along, centre.sub(cameraPosition)));
  const size: Node = seed.z.mul(0.016).add(0.011);
  material.positionNode = centre
    .add(side.mul(positionLocal.x).mul(size).mul(turn.mul(2).sin().mul(0.35).add(0.65)))
    .add(along.mul(positionLocal.y).mul(size.mul(1.7).add(seen.length().mul(0.0042))));
  const distance: Node = centre.sub(cameraPosition).length(), at: Node = uv().sub(0.5).mul(2);
  // Pale petals, dry yellow leaves and a few green ones.
  material.colorNode = mix(mix(vec3(0.5, 0.47, 0.4), vec3(0.33, 0.2, 0.04), step(0.45, kind)), vec3(0.09, 0.13, 0.03), step(0.8, kind));
  material.opacityNode = smoothstep(1, 0.75, at.x.mul(at.x).add(at.y.mul(at.y))).mul(smoothstep(0.9, 1.7, distance)).mul(smoothstep(11, 8, distance)).mul(0.9);
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, 150);
  mesh.frustumCulled = false;
  mesh.name = "rain";
  return { mesh, follow: (velocity: Vector3) => void travel.value.copy(velocity) };
}
