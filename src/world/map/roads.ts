import { pumpForecourts } from "../street/placements.ts";
import { approaches } from '../traffic/signals.ts';
import { at, routes } from '../traffic/routes.ts';
import { onZebra, zebras } from '../traffic/zebra.ts';
import { CIRCLE_ID, HORIZON, RADIUS, closestPoint, isPath, samePoint } from './parse.ts';
import type { MapData, Point, Road } from './parse.ts';
import { MeshBuilder, cross, signedArea } from './mesh.ts';
import { mergeBands, sweep } from './sweep.ts';
import type { Band, Shape } from './sweep.ts';

const Group = {
  Bounds: 0, Asphalt: 1, KerbEnvelope: 2, WalkEnvelope: 3, Path: 4, Circle: 5, Split: 6, Paint: 7, Building: 8,
}
const Material = {
  Asphalt: 0, Kerb: 1, Footpath: 2, Soil: 3, Marking: 4,
}
const KERB_HEIGHT = 0.17;
const heights = [0, KERB_HEIGHT, KERB_HEIGHT, KERB_HEIGHT];

function disk(center: Point, radius: number, sides: number): Point[] {
  return Array.from({ length: sides }, (_, i) => ({
    x: center.x + radius * Math.cos(2 * Math.PI * i / sides),
    z: center.z + radius * Math.sin(2 * Math.PI * i / sides),
  }));
}

function hull(points: Point[]): Point[] {
  const sorted = points.slice().sort((a, b) => a.x - b.x || a.z - b.z);
  const half = (side: Point[]) => {
    const result: Point[] = [];
    for (const p of side) {
      while (result.length > 1 && cross(result.at(-2)!, result.at(-1)!, p) <= 0) result.pop();
      result.push(p);
    }
    return result.slice(0, -1);
  };
  return half(sorted).concat(half(sorted.reverse()));
}

function strip(a: Point, b: Point, halfWidth: number): [Point, Point, Point, Point] {
  const scale = halfWidth / Math.hypot(b.x - a.x, b.z - a.z);
  const dx = -(b.z - a.z) * scale, dz = (b.x - a.x) * scale;
  return [
    { x: a.x + dx, z: a.z + dz }, { x: a.x - dx, z: a.z - dz },
    { x: b.x - dx, z: b.z - dz }, { x: b.x + dx, z: b.z + dz },
  ];
}

function buffers(roads: Road[], extra: number, group: number): Shape[] {
  const result: Shape[] = [];
  const joins = new Map<string, Point[]>();
  const addJoin = (center: Point, a: Point, b: Point) => {
    const key = `${center.x},${center.z}`;
    const points = joins.get(key) ?? [];
    points.push(a, b);
    joins.set(key, points);
  };
  for (const road of roads) {
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      if (samePoint(a, b)) continue;
      const ring = strip(a, b, road.width / 2 + extra);
      result.push({ group, rings: [ring] });
      addJoin(a, ring[0], ring[1]);
      addJoin(b, ring[2], ring[3]);
    }
  }
  for (const points of joins.values()) {
    if (points.length < 4) continue;
    const ring = hull(points);
    if (ring.length >= 3 && signedArea(ring) > 1e-8) result.push({ group, rings: [ring] });
  }
  return result;
}

function circleDetails(road: Road | undefined) {
  if (!road) return undefined;
  const ring = samePoint(road.points[0], road.points.at(-1)!) ? road.points.slice(0, -1) : road.points;
  const area = signedArea(ring);
  if (!area) return undefined;
  const center = { x: 0, z: 0 };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const weight = (a.x * b.z - b.x * a.z) / (6 * area);
    center.x += (a.x + b.x) * weight;
    center.z += (a.z + b.z) * weight;
  }
  return { center, ring };
}

