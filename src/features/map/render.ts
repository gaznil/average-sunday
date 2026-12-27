// Draws the entire Caltex map onto one static canvas once per pixel ratio; runtime only applies CSS transforms.
import type { Point } from '../../world/map/parse.ts'
import type { MapModel, MapRoad } from './data.ts'

/** World half-extent covered by the map canvas, metres (-170..+170 covers the full 150 m build radius). */
export const MAP_EXTENT = 170
/** Logical CSS pixel size of the single map canvas. */
export const MAP_CSS = 680
/** Logical CSS pixels per world metre (exact constant used for CSS transforms and accuracy checks). */
export const PX_PER_M = MAP_CSS / (MAP_EXTENT * 2) // 2.0 px/m

export function worldToCanvasX(x: number): number { return MAP_CSS * 0.5 + x * PX_PER_M }
export function worldToCanvasY(z: number): number { return MAP_CSS * 0.5 + z * PX_PER_M }

function traceRing(g: CanvasRenderingContext2D, ring: readonly Point[]): void {
  if (ring.length < 3) return
  g.moveTo(worldToCanvasX(ring[0].x), worldToCanvasY(ring[0].z))
  for (let i = 1; i < ring.length; i++) g.lineTo(worldToCanvasX(ring[i].x), worldToCanvasY(ring[i].z))
  g.closePath()
}

function strokeRoad(g: CanvasRenderingContext2D, road: MapRoad, widthPx: number, color: string, dash?: number[]): void {
  if (road.points.length < 2) return
  g.beginPath()
  g.moveTo(worldToCanvasX(road.points[0].x), worldToCanvasY(road.points[0].z))
  for (let i = 1; i < road.points.length; i++) g.lineTo(worldToCanvasX(road.points[i].x), worldToCanvasY(road.points[i].z))
  g.lineWidth = widthPx
  g.strokeStyle = color
  g.setLineDash(dash ?? [])
  g.stroke()
}

