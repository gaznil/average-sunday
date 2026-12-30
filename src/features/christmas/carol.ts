// Carol group of five (drum, star-lantern, hand bells & Santa hats) walking a short loop and stopping at shops.
// Walk up and press E ("Ask for a song") for one of the owner's songs (public/assets/music/songs.json) or the drums. They dance (dance.ts).
// Reuses the already-loaded Rocketbox people models & shared crowd material from game.people without changing src/people/.
// Props are baked directly into each caroler's cloned skinned geometry so all 5 carolers cost at most 5 draw calls total.
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Frustum, Group, LatheGeometry,
  Matrix4, Quaternion, Skeleton, SkinnedMesh, Sphere, SphereGeometry, TorusGeometry, Uint16BufferAttribute, Vector2, Vector3,
  type Bone, type Object3D, type PerspectiveCamera,
} from "three/webgpu";
import R from "@dimforge/rapier3d-compat";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cue } from "../../audio/index.ts";
import { design } from "../../core/design.ts";
import type { Game } from "../../core/feature.ts";
import { offer } from "../../core/use.ts";
import { NOT_MIRRORED } from "../../look/light.ts";
import { createPose } from "../../people/pose.ts";
import { angleDelta, between, type Walker } from "../../people/routines.ts";
import { gesture } from "../../people/social.ts";
import { solidsOf } from "../../people/solid.ts";
import { groundAt, inBuilding } from "../../world/street/geo.ts";
import { building, byBuilding, PAVEMENT } from "../../world/street/placements.ts";
import { loadSongs } from "../music/songs.ts";
import type { CarolState } from "../../online/protocol.ts";
import { serverTime } from "../../online/clock.ts";
import { CHENDA, createDancer, DANCES, DRUMS, flipBeat, FLIP_EVERY, FORMATIONS, LAND, MELAM, RUN, STREET, type Dancer, type Role } from "./dance.ts";
import { createCarolSound, type CarolSong } from "./sound.ts";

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

type CarolRole = Role;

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
const ASK_DISTANCE = 4.2;
/** As far as a song he asked for is followed, and Esc stops it. */
const HEARING = 22;
/** Seconds in the last pose. */
const FINALE = 3.5;

