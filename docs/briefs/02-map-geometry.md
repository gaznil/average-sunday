# Brief 2: real map into geometry (Sol)

**Goal.** Turn `data/osm-caltex.json` into the real Caltex junction: roads, circle, footpaths, building shells. Read
`docs/CONVENTIONS.md` and `refs/OBSERVATIONS.md` first. Photos are in `../../refs/photos` (`c04.jpg` from above, `c07.jpg` today,
`c24.jpg` kerb and wall).

**Build**, in `src/world/map/` and `src/world/buildings/`:
1. `parse.ts`: pure functions, OSM JSON to typed data in metres, using the conversion in CONVENTIONS. No three.js import.
2. `roads.ts`: road surfaces with width from lanes (3.5 m each, sensible defaults per type), joined cleanly at junctions with no
   overlapping flicker or holes; the round island; traffic islands where one-way roads split; raised kerbs; footpaths. Return
   geometries grouped by surface: asphalt, kerb, footpath, soil, marking. Texture coordinates in metres.
3. `shells.ts`: every building outline within 150 m as a closed shell with real corner directions. Height: `building:levels` x
   3.4 m, otherwise a seeded choice of 1 to 3 floors by footprint size. Each wall is its own record
   `{ buildingId, a, b, height, outwardNormal, facesRoad, distanceToRoad }`, so shop fronts can be attached later.
4. `index.ts`: `buildMap(data)` returning plain typed arrays plus `toBufferGeometry` helpers that take the THREE namespace as an
   argument, so any engine can use them.
5. `tools/map/preview.mjs`: draws a top view as SVG to `captures/map/top.svg`: roads, islands, shells, north arrow, 50 m scale,
   building ids and names. No browser needed.
6. `tools/map/check.mjs`: run with `node`. Checks: circle centre within 0.5 m of the origin; no NaN; all road triangles face up;
   no building overlapping the road surface by more than 1 m2 (list the ones that do); shells closed; total triangles.

Buildings that the map lacks but the photos show go in a list in your final message, with your best position guess. Do not
invent them in code.

**Pass:** `npx tsc --noEmit` and `node tools/map/check.mjs` both succeed. Node 24 runs `.ts` files directly.
**Do not touch** anything outside `src/world/map/`, `src/world/buildings/`, `tools/map/`. No commits, no new packages, no browser.

**Final message, under 25 lines:** check output, overlaps, missing buildings, doubts about the map compared with the photos.
