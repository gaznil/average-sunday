import { BufferAttribute, BufferGeometry, Group } from "three/webgpu";
import data from "../../../data/osm-caltex.json" with { type: "json" };
import type { Collider, Context, Part } from "../../core/types.ts";
import { routines } from "../../people/routines.ts";
import { LANDMARKS } from "../buildings/landmarks.ts";
import { TERMINAL } from "../buildings/terminalLayout.ts";
import { isPath, parseMap } from "../map/parse.ts";
import type { OsmData } from "../map/parse.ts";
import { zebras } from "../traffic/zebra.ts";
import { clear, groundAt, inBuilding, inRing, inViewWedge, map, surfaceAt } from "./geo.ts";
import { bananaClump, bananaMaterial } from "./banana.ts";
import { Batch, bar, box, contact, cylinder, lathe, matrix, paint, random, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import {
  adBoard, apron, autoStand, bus, busStop, carrier, cars, drum, dustbin, electricPoles, freeScooters, standTree,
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

const FAR_VEG = 72;
const FAR_TREE = 78;
/** Banana plants the player can walk up to are built leaf by leaf. */
const NEAR_BANANA = 48;
const bananaLeaf = bananaMaterial();

const parsedRoads = parseMap(data as OsmData).roads.filter((r) => !isPath(r) && !r.roundabout);

/** Road-facing building walls: keep sightlines at eye height clear between these fronts and the road. */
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
  { x: 32, z: -35.7, r: 3.3 }, // benches beside Milma
  { x: standTree.x, z: standTree.z, r: 3 },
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

/** Central circle, pillar and Gandhi statue exclusion (strictly >= 25 m from origin and >= 12 m from drum). */
function nearCenter(x: number, z: number): boolean {
  return Math.hypot(x, z) < 25 || Math.hypot(x - drum.x, z - drum.z) < 12;
}

/** AKG garden east of the circle is a real open space and must stay open. */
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

/** Common exclusion check for lot placement. */
function lotAllowed(x: number, z: number, clearRadius: number, tall: boolean, propPad = 0): boolean {
  if (nearCenter(x, z)) return false;
  if (Math.hypot(x, z) > 138) return false;
  if (tall && inViewWedge(x, z)) return false;
  if (inAkgGarden(x, z) || inForecourt(x, z) || inPavedBay(x, z)) return false;
  if (nearZebra(x, z) || inLandmarkOrTerminal(x, z, Math.max(1.4, clearRadius))) return false;
  if (inShopFront(x, z, 0.55)) return false;
  if (nearPeople(x, z, Math.max(1.4, clearRadius + 0.6))) return false;
  if (nearStaticProps(x, z, propPad)) return false;
  return clear(x, z, clearRadius);
}

let cachedShadeTrees: ShadeTree[] | null = null;

/**
 * Deterministically selects 7 road-edge and lot-corner big shade trees whose overhanging
 * rain-tree crowns reach over the pavement and road edge while trunks stay clear of roads,
 * footpaths, buildings, shop doors, crossings, people, AKG garden and the south-west view wedge.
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
        // Outward normal from road centreline to the lot side.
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
            // Verify the road or footpath lies right across from this trunk so the crown overhangs it.
            let reachesRoad = false;
            for (let d = 2.0; d <= 5.0; d += 0.6) {
              if (surfaceAt(x - nx * d, z - nz * d)) {
                reachesRoad = true;
                break;
              }
            }
            if (!reachesRoad) continue;
            // Keep well spaced from existing roadTrees.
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

  // Spread 7 trees across distinct approach directions around the junction.
  const targetBearings = [0.42, 1.38, 2.35, 3.08, 4.25, 5.15, 5.82];
  const chosen: ShadeTree[] = [];
  const tooClose = (x: number, z: number, minGap: number) =>
    chosen.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < minGap);

  for (const target of targetBearings) {
    let best: Candidate | null = null;
    let bestScore = Infinity;
    for (const c of candidates) {
      if (tooClose(c.x, c.z, 15)) continue;
      let dAngle = Math.abs(c.sectorAngle - target);
      if (dAngle > Math.PI) dAngle = Math.PI * 2 - dAngle;
      if (dAngle > 0.72) continue;
      // Prefer closer-to-junction visible stretches (40..85 m) and closer bearing match.
      const distPenalty = Math.abs(c.dist - 60) * 0.014;
      const score = dAngle * 2.2 + distPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (best) {
      const size = rand(0.74, 0.92);
      // Cluster 3 in tree.ts sits at bearing 4.4 rad; orient it directly over the pavement and road edge.
      const turn = best.roadAngle - 4.4 + rand(-0.32, 0.32);
      chosen.push([best.x, best.z, size, turn]);
    }
  }

  // Fallback fill if any sector was empty, keeping between 6 and 7 shade trees total.
  if (chosen.length < 7) {
    const sorted = [...candidates].sort((a, b) => Math.abs(a.dist - 62) - Math.abs(b.dist - 62));
    for (const c of sorted) {
      if (chosen.length >= 7) break;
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
      ? [rand(1.3, 1.65), rand(0.85, 1.08), rand(0.42, 0.56)] // dry brown dead blade low down
      : tone < 0.35
        ? [rand(1.18, 1.42), rand(1.24, 1.46), rand(0.52, 0.68)] // young yellow-green
        : tone < 0.7
          ? [rand(0.76, 0.98), rand(0.84, 1.02), rand(0.50, 0.66)] // dusty olive
          : [rand(0.52, 0.74), rand(0.76, 0.96), rand(0.42, 0.56)]; // deep shade green
    pushDoubleTri(pos, norm, uv, col, left, right, tip, rgb);
  }
  if (!far) {
    // 2 broader weed leaves near the base so it reads as tropical undergrowth, not just lawn blades.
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
  const count = far ? 7 : 13;
  const cy = height * 0.52;
  for (let i = 0; i < count; i++) {
    const up = 1 - (2 * (i + 0.5)) / count;
    const turn = i * 2.39996 + rand(-0.35, 0.35);
    const r = rand(0.42, 1.0);
    const flat = Math.sqrt(Math.max(0, 1 - up * up));
    const cx = Math.cos(turn) * flat * radius * r;
    const py = Math.max(0.14, cy + up * height * 0.46 * r);
    const cz = Math.sin(turn) * flat * radius * r;
    const cardSize = (far ? 0.92 : 0.68) * rand(0.82, 1.2);
    const low = py < 0.34;
    let rgb: Point3;
    if (low && rand() < 0.65) {
      rgb = [rand(1.18, 1.44), rand(0.74, 0.92), rand(0.38, 0.50)]; // brown dead leaves low down
    } else if (croton) {
      const k = rand();
      rgb = k < 0.36
        ? [rand(1.32, 1.60), rand(1.08, 1.32), rand(0.32, 0.46)] // variegated croton yellow-gold
        : k < 0.62
          ? [rand(1.24, 1.48), rand(0.44, 0.62), rand(0.28, 0.38)] // bronze-crimson croton leaf
          : [rand(0.50, 0.72), rand(0.74, 0.92), rand(0.38, 0.50)]; // deep green croton base
    } else {
      // Hibiscus: rich glossy green, yellow-green new tips, occasional red hibiscus bloom card.
      if (!far && i === 1 && rand() < 0.55) {
        rgb = [1.85, 0.38, 0.34];
      } else if (up > 0.45 && rand() < 0.5) {
        rgb = [rand(1.05, 1.28), rand(1.16, 1.34), rand(0.48, 0.60)];
      } else {
        const s = rand(0.78, 1.06) * (0.82 + up * 0.22);
        rgb = [0.62 * s, 0.88 * s, 0.48 * s];
      }
    }
    pushLeafCard(pos, norm, uv, col, cx, py, cz, turn + rand(-0.55, 0.55), rand(-0.55, 0.55), cardSize, cx, py - cy + height * 0.35, cz, rgb);
  }
  batch.add("leaves", makeGeometry(pos, norm, uv, col), 1, matrix([x, y, z], rand(0, 6.28)));
  if (withContact) batch.add("contact", contact(radius * 2.1, radius * 2.1, [x, y, z]));
}

/** Banana clump (3 to 4 m tall) with pseudostems, 5 to 7 broad wind-torn leaves, and brown drooping lower leaves. */
function addBananaClump(batch: Batch, rand: Rand, x: number, y: number, z: number, scale: number, far: boolean): void {
  const at = matrix([x, y, z], rand(0, 6.28));
  if (Math.hypot(x, z) < NEAR_BANANA) {
    batch.add(bananaLeaf, bananaClump(rand, scale), 1, at);
    batch.add("contact", contact(1.8 * scale, 1.8 * scale, [x, y, z]));
    return;
  }
  const stemH = rand(1.65, 2.15) * scale;
  // Main pseudostem + 1 sucker stem on near clumps (pale green-tan bark).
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
  const leafCount = far ? 5 : Math.floor(rand(5, 8)); // 5 to 7 big leaves
  const segs = far ? 2 : 3;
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
      ? [1.44, 1.50, 0.56] // bright young yellow-green unfurling leaf
      : dead
        ? [1.48, 0.88, 0.44] // brown dead tattered leaf low down
        : f % 2 === 0
          ? [rand(0.68, 0.86), rand(1.06, 1.24), rand(0.48, 0.58)] // rich tropical banana green
          : [rand(0.84, 1.04), rand(1.08, 1.22), rand(0.52, 0.62)]; // sunlit warm olive-green

    for (let s = 0; s < segs; s++) {
      // Leave small splits between ribbons on mature/dead leaves so they read as wind-torn Kerala banana leaves.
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
        const rgb: Point3 = [leafRgb[0] * shade, leafRgb[1] * shade, leafRgb[2] * shade];
        pushDoubleQuad(pos, norm, uv, col, p0, o0, o1, p1, rgb);
      }
    }
  }
  batch.add("grass", makeGeometry(pos, norm, uv, col), 1, at);
  batch.add("contact", contact(1.8 * scale, 1.8 * scale, [x, y, z]));
}