/** The shared throat or the circle closes each split. OSM gives lane centres, not kerb outlines. */
function splitMasks(roads: Road[]): Shape[] {
  const byId = new Map(roads.map(road => [road.id, road]));
  const splits = [
    [1041210440, -1041210448, -1041210443],
    [1041210444, 1041366736, 1041366733, -1041210439, 26475642, 1041210443],
    [1041210451, 1041243213, -1041238654, 1041238655],
    [1041210446, 1041210452, 1041386902, 1041386903, 1041210450],
    ...(byId.has(276027356) ? [[26331433, 1041349668, 276027356, 1041349663, 1041349667]] : [[26331433, 1041349667]]),
  ];
  return splits.flatMap(ids => {
    if (!ids.every(id => byId.has(Math.abs(id)))) return [];
    const ring = ids.flatMap(id => {
      const points = byId.get(Math.abs(id))!.points;
      return id < 0 ? points.slice().reverse() : points;
    }).filter((p, i, all) => !i || !samePoint(p, all[i - 1]));
    return [{ group: Group.Split, rings: [ring] }];
  });
}

function paintShapes(data: MapData, roads: Road[], circle: ReturnType<typeof circleDetails>): Shape[] {
  const crossings = data.crossings.map(point => ({ point, width: undefined as number | undefined }));
  const result: Shape[] = [];
  for (const { point, width } of crossings) {
    let closest: { a: Point; b: Point; offset: number; width: number } | undefined;
    for (const road of roads) {
      if (road.roundabout) continue;
      for (let i = 1; i < road.points.length; i++) {
        const a = road.points[i - 1], b = road.points[i];
        if (samePoint(a, b)) continue;
        const near = closestPoint(point, a, b);
        const offset = Math.hypot(near.x - point.x, near.z - point.z);
        if (!closest || offset < closest.offset) closest = { a, b, offset, width: road.width };
      }
    }
    if (!closest || closest.offset > 6) continue;
    const { a, b } = closest;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
    const center = width ? point : closestPoint(point, a, b);
    const span = width ?? closest.width - 0.5;
    for (let across = -span / 2 + 0.35; across <= span / 2 - 0.35; across += 0.8) {
      const x = center.x - dz * across, z = center.z + dx * across;
      result.push({ group: Group.Paint, rings: [strip({ x: x - dx * 1.35, z: z - dz * 1.35 },
        { x: x + dx * 1.35, z: z + dz * 1.35 }, 0.24)] });
    }
  }
  if (circle) for (const id of approaches) {
    const { from, to } = zebras[id];
    for (let t = from + 0.36; t < to - 0.26; t += 0.76) {
      const wear = Math.sin(t * 74.3 + from) * 0.13;
      const [ax, az] = onZebra(-1.35 + wear, t, id);
      const [bx, bz] = onZebra(1.35 - wear, t, id);
      result.push({ group: Group.Paint, rings: [strip({ x: ax, z: az }, { x: bx, z: bz }, 0.22 + wear * 0.23)] });
    }
    const lane = routes.find(route => route.from === id)!;
    const a = at(lane, lane.stop - 0.08, { x: 0, z: 0 });
    const b = at(lane, lane.stop + 0.08, { x: 0, z: 0 });
    result.push({ group: Group.Paint, rings: [strip(a, b, 1.62)] });
  }
  return result;
}

/** Lane lines and edge lines of the main roads, in short pieces, left out where another road joins and on the ring. */
function lineShapes(roads: Road[]): Shape[] {
  const result: Shape[] = [];
  const main = roads.filter(road => !road.roundabout && /^(trunk|primary|secondary)$/.test(road.highway));
  const free = (p: Point, own: Road) => Math.hypot(p.x, p.z) > 27 && !roads.some(road => road !== own && road.points.some((b, i) => {
    if (!i || samePoint(road.points[i - 1], b)) return false;
    const near = closestPoint(p, road.points[i - 1], b);
    return Math.hypot(near.x - p.x, near.z - p.z) < road.width / 2 + 0.2;
  }));
  for (const road of main) {
    const edge = road.width / 2 - 0.32, lines = [{ off: -edge, on: 3, gap: 0 }, { off: edge, on: 3, gap: 0 }];
    for (let lane = 1; lane < road.lanes; lane++) lines.push({ off: -road.width / 2 + (road.width * lane) / road.lanes, on: 1.7, gap: 3 });
    for (const { off, on, gap } of lines) {
      let left = 0;
      for (let i = 1; i < road.points.length; i++) {
        const a = road.points[i - 1], b = road.points[i], length = Math.hypot(b.x - a.x, b.z - a.z);
        if (length < 0.01) continue;
        const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
        const at = (d: number) => ({ x: a.x + dx * d - dz * off, z: a.z + dz * d + dx * off });
        let d = left;
        for (; d < length; d += on + gap) {
          const end = Math.min(length, d + on);
          if (end - d > 0.2 && free(at((d + end) / 2), road)) result.push({ group: Group.Paint, rings: [strip(at(d), at(end), gap ? 0.075 : 0.06)] });
        }
        left = gap ? d - length : 0;
      }
    }
  }
  return result;
}

