import {
  CanvasTexture, Color, DoubleSide, MeshBasicNodeMaterial, MeshLambertNodeMaterial, MeshStandardNodeMaterial, SRGBColorSpace, Vector3, type Material, type Texture,
} from "three/webgpu";
import {
  abs, output, cameraPosition, cameraViewMatrix, clamp, cross, diffuseColor, dot, exp, float, floor, fract, instanceIndex, mix, normalize, normalLocal, normalWorldGeometry,
  positionLocal, positionViewDirection, positionWorld, pow, reflector, sin, smoothstep, step, texture, time, uniform, uv, vec2,
  vec3, vec4, vertexColor, renderGroup
} from "three/tsl";
import { fitted } from "../core/device.ts";
import { clockNightUniform } from "../core/clock.ts";
import type { SurfaceName } from "../core/types.ts";
import { rooms, spill } from "./rooms.ts";
import { canopy } from "./shade.ts";
import { leafTexture, loadMaps, noiseTexture, type SurfaceMaps } from "./textures.ts";

// TSL's published types reject many valid node combinations, so shader graphs are built untyped.
type Node = any;

/**
 * Colour for a solid surface. The shadow pass reads only `.a`, but would work out the whole colour to get it.
 * A fixed `.a` lets every solid thing share one tiny shadow program.
 */
function solid(color: Node): Node {
  const node: Node = vec4(color, 1);
  Object.defineProperty(node, "a", { value: float(1) });
  return node;
}

interface Spec {
  tex?: string;
  /** Metres covered by one repeat of the texture. */
  size?: number;
  /** Measured dry colour. The texture only supplies the variation around it. */
  color: string;
  /** How much of the texture's own variation to keep. */
  contrast?: number;
  bump?: number;
  /** Roughness when dry. */
  rough: number;
  metal?: number;
  /** 0 = sheds water (metal, glass), 1 = soaks and darkens (asphalt, soil, laterite). */
  porous: number;
  /** Large soft patches of lighter and darker colour. */
  patch?: number;
  /** Black algae running down from the top and green dirt rising from the ground. */
  grime?: number;
  /** Use the mesh's own coordinates, already in metres. Needed on round things. */
  ownUv?: boolean;
  puddles?: boolean;
  /** Laterite blocks: width and height in metres. */
  blocks?: [number, number];
}

