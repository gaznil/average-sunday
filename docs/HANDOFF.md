# Handoff: start here

**Decided 27 December 2026:** the first place is the real **Caltex junction (Caltex Circle / Gandhi Circle), Kannur**,
as close to the exact real place as we can get. Target: playable by the morning of 28 December, 29 December at the latest.

## The place
- Centre: 11.8761, 75.3735 (OpenStreetMap roundabout, way 26475380, on NH66)
- Build radius: about 150 m. OpenStreetMap buildings / road pieces inside it: 51/31
- Named in the map: Caltex Tower (3 floors, way 762245860), a Milma booth (way 799286817), two bus stops

## What "exact" means
- From map data: roads, the circle, building outlines and positions. Check them against photos, since the map can be out of date.
- From our own photos: heights, shop fronts, colours, walls, wires, trees, signs.
- Never from Google Maps or Street View. See [MAP-DATA.md](MAP-DATA.md).
- Open question for the owner: real shop signs or invented names? Until answered, use invented names.

## Who builds
Astra and Claude are equal leads; Sol, Sonnet, Luna, Haiku and Gemini help. Follow [WORKFLOW.md](WORKFLOW.md) and
[LOOK.md](LOOK.md).
The owner said yes on 27 December 2026 to starting the look and the speed test. Do not wait for the owner's photos: start from
[refs/COMMONS.md](../refs/COMMONS.md) and OpenStreetMap, then correct details when newer photos arrive.
Codex is updated to 0.180.0 and the installed copy reaches Astra 6.3 (tested). Free disk was 6.8 GB on 27 December.

## Where we are (27 December 2026)
- **Gate 0 done:** [CONVENTIONS.md](CONVENTIONS.md), [photo notes](../refs/OBSERVATIONS.md), map data in `data/`, credits.
- **Gate 1 passed.** Target picture approved ([circle-evening.jpg](../refs/target/circle-evening.jpg)). Engine chosen by the
  [speed test](SPEED-TEST.md): plain Three.js in WebGPU mode. Real map built, with open points in [MAP-DATA.md](MAP-DATA.md).
- **Gate 2 passed.** The owner said yes on 27 December ("Gate 2 yes, fix the statue first"). The statue is now sculpted from the
  photo by `tools/statue/` (posed body plus cloth as a distance field, about 11,500 triangles).
- **Gate 3 passed.** The owner said yes on 27 December ("Gate 3 yes, start the first ride in new chat"). Everything is joined: 51 mapped buildings and four landmarks
  ([brief 08](briefs/08-buildings.md)), 108 **invented** shops and houses on plots the map leaves empty (`tools/buildings/infill.mjs`
  writes `src/world/buildings/infill.ts`; the AKG garden stays empty), the street ([brief 09](briefs/09-street-life.md)), 28 people
  ([brief 10](briefs/10-people.md)), moving traffic, and sound ([brief 11](briefs/11-sound.md)).
  - Speed, last run: **58 fps** over 60 s on mains power, 99% of frames in time, 265 draw calls, 926,000 triangles. It is above the
    starting limits in CONVENTIONS and still passes.
  - Independent judge: 5/10, then 4/10 from a second model, both "not yet". After that, one last round: the rain tree moved off the
    tower, the long side of Sunday Stores became four shops, smaller headlights, people under the bus shelter, straighter mundus.
    **It was not judged again after that round.**
  - Measured against the target picture, and rejected: "hoardings too small" (0.79 of the building's height, 0.73 in the picture)
    and "road too bright" (near road 114 of 255, 108 in the picture).
  - Known weak points: window and shutter shapes repeat, the people are western models in local clothes, no Malayalam on any sign
    (our own rule so far; the owner decides).
  - The owner had the game open with sound on and said nothing about it, so the sound is still not confirmed good.
  - Owner's feedback, kept for the Gate 4 batch: the live game looks softer than the result sheet, movement feels weak, Shift does not run.
  - Fixed after the yes: the player sank 16 cm into the shop paving, so the feet were hidden. `playtest.mjs` now checks it.
- The road flicker is gone: the renderer uses `reversedDepthBuffer`.

Fresh computer or missing files: `npm i`, `python tools/fetch_assets.py`, `python refs/fetch_photos.py refs/photos`. Then
`python tools/fetch_people.py` and `python tools/fetch_sounds.py`.

## Do next, in order
1. Gate 4, one ride: [brief 12](briefs/12-ride.md), including the owner's movement and picture feedback.
2. Then Gate 5, online.

**How the owner wants it done:** as a system, not as single fixes. Collect feedback, put it in the next gate's brief, build in parallel lanes,
run all checks once, show one result. Do not stop to fix or ask about each remark.

## Checks
`npx tsc --noEmit`, `node tools/street/check.mjs`, `node tools/buildings/check.mjs`, `node tools/traffic/check.mjs`,
`node tools/people/check.mjs`, `node tools/audio/check.mjs` (these can run together), then alone on the graphics chip:
`node tools/playtest.mjs` and `node tools/measure.mjs --seconds 60`. Builders working at the same time make the speed number wrong.

Owner's notes: no Google Street View recordings. The owner offered a screen recording of Google's view again on 27 December; it was not opened,
copied or used, because Google's terms forbid it (see MAP-DATA). A phone video from the junction may come.
Update the place to today's look later.

## Already researched, do not repeat
Tools, rejected tools and reasons are in [TECH-DECISIONS.md](TECH-DECISIONS.md).

- Free online limit: 100,000 Cloudflare requests a day, and 20 incoming messages count as 1. The game must still work solo.
- Rocketbox people wear mostly western clothes, and have no run, dance or drive animation. Both need work.
- The build laptop had about 8 GB of free disk. Check before downloading; use the `mid` avatar pack, not `high`.
- Traffic: letting cars and walkers both say "after you" jams for ever, however it is tuned. What works is a strict order on the circle and
  one shared zebra crossing (`src/world/traffic/zebra.ts`). Test many random starts: one lucky start hid a jam.
- The game waits for the processor, not the graphics chip: lower resolution gains nothing, fewer objects and less work per frame do.
- Film mode for video: render frame by frame, separate from live play.
