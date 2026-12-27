# Brief 09: the rest of the street (Sonnet)

**Goal.** Today, outside the finished corner, the junction is bare brown ground. Fill it until every direction from the circle looks like
`refs/OBSERVATIONS.md` and the photos. Read `docs/CONVENTIONS.md`, then `src/world/street/` (yours to extend) and `kit.ts`.
Photos in `C:/Projects/average-sunday/refs/photos/`: `c07` main match, `c04` from above, `c24`, `c23`, `c21` wall and kerb, `c17`, `c18` tree and
footpath, `c12` laterite wall with pierced top, `c16`, `c20` traffic, `c09`, `c10` palms, `c19` bus stop.

**Build**, new files in `src/world/street/`, added to `createStreet`'s parts, all positions in `placements.ts`, most important first:
1. **Ground.** Nothing may be plain brown to the horizon. Red paving or worn concrete in front of buildings beside the roads, packed soil
   with grass patches and litter in the plots, following the real road edges from `buildMap` (never covering asphalt or kerb).
2. **Compound walls** about 2 m high along the government office side (west and northwest) with painted panels: colour blocks and brush
   shapes, no readable words; black algae on top; and a low laterite wall with a pierced top on one more side. Gates and gaps.
3. **Trees.** Reuse the rain tree as instances (two or three variants by scale, turn and tint) along the footpaths, 8 to 12 of them; 10 to 16
   coconut palms behind walls and buildings (a new light model, curved trunk, drooping fronds, under 1,200 triangles); bushes along walls.
   A far belt of simple treetops hides the empty horizon in every direction.
4. **Vehicles, parked or waiting:** a blue private bus (10.5 m, windows, door, rounded front), 5 or 6 small cars of two shapes (white, silver, dark red),
   3 more autorickshaws at a stand, a yellow small goods carrier, more scooters in rows. Reuse and share geometry by instancing.
   Keep the ring lane (radius 11 to 24 m from the origin) free, and every footpath walkable.
5. **Street furniture:** bus stop shelter with a bench, 8 to 10 more leaning electric poles with sagging wires along the four roads, 2 more signal
   poles, street lamps, a roadside sign board as in `c24`, railings, concrete dividers, 2 small wayside stalls (closed or simple).

**Limits.** Your additions: at most 130,000 triangles and 45 draw calls. Merge by material, instance what repeats. Every prop on the ground gets a `contact()` patch.
Colliders for solids. Do not change `statue.ts`, `pillar.ts`, `cornerBuilding.ts`, `teaStall.ts`. No new surfaces, packages, brands or Malayalam.

**Look at your own work.** `npx vite --port 5191 --strictPort --host 127.0.0.1` in the background, then
`PORT=5191 node tools/look-shot.mjs road,west,north,east,top "rain=1"` (free views: `10_1.6_20_0_4_60`). Then open the pictures in
`captures/look/` and compare them with the photos. At least two rounds. Stop your vite at the end.

**Pass:** `npx tsc --noEmit` and `node tools/street/check.mjs` (extend it, and raise its limits only by the amounts above).
**Do not touch** anything outside `src/world/street/` and `tools/street/`. Commit your work on your own branch in small steps; never push or merge.
**Final message, under 20 lines:** the check table, what you built, what you are least happy with.
