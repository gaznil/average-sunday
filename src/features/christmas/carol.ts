// Carol group of five (drum, star-lantern, hand bells & Santa hats) walking a short loop and stopping at shops.
// Reuses the already-loaded Rocketbox people models & shared crowd material from game.people without changing src/people/.
// Props are baked directly into each caroler's cloned skinned geometry so all 5 carolers cost at most 5 draw calls total.
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Frustum, Group, LatheGeometry,
  Matrix4, Skeleton, SkinnedMesh, Sphere, SphereGeometry, TorusGeometry, Uint16BufferAttribute, Vector2, Vector3,
  type Bone, type Object3D, type PerspectiveCamera,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Game } from "../../core/feature.ts";
import { NOT_MIRRORED } from "../../look/light.ts";
import { createPose } from "../../people/pose.ts";
import { angleDelta, between, type Walker } from "../../people/routines.ts";
import { gesture } from "../../people/social.ts";
import { groundAt } from "../../world/street/geo.ts";
import { building, byBuilding, PAVEMENT } from "../../world/street/placements.ts";
import { createCarolSound } from "./sound.ts";

export interface CarolWaypoint {
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly stop: boolean;
  readonly face?: number;
  readonly pause?: number;
}

const wp = (lx: number, lz: number) => {
  const p = byBuilding(lx, lz, 0, PAVEMENT);
  return { x: p.x, z: p.z };
};

/** Closed loop on the wide paved shop apron around the corner building (clear of asphalt, buildings & crib). */
export const CAROL_ROUTE: readonly CarolWaypoint[] = [
  { name: "Tea stall & crib", ...wp(-5.0, 5.6), stop: true, face: building.yaw + Math.PI, pause: 7.5 },
  { name: "Corner shops", ...wp(1.8, 5.8), stop: true, face: building.yaw + Math.PI, pause: 7.5 },
  { name: "Apron bend", ...wp(-2.5, 8.6), stop: false },
  { name: "East sweep", ...wp(-12.0, 3.8), stop: false },
  { name: "Sheen Bakery", ...wp(-10.2, -5.6), stop: true, face: building.yaw + Math.PI / 2, pause: 7.5 },
  { name: "East return", ...wp(-10.0, 5.6), stop: false },
];

type CarolRole = "drummer" | "lantern" | "bell1" | "bell2" | "singer";

const ROLES: readonly CarolRole[] = ["drummer", "lantern", "bell1", "bell2", "singer"];
const FESTIVE_SHIRTS = ["#a82428", "#e8e0cf", "#236b3c", "#b83028", "#d49828"] as const;

// Compact pack offsets [right, forward] in metres while walking vs curved semicircle when stopped at a shop.
const WALK_SLOTS: readonly [number, number][] = [
  [-0.55, 0.35], // Drummer front-left
  [0.55, 0.65],  // Lantern bearer leading front-right
  [-0.95, -0.55],
  [0.0, -0.55],
  [0.95, -0.55],
];
const SING_SLOTS: readonly [number, number][] = [
  [-0.65, -0.10],
  [0.65, -0.10],
  [-1.32, 0.22],
  [0.0, -0.25],
  [1.32, 0.22],
];

