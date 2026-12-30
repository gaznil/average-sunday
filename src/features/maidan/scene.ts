// Everything one sees on the way west and on the maidan. Built in small steps while the game goes on, then shown at once.
import { BufferAttribute, BufferGeometry, Group, Mesh, type MeshLambertNodeMaterial, type MeshStandardNodeMaterial, type Object3D } from "three/webgpu";
import { attribute, clamp, diffuseColor, exp, float, floor, fract, max, mix, normalWorldGeometry, positionLocal, sin, smoothstep, step, uv, varying, vec2, vec3 } from "three/tsl";
import type { Game } from "../../core/feature.ts";
import { fieldHeight, TREE } from "../../world/maidan/area.ts";
import { wayLamps } from "../../world/street/ends.ts";
import { clock, day, GOLD, ICE, lit, me, mist, pixel, veiled, wave, wind, type Node } from "./air.ts";
import { createCrowd } from "./crowd.ts";
import { createEdge } from "./edge.ts";
import { createGlows, type Glow } from "./glow.ts";
import { createGround } from "./ground.ts";
import { createStage } from "./stage.ts";
import { createStars, paperOf } from "./stars.ts";
import { createStrings } from "./strings.ts";
import { growTree, type TreeShape } from "./tree.ts";
import { createWalls } from "./walls.ts";

/** Gives the game a picture in between, so that building never holds one up for long. */
const breath = () => new Promise<void>((next) => requestAnimationFrame(() => setTimeout(next, 0)));

function geometry(parts: Record<string, [Float32Array, number]>, index?: Uint32Array) {
  const g = new BufferGeometry();
  for (const [name, [data, size]] of Object.entries(parts)) g.setAttribute(name, new BufferAttribute(data, size));
  if (index) g.setIndex(new BufferAttribute(index, 1));
  return g;
}

/** Bulbs on the leaf cards: nine places on each, about half of them used, never smaller than a pixel. */
function leafBulbs(p: Node) {
  const SIDE = 3, METRES = 2.3, seed: Node = varying((attribute("color", "vec3") as Node).x.mul(731.7)), at: Node = uv().mul(SIDE), id: Node = floor(at);
  const roll = (k: number): Node => fract(sin(id.x.mul(12.9898).add(id.y.mul(78.233)).add(seed).add(k)).mul(43758.5453));
  const metre = METRES / SIDE, from: Node = fract(at).sub(vec2(roll(0), roll(3.1)).mul(0.56).add(0.22)).mul(metre);
  // Measured in pixels of the picture, so a bulb stays round on a leaf seen from the side.
  const a: Node = (uv() as Node).dFdx().mul(METRES), b: Node = (uv() as Node).dFdy().mul(METRES), det: Node = a.x.mul(b.y).sub(b.x.mul(a.y)), whole: Node = det.abs().max(1e-9);
  const off: Node = vec2(b.y.mul(from.x).sub(b.x.mul(from.y)), a.x.mul(from.y).sub(a.y.mul(from.x))).div(whole).length();
  const px: Node = max(a.length(), b.length()).min(whole.sqrt().mul(2)), size: Node = max(float(0.036).div(px), 0.95), there: Node = step(0.42, roll(5.7));
  // A bulb drawn larger than it is gives less light, and beyond a few hundred metres they melt into one shimmer.
  const share: Node = float(0.036).div(px.mul(0.95)).min(1).pow(0.75), twinkle: Node = sin(clock.mul(roll(7.3).mul(2.2).add(0.6)).add(roll(9.1).mul(50))).mul(0.3).add(0.85);
  const tint: Node = mix(ICE, GOLD, max(wave(p), step(0.8, roll(11.9))));
  return { bulbs: smoothstep(size.mul(1.35), size.mul(0.55), off).mul(there).mul(share).mul(twinkle).mul(5.2), halo: exp(from.length().mul(-7.5)).mul(there).mul(twinkle), tint };
}

