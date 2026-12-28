import {
  BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial,
  RGBAFormat,
} from "three/webgpu";
import type { Material } from "three/webgpu";
import data from "../../../data/osm-caltex.json" with { type: "json" };
import type { Collider, Context, Part } from "../../core/types.ts";
import { boards } from "../../features/hoardings/boards.ts";
import { routines } from "../../people/routines.ts";
import { LANDMARKS } from "../buildings/landmarks.ts";
import { TERMINAL } from "../buildings/terminalLayout.ts";
import { isPath, parseMap } from "../map/parse.ts";
import type { OsmData } from "../map/parse.ts";
import { zebras } from "../traffic/zebra.ts";
import { clear, groundAt, inBuilding, inRing, inViewWedge, map, surfaceAt } from "./geo.ts";
import { Batch, bar, box, contact, cylinder, lathe, matrix, paint, random, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import {
  adBoard, apron, autoStand, bus, busStop, carrier, cars, drum, dustbin, electricPoles, freeScooters,
  lamps, lateriteWalls, officeWalls, palms, pumpForecourts, railings, rainTree, roadBoard, roadPoles,
  roadTrees, scooterRows, stalls, teaStall,
} from "./placements.ts";
import type { Line } from "./placements.ts";

type Rand = ReturnType<typeof random>;
export type ShadeTree = [x: number, z: number, size: number, turn: number];

interface Segment2D {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  ux: number;
  uz: number;
  nx: number;
  nz: number;
  len: number;
  depth: number;
}

interface SpotObstacle {
  x: number;
  z: number;
  r: number;
}

const FAR_VEG = 68;
const CLOSE_TREE = 45;
const FAR_TREE = 76;

/** Ground-mounted hoardings whose faces must stay readable from the road. */
const groundHoardings = boards.filter((b) => b.foot < 1);

const parsedRoads = parseMap(data as OsmData).roads.filter((r) => !isPath(r) && !r.roundabout);

/** Road-facing building walls: keep sightlines clear between these fronts and the road. */
const shopFronts: Segment2D[] = [];
for (const shell of map.buildings) {
  const outerCount = shell.rings[0].length;
  for (let i = 0; i < outerCount; i++) {
    const w = shell.walls[i];
    if (!w.facesRoad || w.distanceToRoad > 20) continue;
    const len = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    if (len < 0.8) continue;
    shopFronts.push({
      ax: w.a.x,
      az: w.a.z,
      bx: w.b.x,
      bz: w.b.z,
      ux: (w.b.x - w.a.x) / len,
      uz: (w.b.z - w.a.z) / len,
      nx: w.outwardNormal.x,
      nz: w.outwardNormal.z,
      len,
      depth: Math.min(w.distanceToRoad + 1.5, 18),
    });
  }
}

/** Existing wall and railing segments to keep new walls and props clear of. */
const existingWallSegs: [number, number, number, number][] = [];
for (const line of [...officeWalls, ...lateriteWalls, ...railings]) {
  for (let i = 1; i < line.length; i++) {
    existingWallSegs.push([line[i - 1][0], line[i - 1][1], line[i][0], line[i][1]]);
  }
}

/** Walking routes and standing spots of all 28 junction people. */
const peopleSpots: [number, number, number][] = [];
const peopleSegs: [number, number, number, number][] = [];
for (const r of routines) {
  if (r.spot) peopleSpots.push([r.spot[0], r.spot[1], r.stepLimit ?? 0.55]);
  if (r.route) {
    for (let i = 1; i < r.route.length; i++) {
      peopleSegs.push([r.route[i - 1][0], r.route[i - 1][1], r.route[i][0], r.route[i][1]]);
    }
  }
}

/** Fixed street props, trees, vehicles and scooters to avoid crowding. */
const staticProps: SpotObstacle[] = [
  { x: rainTree.x, z: rainTree.z, r: 2.8 },
  { x: busStop.x, z: busStop.z, r: 4.4 },
  { x: bus.x, z: bus.z, r: 6.2 },
  { x: carrier.x, z: carrier.z, r: 3.0 },
  { x: adBoard.x, z: adBoard.z, r: 1.8 },
  { x: roadBoard.x, z: roadBoard.z, r: 2.2 },
  { x: teaStall.x, z: teaStall.z, r: 3.0 },
  { x: dustbin.x, z: dustbin.z, r: 1.4 },
  ...roadTrees.map(([x, z]) => ({ x, z, r: 2.4 })),
  ...palms.map(([x, z]) => ({ x, z, r: 1.6 })),
  ...freeScooters.map((p) => ({ x: p.x, z: p.z, r: 4.2 })),
  ...stalls.map((p) => ({ x: p.x, z: p.z, r: 2.8 })),
  ...autoStand.map((p) => ({ x: p.x, z: p.z, r: 2.4 })),
  ...cars.map((p) => ({ x: p.x, z: p.z, r: 2.8 })),
  ...roadPoles.map((p) => ({ x: p.x, z: p.z, r: 1.3 })),
  ...electricPoles.map((p) => ({ x: p.x, z: p.z, r: 1.3 })),
  ...lamps.map((p) => ({ x: p.x, z: p.z, r: 1.4 })),
];
for (const row of scooterRows) {
  for (let i = 0; i < row.count; i++) {
    staticProps.push({ x: row.x + row.dx * i, z: row.z + row.dz * i, r: 2.0 });
  }
}

function pointSegDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-8) return Math.hypot(x - ax, z - az);
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

/** True if (x, z) lies on a paved road, kerb, footpath or shop apron (excludes unpaved "soil" medians). */
function isPavedRoadOrWalk(x: number, z: number): boolean {
  const s = surfaceAt(x, z);
  return s === "asphalt" || s === "kerb" || s === "footpath" || inRing(x, z, apron);
}

/** Unpaved ground all round: allows open ground (null) and raised "soil" medians, clear of roads, footpaths, apron & buildings. */
function clearUnpaved(x: number, z: number, r: number): boolean {
  if (isPavedRoadOrWalk(x, z) || inBuilding(x, z, r)) return false;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    for (const k of [r, r * 0.5]) {
      if (isPavedRoadOrWalk(x + Math.cos(a) * k, z + Math.sin(a) * k)) return false;
    }
  }
  return true;
}

/** Central circle, pillar and Gandhi statue exclusion (strictly >= 25 m from origin and >= 12 m from drum). */
function nearCenter(x: number, z: number): boolean {
  return Math.hypot(x, z) < 25 || Math.hypot(x - drum.x, z - drum.z) < 12;
}

/** AKG garden east of the circle is a real open space and must stay open to tall structures. */
function inAkgGarden(x: number, z: number): boolean {
  return x > 19.5 && x < 52.5 && z > -17.5 && z < 34.5;
}

/** Indian Oil and Bharat Petroleum open forecourts, plus margin. */
function inForecourt(x: number, z: number, margin = 1.6): boolean {
  for (const ring of pumpForecourts) {
    if (inRing(x, z, ring)) return true;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if (pointSegDist(x, z, a[0], a[1], b[0], b[1]) < margin) return true;
    }
  }
  return false;
}

/** Keep well clear of all four zebra crossings. */
function nearZebra(x: number, z: number): boolean {
  for (const zData of Object.values(zebras)) {
    const dx = x - zData.x, dz = z - zData.z;
    const t = dx * zData.ux + dz * zData.uz;
    const a = dx * zData.uz - dz * zData.ux;
    if (Math.abs(a) < 4.5 && t > zData.from - 3.5 && t < zData.to + 3.5) return true;
  }
  return false;
}

/** Landmarks (arcade, tower, glass) and KSRTC bus stand terminal bay. */
function inLandmarkOrTerminal(x: number, z: number, margin = 1.6): boolean {
  for (const l of Object.values(LANDMARKS)) {
    const dx = x - l.x, dz = z - l.z;
    const c = Math.cos(l.yaw), s = Math.sin(l.yaw);
    const u = dx * c - dz * s, v = dx * s + dz * c;
    if (Math.abs(u) < l.width / 2 + margin && Math.abs(v) < l.depth / 2 + margin) return true;
  }
  {
    const dx = x - TERMINAL.x, dz = z - TERMINAL.z;
    const c = Math.cos(TERMINAL.yaw), s = Math.sin(TERMINAL.yaw);
    const u = dx * c - dz * s, v = dx * s + dz * c;
    if (Math.abs(u) < TERMINAL.width / 2 + 2.5 + margin && v > -TERMINAL.depth / 2 - margin && v < 11.5 + margin) {
      return true;
    }
  }
  return false;
}

/** True if (x, z) stands in front of a road-facing shop/building frontage. */
function inShopFront(x: number, z: number, pad = 0.6): boolean {
  for (const s of shopFronts) {
    const dx = x - s.ax, dz = z - s.az;
    const along = dx * s.ux + dz * s.uz;
    if (along < -pad || along > s.len + pad) continue;
    const out = dx * s.nx + dz * s.nz;
    if (out >= -0.25 && out <= s.depth) return true;
  }
  return false;
}

/** True if (x, z) sits on the clear apron or worn footpath leading straight to any shop bay door. */
function onShopDoorPath(x: number, z: number): boolean {
  for (const s of shopFronts) {
    const dx = x - s.ax, dz = z - s.az;
    const along = dx * s.ux + dz * s.uz;
    if (along < -0.5 || along > s.len + 0.5) continue;
    const out = dx * s.nx + dz * s.nz;
    if (out < -0.2 || out > s.depth + 0.6) continue;
    if (out < 1.25) return true;
    const bays = Math.max(1, Math.round(s.len / 3.2));
    const bay = s.len / bays;
    for (let k = 0; k < bays; k++) {
      if (Math.abs(along - (k + 0.5) * bay) < 0.78) return true;
    }
  }
  return false;
}

/** True if a tall tree, palm or banana at (x, z) would stand in front of or collide with a ground hoarding. */
function blocksHoarding(x: number, z: number, margin = 1.6): boolean {
  for (const b of groundHoardings) {
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
    const dx = x - b.x, dz = z - b.z;
    const front = dx * fx + dz * fz;
    const side = dx * rx + dz * rz;
    if (front > -2.4 && front < 22 && Math.abs(side) < b.w * 0.5 + margin + Math.max(0, front) * 0.24) {
      return true;
    }
  }
  return false;
}

/** Bearing in degrees from the south-west photo camera [-7, -15] west of south (+Z). */
function swPhotoBearing(x: number, z: number): number {
  return (Math.atan2(-(x + 7), z + 15) * 180) / Math.PI;
}

function nearExistingWall(x: number, z: number, dist: number): boolean {
  for (const [ax, az, bx, bz] of existingWallSegs) {
    if (pointSegDist(x, z, ax, az, bx, bz) < dist) return true;
  }
  return false;
}

function nearPeople(x: number, z: number, extra = 1.5): boolean {
  for (const [px, pz, r] of peopleSpots) {
    if (Math.hypot(x - px, z - pz) < r + extra) return true;
  }
  for (const [ax, az, bx, bz] of peopleSegs) {
    if (pointSegDist(x, z, ax, az, bx, bz) < extra) return true;
  }
  return false;
}

function nearStaticProps(x: number, z: number, pad = 0): boolean {
  for (const p of staticProps) {
    if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return true;
  }
  return false;
}

/** Bus stop bay and west office gate paved aprons in ground.ts. */
function inPavedBay(x: number, z: number): boolean {
  return (x > 36.5 && x < 55 && z > -38 && z < -30) || (x > -36.5 && x < -31 && z > 4 && z < 9.5);
}

/** Nearest motor road edge distance and bearing from (x, z) toward the road. */
function nearestRoadInfo(x: number, z: number): { edgeDist: number; angle: number } {
  let bestDist = Infinity;
  let bestAngle = 0;
  for (const road of parsedRoads) {
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      const dx = b.x - a.x, dz = b.z - a.z;
      const l2 = dx * dx + dz * dz;
      const t = l2 < 1e-8 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
      const rx = a.x + dx * t, rz = a.z + dz * t;
      const centerDist = Math.hypot(rx - x, rz - z);
      const edgeDist = Math.max(0, centerDist - road.width / 2);
      if (edgeDist < bestDist) {
        bestDist = edgeDist;
        bestAngle = Math.atan2(rx - x, rz - z);
      }
    }
  }
  return { edgeDist: bestDist, angle: bestAngle };
}

/** Common exclusion check for general lot placement. */
function lotAllowed(x: number, z: number, clearRadius: number, tall: boolean, propPad = 0): boolean {
  if (nearCenter(x, z)) return false;
  if (Math.hypot(x, z) > 138) return false;
  if (tall && inViewWedge(x, z)) return false;
  if (inAkgGarden(x, z) || inForecourt(x, z) || inPavedBay(x, z)) return false;
  if (nearZebra(x, z) || inLandmarkOrTerminal(x, z, Math.max(1.4, clearRadius))) return false;
  if (inShopFront(x, z, 0.55)) return false;
  if (tall && blocksHoarding(x, z, 1.4)) return false;
  if (nearPeople(x, z, Math.max(1.4, clearRadius + 0.6))) return false;
  if (nearStaticProps(x, z, propPad)) return false;
  return clear(x, z, clearRadius);
}

// ---- Shared soft crown ground shade material & terrain-conforming patch ----

let cachedCrownShadeMaterial: Material | null = null;

