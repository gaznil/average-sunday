// Two static draw calls for Caltex Christmas:
// 1. ChristmasRainTreeLights — ONE InstancedMesh wrapping the rain tree trunk, heavy arms and umbrella crown.
// 2. ChristmasStreetDecor — ONE merged mesh for parapet & pole light strings (wires + glowing mini-lamps),
//    the roadside crib (straw, thatch hut, clay figures & star) by the tea stall, and Thalassery plum cakes at Sheen Bakery.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SphereGeometry, Vector3,
} from "three/webgpu";
import {
  attribute, float, mix, sin, uniform, vec4, vertexColor, renderGroup
} from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Collider } from "../../core/types.ts";
import { NOT_MIRRORED } from "../../look/light.ts";
import { map } from "../../world/street/geo.ts";
import { bar, box, cable, cylinder, matrix, move, random, type Point3 } from "../../world/street/kit.ts";
import {
  building, byBuilding, electricPoles, indianOilCanopyId, PAVEMENT, rainTree, roadPoles,
} from "../../world/street/placements.ts";
import { CORNER_SHOP } from "../../world/buildings/names.ts";

type Node = any;

const CORNER_BUILDING_ID = 532550301;
const CIVIL_STATION_ID = 532563629;

/** Exact cluster layout from src/world/street/tree.ts so fairy lights hug the actual trunk, arms and dome. */
const TREE_CLUSTERS: readonly [number, number, number, number][] = [
  [0.3, 4.2, 8.3, 3.9],
  [1.8, 4.6, 6.7, 3.1],
  [3.1, 2.6, 9.1, 3.3],
  [4.4, 5.6, 7.5, 4.2],
  [5.5, 2.6, 6.4, 2.4],
];

/** Exact trunk radius profile from src/world/street/tree.ts lathe profile. */
function treeTrunkRadius(y: number): number {
  const pts: [number, number][] = [[0.98, -0.05], [0.72, 0.2], [0.58, 0.6], [0.53, 1.6], [0.6, 2.4], [0.45, 2.85], [0, 3]];
  for (let i = 1; i < pts.length; i++) {
    if (y <= pts[i][1]) {
      const t = (y - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1]);
      return pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t;
    }
  }
  return 0.45;
}

/** Tiny 8-triangle diamond bulb geometry for instancing on the rain tree. */
function bulbDiamondGeometry(r = 0.042): BufferGeometry {
  const pts: number[] = [];
  const top: Point3 = [0, r * 1.25, 0], bot: Point3 = [0, -r * 1.25, 0];
  const ring: Point3[] = [
    [r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r],
  ];
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4];
    pts.push(...top, ...b, ...a);
    pts.push(...bot, ...a, ...b);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3));
  g.computeVertexNormals();
  return g;
}