function addRisers(bands: Band[], kerb: MeshBuilder) {
  // Sloping boundaries are the ends of occupied material intervals within each slab.
  // For vertical boundaries, compare the heights on either side of the event.
  type Span = { low: number; high: number; height: number };
  const events = new Map<number, { left: Span[]; right: Span[] }>();
  const height = (band?: Band) => band ? heights[band.material] : 0;
  function addEvent(x: number, low: number, high: number, y: number, side: 'left' | 'right') {
    if (!y || high - low < 1e-8) return;
    const event = events.get(x) ?? { left: [], right: [] };
    event[side].push({ low, high, height: y });
    events.set(x, event);
  }
  function wall(a: Point, b: Point, inside: number, outside: number) {
    if (inside > outside) kerb.wall(a, b, outside, inside);
    else if (outside > inside) kerb.wall(b, a, inside, outside);
  }
  type Riser = { a: Point; b: Point; inside: number; outside: number };
  const runs: Riser[] = [];
  const latest = new Map<string, Riser>();
  function slopingWall(edge: number, a: Point, b: Point, inside: number, outside: number) {
    if (inside === outside) return;
    if (a.x > b.x) {
      [a, b] = [b, a];
      [inside, outside] = [outside, inside];
    }
    const key = `${edge}:${inside}:${outside}`;
    const previous = latest.get(key);
    if (previous && previous.b.x === a.x) {
      previous.b = b;
    } else {
      const run = { a, b, inside, outside };
      runs.push(run);
      latest.set(key, run);
    }
  }
  const coincides = (a: Point, b: Point) => a.x === b.x && Math.abs(a.z - b.z) < 1e-7;
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i], y = height(band);
    const [a, b, c, d] = band.corners;
    const previous = bands[i - 1], next = bands[i + 1];
    if (!previous || !coincides(a, previous.corners[3]) || !coincides(b, previous.corners[2])) {
      slopingWall(band.lowerEdge, a, b, y, 0);
    }
    const adjacent = next && coincides(d, next.corners[0]) && coincides(c, next.corners[1]);
    slopingWall(band.upperEdge, c, d, y, adjacent ? height(next) : 0);
    addEvent(a.x, a.z, d.z, y, 'right');
    addEvent(b.x, b.z, c.z, y, 'left');
  }
  for (const run of runs) wall(run.a, run.b, run.inside, run.outside);
  for (const [x, { left, right }] of events) {
    const zs = [...left, ...right].flatMap(span => [span.low, span.high]).sort((a, b) => a - b);
    for (let i = 1; i < zs.length; i++) {
      if (zs[i] - zs[i - 1] < 1e-8) continue;
      const mid = (zs[i] + zs[i - 1]) / 2;
      const at = (spans: Span[]) => spans.find(span => span.low < mid && mid < span.high)?.height ?? 0;
      wall({ x, z: zs[i - 1] }, { x, z: zs[i] }, at(left), at(right));
    }
  }
}