/** Soft radial ground shadow material shared between greenery.ts and lots.ts (costs at most 1 draw call per part). */
export function createCrownShadeMaterial(): Material {
  if (cachedCrownShadeMaterial) return cachedCrownShadeMaterial;
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1;
      const v = ((y + 0.5) / size) * 2 - 1;
      const r = Math.hypot(u, v);
      const t = Math.max(0, 1 - r);
      const soft = t * t * (3 - 2 * t);
      const idx = (y * size + x) * 4;
      pixels[idx] = 10;
      pixels[idx + 1] = 14;
      pixels[idx + 2] = 9;
      pixels[idx + 3] = Math.round(soft * 0.42 * 255);
    }
  }
  const tex = new DataTexture(pixels, size, size, RGBAFormat);
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  cachedCrownShadeMaterial = new MeshBasicMaterial({
    name: "crown-shade",
    map: tex,
    transparent: true,
    depthWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -32,
  });
  return cachedCrownShadeMaterial;
}

/** Builds a soft ground shadow patch draped onto groundAt(x, z) so wide crowns never float over kerbs. */
export function makeCrownShadePatch(cx: number, cz: number, rx: number, rz: number, segs = 2): BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const vx = (i: number) => cx + ((i / segs) * 2 - 1) * rx;
  const vz = (j: number) => cz + ((j / segs) * 2 - 1) * rz;
  const pushVert = (i: number, j: number) => {
    const x = vx(i), z = vz(j);
    pos.push(x, groundAt(x, z) + 0.015, z);
    norm.push(0, 1, 0);
    uv.push(i / segs, j / segs);
    col.push(1, 1, 1);
  };
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      pushVert(i, j);
      pushVert(i, j + 1);
      pushVert(i + 1, j + 1);
      pushVert(i, j);
      pushVert(i + 1, j + 1);
      pushVert(i + 1, j);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(norm), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  return g;
}

let cachedShadeTrees: ShadeTree[] | null = null;

/**
 * Deterministically selects 8 road-edge and lot-corner big shade trees whose overhanging
 * rain-tree crowns reach over the pavement and road edge, guaranteeing dedicated trees beside
 * the NW shop view (-25,-17)->(-58,-39) and the SW wide brown lot (-17,25)->(-39,58), while
 * staying clear of roads, footpaths, buildings, shop doors/signs, crossings, people & view wedge.
 */
export function selectShadeTrees(): ShadeTree[] {
  if (cachedShadeTrees) return cachedShadeTrees;
  const rand = random(311);
  interface Candidate {
    x: number;
    z: number;
    roadAngle: number;
    sectorAngle: number;
    dist: number;
  }
  const candidates: Candidate[] = [];
  for (const road of parsedRoads) {
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 3) continue;
      const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
      for (const side of [-1, 1]) {
        const nx = -uz * side, nz = ux * side;
        for (let s = 1.5; s < len - 0.5; s += 3.0) {
          const rx = a.x + ux * s, rz = a.z + uz * s;
          for (const extra of [2.5, 3.2, 4.0]) {
            const off = road.width / 2 + extra;
            const x = rx + nx * off, z = rz + nz * off;
            const dist = Math.hypot(x, z);
            if (dist < 28 || dist > 112) continue;
            if (!lotAllowed(x, z, 1.85, true, 0.8)) continue;
            if (nearExistingWall(x, z, 1.1)) continue;
            let reachesRoad = false;
            for (let d = 2.0; d <= 5.0; d += 0.6) {
              if (surfaceAt(x - nx * d, z - nz * d)) {
                reachesRoad = true;
                break;
              }
            }
            if (!reachesRoad) continue;
            if (roadTrees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 10.5)) continue;
            candidates.push({
              x,
              z,
              roadAngle: Math.atan2(-nx, -nz),
              sectorAngle: (Math.atan2(x, -z) + Math.PI * 2) % (Math.PI * 2),
              dist,
            });
            break;
          }
        }
      }
    }
  }

  const chosen: ShadeTree[] = [];
  const tooClose = (x: number, z: number, minGap: number) =>
    chosen.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < minGap);

  // Dedicated Slot 1: big shade tree beside the NW view (-25,-17) -> (-58,-39), never before a shop door or sign.
  {
    const dirX = -33 / Math.hypot(33, 22), dirZ = -22 / Math.hypot(33, 22);
    const perpX = -dirZ, perpZ = dirX;
    let bestNw: { x: number; z: number; roadAngle: number; score: number } | null = null;
    for (let x = -60; x <= -24; x += 1.5) {
      for (let z = -48; z <= -14; z += 1.5) {
        const along = (x + 25) * dirX + (z + 17) * dirZ;
        const side = Math.abs((x + 25) * perpX + (z + 17) * perpZ);
        if (along < 10 || along > 42 || side < 6 || side > 21) continue;
        if (!lotAllowed(x, z, 1.75, true, 0.6)) continue;
        if (inShopFront(x, z, 1.65) || nearExistingWall(x, z, 1.0)) continue;
        if (roadTrees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 8.0)) continue;
        const road = nearestRoadInfo(x, z);
        if (road.edgeDist < 1.6 || road.edgeDist > 8.5) continue;
        const score = Math.abs(along - 22) * 0.6 + Math.abs(side - 10.5) * 0.9 + Math.abs(road.edgeDist - 3.2) * 0.8;
        if (!bestNw || score < bestNw.score) bestNw = { x, z, roadAngle: road.angle, score };
      }
    }
    if (bestNw) {
      chosen.push([bestNw.x, bestNw.z, rand(0.82, 0.92), bestNw.roadAngle - 4.4 + rand(-0.22, 0.22)]);
    }
  }

  // Dedicated Slot 2: big shade tree #1 right of the SW road (-17,25)->(-39,58), d < 49.6 so outside inViewWedge.
  {
    let bestSw: { x: number; z: number; roadAngle: number; score: number } | null = null;
    for (let x = -37; x <= -27; x += 1.0) {
      for (let z = 33; z <= 41; z += 1.0) {
        const d = Math.hypot(x, z);
        if (d < 27 || d >= 49.6 || inViewWedge(x, z)) continue;
        if (!clearUnpaved(x, z, 1.55)) continue;
        if (nearZebra(x, z) || inForecourt(x, z) || inLandmarkOrTerminal(x, z, 2.0)) continue;
        if (nearPeople(x, z, 2.0) || nearStaticProps(x, z, 0.7) || nearExistingWall(x, z, 1.0)) continue;
        if (blocksHoarding(x, z, 1.6)) continue;
        const road = nearestRoadInfo(x, z);
        if (road.edgeDist < 1.4 || road.edgeDist > 6.0) continue;
        const score = Math.hypot(x - (-31.0), z - 38.0) + Math.abs(road.edgeDist - 2.8) * 0.8;
        if (!bestSw || score < bestSw.score) bestSw = { x, z, roadAngle: road.angle, score };
      }
    }
    if (bestSw) {
      chosen.push([bestSw.x, bestSw.z, rand(0.84, 0.94), bestSw.roadAngle - 4.4 + rand(-0.2, 0.2)]);
    }
  }

  // Remaining 6 trees spread across distinct approach directions around the junction.
  const targetBearings = [0.42, 1.38, 2.35, 3.08, 4.25, 5.15];
  for (const target of targetBearings) {
    let best: Candidate | null = null;
    let bestScore = Infinity;
    for (const c of candidates) {
      if (tooClose(c.x, c.z, 14.5)) continue;
      let dAngle = Math.abs(c.sectorAngle - target);
      if (dAngle > Math.PI) dAngle = Math.PI * 2 - dAngle;
      if (dAngle > 0.75) continue;
      const distPenalty = Math.abs(c.dist - 60) * 0.014;
      const score = dAngle * 2.2 + distPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (best) {
      const size = rand(0.74, 0.92);
      const turn = best.roadAngle - 4.4 + rand(-0.32, 0.32);
      chosen.push([best.x, best.z, size, turn]);
    }
  }

  if (chosen.length < 8) {
    const sorted = [...candidates].sort((a, b) => Math.abs(a.dist - 62) - Math.abs(b.dist - 62));
    for (const c of sorted) {
      if (chosen.length >= 8) break;
      if (tooClose(c.x, c.z, 14)) continue;
      chosen.push([c.x, c.z, rand(0.74, 0.90), c.roadAngle - 4.4 + rand(-0.32, 0.32)]);
    }
  }

  cachedShadeTrees = chosen;
  return chosen;
}

// ---- Geometry builders ----

function makeGeometry(pos: number[], norm: number[], uv: number[], col: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(norm), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  return g;
}

function pushLeafCard(
  pos: number[], norm: number[], uv: number[], col: number[],
  cx: number, cy: number, cz: number,
  a: number, tilt: number, size: number,
  nx: number, ny: number, nz: number,
  rgb: Point3,
): void {
  const s = size * 0.5;
  const ux = Math.sin(a) * s, uz = -Math.cos(a) * s;
  const vx = Math.cos(a) * Math.sin(tilt) * s, vy = Math.cos(tilt) * s, vz = Math.sin(a) * Math.sin(tilt) * s;
  const nLen = Math.hypot(nx, ny, nz) || 1;
  const nnx = nx / nLen, nny = ny / nLen, nnz = nz / nLen;
  for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
    const sp = p * 2 - 1, sq = q * 2 - 1;
    pos.push(cx + ux * sp + vx * sq, cy + vy * sq, cz + uz * sp + vz * sq);
    norm.push(nnx, nny, nnz);
    uv.push(p, q);
    col.push(rgb[0], rgb[1], rgb[2]);
  }
}

function pushDoubleTri(
  pos: number[], norm: number[], uv: number[], col: number[],
  a: Point3, b: Point3, c: Point3,
  rgb: Point3,
): void {
  const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
  const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
  let nx = e1y * e2z - e1z * e2y;
  let ny = e1z * e2x - e1x * e2z;
  let nz = e1x * e2y - e1y * e2x;
  const nLen = Math.hypot(nx, ny, nz);
  if (nLen < 1e-6) {
    nx = 0; ny = 1; nz = 0;
  } else {
    nx /= nLen; ny /= nLen; nz /= nLen;
  }
  const frontShade = ny >= 0 ? 1 : 0.78;
  const backShade = ny >= 0 ? 0.78 : 1;
  const front: [Point3, number, number][] = [[a, 0, 0], [b, 1, 0], [c, 0.5, 1]];
  for (const [pt, u, v] of front) {
    pos.push(pt[0], pt[1], pt[2]);
    norm.push(nx, ny, nz);
    uv.push(u, v);
    col.push(rgb[0] * frontShade, rgb[1] * frontShade, rgb[2] * frontShade);
  }
  const back: [Point3, number, number][] = [[a, 0, 0], [c, 0.5, 1], [b, 1, 0]];
  for (const [pt, u, v] of back) {
    pos.push(pt[0], pt[1], pt[2]);
    norm.push(-nx, -ny, -nz);
    uv.push(u, v);
    col.push(rgb[0] * backShade, rgb[1] * backShade, rgb[2] * backShade);
  }
}

function pushDoubleQuad(
  pos: number[], norm: number[], uv: number[], col: number[],
  a: Point3, b: Point3, c: Point3, d: Point3,
  rgb: Point3,
): void {
  pushDoubleTri(pos, norm, uv, col, a, b, c, rgb);
  pushDoubleTri(pos, norm, uv, col, a, c, d, rgb);
}

/** Crisp standing grass tuft (0.24 to 0.54 m) for park lawns, wall feet and tree bases. */
function addGrassTuft(batch: Batch, rand: Rand, x: number, y: number, z: number, height: number): void {
  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const blades = 5;
  for (let i = 0; i < blades; i++) {
    const a = i * 2.39996 + rand(-0.45, 0.45);
    const r = rand(0.02, 0.16);
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const h = height * rand(0.62, 1.12);
    const w = rand(0.026, 0.048);
    const sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    const lean = h * rand(0.32, 0.68);
    const left: Point3 = [bx - sx, -0.015, bz - sz];
    const right: Point3 = [bx + sx, -0.015, bz + sz];
    const tip: Point3 = [bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean];
    const rgb: Point3 = i === blades - 1 && rand() < 0.55
      ? [rand(1.24, 1.52), rand(0.88, 1.08), rand(0.42, 0.54)]
      : rand() < 0.42
        ? [rand(1.06, 1.32), rand(1.18, 1.40), rand(0.48, 0.64)]
        : [rand(0.62, 0.88), rand(0.84, 1.06), rand(0.44, 0.58)];
    pushDoubleTri(pos, norm, uv, col, left, right, tip, rgb);
  }
  batch.add("grass", makeGeometry(pos, norm, uv, col), 1, matrix([x, y, z], rand(0, 6.28)));
}

/** Lush tropical sword-fern rosette (6 arching fronds) for damp laterite wall feet. */
function addFernClump(batch: Batch, rand: Rand, x: number, y: number, z: number, scale: number): void {
  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const fronds = 6;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + rand(-0.28, 0.28);
    const dx = Math.cos(a), dz = Math.sin(a);
    const sx = -dz, sz = dx;
    const reach = rand(0.38, 0.58) * scale;
    const lift = rand(0.26, 0.44) * scale;
    const midW = rand(0.075, 0.105) * scale;
    const baseW = 0.022 * scale;
    const b0: Point3 = [dx * 0.03 - sx * baseW, 0.02, dz * 0.03 - sz * baseW];
    const b1: Point3 = [dx * 0.03 + sx * baseW, 0.02, dz * 0.03 + sz * baseW];
    const m0: Point3 = [dx * reach * 0.56 - sx * midW, lift, dz * reach * 0.56 - sz * midW];
    const m1: Point3 = [dx * reach * 0.56 + sx * midW, lift, dz * reach * 0.56 + sz * midW];
    const tip: Point3 = [dx * reach, Math.max(0.06, lift - 0.16 * scale), dz * reach];
    const baseRgb: Point3 = [rand(0.44, 0.62), rand(0.76, 0.94), rand(0.38, 0.48)];
    const tipRgb: Point3 = [rand(0.78, 1.02), rand(1.12, 1.32), rand(0.46, 0.58)];
    pushDoubleQuad(pos, norm, uv, col, b0, b1, m1, m0, baseRgb);
    pushDoubleTri(pos, norm, uv, col, m0, m1, tip, tipRgb);
  }
  batch.add("grass", makeGeometry(pos, norm, uv, col), 1, matrix([x, y, z], rand(0, 6.28)));
}

