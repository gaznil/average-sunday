// The way west to the Police Maidan, joined to the left edge of the drawn map. A small picture of its own: the map's one canvas ends at 170 m.
import rawData from '../../../data/osm-caltex.json' with { type: 'json' }
import { HORIZON, isPath, parseMap, type OsmData } from '../../world/map/parse.ts'
import { FIELD, GATE, ROAD_END, TREE } from '../../world/maidan/area.ts'
import { MAP_EXTENT, PX_PER_M, worldToCanvasX, worldToCanvasY } from './render.ts'

/** How far west and east of the middle the big map can be pushed, metres. */
export const WEST = -350, EAST = 145

export function createWest(): { picture: HTMLImageElement; label: HTMLSpanElement } {
  const x0 = -400, z0 = -MAP_EXTENT, wide = (-MAP_EXTENT - x0) * PX_PER_M, high = 2 * MAP_EXTENT * PX_PER_M
  const X = (x: number) => ((x - x0) * PX_PER_M).toFixed(1), Y = (z: number) => ((z - z0) * PX_PER_M).toFixed(1)
  const roads = parseMap(rawData as OsmData, HORIZON).roads.filter(r => !isPath(r) && r.points.some(p => p.x < -150 && p.x > x0 && Math.abs(p.z) < MAP_EXTENT))
  const line = (width: number, colour: string) => roads.map(r => `<path d="M${r.points.map(p => `${X(p.x)} ${Y(p.z)}`).join('L')}" stroke="${colour}" stroke-width="${Math.max(2.6, r.width * PX_PER_M) + width}"/>`).join('')
  const gate = `M${X(GATE.x)} ${Y(-115)}L${X(GATE.x)} ${Y(GATE.z + 6)}`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}" viewBox="0 0 ${wide} ${high}">
<defs><radialGradient id="g"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".85"/><stop offset=".3" stop-color="#9ec3d8" stop-opacity=".4"/><stop offset="1" stop-color="#9ec3d8" stop-opacity="0"/></radialGradient>
<linearGradient id="f"><stop offset="0" stop-color="#0f1711" stop-opacity="0"/><stop offset=".12" stop-color="#0f1711"/></linearGradient></defs>
<rect width="${wide}" height="${high}" fill="url(#f)"/>
<rect x="${X(FIELD.west)}" y="${Y(FIELD.north)}" width="${((FIELD.east - FIELD.west) * PX_PER_M).toFixed(1)}" height="${((FIELD.south - FIELD.north) * PX_PER_M).toFixed(1)}" rx="4" fill="#1e3824" stroke="#2d5236" stroke-width="1.4"/>
<g fill="none" stroke-linejoin="round" stroke-linecap="round">${line(3.8, '#0a100c')}${line(1.8, '#d8d2c7')}<path d="${gate}" stroke="#d8d2c7" stroke-width="13"/>${line(0, '#a59f94')}<path d="${gate}" stroke="#a59f94" stroke-width="11"/></g>
<path d="M${X(ROAD_END)} ${Y(-107)}L${X(ROAD_END)} ${Y(-124)}" stroke="#ffb02e" stroke-width="3"/>
<circle cx="${X(TREE.x)}" cy="${Y(TREE.z)}" r="${TREE.reach * PX_PER_M}" fill="url(#g)"/><circle cx="${X(TREE.x)}" cy="${Y(TREE.z)}" r="5" fill="#ffe2a0"/></svg>`
  const picture = document.createElement('img')
  picture.id = 'map-west'
  picture.alt = ''
  picture.draggable = false
  picture.src = 'data:image/svg+xml,' + encodeURIComponent(svg)
  Object.assign(picture.style, { position: 'absolute', left: `${worldToCanvasX(x0)}px`, top: `${worldToCanvasY(z0)}px`, width: `${wide}px`, height: `${high}px`, maxWidth: 'none', pointerEvents: 'none' })
  const label = document.createElement('span')
  label.className = 'map-lbl major'
  label.style.left = `${worldToCanvasX(TREE.x)}px`
  label.style.top = `${worldToCanvasY(TREE.z + 24)}px`
  label.textContent = 'Police Maidan'
  return { picture, label }
}
