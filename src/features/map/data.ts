// Parses data/osm-caltex.json once for the minimap, big map, and road/place name readout.
import rawData from '../../../data/osm-caltex.json' with { type: 'json' }
import { CIRCLE_ID, closestPoint, insideRing, isPath, parseMap, project, type OsmData, type Point, type Road } from '../../world/map/parse.ts'
import { onField } from '../../world/maidan/area.ts'
import { INFILL } from '../../world/buildings/infill.ts'
import { drum, island, rainTree, roadTrees, stalls } from '../../world/street/placements.ts'

export type PoiKind = 'fuel' | 'food' | 'bus' | 'bank'
export type RoadKind = 'trunk' | 'secondary' | 'local' | 'path'

export interface MapRoad {
  id: number
  points: Point[]
  width: number
  kind: RoadKind
  roundabout: boolean
  name: string
  ref: string
  label: string
}

export interface MapBuilding {
  rings: Point[][]
  mapped: boolean
  named: boolean
  name?: string
}

export interface MapArea {
  name: string
  ring: Point[]
  area: number
  x: number
  z: number
  green: boolean
  major: boolean
}

export interface MapPoi {
  id: number
  kind: PoiKind
  name: string
  x: number
  z: number
  priority: number
}

export interface MapPlace {
  name: string
  x: number
  z: number
  priority: number
  kind?: PoiKind
}

export interface MapRoadLabel {
  text: string
  short: string
  x: number
  z: number
  angle: number
  trunk: boolean
}

export interface MapModel {
  roads: MapRoad[]
  circle: MapRoad | undefined
  buildings: MapBuilding[]
  greens: Point[][]
  trees: { x: number; z: number; r: number }[]
  crossings: Point[]
  pois: MapPoi[]
  areas: MapArea[]
  places: MapPlace[]
  roadLabels: MapRoadLabel[]
  island: typeof island
  drum: typeof drum
}

const MAX_RANGE = 162
const GREEN_LEISURE = new Set(['park', 'stadium', 'garden', 'pitch', 'recreation_ground'])
const GREEN_LANDUSE = new Set(['grass', 'meadow', 'forest', 'recreation_ground', 'village_green'])
const GREEN_NATURAL = new Set(['wood', 'grassland', 'scrub'])

function formatRef(ref?: string): string {
  if (!ref) return ''
  return ref.trim().replace(/^([A-Za-z]+)(\d+)$/, '$1 $2')
}

/** Exact road name from OpenStreetMap only; unnamed roads stay empty. */
function roadLabelOf(tags: Readonly<Record<string, string | undefined>>, roundabout: boolean): { name: string; ref: string; label: string } {
  const name = (tags['name:en'] ?? tags.name ?? '').trim()
  const ref = formatRef(tags.ref)
  if (roundabout && name) return { name, ref, label: ref ? `${name} · ${ref}` : name }
  if (ref && name) return { name, ref, label: `${ref} · ${name}` }
  if (name) return { name, ref, label: name }
  if (ref) return { name, ref, label: ref }
  return { name: '', ref: '', label: '' }
}

function roadKindOf(road: Road): RoadKind {
  if (isPath(road)) return 'path'
  if (road.highway === 'trunk' || road.highway === 'primary') return 'trunk'
  if (road.highway === 'secondary' || road.highway === 'secondary_link' || road.highway === 'tertiary') return 'secondary'
  return 'local'
}

function ringArea(ring: readonly Point[]): number {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length]
    sum += a.x * b.z - b.x * a.z
  }
  return Math.abs(sum) * 0.5
}

function centroid(points: readonly Point[]): Point {
  let x = 0, z = 0
  for (const p of points) { x += p.x; z += p.z }
  const n = points.length || 1
  return { x: x / n, z: z / n }
}

function poiKindOf(tags: Readonly<Record<string, string | undefined>>): { kind: PoiKind; priority: number } | null {
  if (tags.amenity === 'fuel') return { kind: 'fuel', priority: 4 }
  if (tags.amenity === 'bus_station') return { kind: 'bus', priority: 4 }
  if (tags.highway === 'bus_stop') return { kind: 'bus', priority: tags.name ? 3 : 2 }
  if (tags.amenity === 'bank') return { kind: 'bank', priority: 3 }
  if (tags.amenity === 'atm') return { kind: 'bank', priority: 1 }
  if (tags.amenity === 'restaurant' || tags.amenity === 'cafe' || tags.amenity === 'fast_food') return { kind: 'food', priority: 3 }
  if (tags.shop === 'bakery' || tags.shop === 'dairy' || /coffee house/i.test(tags.name ?? '')) return { kind: 'food', priority: 3 }
  return null
}