// Words of the one design (core/design.ts): a night panel on the right, cream words, mango for what is chosen.
const CAROL_UI_STYLE = `
#carol-menu[hidden]{display:none!important}
/* The call of the band, not an offer: over the singers in the upper part of the picture. */
#carol-call{position:fixed;left:50%;transform:translateX(-50%);top:max(17%,84px);z-index:12;white-space:nowrap}
#carol-call{color:var(--mango);font:800 clamp(24px,5vh,40px)/1 var(--face);text-shadow:var(--shade);pointer-events:none}
#carol-call[hidden]{display:none!important}

#carol-menu{position:fixed;inset:0;z-index:19;pointer-events:auto;color:var(--cream);font-family:var(--face);
  background:linear-gradient(270deg,rgba(11,15,13,.9) 0,rgba(11,15,13,.82) min(340px,100vw),rgba(11,15,13,0) min(560px,100%))}
#carol-card{position:absolute;top:0;right:0;bottom:0;width:min(340px,100vw);box-sizing:border-box;overflow:auto;display:flex;flex-direction:column;
  padding:max(16px,env(safe-area-inset-top)) max(var(--edge),env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) 20px;
  animation:carolIn var(--move)}
@keyframes carolIn{from{transform:translateX(32px);opacity:0}}
#carol-menu h2{margin:0 0 clamp(6px,2vh,22px);font-weight:800;font-size:clamp(30px,6vh,48px);line-height:1}
#carol-songs{display:flex;flex-direction:column;margin:auto 0}
#carol-menu button{appearance:none;background:none;border:0;color:rgba(255,236,186,.72);font:600 clamp(18px,3vh,23px)/1.1 var(--face);
  text-align:left;min-height:44px;min-width:44px;padding:0;cursor:pointer;text-shadow:var(--shade);transition:color var(--move)}
#carol-menu button:hover{color:var(--cream)}
#carol-menu button:focus-visible{outline:2px solid var(--mango);outline-offset:2px;border-radius:8px}
#carol-menu button[aria-pressed=true]{color:var(--mango);font-weight:800}
#carol-menu .key{display:inline-block;width:1.6em;font-size:14px;opacity:.6}
@media(pointer:coarse){#carol-menu .key{display:none}}
#carol-err{margin:6px 0;font-size:15px;color:var(--danger)}
#carol-foot{display:flex;gap:28px;justify-content:space-between;margin-top:8px}
#carol-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(max-height:460px){#carol-menu h2{display:none}#carol-card{padding-top:8px;padding-bottom:8px}}
body:has(#carol-menu:not([hidden])) :is(#keys,#map-hud,#social,#use){visibility:hidden}
@media(prefers-reduced-motion:reduce){#carol-card{animation:none}#carol-menu button{transition:none}}
`;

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
  parts.push(skinProp(
    new CylinderGeometry(r * 1.04, r * 1.08, 0.056, 12).translate(crown.x, brimY, crown.z),
    headBoneIdx, white, whiteUV,
  ));
  parts.push(skinProp(
    new CylinderGeometry(r * 0.42, r * 0.98, 0.17, 10)
      .rotateX(-0.18).rotateZ(0.12)
      .translate(crown.x - 0.015, brimY + 0.105, crown.z - 0.018),
    headBoneIdx, red, whiteUV,
  ));
  parts.push(skinProp(
    new CylinderGeometry(0.012, r * 0.44, 0.14, 8)
      .rotateZ(0.75).rotateX(-0.25)
      .translate(crown.x - 0.075, brimY + 0.195, crown.z - 0.045),
    headBoneIdx, red, whiteUV,
  ));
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
  legs: readonly { idx: number; from: Vector3; to: Vector3; top: number; low: number }[],
  whiteUV: readonly [number, number],
): BufferGeometry[] {
  const red = hexRGB("#b9161d");
  const white = hexRGB("#f3efe6");
  const parts: BufferGeometry[] = [];
  const round = (r: number, y0: number, y1: number, points: readonly (readonly [number, number])[], depth: number) =>
    new LatheGeometry(points.map(([t, k]) => new Vector2(r * k, y0 + (y1 - y0) * t)), 18).scale(1, 1, depth);
  const px = pelvis.pos.x, pz = pelvis.pos.z + 0.015, py = pelvis.pos.y;
  // A short coat: his legs bend, kick and go over, a long one would stand out round them like a bell.
  parts.push(skinProp(round(0.2, py - 0.19, py + 0.10, [[0, 1.24], [0.5, 1.1], [1, 0.92]], 0.86).translate(px, 0, pz), pelvis.idx, red, whiteUV));
  parts.push(skinProp(new TorusGeometry(0.246, 0.028, 6, 22).rotateX(Math.PI / 2).scale(1, 1, 0.86).translate(px, py - 0.18, pz), pelvis.idx, white, whiteUV));
  // Red trousers with a white cuff, a tube on each bone of the legs.
  for (const { idx, from, to, top, low } of legs) {
    const along = to.clone().sub(from), long = along.length();
    const tube = new CylinderGeometry(top, low, long + 0.03, 10);
    tube.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), along.normalize()));
    const mid = from.clone().add(to).multiplyScalar(0.5);
    parts.push(skinProp(tube.translate(mid.x, mid.y, mid.z), idx, red, whiteUV));
    if (low < 0.07) parts.push(skinProp(new TorusGeometry(low + 0.006, 0.018, 6, 14).rotateX(Math.PI / 2).translate(to.x, to.y + 0.03, to.z), idx, white, whiteUV));
  }
  parts.push(skinProp(new SphereGeometry(0.2, 16, 10).scale(0.98, 1.1, 0.88).translate(px, py + 0.17, pz + 0.035), spine.idx, red, whiteUV));
  parts.push(skinProp(new TorusGeometry(0.197, 0.024, 6, 20).rotateX(Math.PI / 2).scale(1, 0.95, 0.9).translate(px, py + 0.12, pz + 0.035), spine.idx, hexRGB("#17130f"), whiteUV));
  parts.push(skinProp(new BoxGeometry(0.08, 0.065, 0.02).translate(px, py + 0.12, pz + 0.246), spine.idx, hexRGB("#d3a63a"), whiteUV));
  parts.push(skinProp(new BoxGeometry(0.05, 0.25, 0.02).rotateX(-0.12).translate(px, py - 0.035, pz + 0.205), pelvis.idx, white, whiteUV));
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
  parts.push(skinProp(new SphereGeometry(0.15, 12, 9).scale(1, 1.25, 0.72).translate(spine.pos.x + 0.04, spine.pos.y + 0.03, spine.pos.z - 0.21), spine.idx, hexRGB("#6b4f2e"), whiteUV));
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
    const dx = spinePos.x, dy = spinePos.y - 0.08, dz = spinePos.z + 0.27;
    parts.push(skinProp(
      new CylinderGeometry(0.145, 0.145, 0.36, 14).rotateZ(Math.PI / 2).translate(dx, dy, dz),
      spineIdx, hexRGB("#a82224"), whiteUV,
    ));
    for (const sx of [-0.165, 0.165]) {
      parts.push(skinProp(
        new CylinderGeometry(0.152, 0.152, 0.028, 14).rotateZ(Math.PI / 2).translate(dx + sx, dy, dz),
        spineIdx, hexRGB("#d9a32c"), whiteUV,
      ));
      parts.push(skinProp(
        new CylinderGeometry(0.138, 0.138, 0.014, 12).rotateZ(Math.PI / 2).translate(dx + Math.sign(sx) * 0.184, dy, dz),
        spineIdx, hexRGB("#ede3c8"), whiteUV,
      ));
    }
    parts.push(skinProp(
      new BoxGeometry(0.036, 0.44, 0.022).rotateX(0.55).translate(dx - 0.14, dy + 0.20, dz - 0.11),
      spineIdx, hexRGB("#e8dcc2"), whiteUV,
    ));
    parts.push(skinProp(
      new BoxGeometry(0.036, 0.44, 0.022).rotateX(0.55).translate(dx + 0.14, dy + 0.20, dz - 0.11),
      spineIdx, hexRGB("#e8dcc2"), whiteUV,
    ));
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
    const hx = rHandPos.x - 0.03, hy = rHandPos.y, hz = rHandPos.z + 0.05;
    parts.push(skinProp(
      new CylinderGeometry(0.013, 0.015, 1.05, 7).translate(hx, hy + 0.34, hz),
      rHandIdx, hexRGB("#7c5f34"), whiteUV,
    ));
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
    parts.push(skinProp(
      new CylinderGeometry(0.018, 0.008, 0.12, 6).translate(hx, ly - starR - 0.05, hz),
      rHandIdx, hexRGB("#cf2428"), whiteUV,
    ));
    return parts;
  }

  const hx = rHandPos.x - 0.02, hy = rHandPos.y, hz = rHandPos.z + 0.03;
  parts.push(skinProp(
    new CylinderGeometry(0.012, 0.012, 0.09, 6).translate(hx, hy + 0.02, hz),
    rHandIdx, hexRGB("#4f3320"), whiteUV,
  ));
  parts.push(skinProp(
    new CylinderGeometry(0.020, 0.048, 0.075, 10).translate(hx, hy - 0.055, hz),
    rHandIdx, [1.85, 1.42, 0.42], whiteUV,
  ));
  if (role === "bell2") {
    parts.push(skinProp(
      new BoxGeometry(0.022, 0.19, 0.14).rotateX(0.35).translate(lHandPos.x + 0.03, lHandPos.y + 0.02, lHandPos.z + 0.07),
      lHandIdx, hexRGB("#a62026"), whiteUV,
    ));
  }
  return parts;
}

