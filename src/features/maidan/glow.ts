// Soft light in the air, all in one drawing: the haze round the crown, the lamps of the road, the gate and the paper stars.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial } from "three/webgpu";
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, float, smoothstep, varying, vec3, vec4 } from "three/tsl";
import { lit, type Node } from "./air.ts";
import type { V } from "./tree.ts";

export interface Glow { at: V; size: number; colour: V; /** Fades out when the eye is nearer than this. */ near?: number; /** A pool of light lying on the ground. */ flat?: boolean }

export function createGlows(list: readonly Glow[]) {
  const position = new Float32Array(list.length * 12), corner = new Float32Array(list.length * 16), colour = new Float32Array(list.length * 12), index: number[] = [];
  list.forEach(({ at, size, colour: c, near = 0, flat }, i) => {
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => {
      position.set(at, i * 12 + k * 3); corner.set([x, y, size, flat ? -1 : near], i * 16 + k * 4); colour.set(c, i * 12 + k * 3);
    });
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(position, 3));
  g.setAttribute("aCorner", new BufferAttribute(corner, 4));
  g.setAttribute("aColour", new BufferAttribute(colour, 3));
  g.setIndex(index);
  const m = new MeshBasicNodeMaterial({ name: "Maidan glow" });
  m.transparent = true; m.depthWrite = false; m.blending = AdditiveBlending; m.fog = false;
  const c: Node = attribute("aCorner", "vec4"), at: Node = attribute("position", "vec3");
  const lies: Node = c.w.lessThan(0);
  const d: Node = at.sub(cameraPosition).length(), seen: Node = lies.select(float(1), smoothstep(c.w.mul(0.6), c.w.mul(1.6).add(0.01), d));
  // Out of sight it shrinks to nothing, so a glow over the whole picture costs nothing.
  const size: Node = c.z.mul(smoothstep(0, 0.02, seen));
  m.vertexNode = (cameraProjectionMatrix as Node).mul((cameraViewMatrix as Node).mul(vec4(at.add(lies.select(vec3(c.x, 0, c.y.negate()).mul(size), vec3(0))), 1)).add(lies.select(vec4(0), vec4(c.xy.mul(size), 0, 0))));
  const from: Node = varying(c.xy), r: Node = from.length(), fall: Node = smoothstep(1, 0, r);
  m.colorNode = vec4((varying(attribute("aColour", "vec3") as Node) as Node).mul(fall.mul(fall).mul(fall)).mul(varying(seen)).mul(lit.mul(0.999).add(float(0.001))), 1);
  const mesh = new Mesh(g, m);
  mesh.name = "Maidan glow";
  mesh.frustumCulled = false;
  mesh.renderOrder = 21;
  return mesh;
}