const SPECS: Record<Exclude<SurfaceName, "leaves" | "lampWarm" | "glass" | "contact" | "window" | "spill">, Spec> = {
  asphalt: { tex: "asphalt_02", size: 2.6, color: "#4b4947", rough: 0.9, porous: 0.8, patch: 0.14, contrast: 1.7, bump: 1.1, puddles: true },
  marking: { tex: "asphalt_02", size: 3, color: "#b5afa8", rough: 0.75, porous: 0.5, patch: 0.4, contrast: 1.3, bump: 0.5 },
  kerb: { tex: "painted_concrete_02", size: 2, color: "#958f84", rough: 0.8, porous: 0.6, patch: 0.45, grime: 0.4 },
  kerbDark: { tex: "painted_concrete_02", size: 2, color: "#2b2a2b", rough: 0.75, porous: 0.4, patch: 0.4 },
  footpath: { tex: "red_brick_pavers", size: 1.8, color: "#75584c", rough: 0.85, porous: 0.9, patch: 0.4, puddles: true },
  soil: { tex: "red_dirt_mud_01", size: 1.5, color: "#6f5642", rough: 0.95, porous: 1, patch: 0.4, puddles: true },
  grass: { tex: "concrete_moss", size: 2.5, color: "#58681c", rough: 0.95, porous: 0.6, patch: 0.5, contrast: 1.6, bump: 1.6 },
  laterite: { tex: "red_dirt_mud_01", size: 1.1, color: "#33261f", rough: 0.95, porous: 0.8, patch: 0.5, bump: 1.3, grime: 0.5, ownUv: true, blocks: [0.42, 0.21] },
  wallWhite: { tex: "plastered_wall_04", size: 3.2, color: "#c9c6be", rough: 0.85, porous: 0.45, patch: 0.22, grime: 1 },
  wallGrey: { tex: "plastered_wall_04", size: 3.2, color: "#8f8b84", rough: 0.88, porous: 0.5, patch: 0.3, grime: 1 },
  concrete: { tex: "painted_concrete_02", size: 3, color: "#6a655f", rough: 0.9, porous: 0.7, patch: 0.45, grime: 0.9 },
  trimRed: { tex: "painted_concrete_02", size: 3, color: "#8a3734", rough: 0.6, porous: 0.3, patch: 0.3, grime: 0.4 },
  roofTile: { tex: "clay_roof_tiles_02", size: 2.5, color: "#6d4536", rough: 0.9, porous: 0.8, patch: 0.5 },
  shutter: { tex: "painted_metal_shutter", size: 2, color: "#4e4743", rough: 0.55, metal: 0.25, porous: 0.1, patch: 0.35, grime: 0.6 },
  metalYellow: { tex: "painted_concrete_02", size: 2, color: "#b88a2c", rough: 0.5, porous: 0.1, patch: 0.3 },
  metalDark: { tex: "painted_concrete_02", size: 2, color: "#35322f", rough: 0.55, metal: 0.4, porous: 0.1, patch: 0.4 },
  metalBlue: { tex: "painted_concrete_02", size: 2, color: "#3f6b9a", rough: 0.55, porous: 0.1, patch: 0.3 },
  tarpBlue: { tex: "plastered_wall_04", size: 1, color: "#2c5f97", rough: 0.45, porous: 0.05, patch: 0.3 },
  paint: { tex: "painted_concrete_02", size: 2, color: "#d0cdc8", rough: 0.32, porous: 0, patch: 0.12, contrast: 0.4, bump: 0.1 },
  wood: { tex: "bark_willow_02", size: 1.5, color: "#5c4433", rough: 0.8, porous: 0.6, patch: 0.3, bump: 0.3, contrast: 0.5 },
  bark: { tex: "bark_willow_02", size: 1.8, color: "#463e36", rough: 0.95, porous: 0.8, patch: 0.4, bump: 1.4, ownUv: true },
  statue: { tex: "painted_concrete_02", size: 1, color: "#24221f", rough: 0.64, metal: 0.2, porous: 0.1, patch: 0.4 },
  wire: { color: "#1b1a19", rough: 0.6, porous: 0 },
  rubber: { color: "#1f1e1e", rough: 0.85, porous: 0.2 },
};

/** Where the glare on wet ground starts to be held back, and how much brighter it may still get. The road stays a dark, matt band. */
const GLARE = { from: 0.09, room: 0.13 };

export interface Weather {
  /** 0 dry, 1 soaked. */
  wet: Node;
  /** 0 no rain falling, 1 raining. */
  rain: Node;
  sunDirection: Vector3;
  sunColor: Color;
  shade: Color;
  /** Lamps are on. */
  evening: boolean;
}

export interface Library {
  surface(name: SurfaceName): Material;
  sign(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): Material;
  glow(at: Vector3, color: string, strength: number, reach: number): void;
  /** Lies on the road plane. Must be in the scene for the wet road to mirror things. */
  mirror: Node | null;
  setMirror(on: boolean): void;
}

