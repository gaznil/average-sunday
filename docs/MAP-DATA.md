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

## Rules
- Show "© OpenStreetMap contributors" in the game.
- Look references must be our own photos, or openly licensed ones credited in [CREDITS.md](../CREDITS.md).
- Use invented shop names, and no identifiable private people or number plates.

## Proof it works, and its limit
[World Explorer](https://github.com/axieyangb/world-explorer) (MIT) builds any place on Earth from open map data. Tested at
Kannur on 27 December 2026 on an Intel Iris Xe laptop: the town and Caltex junction are recognisable from above, but it ran at about
7 fps on foot, with plain surfaces at street level. Lesson: use the same data for one small area only, and hand-finish it.
