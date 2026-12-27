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
- **Gate 3 is being built.** Joined: surrounding buildings and four landmarks ([brief 08](briefs/08-buildings.md)), the rest of the street
  ([brief 09](briefs/09-street-life.md)), moving traffic (`src/world/traffic/`: real one-way lanes, giving way at the circle, stopping
  for people, headlights, drivers). People ([brief 10](briefs/10-people.md)) and sound ([brief 11](briefs/11-sound.md)) are the last two lanes.
- The road flicker is gone: the renderer uses `reversedDepthBuffer`.

Fresh computer or missing files: `npm i`, `python tools/fetch_assets.py`, `python refs/fetch_photos.py refs/photos`. Then
`python tools/fetch_people.py` and `python tools/fetch_sounds.py`.

## Do next, in order
1. Join people and sound, then run every check below and the independent judge over the whole junction.
2. Close Gate 3: the judge finds no major fake-looking item beside the photos, and the speed check passes with everything in.
3. Then Gate 4, one ride. `src/world/traffic/rider.ts` already seats a person with both hands on the bar.

## Checks
`npx tsc --noEmit`, `node tools/street/check.mjs`, `node tools/buildings/check.mjs`, `node tools/traffic/check.mjs`, then alone on the graphics chip:
`node tools/playtest.mjs` and `node tools/measure.mjs --seconds 60`. Builders working at the same time make the speed number wrong.

Owner's notes: no Google Street View recordings (offered and declined, see MAP-DATA). A phone video from the junction may come.
Update the place to today's look later.

## Already researched, do not repeat
Tools, rejected tools and reasons are in [TECH-DECISIONS.md](TECH-DECISIONS.md).

- Free online limit: 100,000 Cloudflare requests a day, and 20 incoming messages count as 1. The game must still work solo.
- Rocketbox people wear mostly western clothes, and have no run, dance or drive animation. Both need work.
- The build laptop had about 8 GB of free disk. Check before downloading; use the `mid` avatar pack, not `high`.
- Film mode for video: render frame by frame, separate from live play.
