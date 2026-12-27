# Brief 6: the finished corner (Sonnet)

**Goal.** The hero 20 m of the junction at final quality, matching `refs/target/circle-evening.jpg` and the real photo
`C:/Projects/average-sunday/refs/photos/c07.jpg`. Look at both, and at `c24.jpg` and `c18.jpg`, before you write anything. Read
`docs/CONVENTIONS.md`, `docs/LOOK.md` and `refs/OBSERVATIONS.md`. The contract is `src/core/types.ts`.

**Export** from `src/world/street/index.ts`:
`createStreet(ctx: Context): Promise<{ parts: Part[]; replacesBuildings: number[] }>`. Every piece is its own file, built in its own
space (front faces +Z, ground y = 0, metres), and placed by one table, `placements.ts`, so pieces can move after a photo match.

| File | Piece |
| --- | --- |
| `pillar.ts` | Raised round island: laterite wall 0.65 m high, radius 13 m, grass top with uneven tufts, black and white kerb ring; thick laterite drum about 2.6 m wide and 6 m tall with stepped cap; standing robed statue as a good silhouette about 2.4 m tall, sculpted from lathe and tube shapes |
| `cornerBuilding.ts` | The white corner building: ground floor of real ridged shutters set back 0.3 m between pillars, red shop band, first floor with strip windows in frames, ledge, parapet, blank black sign box on the chamfered corner, roof steel frame with two stacked hoardings and lamps on arms, pipes, meter boxes, sagging cables, AC units |
| `teaStall.ts` | Small lit stall at its foot: blue tarp, counter, steel vessels, glasses, two warm bulbs, bench |
| `tree.ts` | Rain tree with ez-tree: short thick trunk, wide flat crown, heavy arms, under 8,000 triangles, alpha-cut leaves that sway slightly |
| `poles.ts` | Yellow signal pole with long arm; leaning blue and white electric poles; wires with different sag |
| `vehicles.ts` | Parked scooters in a tight row; one black and yellow autorickshaw with real proportions, rounded body, open sides, seats, lamps, wheels |
| `details.ts` | Leaf litter, broken pavers, gutter lines, stickers and posters without words, crows, dustbin, plants by the wall |

**Quality rules**
- Bevel edges the camera gets within 5 m of. Nothing is a bare box. No two repeats look the same: seeded size, tilt, tint.
- Only `ctx.look.surface(name)` and `ctx.look.sign(draw, w, h)` for materials. Vertical walls and flat ground need no texture
  coordinates. Round things (pillar, trunk, poles) need UVs in metres. Vertex colour `color` darkens or tints a surface: use it for grime
  under ledges, at wall bases and below pipes.
- Merge geometry by material inside each piece. Repeated items use `InstancedMesh`. Whole corner under 150,000 triangles, 60 draw calls.
- Invented shop names in English only, for example "Sunday Stores". No Malayalam text yet, no real brands.
- Colliders for everything solid.

**Placement, first guess:** pillar and island at the origin. Corner building replaces the shell of way 532550301, its chamfered corner at about
x = -3, z = 38, facing the circle to the north, one side along the southwest road and one along the south road. `src/world/map` gives exact walls.

**Pass:** `npx tsc --noEmit`, and `node tools/street/check.mjs`, which you write: runs each builder with stand-in materials, no browser,
and prints triangles, draw calls, size in metres and any NaN per piece. Real proportions must match the photo.
**Do not touch** anything outside `src/world/street/` and `tools/street/`. No browser: another builder is using the graphics chip. No new packages, no commits, no subagents.
**Final message, under 25 lines:** the check table, what you are least happy with, anything the light and material owner must know.