function cleanName(tags: Readonly<Record<string, string | undefined>>): string {
  const raw = (tags['name:en'] ?? tags.name ?? '').trim()
  if (!raw) return ''
  // Normalize obvious lowercase OSM entries while preserving real names verbatim.
  if (raw === 'caltex milma booth') return 'Caltex Milma Booth'
  if (raw === 'taluk or caltex') return 'Taluk Bus Stop'
  if (raw === 'village office kannur1') return 'Village Office Kannur 1'
  return raw
}

function buildRoadLabels(roads: MapRoad[]): MapRoadLabel[] {
  const labels: MapRoadLabel[] = []
  // Group non-roundabout named roads by label so each arm gets one well-placed label.
  const groups = new Map<string, MapRoad[]>()
  for (const r of roads) {
    if (r.roundabout || !r.label) continue
    const list = groups.get(r.label)
    if (list) list.push(r)
    else groups.set(r.label, [r])
  }
  for (const [label, list] of groups) {
    // Pick the longest segment well outside the circle (35..125 m) so it sits cleanly on the arm.
    let best: { x: number; z: number; angle: number; score: number } | null = null
    for (const r of list) {
      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1], b = r.points[i]
        const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5
        const dist = Math.hypot(mx, mz)
        if (dist < 32 || dist > 125) continue
        const len = Math.hypot(b.x - a.x, b.z - a.z)
        const score = len * (1 - Math.abs(dist - 76) / 110)
        if (!best || score > best.score) {
          let angle = Math.atan2(b.z - a.z, b.x - a.x)
          if (angle > Math.PI / 2) angle -= Math.PI
          if (angle < -Math.PI / 2) angle += Math.PI
          best = { x: mx, z: mz, angle, score }
        }
      }
    }
    if (!best) continue
    const sample = list[0]
    labels.push({
      text: label,
      short: sample.ref || label,
      x: best.x,
      z: best.z,
      angle: best.angle,
      trunk: sample.kind === 'trunk',
    })
  }
  return labels
}

let cached: MapModel | null = null

export function loadMapModel(): MapModel {
  if (cached) return cached
  const osm = rawData as OsmData
  const parsed = parseMap(osm)
  const roads: MapRoad[] = parsed.roads.map(r => {
    const { name, ref, label } = roadLabelOf(r.tags, r.roundabout)
    return { id: r.id, points: r.points, width: r.width, kind: roadKindOf(r), roundabout: r.roundabout, name, ref, label }
  })
  const circle = roads.find(r => r.id === CIRCLE_ID)

  const buildings: MapBuilding[] = [
    ...parsed.buildings.map(b => ({ rings: b.rings, mapped: true, named: !!b.name, name: b.name })),
    ...INFILL.map(({ ring }) => ({ rings: [ring.map(([x, z]) => ({ x, z }))], mapped: false, named: false })),
  ]

  const greens: Point[][] = []
  const areas: MapArea[] = []
  const milma = { name: 'Milma', kind: 'food' as const, priority: 5, x: stalls[0].x, z: stalls[0].z }
  const rawPois: MapPoi[] = [{ ...milma, id: -1 }]
  const rawPlaces: MapPlace[] = [milma]

  for (const el of osm.elements) {
    const tags = el.tags
    if (!tags) continue
    if (tags.amenity === 'prison') continue // Intentionally excluded per project conventions.

    const green = GREEN_LEISURE.has(tags.leisure ?? '') || GREEN_LANDUSE.has(tags.landuse ?? '') || GREEN_NATURAL.has(tags.natural ?? '')
    const name = cleanName(tags)
    const poi = poiKindOf(tags)

    if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined) {
      const p = project({ lat: el.lat, lon: el.lon })
      if (Math.hypot(p.x, p.z) > MAX_RANGE) continue
      if (poi) {
        const poiName = name || tags.operator || (poi.kind === 'bus' ? 'Bus Stop' : '')
        if (poiName) rawPois.push({ id: el.id, kind: poi.kind, name: poiName, x: p.x, z: p.z, priority: poi.priority })
      }
      if (name && tags.place !== 'city' && tags.place !== 'neighbourhood' && tags.junction !== 'yes') {
        const priority = poi ? poi.priority + 1 : tags.tourism === 'artwork' ? 4 : tags.office ? 2 : 1
        rawPlaces.push({ name, x: p.x, z: p.z, priority, kind: poi?.kind })
      }
    } else if (el.type === 'way' && el.geometry && el.geometry.length >= 3) {
      const pts = el.geometry.map(project)
      const near = pts.some(p => Math.hypot(p.x, p.z) <= MAX_RANGE + 55)
      if (!near) continue
      const first = pts[0], last = pts[pts.length - 1]
      const closed = Math.hypot(first.x - last.x, first.z - last.z) < 0.05
      const ring = closed ? pts.slice(0, -1) : pts
      if (green && closed && ring.length >= 3) greens.push(ring)
      const c = centroid(ring)
      if (Math.hypot(c.x, c.z) > MAX_RANGE + 35) continue
      if (closed && ring.length >= 3 && name && !tags.highway) {
        const major = green || tags.amenity === 'bus_station' || tags.amenity === 'cinema' || tags.amenity === 'fuel'
          || tags.amenity === 'hospital' || tags.amenity === 'police' || tags.government === 'administrative'
          || /coffee house|caltex tower|pwd/i.test(name)
        areas.push({ name, ring, area: ringArea(ring), x: c.x, z: c.z, green, major })
      }
      if (poi && Math.hypot(c.x, c.z) <= MAX_RANGE) {
        rawPois.push({ id: el.id, kind: poi.kind, name: name || tags.operator || '', x: c.x, z: c.z, priority: poi.priority + 1 })
      }
    }
  }

  // Sort areas smallest-first so specific buildings (e.g. Indian Coffee House) match before larger compounds.
  areas.sort((a, b) => a.area - b.area)

  // Deduplicate POIs of the same category within 10 m so minimap badges never stack into a blob.
  rawPois.sort((a, b) => b.priority - a.priority)
  const pois: MapPoi[] = []
  for (const p of rawPois) {
    if (pois.some(other => other.kind === p.kind && Math.hypot(other.x - p.x, other.z - p.z) < 10)) continue
    pois.push(p)
  }

  // Merge point places with area centroids for lookup and big-map labels, keeping highest priority.
  const places: MapPlace[] = [...rawPlaces]
  for (const a of areas) {
    if (Math.hypot(a.x, a.z) > MAX_RANGE) continue
    if (!places.some(p => p.name.toLowerCase() === a.name.toLowerCase() && Math.hypot(p.x - a.x, p.z - a.z) < 25)) {
      places.push({ name: a.name, x: a.x, z: a.z, priority: a.major ? 5 : 2 })
    }
  }
  places.sort((a, b) => b.priority - a.priority)

  const trees = [
    { x: rainTree.x, z: rainTree.z, r: 5.2 },
    ...roadTrees.map(([x, z, size]) => ({ x, z, r: 3.4 * size })),
  ]

  cached = {
    roads,
    circle,
    buildings,
    greens,
    trees,
    crossings: parsed.crossings,
    pois,
    areas,
    places,
    roadLabels: buildRoadLabels(roads),
    island,
    drum,
  }
  return cached
}

