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
- **Gate 1 running:** three jobs, each from one brief.

| Job | Who | Where | Brief |
| --- | --- | --- | --- |
| Speed test, round 1 | Astra | **Done**, branch `speed-test`. All three arms held 60 fps on battery in a light street, 16 people passed, 32 failed. No engine advantage seen, because all hit the 60 fps cap | [01](briefs/01-speed-test.md) |
| Speed test, round 2: game-weight scene, uncapped | Astra | Running in `.worktrees/astra`. It decides the engine | [04](briefs/04-speed-test-round-2.md) |
| Real map into roads and buildings | Sol | **Done, merged.** Open points in [MAP-DATA.md](MAP-DATA.md) | [02](briefs/02-map-geometry.md) |
| Target picture | Claude, drawn with Codex image generation | `refs/target/circle-evening.jpg`, **approved 27 December 2026**; update to today's look later | [03](briefs/03-target-picture.md) |

Fresh computer or missing files: `npm i`, `python tools/fetch_assets.py`, `python refs/fetch_photos.py refs/photos`. People come
from the `mid` and `animations` zips on the rocketbox-threejs releases page, into `public/assets/people/`.

## Do next, in order
1. The other lead checks each result: Claude checks the speed test, Astra checks the look. Merge both branches.
2. Choose the engine from the measured numbers and write it in [TECH-DECISIONS.md](TECH-DECISIONS.md).
3. Gate 2: one finished corner. See [WORKFLOW.md](WORKFLOW.md).

## Already researched, do not repeat
Tools, rejected tools and reasons are in [TECH-DECISIONS.md](TECH-DECISIONS.md).

- Free online limit: 100,000 Cloudflare requests a day, and 20 incoming messages count as 1. The game must still work solo.
- Rocketbox people wear mostly western clothes, and have no run, dance or drive animation. Both need work.
- The build laptop had about 8 GB of free disk. Check before downloading; use the `mid` avatar pack, not `high`.
- Film mode for video: render frame by frame, separate from live play.