/** Stamp an indexed primitive with the exact 8 vertex attributes of Rocketbox crowd geometries. */
function skinProp(
  src: BufferGeometry,
  boneIndex: number,
  rgb: readonly [number, number, number],
  whiteUV: readonly [number, number],
): BufferGeometry {
  const g = src.clone();
  if (!g.index) {
    const count = g.getAttribute("position").count;
    g.setIndex(Array.from({ length: count }, (_, i) => i));
  }
  if (!g.getAttribute("normal")) g.computeVertexNormals();
  for (const key of Object.keys(g.attributes)) {
    if (key !== "position" && key !== "normal") g.deleteAttribute(key);
  }
  const n = g.getAttribute("position").count;
  const uv = new Float32Array(n * 2);
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  const role = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const sewn = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) {
    uv[i * 2] = whiteUV[0];
    uv[i * 2 + 1] = whiteUV[1];
    si[i * 4] = boneIndex;
    sw[i * 4] = 1;
    col[i * 3] = rgb[0];
    col[i * 3 + 1] = rgb[1];
    col[i * 3 + 2] = rgb[2];
  }
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("skinIndex", new Uint16BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new Float32BufferAttribute(sw, 4));
  g.setAttribute("role", new Float32BufferAttribute(role, 3));
  g.setAttribute("colour", new Float32BufferAttribute(col, 3));
  g.setAttribute("sewn", new Float32BufferAttribute(sewn, 1));
  g.clearGroups();
  return g;
}

function hexRGB(hex: string): [number, number, number] {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
}

/** Find a pure-white atlas UV from any sewn vertex on a Rocketbox body geometry. */
function findWhiteUV(g: BufferGeometry): [number, number] {
  const sewn = g.getAttribute("sewn");
  const uv = g.getAttribute("uv");
  if (sewn && uv) {
    for (let i = 0; i < sewn.count; i++) {
      if (sewn.getX(i) >= 0.5) return [uv.getX(i), uv.getY(i)];
    }
  }
  return [0.0625, 0.0625];
}

/** Measure a body's head crown in unscaled geometry space so the Santa hat always fits snugly. */
function measureHeadCrown(g: BufferGeometry, headBoneIdx: number, fallback: Vector3) {
  const pos = g.getAttribute("position");
  const si = g.getAttribute("skinIndex");
  const sw = g.getAttribute("skinWeight");
  let minX = Infinity, maxX = -Infinity, maxY = -Infinity, sumZ = 0, count = 0;
  for (let i = 0; i < pos.count; i++) {
    let w = 0;
    for (let j = 0; j < 4; j++) {
      if (si.getComponent(i, j) === headBoneIdx) w += sw.getComponent(i, j);
    }
    if (w < 0.5) continue;
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    sumZ += z;
    count++;
  }
  if (!count) return { x: fallback.x, topY: fallback.y + 0.19, z: fallback.z, radius: 0.095 };
  return {
    x: (minX + maxX) * 0.5,
    topY: maxY,
    z: sumZ / count,
    radius: Math.max(0.082, Math.min(0.115, (maxX - minX) * 0.5)),
  };
}

function buildSantaHat(
  headBoneIdx: number,
  crown: { x: number; topY: number; z: number; radius: number },
  whiteUV: readonly [number, number],
): BufferGeometry[] {
  const red = hexRGB("#c61e24");
  const white = hexRGB("#f5f1e8");
  const r = crown.radius * 1.07;
  const brimY = crown.topY - 0.042;
  const parts: BufferGeometry[] = [];
  // White fluffy trim band sitting snugly around the forehead/crown.
  parts.push(skinProp(
    new CylinderGeometry(r * 1.04, r * 1.08, 0.056, 12).translate(crown.x, brimY, crown.z),
    headBoneIdx, white, whiteUV,
  ));
  // Lower red conical cap rising cleanly above the brim.
  parts.push(skinProp(
    new CylinderGeometry(r * 0.42, r * 0.98, 0.17, 10)
      .rotateX(-0.18).rotateZ(0.12)
      .translate(crown.x - 0.015, brimY + 0.105, crown.z - 0.018),
    headBoneIdx, red, whiteUV,
  ));
  // Slouching upper tip leaning to one side.
  parts.push(skinProp(
    new CylinderGeometry(0.012, r * 0.44, 0.14, 8)
      .rotateZ(0.75).rotateX(-0.25)
      .translate(crown.x - 0.075, brimY + 0.195, crown.z - 0.045),
    headBoneIdx, red, whiteUV,
  ));
  // White pom-pom at the tip.
  parts.push(skinProp(
    new SphereGeometry(0.036, 8, 6).translate(crown.x - 0.135, brimY + 0.21, crown.z - 0.062),
    headBoneIdx, white, whiteUV,
  ));
  return parts;
}