/** Build the rain tree fairy-light wrap as ONE InstancedMesh (1 draw call). */
export function createRainTreeLights(evening: boolean) {
  const rand = random(2026);
  const treeWorld = matrix([rainTree.x, rainTree.y ?? 0.1, rainTree.z], rainTree.yaw);
  const items: { x: number; y: number; z: number; scale: number; rgb: [number, number, number]; phase: number }[] = [];

  const coolPalette: [number, number, number][] = [
    [0.55, 0.84, 1.35], // Ice blue (echoing Kochi's lit rain tree)
    [0.75, 0.96, 1.30], // Crisp blue-white
    [1.15, 1.18, 1.25], // Pure cool white
    [1.25, 0.95, 0.48], // Warm gold fairy strand
  ];
  const warmAccent: [number, number, number][] = [
    [1.55, 1.05, 0.32], // Warm gold accent orb
    [1.45, 0.34, 0.24], // Festive crimson accent
    [1.50, 1.35, 0.88], // Warm white star orb
  ];

  const pushLocal = (lx: number, ly: number, lz: number, scale: number, rgb: [number, number, number]) => {
    const v = new Vector3(lx, ly, lz).applyMatrix4(treeWorld);
    items.push({ x: v.x, y: v.y, z: v.z, scale, rgb, phase: rand(0, Math.PI * 2) });
  };

  // 1. Trunk spiral wraps (6 helical bands from y = 0.35 up to the fork at y = 2.82).
  for (let strand = 0; strand < 6; strand++) {
    const baseA = (strand / 6) * Math.PI * 2;
    const isGold = strand % 2 === 0;
    const steps = 64;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const y = 0.34 + t * 2.46;
      const a = baseA + t * Math.PI * 6.5;
      const r = treeTrunkRadius(y) + 0.055;
      const rgb: [number, number, number] = isGold ? [1.32, 0.96, 0.40] : [0.68, 0.90, 1.32];
      pushLocal(Math.sin(a) * r, y, Math.cos(a) * r, 0.95, rgb);
    }
  }

  // 2. Heavy arms wrapped in spirals + wide umbrella crown & hanging fairy-light curtains.
  const treeRand = random(41); // Matches src/world/street/tree.ts arm jitter!
  for (let i = 0; i < 5; i++) { treeRand(-0.3, 0.3); treeRand(1.3, 2.1); treeRand(0.75, 1); }

  for (let ci = 0; ci < TREE_CLUSTERS.length; ci++) {
    const [bearing, reach, height, radius] = TREE_CLUSTERS[ci];
    const point = (r: number, y: number, turn = 0): Vector3 =>
      new Vector3(Math.sin(bearing + turn) * r, y, Math.cos(bearing + turn) * r);
    const fork = point(0.15, 2.3);
    const elbow = point(reach * 0.35, 2.4 + (height - 3.4) * 0.6, treeRand(-0.2, 0.2));
    const end = point(reach, height - radius * 0.35, treeRand(-0.08, 0.08));
    treeRand(0.8, 1.05);
    // Advance treeRand similarly to stay deterministic (cluster pads don't affect arm path).

    // Wrap lights spirally along the two arm segments: fork -> elbow -> end.
    const armRadius = 0.2 + radius * 0.06;
    const segs: [Vector3, Vector3, number, number][] = [
      [fork, elbow, armRadius, armRadius * 0.65],
      [elbow, end, armRadius * 0.65, armRadius * 0.36],
    ];
    for (const [pA, pB, rA, rB] of segs) {
      const axis = pB.clone().sub(pA);
      const len = axis.length();
      const dir = axis.clone().normalize();
      const upRef = Math.abs(dir.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
      const u = new Vector3().crossVectors(dir, upRef).normalize();
      const v = new Vector3().crossVectors(dir, u).normalize();
      const count = Math.max(18, Math.round(len * 11));
      for (let k = 0; k < count; k++) {
        const t = k / count;
        const a = t * Math.PI * 10 + ci;
        const rad = rA + (rB - rA) * t + 0.045;
        const p = pA.clone().lerp(pB, t)
          .addScaledVector(u, Math.cos(a) * rad)
          .addScaledVector(v, Math.sin(a) * rad);
        const col: [number, number, number] = k % 3 === 0 ? [1.28, 0.96, 0.44] : [0.62, 0.88, 1.35];
        pushLocal(p.x, p.y, p.z, 0.88, col);
      }
    }

    // Wide low umbrella canopy dome lights (underside & edge of each flat leaf cluster).
    const centre = point(reach, height);
    const domeCount = Math.round(radius * radius * 16.5);
    for (let k = 0; k < domeCount; k++) {
      const a = k * 2.39996 + ci * 1.1;
      const frac = Math.sqrt((k + 0.5) / domeCount);
      const rr = radius * 1.04 * frac;
      const domeY = radius * 0.28 * (1 - frac * frac) - 0.55 + rand(-0.45, 0.42);
      const col = coolPalette[Math.floor(rand(0, coolPalette.length))];
      pushLocal(centre.x + Math.sin(a) * rr, centre.y + domeY, centre.z + Math.cos(a) * rr, rand(0.75, 1.18), col);
    }

    // Warm glowing accent orbs nestled inside the cool blue-white crown.
    const accents = Math.round(radius * 2.2);
    for (let k = 0; k < accents; k++) {
      const a = (k / accents) * Math.PI * 2 + ci * 0.7;
      const rr = radius * rand(0.28, 0.92);
      const ay = centre.y - rand(0.45, 1.05);
      const col = warmAccent[k % warmAccent.length];
      pushLocal(centre.x + Math.sin(a) * rr, ay, centre.z + Math.cos(a) * rr, 2.25, col);
    }

    // Delicate drooping fairy-light curtains hanging from the outer rim (kept >= 4.2 m high).
    const drops = Math.round(radius * 3.2);
    for (let d = 0; d < drops; d++) {
      const a = (d / drops) * Math.PI * 2 + ci * 0.4;
      const rr = radius * rand(0.84, 1.02);
      const topY = centre.y - 0.45;
      const dropLen = rand(0.7, 1.45);
      const bulbs = 5;
      for (let b = 0; b < bulbs; b++) {
        const by = Math.max(4.2, topY - (b / (bulbs - 1)) * dropLen);
        const col = (d + b) % 4 === 0 ? warmAccent[0] : coolPalette[(d + b) % 3];
        pushLocal(centre.x + Math.sin(a) * rr, by, centre.z + Math.cos(a) * rr, 0.85, col);
      }
    }
  }

  const base = bulbDiamondGeometry(0.044);
  const colorData = new Float32Array(items.length * 4);
  const clock = uniform(0).setGroup(renderGroup);
  const power = evening ? 2.45 : 0.95;

  const material = new MeshBasicNodeMaterial({ name: "Christmas rain tree lights" });
  const lightAttr: Node = attribute("aLight", "vec4");
  const twinkle: Node = sin((clock as Node).mul(2.8).add(lightAttr.w.mul(6.283))).mul(0.24).add(0.88);
  material.colorNode = vec4(lightAttr.xyz.mul(twinkle).mul(float(power)), 1);

  const inst = new InstancedMesh(base, material, items.length);
  inst.name = "ChristmasRainTreeLights";
  inst.castShadow = false;
  inst.receiveShadow = false;
  inst.layers.set(NOT_MIRRORED);

  const m = new Matrix4();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    m.makeScale(it.scale, it.scale, it.scale).setPosition(it.x, it.y, it.z);
    inst.setMatrixAt(i, m);
    colorData[i * 4] = it.rgb[0];
    colorData[i * 4 + 1] = it.rgb[1];
    colorData[i * 4 + 2] = it.rgb[2];
    colorData[i * 4 + 3] = it.phase / (Math.PI * 2);
  }
  base.setAttribute("aLight", new InstancedBufferAttribute(colorData, 4));
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();

  return {
    mesh: inst,
    count: items.length,
    update(time: number, reduced: boolean) {
      clock.value = reduced ? 0 : time;
    },
  };
}

