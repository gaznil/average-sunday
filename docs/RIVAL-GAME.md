# The rival Kerala game, and how we reach that quality without photos (28 December 2026)

Sources: two public reels by @mallucryptogamer, [Day 1](https://www.instagram.com/reel/DhS8nG9If7h/) and [Day 2](https://www.instagram.com/reel/DhcqlafIhTg/). We studied stills only. Nothing of theirs is copied into this game.

## What we know
| Point | Status |
|---|---|
| A person plays it live on a screen; the same street looks the same in both reels | visible in the video |
| Buildings are ordinary modelled boxes and parts with painted textures: walls stay sharp up close, roofs cut into each other, small map and heading agree | visible in the video |
| Not a film made by AI, not Google 3D tiles, not photo scans | very likely, from the same signs |
| Tea costs 12 rupees and the purse goes from 250 to 238; time and energy count too | visible in the video |
| Pause menu: Continue, Graphics, Sound, Credits, New game, Quit | visible in the video |
| Maker's captions say each new place takes some time to make | confirmed (captions) |
| Which engine, which tools, whether real shop photos were used, when it can be downloaded | unknown |

## What it does better than us
1. The street is full: shops stand at the road edge, no two fronts alike, boards everywhere, things in front of the shops.
2. You walk into rooms: tea shop, mosque.
3. The tea maker works, friends sit and drink, the camera comes close, subtitles in Malayalam and English.
4. The bus has a real inside, bars on the windows, panels and lamps.

What we have and it does not show: other real people online, rain and wet roads, Christmas, horn and traffic life, a link that opens in a browser.

## Our way, without photos or videos from anyone
- **Position and size** of each building from OpenStreetMap; shop names only from there.
- **Fronts** are modelled from a kit of Kerala parts, each with depth, on own tiling materials with rain streaks and repairs. Shown to work at city size by [malparit-bcn](https://github.com/orbitaloop/malparit-bcn) (MIT): no photographs, 32 materials drawn on the graphics chip, rooms worked out behind the glass.
- **Boards, posters, painted walls** are own pictures and lettering.
- **Rooms** are modelled ([brief 19](briefs/19-hotel.md)). First test spot: one hotel.
- **Looking** at openly published photos is fine for learning what is typical. Tracing or taking anything from Google is not: its terms forbid copying, tracing and making 3D models, also for free projects.

What this cannot do: make a front match the real one stone by stone. Name, place, size, colour family and type can be right; the small details stay typical, not true.

## Cost, law, laptop
- Money: nothing beyond the AI subscriptions already paid.
- Law: OpenStreetMap needs its credit line (it is there). A real shop name with an invented room needs the shop's yes, or an invented name, before going live.
- Laptop: rooms are drawn only when near; fronts share a few materials, so many buildings cost few draw calls. Limits are in the briefs and measured on the Iris Xe laptop.

## Suggested by Gemini, checked on 28 December 2026
| Idea | Answer for Caltex |
|---|---|
| Google Photorealistic 3D Tiles in Three.js (`3d-tiles-renderer`), needs a key and a billing account | Not possible here: Google's [coverage list](https://developers.google.com/maps/coverage) shows no 3D maps for India, so the tiles have no buildings to give |
| MapLibre or CesiumJS with OpenStreetMap | Same map data we already use, drawn as plain blocks. Ours is the same base with far more detail |
| Blender with BlenderGIS or OSM2World | Same data again, plain grey blocks |
| Ripping Google's 3D out of Chrome (RenderDoc) | Against Google's terms, and there is no 3D here to rip |

New and useful from the same search: measured roof heights under an open licence ([brief 20](briefs/20-real-fronts.md)). No API key is needed for anything planned.
