# Brief 18: the night of 27 December 2026

Ordered by the owner before going to sleep: brief 17 completely, then as much of the wider game as passes its check. The owner wakes at 5 to 6 in the morning and wants to play it.
**Order of value: the junction and the scooter must look right first. A feature that is not good enough stays switched off** (`?off=name`), it is never shown half done.

## Rules for every lane
- Read [CONVENTIONS.md](../CONVENTIONS.md) first, then only the files you need. Work only in your own worktree and only in the files your lane owns. Do not commit, do not push, do not install packages, do not download anything unless the lane says so.
- **Join through a feature folder:** `src/features/<name>/index.ts` with `export default {build, start} satisfies Feature` (`src/core/feature.ts`). It loads by itself. `main.ts` belongs to the joining lead.
- Speed is part of every lane. The laptop (Intel Iris Xe) rides at 55 fps with about 250 draw calls and 960,000 triangles, and 80% of a frame is the processor handing objects to the chip. So: merge geometry, use instances, no real lamps, no new full-screen
  passes, no allocation per frame, nothing per frame for what is out of sight. Each lane may cost **at most 6 draw calls** unless it says otherwise.
- Prepare all materials in `build` or `start`, never later: a new shader in the middle of play freezes the picture.
- Every key also needs a button on the screen, for the phone. Texts are short and simple. Panels follow one style: near-black `#14110e`, mango `#ffb02e`, white, round shapes, system font, softly animated, and still under `prefers-reduced-motion`.
- Public repo: no keys, no private paths, nothing copied from Google, no real brands or logos that are not in the map data. Every asset that is not ours goes into `CREDITS.md` with its licence.
- **Checks before you say done:** `npx tsc --noEmit`, the offline check of your area, and a new or longer check for what you built, finishing in about a minute. Tests that need the graphics chip go through `tools/browser.mjs` (it waits for its turn). If your sandbox cannot start
  Chrome, say so and write the check anyway; the lead runs it.
- Your last message: at most 12 lines. What works, what does not, which files, which numbers. No praise.

## Lanes
| # | Lane | Builder | Owns |
| --- | --- | --- | --- |
| 1 | Scooter | Astra | `street/scooter*.ts`, scooter part of `street/vehicles.ts`, `traffic/rider.ts`, `core/ride.ts` |
| 2 | View and map | Neon | `core/player.ts`, `core/chase.ts`, `core/prompt.ts`, `features/map/` |
| 3 | Junction and signals | Sol | `world/traffic/{drive,routes,zebra,signals}.ts`, `street/{ground,today,walls,placements}.ts`, `world/map/roads.ts`, `features/pump/` |
| 4 | Start screen and own character | Neon | `features/menu/`, `core/avatar.ts`, `core/body.ts`, `index.html` |
| 5 | People who react | Astra | `src/people/`, `features/social/` |
| 6 | Hoardings | Sol | `features/hoardings/` (pictures in its own `art/`, reached with `new URL(..., import.meta.url)`) |
| 7 | Phone | Sol | `features/touch/`, quality steps |
| 8 | Online for all of it | Astra | `server/`, `src/online/` |
| 9 | Christmas lights at Caltex | Neon | `features/christmas/` |
| 10 | Autos, buses, cars with people inside | Sol | `street/{car,fleet,vehicles}.ts`, `traffic/index.ts` |
| 11 | Famous places | Sol | `world/buildings/` |

### 1. Scooter
Brief 17, lane 1, is the specification: measurements, method, first check. New here: `street/scooterSpec.ts` holds every number that ride, rider and traffic share. The three detail levels come from the same cross-sections. Fix the rider too: hips further back, arms that
reach the grips without pulling him forward, feet flat on the board. Cost: the fine scooter at most 14,000 triangles, the far one at most 900. Check: `tools/street/check.mjs` measures the built shape against the specification within 3%.

### 2. View and map
Brief 17, lane 3, is the specification. `V` and a button switch the view on foot and on the scooter, remembered in `localStorage`; the online microphone key moves to `T`. The map is one canvas drawn once per size and then moved with CSS transforms; the big map opens with `M`.
Position on the map must equal the real position within 1 m: the check compares 10 places.