/** The melam: a chenda on its shoulder strap with two curved sticks, or a pair of elathalam. */
function buildMelamProps(
  drums: boolean,
  side: 1 | -1,
  bones: { pelvisIdx: number; pelvis: Vector3; spineIdx: number; spine: Vector3; hands: readonly { idx: number; pos: Vector3 }[] },
  whiteUV: readonly [number, number],
): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const { pelvisIdx, pelvis, spineIdx, spine, hands } = bones;
  const add = (g: BufferGeometry, bone: number, colour: string) => parts.push(skinProp(g, bone, hexRGB(colour), whiteUV));
  if (drums) {
    const { up, ahead, radius: r, height } = CHENDA;
    const x = pelvis.x, z = pelvis.z + ahead, top = pelvis.y + up, mid = top - height / 2;
    // Jackwood body, hide heads on wide hoops, rope laced between them.
    add(new CylinderGeometry(r * 0.92, r * 0.92, height - 0.05, 16).translate(x, mid, z), pelvisIdx, "#7a3f1c");
    for (const y of [top - 0.025, top - height + 0.025]) add(new CylinderGeometry(r * 1.1, r * 1.1, 0.05, 16).translate(x, y, z), pelvisIdx, "#3a2414");
    add(new CylinderGeometry(r, r, 0.012, 16).translate(x, top + 0.006, z), pelvisIdx, "#efe4c6");
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      add(new BoxGeometry(0.008, height - 0.06, 0.008).rotateZ((i % 2 ? 1 : -1) * 0.1).translate(0, 0, r * 1.03).rotateY(a).translate(x, mid, z), pelvisIdx, "#e2cf9c");
    }
    // The strap: from the drum's rim up over one shoulder.
    const from = new Vector3(x + side * r * 0.7, top, z - r * 0.7), to = new Vector3(spine.x - side * 0.12, spine.y + 0.24, spine.z + 0.1);
    const along = to.clone().sub(from), strap = new BoxGeometry(0.045, along.length(), 0.012);
    strap.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.normalize()));
    const half = from.clone().add(to).multiplyScalar(0.5);
    add(strap.translate(half.x, half.y, half.z), spineIdx, "#c9231f");
    // Sticks lie along the fingers, the tip bent down.
    for (const { idx, pos } of hands) {
      const out = Math.sign(pos.x) || 1;
      add(new CylinderGeometry(0.01, 0.01, 0.26, 6).rotateZ(Math.PI / 2).translate(pos.x + out * 0.17, pos.y - 0.02, pos.z), idx, "#e0bc80");
      add(new CylinderGeometry(0.01, 0.01, 0.09, 6).rotateZ(Math.PI / 2 - out * 0.6).translate(pos.x + out * 0.335, pos.y - 0.045, pos.z), idx, "#e0bc80");
    }
    return parts;
  }
  // Two bronze cymbals, each facing the other, with a red cord through the middle.
  for (const { idx, pos } of hands) {
    const x = pos.x + (Math.sign(pos.x) || 1) * 0.08;
    add(new CylinderGeometry(0.088, 0.088, 0.012, 18).rotateX(Math.PI / 2).translate(x, pos.y, pos.z + 0.018), idx, "#c8922c");
    add(new SphereGeometry(0.03, 10, 6).scale(1, 1, 0.6).translate(x, pos.y, pos.z + 0.01), idx, "#e0b04a");
    add(new BoxGeometry(0.014, 0.06, 0.014).translate(x, pos.y - 0.03, pos.z - 0.004), idx, "#a62026");
  }
  return parts;
}