/** Christmas Appooppan: long red coat with a belly, white trim, big beard and a sack over the shoulder. */
function buildSantaClothes(
  headIdx: number,
  crown: { x: number; topY: number; z: number; radius: number },
  spine: { idx: number; pos: Vector3 },
  pelvis: { idx: number; pos: Vector3 },
  whiteUV: readonly [number, number],
): BufferGeometry[] {
  const red = hexRGB("#b9161d");
  const white = hexRGB("#f3efe6");
  const parts: BufferGeometry[] = [];
  const round = (r: number, y0: number, y1: number, points: readonly (readonly [number, number])[], depth: number) =>
    new LatheGeometry(points.map(([t, k]) => new Vector2(r * k, y0 + (y1 - y0) * t)), 18).scale(1, 1, depth);
  const px = pelvis.pos.x, pz = pelvis.pos.z + 0.015, py = pelvis.pos.y;
  // Skirt of the coat hangs from the hips; the chest and belly move with the spine.
  parts.push(skinProp(round(0.25, py - 0.56, py + 0.10, [[0, 1.42], [0.45, 1.24], [1, 0.88]], 1.0).translate(px, 0, pz), pelvis.idx, red, whiteUV));
  parts.push(skinProp(new TorusGeometry(0.352, 0.034, 6, 22).rotateX(Math.PI / 2).translate(px, py - 0.55, pz), pelvis.idx, white, whiteUV));
  parts.push(skinProp(new SphereGeometry(0.225, 16, 10).scale(0.98, 1.05, 0.92).translate(px, py + 0.17, pz + 0.05), spine.idx, red, whiteUV));
  parts.push(skinProp(new TorusGeometry(0.222, 0.026, 6, 20).rotateX(Math.PI / 2).scale(1, 0.95, 0.94).translate(px, py + 0.12, pz + 0.05), spine.idx, hexRGB("#17130f"), whiteUV));
  parts.push(skinProp(new BoxGeometry(0.08, 0.065, 0.02).translate(px, py + 0.12, pz + 0.283), spine.idx, hexRGB("#d3a63a"), whiteUV));
  parts.push(skinProp(new BoxGeometry(0.05, 0.40, 0.02).rotateX(-0.2).translate(px, py - 0.16, pz + 0.285), pelvis.idx, white, whiteUV));
  // Cotton beard and moustache: overlapping tufts, wide at the cheeks and narrow at the chest.
  const chin = crown.topY - 0.205, front = crown.z + crown.radius * 0.72;
  const tufts: readonly (readonly [number, number, number, number])[] = [
    [-0.062, 0.030, -0.025, 0.036], [0.062, 0.030, -0.025, 0.036], [-0.045, -0.012, 0.004, 0.044], [0.045, -0.012, 0.004, 0.044],
    [0, -0.022, 0.018, 0.046], [-0.026, -0.066, 0.014, 0.043], [0.026, -0.066, 0.014, 0.043], [0, -0.112, 0.016, 0.038], [0, -0.150, 0.014, 0.024],
  ];
  for (const [x, y, z, r] of tufts) {
    parts.push(skinProp(new SphereGeometry(r, 8, 6).scale(1, 1.15, 0.8).translate(crown.x + x, chin + y, front + z), headIdx, white, whiteUV));
  }
  for (const side of [-1, 1]) {
    parts.push(skinProp(new SphereGeometry(0.026, 8, 6).scale(1.35, 0.55, 0.7).rotateZ(-side * 0.35).translate(crown.x + side * 0.026, chin + 0.048, front + 0.036), headIdx, white, whiteUV));
  }
  // Sack of sweets on the back.
  parts.push(skinProp(new SphereGeometry(0.19, 12, 9).scale(1, 1.2, 0.85).translate(spine.pos.x + 0.05, spine.pos.y + 0.03, spine.pos.z - 0.30), spine.idx, hexRGB("#8a6a42"), whiteUV));
  return parts;
}