/** Crib placement right beside the tea stall on the corner building's east apron. */
export const CRIB_SPOT = byBuilding(-7.75, 0.75, -0.28, PAVEMENT);

interface DecorCollector {
  push(src: BufferGeometry, rgb: [number, number, number], glow?: number, phase?: number, xform?: Matrix4): void;
  pushHex(src: BufferGeometry, hex: string, glow?: number, phase?: number, xform?: Matrix4): void;
}

function makeCollector(): { api: DecorCollector; list: BufferGeometry[] } {
  const list: BufferGeometry[] = [];
  const scratch = new Color();

  const push = (
    src: BufferGeometry,
    rgb: [number, number, number],
    glow = 0,
    phase = 0,
    xform?: Matrix4,
  ) => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (xform) g.applyMatrix4(xform);
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    for (const key of Object.keys(g.attributes)) {
      if (key !== "position" && key !== "normal") g.deleteAttribute(key);
    }
    const count = g.getAttribute("position").count;
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      col[i * 3] = rgb[0];
      col[i * 3 + 1] = rgb[1];
      col[i * 3 + 2] = rgb[2];
    }
    g.setAttribute("color", new BufferAttribute(col, 3));
    g.setAttribute("aGlow", new BufferAttribute(new Float32Array(count).fill(glow), 1));
    g.setAttribute("aPhase", new BufferAttribute(new Float32Array(count).fill(phase), 1));
    g.clearGroups();
    list.push(g);
  };

  const pushHex = (src: BufferGeometry, hex: string, glow = 0, phase = 0, xform?: Matrix4) => {
    scratch.set(hex);
    push(src, [scratch.r, scratch.g, scratch.b], glow, phase, xform);
  };

  return { api: { push, pushHex }, list };
}

const STRING_LAMP_COLOURS: readonly [number, number, number][] = [
  [1.0, 0.78, 0.30], // Warm gold
  [0.98, 0.22, 0.16], // Ruby red
  [1.0, 0.90, 0.62], // Warm white
  [0.20, 0.88, 0.36], // Emerald green
  [0.32, 0.64, 1.0], // Festive blue
];

/** Add one catenary lamp string (wire + hanging mini-bulbs) between `from` and `to`. */
function addLampString(
  api: DecorCollector,
  from: Point3,
  to: Point3,
  sag: number,
  spacing: number,
  bulbGeo: BufferGeometry,
  seedOffset: number,
  warmOnly = false,
): number {
  const wireCol: [number, number, number] = [0.06, 0.06, 0.06];
  api.push(cable(from, to, sag, 0.009), wireCol, 0, 0);
  const dist = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const count = Math.max(2, Math.floor(dist / spacing));
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const x = from[0] + (to[0] - from[0]) * t;
    const y = from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t) - 0.045;
    const z = from[2] + (to[2] - from[2]) * t;
    const cIdx = warmOnly ? (i % 2 === 0 ? 0 : 2) : (seedOffset + i) % STRING_LAMP_COLOURS.length;
    const m = new Matrix4().makeTranslation(x, y, z);
    api.push(bulbGeo, [...STRING_LAMP_COLOURS[cIdx]], 1.0, ((seedOffset + i) * 0.37) % 1, m);
  }
  return count - 1;
}

