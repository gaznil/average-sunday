# Conventions (Gate 0)

Set 27 December 2026. Every builder follows this. Change it here first, then in code.

## Space
- 1 unit = 1 metre. Y is up, ground is y = 0.
- **+X is east, +Z is south, so north is -Z.** Heading 0 degrees = looking north, 90 = east.
- Origin (0, 0, 0) = centre of the circle: latitude **11.876098**, longitude **75.3735451** (middle of OpenStreetMap way 26475380).
- `x = (lon - 75.3735451) * 111320 * cos(11.876098 deg)`, `z = -(lat - 11.876098) * 110574`.
- The mapped ring is the middle of the driving lane, 17.4 m from the centre. The island inside it is smaller.
- The island, measured from the 2022 photo: laterite wall 8 m from the centre, soil strip with leaves, painted kerb ring from
  9.9 to 10.3 m. The pillar and statue stand off centre, at x -3.5, z -1.
- Build radius 150 m. Beyond that, only simple backdrop shapes.
- People and vehicles face +Z in their own space, feet or wheels at y = 0.

## Real sizes
Traffic keeps left, clockwise around the circle. Starting values, to be corrected against photos:

| Thing | Metres |
| --- | --- |
| Adult | 1.55 to 1.75 |
| Eye height for street cameras | 1.6 |
| Shop floor-to-floor | 3.2 to 3.6 |
| Shop shutter | 2.4 to 3.0 wide, 2.4 high |
| Kerb | 0.15 to 0.2 high, black and white blocks 0.45 long |
| Traffic lane | 3.5 |
| Autorickshaw (length, width, height) | 2.6, 1.3, 1.7 |
| Private bus (length, width, height) | 10 to 11, 2.5, 3.1 |
| Electric pole | 8 to 9 |

## Files
| Path | Owner |
| --- | --- |
| `data/osm-caltex.json` | Source map data. Never edited by hand |
| `src/world/map/`, `src/world/buildings/` | Sol |
| `src/world/street/`, `src/audio/` | Sonnet |
| `src/people/` | Sol |
| `src/world/traffic/`, `src/world/street/car.ts`, `tools/statue/` | Claude |
| `src/look/` | Claude |
| `src/core/`, `src/speed/`, `tools/` | Astra |
| `docs/`, `refs/`, `package.json` | Claude |

A builder that needs another owner's file asks for the change and does not make it.

## Asset limits
| Asset | Limit |
| --- | --- |
| Tiling texture | 1024 px, JPG or WebP; colour, normal, and one packed roughness map |
| Hero sign or hoarding | 1024 px long side |
| Person | Rocketbox `mid` near, `low` beyond 15 m |
| Tree | 14,000 triangles near, 1,500 far |
| Whole first load | 25 MB |
| On screen at once | 500,000 triangles, 250 draw calls (starting limits, corrected by the speed test) |

## Address options
`?time=evening|overcast`, `?rain=0|1`, `?cam=<spot>`, `?online=0` (stay alone).

## State for tests
`window.__SUNDAY__ = { ready, engine, backend, mode, cam, position, frameMs, drawCalls, triangles, resolution, phase, speed, scooter, offer }`. `place(x, z, heading)`
puts the player somewhere at once; `game` holds the live parts (ride, player, view, world, traffic, people).

`online` is `{state, id, room, others: [{id, name, x, z, phase, speaking}], voice}`. The room refuses jumps: after `place()` in an online game others do not see you there. Place before connecting, as `tools/online/browsers.mjs` does.

`game.events` (see `src/core/feature.ts`) carries `bump` (bump, block, close, horn), `talk` (talk, tea, bye), `shove` (shove) and `take` (take, return). Detail: id, playerId, action, x, y, z, playerX, playerZ, optional vehicleId and text.

## Free scooters
Mango yellow, in `freeScooters` (`src/world/street/placements.ts`). Each one needs a clear way straight ahead: one between parked scooters and people
could not be ridden away. One left on the road, or in a corner with no way out, goes home once nobody is near.

## Look rules for builders
- `look.surface("paint")` is neutral glossy white for vehicles: tint it with vertex or instance colours.
- `look.glow()` is a cheap warm lamp pool. Do not add real lamps to the scene: one cost about 15 frames a second.
- Every prop on the ground gets a `contact()` patch about 40 cm wider than its foot. A second, tight one suits tyres, stool legs and pots; under poles it looks like a sticker.
- Darken a wall's vertex colour under sills, ledges and parapets: the material puts its streaks and stains there.
- Flat ground, grass and rain sit on layer 1, which the puddle mirror skips. Sun shadows are redrawn once per frame.
- Shared surfaces are pinned to the world. On anything that moves they would slide, so vehicles bake colour and roughness into one mesh (`src/world/traffic/index.ts`).
- Leaves need a cut-out mask (`maskNode`), not `alphaTest`, or the crown casts no shadow.
- **Things that stand still are marked `static` by themselves** (`src/look/shadow.ts`) after 90 pictures without a change, and three then skips most of their work. Moving, hiding or recolouring them wakes them up. What does not: a `uniform()` whose value changes in the material of a still thing. Give it `.setGroup(renderGroup)`, or it freezes.
- **Shadows of still things are kept** in a copy that follows the player; only movers are drawn each time. `?kept=0` switches it off to compare, `game.shadows.read()` tells what is kept.
- **Buttons go through `toBar(place, element)`** (`src/core/bar.ts`): one row along the top. Never place a button in a corner yourself.

