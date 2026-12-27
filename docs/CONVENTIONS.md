# Conventions (Gate 0)

Set 27 December 2026. Every builder follows this. Change it here first, then in code.

## Space
- 1 unit = 1 metre. Y is up, ground is y = 0.
- **+X is east, +Z is south, so north is -Z.** Heading 0 degrees = looking north, 90 = east.
- Origin (0, 0, 0) = centre of the circle: latitude **11.876098**, longitude **75.3735451** (middle of OpenStreetMap way 26475380).
- `x = (lon - 75.3735451) * 111320 * cos(11.876098 deg)`, `z = -(lat - 11.876098) * 110574`.
- The mapped ring is the middle of the driving lane, 17.4 m from the centre. The island inside it is smaller.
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
| Tree | 8,000 triangles near, 1,500 far |
| Whole first load | 25 MB |
| On screen at once | 500,000 triangles, 250 draw calls (starting limits, corrected by the speed test) |

## Address options
`?time=evening|overcast`, `?rain=0|1`, `?cam=<spot>`, `?engine=...` for the speed test only.

## State for tests
`window.__SUNDAY__ = { ready, engine, backend, mode, cam, position, frameMs, drawCalls, triangles, resolution }`

## Camera spots
| Spot | Photo | What it shows |
| --- | --- | --- |
| `circle-2022` | [Kannur Town 2022 (1)](https://commons.wikimedia.org/wiki/File:Kannur_Town_2022_%281%29.jpg) | Main match: pillar, corner building, signal, crossing |
| `overview` | [Caltex junction, Kannur](https://commons.wikimedia.org/wiki/File:Caltex_junction%2C_Kannur.jpg) | Layout from above |
| `akg-garden` | [AKG statue, 2019](https://commons.wikimedia.org/wiki/Category:A._K._Gopalan) | Garden, laterite wall, poles |
| `office-wall` | [Kannur town (154)](https://commons.wikimedia.org/wiki/File:Kannur_town_-_vrvbsatara102k23pxl_%28154%29.jpg) | Painted wall, kerb, approach to the circle |
| `tree-road` | [Kannur town (147)](https://commons.wikimedia.org/wiki/File:Kannur_town_-_vrvbsatara102k23pxl_%28147%29.jpg) | Rain tree over the footpath |
| to choose | Owner's own photo | Shop front, straight on |