/** Dried brown fallen coconut palm frond lying curved on the grass. */
function addFallenPalmFrond(batch: Batch, rand: Rand, x: number, y: number, z: number, yaw: number, scale: number): void {
  const at = matrix([x, y, z], yaw);
  const len = rand(1.75, 2.35) * scale;
  const curve = rand(-0.34, 0.34) * scale;
  const spine = (t: number): Point3 => [
    len * (t - 0.45),
    0.045 + Math.sin(t * Math.PI) * 0.08 * scale + (1 - t) * 0.03,
    curve * Math.sin(t * Math.PI),
  ];
  batch.add(
    "bark",
    tube([spine(0), spine(0.33), spine(0.67), spine(1)], 0.032 * scale, 4, 3, 0.25),
    [1.46, 0.96, 0.52],
    at,
  );
  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const pairs = 7;
  for (let i = 0; i < pairs; i++) {
    const t = 0.16 + (i / pairs) * 0.78;
    const p0 = spine(t);
    const p1 = spine(Math.min(1, t + 0.09));
    const tx = p1[0] - p0[0], tz = p1[2] - p0[2];
    const tLen = Math.hypot(tx, tz) || 1;
    const ux = tx / tLen, uz = tz / tLen;
    const blade = (0.34 + 0.22 * Math.sin(Math.PI * t)) * scale;
    for (const side of [-1, 1]) {
      const tip: Point3 = [
        p0[0] + ux * blade * 0.48 - uz * side * blade * 0.85,
        Math.max(0.015, p0[1] - 0.025 + rand(-0.01, 0.04)),
        p0[2] + uz * blade * 0.48 + ux * side * blade * 0.85,
      ];
      const k = rand(0.84, 1.14);
      pushDoubleTri(pos, norm, uv, col, p0, p1, tip, [1.50 * k, 0.92 * k, 0.44 * k]);
    }
  }
  batch.add("grass", makeGeometry(pos, norm, uv, col), 1, at);
}

/** Cluster of 2 or 3 fallen coconuts (brown dry husks + weathered green-tan nut) on the grass. */
function addFallenCoconuts(batch: Batch, rand: Rand, x: number, y: number, z: number): void {
  const nutGeo = lathe([[0.014, -0.125], [0.092, -0.02], [0.088, 0.045], [0.014, 0.125]], 5);
  const count = rand() < 0.55 ? 2 : 3;
  for (let i = 0; i < count; i++) {
    const a = i * 2.2 + rand(-0.4, 0.4);
    const d = i === 0 ? 0 : rand(0.24, 0.55);
    const cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d;
    const k = rand(0.85, 1.15);
    const green = i === count - 1 && rand() < 0.42;
    const tint: Point3 = green ? [0.84 * k, 0.94 * k, 0.46 * k] : [1.44 * k, 0.90 * k, 0.46 * k];
    const at = matrix([cx, y + 0.082, cz], rand(0, 6.28), rand(1.3, 1.6), rand(-0.25, 0.25));
    batch.add("bark", nutGeo.clone(), tint, at);
    batch.add("contact", contact(0.36, 0.36, [cx, y, cz]));
  }
}

/** Tall wild grass and roadside weeds clump (0.35 to 0.95 m) with yellow-green tips and brown dead lower blades. */
function addWeedClump(batch: Batch, rand: Rand, x: number, y: number, z: number, height: number, far: boolean): void {
  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const blades = far ? 4 : 6;
  for (let i = 0; i < blades; i++) {
    const a = i * 2.39996 + rand(-0.4, 0.4);
    const r = rand(0.03, 0.24);
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const h = height * rand(0.58, 1.08);
    const w = rand(0.035, 0.068);
    const sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    const lean = h * rand(0.35, 0.72);
    const left: Point3 = [bx - sx, -0.02, bz - sz];
    const right: Point3 = [bx + sx, -0.02, bz + sz];
    const tip: Point3 = [bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean];
    const tone = rand();
    const rgb: Point3 = i === blades - 1 && rand() < 0.75
      ? [rand(1.3, 1.65), rand(0.85, 1.08), rand(0.42, 0.56)]
      : tone < 0.35
        ? [rand(1.18, 1.42), rand(1.24, 1.46), rand(0.52, 0.68)]
        : tone < 0.7
          ? [rand(0.76, 0.98), rand(0.84, 1.02), rand(0.50, 0.66)]
          : [rand(0.52, 0.74), rand(0.76, 0.96), rand(0.42, 0.56)];
    pushDoubleTri(pos, norm, uv, col, left, right, tip, rgb);
  }
  if (!far) {
    for (let i = 0; i < 2; i++) {
      const a = rand(0, Math.PI * 2);
      const reach = height * rand(0.45, 0.7);
      const lift = height * rand(0.28, 0.5);
      const w = rand(0.09, 0.14);
      const dx = Math.cos(a), dz = Math.sin(a);
      const p0: Point3 = [dx * 0.05, 0.04, dz * 0.05];
      const p1: Point3 = [dx * reach * 0.55 - dz * w, lift + 0.05, dz * reach * 0.55 + dx * w];
      const p2: Point3 = [dx * reach, lift - 0.08, dz * reach];
      const p3: Point3 = [dx * reach * 0.55 + dz * w, lift + 0.05, dz * reach * 0.55 - dx * w];
      const rgb: Point3 = i === 0
        ? [rand(0.62, 0.85), rand(0.88, 1.12), rand(0.46, 0.60)]
        : [rand(1.25, 1.5), rand(0.80, 0.98), rand(0.42, 0.55)];
      pushDoubleQuad(pos, norm, uv, col, p0, p1, p2, p3, rgb);
    }
  }
  batch.add("grass", makeGeometry(pos, norm, uv, col), 1, matrix([x, y, z], rand(0, 6.28)));
}

/** Hibiscus or croton hedge clump using alpha-tested leaf cards, with brown dead leaves at the base. */
function addHedgeUnit(
  batch: Batch, rand: Rand, x: number, y: number, z: number,
  height: number, radius: number, croton: boolean, far: boolean, withContact: boolean,
): void {
  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const count = far ? 6 : 12;
  const cy = height * 0.52;
  for (let i = 0; i < count; i++) {
    const up = 1 - (2 * (i + 0.5)) / count;
    const turn = i * 2.39996 + rand(-0.35, 0.35);
    const r = rand(0.42, 1.0);
    const flat = Math.sqrt(Math.max(0, 1 - up * up));
    const cx = Math.cos(turn) * flat * radius * r;
    const py = Math.max(0.14, cy + up * height * 0.46 * r);
    const cz = Math.sin(turn) * flat * radius * r;
    const cardSize = (far ? 0.88 : 0.64) * rand(0.82, 1.2);
    const low = py < 0.34;
    let rgb: Point3;
    if (low && rand() < 0.65) {
      rgb = [rand(1.18, 1.44), rand(0.74, 0.92), rand(0.38, 0.50)];
    } else if (croton) {
      const k = rand();
      rgb = k < 0.36
        ? [rand(1.32, 1.60), rand(1.08, 1.32), rand(0.32, 0.46)]
        : k < 0.62
          ? [rand(1.24, 1.48), rand(0.44, 0.62), rand(0.28, 0.38)]
          : [rand(0.50, 0.72), rand(0.74, 0.92), rand(0.38, 0.50)];
    } else if (!far && i === 1 && rand() < 0.55) {
      rgb = [1.85, 0.38, 0.34];
    } else if (up > 0.45 && rand() < 0.5) {
      rgb = [rand(1.05, 1.28), rand(1.16, 1.34), rand(0.48, 0.60)];
    } else {
      const s = rand(0.78, 1.06) * (0.82 + up * 0.22);
      rgb = [0.62 * s, 0.88 * s, 0.48 * s];
    }
    pushLeafCard(pos, norm, uv, col, cx, py, cz, turn + rand(-0.55, 0.55), rand(-0.55, 0.55), cardSize, cx, py - cy + height * 0.35, cz, rgb);
  }
  batch.add("leaves", makeGeometry(pos, norm, uv, col), 1, matrix([x, y, z], rand(0, 6.28)));
  if (withContact) batch.add("contact", contact(radius * 2.1, radius * 2.1, [x, y, z]));
}

/** Banana clump (3 to 4 m tall) with pseudostems, broad wind-torn leaves, and soft crown ground shade. */
function addBananaClump(
  batch: Batch, crownShade: Material, rand: Rand, x: number, y: number, z: number, scale: number, far: boolean,
): void {
  const at = matrix([x, y, z], rand(0, 6.28));
  const stemH = rand(1.65, 2.15) * scale;
  batch.add("bark", cylinder(0.125 * scale, 0.088 * scale, stemH, far ? 4 : 5, [0, -0.04, 0]), [1.18, 1.28, 0.72], at);
  if (!far) {
    const sa = rand(0, 6.28);
    const sx = Math.cos(sa) * 0.26, sz = Math.sin(sa) * 0.26;
    batch.add(
      "bark",
      cylinder(0.085 * scale, 0.06 * scale, stemH * 0.68, 4, [0, -0.04, 0]).rotateZ(0.14).translate(sx, 0, sz),
      [1.26, 1.34, 0.76],
      at,
    );
  }

  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const leafCount = far ? 4 : 6;
  const segs = 2;
  for (let f = 0; f < leafCount; f++) {
    const yaw = f * 2.39996 + rand(-0.32, 0.32);
    const dx = Math.cos(yaw), dz = Math.sin(yaw);
    const young = f === 0;
    const dead = f === leafCount - 1 && rand() < 0.85;
    const reach = (young ? rand(0.65, 0.95) : dead ? rand(1.1, 1.45) : rand(1.45, 2.05)) * scale;
    const lift = (young ? rand(1.75, 2.15) : dead ? rand(0.15, 0.4) : rand(1.45, 2.05)) * scale;
    const droop = (young ? 0.35 : dead ? 1.55 : rand(1.15, 1.65)) * scale;
    const maxHalfW = (young ? 0.16 : rand(0.24, 0.32)) * scale;
    const baseY = dead ? stemH * 0.76 : stemH * rand(0.9, 1.0);
    const spine = (t: number): Point3 => [
      dx * (0.08 + reach * t),
      baseY + lift * t - droop * t * t,
      dz * (0.08 + reach * t),
    ];
    const leafRgb: Point3 = young
      ? [1.44, 1.50, 0.56]
      : dead
        ? [1.48, 0.88, 0.44]
        : f % 2 === 0
          ? [rand(0.68, 0.86), rand(1.06, 1.24), rand(0.48, 0.58)]
          : [rand(0.84, 1.04), rand(1.08, 1.22), rand(0.52, 0.62)];

    for (let s = 0; s < segs; s++) {
      const gap = young ? 0.005 : 0.042;
      const t0 = 0.08 + (s / segs) * 0.9 + (s > 0 ? gap : 0);
      const t1 = Math.min(0.99, 0.08 + ((s + 1) / segs) * 0.9);
      const p0 = spine(t0), p1 = spine(t1);
      const w0 = maxHalfW * Math.sin(Math.PI * (0.14 + 0.82 * t0));
      const w1 = maxHalfW * Math.sin(Math.PI * (0.14 + 0.82 * t1));
      for (const side of [-1, 1]) {
        const tearDrop = young ? 0.16 : rand(0.26, 0.52);
        const o0: Point3 = [p0[0] - dz * side * w0, p0[1] - w0 * tearDrop, p0[2] + dx * side * w0];
        const o1: Point3 = [p1[0] - dz * side * w1, p1[1] - w1 * (tearDrop + 0.12), p1[2] + dx * side * w1];
        const shade = side > 0 ? 1.0 : 0.9;
        pushDoubleQuad(pos, norm, uv, col, p0, o0, o1, p1, [leafRgb[0] * shade, leafRgb[1] * shade, leafRgb[2] * shade]);
      }
    }
  }
  batch.add("grass", makeGeometry(pos, norm, uv, col), 1, at);
  batch.add("contact", contact(1.1 * scale, 1.1 * scale, [x, y, z]));
  batch.add(crownShade, makeCrownShadePatch(x, z, 2.3 * scale, 2.3 * scale, 1));
}

