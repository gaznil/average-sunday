export interface Point { x: number; z: number }
interface Coordinate { lat: number; lon: number }
type Tags = Readonly<Record<string, string | undefined>>;

interface Element {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Tags;
  nodes?: number[];
  geometry?: Coordinate[];
  members?: { type: string; ref: number; role: string; geometry?: Coordinate[] }[];
}

export interface OsmData { elements: readonly Element[] }
export interface Road {
  id: number;
  points: Point[];
  nodeIds: readonly number[];
  highway: string;
  lanes: number;
  width: number;
  oneWay: boolean;
  roundabout: boolean;
  tags: Tags;
}
export interface Footprint {
  id: number;
  rings: Point[][];
  name?: string;
  levels?: number;
}
export interface MapData {
  roads: Road[];
  buildings: Footprint[];
  crossings: Point[];
}

export const RADIUS = 150;
export const HORIZON = 298;
export const CIRCLE_ID = 26475380;
export const LANE_WIDTH = 3.5;
export const samePoint = (a: Point, b: Point) => a.x === b.x && a.z === b.z;

export function project({ lat, lon }: Coordinate): Point {
  return {
    x: (lon - 75.3735451) * 111320 * Math.cos(11.876098 * Math.PI / 180),
    z: -(lat - 11.876098) * 110574,
  };
}

export function closestPoint(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  if (!lengthSquared) return a;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lengthSquared));
  return { x: a.x + dx * t, z: a.z + dz * t };
}

export function insideRing(p: Point, ring: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.z > p.z) !== (b.z > p.z) && p.x < a.x + (b.x - a.x) * (p.z - a.z) / (b.z - a.z)) {
      inside = !inside;
    }
  }
  return inside;
}

function nearOrigin(points: Point[], closed = false, radius = RADIUS): boolean {
  const origin = { x: 0, z: 0 };
  if (closed && insideRing(origin, points)) return true;
  return points.some((p, i) => {
    const next = points[i + 1] ?? (closed ? points[0] : p);
    const near = closestPoint(origin, p, next);
    return Math.hypot(near.x, near.z) <= radius;
  });
}

function closedRing(points: Point[]): Point[] | undefined {
  if (points.length < 4 || !samePoint(points[0], points.at(-1)!)) return;
  const clean = points.slice(0, -1).filter((p, i) => !i || !samePoint(p, points[i - 1]));
  return clean.length >= 3 ? clean : undefined;
}

function joinRings(parts: Point[][]): Point[][] {
  const pending = parts.filter(part => part.length >= 2);
  const rings: Point[][] = [];
  while (pending.length) {
    let path = pending.pop()!;
    while (!samePoint(path[0], path.at(-1)!)) {
      const end = path.at(-1)!;
      const index = pending.findIndex(part => samePoint(part[0], end) || samePoint(part.at(-1)!, end));
      if (index === -1) break;
      const part = pending.splice(index, 1)[0];
      path = path.concat((samePoint(part[0], end) ? part : part.slice().reverse()).slice(1));
    }
    const ring = closedRing(path);
    if (ring) rings.push(ring);
  }
  return rings;
}

export function isPath(road: Road): boolean {
  return ['footway', 'path', 'pedestrian', 'steps', 'cycleway'].includes(road.highway);
}

function positive(value?: string): number | undefined {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

const WEST_DUAL = new Set([26331433, 1041349667, 1041349668, 276027356, 1041349663]);

export function parseMap(data: OsmData, roadRadius = RADIUS): MapData {
  const nodes = new Map<number, Point>();
  const ways = new Map<number, Element>();
  const crossings: Point[] = [];
  for (const element of data.elements) {
    if (element.type === 'way') ways.set(element.id, element);
    if (element.type === 'node' && element.lat !== undefined && element.lon !== undefined) {
      const point = project({ lat: element.lat, lon: element.lon });
      nodes.set(element.id, point);
      if (element.tags?.highway === 'crossing') crossings.push(point);
    }
  }
  function pointsFor(way: Element): Point[] {
    if (way.geometry) return way.geometry.map(project);
    const points = way.nodes?.map(id => nodes.get(id)) ?? [];
    return points.every((p): p is Point => p !== undefined) ? points : [];
  }

  const buildings: Footprint[] = [];
  const roads: Road[] = [];
  const relationMembers = new Set<number>();
  function addBuilding(id: number, tags: Tags, rings: Point[][]) {
    if (nearOrigin(rings[0], true)) {
      buildings.push({ id, rings, name: tags['name:en'] ?? tags.name, levels: positive(tags['building:levels']) });
    }
  }
  for (const relation of data.elements) {
    const tags = relation.tags;
    if (relation.type !== 'relation' || !tags?.building || tags.building === 'no' || tags.type !== 'multipolygon') continue;
    const members = relation.members?.filter(member => member.type === 'way') ?? [];
    const rings = (role: string) => joinRings(members.filter(m => (m.role || 'outer') === role).map(m =>
      m.geometry?.map(project) ?? (ways.has(m.ref) ? pointsFor(ways.get(m.ref)!) : [])));
    const outers = rings('outer');
    const inners = rings('inner');
    if (!outers.length) continue;
    for (const member of members) relationMembers.add(member.ref);
    for (const outer of outers) addBuilding(relation.id, tags, [outer, ...inners.filter(hole => insideRing(hole[0], outer))]);
  }
  for (const way of ways.values()) {
    const tags = way.tags ?? {};
    const points = pointsFor(way);
    if (tags.building && tags.building !== 'no' && !relationMembers.has(way.id)) {
      const ring = closedRing(points);
      if (ring) addBuilding(way.id, tags, [ring]);
    }
    if (!tags.highway || points.length < 2 || !nearOrigin(points, false, roadRadius)) continue;
    const roundabout = tags.junction === 'roundabout';
    const oneWay = roundabout || ['yes', '1', 'true', '-1'].includes(tags.oneway ?? '');
    const westDual = WEST_DUAL.has(way.id);
    const lanes = westDual ? 2 : positive(tags.lanes) ?? (roundabout || (!oneWay && !tags.highway.endsWith('_link') &&
      !['service', 'track'].includes(tags.highway)) ? 2 : 1);
    const road = { id: way.id, points, nodeIds: way.nodes ?? [], highway: tags.highway, lanes,
      width: westDual ? 6.4 : lanes * LANE_WIDTH, oneWay, roundabout, tags };
    if (isPath(road)) road.width = positive(tags.width) ?? 1.6;
    roads.push(road);
  }
  return { roads, buildings, crossings };
}