interface CarolMember {
  root: Object3D;
  mesh: SkinnedMesh;
  geometries: { mid: BufferGeometry; low: BufferGeometry };
  melam: { mid: BufferGeometry; low: BufferGeometry };
  walker: Walker;
  pose: ReturnType<typeof createPose>;
  sole: number;
  dancer: Dancer;
  /** 0 walking or standing, 1 dancing. */
  dancing: number;
  /** The formation he last took his place in. */
  shape: string;
}

export function createCarolGroup(game: Game) {
  const entries = game.people.entries;
  const chosen: typeof entries = [];
  const usedBodies = new Set<number>();

  // Pick 5 distinct adults without pre-baked props (tea/paper/phone/umbrella). The one in front, the fifth, is the man
  // in trousers if the street has him: he kicks and goes over, which a mundu does not allow.
  // Men in shirts, as in the owner's video: a sari or a long kameez does not follow a lunge yet.
  const fit = entries.filter((e) => !e.person.routine.child && !e.person.routine.prop && e.person.routine.body < 7);
  const nimble = fit.find((e) => e.person.routine.body === 1 && !e.person.routine.garment);
  if (nimble) usedBodies.add(nimble.person.routine.body);
  for (const e of fit) {
    if (chosen.length >= (nimble ? 4 : 5)) break;
    if (usedBodies.has(e.person.routine.body)) continue;
    usedBodies.add(e.person.routine.body);
    chosen.push(e);
  }
  if (nimble) chosen.push(nimble);
  if (chosen.length < 5) return null;

  const santa = 4; // the singer, who dances in front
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
  let requestFace: number | null = null;
  let distanceWalked = 0;
  let stopsVisited = 1;
  let visibleCount = 0;
  /** What the dance takes of one picture, smoothed, in milliseconds. */
  let danceMs = 0;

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
    const clothes = [
      ...buildSantaHat(headIdx, crown, whiteUV),
      ...(i === santa ? buildSantaClothes(headIdx, crown, { idx: spineIdx, pos: spinePos }, { idx: pelvisIdx, pos: bindPosition(inverses, pelvisIdx) },
        ["L", "R"].flatMap((side) => [["Thigh", "Calf", 0.098, 0.074], ["Calf", "Foot", 0.072, 0.056]].map(([upper, lower, top, low]) => {
          const idx = findBoneIdx(`Bip01_${side}_${upper}`);
          return { idx, from: bindPosition(inverses, idx), to: bindPosition(inverses, findBoneIdx(`Bip01_${side}_${lower}`)), top: top as number, low: low as number };
        })), whiteUV) : []),
    ];
    const props = [...clothes, ...buildRoleProps(role, { spineIdx, spinePos, rHandIdx, rHandPos, lHandIdx, lHandPos }, whiteUV)];
    const beaten = [...clothes, ...buildMelamProps(DRUMS[i], i === 4 ? -1 : 1, {
      pelvisIdx, pelvis: bindPosition(inverses, pelvisIdx), spineIdx, spine: spinePos,
      hands: [{ idx: lHandIdx, pos: lHandPos }, { idx: rHandIdx, pos: rHandPos }],
    }, whiteUV)];

    const midGeo = mergeGeometries([srcActor.geometries.mid, ...props]);
    const lowGeo = mergeGeometries([srcActor.geometries.low, ...props]);
    const melamMid = mergeGeometries([srcActor.geometries.mid, ...beaten]);
    const melamLow = mergeGeometries([srcActor.geometries.low, ...beaten]);
    if (!midGeo || !lowGeo || !melamMid || !melamLow) return null;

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

    const slot = FORMATIONS.arc[i];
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
    const dancer = createDancer(root, skeleton.bones, inverses, role, srcActor.sole, i);

    root.position.set(sx, sy - srcActor.sole, sz);
    root.rotation.set(0, groupYaw, 0, "YXZ");
    root.updateMatrixWorld(true);
    mesh.matrix.copy(root.matrixWorld);

    members.push({ root, mesh, geometries: actor.geometries, melam: { mid: melamMid, low: melamLow }, walker, pose, sole: srcActor.sole, dancer, dancing: 0, shape: "arc" });
    solidsOf(game.world)?.add("carol " + i, walker);
  }

  game.scene.add(group);
  const sound = createCarolSound();

  // ---- Interactive "Ask for a song" prompt & choice menu ----
  let songs: CarolSong[] = [];
  let songsFetched = false;
  let songsPromise: Promise<CarolSong[]> | null = null;
  let menuOpen = false;
  let nearGroup = false;
  function ensureSongs() {
    if (!songsPromise) {
      songsFetched = true;
      songsPromise = loadSongs().then((list) => {
        songs = list.filter((s) => !s.drive).sort((a, b) => Number(!!a.melam) - Number(!!b.melam));
        return songs;
      });
    }
    return songsPromise;
  }

  design();
  const styleEl = document.createElement("style");
  styleEl.textContent = CAROL_UI_STYLE;
  document.head.append(styleEl);

  // Both stand with all other offers (core/use.ts). Stop: while a song he asked for plays within hearing.
  const asking = offer("carol", { key: "E", order: 2, short: "Song", act: openMenu });
  const stopping = offer("carol-stop", { key: "Esc", order: 1, act: () => hush() });
  let mayStop = false, mayAsk = false;
  // What the leader calls out at the end.
  const callEl = document.createElement("div");
  callEl.id = "carol-call";
  callEl.setAttribute("role", "status");
  callEl.textContent = "Happy Christmas!";
  callEl.hidden = true;
  document.body.append(callEl);

  const menuEl = document.createElement("section");
  menuEl.id = "carol-menu";
  menuEl.hidden = true;
  menuEl.setAttribute("role", "dialog");
  menuEl.setAttribute("aria-modal", "true");
  menuEl.setAttribute("aria-label", "Ask the carol singers for a song");
  menuEl.innerHTML = `
    <div id="carol-card">
      <h2>Carol</h2>
      <div id="carol-songs"></div>
      <p id="carol-err" hidden></p>
      <div id="carol-foot">
        <button type="button" id="carol-stop">Stop</button>
        <button type="button" id="carol-close">Back</button>
      </div>
      <span id="carol-status" role="status"></span>
    </div>`;
  document.body.append(menuEl);

  const songsWrap = menuEl.querySelector<HTMLDivElement>("#carol-songs")!;
  const errEl = menuEl.querySelector<HTMLParagraphElement>("#carol-err")!;
  const statusEl = menuEl.querySelector<HTMLSpanElement>("#carol-status")!;
  const closeBtn = menuEl.querySelector<HTMLButtonElement>("#carol-close")!;
  const stopBtn = menuEl.querySelector<HTMLButtonElement>("#carol-stop")!;

  function canAsk(): boolean {
    return game.state.ready
      && !game.params.cam
      && game.ride.phase === "foot"
      && game.player.body.isEnabled()
      && game.input.holds.size === 0;
  }

  function facePlayerAndPerform(seconds: number) {
    state = "singing";
    stopTimer = Math.max(stopTimer, seconds);
    requestFace = Math.atan2(game.player.p.x - groupX, game.player.p.z - groupZ);
  }

  /** The dance of what was last asked for, and the end of it: seconds left in the last pose and the beat it holds. */
  let dance = STREET, finale = 0, finaleBeat = 0;

  function choose(song: CarolSong) {
    cue("tap");
    facePlayerAndPerform(24);
    finale = 0;
    game.events.dispatchEvent(new CustomEvent("carol-send", {
      detail: { song: song.file, x: groupX, z: groupZ, face: requestFace ?? groupYaw },
    }));
    void sound.playSong(song).then((ok) => {
      if (ok) {
        dance = song.melam ? MELAM : DANCES[song.file] ?? STREET;
        closeMenu();
      } else renderMenu();
    });
  }

  function hush() {
    cue("tap");
    sound.stop(0.3);
    finale = 0;
    dance = STREET;
    requestFace = null;
    stopTimer = 0.5;
    game.events.dispatchEvent(new CustomEvent("carol-send", {
      detail: { song: null, x: groupX, z: groupZ, face: groupYaw },
    }));
    closeMenu();
  }

  let lastAppliedCarol = "";
  game.events.addEventListener("carol-sync", (e) => {
    const { carol, serverNow } = (e as CustomEvent<{ carol: CarolState; serverNow: number }>).detail;
    const key = `${carol.song ?? ""}:${carol.startedAt}`;
    if (key === lastAppliedCarol) return;
    lastAppliedCarol = key;
    if (carol.song === null) {
      sound.stop(0.3);
      finale = 0;
      dance = STREET;
      requestFace = null;
      stopTimer = Math.min(stopTimer, 0.5);
      return;
    }
    if (serverNow - carol.startedAt < 45000) {
      void ensureSongs().then((list) => {
        const matched = list.find((s) => s.file === carol.song);
        if (!matched) return;
        groupX = carol.x;
        groupZ = carol.z;
        requestFace = carol.face;
        state = "singing";
        stopTimer = Math.max(stopTimer, 24);
        finale = 0;
        dance = matched.melam ? MELAM : DANCES[matched.file] ?? STREET;
        if (!(sound.getMode() === "song" && sound.getSong()?.file === matched.file)) {
          void sound.playSong(matched);
        }
      });
    }
  });

  function renderMenu() {
    const mode = sound.getMode();
    const playing = sound.getSong();
    songsWrap.replaceChildren();
    const line = (title: string, chosen: boolean, pick: () => void) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-pressed", String(chosen));
      const key = document.createElement("span");
      key.className = "key";
      key.textContent = String(songsWrap.children.length + 1);
      b.append(key, title);
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        b.blur();
        pick();
      });
      songsWrap.append(b);
      return b;
    };
    for (const s of songs) {
      const b = line(s.melam || !s.by ? s.title : `${s.title}, ${s.by}`, mode === "song" && playing?.file === s.file, () => choose(s));
      b.dataset.song = s.file;
      if (s.melam) b.dataset.beat = "melam";
    }

    const err = sound.getError();
    errEl.hidden = !err;
    errEl.textContent = err && "That song would not play.";
    statusEl.textContent = mode === "song" && playing ? `Playing ${playing.title}` : mode === "stopped" ? "Stopped" : "";
    stopBtn.setAttribute("aria-pressed", String(mode === "stopped"));
  }

  function openMenu() {
    if (menuOpen || !nearGroup || !canAsk()) return;
    menuOpen = true;
    game.input.holds.add("carol");
    asking.show(null);
    facePlayerAndPerform(14);
    renderMenu();
    menuEl.hidden = false;
    cue("tap");
    if (!songsFetched) {
      void ensureSongs().then(() => {
        if (menuOpen) renderMenu();
      });
    }
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    menuEl.hidden = true;
    game.input.holds.delete("carol");
  }

  closeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    closeBtn.blur();
    cue("tap");
    closeMenu();
  });
  stopBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    stopBtn.blur();
    hush();
  });
  menuEl.addEventListener("click", (e) => {
    if (e.target === menuEl) closeMenu();
  });

  window.addEventListener("keydown", (e) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target instanceof HTMLElement && e.target.closest("input,textarea,[contenteditable=true]")) return;
    if (menuOpen) {
      if (e.code === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        closeMenu();
        return;
      }
      const digit = /^(?:Digit|Numpad)([0-9])$/.exec(e.code)?.[1];
      if (digit) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (digit === "0") hush();
        else songsWrap.querySelectorAll("button")[Number(digit) - 1]?.click();
        return;
      }
      return;
    }
    // Settings leaves Esc alone while this offer is shown (core/settings.ts).
    if (e.code === "Escape" && mayStop) {
      e.preventDefault();
      e.stopImmediatePropagation();
      hush();
      return;
    }
  }, true);

  window.addEventListener("pagehide", closeMenu);
  window.addEventListener("beforeunload", closeMenu);

  // Pre-allocated culling & scratch objects (zero per-frame heap allocations).
  const frustum = new Frustum();
  const proj = new Matrix4();
  const groupSphere = new Sphere(new Vector3(), 3.6);
  const lookPos = new Vector3();

  // ---- The flip: only with 2.5 m free of walls, vehicles, people and the player.
  const ROOM = 2.5;
  const air = new R.Cylinder(0.7, ROOM), upright = { x: 0, y: 0, z: 0, w: 1 };
  let block = -1, mayFlip = false, flips = 0, wait = 0;
  function free(x: number, y: number, z: number) {
    return !inBuilding(x, z, ROOM)
      && Math.hypot(game.player.p.x - x, game.player.p.z - z) > ROOM
      && game.people.entries.every((e) => Math.hypot(e.person.x - x, e.person.z - z) > ROOM)
      && game.traffic.vehicles.every((v) => Math.hypot(v.x - x, v.z - z) > ROOM + (v.model?.drive.half.z ?? 1))
      && !game.world.intersectionWithShape({ x, y: y + 1.4, z }, upright, air, undefined, undefined, game.player.body);
  }

  function update(dt: number, _time: number, camera: PerspectiveCamera, reduced: boolean) {
    const playerDist = Math.hypot(game.player.p.x - groupX, game.player.p.z - groupZ);
    nearGroup = playerDist <= ASK_DISTANCE;

    if (menuOpen && (!nearGroup || game.params.cam !== null || game.ride.phase !== "foot" || !game.player.body.isEnabled())) {
      closeMenu();
    }

    const wantPrompt = !menuOpen && nearGroup && canAsk();
    asking.show(wantPrompt ? "Ask for a song" : null);
    if (wantPrompt !== mayAsk) {
      mayAsk = wantPrompt;
    }

    // Keep the group performing in place while the menu is open or a chosen song is playing nearby.
    const songPlayingHere = sound.getMode() === "song" && playerDist < HEARING;
    const offerStop = sound.getMode() === "song" && playerDist < HEARING && !game.params.cam && game.input.holds.size === 0;
    mayStop = offerStop;
    stopping.show(offerStop ? "Stop" : null);
    // The checks can hold the music at one beat to look at a step.
    const hooks = window as unknown as { __CAROL_BEAT__?: number; __CAROL_DANCE__?: string; __CAROL_END__?: number };
    const forced = hooks.__CAROL_BEAT__;
    // And with one song's dance, without its sound.
    const shown = hooks.__CAROL_DANCE__ === undefined ? dance : hooks.__CAROL_DANCE__ === "melam" ? MELAM : DANCES[hooks.__CAROL_DANCE__] ?? STREET;
    if (menuOpen || songPlayingHere || finale > 0 || forced !== undefined) {
      state = "singing";
      if (stopTimer < 2) stopTimer = 2;
    }

    // Nobody sets off until the last dancer stands again.
    const still = members.every((m) => m.dancing < 0.05);

    const sTime = serverTime(game.scene);
    // 1. Advance the carol group along the closed shop apron loop.
    if (state === "singing") {
      if (!menuOpen && !songPlayingHere && finale <= 0 && forced === undefined) stopTimer -= dt;
      if (stopTimer <= 0) {
        state = "walking";
        requestFace = null;
      }
    } else if (still) {
      if (sTime !== null) {
        const loopDist = (((sTime / 1000) * 0.94) % totalLength + totalLength) % totalLength;
        let rem = loopDist;
        let idx = 0;
        while (idx < segLengths.length - 1 && rem >= segLengths[idx]) {
          rem -= segLengths[idx];
          idx++;
        }
        segIndex = idx;
        segDist = rem;
        const a = CAROL_ROUTE[segIndex];
        const b = CAROL_ROUTE[(segIndex + 1) % CAROL_ROUTE.length];
        const t = segLengths[segIndex] > 0 ? segDist / segLengths[segIndex] : 0;
        groupX = between(a.x, b.x, t);
        groupZ = between(a.z, b.z, t);
        const moveYaw = Math.atan2(b.x - a.x, b.z - a.z);
        groupYaw += angleDelta(moveYaw, groupYaw) * (1 - Math.exp(-6 * dt));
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
    }

    const targetFace = requestFace ?? CAROL_ROUTE[segIndex].face ?? groupYaw;
    if (state === "singing") {
      groupYaw += angleDelta(targetFace, groupYaw) * (1 - Math.exp(-5 * dt));
    }

    // 2. Spatial drum, hand-bell or owner song playback, and its beat.
    sound.update(dt, groupX, groupZ, state === "singing", camera);
    const total = sound.finished();
    if (total !== null) {
      // The song is over: the last pose, and the leader calls out.
      finale = FINALE;
      finaleBeat = total - 0.01;
      cue("tap");
    } else if (finale > 0) {
      finale = Math.max(0, finale - dt);
      if (finale === 0) {
        dance = STREET;
        stopTimer = 0.5;
      }
    }
    const calling = finale > 0 && finale < FINALE - 0.3 && playerDist < HEARING;
    if (callEl.hidden === calling) callEl.hidden = !calling;
    const activeMusic = sound.getMode() !== "stopped" || finale > 0;
    const beat = forced ?? (finale > 0 ? finaleBeat : sound.beat());
    const end = hooks.__CAROL_END__ ?? (finale > 0 ? Math.min(1, (FINALE - finale) / 0.5) : 0);
    const inBlock = flipBeat(shown, beat);
    const turnOf = Math.floor((beat - (shown.flipAt ?? 0) + RUN) / FLIP_EVERY);
    const front = members[santa];
    if (turnOf !== block && inBlock >= RUN - 1 && finale <= 0 && front.dancing > 0.99) {
      block = turnOf;
      mayFlip = !reduced && free(front.walker.x, front.walker.y, front.walker.z);
      if (mayFlip) flips++;
    }
    // Also the first beat after it: the landing runs on into the next step.
    const flip = mayFlip && (turnOf === block || (turnOf === block + 1 && inBlock < 1)) && inBlock >= 0 && !reduced && finale <= 0;
    const cheer = flip ? Math.min(Math.max(0, (inBlock - LAND) * 3), Math.max(0, (FLIP_EVERY - 0.2 - inBlock) * 2), 1) : 0;
    wait = state === "singing" && activeMusic && Math.abs(angleDelta(targetFace, groupYaw)) < 0.15 ? wait + dt : 0;

    // 3. Distance & frustum cull the whole group of 5 so out-of-sight carolers cost nothing.
    camera.updateMatrixWorld();
    proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(proj, camera.coordinateSystem, camera.reversedDepth);
    groupSphere.center.set(groupX, PAVEMENT + 1.0, groupZ);
    const range = camera.position.distanceTo(groupSphere.center);
    const onScreen = range < 75 && frustum.intersectsSphere(groupSphere);
    const lod: "mid" | "low" = range < 15 ? "mid" : "low";
    visibleCount = onScreen ? 5 : 0;

    const slots = FORMATIONS[shown.formation];
    const cosY = Math.cos(groupYaw), sinY = Math.sin(groupYaw);
    lookPos.set(game.player.p.x, 0, game.player.p.z);
    let spent = 0;

    for (let i = 0; i < 5; i++) {
      const m = members[i];
      const w = m.walker;
      const [right, fwd, faces] = state === "singing" ? slots[i] : [...WALK_SLOTS[i], 0];
      const front = groupYaw + faces;
      const tx = groupX + cosY * right + sinY * fwd;
      const tz = groupZ - sinY * right + cosY * fwd;
      const dx = tx - w.x, dz = tz - w.z;
      const dist = Math.hypot(dx, dz);
      const off = Math.abs(angleDelta(front, w.yaw));
      // A dancer stands where he began. He starts when he has arrived, faces the right way and the others do not wait long.
      const dances = wait > 0 && (m.dancing > 0 && m.shape === shown.formation ? dist < 0.6 && off < 0.7 : dist < 0.02 && off < 0.12);
      if (dances) m.shape = shown.formation;
      m.dancing = dances ? Math.min(1, m.dancing + dt / 1.2) : Math.max(0, m.dancing - dt / 0.6);
      const maxStep = 1.45 * dt;
      let moved = 0;
      if (m.dancing === 0) {
        if (dist > 0.015) {
          const move = Math.min(dist, maxStep);
          w.x += (dx / dist) * move;
          w.z += (dz / dist) * move;
          moved = move;
          const walkDir = Math.atan2(dx, dz);
          w.yaw += angleDelta(walkDir, w.yaw) * (1 - Math.exp(-8 * dt));
        } else {
          w.yaw += angleDelta(front, w.yaw) * (1 - Math.exp(-7 * dt));
        }
      }
      w.y = between(w.y, groundAt(w.x, w.z), 1 - Math.exp(-16 * dt));
      w.clock += dt;

      if (!onScreen) {
        m.mesh.visible = false;
        m.dancer.restore();
        m.pose.skip(dt, moved);
        continue;
      }

      m.mesh.visible = true;
      const worn = (shown.melam ? m.melam : m.geometries)[lod];
      if (m.mesh.geometry !== worn) m.mesh.geometry = worn;
      m.dancer.restore();
      m.pose.update(dt, moved, lookPos);

      // Walking with the band: a light bounce.
      const bounce = !reduced && moved > 0 && activeMusic ? 0.018 * Math.abs(Math.sin(Math.PI * beat)) : 0;
      m.root.position.set(w.x, w.y - m.sole + bounce, w.z);
      m.root.rotation.set(0, w.yaw, 0, "YXZ");
      m.root.updateMatrixWorld(true);
      const from = performance.now();
      m.dancer.apply({ beat, weight: m.dancing, reduced, flip: flip && i === santa, cheer: i === santa ? 0 : cheer, dance: shown, end }, w.yaw, w.y);
      spent += performance.now() - from;
      m.root.updateMatrixWorld(true);
      m.mesh.matrix.copy(m.root.matrixWorld);
      m.mesh.matrixWorldNeedsUpdate = true;
    }
    danceMs += (spent - danceMs) * 0.05;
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
        promptVisible: asking.shown,
        menuOpen,
        songsCount: songs.length,
        finale: Number(finale.toFixed(2)),
        formation: dance.formation,
        melam: !!dance.melam,
        dance: {
          weight: Number(Math.min(...members.map((m) => m.dancing)).toFixed(2)),
          slip: Number(Math.max(...members.map((m) => m.dancer.slip())).toFixed(4)),
          sink: Number(Math.max(...members.map((m) => m.dancer.sink())).toFixed(4)),
          flips,
          ms: Number(danceMs.toFixed(2)),
          slipAt: members.map((m) => Number(m.dancer.slipAt().toFixed(2))),
          slips: members.map((m) => Number((m.dancer.slip() * 100).toFixed(1))),
          room: free(members[santa].walker.x, members[santa].walker.y, members[santa].walker.z),
          front: [members[santa].walker.x, members[santa].walker.y, members[santa].walker.z, members[santa].walker.yaw],
        },
        sound: sound.read(),
      };
    },
  };
}