export async function createMaterials(weather: Weather, withMirror: boolean): Promise<Library> {
  const names = [...new Set(Object.values(SPECS).flatMap((spec) => spec.tex ?? []))];
  const maps = new Map<string, SurfaceMaps>();
  await Promise.all(names.map(async (name) => maps.set(name, await loadMaps(name))));
  const noise = noiseTexture();
  const mirror: Node | null = withMirror ? reflector({ resolutionScale: 0.35, generateMipmaps: true, bounces: false }) : null;
  const mirrorStrength = uniform(withMirror ? 1 : 0).setGroup(renderGroup);
  const cache = new Map<SurfaceName, Material>();
  const lampAt = uniform(new Vector3()).setGroup(renderGroup), lampColor = uniform(new Color(0, 0, 0)).setGroup(renderGroup), lampReach = uniform(1).setGroup(renderGroup);

  /** Light from the one lamp pool. Reads the finished colour, tint included, or dark steel would glow like cream plastic. */
  function lampPool(normal: Node): Node {
    const to: Node = (lampAt as Node).sub(positionWorld);
    const square: Node = dot(to, to);
    const fade: Node = clamp(float(1).sub(square.div((lampReach as Node).mul(lampReach))), 0, 1);
    const facing: Node = clamp(dot(normal, normalize(to)), 0, 1).mul(0.85).add(0.15);
    return (diffuseColor as Node).rgb.mul(lampColor).mul(fade.mul(fade)).mul(facing).div(square.add(0.7));
  }

  /** Flat axes for this face, so walls at any angle are textured in true metres without coordinates. */
  function frame(ownUv: boolean) {
    const n: Node = normalize(normalWorldGeometry);
    const flat: Node = step(0.7, abs(n.y));
    const along: Node = normalize(cross(vec3(0, 1, 0), n).add(vec3(1e-5, 0, 0)));
    const t: Node = mix(along, vec3(1, 0, 0), flat);
    const b: Node = mix(vec3(0, 1, 0), vec3(0, 0, -1), flat);
    const metres: Node = ownUv ? uv() : vec2(dot(positionWorld, t), dot(positionWorld, b));
    return { n, t, b, metres };
  }

  function ripples(metres: Node): Node {
    // Rings from rain drops: each 0.5 m cell drops at its own moment. Returns a slope to tilt the water with.
    const cell: Node = floor(metres.mul(2));
    const spot: Node = texture(noise, cell.mul(0.137)).xy.mul(0.6).add(0.2);
    const toDrop: Node = fract(metres.mul(2)).sub(spot);
    const age: Node = fract(time.mul(1.1).add(texture(noise, cell.mul(0.271)).z.mul(7)));
    const distance: Node = toDrop.length();
    const ring: Node = sin(distance.sub(age.mul(0.5)).mul(60)).mul(exp(abs(distance.sub(age.mul(0.5))).mul(-28)));
    return toDrop.div(distance.add(0.01)).mul(ring).mul(age.oneMinus()).mul(weather.rain).mul(0.5);
  }

  function build(spec: Spec): Material {
    const material = new MeshStandardNodeMaterial();
    material.vertexColors = true;
    const { n, t, b, metres } = frame(spec.ownUv === true);
    const target = new Color(spec.color);
    const wide: Node = texture(noise, metres.mul(1 / 11));
    const close: Node = texture(noise, metres.mul(1 / 2.3));

    let color: Node = vec3(target.r, target.g, target.b);
    let rough: Node = float(spec.rough);
    let slope: Node = vec2(0);
    let occlusion: Node = float(1);
    let reflection: Node = vec3(0), stones: Node = float(1);
    if (spec.tex) {
      const map = maps.get(spec.tex)!;
      const at: Node = metres.div(spec.size!);
      const relative: Node = texture(map.col, at).rgb.div(vec3(map.mean.r, map.mean.g, map.mean.b));
      color = color.mul(mix(vec3(1), relative, spec.contrast ?? 1).max(0.12));
      if (spec === SPECS.asphalt) stones = clamp(relative.g, 0.35, 1.7);
      const arm: Node = texture(map.arm, at);
      occlusion = arm.r;
      rough = clamp(arm.g.sub(0.6).mul(0.5).add(spec.rough), 0.08, 1);
      slope = texture(map.nor, at).xy.mul(2).sub(1).mul(spec.bump ?? 0.7);
    }
    color = color.mul(wide.x.sub(0.5).mul(2 * (spec.patch ?? 0.2)).add(1)).mul(close.y.sub(0.5).mul(0.25).add(1));

    if (spec === SPECS.asphalt) {
      // Years of digging and mending: squares of newer tar with a dark seam, and long cracks. At speed these are what rushes past.
      const turned: Node = vec2(metres.x.mul(0.82).add(metres.y.mul(0.57)), metres.y.mul(0.82).sub(metres.x.mul(0.57))).div(vec2(3.1, 1.9));
      const which: Node = texture(noise, floor(turned).mul(vec2(0.173, 0.291)));
      const mended: Node = step(0.6, which.w);
      const rim: Node = vec2(0.5).sub(abs(fract(turned).sub(0.5))).mul(vec2(3.1, 1.9)).add(close.zw.sub(0.5).mul(0.16));
      const inside: Node = smoothstep(0.1, 0.13, rim.x.min(rim.y));
      const seam: Node = smoothstep(0.05, 0.1, rim.x.min(rim.y)).mul(inside.oneMinus());
      color = color.mul(mix(float(1), which.x.mul(1.5).add(0.15), inside.mul(mended))).mul(seam.mul(mended).mul(0.55).oneMinus());
      const crack: Node = smoothstep(0.012, 0.003, abs(wide.w.add(close.x.sub(0.5).mul(0.07)).sub(0.5))).mul(smoothstep(0.45, 0.6, close.y.mul(0.4).add(wide.x.mul(0.6))));
      color = color.mul(crack.mul(0.7).oneMinus());
      stones = stones.mul(crack.mul(0.6).oneMinus()).mul(mix(float(1), which.x.mul(0.8).add(0.6), inside.mul(mended)));
    }

    if (spec.blocks) {
      const [bw, bh] = spec.blocks;
      const row: Node = floor(metres.y.div(bh));
      const shifted: Node = vec2(metres.x.div(bw).add(row.mul(0.5)), metres.y.div(bh));
      const inside: Node = fract(shifted);
      const edge: Node = vec2(0.5).sub(abs(inside.sub(0.5))).mul(vec2(bw, bh));
      const joint: Node = smoothstep(0.004, 0.018, edge.x.min(edge.y).add(close.z.sub(0.5).mul(0.012)));
      const own: Node = texture(noise, floor(shifted).mul(vec2(0.173, 0.291))).w;
      color = color.mul(own.sub(0.5).mul(0.9).add(1)).mul(mix(float(0.66), float(1), joint));
      occlusion = occlusion.mul(mix(float(0.6), float(1), joint));
    }

    if (spec.grime) {
      const wall: Node = smoothstep(0.7, 0.3, abs(n.y));
      // Dirt gathers where water does: builders darken the mesh under sills, ledges and parapets, and every storey line leaks a little.
      const level: Node = fract(positionWorld.y.add(close.z.mul(0.5)).div(3.4));
      const storey: Node = smoothstep(0.62, 0.9, level).mul(smoothstep(1, 0.9, level)).mul(0.6);
      const gather: Node = clamp(smoothstep(0.96, 0.6, (vertexColor() as Node).g).max(storey), 0, 1);
      const streak: Node = texture(noise, vec2(metres.x.mul(1.5), metres.y.mul(0.07))).x;
      const algae: Node = smoothstep(0.4, 0.75, streak.mul(0.7).add(close.x.mul(0.35))).mul(0.6 * spec.grime).mul(gather.mul(0.9).add(0.1));
      // Single drips, a few centimetres wide, each with its own length.
      const drip: Node = texture(noise, vec2(metres.x.mul(0.9), metres.y.mul(0.016))).z;
      const drips: Node = smoothstep(0.56, 0.68, drip.add(gather.mul(0.1))).mul(gather).mul(0.7 * spec.grime);
      const foot: Node = smoothstep(1.1, 0, positionWorld.y.sub(close.z.mul(0.45))).mul(0.6 * spec.grime);
      color = mix(color, color.mul(vec3(0.34, 0.35, 0.31)), algae.max(drips).mul(wall));
      color = mix(color, color.mul(vec3(0.42, 0.42, 0.28)), foot.mul(wall));
      // Paint gone in ragged islands, showing the grey plaster below.
      const ragged: Node = texture(noise, metres.mul(1.05)).w.mul(0.6).add(texture(noise, metres.mul(4.3)).x.mul(0.4)).add(gather.mul(0.06)).add(foot.mul(0.02));
      const lost: Node = smoothstep(0.7, 0.725, ragged).mul(wall).mul(0.5 * spec.grime);
      color = mix(color, vec3(0.27, 0.25, 0.22).mul(close.x.mul(0.6).add(0.7)), lost);
    }

    if (spec.blocks) {
      const height: Node = positionWorld.y.sub(close.z.mul(0.9));
      const moss: Node = smoothstep(1.3, 0.1, height).mul(smoothstep(0.35, 0.65, wide.x.mul(0.5).add(close.y.mul(0.5)))).mul(0.8);
      color = mix(color, vec3(0.045, 0.06, 0.014).mul(close.x.add(0.5)), moss);
    }

    const upward: Node = smoothstep(0.6, 0.95, n.y);
    const exposure: Node = mix(float(0.45), float(1), upward);
    const wet: Node = weather.wet.mul(exposure);
    color = color.mul(mix(float(1), float(1 - 0.5 * spec.porous), wet));
    rough = mix(rough, rough.mul(spec === SPECS.asphalt ? stones.mul(-0.12).add(0.86) : mix(0.72, 0.5, close.w)), wet.mul(mix(0.5, 1, spec.porous)));

    if (spec.puddles) {
      const low: Node = wide.y.mul(0.72).add(close.z.mul(0.28));
      // Paving drains better than the worn road, so it holds fewer puddles.
      const line = spec === SPECS.asphalt ? 0.64 : 0.7;
      const puddle: Node = smoothstep(line, line + (spec === SPECS.asphalt ? 0.05 : 0.2), low.add(stones.sub(1).mul(-0.02))).mul(upward).mul(weather.wet);
      color = color.mul(mix(1, 0.62, puddle));
      rough = mix(rough, spec === SPECS.asphalt ? 0.16 : 0.1, puddle);
      slope = slope.mul(mix(float(1), float(0.05), puddle)).add(ripples(metres).mul(puddle.mul(0.75).add(0.1)));
      if (mirror && spec === SPECS.asphalt) {
        const node: Node = mirror.sample(mirror.uvNode.add(slope.mul(vec2(0.05, 0.2))).add(close.xy.sub(0.5).mul(0.012)));
        const facing: Node = clamp(dot(positionViewDirection, cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz), 0, 1);
        const fresnel: Node = pow(facing.oneMinus(), 5).mul(0.98).add(0.02);
        // The film of water on damp road mirrors too, drawn out into streaks by the grain. Standing water mirrors fully.
        const amount: Node = fresnel.mul(mix(stones.mul(0.2).mul(weather.wet), 0.92, puddle)).mul(upward).mul(mirrorStrength);
        // The sky round the sun is far brighter than anything else: hold it back, or the whole road turns white.
        const light: Node = dot(node.rgb, vec3(0.3, 0.59, 0.11)).toVar();
        // A dull sky on dark road reads as blue paint. Take most of that blue out and let the lamps keep their colour.
        const cool: Node = smoothstep(0, 0.12, node.b.sub(node.r));
        const seen: Node = mix(node.rgb, vec3(light).mul(vec3(1.02, 1, 0.97)), cool.mul(0.85)).div(light.mul(0.55).add(0.9));
        reflection = seen.mul(amount);
        color = color.mul(amount.oneMinus());
        // The mirror already shows the sky, so the sky light on the road itself is turned down.
        occlusion = occlusion.mul(mix(float(1), float(0.62), weather.wet.mul(upward).mul(mirrorStrength)));
        (material as Node).envMapIntensity = 1;
      }
    }

    const world: Node = normalize(n.add(t.mul(slope.x)).add(b.mul(slope.y)));
    material.normalNode = normalize(cameraViewMatrix.mul(vec4(world, 0)).xyz);
    material.emissiveNode = reflection.add(lampPool(world));
    material.colorNode = solid(clamp(color, vec3(0), vec3(1)));
    material.roughnessNode = rough;
    material.metalnessNode = float(spec.metal ?? 0);
    material.aoNode = occlusion;
    if (spec.puddles) {
      // Towards the low sun, wet ground shines past white and loses its grain. Press the glare down softly, darker parts stay as they are.
      const lit: Node = (output as Node).rgb, light: Node = dot(lit, vec3(0.2126, 0.7152, 0.0722)).max(1e-4);
      // Dry ground does not glare: there the sun may show, or its shadows disappear.
      const from: Node = mix(float(0.6), float(GLARE.from), weather.wet);
      const over: Node = light.sub(from).max(0);
      // The limit follows the stones, or a road towards the sun turns into a flat sheet of sand. On the road no soft noise here: it reads as smudges.
      const worn: Node = spec === SPECS.asphalt ? stones.mul(0.6) : wide.z.mul(0.5).add(close.w.mul(0.5)).sub(0.25).mul(2).clamp(0, 1).mul(0.75).add(0.3);
      const room: Node = worn.mul(mix(float(0.9), float(GLARE.room), weather.wet));
      (material as Node).outputNode = vec4(lit.mul(canopy(noise)).mul(light.min(from).add(exp(over.div(room.negate())).oneMinus().mul(room)).div(light)), (output as Node).a);
    }
    // Wires get thicker with distance so they never fall between pixels and turn into dots.
    if (spec === SPECS.wire) material.positionNode = positionLocal.add(normalLocal.mul(cameraPosition.sub(positionWorld).length().mul(0.00045)));
    return material;
  }

  function leaves(): Material {
    // Matt on purpose: with reflections, a crown of flat cards shines like grey paper. Also cheaper.
    const material = new MeshLambertNodeMaterial();
    material.side = DoubleSide;
    material.vertexColors = true;
    const map: Node = texture(leafTexture(), uv());
    // A mask, not alphaTest: only the mask also cuts the leaves out of the shadow.
    // Far away the small leaves melt into half-clear pixels; the limit goes down with them, or a tree gets bald with distance.
    const grain: Node = uv().dFdx().length().max(uv().dFdy().length()).mul(1024).max(1).log2();
    material.maskNode = map.a.greaterThan(grain.mul(-0.055).add(0.5).max(0.2));
    const tone: Node = texture(noise, positionWorld.xz.mul(0.23).add(positionWorld.y.mul(0.17)));
    // Pulled towards a dusty olive: the picture grade makes pure green glare.
    const olive: Node = mix(map.rgb, vec3(dot(map.rgb, vec3(0.3, 0.59, 0.11))).mul(vec3(1.12, 1.05, 0.62)), 0.5);
    const color: Node = olive.mul(tone.x.mul(0.7).add(0.6));
    material.colorNode = solid(color);
    // Leaves shade each other: the tops see the sky, the undersides mostly see other leaves.
    const open: Node = normalize(normalWorldGeometry).y.mul(0.5).add(0.5).mul(tone.y.mul(0.5).add(0.6));
    const sky: Node = color.mul(uniform(weather.shade)).mul(open.mul(0.9).add(0.12));
    // Sun shining through thin leaves when looking towards it.
    const sun: Node = cameraViewMatrix.mul(vec4(uniform(weather.sunDirection), 0)).xyz;
    const through: Node = pow(clamp(dot(positionViewDirection.negate(), sun), 0, 1), 3);
    material.emissiveNode = color.mul(vec3(1.1, 1.15, 0.45)).mul(uniform(weather.sunColor)).mul(through.mul(0.5).add(0.02)).mul(tone.y).add(sky);
    const sway: Node = sin(time.mul(1.3).add(positionLocal.x.mul(0.8)).add(positionLocal.z.mul(0.6)).add(instanceIndex.toFloat()));
    material.positionNode = positionLocal.add(vec3(sway.mul(0.025), sway.mul(0.012), sway.mul(0.018)).mul(uv().y));
    return material;
  }

  function glass(): Material {
    const material = new MeshStandardNodeMaterial();
    material.vertexColors = true;
    const { metres } = frame(false);
    const dust: Node = texture(noise, metres.mul(0.4)).x;
    material.colorNode = solid(mix(vec3(0.012, 0.016, 0.018), vec3(0.09, 0.085, 0.075), dust.mul(0.5)));
    material.roughnessNode = dust.mul(0.22).add(0.06);
    material.aoNode = float(0.45);
    material.metalnessNode = float(0);
    return material;
  }

  function lamp(): Material {
    const material = new MeshStandardNodeMaterial();
    material.colorNode = solid(vec3(1, 0.8, 0.5));
    material.emissiveNode = vec3(9, 4.6, 1.5).mul(mix(float(0.04), float(1), clockNightUniform()));
    return material;
  }

  function contact(): Material {
    const material = new MeshBasicNodeMaterial();
    material.transparent = true;
    material.depthWrite = false;
    material.fog = false;
    // Depth nudge: at a distance the patch and the ground a centimetre below would flicker.
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -40;
    // Between an oval and a box, so it also reaches the corners of square things.
    const side: Node = abs(uv().sub(0.5).mul(2));
    const out: Node = pow(pow(side.x, 3).add(pow(side.y, 3)), 1 / 3);
    material.colorNode = vec3(0.01, 0.01, 0.012);
    material.opacityNode = smoothstep(0.42, 1, out).oneMinus().mul(0.85);
    return material;
  }

  function surface(name: SurfaceName): Material {
    let material = cache.get(name);
    if (!material) {
      material = name === "leaves" ? leaves() : name === "glass" ? glass() : name === "lampWarm" ? lamp() : name === "contact" ? contact() : name === "spill" ? spill() : name === "window" ? rooms(weather.evening, (metres) => texture(noise, metres.mul(0.4)).x) : build(SPECS[name]);
      material.name = name;
      cache.set(name, material);
    }
    return material;
  }

  function sign(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): Material {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext("2d")!, w, h);
    const picture: Texture = new CanvasTexture(fitted(canvas));
    picture.colorSpace = SRGBColorSpace;
    picture.anisotropy = 8;
    const material = new MeshStandardNodeMaterial();
    material.vertexColors = true;
    const { metres } = frame(false);
    const streak: Node = texture(noise, vec2(metres.x.mul(1.9), metres.y.mul(0.06))).x;
    const patch: Node = texture(noise, metres.mul(0.21)).y;
    const print: Node = texture(picture, uv()).rgb;
    // Sun-faded print: less colour, a little lighter, with rain streaks.
    const faded: Node = mix(print, vec3(dot(print, vec3(0.3, 0.59, 0.11))).mul(0.9).add(0.04), patch.mul(0.25).add(0.08));
    material.colorNode = solid(faded.mul(mix(float(1), float(0.84), smoothstep(0.55, 0.9, streak))).mul(0.85));
    material.roughnessNode = mix(float(0.55), float(0.35), weather.wet);
    material.metalnessNode = float(0);
    return material;
  }

  function glow(at: Vector3, color: string, strength: number, reach: number): void {
    lampAt.value.copy(at);
    lampColor.value.set(color).multiplyScalar(strength);
    lampReach.value = reach;
  }

  function setMirror(on: boolean): void {
    mirrorStrength.value = mirror && on ? 1 : 0;
  }

  return { surface, sign, glow, mirror, setMirror };
}