function buildRoleProps(
  role: CarolRole,
  bones: { spineIdx: number; spinePos: Vector3; rHandIdx: number; rHandPos: Vector3; lHandIdx: number; lHandPos: Vector3 },
  whiteUV: readonly [number, number],
): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const { spineIdx, spinePos, rHandIdx, rHandPos, lHandIdx, lHandPos } = bones;

  if (role === "drummer") {
    // Kerala carol drum (slung horizontally across waist/front torso, facing +Z).
    const dx = spinePos.x, dy = spinePos.y - 0.08, dz = spinePos.z + 0.27;
    // Crimson wooden drum barrel
    parts.push(skinProp(
      new CylinderGeometry(0.145, 0.145, 0.36, 14).rotateZ(Math.PI / 2).translate(dx, dy, dz),
      spineIdx, hexRGB("#a82224"), whiteUV,
    ));
    // Gold trim hoops at both ends
    for (const sx of [-0.165, 0.165]) {
      parts.push(skinProp(
        new CylinderGeometry(0.152, 0.152, 0.028, 14).rotateZ(Math.PI / 2).translate(dx + sx, dy, dz),
        spineIdx, hexRGB("#d9a32c"), whiteUV,
      ));
      // Cream stretched leather drumheads
      parts.push(skinProp(
        new CylinderGeometry(0.138, 0.138, 0.014, 12).rotateZ(Math.PI / 2).translate(dx + Math.sign(sx) * 0.184, dy, dz),
        spineIdx, hexRGB("#ede3c8"), whiteUV,
      ));
    }
    // Shoulder sling strap looping back over shoulders.
    parts.push(skinProp(
      new BoxGeometry(0.036, 0.44, 0.022).rotateX(0.55).translate(dx - 0.14, dy + 0.20, dz - 0.11),
      spineIdx, hexRGB("#e8dcc2"), whiteUV,
    ));
    parts.push(skinProp(
      new BoxGeometry(0.036, 0.44, 0.022).rotateX(0.55).translate(dx + 0.14, dy + 0.20, dz - 0.11),
      spineIdx, hexRGB("#e8dcc2"), whiteUV,
    ));
    // Wooden drumsticks held in both hands.
    parts.push(skinProp(
      new CylinderGeometry(0.008, 0.011, 0.26, 6).rotateX(Math.PI / 2).translate(rHandPos.x, rHandPos.y, rHandPos.z + 0.10),
      rHandIdx, hexRGB("#caa068"), whiteUV,
    ));
    parts.push(skinProp(
      new CylinderGeometry(0.008, 0.011, 0.26, 6).rotateX(Math.PI / 2).translate(lHandPos.x, lHandPos.y, lHandPos.z + 0.10),
      lHandIdx, hexRGB("#caa068"), whiteUV,
    ));
    return parts;
  }

  if (role === "lantern") {
    // Tall bamboo pole with a glowing warm-gold 5-pointed star lantern held aloft in the right hand!
    const hx = rHandPos.x - 0.03, hy = rHandPos.y, hz = rHandPos.z + 0.05;
    parts.push(skinProp(
      new CylinderGeometry(0.013, 0.015, 1.05, 7).translate(hx, hy + 0.34, hz),
      rHandIdx, hexRGB("#7c5f34"), whiteUV,
    ));
    // Hanging ring + glowing star-lantern body (HDR warm colour stands out vividly in evening light).
    const ly = hy + 0.88;
    const warmGlow: [number, number, number] = [3.6, 2.55, 0.92];
    const starR = 0.17, starIn = 0.072, starD = 0.05;
    const pos: number[] = [];
    for (let i = 0; i < 5; i++) {
      const a0 = Math.PI / 2 + (i * Math.PI * 2) / 5;
      const aL = a0 - Math.PI / 5, aR = a0 + Math.PI / 5;
      const tx = hx + Math.cos(a0) * starR, ty = ly + Math.sin(a0) * starR;
      const lx = hx + Math.cos(aL) * starIn, lyIn = ly + Math.sin(aL) * starIn;
      const rx = hx + Math.cos(aR) * starIn, ryIn = ly + Math.sin(aR) * starIn;
      pos.push(hx, ly, hz + starD, tx, ty, hz, lx, lyIn, hz);
      pos.push(hx, ly, hz + starD, rx, ryIn, hz, tx, ty, hz);
      pos.push(hx, ly, hz - starD, lx, lyIn, hz, tx, ty, hz);
      pos.push(hx, ly, hz - starD, tx, ty, hz, rx, ryIn, hz);
    }
    const starGeo = new BufferGeometry();
    starGeo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    parts.push(skinProp(starGeo, rHandIdx, warmGlow, whiteUV));
    // Red paper lantern trim & tassel underneath.
    parts.push(skinProp(
      new CylinderGeometry(0.018, 0.008, 0.12, 6).translate(hx, ly - starR - 0.05, hz),
      rHandIdx, hexRGB("#cf2428"), whiteUV,
    ));
    return parts;
  }

  // Bell ringers & singer: golden brass hand bell in right hand (+ festive red songbook on bell2/singer).
  const hx = rHandPos.x - 0.02, hy = rHandPos.y, hz = rHandPos.z + 0.03;
  parts.push(skinProp(
    new CylinderGeometry(0.012, 0.012, 0.09, 6).translate(hx, hy + 0.02, hz),
    rHandIdx, hexRGB("#4f3320"), whiteUV,
  ));
  parts.push(skinProp(
    new CylinderGeometry(0.020, 0.048, 0.075, 10).translate(hx, hy - 0.055, hz),
    rHandIdx, [1.85, 1.42, 0.42], whiteUV,
  ));
  if (role === "bell2" || role === "singer") {
    parts.push(skinProp(
      new BoxGeometry(0.022, 0.19, 0.14).rotateX(0.35).translate(lHandPos.x + 0.03, lHandPos.y + 0.02, lHandPos.z + 0.07),
      lHandIdx, hexRGB("#a62026"), whiteUV,
    ));
  }
  return parts;
}

