// The people round the tree: flat pictures of our own street people from eight sides, always turned to the eye. Whoever comes close
// sees them step aside. Phones held up are the bright points among them.
import {
  BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, SRGBColorSpace, TextureLoader, Vector3, type Object3D,
} from "three/webgpu";
import { attribute, atan, cameraPosition, cameraViewMatrix, clamp, cos, dot, float, floor, fract, max, mix, normalize, positionGeometry, sin, smoothstep, texture, varying, vec2, vec3, vec4 } from "three/tsl";
import type { Look } from "../../core/types.ts";
import { fieldHeight, GATE, TREE } from "../../world/maidan/area.ts";
import { contact, random } from "../../world/street/kit.ts";
import { STALLS } from "./place.ts";
import { clock, lit, me, treeLight, veiled, type Node } from "./air.ts";
import sheet from "./crowd.webp";

const SIDES = 8, WHO = 8;
/** From the tree to the gate. */
const LANE = Math.atan2(GATE.x - TREE.x, GATE.z - TREE.z);

/** Where they stand: thick near the rope, in families further out, a few still coming from the gate. */
export function places(count: number) {
  const rand = random(2512), out: { x: number; z: number; face: number; who: number; size: number }[] = [];
  const free = (x: number, z: number) => !out.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.26) && !STALLS.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 2);
  for (let tries = 0; out.length < count && tries < count * 30; tries++) {
    const a = rand(0, 6.283), near = rand() < 0.62, r = near ? 7.4 + rand(0, 1) ** 1.6 * 9 : 13 + rand(0, 1) ** 1.2 * 24;
    // Hardly anybody comes alone: twos to fives, close together, a child only beside its people.
    const family = rand() < 0.12 ? 1 : Math.floor(rand(2, 5.4)), cx = TREE.x + Math.sin(a) * r, cz = TREE.z + Math.cos(a) * r;
    // A lane stays open towards the gate, for scooters and for those who come after.
    const lane = Math.abs(Math.atan2(Math.sin(a - LANE), Math.cos(a - LANE)));
    if (lane * r < 3.4) continue;
    for (let k = 0; k < family; k++) {
      const turn = a + k * 2.1, x = cx + (k ? Math.sin(turn) * rand(0.52, 0.86) : 0), z = cz + (k ? Math.cos(turn) * rand(0.52, 0.86) : 0);
      if (!free(x, z)) continue;
      // Most look at the tree, some at each other.
      const home = Math.atan2(TREE.x - x, TREE.z - z), own = family > 2 && k > 0 && rand() < 0.4, child = k > 1 && rand() < 0.42;
      out.push({ x, z, who: Math.floor(rand(0, WHO)), size: rand(0.92, 1.06) * (child ? rand(0.58, 0.74) : 1), face: own ? Math.atan2(cx - x, cz - z) + rand(-0.3, 0.3) : home + rand(-0.45, 0.45) });
    }
  }
  // One behind every stall, and two or three in front.
  STALLS.forEach(({ at: [x, z], yaw }, i) => {
    const s = Math.sin(yaw), c = Math.cos(yaw), put = (across: number, before: number, who: number, face: number, size = 1) => out.push({ x: x + s * before + c * across, z: z + c * before - s * across, who, size, face });
    put(rand(-0.4, 0.4), -0.95, (i * 3 + 1) % WHO, yaw);
    put(-0.7, 1.65, (i * 5 + 2) % WHO, yaw + Math.PI + 0.2); put(-0.05, 1.8, (i * 5 + 5) % WHO, yaw + Math.PI, i % 2 ? 0.66 : 1);
    if (i % 2) put(0.75, 1.6, (i + 4) % WHO, yaw + Math.PI - 0.3);
  });
  for (let k = 0; k < 26; k++) {
    const t = rand(0.04, 0.6), x = GATE.x + (TREE.x - GATE.x) * t + (rand() < 0.5 ? -1 : 1) * rand(3.4, 9), z = GATE.z + (TREE.z - GATE.z) * t;
    if (!free(x, z)) continue;
    out.push({ x, z, who: k % WHO, size: rand(0.92, 1.06), face: Math.atan2(TREE.x - x, TREE.z - z) + rand(-0.5, 0.5) });
  }
  return out;
}

