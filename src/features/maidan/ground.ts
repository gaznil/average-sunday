// Plain grass and earth, for now: the real ground comes from the owner's own pictures of the place (docs/briefs/35-police-maidan.md).
// Shape in field.ts, sizes in world/maidan/area.ts. Bare earth where people stand round the tree, and the light of the tree on it.
import { BufferAttribute, BufferGeometry, Mesh, type MeshStandardNodeMaterial, type Texture } from "three/webgpu";
import { diffuseColor, mix, positionWorld, smoothstep, texture, vec2, vec3, vec4 } from "three/tsl";
import type { Look } from "../../core/types.ts";
import { noiseTexture } from "../../look/textures.ts";
import { FIELD, TREE } from "../../world/maidan/area.ts";
import { treeLight, type Node } from "./air.ts";
import { corner, GRID } from "./field.ts";

export function createGround(look: Look) {
  const { across, along } = GRID;
  // One ring of far field round the built part, out into the mist.
  const position: number[] = [], index: number[] = [];
  for (let i = 0; i <= across; i++) for (let k = 0; k <= along; k++) position.push(...corner(i, k));
  const id = (i: number, k: number) => i * (along + 1) + k;
  for (let i = 0; i < across; i++) for (let k = 0; k < along; k++) index.push(id(i, k), id(i, k + 1), id(i + 1, k + 1), id(i, k), id(i + 1, k + 1), id(i + 1, k));
  const far = (points: [number, number][]) => { const b = position.length / 3; for (const [x, z] of points) position.push(x, 0.005, z); index.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const { west, east, north, south } = FIELD;
  far([[west - 126, north], [west - 126, south], [west, south], [west, north]]);
  far([[west - 126, south], [west - 126, south + 180], [east + 24, south + 180], [east + 24, south]]);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  const n = position.length / 3, uv = new Float32Array(n * 2), normal = new Float32Array(n * 3), colour = new Float32Array(n * 3).fill(1);
  for (let i = 0; i < n; i++) { uv.set([position[i * 3], position[i * 3 + 2]], i * 2); normal[i * 3 + 1] = 1; }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("normal", new BufferAttribute(normal, 3));
  g.setAttribute("color", new BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();

  const soil = look.surface("soil") as MeshStandardNodeMaterial, grass = look.surface("grass") as MeshStandardNodeMaterial;
  const m = soil.clone() as MeshStandardNodeMaterial, noise: Texture = noiseTexture();
  m.name = "Maidan ground";
  const at: Node = (positionWorld as Node).xz, big: Node = texture(noise, at.mul(1 / 37)), mid: Node = texture(noise, at.mul(1 / 6.7)), fine: Node = texture(noise, at.mul(1 / 1.3));
  const r: Node = at.sub(vec2(TREE.x, TREE.z)).length();
  const worn: Node = smoothstep(27, 14, r.add(big.y.sub(0.5).mul(16)));
  const grows: Node = big.x.mul(0.62).add(mid.y.mul(0.38)).add(fine.z.sub(0.5).mul(0.3));
  const green: Node = smoothstep(0.42, 0.53, grows.sub(worn.mul(0.42))).toVar();
  // Laterite: rusty, with paler dust where it is walked hard.
  const earth: Node = (soil.colorNode as Node).rgb.mul(mix(vec3(1.32, 0.92, 0.7), vec3(1.65, 1.36, 1.1), worn.mul(mid.z)));
  const blades: Node = (grass.colorNode as Node).rgb.mul(mix(vec3(1.15, 1, 0.55), vec3(0.85, 0.95, 0.8), big.z)).mul(fine.x.mul(0.7).add(0.62));
  m.colorNode = vec4(mix(earth, blades, green) as Node, 1);
  const patch: Node = texture(noise, at.mul(1 / 3.1)).w;
  m.emissiveNode = ((soil.emissiveNode ?? vec3(0)) as Node).add((diffuseColor as Node).rgb.mul(treeLight(positionWorld)).mul(patch.mul(0.5).add(0.62)).mul(1.5));
  const mesh = new Mesh(g, m);
  mesh.name = "Maidan ground";
  mesh.receiveShadow = true;
  mesh.renderOrder = 4;
  return { mesh, triangles: index.length / 3 };
}