export function drawStaticMap(canvas: HTMLCanvasElement, model: MapModel, dpr: number): void {
  const scale = Math.min(2, Math.max(1, dpr))
  const size = Math.round(MAP_CSS * scale)
  canvas.width = size
  canvas.height = size
  canvas.style.width = `${MAP_CSS}px`
  canvas.style.height = `${MAP_CSS}px`

  const g = canvas.getContext('2d')
  if (!g) return
  g.setTransform(scale, 0, 0, scale, 0, 0)
  g.lineCap = 'round'
  g.lineJoin = 'round'

  const cx = MAP_CSS * 0.5, cy = MAP_CSS * 0.5

  // 1. Warm charcoal-earth base matching the game's evening UI palette (#14110e).
  g.fillStyle = '#181410'
  g.fillRect(0, 0, MAP_CSS, MAP_CSS)

  // Subtle radial glow centered at Caltex Circle + playable 150 m boundary ring.
  const glow = g.createRadialGradient(cx, cy, 12, cx, cy, 158 * PX_PER_M)
  glow.addColorStop(0, '#221c16')
  glow.addColorStop(0.72, '#181410')
  glow.addColorStop(1, '#120f0c')
  g.fillStyle = glow
  g.fillRect(0, 0, MAP_CSS, MAP_CSS)

  // Subtle 50 m distance guide rings for spatial clarity.
  g.strokeStyle = 'rgba(255, 255, 255, 0.035)'
  g.lineWidth = 1
  for (const r of [50, 100, 150]) {
    g.beginPath()
    g.arc(cx, cy, r * PX_PER_M, 0, Math.PI * 2)
    g.stroke()
  }

  // 2. Green spaces: Police Ground, Children's Park, mapped parks.
  g.fillStyle = '#1d3321'
  g.strokeStyle = '#2b4a30'
  g.lineWidth = 1.2
  for (const ring of model.greens) {
    g.beginPath()
    traceRing(g, ring)
    g.fill()
    g.stroke()
  }

  // 3. Soft canopy dots for the big rain tree and street trees.
  g.fillStyle = 'rgba(42, 74, 46, 0.58)'
  for (const tree of model.trees) {
    g.beginPath()
    g.arc(worldToCanvasX(tree.x), worldToCanvasY(tree.z), tree.r * PX_PER_M, 0, Math.PI * 2)
    g.fill()
  }

  // 4. Buildings: subtle drop shadow, infill softer, mapped crisper, landmarks warmest.
  g.save()
  g.translate(1.2, 1.8)
  g.fillStyle = 'rgba(8, 6, 4, 0.55)'
  for (const b of model.buildings) {
    g.beginPath()
    for (const ring of b.rings) traceRing(g, ring)
    g.fill('evenodd')
  }
  g.restore()

  for (const b of model.buildings) {
    g.beginPath()
    for (const ring of b.rings) traceRing(g, ring)
    if (b.named) {
      g.fillStyle = '#3a3026'
      g.strokeStyle = '#6c5844'
      g.lineWidth = 1.1
    } else if (b.mapped) {
      g.fillStyle = '#2d261f'
      g.strokeStyle = '#4b3f33'
      g.lineWidth = 0.85
    } else {
      g.fillStyle = '#241e19'
      g.strokeStyle = '#362e26'
      g.lineWidth = 0.7
    }
    g.fill('evenodd')
    g.stroke()
  }

  // 5. Roads: dark casings first, then asphalt fills ordered local -> secondary -> trunk (NH 66).
  const order = { path: 0, local: 1, secondary: 2, trunk: 3 } as const
  const sorted = model.roads.slice().sort((a, b) => order[a.kind] - order[b.kind])

  for (const road of sorted) {
    const w = Math.max(2.6, road.width * PX_PER_M)
    strokeRoad(g, road, w + 2.8, '#0e0b09')
  }

  const fills = { path: '#2b2621', local: '#352f29', secondary: '#433c35', trunk: '#53493e' } as const
  for (const road of sorted) {
    const w = Math.max(2.2, road.width * PX_PER_M)
    strokeRoad(g, road, w, fills[road.kind])
  }

  // Warm NH 66 highway accent along trunk roads (the game's mango tone, subtle and refined).
  for (const road of sorted) {
    if (road.kind !== 'trunk') continue
    if (road.roundabout) {
      strokeRoad(g, road, Math.max(1.2, road.width * PX_PER_M * 0.14), 'rgba(255, 176, 46, 0.32)', [4, 4])
    } else {
      strokeRoad(g, road, 1.3, 'rgba(255, 176, 46, 0.42)', [6, 5])
    }
  }
  g.setLineDash([])

  // 6. Central island of Caltex Circle: kerb ring, laterite wall, green lawn, AKG statue pillar.
  const { kerbOut, wall } = model.island
  // Black-and-white kerb ring
  g.beginPath()
  g.arc(cx, cy, kerbOut * PX_PER_M, 0, Math.PI * 2)
  g.fillStyle = '#5a5045'
  g.fill()
  g.strokeStyle = 'rgba(255, 255, 255, 0.35)'
  g.lineWidth = 1.2
  g.setLineDash([3, 3])
  g.stroke()
  g.setLineDash([])

  // Laterite wall & green grass inside
  g.beginPath()
  g.arc(cx, cy, wall * PX_PER_M, 0, Math.PI * 2)
  g.fillStyle = '#254229'
  g.fill()
  g.strokeStyle = '#7e4832'
  g.lineWidth = 2.2
  g.stroke()

  // AKG statue drum at its real off-centre spot (-3.5, -1)
  g.beginPath()
  g.arc(worldToCanvasX(model.drum.x), worldToCanvasY(model.drum.z), 2.1 * PX_PER_M, 0, Math.PI * 2)
  g.fillStyle = '#ffb02e'
  g.fill()
  g.strokeStyle = '#14110e'
  g.lineWidth = 1.2
  g.stroke()

  // 7. Subtle crossing markers from OSM.
  g.fillStyle = 'rgba(255, 255, 255, 0.35)'
  for (const pt of model.crossings) {
    const px = worldToCanvasX(pt.x), py = worldToCanvasY(pt.z)
    g.fillRect(px - 2.5, py - 1.2, 5, 2.4)
  }
}