export async function createCrowd(look: Look, count: number, evening: boolean) {
  const list = places(count), map = await new TextureLoader().loadAsync(sheet);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 4; map.flipY = false;
  const g = new InstancedBufferGeometry();
  // One card a metre wide and two high; x and y also say where in the picture.
  g.setAttribute("position", new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new Float32Array(list.length * 4), about = new Float32Array(list.length * 3);
  list.forEach(({ x, z, face, who, size }, i) => { at.set([x, fieldHeight(x, z), z, face], i * 4); about.set([who, size, (i * 0.61803) % 1], i * 3); });
  g.setAttribute("iAt", new InstancedBufferAttribute(at, 4));
  g.setAttribute("iAbout", new InstancedBufferAttribute(about, 3));
  g.instanceCount = list.length;

  const m = new MeshStandardNodeMaterial({ name: "Maidan crowd" });
  m.fog = false; m.roughnessNode = float(1); m.metalnessNode = float(0);
  const place: Node = attribute("iAt", "vec4"), self: Node = attribute("iAbout", "vec3"), p: Node = positionGeometry; // not positionLocal: that is the place after moving
  // Step aside for the player: straight away from him, up to a metre.
  const from: Node = place.xz.sub(me), apart: Node = from.length().max(0.01), aside: Node = from.div(apart).mul(smoothstep(1.7, 0.4, apart)).mul(1.05);
  const spot: Node = place.xz.add(aside), eye: Node = cameraPosition.xz.sub(spot), look2: Node = normalize(eye), right: Node = vec2(look2.y, look2.x.negate());
  const sway: Node = sin(clock.mul(self.z.mul(0.7).add(0.8)).add(self.z.mul(60))).mul(0.022).mul(p.y);
  const tall: Node = self.y.mul(2), wide: Node = self.y;
  // Nobody stands in the lens.
  const there: Node = smoothstep(0.35, 0.75, eye.length());
  m.positionNode = vec3(spot.x, place.y.sub(tall.mul(0.03)), spot.y).add(vec3(right.x, 0, right.y).mul(p.x.mul(wide).add(sway))).add(vec3(0, p.y.mul(tall).mul(there), 0));
  const turn: Node = (atan as Node)(eye.x, eye.y).sub(place.w).div(2 * Math.PI), side: Node = varying(floor(fract(turn).mul(SIDES).add(0.5)).mod(SIDES));
  const row: Node = varying(self.x), u: Node = varying(p.x.add(0.5)), v: Node = varying(p.y);
  const picture: Node = texture(map, vec2(floor(side.add(0.5)).add(clamp(u, 0.01, 0.99)).div(SIDES), floor(row.add(0.5)).add(clamp(v.oneMinus(), 0.004, 0.996)).div(WHO)));
  m.maskNode = picture.a.greaterThan(0.45);
  const screen: Node = smoothstep(0.9, 0.97, picture.r.min(picture.g).min(picture.b));
  // Everybody's shirt a little different, though only eight people were painted.
  const seed: Node = varying(self.z), dye: Node = vec3(sin(seed.mul(41)), sin(seed.mul(67).add(2)), sin(seed.mul(93).add(4))).mul(0.17).add(0.93);
  const albedo: Node = picture.rgb.div(max(picture.a, 0.2)).mul(dye).mul(0.62);
  m.colorNode = vec4(mix(albedo, vec3(0.02), screen), 1);
  const across: Node = varying((vec3 as Node)(right.x, 0, right.y)), towards: Node = varying((vec3 as Node)(look2.x, 0, look2.y));
  const round: Node = normalize(across.mul(u.sub(0.5).mul(2.6)).add(towards.mul(0.75)).add(vec3(0, 0.35, 0)));
  m.normalNode = normalize((cameraViewMatrix as Node).mul(vec4(round, 0)).xyz);
  const world: Node = varying(vec3(spot.x, place.y.add(p.y.mul(tall)), spot.y)), home: Node = normalize(vec3(TREE.x, 9, TREE.z).sub(world));
  const lamp: Node = treeLight(world).mul(clamp(dot(round, home).mul(0.65).add(0.42), 0.06, 1)).mul(2.7);
  // By day the open sky lights everybody's shaded side too.
  const sky: Node = evening ? vec3(0) : albedo.mul(vec3(0.42, 0.46, 0.54)).mul(round.y.mul(0.5).add(0.75));
  m.emissiveNode = albedo.mul(lamp).add(sky).add(vec3(0.75, 0.9, 1.25).mul(screen).mul(lit.mul(1.9).add(0.25)));
  m.outputNode = veiled(0.0022);
  void cos;
  const mesh = new Mesh(g, m) as Object3D as Mesh;
  mesh.name = "Maidan crowd"; mesh.frustumCulled = false;

  const shades = new InstancedMesh(contact(0.95, 0.75), look.surface("contact"), list.length), t = new Matrix4();
  list.forEach(({ x, z, size }, i) => {
    // In the evening the tree is the lamp: everybody's shadow lies long and away from it.
    const out = Math.atan2(x - TREE.x, z - TREE.z), long = evening ? 2.3 : 1, off = evening ? 0.6 * size : 0;
    t.makeRotationY(out).scale(new Vector3(size * (evening ? 0.8 : 1), 1, size * long)).setPosition(x + Math.sin(out) * off, fieldHeight(x, z) + 0.012, z + Math.cos(out) * off);
    shades.setMatrixAt(i, t);
  });
  shades.name = "Maidan crowd contacts"; shades.frustumCulled = false; shades.renderOrder = 6;
  return { mesh, shades, count: list.length };
}