function createTree({ look }: Game, shape: TreeShape) {
  const group = new Group();
  // Light of the strings on wood and leaves, stronger where a string lies close: soft patches, never an even wash.
  const p: Node = positionLocal, n: Node = normalWorldGeometry;
  const patch: Node = clamp(p.x.mul(1.1).sin().mul(p.z.mul(0.93).add(p.y).sin()).mul(0.5).add(0.62), 0.12, 1.1);
  const colour: Node = mix(ICE, GOLD, wave(p).mul(0.6).add(0.1));
  const below: Node = clamp(n.y.mul(-0.5).add(0.6), 0, 1);

  const wood = (look.surface("bark") as MeshStandardNodeMaterial).clone() as MeshStandardNodeMaterial;
  wood.name = "Maidan wood"; wood.fog = false;
  wood.positionNode = p.add(wind(p));
  const trunk: Node = smoothstep(11, 2, p.y).mul(smoothstep(15, 2, p.xz.length()));
  const dayAmbient: Node = vec3(0.17, 0.175, 0.18);
  const nightUplight: Node = mix(colour.mul(patch.add(0.35)).mul(2), GOLD.mul(below.mul(0.7).add(0.5)).mul(3.4), trunk);
  wood.emissiveNode = (wood.emissiveNode as Node).add((diffuseColor as Node).rgb.mul(mix(dayAmbient, nightUplight, lit)));
  wood.outputNode = veiled(0.0014);
  const g = geometry({ position: [shape.wood.position, 3], normal: [shape.wood.normal, 3], uv: [shape.wood.uv, 2], color: [new Float32Array(shape.wood.position.length).fill(1), 3] }, shape.wood.index);
  group.add(new Mesh(g, wood));

  const green = (look.surface("leaves") as MeshLambertNodeMaterial).clone() as MeshLambertNodeMaterial;
  green.name = "Maidan leaves"; green.fog = false;
  green.positionNode = p.add(wind(p)).add(vec3(clock.mul(1.7).add(p.x.mul(1.3)).sin().mul(0.05), 0, clock.mul(1.3).add(p.z).sin().mul(0.05)));
  // Under a dome of leaves it is dim by day; by evening the strings light it from within.
  const inside: Node = smoothstep(9, 0, vec3(0, 17, 0).sub(p).length().sub(16)).mul(0.55);
  const { bulbs, halo, tint } = leafBulbs(p);
  let glow: Node = (green.emissiveNode as Node).mul(inside.oneMinus()).mul(day).mul(mix(float(1), float(0.55), lit));
  // Small bulbs sewn all through the leaves, worked out for each pixel: thousands more without a single triangle.
  glow = glow.add((diffuseColor as Node).rgb.mul(colour).mul(patch.mul(patch).mul(0.55).add(0.05).add(halo.mul(2.6))).mul(lit)).add(tint.mul(bulbs).mul(lit));
  green.maskNode = (green.maskNode as Node).or(bulbs.mul(lit).greaterThan(0.9));
  green.emissiveNode = glow;
  green.outputNode = veiled(0.0014);
  const shade = new Float32Array(shape.leaves.shade.length * 3);
  shape.leaves.shade.forEach((v, i) => shade.fill(v, i * 3, i * 3 + 3));
  group.add(new Mesh(geometry({ position: [shape.leaves.position, 3], normal: [shape.leaves.normal, 3], uv: [shape.leaves.uv, 2], color: [shade, 3] }), green));
  for (const mesh of group.children) mesh.castShadow = mesh.receiveShadow = true;
  group.position.set(TREE.x, 0, TREE.z);
  return { group, triangles: shape.wood.index.length / 3 + shape.leaves.position.length / 9 };
}