/** Young coconut palm (4 to 6 m total height): curved ringed trunk, arching fronds and soft crown shade. */
function addYoungPalm(
  batch: Batch, colliders: Collider[], crownShade: Material, rand: Rand,
  x: number, y: number, z: number, height: number, far: boolean,
): void {
  const trunkH = height * rand(0.56, 0.66);
  const lean = rand(0.25, 0.58);
  const turn = rand(0, 6.28);
  const at = matrix([x, y, z], turn);
  const stem: Point3[] = [
    [0, -0.05, 0],
    [lean * 0.14, trunkH * 0.34, 0],
    [lean * 0.52, trunkH * 0.70, 0],
    [lean, trunkH, 0],
  ];
  batch.add("bark", tube(stem, 0.145, far ? 3 : 5, 4, 0.68), rand(0.85, 1.1), at);

  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const fronds = far ? 6 : 8;
  const pairs = far ? 3 : 5;
  for (let f = 0; f < fronds; f++) {
    const a = f * 2.39996 + rand(-0.22, 0.22);
    const dx = Math.cos(a), dz = Math.sin(a);
    const reach = (height * 0.34) * rand(0.86, 1.14);
    const lift = 1.45 - (f / fronds) * 1.85 + rand(-0.15, 0.15);
    const spine = (t: number): Point3 => [
      lean + dx * reach * t * (1 - 0.14 * t),
      trunkH + 0.05 + lift * 1.65 * t - 1.85 * t * t,
      dz * reach * t * (1 - 0.14 * t),
    ];
    const dead = f >= fronds - 2;
    const young = f < 2;
    const baseRgb: Point3 = dead
      ? [1.55, 0.96, 0.48]
      : young
        ? [1.34, 1.42, 0.54]
        : [rand(0.70, 0.94), rand(0.96, 1.14), rand(0.50, 0.62)];

    for (let i = 0; i < pairs; i++) {
      const t = 0.14 + (i / pairs) * 0.80;
      const p0 = spine(t);
      const p1 = spine(Math.min(1.02, t + 0.12));
      const tip = spine(Math.min(1.08, t + 0.22));
      const blade = (0.72 + height * 0.06) * Math.sin(Math.PI * (0.18 + t * 0.78));
      for (const side of [-1, 1]) {
        const end: Point3 = [
          tip[0] - dz * side * blade * 0.68,
          tip[1] - blade * rand(0.52, 0.88),
          tip[2] + dx * side * blade * 0.68,
        ];
        const k = rand(0.86, 1.12);
        pushDoubleTri(pos, norm, uv, col, p0, p1, end, [baseRgb[0] * k, baseRgb[1] * k, baseRgb[2] * k]);
      }
    }
  }
  batch.add("grass", makeGeometry(pos, norm, uv, col), 1, at);
  batch.add("contact", contact(0.95, 0.95, [x, y, z]));
  const cx = x + Math.cos(turn) * lean, cz = z - Math.sin(turn) * lean;
  const crownR = height * 0.42;
  batch.add(crownShade, makeCrownShadePatch(cx, cz, crownR, crownR, far ? 1 : 2));
  colliders.push({ center: [x, y + 1.6, z], half: [0.22, 1.6, 0.22] });
}

/**
 * Jackfruit or mango tree (7 to 10 m) with fine ~40% smaller leaf cards (denser within 45 m),
 * noticeably darker inside the crown and brighter on top, plus a soft darker ground patch under the crown.
 */
function addMangoOrJackfruit(
  batch: Batch, colliders: Collider[], crownShade: Material, rand: Rand,
  x: number, y: number, z: number, height: number, dist: number,
): void {
  const close = dist <= CLOSE_TREE;
  const far = dist > FAR_TREE;
  const jackfruit = rand() < 0.42;
  const at = matrix([x, y, z], rand(0, 6.28));
  const forkY = height * rand(0.28, 0.36);

  if (far) {
    batch.add("bark", cylinder(0.32, 0.22, forkY + 1.2, 5, [0, -0.06, 0]), rand(0.68, 0.88), at);
  } else {
    const trunkProfile: [number, number][] = [
      [0.48, -0.06], [0.36, 0.35], [0.31, forkY * 0.55], [0.28, forkY], [0.22, forkY + 0.55], [0.06, forkY + 0.9],
    ];
    batch.add("bark", lathe(trunkProfile, close ? 7 : 5), rand(0.66, 0.86), at);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + rand(-0.35, 0.35);
      const r = height * (jackfruit ? 0.20 : 0.26);
      const topY = height * rand(0.56, 0.66);
      batch.add(
        "bark",
        tube(
          [[0, forkY - 0.1, 0], [Math.cos(a) * r * 0.5, (forkY + topY) * 0.5, Math.sin(a) * r * 0.5], [Math.cos(a) * r, topY, Math.sin(a) * r]],
          0.14, 3, 4, 0.45,
        ),
        rand(0.65, 0.85),
        at,
      );
    }
  }

  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const cy = height * (jackfruit ? 0.64 : 0.66);
  const rx = height * (jackfruit ? 0.36 : 0.44);
  const ry = height * (jackfruit ? 0.35 : 0.33);
  const count = close ? 148 : far ? 28 : 64;
  const baseCard = close ? 0.88 : far ? 1.32 : 1.00;
  const lobes: [number, number, number][] = [
    [0, 0.08 * ry, 0],
    [rx * 0.34, -ry * 0.12, rx * 0.18],
    [-rx * 0.32, -ry * 0.08, rx * 0.24],
    [rx * 0.10, ry * 0.16, -rx * 0.30],
    [-rx * 0.18, ry * 0.14, -rx * 0.22],
  ];
  const oliveTree = rand() < 0.28;
  for (let i = 0; i < count; i++) {
    const up = 1 - (2 * (i + 0.5)) / count;
    const turn = i * 2.39996 + rand(-0.30, 0.30);
    const flat = Math.sqrt(Math.max(0, 1 - up * up));
    const lobe = lobes[i % lobes.length];
    const shell = close && i % 4 === 0 ? rand(0.32, 0.64) : rand(0.56, 1.04);
    const cx = lobe[0] + Math.cos(turn) * flat * rx * 0.82 * shell;
    const py = cy + lobe[1] + up * ry * 0.86 * shell;
    const cz = lobe[2] + Math.sin(turn) * flat * rx * 0.82 * shell;
    const size = baseCard * rand(0.80, 1.18);

    // Darker inside the crown, lighter on top.
    const radial = Math.min(1, Math.hypot(cx / rx, (py - cy) / ry, cz / rx) * 1.04);
    const coreShade = 0.32 + 0.68 * radial;
    const topNorm = Math.max(0, Math.min(1, (py - (cy - ry)) / (2 * ry)));
    const topBoost = 0.56 + 0.78 * topNorm;
    const light = coreShade * topBoost;

    let baseRgb: Point3;
    if (up < -0.55 && rand() < 0.20) {
      baseRgb = [1.14, 0.72, 0.38];
    } else if (topNorm > 0.72 && radial > 0.65 && rand() < 0.55) {
      baseRgb = jackfruit ? [0.84, 1.08, 0.46] : [1.08, 1.22, 0.50];
    } else if (oliveTree) {
      const k = rand(0.84, 1.10);
      baseRgb = [0.78 * k, 0.90 * k, 0.52 * k];
    } else {
      const k = rand(0.82, 1.08);
      baseRgb = jackfruit ? [0.46 * k, 0.76 * k, 0.38 * k] : [0.56 * k, 0.86 * k, 0.44 * k];
    }
    const rgb: Point3 = [baseRgb[0] * light, baseRgb[1] * light, baseRgb[2] * light];
    pushLeafCard(pos, norm, uv, col, cx, py, cz, turn + rand(-0.6, 0.6), rand(-0.55, 0.55), size, cx, py - cy + ry * 0.45, cz, rgb);
  }
  batch.add("leaves", makeGeometry(pos, norm, uv, col), 1, at);
  batch.add("contact", contact(1.3, 1.3, [x, y, z]));
  batch.add(crownShade, makeCrownShadePatch(x, z, rx * 1.22, rx * 1.22, close ? 3 : 2));
  colliders.push({ center: [x, y + 1.8, z], half: [0.42, 1.8, 0.42] });
}

/**
 * Wide-crowned spreading shade tree built in lots.ts (for View 2's second road-edge shade tree),
 * reaching over the road with fine layered foliage, dark interior, sunlit crown top & draped ground shade.
 */
function addSpreadingShadeTree(
  batch: Batch, colliders: Collider[], crownShade: Material, rand: Rand,
  x: number, y: number, z: number, roadAngle: number,
): void {
  const at = matrix([x, y, z], roadAngle);
  const trunkProfile: [number, number][] = [
    [0.64, -0.06], [0.48, 0.35], [0.40, 1.4], [0.38, 2.5], [0.30, 3.1], [0.08, 3.4],
  ];
  batch.add("bark", lathe(trunkProfile, 8), 0.78, at);
  // Four spreading limbs; limb 0 (+Z in rotated frame) reaches directly over the SW road edge.
  const limbs: [number, number, number, number][] = [
    [0.0, 5.4, 6.9, 3.6],
    [1.65, 3.8, 7.6, 3.1],
    [-1.55, 3.9, 7.2, 3.0],
    [3.1, 3.2, 8.2, 2.9],
  ];
  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  for (const [bearing, reach, topY, rad] of limbs) {
    const sx = Math.sin(bearing), sz = Math.cos(bearing);
    batch.add(
      "bark",
      tube(
        [[0, 2.4, 0], [sx * reach * 0.45, 2.6 + (topY - 2.6) * 0.62, sz * reach * 0.45], [sx * reach, topY - 0.8, sz * reach]],
        0.22, 5, 5, 0.38,
      ),
      rand(0.72, 0.90),
      at,
    );
    const cards = Math.round(rad * 12);
    const lx = sx * reach, lz = sz * reach;
    const ry = rad * 0.48;
    for (let i = 0; i < cards; i++) {
      const up = 1 - (2 * (i + 0.5)) / cards;
      const turn = i * 2.39996 + rand(-0.3, 0.3);
      const flat = Math.sqrt(Math.max(0, 1 - up * up));
      const shell = i % 4 === 0 ? rand(0.32, 0.62) : rand(0.58, 1.04);
      const cx = lx + Math.cos(turn) * flat * rad * shell;
      const py = topY + up * ry * shell;
      const cz = lz + Math.sin(turn) * flat * rad * shell;
      const size = 0.86 * rand(0.80, 1.18);
      const radial = Math.min(1, Math.hypot((cx - lx) / rad, (py - topY) / ry, (cz - lz) / rad));
      const coreShade = 0.34 + 0.66 * radial;
      const topNorm = Math.max(0, Math.min(1, (up + 1) * 0.5));
      const topBoost = 0.58 + 0.74 * topNorm;
      const light = coreShade * topBoost;
      const k = rand(0.84, 1.08);
      const rgb: Point3 = topNorm > 0.72 && radial > 0.62
        ? [0.96 * k * light, 1.14 * k * light, 0.48 * k * light]
        : [0.56 * k * light, 0.84 * k * light, 0.44 * k * light];
      pushLeafCard(pos, norm, uv, col, cx, py, cz, turn + rand(-0.6, 0.6), rand(-0.5, 0.5), size, cx - lx, py - topY + ry * 0.5, cz - lz, rgb);
    }
  }
  batch.add("leaves", makeGeometry(pos, norm, uv, col), 1, at);
  batch.add("contact", contact(1.7, 1.7, [x, y, z]));
  // Offset soft crown shadow slightly toward the overhanging road-side limb.
  const sx = x + Math.sin(roadAngle) * 1.1, sz = z + Math.cos(roadAngle) * 1.1;
  batch.add(crownShade, makeCrownShadePatch(sx, sz, 6.4, 6.0, 3));
  colliders.push({ center: [x, y + 1.8, z], half: [0.46, 1.8, 0.46] });
}

// ---- Clutter & roadside props ----

/** Mounded stack of fibrous brown coconut husks ("bark"). */
function addCoconutHusks(batch: Batch, rand: Rand, at: ReturnType<typeof matrix>): void {
  const huskGeo = lathe([[0.012, -0.13], [0.092, -0.02], [0.088, 0.04], [0.012, 0.13]], 5);
  const spots: [number, number, number, number][] = [
    [-0.24, 0.08, -0.08, 0.4], [0.02, 0.08, -0.10, 1.2], [0.25, 0.08, -0.04, 2.1],
    [-0.14, 0.08, 0.12, 2.7], [0.14, 0.08, 0.10, 0.8],
    [-0.08, 0.21, 0.02, 1.9], [0.11, 0.20, -0.01, 0.3],
  ];
  for (const [hx, hy, hz, ry] of spots) {
    const k = rand(0.84, 1.18);
    const local = matrix([hx, hy, hz], ry, rand(1.1, 1.6), rand(-0.3, 0.3)).premultiply(at);
    batch.add("bark", huskGeo.clone(), [1.42 * k, 0.92 * k, 0.50 * k], local);
  }
  batch.add("contact", contact(1.15, 0.82), 1, at);
}

/** Stacked split firewood logs ("bark"). */
function addFirewoodStack(batch: Batch, rand: Rand, at: ReturnType<typeof matrix>): void {
  const rows: [number, number][] = [[4, 0.06], [3, 0.16], [2, 0.25]];
  for (const [count, y] of rows) {
    for (let i = 0; i < count; i++) {
      const lx = (i - (count - 1) / 2) * 0.125 + rand(-0.01, 0.01);
      const r = rand(0.044, 0.062);
      const len = rand(0.68, 0.84);
      const log = cylinder(r, r * 0.9, len, 5, [0, -len / 2, 0]).rotateX(Math.PI / 2);
      const k = rand(0.75, 1.22);
      const local = matrix([lx, y, rand(-0.03, 0.03)], rand(-0.06, 0.06), 0, rand(-0.04, 0.04)).premultiply(at);
      batch.add("bark", log, [1.18 * k, 0.95 * k, 0.72 * k], local);
    }
  }
  batch.add("contact", contact(0.98, 1.08), 1, at);
}

