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
  // Bake at least 1.5x (up to 2x) so the large M map stays crisp even on 1x screens, while CSS size stays MAP_CSS.
  const scale = Math.min(2, Math.max(1.5, dpr))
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

  // 1. Dark green-black ground with subtle radial warmth near Caltex Circle.
  g.fillStyle = '#131c15'
  g.fillRect(0, 0, MAP_CSS, MAP_CSS)

  const glow = g.createRadialGradient(cx, cy, 14, cx, cy, 162 * PX_PER_M)
  glow.addColorStop(0, '#1a261d')
  glow.addColorStop(0.7, '#141e17')
  glow.addColorStop(1, '#0f1711')
  g.fillStyle = glow
  g.fillRect(0, 0, MAP_CSS, MAP_CSS)

  // Subtle 50 m distance guide rings for spatial clarity.
  g.strokeStyle = 'rgba(255, 255, 255, 0.045)'
  g.lineWidth = 1
  for (const r of [50, 100, 150]) {
    g.beginPath()
    g.arc(cx, cy, r * PX_PER_M, 0, Math.PI * 2)
    g.stroke()
  }

  // 2. Green spaces: Police Ground, Children's Park, mapped parks.
  g.fillStyle = '#1e3824'
  g.strokeStyle = '#2d5236'
  g.lineWidth = 1.1
  for (const ring of model.greens) {
    g.beginPath()
    traceRing(g, ring)
    g.fill()
    g.stroke()
  }

  // 3. Soft canopy dots for the big rain tree and street trees.
  g.fillStyle = 'rgba(46, 90, 54, 0.48)'
  for (const tree of model.trees) {
    g.beginPath()
    g.arc(worldToCanvasX(tree.x), worldToCanvasY(tree.z), tree.r * PX_PER_M, 0, Math.PI * 2)
    g.fill()
  }

  // 4. Buildings: a soft, crisp step above the dark green-black ground.
  g.save()
  g.translate(1.2, 1.8)
  g.fillStyle = 'rgba(5, 10, 6, 0.5)'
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
      g.fillStyle = '#334037'
      g.strokeStyle = '#53675a'
      g.lineWidth = 1.05
    } else if (b.mapped) {
      g.fillStyle = '#29352d'
      g.strokeStyle = '#405146'
      g.lineWidth = 0.9
    } else {
      g.fillStyle = '#212c24'
      g.strokeStyle = '#314036'
      g.lineWidth = 0.75
    }
    g.fill('evenodd')
    g.stroke()
  }

  // 5. Roads: outer dark gutter, crisp kerb outline, then warm light-grey roads & mango main road (NH 66).
  const order = { path: 0, local: 1, secondary: 2, trunk: 3 } as const
  const sorted = model.roads.slice().sort((a, b) => order[a.kind] - order[b.kind])

  // Pass 5a: dark outer separation so roads pop cleanly off adjacent buildings.
  for (const road of sorted) {
    const w = Math.max(2.6, road.width * PX_PER_M)
    strokeRoad(g, road, w + 3.8, '#0a100c')
  }

  // Pass 5b: crisp kerb outline framing the whole road network seamlessly at junctions.
  const kerbs = { path: '#6f6c65', local: '#c4beb3', secondary: '#d8d2c7', trunk: '#ffd994' } as const
  for (const road of sorted) {
    const w = Math.max(2.6, road.width * PX_PER_M)
    strokeRoad(g, road, w + 1.8, kerbs[road.kind])
  }

  // Pass 5c: road fills clearly lighter than ground (warm light grey; main road in mango).
  const fills = { path: '#625f58', local: '#8b867d', secondary: '#a59f94', trunk: '#e89b24' } as const
  for (const road of sorted) {
    const w = Math.max(2.0, road.width * PX_PER_M)
    strokeRoad(g, road, w, fills[road.kind])
  }

  // Subtle warm-white centre markings on NH 66 trunk roads & circle.
  for (const road of sorted) {
    if (road.kind !== 'trunk') continue
    if (road.roundabout) {
      strokeRoad(g, road, 1.2, 'rgba(255, 249, 235, 0.45)', [4, 4])
    } else {
      strokeRoad(g, road, 1.3, 'rgba(255, 249, 235, 0.52)', [6, 5])
    }
  }
  g.setLineDash([])

  // 6. Central island of Caltex Circle: black-and-white kerb ring, laterite wall, green lawn, AKG statue drum.
  const { kerbOut, wall } = model.island
  g.beginPath()
  g.arc(cx, cy, kerbOut * PX_PER_M, 0, Math.PI * 2)
  g.fillStyle = '#ddd6ca'
  g.fill()
  g.strokeStyle = '#181e19'
  g.lineWidth = 1.6
  g.setLineDash([3.2, 3.2])
  g.stroke()
  g.setLineDash([])

  // Laterite wall & green grass inside
  g.beginPath()
  g.arc(cx, cy, wall * PX_PER_M, 0, Math.PI * 2)
  g.fillStyle = '#27522f'
  g.fill()
  g.strokeStyle = '#9c563a'
  g.lineWidth = 2.4
  g.stroke()

  // AKG statue drum at its real off-centre spot (-3.5, -1)
  g.beginPath()
  g.arc(worldToCanvasX(model.drum.x), worldToCanvasY(model.drum.z), 2.1 * PX_PER_M, 0, Math.PI * 2)
  g.fillStyle = '#f2ece0'
  g.fill()
  g.strokeStyle = '#14110e'
  g.lineWidth = 1.3
  g.stroke()

  // 7. Crisp crossing markers from OSM.
  g.fillStyle = 'rgba(255, 255, 255, 0.65)'
  for (const pt of model.crossings) {
    const px = worldToCanvasX(pt.x), py = worldToCanvasY(pt.z)
    g.fillRect(px - 2.6, py - 1.2, 5.2, 2.4)
  }
}
