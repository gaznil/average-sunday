# Look: the visual checklist

Never write "make it realistic" in a brief. Name the technique, the surface and the photo it must match.

**Live** = runs while playing on Intel Iris Xe. **Film** = only in film mode, which renders frame by frame for video.
Live features are candidates until the speed test measures them.

## Bake first
Anything that does not move gets its shading, bounced light, dirt and variation baked into textures or vertex colours. The
graphics chip is saved for what the player sees change. Bounced light is baked for each lighting mood we ship, so we ship few:
golden evening and rain.

## Frame budget (Astra's estimates, not yet measured on Iris Xe)
1080p window, drawn at 1600 x 900 at first.

| Part | ms |
| --- | --- |
| Movement, animation, physics | 4 |
| Buildings, road, materials | 8 |
| Trees and street details | 4 |
| Sun shadows | 3 |
| People | 3 |
| Wetness and reflections | 2 |
| Rain, steam, splashes | 2 |
| Clean edges, colour grade, haze | 2 |
| Browser and safety margin | 5 |
| **Total** | **33** |

Start with baked shading, shadows that update only when needed, sky-image reflections, distance haze and fixed exposure. Add
costlier versions only if the measured frame has room.

## The techniques from the owner's three reference videos

| Technique | In our junction | Mode |
| --- | --- | --- |
| Procedural geometry | Buildings from map outlines; kerbs, shutters, railings, sagging wires | Live |
| Procedural noise | Stains, moss, patchy asphalt, faded paint, so nothing repeats | Live |
| PBR materials | Wet asphalt, painted concrete, laterite, tin sheet, tarpaulin | Live |
| Normal maps | Asphalt grain, plaster, roof tiles, shutter ridges | Live |
| Roughness maps | Dry against wet road, oil spots, polished steps | Live |
| Ambient occlusion | Under vehicles, shop awnings, where walls meet ground | Baked live, real-time in film |
| HDRI sky | Real evening light and reflections | Live |
| Atmospheric scattering | Humid haze that softens the far end of each road | Live |
| Soft shadows | Trees and wires across the road | Live, one sun |
| GPU instancing | Leaves, tiles, bikes, poles | Live |
| GPU particles | Rain, splashes, tea steam, exhaust, dust | Live, small counts |
| Subsurface scattering | Sun through leaves; skin and ears | Leaves live, skin film |
| Planar reflection | Puddles and wet road | Film; cheaper reflections live |
| Volumetric light | Headlights and tea-shop light in rain | Simple beams live, full in film |
| Volumetric clouds (ray-marched) | Monsoon sky building up | Sky image live, full in film |
| Lightning (fractal) | One distant flash with delayed thunder | Live |
| Cloth simulation | Mundu, shop banners, tarpaulin | Simple sway live, full in film |
| Inverse kinematics | Feet on kerbs, hands on a tea glass and handlebars | Live, near people only |
| Motion blur | Passing buses | Film |
| Colour grading | One warm, humid grade for the whole game | Live |
| Depth absorption | Muddy puddle edges | Live, colour trick |
| Gerstner waves, buoyancy, wave foam | Not at a road junction. Keep for a beach or backwater | Later |
| Voronoi fracture | Breaking things. Not this game | No |

A fourth video from the owner (27 December, "twelve words" for a snow rally) names twelve of these: procedural noise, normal maps, roughness map, ambient occlusion,
HDRI sky, soft shadows, planar reflection, subsurface scattering, particles, volumetric light, motion blur, colour grade. All are in the table. Not live yet:
motion blur, and light beams from headlights. Try those two when a frame has room.

## What the videos leave out, and we need
- **Right sizes first.** Door, kerb, person and bus heights in real metres.
- **Filmic tone curve and well-set exposure**, so sky and shade both read.
- **Bounced light** (baked), so shaded shop fronts are not grey or black.
- **Wetness as one control**: rain darkens the road, raises shine, then fills puddles.
- **Dirt with a cause**: streaks under pipes, tyre lines, dust at wall bases.
- **Clean edges**: no shimmering wires or leaves when the camera moves.
- **Detail levels and texture compression**, for loading time and memory.
- **Automatic resolution**, so slower laptops stay smooth.
- **Feet that do not slide**, different walking speeds, people who look at things.
- **Sound by place**: rain on tin, buses, tea shop, footsteps that change with the ground.
- **Camera feel**: soft follow, slight lag, never through a wall.
- **A beautiful loading view**, because the first second counts.

## Build order
Sizes, materials, light, wetness, particles, colour grade. Check against the photo after each one. A later step never hides an
earlier mistake.

## Fails the look
Clean plastic walls, evenly spaced trees, identical people, empty shops, pure black shadows, glow on everything, signs in
broken Malayalam, a road with no edge dirt.