interface CarolMember {
  role: CarolRole;
  root: Object3D;
  mesh: SkinnedMesh;
  geometries: { mid: BufferGeometry; low: BufferGeometry };
  walker: Walker;
  pose: ReturnType<typeof createPose>;
  sole: number;
  rArm: Bone | undefined;
  lArm: Bone | undefined;
}

export function createCarolGroup(game: Game) {
  const entries = game.people.entries;
  const chosen: typeof entries = [];
  const usedBodies = new Set<number>();

  // Pick 5 distinct adults without pre-baked props (tea/paper/phone/umbrella).
  for (const e of entries) {
    if (chosen.length >= 5) break;
    if (e.person.routine.child || e.person.routine.prop) continue;
    if (usedBodies.has(e.person.routine.body)) continue;
    usedBodies.add(e.person.routine.body);
    chosen.push(e);
  }
  if (chosen.length < 5) return null;

  const santa = 3; // the singer in the middle
  const group = new Group();
  group.name = "ChristmasCarolGroup";

  // Precompute segment lengths for the closed route loop.
  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < CAROL_ROUTE.length; i++) {
    const a = CAROL_ROUTE[i];
    const b = CAROL_ROUTE[(i + 1) % CAROL_ROUTE.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    segLengths.push(len);
    totalLength += len;
  }

  // Start right at Stop 0 (Tea stall & crib) with 1.8 s of singing before setting off on the round.
  let segIndex = 0;
  let segDist = 0;
  let state: "singing" | "walking" = "singing";
  let stopTimer = 1.8;
  let groupX = CAROL_ROUTE[0].x;
  let groupZ = CAROL_ROUTE[0].z;
  let groupYaw = CAROL_ROUTE[0].face ?? building.yaw + Math.PI;
  let distanceWalked = 0;
  let stopsVisited = 1;
  let visibleCount = 0;

  const members: CarolMember[] = [];
  const invMat = new Matrix4();

  const bindPosition = (inverses: Matrix4[], index: number) => {
    invMat.copy(inverses[Math.max(0, index)]).invert();
    return new Vector3().setFromMatrixPosition(invMat);
  };

  for (let i = 0; i < 5; i++) {
    const srcEntry = chosen[i];
    const srcActor = srcEntry.actor;
    const role = ROLES[i];

    // Clone the bind-pose bone hierarchy (start() runs before the first animation frame).
    const root = srcActor.root.clone(true);
    root.name = `caroler-${role}-rig`;
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.visible = true;
    root.updateMatrixWorld(true);

    const boneMap = new Map<string, Bone>();
    root.traverse((o) => {
      if ((o as Bone).isBone) boneMap.set(o.name, o as Bone);
    });
    const bones = srcActor.skeleton.bones.map((b) => boneMap.get(b.name)!);
    const inverses = srcActor.skeleton.boneInverses.map((m) => m.clone());
    const skeleton = new Skeleton(bones, inverses);

    const findBoneIdx = (name: string) => {
      const idx = bones.findIndex((b) => b.name === name);
      return idx >= 0 ? idx : 0;
    };
    const headIdx = findBoneIdx("Bip01_Head");
    const spineIdx = findBoneIdx("Bip01_Spine1");
    const pelvisIdx = findBoneIdx("Bip01_Pelvis");
    const rHandIdx = findBoneIdx("Bip01_R_Hand");
    const lHandIdx = findBoneIdx("Bip01_L_Hand");

    const headPos = bindPosition(inverses, headIdx);
    const spinePos = bindPosition(inverses, spineIdx);
    const rHandPos = bindPosition(inverses, rHandIdx);
    const lHandPos = bindPosition(inverses, lHandIdx);

    const crown = measureHeadCrown(srcActor.geometries.mid, headIdx, headPos);
    const whiteUV = findWhiteUV(srcActor.geometries.mid);
    const props = [
      ...buildSantaHat(headIdx, crown, whiteUV),
      ...(i === santa ? buildSantaClothes(headIdx, crown, { idx: spineIdx, pos: spinePos }, { idx: pelvisIdx, pos: bindPosition(inverses, pelvisIdx) }, whiteUV) : []),
      ...buildRoleProps(role, { spineIdx, spinePos, rHandIdx, rHandPos, lHandIdx, lHandPos }, whiteUV),
    ];

    const midGeo = mergeGeometries([srcActor.geometries.mid, ...props]);
    const lowGeo = mergeGeometries([srcActor.geometries.low, ...props]);
    if (!midGeo || !lowGeo) return null;

    const mesh = new SkinnedMesh(midGeo, srcActor.mesh.material);
    mesh.bind(skeleton, new Matrix4());
    mesh.name = `ChristmasCaroler${i}`;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.layers.set(NOT_MIRRORED);
    mesh.userData = {
      skin: (srcActor.mesh.userData.skin as Color).clone(),
      shirt: new Color(i === santa ? "#b9161d" : FESTIVE_SHIRTS[i]),
      hair: (srcActor.mesh.userData.hair as Color).clone(),
      detail: new Color(1, 1, 1),
    };
    group.add(mesh);

    const slot = SING_SLOTS[i];
    const sx = groupX + Math.cos(groupYaw) * slot[0] + Math.sin(groupYaw) * slot[1];
    const sz = groupZ - Math.sin(groupYaw) * slot[0] + Math.cos(groupYaw) * slot[1];
    const sy = groundAt(sx, sz);

    const walker: Walker = {
      ...srcEntry.person,
      routine: {
        ...srcEntry.person.routine,
        id: `caroler ${role}`,
        activities: ["talk", "listen", "idle_breathe"] as const,
      },
      index: 100 + i,
      gesture: gesture(),
      x: sx,
      z: sz,
      y: sy,
      yaw: groupYaw,
      distance: 0,
      speed: 0,
      pause: 0,
      clock: i * 1.15,
    };

    const actor = {
      ...srcActor,
      root,
      mesh,
      skeleton,
      geometries: { mid: midGeo, low: lowGeo },
      triangles: {
        mid: (midGeo.index?.count ?? 0) / 3,
        low: (lowGeo.index?.count ?? 0) / 3,
      },
      grip: undefined,
    };
    const pose = createPose(actor, walker);
    const rArm = skeleton.getBoneByName("Bip01_R_Forearm") ?? undefined;
    const lArm = skeleton.getBoneByName("Bip01_L_Forearm") ?? undefined;

    root.position.set(sx, sy - srcActor.sole, sz);
    root.rotation.set(0, groupYaw, 0, "YXZ");
    root.updateMatrixWorld(true);
    mesh.matrix.copy(root.matrixWorld);

    members.push({
      role,
      root,
      mesh,
      geometries: actor.geometries,
      walker,
      pose,
      sole: srcActor.sole,
      rArm,
      lArm,
    });
  }

  game.scene.add(group);
  const sound = createCarolSound();

  // Pre-allocated culling & scratch objects (zero per-frame heap allocations).
  const frustum = new Frustum();
  const proj = new Matrix4();
  const groupSphere = new Sphere(new Vector3(), 3.6);
  const lookPos = new Vector3();

  function update(dt: number, time: number, camera: PerspectiveCamera, reduced: boolean) {
    // 1. Advance the carol group along the closed shop apron loop.
    if (state === "singing") {
      stopTimer -= dt;
      if (stopTimer <= 0) {
        state = "walking";
      }
    } else {
      const stepDist = 0.94 * dt;
      segDist += stepDist;
      distanceWalked += stepDist;
      const segLen = segLengths[segIndex];
      if (segDist >= segLen) {
        segDist = 0;
        segIndex = (segIndex + 1) % CAROL_ROUTE.length;
        const wpNow = CAROL_ROUTE[segIndex];
        groupX = wpNow.x;
        groupZ = wpNow.z;
        if (wpNow.stop) {
          state = "singing";
          stopTimer = wpNow.pause ?? 7.5;
          stopsVisited++;
        }
      } else {
        const a = CAROL_ROUTE[segIndex];
        const b = CAROL_ROUTE[(segIndex + 1) % CAROL_ROUTE.length];
        const t = segDist / segLen;
        groupX = between(a.x, b.x, t);
        groupZ = between(a.z, b.z, t);
        const moveYaw = Math.atan2(b.x - a.x, b.z - a.z);
        groupYaw += angleDelta(moveYaw, groupYaw) * (1 - Math.exp(-6 * dt));
      }
    }

    if (state === "singing") {
      const targetFace = CAROL_ROUTE[segIndex].face ?? groupYaw;
      groupYaw += angleDelta(targetFace, groupYaw) * (1 - Math.exp(-5 * dt));
    }

    // 2. Synthesized drum & hand-bell percussion (only plays when near camera and unmuted).
    const beat = sound.update(dt, groupX, groupZ, state === "singing", camera);

    // 3. Distance & frustum cull the whole group of 5 so out-of-sight carolers cost nothing.
    camera.updateMatrixWorld();
    proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(proj, camera.coordinateSystem, camera.reversedDepth);
    groupSphere.center.set(groupX, PAVEMENT + 1.0, groupZ);
    const range = camera.position.distanceTo(groupSphere.center);
    const onScreen = range < 75 && frustum.intersectsSphere(groupSphere);
    const lod: "mid" | "low" = range < 15 ? "mid" : "low";
    visibleCount = onScreen ? 5 : 0;

    const slots = state === "singing" ? SING_SLOTS : WALK_SLOTS;
    const cosY = Math.cos(groupYaw), sinY = Math.sin(groupYaw);
    lookPos.set(game.player.p.x, 0, game.player.p.z);

    for (let i = 0; i < 5; i++) {
      const m = members[i];
      const w = m.walker;
      const [right, fwd] = slots[i];
      const tx = groupX + cosY * right + sinY * fwd;
      const tz = groupZ - sinY * right + cosY * fwd;
      const dx = tx - w.x, dz = tz - w.z;
      const dist = Math.hypot(dx, dz);
      const maxStep = 1.45 * dt;
      let moved = 0;
      if (dist > 0.015) {
        const move = Math.min(dist, maxStep);
        w.x += (dx / dist) * move;
        w.z += (dz / dist) * move;
        moved = move;
        const walkDir = Math.atan2(dx, dz);
        w.yaw += angleDelta(walkDir, w.yaw) * (1 - Math.exp(-8 * dt));
      } else {
        w.yaw += angleDelta(groupYaw, w.yaw) * (1 - Math.exp(-7 * dt));
      }
      w.y = between(w.y, groundAt(w.x, w.z), 1 - Math.exp(-16 * dt));
      w.clock += dt;

      if (!onScreen) {
        m.mesh.visible = false;
        m.pose.skip(dt, moved);
        continue;
      }

      m.mesh.visible = true;
      if (m.mesh.geometry !== m.geometries[lod]) m.mesh.geometry = m.geometries[lod];
      m.pose.update(dt, moved, lookPos);

      // Rhythmic drum & hand-bell gesture overlay while singing or marching (skipped under reduced motion).
      if (!reduced) {
        const pulse = Math.sin(time * 7.4 + i * 1.1);
        if (m.role === "drummer" && m.rArm && m.lArm) {
          m.rArm.rotation.z += 0.35 + beat * 0.42 * (pulse > 0 ? 1 : 0.3);
          m.lArm.rotation.z -= 0.35 + beat * 0.38 * (pulse <= 0 ? 1 : 0.3);
        } else if (m.role === "lantern" && m.rArm) {
          m.rArm.rotation.z += 0.45 + Math.sin(time * 2.2) * 0.08;
        } else if (m.rArm && state === "singing") {
          m.rArm.rotation.z += 0.38 + Math.sin(time * 11.5 + i) * 0.24;
        }
      }

      const swayY = !reduced && state === "singing" ? Math.sin(time * 5.2 + i * 0.9) * 0.018 : 0;
      m.root.position.set(w.x, w.y - m.sole + swayY, w.z);
      m.root.rotation.set(0, w.yaw, 0, "YXZ");
      m.root.updateMatrixWorld(true);
      m.mesh.matrix.copy(m.root.matrixWorld);
      m.mesh.matrixWorldNeedsUpdate = true;
    }
  }

  return {
    object: group,
    count: 5,
    routeLength: totalLength,
    update,
    read() {
      return {
        count: 5,
        visible: visibleCount,
        state,
        stop: CAROL_ROUTE[segIndex].name,
        stopsVisited,
        stopTimer: Number(Math.max(0, stopTimer).toFixed(2)),
        distanceWalked: Number(distanceWalked.toFixed(2)),
        position: [Number(groupX.toFixed(2)), Number(PAVEMENT.toFixed(2)), Number(groupZ.toFixed(2))],
        yaw: Number(groupYaw.toFixed(3)),
        sound: sound.read(),
      };
    },
  };
}