const probePoint: Point = { x: 0, z: 0 }

/** Writes the OSM road name (empty if unnamed) and nearby place name for world (x, z) without allocating. */
export function locationAt(model: MapModel, x: number, z: number, out: { road: string; place: string }): void {
  probePoint.x = x
  probePoint.z = z
  if (onField(x, z)) { out.road = ''; out.place = 'Police Maidan'; return }
  const rOrigin = Math.hypot(x, z)

  // 1. Road lookup: strictly OSM names; roads without name/ref stay empty.
  let bestDist = Infinity
  let bestRoad: MapRoad | null = null
  let bestNamedDist = Infinity
  let bestNamed: MapRoad | null = null

  for (let i = 0; i < model.roads.length; i++) {
    const road = model.roads[i]
    const reach = road.width * 0.5 + 5.2
    for (let j = 1; j < road.points.length; j++) {
      const a = road.points[j - 1], b = road.points[j]
      const near = closestPoint(probePoint, a, b)
      const d = Math.hypot(near.x - x, near.z - z)
      if (d <= reach && d < bestDist) {
        bestDist = d
        bestRoad = road
      }
      if (road.label && d <= road.width * 0.5 + 3.8 && d < bestNamedDist) {
        bestNamedDist = d
        bestNamed = road
      }
    }
  }

  if (rOrigin >= 8.5 && rOrigin <= 22.8 && model.circle?.label) {
    out.road = model.circle.label
  } else if (bestRoad && bestRoad.label) {
    out.road = bestRoad.label
  } else if (bestNamed && bestNamedDist <= bestDist + 1.8) {
    out.road = bestNamed.label
  } else {
    out.road = ''
  }

  // 2. Place lookup: enclosing named OSM polygon -> Caltex Circle -> nearest named POI/place -> neighbourhood.
  for (let i = 0; i < model.areas.length; i++) {
    const a = model.areas[i]
    if (insideRing(probePoint, a.ring)) {
      out.place = a.name
      return
    }
  }
  if (rOrigin <= 24) {
    out.place = model.circle?.name || 'Caltex Circle (Gandhi Circle)'
    return
  }
  let nearestName = ''
  let nearestDist = 18
  for (let i = 0; i < model.places.length; i++) {
    const p = model.places[i]
    const d = Math.hypot(p.x - x, p.z - z)
    if (d < nearestDist) {
      nearestDist = d
      nearestName = p.name
    }
  }
  out.place = nearestName || 'Caltex, Kannur'
}