/** Young coconut palm (4 to 6 m total height): short curved ringed trunk and vigorous arching fronds. */
function addYoungPalm(
  batch: Batch, colliders: Collider[], rand: Rand, x: number, y: number, z: number, height: number, far: boolean,
): void {
  const trunkH = height * rand(0.56, 0.66); // 2.3 to 3.8 m trunk -> 4 to 6 m crown top
  const lean = rand(0.25, 0.58);
  const turn = rand(0, 6.28);
  const at = matrix([x, y, z], turn);
  const stem: Point3[] = [
    [0, -0.05, 0],
    [lean * 0.14, trunkH * 0.34, 0],
    [lean * 0.52, trunkH * 0.70, 0],
    [lean, trunkH, 0],
  ];
  batch.add("bark", tube(stem, 0.145, far ? 4 : 6, far ? 4 : 5, 0.68), rand(0.85, 1.1), at);

  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const fronds = far ? 7 : 9;
  const pairs = far ? 4 : 6;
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
      ? [1.55, 0.96, 0.48] // dry brown lower fronds
      : young
        ? [1.34, 1.42, 0.54] // bright young yellow-green spear fronds
        : [rand(0.70, 0.94), rand(0.96, 1.14), rand(0.50, 0.62)]; // olive/palm green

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
  batch.add("contact", contact(1.1, 1.1, [x, y, z]));
  colliders.push({ center: [x, y + 1.6, z], half: [0.22, 1.6, 0.22] });
}

