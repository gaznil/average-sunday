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
- **Gate 2 waits only for the owner's verdict.** The corner is built, joined and playable: island, pillar and statue, curved
  corner building, tea stall, rain tree, wet road, rain, one walking man. The independent judge (Astra,
  [brief 07](briefs/07-look-critique.md)) scored it 5.5, 6.6, 7.1, 7.3, then **7.4 out of 10, still "no"**. The fix rounds are used up.
- **Speed passes on mains:** 58.5 fps, 99.5% of frames on target, 60 s in the rain. Measured before the last small edit, which only
  removed the extra dark discs under the poles.
- Look fixes on 27 December: sun 20% down, grey humid horizon, dirt gathers under sills and parapets (from the mesh's vertex colour),
  contact patches reach the edges of square things, lamp light keeps each object's own colour, service cables end on brackets.
- First visit takes about 15 s to prepare materials on battery, later visits less. See `node tools/startup.mjs`.

Fresh computer or missing files: `npm i`, `python tools/fetch_assets.py`, `python refs/fetch_photos.py refs/photos`. People come
from the `mid` and `animations` zips on the rocketbox-threejs releases page, into `public/assets/people/`.

## Do next, in order
1. Get the owner's verdict on the real game picture beside the target. A yes closes Gate 2, then start Gate 3 (see WORKFLOW).
2. What the judge still wants, if the owner agrees:
   (a) `src/world/street/statue.ts`: hunched and bulky. Torso 20% narrower, legs 25% slimmer, diagonal folds.
   (b) Walls: longer runoff streaks (15 to 60 cm) under sills and parapets, smaller chipped patches.
   (c) Sunlight another 15% down and less orange. **Not done on purpose:** in the matching view the white wall measures darker than
   the target (141 against 185) and equally warm (28 against 29). Check with `python tools/look-colours.py` before changing it.

Owner's notes: no Google Street View recordings (offered and declined, see MAP-DATA). A phone video from the junction may come.
Update the place to today's look later.

## Already researched, do not repeat
Tools, rejected tools and reasons are in [TECH-DECISIONS.md](TECH-DECISIONS.md).

- Free online limit: 100,000 Cloudflare requests a day, and 20 incoming messages count as 1. The game must still work solo.
- Rocketbox people wear mostly western clothes, and have no run, dance or drive animation. Both need work.
- The build laptop had about 8 GB of free disk. Check before downloading; use the `mid` avatar pack, not `high`.
- Film mode for video: render frame by frame, separate from live play.