### 3. Junction and signals
Brief 17, lane 2, points 1 to 4, with [CALTEX-TODAY.md](../CALTEX-TODAY.md). **Signals first, simulated without pictures:** `tools/traffic/check.mjs` runs 20 random starts of 10 simulated minutes, split over the processor's cores, with nobody over a red line and no jam. Only then the poles with
working lamps, the grey blocks in the ring, the road edges, and the Indian Oil station you can ride into and out of. Read red, amber and green from one place: `signals.ts`.

### 4. Start screen and own character
What the owner wants: "a dashboard that feels like a hundred million dollar game". Loading: a short title sequence that hides the loading time and never blocks a player who is ready (any key skips). Then the player's own character stands on the real junction in evening light, the camera
moves slowly round, dragging turns the character. Choose body (at least 6), face or skin tone, hair or cap, shirt or jacket with colours, trousers or mundu, helmet colour, name. All in real 3D at once, no page change. **Play** flies the camera down into the game without a cut.
`core/avatar.ts` holds the choice as one short text (at most 24 characters), so that it can be sent to others. Start at once with a good random one; nobody has to choose. Keyboard and touch both work.

### 5. People who react
Everybody on the street has a mood and a temper of their own. Bump into them, stand in their way, honk, or ride too close, and they turn, look at you, and say something that fits: annoyed, joking, worried, kind. `F` or a tap talks: the camera comes closer over the shoulder, two or three
answers to choose from, they answer and go on. Written in simple English with everyday Manglish words, each line with a face and body movement that fits, at least 90 lines, no repeats within a minute.
**Fighting and taking vehicles, ordered by the owner, in the tone of a comedy:** `G` pushes. Some people laugh, some push back, a scuffle with stumbling and falling down, the crowd gathers and holds you back, a police whistle ends it. No blood, no weapons, nobody is hurt, everybody gets up.
Standing beside a waiting auto or car, `E` takes it: the driver climbs out, shouts, runs after you, and you can give it back. No insults about religion, caste, sex, looks or origin, and children are never part of it.

### 6. Hoardings
At least 8 large boards where real ones stand (over the south corner about as tall again as the building; east compound wall; south-west). Own invented funny Kerala adverts with pictures made for this. One LED screen and two boards move: a flip board and a short picture loop. One is about the
maker of the game. No real person, no real brand. All in one texture atlas, at most 3 draw calls, 2.5 MB. Signs need rust, cloth folds, a frame, ropes and lamps.

### 7. Phone
Left thumb moves, right thumb looks, buttons for ride, horn, view, talk, push. Three quality steps chosen by measuring, changeable by hand, without a reload if possible. Landscape and upright.

### 8. Online for all of it
Others see your character, vehicle, pushes and gestures. Short ready-made messages and gestures. Reports count only from different people with some play time, a removed person stays out for the rest of that room. Eight visible players measured. Nothing is deployed.

### 9. Christmas lights
Part 1 of [FESTIVALS.md](../FESTIVALS.md) only: paper stars and light strings on the shops, a crib, a decorated rain tree, one carol group. On by default from 1 December to 6 January, else `?festival=christmas`.

### 10 and 11
Brief 17, "Batch 2" and lane 2, point 5.

## Joining
The lead joins one lane at a time, runs its check, looks at pictures, then pushes. After each three lanes: `node tools/check-all.mjs` and a speed test against the version before. A judge who did not build it compares pictures with the references. Two rounds of fixes at most.
**Going live needs the owner's own yes in the morning.**

## Checklist
- [x] 1 scooter - [x] 2 view and map - [x] 3 junction and signals - [x] 4 start screen - [x] 5 people - [x] 6 hoardings - [x] 7 phone - [x] 8 online - [x] 9 Christmas - [x] 10 vehicles - [x] 11 places. Joined on 28 December, 07:32. The outside judge still puts the rival ahead (HANDOFF, "The outside judge")