/** Jackfruit or mango tree (7 to 10 m) with a sturdy dark trunk and dense dark round crown rising above roofs. */
function addMangoOrJackfruit(
  batch: Batch, colliders: Collider[], rand: Rand, x: number, y: number, z: number, height: number, far: boolean,
): void {
  const jackfruit = rand() < 0.42;
  const at = matrix([x, y, z], rand(0, 6.28));
  const forkY = height * rand(0.28, 0.36);

  if (far) {
    batch.add("bark", cylinder(0.32, 0.22, forkY + 1.2, 5, [0, -0.06, 0]), rand(0.68, 0.88), at);
  } else {
    const trunkProfile: [number, number][] = [
      [0.48, -0.06], [0.36, 0.35], [0.31, forkY * 0.55], [0.28, forkY], [0.22, forkY + 0.55], [0.06, forkY + 0.9],
    ];
    batch.add("bark", lathe(trunkProfile, 7), rand(0.66, 0.86), at);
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

  // Dense multi-lobed rounded crown (alpha-tested leaf cards).
  const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [];
  const cy = height * (jackfruit ? 0.64 : 0.66);
  const rx = height * (jackfruit ? 0.36 : 0.44);
  const ry = height * (jackfruit ? 0.36 : 0.34);
  const count = far ? 40 : 88;
  const lobes: [number, number, number][] = [
    [0, 0, 0],
    [rx * 0.34, -ry * 0.14, rx * 0.18],
    [-rx * 0.32, -ry * 0.10, rx * 0.24],
    [rx * 0.08, ry * 0.16, -rx * 0.30],
  ];
  const oliveTree = rand() < 0.28;
  for (let i = 0; i < count; i++) {
    const up = 1 - (2 * (i + 0.5)) / count;
    const turn = i * 2.39996 + rand(-0.28, 0.28);
    const flat = Math.sqrt(Math.max(0, 1 - up * up));
    const lobe = lobes[i % lobes.length];
    const shell = rand(0.58, 1.04);
    const cx = lobe[0] + Math.cos(turn) * flat * rx * 0.84 * shell;
    const py = cy + lobe[1] + up * ry * 0.88 * shell;
    const cz = lobe[2] + Math.sin(turn) * flat * rx * 0.84 * shell;
    const size = (far ? 2.15 : 1.52) * rand(0.82, 1.22);
    let rgb: Point3;
    if (up < -0.55 && rand() < 0.22) {
      rgb = [1.18, 0.74, 0.38]; // brown dried leaf tucked under canopy
    } else if (up > 0.52 && rand() < 0.45) {
      rgb = jackfruit ? [0.76, 0.98, 0.44] : [1.02, 1.14, 0.48]; // sunlit young flush on crown top
    } else if (oliveTree) {
      const k = rand(0.64, 0.96) * (0.76 + up * 0.28);
      rgb = [0.78 * k, 0.88 * k, 0.52 * k];
    } else {
      const k = rand(0.58, 0.94) * (0.74 + up * 0.30);
      rgb = jackfruit ? [0.42 * k, 0.70 * k, 0.36 * k] : [0.52 * k, 0.80 * k, 0.42 * k];
    }
    pushLeafCard(pos, norm, uv, col, cx, py, cz, turn + rand(-0.6, 0.6), rand(-0.55, 0.55), size, cx, py - cy + ry * 0.45, cz, rgb);
  }
  batch.add("leaves", makeGeometry(pos, norm, uv, col), 1, at);
  batch.add("contact", contact(rx * 1.45, rx * 1.45, [x, y, z]));
  colliders.push({ center: [x, y + 1.8, z], half: [0.42, 1.8, 0.42] });
}

// ---- Wall-foot clutter builders ----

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

/** Stacked split firewood logs against a compound wall ("bark"). */
function addFirewoodStack(batch: Batch, rand: Rand, at: ReturnType<typeof matrix>): void {
  const rows: [number, number][] = [[4, 0.06], [3, 0.16], [2, 0.25]];
  for (const [count, y] of rows) {
    for (let i = 0; i < count; i++) {
      const lx = (i - (count - 1) / 2) * 0.125 + rand(-0.01, 0.01);
      const r = rand(0.044, 0.062);
      const len = rand(0.68, 0.82);
      const log = cylinder(r, r * 0.9, len, 5, [0, -len / 2, 0]).rotateX(Math.PI / 2);
      const k = rand(0.75, 1.22);
      const local = matrix([lx, y, rand(-0.03, 0.03)], rand(-0.06, 0.06), 0, rand(-0.04, 0.04)).premultiply(at);
      batch.add("bark", log, [1.18 * k, 0.95 * k, 0.72 * k], local);
    }
  }
  batch.add("contact", contact(0.95, 1.05), 1, at);
}

/** Ribbed 200L blue or teal roadside water drum ("concrete" with boosted vertex tint, no extra draw call). */
function addWaterDrum(batch: Batch, rand: Rand, at: ReturnType<typeof matrix>): void {
  const profile: [number, number][] = [
    [0.27, 0], [0.28, 0.28], [0.30, 0.31], [0.28, 0.34],
    [0.28, 0.58], [0.30, 0.61], [0.28, 0.64], [0.28, 0.87], [0.015, 0.87],
  ];
  const drumTint: Point3 = rand() < 0.72 ? [0.28, 0.92, 2.35] : [0.36, 1.22, 1.48];
  batch.add("concrete", lathe(profile, 8), drumTint, at);
  // Dark lid ring on top.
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
    // Base + 4 slatted walls.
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

/** Classic roadster bicycle leaned against a compound wall ("concrete" tinted dark iron & worn frame colour). */
function addLeaningBicycle(batch: Batch, rand: Rand, at: ReturnType<typeof matrix>, leanSign: number): void {
  const tilted = matrix([0, 0, 0], 0, leanSign * 0.21, 0).premultiply(at);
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
  // Diamond frame, fork, handlebars, saddle and rear carrier.
  batch.add("concrete", bar([-0.52, 0.33, 0], [-0.08, 0.34, 0], 0.026), frame, tilted);
  batch.add("concrete", bar([-0.52, 0.33, 0], [-0.20, 0.76, 0], 0.024), frame, tilted);
  batch.add("concrete", bar([-0.08, 0.34, 0], [-0.20, 0.80, 0], 0.028), frame, tilted);
  batch.add("concrete", bar([-0.08, 0.34, 0], [0.36, 0.76, 0], 0.028), frame, tilted);
  batch.add("concrete", bar([-0.20, 0.76, 0], [0.36, 0.78, 0], 0.026), frame, tilted);
  batch.add("concrete", bar([0.52, 0.33, 0], [0.35, 0.88, 0], 0.028), frame, tilted);
  batch.add("concrete", bar([0.35, 0.88, -0.22], [0.35, 0.88, 0.22], 0.024), rim, tilted);
  batch.add("concrete", box(0.22, 0.055, 0.14, [-0.22, 0.85, 0]), dark, tilted);
  batch.add("concrete", box(0.36, 0.025, 0.14, [-0.50, 0.72, 0]), dark, tilted);
  batch.add("contact", contact(1.65, 0.62), 1, at);
}

// ---- Compound walls along empty road-facing lot edges ----

interface WallStretch {
  points: [number, number][];
  laterite: boolean;
  roadNormalSign: number; // +1 if road is on +Z side of wall local frame, else -1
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
              // Determine which side (+Z or -Z in panel space) faces the road.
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
  // Darkened at base (y <= 0.35) and under coping (y >= 1.15) so materials.ts adds damp foot & algae streaks.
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
 * stained compound walls with gate gaps along empty road-facing edges, and lived-in
 * roadside clutter. Uses at most 6 merged draw calls and casts no shadows.
 */
export function createLots(ctx: Context): Part {
  const rand = random(307);
  const batch = new Batch();
  const colliders: Collider[] = [];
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

  // ---- 1. Compound walls (1.4 m stained laterite & plaster) with gate gaps + wall-foot clutter ----
  const stretches = findEmptyRoadLots(shadeTrees);
  const plasterPalette: Point3[] = [
    [1.52, 1.44, 1.24], // warm weathered cream
    [1.48, 1.26, 0.94], // sun-baked ochre
    [1.32, 1.35, 1.26], // damp grey-whitewash
    [1.24, 1.38, 1.18], // pale Kerala sage plaster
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
    const gateHalf = 1.3; // 2.6 m gate gap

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
        // Weeds right at the road-side wall foot and hedge behind the wall.
        const roadOutX = Math.sin(yaw) * st.roadNormalSign, roadOutZ = Math.cos(yaw) * st.roadNormalSign;
        const wx = mx + roadOutX * 0.36, wz = mz + roadOutZ * 0.36;
        if (!surfaceAt(wx, wz) && !inRing(wx, wz, apron) && !inBuilding(wx, wz, 0.25)) {
          addWeedClump(batch, rand, wx, groundAt(wx, wz), wz, rand(0.36, 0.72), Math.hypot(wx, wz) > FAR_VEG);
          placedWeeds.push([wx, wz]);
        }
        // Register clutter candidate along the wall foot.
        if (k === Math.floor(count / 2)) {
          clutterAnchors.push({ x: mx, z: mz, yaw, roadSign: st.roadNormalSign });
        }
        // Lush hibiscus/croton hedge rising just behind the wall.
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

  // Also add clutter spots along existing officeWalls & lateriteWalls (on open ground, clear of people & footpaths).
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
  for (let i = 0; i < clutterAnchors.length && clutterPlaced < 26; i++) {
    const anchor = clutterAnchors[i];
    const kind = clutterPlaced % 5; // guarantees all 5 clutter types appear evenly
    const offset = kind === 1 ? 0.36 : 0.54; // bicycles lean closer to wall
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
      if (w.facesRoad) continue; // never hide shop fronts!
      const len = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
      if (len < 2.2) continue;
      const ux = (w.b.x - w.a.x) / len, uz = (w.b.z - w.a.z) / len;
      const nx = w.outwardNormal.x, nz = w.outwardNormal.z;

      // 2a. Tall wild grass & weeds right along non-road wall feet.
      if (weedCount < 270) {
        const steps = Math.min(3, Math.max(1, Math.floor(len / 3.4)));
        for (let k = 0; k < steps && weedCount < 270; k++) {
          const t = (k + 0.5 + rand(-0.22, 0.22)) / steps;
          const off = rand(0.32, 0.62);
          const wx = w.a.x + ux * (len * t) + nx * off;
          const wz = w.a.z + uz * (len * t) + nz * off;
          if (nearCenter(wx, wz) || inAkgGarden(wx, wz) || inForecourt(wx, wz, 1.0) || inPavedBay(wx, wz)) continue;
          if (surfaceAt(wx, wz) || inRing(wx, wz, apron) || inBuilding(wx, wz, 0.22) || inShopFront(wx, wz, 0.35)) continue;
          if (!farFrom(placedWeeds, wx, wz, 1.4)) continue;
          addWeedClump(batch, rand, wx, groundAt(wx, wz), wz, rand(0.42, 0.92), Math.hypot(wx, wz) > FAR_VEG);
          placedWeeds.push([wx, wz]);
          weedCount++;
        }
      }

      const midX = (w.a.x + w.b.x) * 0.5, midZ = (w.a.z + w.b.z) * 0.5;

      // 2b. Hibiscus & croton hedges along side lot edges.
      if (hedgeCount < 155 && len >= 3.2 && rand() < 0.68) {
        const croton = rand() < 0.44;
        const count = Math.min(3, Math.floor(len / 2.2));
        for (let k = 0; k < count && hedgeCount < 155; k++) {
          const t = 0.2 + (k / Math.max(1, count - 1)) * 0.6;
          const hx = w.a.x + ux * (len * t) + nx * rand(0.95, 1.45);
          const hz = w.a.z + uz * (len * t) + nz * rand(0.95, 1.45);
          if (!lotAllowed(hx, hz, 0.72, false) || !farFrom(placedHedges, hx, hz, 1.15)) continue;
          addHedgeUnit(
            batch, rand, hx, groundAt(hx, hz), hz,
            rand(1.15, 1.78), rand(0.70, 1.02), croton, Math.hypot(hx, hz) > FAR_VEG, hedgeCount % 2 === 0,
          );
          placedHedges.push([hx, hz]);
          hedgeCount++;
        }
      }

      // 2c. Banana clumps tucked in side yards and behind houses (3 to 4 m).
      if (bananaCount < 42) {
        const bx = midX + nx * rand(1.9, 4.4) + ux * rand(-1.4, 1.4);
        const bz = midZ + nz * rand(1.9, 4.4) + uz * rand(-1.4, 1.4);
        if (lotAllowed(bx, bz, 0.95, true) && farFrom(placedBananas, bx, bz, 4.6) && farFromAllWalls(bx, bz, 0.9)) {
          addBananaClump(batch, rand, bx, groundAt(bx, bz), bz, rand(0.92, 1.12), Math.hypot(bx, bz) > FAR_VEG);
          placedBananas.push([bx, bz]);
          bananaCount++;
        }
      }

      // 2d. Young coconut palms (4 to 6 m) between and behind houses.
      if (palmCount < 32) {
        const px = midX + nx * rand(2.6, 6.8) + ux * rand(-1.8, 1.8);
        const pz = midZ + nz * rand(2.6, 6.8) + uz * rand(-1.8, 1.8);
        if (lotAllowed(px, pz, 1.15, true) && farFrom(placedPalms, px, pz, 5.4) && farFrom(placedTrees, px, pz, 3.0) && farFromAllWalls(px, pz, 1.0)) {
          addYoungPalm(batch, colliders, rand, px, groundAt(px, pz), pz, rand(4.2, 5.9), Math.hypot(px, pz) > FAR_VEG);
          placedPalms.push([px, pz]);
          palmCount++;
        }
      }

      // 2e. Jackfruit & mango trees (7 to 10 m) behind the houses so dense dark crowns rise above roofs.
      if (mangoCount < 36) {
        for (const distOut of [4.8, 7.8, 11.2]) {
          const mx = midX + nx * (distOut + rand(-0.8, 1.2)) + ux * rand(-2.2, 2.2);
          const mz = midZ + nz * (distOut + rand(-0.8, 1.2)) + uz * rand(-2.2, 2.2);
          if (!lotAllowed(mx, mz, 1.75, true, 0.5)) continue;
          if (!farFrom(placedTrees, mx, mz, 7.8) || !farFromAllWalls(mx, mz, 1.4)) continue;
          addMangoOrJackfruit(batch, colliders, rand, mx, groundAt(mx, mz), mz, rand(7.4, 9.9), Math.hypot(mx, mz) > FAR_TREE);
          placedTrees.push([mx, mz]);
          mangoCount++;
          break;
        }
      }
    }
  }

  // ---- 3. Open-lot backfill pass: catch any remaining bare patches across the junction ----
  for (let tries = 0; tries < 900 && (mangoCount < 48 || palmCount < 42 || bananaCount < 56 || hedgeCount < 185 || weedCount < 330); tries++) {
    const a = rand(0, Math.PI * 2);
    const d = Math.sqrt(rand(27 * 27, 130 * 130));
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (mangoCount < 48 && lotAllowed(x, z, 1.75, true, 0.5) && farFrom(placedTrees, x, z, 8.2) && farFromAllWalls(x, z, 1.4)) {
      addMangoOrJackfruit(batch, colliders, rand, x, groundAt(x, z), z, rand(7.2, 9.8), d > FAR_TREE);
      placedTrees.push([x, z]);
      mangoCount++;
      continue;
    }
    if (palmCount < 42 && lotAllowed(x, z, 1.15, true) && farFrom(placedPalms, x, z, 5.2) && farFrom(placedTrees, x, z, 3.0) && farFromAllWalls(x, z, 1.0)) {
      addYoungPalm(batch, colliders, rand, x, groundAt(x, z), z, rand(4.1, 5.9), d > FAR_VEG);
      placedPalms.push([x, z]);
      palmCount++;
      continue;
    }
    if (bananaCount < 56 && lotAllowed(x, z, 0.95, true) && farFrom(placedBananas, x, z, 4.4) && farFromAllWalls(x, z, 0.9)) {
      addBananaClump(batch, rand, x, groundAt(x, z), z, rand(0.90, 1.12), d > FAR_VEG);
      placedBananas.push([x, z]);
      bananaCount++;
      continue;
    }
    if (hedgeCount < 185 && lotAllowed(x, z, 0.75, false) && farFrom(placedHedges, x, z, 1.35)) {
      addHedgeUnit(batch, rand, x, groundAt(x, z), z, rand(1.1, 1.7), rand(0.72, 1.04), rand() < 0.45, d > FAR_VEG, hedgeCount % 2 === 0);
      placedHedges.push([x, z]);
      hedgeCount++;
      continue;
    }
    if (weedCount < 330 && lotAllowed(x, z, 0.45, false) && farFrom(placedWeeds, x, z, 1.8)) {
      addWeedClump(batch, rand, x, groundAt(x, z), z, rand(0.40, 0.88), d > FAR_VEG);
      placedWeeds.push([x, z]);
      weedCount++;
    }
  }

  const object = batch.build(ctx.look, new Group());
  // Shadows come only from the big overhanging shade rain trees; lot greenery and clutter skip the shadow pass.
  for (const child of object.children) {
    child.castShadow = false;
    child.receiveShadow = child.name !== "contact";
  }
  return { object, colliders };
}
