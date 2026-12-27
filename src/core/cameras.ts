type Point = [number, number, number]
/** Eye, target, and the lens as a vertical angle in degrees (50 if left out). */
export const spots: Record<string, [Point, Point, number?]> = {
  // Solved from the photo: pillar 14 m away and 26 degrees left of centre, island edge 9 degrees left.
  'circle-2022': [[-7,1.6,-15],[-17.4,9.3,34],38.5],
  overview: [[46,68,-55],[0,0,0]],
  'akg-garden': [[17,1.6,5],[0,2,0]],
  'office-wall': [[-11,1.6,-38],[-20,1.5,-17]],
  'tree-road': [[-14,1.6,26],[-28,3,46]],
}
