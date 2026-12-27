# Building the real Kannur

## Source: OpenStreetMap
Open data (ODbL) that we may download, change and ship, with credit.

Within 1.5 km of central Kannur (11.8745, 75.3704), counted 27 December 2026:

| Data | Count |
| --- | --- |
| Building outlines | 7,388 |
| Road and path pieces | 809 |
| Mapped shops and amenities | 485 |
| Buildings with a floor count | 45 |

**What this means:** street layout and building positions can be real. Heights, shop fronts, walls, signs and trees are
almost entirely missing, so we make those by hand from our own photos.

## Not Google Maps
Google's terms forbid creating content from Google Maps content, including tracing roads and buildings, and forbid
storing it or using it offline. So: no traced maps, no Street View textures, no models made from Google imagery.
Sources: [Google Maps Platform terms](https://cloud.google.com/maps-platform/terms), section 3.2.3, and
[Map Tiles policies](https://developers.google.com/maps/documentation/tile/policies).

**One exception, decided by the owner on 27 December 2026.** The owner recorded the junction in Street View and asked for it to be used. It was only looked
at, to learn what stands there now. Nothing from it is in this repo: no frames, textures, tracing, faces, number plates or sign wording. Positions were judged by eye.
It informed the central island only (`src/world/street/today.ts`: bollards, column, light masts, young tree), which is a commit of its own. The terms
above may still forbid even that; the owner heard this and decided to keep it. If it ever has to go: drop that file and its call in `details.ts`.
On the evening of 27 December 2026 the owner had the whole recording read again to correct the rest of the junction. The result, in our own words, is [CALTEX-TODAY.md](CALTEX-TODAY.md); the same limits hold.

## Rules
- Show "© OpenStreetMap contributors" in the game.
- Look references must be our own photos, or openly licensed ones credited in [CREDITS.md](../CREDITS.md).
- Real shop names only from OpenStreetMap, our own photos or the owner (decided 27 December 2026, see [ROADMAP.md](ROADMAP.md)). No copied logos, no identifiable private people or number plates.

## Proof it works, and its limit
[World Explorer](https://github.com/axieyangb/world-explorer) (MIT) builds any place on Earth from open map data. Tested at
Kannur on 27 December 2026 on an Intel Iris Xe laptop: the town and Caltex junction are recognisable from above, but it ran at about
7 fps on foot, with plain surfaces at street level. Lesson: use the same data for one small area only, and hand-finish it.

## Built from it (27 December 2026)
`src/world/map/` and `src/world/buildings/`: roads, circle, kerbs, footpaths and 52 building shells, 4,794 triangles.
Checks: `node tools/map/check.mjs`. Top view: `node tools/map/preview.mjs`, written to `captures/map/top.svg`.

**Still to settle, needs a photo match or somebody who knows the junction**
- Which way the main photo (`circle-2022`) looks. The blue and yellow canopy fits Bharat Petroleum, mapped southwest of the circle
  near (-37, 71), and the photo's own location is just west of the circle. So it probably looks **south**, with the white corner
  building being way 532550301. Sol guessed east. The zebra crossing placed at (18, 25) depends on this.
- Indian Coffee House overlapped the road by 15.6 m2 before trimming, so that road edge is probably wrong.
- Missing from the map: the canopy, the unfinished tower, the half-built frame behind the office wall.
- Photo match, worked out from the pillar, kerb and building corner: camera at (-7, 1.6, -15), looking about 192 degrees
  (south-southwest), 38.5 degree lens. It supports "south" above, but the canopy at (-37, 71) still does not line up, so it is
  likely, not proven. One question settles it: is the pump side or the Indian Oil side behind the statue in the photo?
- The kerb lines of the small traffic islands are estimates.