/** Add scalloped catenary swags along a polyline of 3D points. */
function addScallopedRun(
  api: DecorCollector,
  pts: Point3[],
  swagLength: number,
  sag: number,
  spacing: number,
  bulbGeo: BufferGeometry,
  seedOffset: number,
  warmOnly = false,
): number {
  let bulbs = 0;
  let seq = seedOffset;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const swags = Math.max(1, Math.round(len / swagLength));
    for (let s = 0; s < swags; s++) {
      const t0 = s / swags, t1 = (s + 1) / swags;
      const p0: Point3 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, a[2] + (b[2] - a[2]) * t0];
      const p1: Point3 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, a[2] + (b[2] - a[2]) * t1];
      bulbs += addLampString(api, p0, p1, sag, spacing, bulbGeo, seq++, warmOnly);
    }
  }
  return bulbs;
}

/** Small painted terracotta clay figure standing at (x, y, z) facing `yaw`. */
function addClayFigure(
  api: DecorCollector,
  place: Matrix4,
  x: number, y: number, z: number,
  height: number,
  yaw: number,
  robeHex: string,
  cloakHex: string,
  kneeling = false,
) {
  const local = matrix([x, y, z], yaw).premultiply(place);
  const bodyH = kneeling ? height * 0.62 : height * 0.72;
  const rBot = height * 0.24, rTop = height * 0.14;
  // Robe cone
  api.pushHex(cylinder(rBot, rTop, bodyH, 8, [0, 0, 0]), robeHex, 0, 0, local);
  // Draped shawl / cloak
  api.pushHex(cylinder(rBot * 0.92, rTop * 1.15, bodyH * 0.52, 8, [0, bodyH * 0.44, -0.008]), cloakHex, 0, 0, local);
  // Head (warm terracotta clay)
  const headR = height * 0.145;
  api.pushHex(new SphereGeometry(headR, 8, 6).translate(0, bodyH + headR * 0.85, 0.006), "#c88d65", 0, 0, local);
  // Headscarf / turban cap
  api.pushHex(new SphereGeometry(headR * 1.06, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.58)
    .translate(0, bodyH + headR * 0.92, -0.006), cloakHex, 0, 0, local);
}

/** Small clay sheep / crib animal. */
function addClayAnimal(
  api: DecorCollector,
  place: Matrix4,
  x: number, y: number, z: number,
  yaw: number,
  scale: number,
  bodyHex: string,
  headHex: string,
) {
  const local = matrix([x, y, z], yaw).premultiply(place);
  api.pushHex(new SphereGeometry(0.08 * scale, 8, 6).scale(0.85, 0.82, 1.35).translate(0, 0.095 * scale, 0), bodyHex, 0, 0, local);
  api.pushHex(new SphereGeometry(0.044 * scale, 7, 5).translate(0, 0.13 * scale, 0.105 * scale), headHex, 0, 0, local);
  for (const sx of [-0.036, 0.036]) {
    for (const sz of [-0.055, 0.055]) {
      api.pushHex(cylinder(0.012 * scale, 0.01 * scale, 0.07 * scale, 5, [sx * scale, 0, sz * scale]), headHex, 0, 0, local);
    }
  }
}

