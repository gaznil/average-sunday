// Bare red earth, as on the real ground, and the light of the tree on it. Its details come in the next part (docs/briefs/35-police-maidan.md).
// Shape in field.ts, sizes in world/maidan/area.ts.
import { BufferAttribute, BufferGeometry, Mesh, type MeshStandardNodeMaterial, type Texture } from "three/webgpu";
import { diffuseColor, float, max, mix, positionWorld, smoothstep, texture, vec2, vec3, vec4 } from "three/tsl";
import type { Look } from "../../core/types.ts";
import { noiseTexture } from "../../look/textures.ts";
import { TREE } from "../../world/maidan/area.ts";
import { treeLight, type Node } from "./air.ts";
import { corner, GRID, SPAN } from "./field.ts";

export function createGround(look: Look, dry: boolean) {
  const { across, along } = GRID;
  // One ring of far field round the built part, out into the mist.
  const position: number[] = [], index: number[] = [];
  for (let i = 0; i <= across; i++) for (let k = 0; k <= along; k++) position.push(...corner(i, k));
  const id = (i: number, k: number) => i * (along + 1) + k;
  for (let i = 0; i < across; i++) for (let k = 0; k < along; k++) index.push(id(i, k), id(i, k + 1), id(i + 1, k + 1), id(i, k), id(i + 1, k + 1), id(i + 1, k));
  const far = (points: [number, number][], y = 0.005) => { const b = position.length / 3; for (const [x, z] of points) position.push(x, y, z); index.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const { west, east, south } = SPAN;
  far([[west - 126, -58], [west - 126, south], [west, south], [west, -86]]);
  far([[west - 126, south], [west - 126, south + 180], [east + 70, south + 180], [east + 70, south]]);
  // Under the road and north of it, out into the mist.
  far([[west - 126, -290], [west - 126, -58], [-150, -58], [-150, -290]], -0.03);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  const n = position.length / 3, uv = new Float32Array(n * 2), normal = new Float32Array(n * 3), colour = new Float32Array(n * 3).fill(1);
  for (let i = 0; i < n; i++) { uv.set([position[i * 3], position[i * 3 + 2]], i * 2); normal[i * 3 + 1] = 1; }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("normal", new BufferAttribute(normal, 3));
  g.setAttribute("color", new BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();

  const soil = look.surface("soil") as MeshStandardNodeMaterial;
  const m = soil.clone() as MeshStandardNodeMaterial, noise: Texture = noiseTexture();
  m.name = "Maidan ground";
  const at: Node = (positionWorld as Node).xz, big: Node = texture(noise, at.mul(1 / 37)), mid: Node = texture(noise, at.mul(1 / 6.7)), fine: Node = texture(noise, at.mul(1 / 1.3));
  const r: Node = at.sub(vec2(TREE.x, TREE.z)).length();
  // Walked hard and dusty under the tree, darker and damp in slow patches further out, a scatter of gravel everywhere.
  const worn: Node = smoothstep(34, 12, r.add(big.y.sub(0.5).mul(22))), damp: Node = smoothstep(0.5, 0.72, big.x.mul(0.6).add(mid.y.mul(0.4)));
  const red: Node = mix(vec3(1.72, 1.12, 0.86), vec3(2.05, 1.5, 1.2), max(worn.mul(0.7), mid.z.mul(0.55)));
  m.colorNode = vec4((soil.colorNode as Node).rgb.mul(red).mul(mix(float(1.08), float(0.74), damp)).mul(fine.x.mul(0.34).add(0.84)) as Node, 1);
  // It dries fast: no standing water unless it rains.
  if (dry) m.roughnessNode = float(0.96);
  const patch: Node = texture(noise, at.mul(1 / 3.1)).w;
  m.emissiveNode = ((soil.emissiveNode ?? vec3(0)) as Node).add((diffuseColor as Node).rgb.mul(treeLight(positionWorld)).mul(patch.mul(0.5).add(0.62)).mul(5.8));
  const mesh = new Mesh(g, m);
  mesh.name = "Maidan ground";
  mesh.receiveShadow = true;
  mesh.renderOrder = 4;
  return { mesh, triangles: index.length / 3 };
}