export async function createScene(game: Game) {
  const root = new Group(), glows: Glow[] = [];
  root.name = "Police Maidan";
  mist.value.set(0.36, 0.4, 0.46);
  const shape = await growTree(breath);
  const tree = createTree(game, shape); root.add(tree.group);
  await breath();
  const strings = createStrings(shape.strands); root.add(strings.mesh);
  await breath();
  const stars = createStars(shape.hooks); root.add(stars.mesh);
  await breath();
  const { walls, trees } = createWalls(game, glows); root.add(walls, trees);
  for (const mesh of trees.children as Mesh[]) {
    const own = (mesh.material as MeshLambertNodeMaterial).clone() as MeshLambertNodeMaterial;
    own.name = "Maidan shade trees"; own.emissiveNode = (own.emissiveNode as Node).mul(day);
    mesh.material = own;
  }
  await breath();
  const ground = createGround(game.look, !game.params.rain); root.add(ground.mesh, createEdge());
  await breath();
  const stage = createStage(game, glows); root.add(stage.root);
  await breath();
  const crowd = await createCrowd(game, 480); root.add(crowd.mesh, crowd.rigGroup, crowd.shades);
  // The air round the crown: a wide cool haze, a warm heart, and the trunk's own light.
  glows.push({ at: [TREE.x, 22, TREE.z], size: 95, colour: [0.05, 0.062, 0.09], near: 70 }, { at: [TREE.x, 14, TREE.z], size: 40, colour: [0.1, 0.066, 0.03], near: 50 }, { at: [TREE.x, 3.4, TREE.z], size: 8.5, colour: [0.2, 0.115, 0.04], near: 12 });
  glows.push({ at: [TREE.x, TREE.height + 1.6, TREE.z], size: 11, colour: [0.5, 0.36, 0.17], near: 24 }, { at: [TREE.x, TREE.height + 1.6, TREE.z], size: 30, colour: [0.42, 0.32, 0.17], near: 190 });
  shape.hooks.forEach(({ at, cord, size, kind }, i) => { if (kind === "star") glows.push({ at: [TREE.x + at[0], at[1] - cord - size, TREE.z + at[2]], size: size * 2.6, colour: paperOf(i).map((c) => c * 0.2 + 0.015) as [number, number, number], near: 5 }); });
  for (const [x, y, z] of wayLamps) glows.push({ at: [x, y, z], size: 1.5, colour: [0.7, 0.47, 0.23] }, { at: [x, 0.2, z], size: 9, colour: [0.12, 0.082, 0.042], flat: true });
  const glow = createGlows(glows);
  glow.visible = lit.value > 0.01;
  root.add(glow);
  root.traverse((o: Object3D) => { o.layers.set(1); const m = o as Mesh; if (m.isMesh && m.parent !== tree.group) m.castShadow = false; });
  let draws = 0, triangles = 0, isFar = false;
  root.traverse((o) => { const m = o as Mesh; if (m.isMesh) { draws++; triangles += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; } });
  return {
    root, draws, triangles, bulbs: strings.bulbs,
    get lit() { return lit.value; },
    /** The houses of the town hide the tree and what is round it from the junction; walls and trees along the road stay. */
    far(hidden: boolean) {
      isFar = hidden;
      for (const o of [tree.group, strings.mesh, stars.mesh, crowd.mesh, crowd.rigGroup, crowd.shades]) o.visible = !hidden;
      stage.far(hidden);
      glow.visible = !hidden && lit.value > 0.01;
    },
    update(dt: number, time: number, dusk: number, night: number) {
      clock.value = time;
      lit.value = night;
      day.value = 1 - dusk * 0.76 * night;
      mist.value.set(0.36 + (0.06 - 0.36) * night, 0.4 + (0.08 - 0.4) * night, 0.46 + (0.13 - 0.46) * night);
      glow.visible = !isFar && night > 0.01;
      strings.setNight(night);
      const { camera, renderer, player } = game;
      pixel.value = 2 * Math.tan((camera.fov * Math.PI) / 360) / renderer.domElement.height;
      me.value.set(player.p.x, player.p.z);
      stage.update(dt, time, night);
      crowd.update(dt);
    },
    horn: () => crowd.horn(),
    crowdRead: () => crowd.read(),
    stageRead: () => stage.read(),
    /** Height of the ground for things that stand on it. */
    fieldHeight,
  };
}