## Testing
- `node tools/check-all.mjs` runs everything in the right order. `node tools/online/look.mjs [0-3]`: pictures of another player in each of the four outfits.
- Tests run in a hidden Chrome on the real graphics chip. `SHOW=1` shows the window, but a covered window drops to 1 frame a second.
- `node tools/look-shot.mjs photo,corner "rain=1"`: pictures (needs `npx vite --port 5183 --host 127.0.0.1`). `python tools/look-compare.py photo`:
  picture under the target.
- `node tools/fps.mjs "" "mirror=0"`: quick start-up time and frame rate per setting. `node tools/measure.mjs --seconds 60`: the verdict.
- `python tools/look-colours.py <picture>`: colours of sky, wall, road and grass beside the approved picture.
- `node tools/startup.mjs`: where the first visit's loading time goes.
- Check the battery before a speed test: below about 20% Windows caps every page at 30 fps.
- `node tools/profile.mjs`: which code takes the time in each frame. The measuring walk runs 12.4 m from the centre, beside the island, because traffic
  blocks a walker on the road.
- `?alternate=0` redraws shadows and the puddle mirror every frame; normally they take turns.
- `node tools/playtest.mjs [walk|ride|ride1|ride2|ride3|stuck] [seed]`: `walk` climbs the kerb, meets the wall and does a lap. `ride` takes each free
  scooter from a random start, rides a full lap, parks and gets off. `stuck` throws random keys at the scooter from 40 random places; it must always get
  out and the rider must always get off. A failure prints its seed and track: replay that part with the same seed.
- `node tools/measure.mjs --seconds 60 --ride --with "off=menu&quality=high"`: the verdict while riding. Without `--ride` it walks; without `off=menu` the start screen stays open and the number is false.
- `node tools/moving-check.mjs [seconds] [seed]`: random keys on foot and scooter; fails when a pressed key moves nothing for 2 s and the screen does not say why. `game.ride.held` holds the reason.
- `node tools/eyes-check.mjs`: first person, every body with every top: nothing of himself in the way. `node tools/bar-check.mjs`: nothing on the screen lies on something else. `node tools/shadow-check.mjs`: kept shadows look like fresh ones.
- `node tools/people/take-check.mjs`: takes, drives, leaves and retakes every kind of vehicle (`TAKE_PICTURES=1` saves pictures). `node tools/shake-check.mjs`: how much the view trembles while riding.
- `node tools/lag.mjs [seconds] ["quality=high"]`: uneven frames as a player gets them, with the automatic picture size. `UNCAP=1` shows the time really needed. `node tools/gpu.mjs ["x,z,heading"]`: what each pass costs the graphics chip.
- Vehicles have fixed numbers 0 to 36 (moving first, then parked). The online room checks them in `server/street.ts`: change the fleet, change it there.
- `node tools/hotel-check.mjs [room|compare|keyboard|touch|all]`: the tea shop. `node tools/hotel-look.mjs`: pictures of a whole order. `node tools/traffic/vehicles.mjs`: bus, autorickshaw and cars. `node src/world/buildings/check-places.mjs`: landmarks and fronts.
- The tests run at 100% Windows scaling. The owner's laptop uses 150%, so sharpness problems do not show here: `main.ts` draws in real screen pixels, at most 1920 x 1080.

## Camera spots
| Spot | Photo | What it shows |
| --- | --- | --- |
| `circle-2022` | [Kannur Town 2022 (1)](https://commons.wikimedia.org/wiki/File:Kannur_Town_2022_%281%29.jpg) | Main match: pillar, corner building, signal, crossing |
| `overview` | [Caltex junction, Kannur](https://commons.wikimedia.org/wiki/File:Caltex_junction%2C_Kannur.jpg) | Layout from above |
| `akg-garden` | [AKG statue, 2019](https://commons.wikimedia.org/wiki/Category:A._K._Gopalan) | Garden, laterite wall, poles |
| `office-wall` | [Kannur town (154)](https://commons.wikimedia.org/wiki/File:Kannur_town_-_vrvbsatara102k23pxl_%28154%29.jpg) | Painted wall, kerb, approach to the circle |
| `tree-road` | [Kannur town (147)](https://commons.wikimedia.org/wiki/File:Kannur_town_-_vrvbsatara102k23pxl_%28147%29.jpg) | Rain tree over the footpath |
| to choose | Owner's own photo | Shop front, straight on |
