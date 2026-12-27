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
- **Gate 2 almost done:** the corner is built, joined and playable: island, pillar and statue, curved corner building, tea stall,
  rain tree, wet road, rain, one walking man. The independent judge (Astra, [brief 07](briefs/07-look-critique.md)) scored it
  5.5, then 6.6, then **7.1 out of 10, still "no"** for copying the style to the whole junction.
- Speed: 57 fps, 98.7% of the time on target, 60 s in the rain, on battery. The small changes after that (softer lamp, stronger
  contact shadows) are **not measured yet**: the battery fell to 14% and the energy saver caps everything at 30 fps, even a blank page.
- First visit takes about 15 s to prepare materials on battery, later visits less. See `node tools/startup.mjs`.

Fresh computer or missing files: `npm i`, `python tools/fetch_assets.py`, `python refs/fetch_photos.py refs/photos`. People come
from the `mid` and `animations` zips on the rocketbox-threejs releases page, into `public/assets/people/`.

## Do next, in order
1. On the charger, energy saver off: `node tools/measure.mjs --seconds 60`. It must pass before anything else is added.
2. The judge's last three points: (a) `src/look`: contact shadows still too weak under scooters, stools, pots and poles (they use the
   `contact` surface; poles, pots and dustbin have none yet); (b) `src/look`: sunlight 20% down, blue of the storm horizon 35% down;
   (c) `src/look`: wall stains finer, gathered under sills, parapets and at ground level instead of large patches.
   Compare with numbers, not by eye: `python tools/look-colours.py captures/shots/circle-2022.png`.
3. Show the owner the real game picture and ask for a verdict. The owner's yes closes Gate 2. Then Gate 3.
4. Small: remove the unused ez-tree package (`npm uninstall @dgreenheck/ez-tree`).

Owner's notes: no Google Street View recordings (offered and declined, see MAP-DATA). A phone video from the junction may come.
Update the place to today's look later.

## Already researched, do not repeat
Tools, rejected tools and reasons are in [TECH-DECISIONS.md](TECH-DECISIONS.md).

- Free online limit: 100,000 Cloudflare requests a day, and 20 incoming messages count as 1. The game must still work solo.
- Rocketbox people wear mostly western clothes, and have no run, dance or drive animation. Both need work.
- The build laptop had about 8 GB of free disk. Check before downloading; use the `mid` avatar pack, not `high`.
- Film mode for video: render frame by frame, separate from live play.