/** Build the Kerala roadside Christmas crib (pulkoodu) beside the tea stall. */
function addRoadsideCrib(api: DecorCollector): Collider {
  const place = matrix([CRIB_SPOT.x, CRIB_SPOT.y ?? PAVEMENT, CRIB_SPOT.z], CRIB_SPOT.yaw);
  const rand = random(2412);

  // Dark ground skirt + low wooden/laterite plinth base (1.64 m wide x 1.12 m deep).
  api.pushHex(box(1.86, 0.016, 1.34, [0, 0.008, 0]), "#1f1812", 0, 0, place);
  api.pushHex(box(1.64, 0.18, 1.12, [0, 0.09, 0]), "#5a3d2b", 0, 0, place);
  api.pushHex(box(1.56, 0.05, 1.04, [0, 0.195, 0]), "#473422", 0, 0, place);

  // Bamboo corner posts (front taller than back for a classic open shed hut).
  const posts: [number, number, number][] = [
    [-0.74, -0.48, 1.16], [0.74, -0.48, 1.16],
    [-0.74, 0.46, 1.24], [0.74, 0.46, 1.24],
    [0, -0.48, 1.56],
  ];
  for (const [px, pz, ph] of posts) {
    api.pushHex(cylinder(0.032, 0.028, ph, 7, [px, 0.18, pz]), "#8d7344", 0, 0, place);
  }
  // Top tie beams & pitched gable ridge pole.
  const ridgeY = 1.72, eaveY = 1.32;
  api.pushHex(bar([-0.78, eaveY, -0.48], [-0.78, eaveY, 0.50], 0.042), "#7a6137", 0, 0, place);
  api.pushHex(bar([0.78, eaveY, -0.48], [0.78, eaveY, 0.50], 0.042), "#7a6137", 0, 0, place);
  api.pushHex(bar([0, ridgeY, -0.56], [0, ridgeY, 0.58], 0.046), "#7a6137", 0, 0, place);
  for (const z of [-0.46, 0, 0.46]) {
    api.pushHex(bar([-0.84, eaveY - 0.02, z], [0, ridgeY, z], 0.036), "#6d5530", 0, 0, place);
    api.pushHex(bar([0.84, eaveY - 0.02, z], [0, ridgeY, z], 0.036), "#6d5530", 0, 0, place);
  }

  // Pitched coconut-palm thatch roof slopes + rustic straw eaves bundles.
  const slopeLen = Math.hypot(0.92, ridgeY - eaveY + 0.08);
  const slopeAngle = Math.atan2(ridgeY - eaveY + 0.08, 0.92);
  const leftRoof = move(box(slopeLen, 0.08, 1.24), [-0.45, (ridgeY + eaveY) * 0.5 + 0.02, 0.02], 0, 0, slopeAngle);
  const rightRoof = move(box(slopeLen, 0.08, 1.24), [0.45, (ridgeY + eaveY) * 0.5 + 0.02, 0.02], 0, 0, -slopeAngle);
  api.pushHex(leftRoof, "#7c6236", 0, 0, place);
  api.pushHex(rightRoof, "#755b31", 0, 0, place);
  // Layered thatch tufts along roof ridges & eaves for organic silhouette.
  for (let i = 0; i < 16; i++) {
    const tz = -0.54 + (i / 15) * 1.12;
    const jitter = rand(-0.04, 0.04);
    api.pushHex(box(0.18, 0.09, 0.11, [-0.84 + jitter, eaveY - 0.06, tz]), i % 2 ? "#8c703e" : "#6c542c", 0, 0, place);
    api.pushHex(box(0.18, 0.09, 0.11, [0.84 + jitter, eaveY - 0.06, tz]), i % 2 ? "#876b3b" : "#6a512a", 0, 0, place);
    api.pushHex(box(0.24, 0.08, 0.12, [0, ridgeY + 0.05, tz]), "#997d45", 0, 0, place);
  }

  // Deep indigo starry backdrop cloth at the rear + side low stone/moss walls.
  api.pushHex(box(1.48, 1.08, 0.03, [0, 0.74, -0.47]), "#1b2548", 0, 0, place);
  api.pushHex(box(0.06, 0.42, 0.94, [-0.72, 0.40, 0]), "#4c4237", 0, 0, place);
  api.pushHex(box(0.06, 0.42, 0.94, [0.72, 0.40, 0]), "#4c4237", 0, 0, place);
  // Tiny painted stars on the indigo backdrop.
  for (let i = 0; i < 12; i++) {
    const sx = rand(-0.62, 0.62), sy = rand(0.68, 1.22);
    api.push(new BoxGeometry(0.026, 0.026, 0.01).translate(sx, sy, -0.45), [1.0, 0.88, 0.48], 0.7, (i * 0.21) % 1, place);
  }

  // Golden paddy straw floor + criss-crossed straw tufts inside & spilling slightly out front.
  const floorY = 0.22;
  api.pushHex(box(1.42, 0.05, 0.94, [0, floorY + 0.02, 0.02]), "#c9a552", 0, 0, place);
  for (let i = 0; i < 42; i++) {
    const sx = rand(-0.68, 0.68);
    const sz = rand(-0.38, 0.56);
    const sLen = rand(0.14, 0.30);
    const rot = rand(0, Math.PI);
    const straw = move(box(sLen, 0.018, 0.026), [sx, floorY + 0.048 + rand(0, 0.022), sz], rot, rand(-0.12, 0.12), rand(-0.12, 0.12));
    api.pushHex(straw, i % 3 === 0 ? "#d8b862" : i % 3 === 1 ? "#b9913f" : "#cfa954", 0, 0, place);
  }

  // Straw manger trough & Baby Jesus at centre.
  const mangerY = floorY + 0.04;
  api.pushHex(box(0.24, 0.10, 0.16, [0, mangerY + 0.05, 0.08]), "#6b472a", 0, 0, place);
  api.pushHex(box(0.22, 0.045, 0.14, [0, mangerY + 0.11, 0.08]), "#deb95c", 0, 0, place);
  api.pushHex(new SphereGeometry(0.055, 8, 6).scale(1.4, 0.75, 0.85).translate(0, mangerY + 0.145, 0.08), "#f4efe4", 0, 0, place);
  api.pushHex(new SphereGeometry(0.032, 7, 5).translate(-0.065, mangerY + 0.16, 0.08), "#d29870", 0, 0, place);

  // Small clay figures: Mary, Joseph, two shepherds, three wise men, ox, donkey, three sheep.
  addClayFigure(api, place, -0.24, mangerY, 0.04, 0.34, 0.95, "#e8e3d8", "#2d5d9c", true);   // Mary (blue & white)
  addClayFigure(api, place, 0.25, mangerY, -0.02, 0.42, -0.85, "#875f3c", "#5c3f26", false); // Joseph
  api.pushHex(cylinder(0.008, 0.007, 0.44, 5, [0.33, mangerY, 0.03]), "#4d3520", 0, 0, place); // Joseph's staff
  addClayFigure(api, place, -0.52, mangerY, 0.18, 0.36, 0.65, "#9c7c56", "#6b543a", false);  // Shepherd 1
  addClayFigure(api, place, -0.44, mangerY, -0.18, 0.38, 0.35, "#856a4a", "#4e5d45", false); // Shepherd 2
  // Three wise men on the right in jewel-toned cloaks.
  addClayFigure(api, place, 0.44, mangerY, 0.16, 0.41, -0.65, "#9b272d", "#c8962c", false);
  addClayFigure(api, place, 0.56, mangerY, -0.02, 0.40, -0.82, "#246646", "#b88a32", false);
  addClayFigure(api, place, 0.46, mangerY, -0.22, 0.39, -0.55, "#2d437d", "#a63a3a", false);
  // Ox, donkey and three small white sheep.
  addClayAnimal(api, place, -0.14, mangerY, -0.26, 0.25, 1.35, "#7d4f32", "#593622"); // Ox
  addClayAnimal(api, place, 0.16, mangerY, -0.27, -0.22, 1.22, "#74716e", "#565351"); // Donkey
  addClayAnimal(api, place, -0.38, mangerY, 0.34, 0.85, 0.72, "#ece7dc", "#4a433c");  // Sheep 1
  addClayAnimal(api, place, -0.58, mangerY, 0.35, 0.35, 0.68, "#e6e0d4", "#4a433c");  // Sheep 2
  addClayAnimal(api, place, 0.28, mangerY, 0.34, -0.75, 0.66, "#ede8dd", "#4a433c");  // Sheep 3

  // Warm hidden interior light bulb under the crib ridge illuminating the straw & figures.
  api.push(new SphereGeometry(0.048, 8, 6).translate(0, ridgeY - 0.14, 0.08), [1.0, 0.82, 0.44], 1.15, 0.1, place);

  // Glowing golden 5-pointed star perched right on the crib's front roof gable!
  const starR = 0.21, starIn = 0.085, starD = 0.055;
  const sPts: number[] = [];
  const sy = ridgeY + 0.16, sz = 0.58;
  for (let i = 0; i < 5; i++) {
    const a0 = Math.PI / 2 + (i * Math.PI * 2) / 5;
    const aL = a0 - Math.PI / 5, aR = a0 + Math.PI / 5;
    const tx = Math.cos(a0) * starR, ty = sy + Math.sin(a0) * starR;
    const lx = Math.cos(aL) * starIn, ly = sy + Math.sin(aL) * starIn;
    const rx = Math.cos(aR) * starIn, ry = sy + Math.sin(aR) * starIn;
    sPts.push(0, sy, sz + starD, tx, ty, sz, lx, ly, sz);
    sPts.push(0, sy, sz + starD, rx, ry, sz, tx, ty, sz);
    sPts.push(0, sy, sz - starD, lx, ly, sz, tx, ty, sz);
    sPts.push(0, sy, sz - starD, tx, ty, sz, rx, ry, sz);
  }
  const cribStar = new BufferGeometry();
  cribStar.setAttribute("position", new BufferAttribute(new Float32Array(sPts), 3));
  api.push(cribStar, [1.0, 0.86, 0.34], 1.35, 0.25, place);

  // Decorative festoon lights outlining the crib's front gable eaves.
  const tinyBulb = new SphereGeometry(0.024, 6, 4);
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const gx = -0.82 + t * 0.82;
    const gy = eaveY - 0.04 + t * (ridgeY - eaveY + 0.04);
    const col = STRING_LAMP_COLOURS[i % STRING_LAMP_COLOURS.length];
    api.push(tinyBulb, [...col], 0.95, (i * 0.17) % 1, matrix([gx, gy, 0.58]).premultiply(place));
    if (i < 6) {
      api.push(tinyBulb, [...STRING_LAMP_COLOURS[(i + 2) % STRING_LAMP_COLOURS.length]], 0.95, (i * 0.23) % 1,
        matrix([-gx, gy, 0.58]).premultiply(place));
    }
  }

  return {
    center: [CRIB_SPOT.x, (CRIB_SPOT.y ?? PAVEMENT) + 0.85, CRIB_SPOT.z],
    half: [0.88, 0.85, 0.62],
    yaw: CRIB_SPOT.yaw,
  };
}