/** Roadside heap of cut Kerala red-brown laterite building blocks ("laterite"). */
function addLateriteHeap(batch: Batch, rand: Rand, x: number, y: number, z: number, yaw: number): void {
  const at = matrix([x, y, z], yaw);
  const bw = 0.42, bh = 0.20, bd = 0.22;
  const blockTint = (): Point3 => [0.95 * rand(0.86, 1.12), 0.92 * rand(0.84, 1.06), 1.04 * rand(0.82, 1.04)];
  const laid: [number, number, number, number][] = [
    [-0.46, bh * 0.5, -0.24, 0.05], [0.0, bh * 0.5, -0.25, -0.04], [0.46, bh * 0.5, -0.22, 0.08],
    [-0.44, bh * 0.5, 0.04, -0.06], [0.02, bh * 0.5, 0.02, 0.03], [0.48, bh * 0.5, 0.06, -0.07],
    [-0.22, bh * 0.5, 0.30, 0.14], [0.28, bh * 0.5, 0.29, -0.18],
    [-0.26, bh * 1.5, -0.14, 0.08], [0.20, bh * 1.5, -0.12, -0.06],
    [-0.20, bh * 1.5, 0.12, -0.05], [0.24, bh * 1.5, 0.14, 0.10],
    [-0.02, bh * 2.5, -0.02, 0.12], [0.38, bh * 2.48, 0.0, -0.24],
  ];
  for (const [bx, by, bz, ry] of laid) {
    const local = matrix([bx, by, bz], ry).premultiply(at);
    batch.add("laterite", box(bw, bh, bd), blockTint(), local);
  }
  // Two tumbled loose blocks leaning against the edge of the stack.
  batch.add("laterite", box(bw, bh, bd), blockTint(), matrix([-0.74, 0.11, 0.22], 0.62, 0.18, 0.14).premultiply(at));
  batch.add("laterite", box(bw, bh, bd), blockTint(), matrix([0.74, 0.10, -0.18], -0.45, -0.12, 0.08).premultiply(at));
  batch.add("contact", contact(1.95, 1.35), 1, at);
}

/** Ribbed 200L blue or teal roadside water drum ("concrete" with boosted vertex tint). */
function addWaterDrum(batch: Batch, rand: Rand, at: ReturnType<typeof matrix>): void {
  const profile: [number, number][] = [
    [0.27, 0], [0.28, 0.28], [0.30, 0.31], [0.28, 0.34],
    [0.28, 0.58], [0.30, 0.61], [0.28, 0.64], [0.28, 0.87], [0.015, 0.87],
  ];
  const drumTint: Point3 = rand() < 0.72 ? [0.28, 0.92, 2.35] : [0.36, 1.22, 1.48];
  batch.add("concrete", lathe(profile, 8), drumTint, at);
  batch.add("concrete", cylinder(0.26, 0.26, 0.035, 8, [0, 0.865, 0]), [0.22, 0.24, 0.28], at);
  batch.add("contact", contact(0.98, 0.98), 1, at);
}

/** Two or three stacked colourful market plastic crates ("concrete" with boosted vertex tints). */
function addPlasticCrates(batch: Batch, rand: Rand, at: ReturnType<typeof matrix>): void {
  const palette: Point3[] = [[2.15, 0.42, 0.34], [0.38, 0.92, 2.15], [0.44, 1.42, 0.56], [1.95, 1.38, 0.32]];
  const stack = rand() < 0.55 ? 2 : 3;
  for (let i = 0; i < stack; i++) {
    const tint = palette[Math.floor(rand(0, palette.length))];
    const cAt = matrix([rand(-0.04, 0.04), i * 0.275, rand(-0.04, 0.04)], rand(-0.18, 0.18)).premultiply(at);
    batch.add("concrete", box(0.50, 0.03, 0.36, [0, 0.015, 0]), tint, cAt);
    for (const sz of [-0.165, 0.165]) {
      batch.add("concrete", box(0.50, 0.08, 0.025, [0, 0.08, sz]), tint, cAt);
      batch.add("concrete", box(0.50, 0.07, 0.028, [0, 0.23, sz]), tint, cAt);
    }
    for (const sx of [-0.235, 0.235]) {
      batch.add("concrete", box(0.025, 0.25, 0.36, [sx, 0.14, 0]), tint, cAt);
    }
  }
  batch.add("contact", contact(0.92, 0.78), 1, at);
}

/** Classic roadster bicycle (either leaned against a wall or parked on a kickstand). */
function addLeaningBicycle(batch: Batch, rand: Rand, at: ReturnType<typeof matrix>, leanSign: number, kickstand = false): void {
  const tiltAngle = leanSign * (kickstand ? 0.12 : 0.21);
  const tilted = matrix([0, 0, 0], 0, tiltAngle, 0).premultiply(at);
  const dark: Point3 = [0.22, 0.23, 0.25];
  const rim: Point3 = [1.15, 1.18, 1.22];
  const frameColours: Point3[] = [[0.22, 0.24, 0.28], [1.18, 0.28, 0.26], [0.26, 0.62, 1.15]];
  const frame = frameColours[Math.floor(rand(0, frameColours.length))];
  const tyreProfile: [number, number][] = [[0.285, -0.018], [0.33, -0.011], [0.33, 0.011], [0.285, 0.018], [0.285, -0.018]];

  for (const wx of [-0.52, 0.52]) {
    batch.add("concrete", lathe(tyreProfile, 8).rotateX(Math.PI / 2).translate(wx, 0.33, 0), dark, tilted);
    batch.add("concrete", bar([wx - 0.29, 0.33, 0], [wx + 0.29, 0.33, 0], 0.012), rim, tilted);
    batch.add("concrete", bar([wx, 0.04, 0], [wx, 0.62, 0], 0.012), rim, tilted);
  }
  batch.add("concrete", bar([-0.52, 0.33, 0], [-0.08, 0.34, 0], 0.026), frame, tilted);
  batch.add("concrete", bar([-0.52, 0.33, 0], [-0.20, 0.76, 0], 0.024), frame, tilted);
  batch.add("concrete", bar([-0.08, 0.34, 0], [-0.20, 0.80, 0], 0.028), frame, tilted);
  batch.add("concrete", bar([-0.08, 0.34, 0], [0.36, 0.76, 0], 0.028), frame, tilted);
  batch.add("concrete", bar([-0.20, 0.76, 0], [0.36, 0.78, 0], 0.026), frame, tilted);
  batch.add("concrete", bar([0.52, 0.33, 0], [0.35, 0.88, 0], 0.028), frame, tilted);
  batch.add("concrete", bar([0.35, 0.88, -0.22], [0.35, 0.88, 0.22], 0.024), rim, tilted);
  batch.add("concrete", box(0.22, 0.055, 0.14, [-0.22, 0.85, 0]), dark, tilted);
  batch.add("concrete", box(0.36, 0.025, 0.14, [-0.50, 0.72, 0]), dark, tilted);
  if (kickstand) {
    batch.add("concrete", bar([-0.46, 0.33, 0], [-0.52, 0.01, leanSign * 0.22], 0.018), dark, at);
  }
  batch.add("contact", contact(1.65, 0.68), 1, at);
}

/** Wooden Kerala two-wheeled roadside hand cart (unthuvandi) with burlap sacks. */
function addHandCart(batch: Batch, rand: Rand, x: number, y: number, z: number, yaw: number): void {
  const at = matrix([x, y, z], yaw);
  const wood: Point3 = [1.14, 0.90, 0.66];
  const darkWood: Point3 = [0.88, 0.68, 0.48];
  const iron: Point3 = [0.24, 0.25, 0.27];
  const tyreProfile: [number, number][] = [[0.29, -0.024], [0.35, -0.018], [0.35, 0.018], [0.29, 0.024], [0.29, -0.024]];
  // Two spoked wheels + axle.
  for (const wz of [-0.46, 0.46]) {
    batch.add("concrete", lathe(tyreProfile, 10).rotateX(Math.PI / 2).translate(-0.10, 0.35, wz), iron, at);
    batch.add("concrete", bar([-0.42, 0.35, wz], [0.22, 0.35, wz], 0.018), iron, at);
    batch.add("concrete", bar([-0.10, 0.03, wz], [-0.10, 0.67, wz], 0.018), iron, at);
  }
  batch.add("concrete", bar([-0.10, 0.35, -0.48], [-0.10, 0.35, 0.48], 0.038), iron, at);
  // Flat plank deck + low wooden side rails + pushing handles + resting legs.
  batch.add("bark", box(1.36, 0.06, 0.84, [0, 0.56, 0]), wood, at);
  for (const sz of [-0.40, 0.40]) {
    batch.add("bark", box(1.36, 0.14, 0.04, [0, 0.66, sz]), darkWood, at);
    batch.add("bark", bar([0.66, 0.55, sz * 0.86], [1.34, 0.68, sz * 0.82], 0.045), wood, at);
    batch.add("concrete", bar([0.52, 0.54, sz * 0.82], [0.56, 0.01, sz * 0.82], 0.034), iron, at);
  }
  batch.add("bark", box(0.04, 0.14, 0.80, [-0.66, 0.66, 0]), darkWood, at);
  batch.add("bark", bar([1.30, 0.68, -0.34], [1.30, 0.68, 0.34], 0.036), darkWood, at);
  // Two slumped burlap goods sacks resting on the cart deck.
  const sackGeo = lathe([[0.02, 0], [0.18, 0.05], [0.16, 0.24], [0.11, 0.36], [0.02, 0.39]], 6);
  batch.add("bark", sackGeo.clone(), [1.52, 1.32, 0.94], matrix([-0.24, 0.59, -0.10], rand(0, 6.28), 0.15, 0.1).premultiply(at));
  batch.add("bark", sackGeo.clone(), [1.38, 1.18, 0.84], matrix([0.14, 0.59, 0.12], rand(0, 6.28), -0.12, -0.14).premultiply(at));
  batch.add("contact", contact(1.85, 1.18), 1, at);
}

/** Low weathered broken laterite wall along an open lot edge, with crumbled stepped ends and loose blocks. */
function addBrokenLateriteWall(
  batch: Batch, colliders: Collider[], rand: Rand,
  midX: number, midZ: number, yaw: number, len: number,
): void {
  const y = groundAt(midX, midZ);
  const at = matrix([midX, y, midZ], yaw);
  const stone: Point3 = [0.92 * rand(0.86, 1.06), 0.94 * rand(0.86, 1.04), 1.08 * rand(0.84, 1.02)];
  const stain = (_px: number, py: number): Tint => {
    const foot = py < 0.24 ? 0.60 : 1;
    return [stone[0] * foot, stone[1] * foot, stone[2] * foot];
  };
  const baseH = rand(0.46, 0.56);
  batch.add("laterite", paint(box(len, baseH, 0.26, [0, baseH * 0.5, 0]), stain), 1, at);
  // Broken upper course leaving missing notches at the ends.
  const topLen = Math.max(0.6, len * rand(0.55, 0.78));
  const topOff = rand(-0.14, 0.14) * (len - topLen);
  batch.add("laterite", box(topLen, 0.24, 0.25, [topOff, baseH + 0.12, 0]), stone, at);
  // One squat weathered pier at one end + two fallen loose blocks by the broken edge.
  batch.add("laterite", paint(box(0.32, baseH + 0.34, 0.32, [-len * 0.48, (baseH + 0.34) * 0.5, 0]), stain), 1, at);
  batch.add("laterite", box(0.36, 0.18, 0.21), stone, matrix([len * 0.52, 0.09, 0.26], 0.42).premultiply(at));
  batch.add("laterite", box(0.34, 0.18, 0.20), stone, matrix([len * 0.36, 0.09, -0.28], -0.35).premultiply(at));
  batch.add("contact", contact(len + 0.3, 0.85), 1, at);
  colliders.push({ center: [midX, y + 0.42, midZ], half: [len * 0.5, 0.42, 0.16], yaw });
}

// ---- Compound walls along empty road-facing lot edges ----

interface WallStretch {
  points: [number, number][];
  laterite: boolean;
  roadNormalSign: number;
}

/** Collects clean road-facing empty lot edges for 1.4 m compound walls with gate gaps. */
function findEmptyRoadLots(shadeTrees: ShadeTree[]): WallStretch[] {
  const rand = random(317);
  const stretches: WallStretch[] = [];
  const placedWallSegs: [number, number, number, number][] = [];
  let totalLength = 0;

  const canWallAt = (x: number, z: number): boolean => {
    const r = Math.hypot(x, z);
    if (r < 27 || r > 110) return false;
    if (!lotAllowed(x, z, 1.15, false, 0.4)) return false;
    if (nearExistingWall(x, z, 3.0)) return false;
    if (shadeTrees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 2.2)) return false;
    if (placedWallSegs.some(([ax, az, bx, bz]) => pointSegDist(x, z, ax, az, bx, bz) < 3.0)) return false;
    return true;
  };

  for (const road of parsedRoads) {
    if (totalLength > 135) break;
    for (const side of [-1, 1]) {
      for (let i = 1; i < road.points.length; i++) {
        if (totalLength > 135) break;
        const a = road.points[i - 1], b = road.points[i];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        if (len < 6) continue;
        const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
        const nx = -uz * side, nz = ux * side;
        const off = road.width / 2 + 2.65;

        let run: [number, number][] = [];
        const flush = () => {
          if (run.length >= 6) {
            const p0 = run[0], p1 = run[run.length - 1];
            const runLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
            if (runLen >= 5.5) {
              const cappedEnd = runLen > 18 ? run[Math.min(18, run.length - 1)] : p1;
              const finalLen = Math.hypot(cappedEnd[0] - p0[0], cappedEnd[1] - p0[1]);
              const yaw = Math.atan2(-(cappedEnd[1] - p0[1]), cappedEnd[0] - p0[0]);
              const toRoadDot = (-nx) * Math.sin(yaw) + (-nz) * Math.cos(yaw);
              stretches.push({
                points: [p0, cappedEnd],
                laterite: rand() < 0.54,
                roadNormalSign: toRoadDot >= 0 ? 1 : -1,
              });
              placedWallSegs.push([p0[0], p0[1], cappedEnd[0], cappedEnd[1]]);
              totalLength += finalLen;
            }
          }
          run = [];
        };

        for (let s = 0.5; s <= len - 0.5; s += 1.0) {
          const x = a.x + ux * s + nx * off, z = a.z + uz * s + nz * off;
          if (canWallAt(x, z)) run.push([x, z]);
          else flush();
        }
        flush();
      }
    }
  }
  return stretches;
}