export function buildRoads(data: MapData, beyond = false) {
  const motor = data.roads.filter(road => !isPath(road));
  const walks = motor.filter(road => !road.roundabout && road.tags.sidewalk !== 'no' &&
    !['service', 'track'].includes(road.highway));
  const unkerbed = new Set([1041210439, 26475642, 1041366733]);
  const kerbed = walks.filter(road => !unkerbed.has(road.id));
  const circle = circleDetails(motor.find(road => road.id === CIRCLE_ID));
  // The very same polygon cuts both meshes. Keep the outer annulus out of
  // Rapier and the playable map's 200 m render cells.
  const bounds = [disk({ x: 0, z: 0 }, RADIUS, 128)];
  if (beyond) {
    // Westwards the road goes on past the gate of the Police Maidan.
    const ring = disk({ x: 0, z: 0 }, HORIZON, 128), out = ring.findIndex(p => p.x < 0 && p.z < -60);
    const back = ring.findIndex((p, i) => i > out && p.z < -145);
    ring.splice(out, back - out, { x: -500, z: -60 }, { x: -500, z: -145 });
    bounds.push(ring);
  }
  const shapes: Shape[] = [
    { group: Group.Bounds, rings: bounds },
    ...buffers(motor, 0, Group.Asphalt),
    ...(circle ? pumpForecourts.map(ring => ({ group: Group.Asphalt, rings: [ring.map(([x, z]) => ({ x, z }))] })) : []),
    ...buffers(kerbed, 0.24, Group.KerbEnvelope),
    ...buffers(kerbed, 1.8, Group.WalkEnvelope),
    ...buffers(data.roads.filter(isPath), 0, Group.Path),
    ...splitMasks(motor),
    ...paintShapes(data, motor, circle),
    ...lineShapes(motor),
    ...data.buildings.map(building => ({ group: Group.Building, rings: building.rings })),
  ];
  if (circle) {
    shapes.push({ group: Group.Circle, rings: [circle.ring] });
  }

  const rawConflict = new MeshBuilder();
  for (const { corners: [a, b, c, d] } of mergeBands(sweep(shapes.filter(s =>
    [Group.Bounds, Group.Asphalt, Group.Building].includes(s.group)), counts =>
    counts[Group.Bounds] && counts[Group.Asphalt] && counts[Group.Building] ? 0 : -1))) {
    rawConflict.flat(a, b, c, 0);
    rawConflict.flat(a, c, d, 0);
  }
  const bands = sweep(shapes, counts => {
    if (!counts[Group.Bounds] || counts[Group.Building]) return -1;
    // The island itself is a street piece (src/world/street/pillar.ts). It stands on plain road.
    if (counts[Group.Asphalt] || counts[Group.Circle]) return Material.Asphalt;
    if (counts[Group.Split]) {
      return counts[Group.KerbEnvelope] ? Material.Kerb : Material.Soil;
    }
    if (counts[Group.KerbEnvelope]) return Material.Kerb;
    if (counts[Group.WalkEnvelope] || counts[Group.Path]) return Material.Footpath;
    return -1;
  });
  const asphalt = new MeshBuilder(), kerb = new MeshBuilder(), footpath = new MeshBuilder();
  const soil = new MeshBuilder(), marking = new MeshBuilder();
  const builders = [asphalt, kerb, footpath, soil];
  for (const { material, corners: [a, b, c, d] } of mergeBands(bands)) {
    builders[material].flat(a, b, c, heights[material]);
    builders[material].flat(a, c, d, heights[material]);
  }
  addRisers(bands, kerb);
  for (const { corners: [a, b, c, d] } of mergeBands(sweep(shapes.filter(s =>
    [Group.Bounds, Group.Asphalt, Group.Paint, Group.Building].includes(s.group)), counts =>
    counts[Group.Bounds] && counts[Group.Asphalt] && counts[Group.Paint] && !counts[Group.Building] ? Material.Marking : -1))) {
    marking.flat(a, b, c, 0.003);
    marking.flat(a, c, d, 0.003);
  }
  return {
    surfaces: { asphalt: asphalt.finish(), kerb: kerb.finish(), footpath: footpath.finish(), soil: soil.finish(), marking: marking.finish() },
    circleCenter: circle?.center,
    rawConflict: rawConflict.finish(),
  };
}