/** Add Thalassery plum cakes & festive cake boxes on Sheen Bakery's counter (FESTIVALS.md Part 1). */
function addBakeryPlumCakes(api: DecorCollector) {
  const world = matrix([building.x, 0, building.z], building.yaw);
  const bay = matrix([-6.5, 0, CORNER_SHOP.local[2]], -Math.PI / 2).premultiply(world);
  const topY = 0.85;
  const counterZ = -0.74;

  // Two dark spiced plum cakes on white doilies with almond dots & red festive ribbons.
  for (const [cx, r] of [[-0.96, 0.125], [-0.56, 0.105]] as const) {
    api.pushHex(cylinder(r + 0.03, r + 0.03, 0.012, 12, [cx, topY, counterZ]), "#eee8dc", 0, 0, bay);
    api.pushHex(cylinder(r, r * 0.98, 0.075, 12, [cx, topY + 0.012, counterZ]), "#3e2214", 0, 0, bay);
    api.pushHex(cylinder(r + 0.005, r + 0.005, 0.022, 12, [cx, topY + 0.036, counterZ]), "#b52126", 0, 0, bay);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      api.pushHex(new SphereGeometry(0.014, 5, 4).translate(cx + Math.cos(a) * r * 0.58, topY + 0.09, counterZ + Math.sin(a) * r * 0.58), "#d9b984", 0, 0, bay);
    }
  }
  // Stacked white & gold-ribbon Christmas plum cake boxes beside them.
  api.pushHex(box(0.24, 0.11, 0.24, [-0.22, topY + 0.055, counterZ]), "#f0e9dd", 0, 0, bay);
  api.pushHex(box(0.245, 0.024, 0.245, [-0.22, topY + 0.055, counterZ]), "#c22428", 0, 0, bay);
  api.pushHex(box(0.20, 0.09, 0.20, [-0.22, topY + 0.155, counterZ]), "#e6dec9", 0, 0, bay);
  api.pushHex(box(0.028, 0.095, 0.205, [-0.22, topY + 0.155, counterZ]), "#d49c2a", 0, 0, bay);
}

