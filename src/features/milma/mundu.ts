// The mundus are draped once in Blender (tools/cloth) and only loaded here.
import * as T from 'three/webgpu'
import shapes from './mundu.json' with {type: 'json'}
import type {Cloth, Dye} from './pose'

export type Detail = 'near' | 'far'
/** Positions are steps of this many metres from the pelvis, for a man at scale 1 facing +Z. */
export const STEP = .0001

const palette: Record<Dye, readonly [cloth: string, border: string]> = {
  white: ['#d9d5c6', '#5b6340'], cream: ['#d3c29c', '#80561f'], blue: ['#2c415c', '#93a3aa'], maroon: ['#5e2431', '#b08a72'],
}
const bytes = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0))

/**
 * One draped cloth as a grid: rows run from waist to hem, columns round the man from the covered end to the free edge.
 * The turned hem, the roll at the waist and the woven border are added here, so they cost no bytes.
 */
export function mundu(name: Cloth, detail: Detail, dye: Dye) {
  const shape = shapes[name], grid = shape[detail]
  const {cols, rows} = grid
  const raw = bytes(grid.p), shade = bytes(grid.s)
  const steps = new Int16Array(raw.buffer, 0, raw.length / 2)
  const n = cols + 1
  const points = Array.from({length: n * (rows + 1)}, (_, i) =>
    new T.Vector3(steps[i * 3], steps[i * 3 + 1], steps[i * 3 + 2]).multiplyScalar(STEP))
  const [cloth, border] = palette[dye].map(c => new T.Color(c))
  const position: number[] = [], colour: number[] = [], index: number[] = []
  function strip(from: number, ends: (j: number) => {p: T.Vector3; c: T.Color; light: number}[]) {
    const start = position.length / 3
    let lanes = 0
    for (let j = from; j <= cols; j++) {
      const column = ends(j)
      lanes = column.length
      for (const {p, c, light} of column) {
        position.push(p.x, p.y, p.z)
        colour.push(c.r * light, c.g * light, c.b * light)
      }
    }
    for (let j = 0; j < cols - from; j++) for (let r = 0; r < lanes - 1; r++) {
      const a = start + j * lanes + r, b = a + lanes
      index.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  const at = (row: number, j: number) => points[row * n + j]
  const light = (row: number, j: number) => shade[row * n + j] / 255
  // Sideways from the man's axis, to lift a fold of cloth off the layer below.
  const out = (p: T.Vector3, by: number) => new T.Vector3(p.x, 0, p.z).setLength(by).add(p)
  strip(0, j => Array.from({length: rows + 1}, (_, row) => ({p: at(row, j), c: cloth, light: light(row, j)})))
  // The hem, turned under.
  strip(0, j => {
    const low = at(rows, j)
    return [{p: low, c: cloth, light: light(rows, j) * .8},
      {p: out(low.clone().lerp(at(rows - 1, j), .16), -.004), c: cloth, light: light(rows, j) * .6}]
  })
  // Rolled over at the waist.
  strip(0, j => {
    const top = at(0, j), lip = out(top.clone().setY(top.y + .012), .009)
    const under = out(top.clone().lerp(at(1, j), .65), .007)
    return [{p: top, c: cloth, light: .72}, {p: lip, c: cloth, light: 1}, {p: under, c: cloth, light: .8}]
  })
  if (detail === 'near') {
    // The woven border along the hem.
    strip(0, j => [.55, .12].map(up => ({p: out(at(rows, j).clone().lerp(at(rows - 1, j), up), .0025), c: border, light: light(rows, j)})))
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(index)
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('colour', new T.Float32BufferAttribute(colour, 3))
  geometry.computeVertexNormals()
  return {geometry, pelvis: shape.pelvis}
}