/** Builds a stained 1.4 m compound wall panel (laterite or plastered) with coping and end pier. */
function addCompoundPanel(
  batch: Batch, colliders: Collider[], rand: Rand,
  midX: number, midZ: number, yaw: number, w: number, laterite: boolean,
  plasterTint: Point3, endPier: boolean, gatePierSide: -1 | 0 | 1,
): void {
  const y = groundAt(midX, midZ);
  const at = matrix([midX, y, midZ], yaw);
  const h = 1.4;
  const stain = (base: Point3) => (_px: number, py: number): Tint => {
    const foot = py < 0.25 ? 0.62 : 1;
    const top = py > 1.15 ? 0.68 : 1;
    const k = foot * top;
    return [base[0] * k, base[1] * k, base[2] * k];
  };

  if (laterite) {
    const stone: Point3 = [0.9 * rand(0.86, 1.04), rand(0.92, 1.04), 1.08 * rand(0.86, 1.02)];
    batch.add("laterite", paint(box(w, 0.42, 0.28, [0, 0.21, 0]), stain(stone)), 1, at);
    batch.add("laterite", paint(box(w, 0.92, 0.28, [0, 0.88, 0]), stain(stone)), 1, at);
    batch.add("concrete", box(w + 0.04, 0.08, 0.36, [0, h, 0]), 0.34, at);
    batch.add("laterite", box(0.38, h + 0.16, 0.38, [-w / 2, (h + 0.16) / 2, 0]), stone, at);
    batch.add("concrete", box(0.46, 0.08, 0.46, [-w / 2, h + 0.20, 0]), 0.36, at);
    if (endPier) {
      batch.add("laterite", box(0.38, h + 0.16, 0.38, [w / 2, (h + 0.16) / 2, 0]), stone, at);
      batch.add("concrete", box(0.46, 0.08, 0.46, [w / 2, h + 0.20, 0]), 0.36, at);
    }
  } else {
    batch.add("concrete", paint(box(w, 0.42, 0.22, [0, 0.21, 0]), stain(plasterTint)), 1, at);
    batch.add("concrete", paint(box(w, 0.94, 0.22, [0, 0.89, 0]), stain(plasterTint)), 1, at);
    batch.add("concrete", box(w + 0.04, 0.07, 0.30, [0, h, 0]), 0.34, at);
    batch.add("concrete", box(0.32, h + 0.18, 0.32, [-w / 2, (h + 0.18) / 2, 0]), [plasterTint[0] * 0.82, plasterTint[1] * 0.82, plasterTint[2] * 0.82], at);
    batch.add("concrete", box(0.40, 0.07, 0.40, [-w / 2, h + 0.21, 0]), 0.34, at);
    if (endPier) {
      batch.add("concrete", box(0.32, h + 0.18, 0.32, [w / 2, (h + 0.18) / 2, 0]), [plasterTint[0] * 0.82, plasterTint[1] * 0.82, plasterTint[2] * 0.82], at);
      batch.add("concrete", box(0.40, 0.07, 0.40, [w / 2, h + 0.21, 0]), 0.34, at);
    }
  }
  if (gatePierSide !== 0) {
    const gx = gatePierSide * (w / 2);
    const surf = laterite ? "laterite" : "concrete";
    const pierTint: Tint = laterite ? [0.85, 0.92, 1.0] : [plasterTint[0] * 0.85, plasterTint[1] * 0.85, plasterTint[2] * 0.85];
    batch.add(surf, box(0.42, 1.72, 0.42, [gx, 0.86, 0]), pierTint, at);
    batch.add("concrete", box(0.52, 0.09, 0.52, [gx, 1.76, 0]), 0.36, at);
  }
  batch.add("contact", contact(w + 0.14, 0.92), 1, at);
  colliders.push({ center: [midX, (h + 0.06 + y) / 2, midZ], half: [w / 2, (h + 0.06 + y) / 2, 0.20], yaw });
}

/**
 * Fills the bare lots between and behind buildings with layered Kerala greenery,
 * stained compound walls with gate gaps along empty road-facing edges, lived-in
 * roadside clutter, and targeted foreground dressing for the NW, SW and SE views.
 */