/** Build the single-draw-call street decor mesh: parapet & pole light strings, crib, and bakery plum cakes. */
export function createStreetDecor(evening: boolean) {
  const { api, list } = makeCollector();
  const bulbGeo = new SphereGeometry(0.036, 6, 4);
  let stringBulbs = 0;
  let seq = 0;

  const cornerWorld = (lx: number, ly: number, lz: number): Point3 => {
    const p = byBuilding(lx, lz, 0, ly);
    return [p.x, ly, p.z];
  };

  // 1. Corner building parapet (y = 7.98) & shop ledge (y = 3.82) lamp strings across all visible faces.
  const parapetPts: Point3[] = [
    cornerWorld(-6.62, 7.98, -14.8),
    cornerWorld(-6.62, 7.98, 0.12),
    cornerWorld(3.0, 7.98, 0.12),
  ];
  for (let i = 1; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    parapetPts.push(cornerWorld(3.0 + Math.sin(a) * 3.62, 7.98, -3.5 + Math.cos(a) * 3.62));
  }
  parapetPts.push(cornerWorld(6.62, 7.98, -14.8));
  stringBulbs += addScallopedRun(api, parapetPts, 2.8, 0.32, 0.44, bulbGeo, seq);
  seq += 17;

  const ledgePts: Point3[] = [
    cornerWorld(-7.05, 3.82, -14.6),
    cornerWorld(-7.05, 3.82, 0.56),
    cornerWorld(3.0, 3.82, 0.56),
  ];
  for (let i = 1; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    ledgePts.push(cornerWorld(3.0 + Math.sin(a) * 4.08, 3.82, -3.5 + Math.cos(a) * 4.08));
  }
  ledgePts.push(cornerWorld(7.05, 3.82, -14.6));
  stringBulbs += addScallopedRun(api, ledgePts, 2.5, 0.24, 0.40, bulbGeo, seq, true);
  seq += 23;

  // Tea stall front tarp beam warm festoon string.
  stringBulbs += addLampString(
    api,
    cornerWorld(-6.18, 2.34, 3.18),
    cornerWorld(-3.32, 2.34, 3.18),
    0.16, 0.34, bulbGeo, seq++, true,
  );

  // 2. Strings of small lamps between electric poles around the junction (high clearance >= 5.5 m).
  const poleSpans: [Point3, Point3, number][] = [
    [[electricPoles[3].x, 7.1, electricPoles[3].z], [electricPoles[0].x, 7.0, electricPoles[0].z], 0.85],
    [[electricPoles[0].x, 6.9, electricPoles[0].z], [electricPoles[1].x, 6.9, electricPoles[1].z], 0.95],
    [[electricPoles[1].x, 7.0, electricPoles[1].z], [electricPoles[2].x, 7.1, electricPoles[2].z], 0.90],
    [[roadPoles[0].x, 7.1, roadPoles[0].z], [roadPoles[1].x, 7.1, roadPoles[1].z], 1.05],
    [[roadPoles[6].x, 7.1, roadPoles[6].z], [roadPoles[7].x, 7.1, roadPoles[7].z], 1.00],
  ];
  for (const [a, b, sag] of poleSpans) {
    stringBulbs += addLampString(api, a, b, sag, 0.62, bulbGeo, seq);
    seq += 11;
  }

  // 3. Parapet light strings along road-facing fronts of nearby OSM shop buildings.
  let osmRuns = 0;
  for (const shell of map.buildings) {
    if (shell.buildingId === CORNER_BUILDING_ID || shell.buildingId === indianOilCanopyId || shell.buildingId === CIVIL_STATION_ID) continue;
    if (osmRuns >= 10) break;
    const outer = shell.rings[0].length;
    for (let wi = 0; wi < outer && osmRuns < 10; wi++) {
      const wall = shell.walls[wi];
      if (!wall.facesRoad || wall.distanceToRoad > 17) continue;
      const len = Math.hypot(wall.b.x - wall.a.x, wall.b.z - wall.a.z);
      if (len < 5.0) continue;
      const mx = (wall.a.x + wall.b.x) * 0.5, mz = (wall.a.z + wall.b.z) * 0.5;
      if (Math.hypot(mx, mz) > 76) continue;
      const py = shell.height - 0.08;
      const nx = wall.outwardNormal.x * 0.18, nz = wall.outwardNormal.z * 0.18;
      stringBulbs += addScallopedRun(
        api,
        [[wall.a.x + nx, py, wall.a.z + nz], [wall.b.x + nx, py, wall.b.z + nz]],
        3.4, 0.30, 0.62, bulbGeo, seq, osmRuns % 2 === 1,
      );
      seq += 7;
      osmRuns++;
    }
  }

  // 4. Roadside crib at the tea stall side + Thalassery plum cake display in Sheen Bakery.
  const cribCollider = addRoadsideCrib(api);
  addBakeryPlumCakes(api);

  const merged = mergeGeometries(list);
  if (!merged) throw new Error("Failed to merge Christmas street decor");
  merged.computeBoundingSphere();

  const clock = uniform(0).setGroup(renderGroup);
  const material = new MeshStandardNodeMaterial({ vertexColors: true, name: "Christmas street decor" });
  const glowAttr: Node = attribute("aGlow", "float");
  const phaseAttr: Node = attribute("aPhase", "float");
  const col: Node = (vertexColor() as Node).rgb;
  const twinkle: Node = sin((clock as Node).mul(3.1).add(phaseAttr.mul(6.283))).mul(0.22).add(0.88);
  const power = evening ? 3.8 : 1.4;

  material.colorNode = vec4(col, 1);
  material.emissiveNode = col.mul(glowAttr).mul(twinkle).mul(float(power));
  material.roughnessNode = mix(float(0.86), float(0.25), glowAttr.clamp(0, 1));
  material.metalnessNode = float(0);

  const mesh = new Mesh(merged, material);
  mesh.name = "ChristmasStreetDecor";
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.layers.set(NOT_MIRRORED);

  return {
    mesh,
    colliders: [cribCollider],
    stringBulbs,
    crib: { x: CRIB_SPOT.x, y: CRIB_SPOT.y ?? PAVEMENT, z: CRIB_SPOT.z },
    update(time: number, reduced: boolean) {
      clock.value = reduced ? 0 : time;
    },
  };
}
