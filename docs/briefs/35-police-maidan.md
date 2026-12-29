# Brief 35: Christmas on the Police Maidan

Order: the owner's twenty-fifth message, "as prior, Christmas season is ending". Facts and sources: [FESTIVALS.md](../FESTIVALS.md) (the Maidan's near edge lies about 160 m west of the circle, about 330 m across; the party and the tree are ours, never told as real events).

## In portions, each playable by itself
1. **The tree, seen from Caltex and visited.** The road west to the ground, the gate, the near third of the ground as laterite and worn grass, the 36 m rain tree with lights and paper stars, a ring of people, sound of the crowd. Reached on foot and by scooter; an entry on the map.
2. **Stalls round it:** tea, candy floss, balloons, cribs, a stage with the carol band as guest.
3. **The places on the way and beside it,** from own or openly licensed photos, one after the other, as Caltex was done.
4. After the season the ground stays: evening walk, football, May carnival with the giant wheel.

## Portion 1: the nine questions of the blueprint
1. **On foot, riding, seated:** walked and driven like the town; the ground is one more floor. Riding along works too. Nobody sits there yet. Rooms: none.
2. **Alone and online:** nothing is sent; tree, people and lights are the same for all, worked out on each device. A friend sees one walk there because the server now allows places on the way and on the ground (`world/maidan/area.ts`, read by both; server and game go live together). The far crowd is a picture and cannot be hit, robbed or talked to.
3. **Keys:** none new.
4. **Screens:** none new. The map shows the way, the ground and the tree to the left of the town.
5. **Saved:** nothing. An older save is read as before.
6. **Hours:** evening is its time: strings, stars and phones shine, and it gets darker with every step west (to review with the owner). Sunny, overcast and rain: strings hang dark. Morning, noon and night come with the town's clock (D13).
7. **Cost:** 11 draws, 57,526 triangles; fetched only within 372 m of the tree or when somebody looks that way, and the tree itself is drawn from 345 m.
8. **Health 0, purse 0, line breaks:** nothing here costs or hurts. Without a line one is alone there, as in town.
9. **Made fun of:** nobody. The far people are eight of our street people, drawn from all sides, of all ages and faiths at one tree. The tree is ours and imagined; no sign says otherwise.

Where things lie, by the numbers of brief 37: gate (-414,-95), tree (-399,12), field about 184 x 177 m. All of them are constants in `src/world/maidan/area.ts` (`GATE`, `TREE`, `EARTH`); game, map and server read the same ones.

## Rules
- Lights are one drawing (points that glow, swinging with the branches), not thousands of lamps; the tree's glow on the ground is one picture. At most 60,000 triangles and 12 draw calls for portion 1, nothing of it loaded before somebody comes within 120 m or looks that way from the crossing.
- Evening and night are its hours; by day the lights hang dark in the tree. Until the town has a clock (D13) the light chosen on the start screen counts.
- Nine questions of the blueprint first; `ride1`, memory and the frame time stay within section 6.

## Done when
Ridden there from Caltex without a stop, pictures by evening and night beside photos of real lit rain trees, the walk round the tree, two players see each other there, all checks pass.

## How the real place looks (owner's recordings, 29 December 2026)
The place is real, only the tree is our idea. Looked at, never copied: no picture, lettering or face from the recordings goes into the repo. The full list, picture by picture, with places in metres, is [brief 37](37-maidan-place.md), written by the agent who looked through all of them.

First reading by the lead:
- **The way:** from the Caltex circle north past the Civil Station and the Taluk office, then west along the two-lane road with a narrow planted divider. Everywhere black and white kerbs, white steel railings with black posts, red and yellow paving, laterite walls with brick pillars, big old rain trees hanging over the road, old-fashioned black lamp posts.
- **Along the south side of that road:** the children's park, the traffic police, a fenced green **turf pitch**, and only then the Maidan.
- **The Maidan:** a **plain, wide, bare ground of red earth**, no grass, no track. A wide opening in a low wall between two square pillars, steel gate leaves standing open, a heap of gravel and steel railings on the footpath in front. Inside: rows of parked cars, lamp posts with four to six floodlights, far trees all round. When a fair is on: banners along the wall, a rope of hanging lights, a green roof and white tents at the far end.
- **Opposite:** shops with flats above, a junction where the road to the north leaves.
- **Size:** the map outline "Police Ground" is 332 x 322 m (7.6 hectares) but holds more than the bare ground (turf, park, buildings). The bare part is measured separately in brief 37.

**Wrong and thrown away:** worn grass with wheel tracks (our first plan), and the renovated parade ground with track and red arch (pictures found online, another place).

## State
**29 December 2026, branch `n-maidan`, `n-dress` joined into it, not live.** Portion 1 stands at the corrected place: the two-lane way from Caltex, past the gate to its closed end near x -455, plain red earth, the lit tree (24,499 bulbs in strings and more in the leaves, stars, bells, a star on top), the crowd round it (eight kinds of people, flat pictures), the way on the map, and server bounds that allow it.

| Check | Result |
|---|---|
| `tools/maidan-ride.mjs` | pass: no gap in the walls, tree reached on foot; by scooter there, round the tree and back to the edge of town (95 m from the circle), 0 stops, 0 jumps, up to 44 km/h |
| `tools/maidan-look.mjs evening` | 15 views looked at, good; 11 draws, 57,526 triangles, ready in 1.3 s. Sunny, rain and phone were last looked at 12 m further east, at the first measured place |
| types, map, street, buildings, people | pass (run types and people alone when memory is short: side by side they died without memory) |
| `tools/traffic/check.mjs` | **FAILS** with the longer routes: "front contact with rider 1", one contact in 20 runs of ten minutes. The old routes pass it with its own seeds, but fail with 40 fresh ones, so it was near its limit before |
| `tools/online/check.mjs` | ONLINE_RESULT |
| not run | `playtest.mjs ride1`, map-view, arrival, memory and frame rate after the change, a real phone |

**Rough:** the tree cannot be seen from the junction (houses and palms hide it), the way before the gate is very dark in the evening, the far treeline looks jagged, there is no night yet.

**Exact next step:**
1. In `.worktrees/street`: make `node tools/traffic/check.mjs` pass (longer routes in `src/world/traffic/routes.ts`).
2. Run one after another: `node tools/check-all.mjs online`, `node tools/playtest.mjs ride1`, the map-view and arrival checks, `node tools/memory.mjs time=evening` (before: 797 MB at most, 60 MB downloaded) and `node tools/maidan-speed.mjs` with and without `off=maidan` (before, junction on High in the evening: 44 frames a second).
3. Then the sides of the road, walls, gate and marks on the ground from brief 37, in the lists `SOUTH_SIDE`, `NORTH_SIDE` and `BOUNDS` of `src/features/maidan/place.ts`.
4. Game and server must go live together: an old server does not let anybody walk out there.