export function createLots(ctx: Context): Part {
  const rand = random(307);
  const batch = new Batch();
  const colliders: Collider[] = [];
  const crownShade = createCrownShadeMaterial();
  const shadeTrees = selectShadeTrees();

  const placedTrees: [number, number][] = shadeTrees.map(([x, z]) => [x, z]);
  const placedPalms: [number, number][] = palms.map(([x, z]) => [x, z]);
  const placedBananas: [number, number][] = [];
  const placedHedges: [number, number][] = [];
  const placedWeeds: [number, number][] = [];
  const wallSegs: [number, number, number, number][] = [...existingWallSegs];

  const farFrom = (list: [number, number][], x: number, z: number, minGap: number): boolean =>
    list.every(([px, pz]) => Math.hypot(x - px, z - pz) >= minGap);
  const farFromAllWalls = (x: number, z: number, minGap: number): boolean =>
    wallSegs.every(([ax, az, bx, bz]) => pointSegDist(x, z, ax, az, bx, bz) >= minGap);

  // ---- 0a. View 1: NW open ground in front of shops (-25,-17) -> (-58,-39) ----
  {
    const dirX = -33 / Math.hypot(33, 22), dirZ = -22 / Math.hypot(33, 22);
    const perpX = -dirZ, perpZ = dirX;
    const nwShops = shopFronts.filter((s) => {
      const mx = (s.ax + s.bx) * 0.5, mz = (s.az + s.bz) * 0.5;
      const along = (mx + 25) * dirX + (mz + 17) * dirZ;
      const side = Math.abs((mx + 25) * perpX + (mz + 17) * perpZ);
      return along >= 2 && along <= 58 && side <= 26;
    });

    const nwLowClear = (x: number, z: number, r: number): boolean => {
      if (nearCenter(x, z) || inForecourt(x, z, 1.0) || inPavedBay(x, z) || nearZebra(x, z)) return false;
      if (onShopDoorPath(x, z)) return false;
      if (nearPeople(x, z, Math.max(1.3, r + 0.5)) || nearStaticProps(x, z, 0.3)) return false;
      return clearUnpaved(x, z, r);
    };

    // Knee-high grass & weed patches on the open earth in front of NW shops, keeping worn footpaths free to every door.
    let nwWeeds = 0;
    for (const s of nwShops) {
      if (s.depth < 2.2) continue;
      for (let along = 0.3; along <= s.len - 0.3 && nwWeeds < 44; along += 1.15) {
        for (let out = 1.4; out <= s.depth - 0.5 && nwWeeds < 44; out += 1.25) {
          const x = s.ax + s.ux * (along + rand(-0.32, 0.32)) + s.nx * (out + rand(-0.28, 0.28));
          const z = s.az + s.uz * (along + rand(-0.32, 0.32)) + s.nz * (out + rand(-0.28, 0.28));
          // Natural patchy clumping so bare worn earth shows between grass islands.
          if (Math.sin(x * 0.37 + z * 0.23) + Math.cos(x * 0.21 - z * 0.41) < -0.35) continue;
          if (!nwLowClear(x, z, 0.35) || !farFrom(placedWeeds, x, z, 0.95)) continue;
          addWeedClump(batch, rand, x, groundAt(x, z), z, rand(0.36, 0.64), false);
          placedWeeds.push([x, z]);
          nwWeeds++;
        }
      }
      // Low broken laterite wall & low hedge along the outer lot edge, broken wide open at every door footpath.
      if (s.depth >= 3.0) {
        const yaw = Math.atan2(-(s.bz - s.az), s.bx - s.ax);
        let placedEdgeWall = false;
        for (let along = 0.8; along <= s.len - 0.8; along += 2.3) {
          let edgeOut = -1;
          for (let testOut = Math.min(s.depth - 0.9, 9.5); testOut >= 2.2; testOut -= 0.7) {
            const tx = s.ax + s.ux * along + s.nx * testOut;
            const tz = s.az + s.uz * along + s.nz * testOut;
            if (nwLowClear(tx, tz, 0.8) && farFromAllWalls(tx, tz, 1.4)) {
              edgeOut = testOut;
              break;
            }
          }
          if (edgeOut < 0) continue;
          const ex = s.ax + s.ux * along + s.nx * edgeOut;
          const ez = s.az + s.uz * along + s.nz * edgeOut;
          // Ensure ends of the broken wall segment also stay off door footpaths and roads.
          const leftOk = nwLowClear(ex - s.ux * 0.85, ez - s.uz * 0.85, 0.55);
          const rightOk = nwLowClear(ex + s.ux * 0.85, ez + s.uz * 0.85, 0.55);
          if (!placedEdgeWall && leftOk && rightOk && farFrom(placedTrees, ex, ez, 2.2)) {
            const wLen = rand(1.75, 2.35);
            addBrokenLateriteWall(batch, colliders, rand, ex, ez, yaw, wLen);
            wallSegs.push([ex - s.ux * (wLen * 0.5), ez - s.uz * (wLen * 0.5), ex + s.ux * (wLen * 0.5), ez + s.uz * (wLen * 0.5)]);
            placedEdgeWall = true;
          } else if (farFrom(placedHedges, ex, ez, 1.15)) {
            addHedgeUnit(batch, rand, ex, groundAt(ex, ez), ez, rand(0.72, 1.02), rand(0.55, 0.78), rand() < 0.45, false, true);
            placedHedges.push([ex, ez]);
          }
        }
      }
    }

    // Extra knee-high grass patches on any remaining open brown earth in the View 1 corridor.
    for (let x = -64; x <= -24 && nwWeeds < 58; x += 2.2) {
      for (let z = -48; z <= -14 && nwWeeds < 58; z += 2.2) {
        const along = (x + 25) * dirX + (z + 17) * dirZ;
        const side = Math.abs((x + 25) * perpX + (z + 17) * perpZ);
        if (along < 4 || along > 48 || side > 18) continue;
        const gx = x + rand(-0.7, 0.7), gz = z + rand(-0.7, 0.7);
        if (Math.sin(gx * 0.33 - gz * 0.29) < -0.25) continue;
        if (!nwLowClear(gx, gz, 0.38) || !farFrom(placedWeeds, gx, gz, 1.2)) continue;
        addWeedClump(batch, rand, gx, groundAt(gx, gz), gz, rand(0.36, 0.66), false);
        placedWeeds.push([gx, gz]);
        nwWeeds++;
      }
    }

    // Two parked bicycles + one wooden hand cart on the open ground beside the NW shops (off all door footpaths).
    const nwPropSpots: { x: number; z: number; yaw: number; score: number }[] = [];
    for (const s of nwShops) {
      const yaw = Math.atan2(-(s.bz - s.az), s.bx - s.ax);
      for (let along = 0.6; along <= s.len - 0.6; along += 1.4) {
        for (let out = 1.65; out <= Math.min(s.depth - 0.9, 6.2); out += 1.1) {
          const px = s.ax + s.ux * along + s.nx * out;
          const pz = s.az + s.uz * along + s.nz * out;
          const alongRay = (px + 25) * dirX + (pz + 17) * dirZ;
          if (alongRay < 8 || alongRay > 42) continue;
          if (!nwLowClear(px, pz, 0.95) || !farFromAllWalls(px, pz, 1.1) || !farFrom(placedTrees, px, pz, 2.0)) continue;
          nwPropSpots.push({ x: px, z: pz, yaw, score: Math.abs(alongRay - 20) + Math.abs(out - 2.6) * 0.8 });
        }
      }
    }
    if (nwPropSpots.length < 4) {
      for (let x = -58; x <= -26; x += 2.0) {
        for (let z = -44; z <= -16; z += 2.0) {
          const alongRay = (x + 25) * dirX + (z + 17) * dirZ;
          const sideRay = Math.abs((x + 25) * perpX + (z + 17) * perpZ);
          if (alongRay < 8 || alongRay > 42 || sideRay > 16) continue;
          if (!nwLowClear(x, z, 0.95) || !farFromAllWalls(x, z, 1.1) || !farFrom(placedTrees, x, z, 2.0)) continue;
          nwPropSpots.push({ x, z, yaw: Math.atan2(-dirZ, dirX), score: Math.abs(alongRay - 20) + sideRay * 0.5 });
        }
      }
    }
    nwPropSpots.sort((a, b) => a.score - b.score);
    let bikesPlaced = false;
    let cartPlaced = false;
    const nwUsed: [number, number][] = [];
    for (const spot of nwPropSpots) {
      if (bikesPlaced && cartPlaced) break;
      if (!farFrom(nwUsed, spot.x, spot.z, 4.2)) continue;
      if (!bikesPlaced) {
        const y0 = groundAt(spot.x, spot.z);
        addLeaningBicycle(batch, rand, matrix([spot.x, y0, spot.z], spot.yaw + 0.14), 1, true);
        for (const side of [0.78, -0.78]) {
          const bx = spot.x + Math.sin(spot.yaw) * side;
          const bz = spot.z + Math.cos(spot.yaw) * side;
          if (nwLowClear(bx, bz, 0.65)) {
            addLeaningBicycle(batch, rand, matrix([bx, groundAt(bx, bz), bz], spot.yaw - 0.18), -1, true);
            break;
          }
        }
        nwUsed.push([spot.x, spot.z]);
        bikesPlaced = true;
      } else {
        addHandCart(batch, rand, spot.x, groundAt(spot.x, spot.z), spot.z, spot.yaw + rand(-0.3, 0.3));
        nwUsed.push([spot.x, spot.z]);
        cartPlaced = true;
      }
    }
  }

  // ---- 0b. View 2: Wide brown ground right of the SW road (-17,25)->(-39,58), about (-32,34) to (-60,60) ----
  {
    const swAllowed = (x: number, z: number, r: number, tall: boolean): boolean => {
      if (nearCenter(x, z) || inForecourt(x, z, 1.8) || inLandmarkOrTerminal(x, z, Math.max(1.8, r))) return false;
      if (nearZebra(x, z) || nearPeople(x, z, Math.max(1.6, r + 0.5)) || nearStaticProps(x, z, 0.5)) return false;
      if (tall && blocksHoarding(x, z, 1.8)) return false;
      return clearUnpaved(x, z, r);
    };

    // Big shade tree #2 in View 2 (crowns reach the SW road edge; stays right of glass landmark & clear of hoardings).
    let bestTree2: { x: number; z: number; roadAngle: number; score: number } | null = null;
    for (let x = -58; x <= -44; x += 1.0) {
      for (let z = 47; z <= 59; z += 1.0) {
        if (swPhotoBearing(x, z) < 30.2) continue;
        if (!swAllowed(x, z, 1.65, true) || !farFromAllWalls(x, z, 1.2) || !farFrom(placedTrees, x, z, 9.0)) continue;
        const road = nearestRoadInfo(x, z);
        if (road.edgeDist < 1.5 || road.edgeDist > 6.8) continue;
        const score = Math.hypot(x - (-52.5), z - 51.5) + Math.abs(road.edgeDist - 3.0) * 0.9;
        if (!bestTree2 || score < bestTree2.score) bestTree2 = { x, z, roadAngle: road.angle, score };
      }
    }
    if (bestTree2) {
      addSpreadingShadeTree(batch, colliders, crownShade, rand, bestTree2.x, groundAt(bestTree2.x, bestTree2.z), bestTree2.z, bestTree2.roadAngle);
      placedTrees.push([bestTree2.x, bestTree2.z]);
    }

    // Hedge line along the wide brown ground (both west of 26475642 and low strip on the soil median, below hoarding height).
    const swHedgeAnchors: [number, number, number, number][] = [
      [-45.0, 41.5, -56.5, 56.5],
      [-33.0, 41.0, -42.5, 54.0],
    ];
    for (const [ax, az, bx, bz] of swHedgeAnchors) {
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(4, Math.round(len / 1.85));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const hx = ax + (bx - ax) * t + rand(-0.28, 0.28);
        const hz = az + (bz - az) * t + rand(-0.28, 0.28);
        if (!swAllowed(hx, hz, 0.9, false) || !farFrom(placedHedges, hx, hz, 1.15) || !farFrom(placedTrees, hx, hz, 1.6)) continue;
        addHedgeUnit(batch, rand, hx, groundAt(hx, hz), hz, rand(1.05, 1.48), rand(0.72, 0.98), rand() < 0.45, false, i % 2 === 0);
        placedHedges.push([hx, hz]);
      }
    }

    // Banana clumps & young palms at the back of the lot (behind/beside hoardings, keeping hoardings 100% readable).
    let swBananas = 0;
    let swPalms = 0;
    for (let x = -63; x <= -46; x += 2.4) {
      for (let z = 36; z <= 60; z += 2.6) {
        const px = x + rand(-0.8, 0.8), pz = z + rand(-0.8, 0.8);
        if (swPhotoBearing(px, pz) < 30.2) continue;
        if (swPalms < 5 && swAllowed(px, pz, 1.15, true) && farFrom(placedPalms, px, pz, 4.8) && farFrom(placedTrees, px, pz, 3.4) && farFromAllWalls(px, pz, 1.0)) {
          addYoungPalm(batch, colliders, crownShade, rand, px, groundAt(px, pz), pz, rand(4.5, 5.9), false);
          placedPalms.push([px, pz]);
          swPalms++;
        } else if (swBananas < 6 && swAllowed(px, pz, 0.95, true) && farFrom(placedBananas, px, pz, 4.0) && farFrom(placedTrees, px, pz, 2.5) && farFromAllWalls(px, pz, 0.9)) {
          addBananaClump(batch, crownShade, rand, px, groundAt(px, pz), pz, rand(0.95, 1.14), false);
          placedBananas.push([px, pz]);
          swBananas++;
        }
      }
    }

    // Tall grass around all four steel legs of the View 2 hoardings ("tea" and "pickle").
    for (const b of groundHoardings) {
      if (b.art !== "tea" && b.art !== "pickle") continue;
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
      for (const offset of [-0.36, 0.36]) {
        const lx = offset * b.w;
        for (const lz of [-0.59, -1.61]) {
          const wx = b.x + lx * c + lz * s;
          const wz = b.z - lx * s + lz * c;
          for (let k = 0; k < 4; k++) {
            const a = k * 1.57 + rand(-0.35, 0.35);
            const r = rand(0.32, 0.95);
            const gx = wx + Math.cos(a) * r, gz = wz + Math.sin(a) * r;
            if (isPavedRoadOrWalk(gx, gz) || inBuilding(gx, gz, 0.22) || nearPeople(gx, gz, 1.2)) continue;
            addWeedClump(batch, rand, gx, groundAt(gx, gz), gz, rand(0.56, 0.96), false);
            placedWeeds.push([gx, gz]);
          }
        }
      }
    }

    // Additional tall grass & weed patches across the View 2 brown ground (both soil median & west lot).
    let swGrass = 0;
    for (let x = -59; x <= -31 && swGrass < 30; x += 2.6) {
      for (let z = 35; z <= 59 && swGrass < 30; z += 2.6) {
        const gx = x + rand(-0.9, 0.9), gz = z + rand(-0.9, 0.9);
        if (!swAllowed(gx, gz, 0.55, false) || !farFrom(placedWeeds, gx, gz, 1.45)) continue;
        addWeedClump(batch, rand, gx, groundAt(gx, gz), gz, rand(0.45, 0.86), false);
        placedWeeds.push([gx, gz]);
        swGrass++;
      }
    }

    // Heap of laterite blocks + sturdy stack of firewood on the open brown ground of View 2.
    let heapPos: [number, number] | null = null;
    for (const [cx, cz] of [[-51.8, 48.2], [-35.5, 44.5], [-54.2, 52.0], [-38.2, 48.8], [-49.5, 45.2]] as const) {
      if (swAllowed(cx, cz, 1.15, false) && farFrom(placedTrees, cx, cz, 2.2) && farFrom(placedHedges, cx, cz, 1.1)) {
        addLateriteHeap(batch, rand, cx, groundAt(cx, cz), cz, rand(0.2, 1.2));
        heapPos = [cx, cz];
        break;
      }
    }
    for (const [cx, cz] of [[-36.8, 46.8], [-53.5, 51.0], [-39.8, 51.2], [-50.5, 46.4], [-35.0, 43.2]] as const) {
      if (heapPos && Math.hypot(cx - heapPos[0], cz - heapPos[1]) < 3.0) continue;
      if (swAllowed(cx, cz, 1.05, false) && farFrom(placedTrees, cx, cz, 2.0) && farFrom(placedHedges, cx, cz, 1.0)) {
        const y = groundAt(cx, cz);
        const yaw = rand(0.4, 1.4);
        addFirewoodStack(batch, rand, matrix([cx, y, cz], yaw));
        const nx = cx + Math.cos(yaw) * 0.62, nz = cz - Math.sin(yaw) * 0.62;
        if (swAllowed(nx, nz, 0.75, false)) {
          addFirewoodStack(batch, rand, matrix([nx, groundAt(nx, nz), nz], yaw + 0.08));
        }
        break;
      }
    }
  }

  // ---- 0c. View 3: SE garden grass, laterite wall foot & palms (25,17) -> (58,39) ----
  {
    const view3Palms: [number, number][] = [[36, 23], [42, 38], [32, 9]];
    const view3Trees: [number, number][] = [[33.5, 43], ...view3Palms];
    const view3FloorOk = (x: number, z: number): boolean =>
      !nearCenter(x, z) && !isPavedRoadOrWalk(x, z) && !inBuilding(x, z, 0.35) && !nearPeople(x, z, 1.2)
      && !nearZebra(x, z) && Math.hypot(x - stalls[1].x, z - stalls[1].z) > 2.2
      && view3Trees.every(([tx, tz]) => Math.hypot(x - tx, z - tz) > 0.55);

    // Ferns & standing grass tufts along the laterite wall feet in View 3.
    const view3Walls = [lateriteWalls[0], lateriteWalls[1]];
    for (const line of view3Walls) {
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1], [bx, bz] = line[i];
        const len = Math.hypot(bx - ax, bz - az);
        const ux = (bx - ax) / len, uz = (bz - az) / len;
        // East/garden-facing normal (+X side of the south-going wall).
        const gx = uz, gz = -ux;
        const fernSteps = Math.max(2, Math.round(len / 1.45));
        for (let k = 0; k < fernSteps; k++) {
          const t = (k + 0.5 + rand(-0.2, 0.2)) / fernSteps;
          const off = rand(0.36, 0.72);
          const fx = ax + ux * (len * t) + gx * off;
          const fz = az + uz * (len * t) + gz * off;
          if (view3FloorOk(fx, fz)) {
            addFernClump(batch, rand, fx, groundAt(fx, fz), fz, rand(0.82, 1.24));
          }
          // Standing grass tufts right beside the ferns and slightly further onto the lawn.
          const tx = ax + ux * (len * t) + gx * rand(0.75, 2.2) + ux * rand(-0.4, 0.4);
          const tz = az + uz * (len * t) + gz * rand(0.75, 2.2) + uz * rand(-0.4, 0.4);
          if (view3FloorOk(tx, tz)) {
            addGrassTuft(batch, rand, tx, groundAt(tx, tz), tz, rand(0.26, 0.52));
          }
          // Occasional fern or tuft on the west/road side of the wall where open earth exists.
          if (k % 2 === 0) {
            const wx = ax + ux * (len * t) - gx * 0.44;
            const wz = az + uz * (len * t) - gz * 0.44;
            if (view3FloorOk(wx, wz)) {
              addGrassTuft(batch, rand, wx, groundAt(wx, wz), wz, rand(0.24, 0.44));
            }
          }
        }
      }
    }

    // Standing grass tufts, fallen brown palm fronds & fallen coconuts under View 3's palms and trees.
    for (const [tx, tz] of view3Trees) {
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + rand(-0.3, 0.3);
        const r = rand(0.75, 4.2);
        const gx = tx + Math.cos(a) * r, gz = tz + Math.sin(a) * r;
        if (view3FloorOk(gx, gz)) {
          addGrassTuft(batch, rand, gx, groundAt(gx, gz), gz, rand(0.24, 0.50));
        }
      }
    }
    for (const [px, pz] of view3Palms) {
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + rand(-0.4, 0.4);
        const r = rand(1.1, 4.4);
        const fx = px + Math.cos(a) * r, fz = pz + Math.sin(a) * r;
        if (view3FloorOk(fx, fz)) {
          addFallenPalmFrond(batch, rand, fx, groundAt(fx, fz), fz, rand(0, 6.28), rand(0.85, 1.15));
        }
      }
      for (let k = 0; k < 2; k++) {
        const a = k * 3.1 + rand(-0.6, 0.6);
        const r = rand(0.9, 3.0);
        const cx = px + Math.cos(a) * r, cz = pz + Math.sin(a) * r;
        if (view3FloorOk(cx, cz)) {
          addFallenCoconuts(batch, rand, cx, groundAt(cx, cz), cz);
        }
      }
    }

    // Extra standing grass tufts & a couple of drifted fronds across the open View 3 lawn (28..52, 18..40).
    let lawnTufts = 0;
    for (let tries = 0; tries < 140 && lawnTufts < 28; tries++) {
      const lx = rand(28.5, 51.5), lz = rand(18.0, 39.5);
      if (Math.sin(lx * 0.35 + lz * 0.27) < -0.3) continue;
      if (!view3FloorOk(lx, lz)) continue;
      addGrassTuft(batch, rand, lx, groundAt(lx, lz), lz, rand(0.22, 0.46));
      lawnTufts++;
    }
    for (const [fx, fz] of [[33.5, 25.5], [44.5, 31.0]] as const) {
      if (view3FloorOk(fx, fz)) {
        addFallenPalmFrond(batch, rand, fx, groundAt(fx, fz), fz, rand(0, 6.28), rand(0.9, 1.1));
      }
    }
  }

  // ---- 1. Compound walls (1.4 m stained laterite & plaster) with gate gaps + wall-foot clutter ----
  const stretches = findEmptyRoadLots(shadeTrees);
  const plasterPalette: Point3[] = [
    [1.52, 1.44, 1.24],
    [1.48, 1.26, 0.94],
    [1.32, 1.35, 1.26],
    [1.24, 1.38, 1.18],
  ];

  interface ClutterAnchor {
    x: number;
    z: number;
    yaw: number;
    roadSign: number;
  }
  const clutterAnchors: ClutterAnchor[] = [];

  for (const st of stretches) {
    const [p0, p1] = st.points;
    const total = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const ux = (p1[0] - p0[0]) / total, uz = (p1[1] - p0[1]) / total;
    const yaw = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]);
    const plasterTint = plasterPalette[Math.floor(rand(0, plasterPalette.length))];
    const hasGate = total >= 7.8;
    const gateMid = total * rand(0.42, 0.58);
    const gateHalf = 1.3;

    const subRuns: [number, number, -1 | 0 | 1, -1 | 0 | 1][] = hasGate
      ? [[0, gateMid - gateHalf, 0, 1], [gateMid + gateHalf, total, -1, 0]]
      : [[0, total, 0, 0]];

    for (const [s0, s1, startGate, endGate] of subRuns) {
      const subLen = s1 - s0;
      if (subLen < 1.8) continue;
      wallSegs.push([p0[0] + ux * s0, p0[1] + uz * s0, p0[0] + ux * s1, p0[1] + uz * s1]);
      const count = Math.max(1, Math.round(subLen / 3.1));
      const w = subLen / count;
      for (let k = 0; k < count; k++) {
        const sc = s0 + (k + 0.5) * w;
        const mx = p0[0] + ux * sc, mz = p0[1] + uz * sc;
        const gateSide: -1 | 0 | 1 = k === 0 && startGate === -1 ? -1 : k === count - 1 && endGate === 1 ? 1 : 0;
        addCompoundPanel(batch, colliders, rand, mx, mz, yaw, w, st.laterite, plasterTint, k === count - 1, gateSide);
        const roadOutX = Math.sin(yaw) * st.roadNormalSign, roadOutZ = Math.cos(yaw) * st.roadNormalSign;
        const wx = mx + roadOutX * 0.36, wz = mz + roadOutZ * 0.36;
        if (!surfaceAt(wx, wz) && !inRing(wx, wz, apron) && !inBuilding(wx, wz, 0.25)) {
          addWeedClump(batch, rand, wx, groundAt(wx, wz), wz, rand(0.36, 0.72), Math.hypot(wx, wz) > FAR_VEG);
          placedWeeds.push([wx, wz]);
        }
        if (k === Math.floor(count / 2)) {
          clutterAnchors.push({ x: mx, z: mz, yaw, roadSign: st.roadNormalSign });
        }
        const bx = mx - roadOutX * 0.95, bz = mz - roadOutZ * 0.95;
        if (lotAllowed(bx, bz, 0.75, false) && farFrom(placedHedges, bx, bz, 1.05)) {
          addHedgeUnit(
            batch, rand, bx, groundAt(bx, bz), bz,
            rand(1.45, 1.95), rand(0.75, 1.05), rand() < 0.45, Math.hypot(bx, bz) > FAR_VEG, placedHedges.length % 2 === 0,
          );
          placedHedges.push([bx, bz]);
        }
      }
    }
  }

  const collectWallClutter = (lines: Line[]) => {
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1], [bx, bz] = line[i];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 4.5) continue;
        const yaw = Math.atan2(-(bz - az), bx - ax);
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        let roadSign = 1;
        for (let d = 1; d < 10; d += 0.8) {
          if (surfaceAt(mx + Math.sin(yaw) * d, mz + Math.cos(yaw) * d)) { roadSign = 1; break; }
          if (surfaceAt(mx - Math.sin(yaw) * d, mz - Math.cos(yaw) * d)) { roadSign = -1; break; }
        }
        clutterAnchors.push({ x: mx, z: mz, yaw, roadSign });
      }
    }
  };
  collectWallClutter(officeWalls);
  collectWallClutter(lateriteWalls);

  const clutterFootClear = (cx: number, cz: number): boolean => {
    if (nearCenter(cx, cz) || inAkgGarden(cx, cz) || inForecourt(cx, cz, 1.2) || inPavedBay(cx, cz)) return false;
    if (nearZebra(cx, cz) || inShopFront(cx, cz, 0.4) || nearPeople(cx, cz, 1.7) || nearStaticProps(cx, cz, 0.3)) return false;
    if (inBuilding(cx, cz, 0.45) || surfaceAt(cx, cz) || inRing(cx, cz, apron)) return false;
    for (const [dx, dz] of [[0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]] as const) {
      if (surfaceAt(cx + dx, cz + dz) || inRing(cx + dx, cz + dz, apron)) return false;
    }
    return true;
  };

  let clutterPlaced = 0;
  const placedClutter: [number, number][] = [];
  for (let i = 0; i < clutterAnchors.length && clutterPlaced < 18; i++) {
    const anchor = clutterAnchors[i];
    const kind = clutterPlaced % 5;
    const offset = kind === 1 ? 0.36 : 0.54;
    const cx = anchor.x + Math.sin(anchor.yaw) * anchor.roadSign * offset;
    const cz = anchor.z + Math.cos(anchor.yaw) * anchor.roadSign * offset;
    if (!clutterFootClear(cx, cz) || !farFrom(placedClutter, cx, cz, 4.5)) continue;
    const y = groundAt(cx, cz);
    const at = matrix([cx, y, cz], anchor.yaw);
    if (kind === 0) addCoconutHusks(batch, rand, at);
    else if (kind === 1) addLeaningBicycle(batch, rand, at, -anchor.roadSign);
    else if (kind === 2) addWaterDrum(batch, rand, at);
    else if (kind === 3) addFirewoodStack(batch, rand, at);
    else addPlasticCrates(batch, rand, at);
    placedClutter.push([cx, cz]);
    clutterPlaced++;
  }

  // ---- 2. Building-anchored greenery: wall-foot weeds, side hedges, banana clumps, young palms & rear mango/jackfruit ----
  const buildingsByDist = [...map.buildings]
    .map((shell) => {
      const ring = shell.rings[0];
      const cx = ring.reduce((s, p) => s + p.x, 0) / ring.length;
      const cz = ring.reduce((s, p) => s + p.z, 0) / ring.length;
      return { shell, dist: Math.hypot(cx, cz) };
    })
    .filter((b) => b.dist > 22 && b.dist < 132)
    .sort((a, b) => a.dist - b.dist);

  let mangoCount = 0;
  let palmCount = 0;
  let bananaCount = 0;
  let hedgeCount = placedHedges.length;
  let weedCount = placedWeeds.length;

  for (const { shell } of buildingsByDist) {
    const outerCount = shell.rings[0].length;
    for (let i = 0; i < outerCount; i++) {
      const w = shell.walls[i];
      if (w.facesRoad) continue;
      const len = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
      if (len < 2.2) continue;
      const ux = (w.b.x - w.a.x) / len, uz = (w.b.z - w.a.z) / len;
      const nx = w.outwardNormal.x, nz = w.outwardNormal.z;

      if (weedCount < 195) {
        const steps = Math.min(3, Math.max(1, Math.floor(len / 3.6)));
        for (let k = 0; k < steps && weedCount < 195; k++) {
          const t = (k + 0.5 + rand(-0.22, 0.22)) / steps;
          const off = rand(0.32, 0.62);
          const wx = w.a.x + ux * (len * t) + nx * off;
          const wz = w.a.z + uz * (len * t) + nz * off;
          if (nearCenter(wx, wz) || inAkgGarden(wx, wz) || inForecourt(wx, wz, 1.0) || inPavedBay(wx, wz)) continue;
          if (surfaceAt(wx, wz) || inRing(wx, wz, apron) || inBuilding(wx, wz, 0.22) || inShopFront(wx, wz, 0.35)) continue;
          if (!farFrom(placedWeeds, wx, wz, 1.45)) continue;
          addWeedClump(batch, rand, wx, groundAt(wx, wz), wz, rand(0.42, 0.90), Math.hypot(wx, wz) > FAR_VEG);
          placedWeeds.push([wx, wz]);
          weedCount++;
        }
      }

      const midX = (w.a.x + w.b.x) * 0.5, midZ = (w.a.z + w.b.z) * 0.5;

      if (hedgeCount < 120 && len >= 3.2 && rand() < 0.65) {
        const croton = rand() < 0.44;
        const count = Math.min(3, Math.floor(len / 2.2));
        for (let k = 0; k < count && hedgeCount < 120; k++) {
          const t = 0.2 + (k / Math.max(1, count - 1)) * 0.6;
          const hx = w.a.x + ux * (len * t) + nx * rand(0.95, 1.45);
          const hz = w.a.z + uz * (len * t) + nz * rand(0.95, 1.45);
          if (!lotAllowed(hx, hz, 0.72, false) || !farFrom(placedHedges, hx, hz, 1.2)) continue;
          addHedgeUnit(
            batch, rand, hx, groundAt(hx, hz), hz,
            rand(1.15, 1.75), rand(0.70, 1.02), croton, Math.hypot(hx, hz) > FAR_VEG, hedgeCount % 2 === 0,
          );
          placedHedges.push([hx, hz]);
          hedgeCount++;
        }
      }

      if (bananaCount < 24) {
        const bx = midX + nx * rand(1.9, 4.4) + ux * rand(-1.4, 1.4);
        const bz = midZ + nz * rand(1.9, 4.4) + uz * rand(-1.4, 1.4);
        if (lotAllowed(bx, bz, 0.95, true) && farFrom(placedBananas, bx, bz, 4.8) && farFromAllWalls(bx, bz, 0.9)) {
          addBananaClump(batch, crownShade, rand, bx, groundAt(bx, bz), bz, rand(0.92, 1.12), Math.hypot(bx, bz) > FAR_VEG);
          placedBananas.push([bx, bz]);
          bananaCount++;
        }
      }

      if (palmCount < 20) {
        const px = midX + nx * rand(2.6, 6.8) + ux * rand(-1.8, 1.8);
        const pz = midZ + nz * rand(2.6, 6.8) + uz * rand(-1.8, 1.8);
        if (lotAllowed(px, pz, 1.15, true) && farFrom(placedPalms, px, pz, 5.4) && farFrom(placedTrees, px, pz, 3.0) && farFromAllWalls(px, pz, 1.0)) {
          addYoungPalm(batch, colliders, crownShade, rand, px, groundAt(px, pz), pz, rand(4.2, 5.9), Math.hypot(px, pz) > FAR_VEG);
          placedPalms.push([px, pz]);
          palmCount++;
        }
      }

      if (mangoCount < 28) {
        for (const distOut of [4.8, 7.8, 11.2]) {
          const mx = midX + nx * (distOut + rand(-0.8, 1.2)) + ux * rand(-2.2, 2.2);
          const mz = midZ + nz * (distOut + rand(-0.8, 1.2)) + uz * rand(-2.2, 2.2);
          if (!lotAllowed(mx, mz, 1.75, true, 0.5)) continue;
          if (!farFrom(placedTrees, mx, mz, 7.8) || !farFromAllWalls(mx, mz, 1.4)) continue;
          addMangoOrJackfruit(batch, colliders, crownShade, rand, mx, groundAt(mx, mz), mz, rand(7.4, 9.9), Math.hypot(mx, mz));
          placedTrees.push([mx, mz]);
          mangoCount++;
          break;
        }
      }
    }
  }

  // ---- 3. Open-lot backfill pass: catch remaining bare patches across the junction ----
  for (let tries = 0; tries < 800 && (mangoCount < 34 || palmCount < 24 || bananaCount < 30 || hedgeCount < 135 || weedCount < 235); tries++) {
    const a = rand(0, Math.PI * 2);
    const d = Math.sqrt(rand(27 * 27, 128 * 128));
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (mangoCount < 34 && lotAllowed(x, z, 1.75, true, 0.5) && farFrom(placedTrees, x, z, 8.2) && farFromAllWalls(x, z, 1.4)) {
      addMangoOrJackfruit(batch, colliders, crownShade, rand, x, groundAt(x, z), z, rand(7.2, 9.8), d);
      placedTrees.push([x, z]);
      mangoCount++;
      continue;
    }
    if (palmCount < 24 && lotAllowed(x, z, 1.15, true) && farFrom(placedPalms, x, z, 5.4) && farFrom(placedTrees, x, z, 3.0) && farFromAllWalls(x, z, 1.0)) {
      addYoungPalm(batch, colliders, crownShade, rand, x, groundAt(x, z), z, rand(4.1, 5.9), d > FAR_VEG);
      placedPalms.push([x, z]);
      palmCount++;
      continue;
    }
    if (bananaCount < 30 && lotAllowed(x, z, 0.95, true) && farFrom(placedBananas, x, bzOr(z), 4.6) && farFromAllWalls(x, z, 0.9)) {
      addBananaClump(batch, crownShade, rand, x, groundAt(x, z), z, rand(0.90, 1.12), d > FAR_VEG);
      placedBananas.push([x, z]);
      bananaCount++;
      continue;
    }
    if (hedgeCount < 165 && lotAllowed(x, z, 0.75, false) && farFrom(placedHedges, x, z, 1.4)) {
      addHedgeUnit(batch, rand, x, groundAt(x, z), z, rand(1.1, 1.7), rand(0.72, 1.04), rand() < 0.45, d > FAR_VEG, hedgeCount % 2 === 0);
      placedHedges.push([x, z]);
      hedgeCount++;
      continue;
    }
    if (weedCount < 280 && lotAllowed(x, z, 0.45, false) && farFrom(placedWeeds, x, z, 1.9)) {
      addWeedClump(batch, rand, x, groundAt(x, z), z, rand(0.40, 0.88), d > FAR_VEG);
      placedWeeds.push([x, z]);
      weedCount++;
    }
  }

  const object = batch.build(ctx.look, new Group());
  for (const child of object.children) {
    if (child.name === "sign") child.name = "crown-shade";
    child.castShadow = false;
    child.receiveShadow = child.name !== "contact" && child.name !== "crown-shade";
  }
  return { object, colliders };
}
