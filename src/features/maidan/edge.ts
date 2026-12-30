// Where our map ends to the west and south: one dark line of far palms and roofs in the mist. Neutral, until the real edges are built.
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, type Texture } from "three/webgpu";
import { max, mix, smoothstep, texture, uv, vec2, vec3 } from "three/tsl";
import { noiseTexture } from "../../look/textures.ts";
import { TREE } from "../../world/maidan/area.ts";
import { day, mist, type Node } from "./air.ts";

/** Metres from the tree, how high, and from where to where (0 south, -90 west). */
const FAR = 215, HIGH = 26, FROM = -146, TO = 84, PARTS = 24;

export function createEdge() {
  const position = new Float32Array((PARTS + 1) * 6), at = new Float32Array((PARTS + 1) * 4), index: number[] = [];
  for (let k = 0; k <= PARTS; k++) {
    const a = ((FROM + ((TO - FROM) * k) / PARTS) * Math.PI) / 180, x = TREE.x + Math.sin(a) * FAR, z = TREE.z + Math.cos(a) * FAR;
    position.set([x, -1, z, x, HIGH, z], k * 6); at.set([k / PARTS, 0, k / PARTS, 1], k * 4);
    if (k) { const b = k * 2; index.push(b - 2, b - 1, b, b, b - 1, b + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(position, 3));
  g.setAttribute("uv", new BufferAttribute(at, 2));
  g.setIndex(index);
  const m = new MeshBasicNodeMaterial({ name: "Maidan edge" }), noise: Texture = noiseTexture(), u: Node = uv().x, v: Node = uv().y;
  m.fog = false; m.side = 2;
  // Two rows: a low even one of roofs and bushes, single crowns above it.
  const low: Node = texture(noise, vec2(u.mul(3.1), 0.37)).x, mid: Node = texture(noise, vec2(u.mul(9), 0.11)).y, fine: Node = texture(noise, vec2(u.mul(38), v.mul(0.16))).z;
  const line: Node = low.mul(0.16).add(smoothstep(0.48, 0.78, mid).mul(0.13)).add(fine.sub(0.5).mul(0.17)).add(0.12);
  m.maskNode = v.lessThan(max(line, 0.08));
  // The mist lies thickest on the ground.
  m.colorNode = (mist as Node).mul(day).mul(mix(vec3(0.95, 0.92, 0.89), vec3(0.44, 0.46, 0.52), smoothstep(0.02, 0.4, v)));
  const mesh = new Mesh(g, m);
  mesh.name = "Maidan edge"; mesh.frustumCulled = false;
  return mesh;
}
