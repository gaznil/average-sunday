# Brief 08: the buildings round the circle (Sol)

**Goal.** Replace the grey boxes so that, standing anywhere on the circle, every direction looks like central Kannur.
Read first: `docs/CONVENTIONS.md`, `refs/OBSERVATIONS.md`, `src/world/street/cornerBuilding.ts` (the finished corner: copy its
quality, sizes and ways of working) and `src/world/street/kit.ts` (reuse its helpers, do not copy them).
Photos: `c07.jpg` (main match, 2022), `c04.jpg` (from above, 2011), `c06.jpg` (skyline), `c15.jpg`, `c17.jpg` (offices).

**Build** in `src/world/buildings/`, behind the existing `createBuildings(ctx, shells): Part` in `index.ts`:
1. **Dressed shells.** Every shell from the map keeps its outline and height and becomes a real building, by seeded rules:
   - near (outline within 75 m of the origin, on walls the player can see): shutters or shop openings between pillars at the ground,
     a shop band with an invented English name, strip windows with grilles, sunshades over them, floor lines, parapet with
     uneven coping, drain pipes, AC units, water tanks, a stair room, roof clutter.
   - far: windows, a ground-floor dark band and parapet only. One storey stays a simple shop or shed, some with tiled or tin roofs.
   - hoarding frames over many roofs, some empty, some with one of about 6 shared invented signs (`ctx.look.sign`).
   - the long "Civil Station" (way 532563629) is an old government office: verandah, pillars, pitched tiled roof.
   - Vary wall surface and vertex tint: dirty white, cream, faded ochre, pale green, pale blue, exposed concrete. Never bright.
     Darken vertex colour under sills, ledges and parapets: the wall material puts streaks and stains there.
2. **The four landmarks the map lacks**, behind the corner building in `c07.jpg`: a two-storey white building with red lines and an arcade
   upstairs, a dark unfinished concrete tower about 9 floors, a glass-fronted block of 4 floors, a blue and yellow fuel station
   canopy on pillars with two pumps. The matching camera stands at (-7, 1.6, -15) looking at (-17.4, 9.3, 34), vertical lens 38.5
   degrees. To the right of the view's centre they sit at: arcade 1 to 20 degrees, tower 4 to 8.5, glass 10 to 22, canopy 20 to 28.
   The top of the tower is about 11 degrees above eye level. Find free ground 55 to 130 m away on those bearings. They must not touch any
   asphalt, kerb, footpath or shell. Move them a few degrees if you must, and say so. Return colliders for these.
3. `tools/buildings/check.mjs`, like `tools/street/check.mjs`: triangles, draw calls, NaN, missing attributes, overlaps, sizes.

**Limits.** At most 130,000 triangles and 30 draw calls in total: merge by material (`Batch`). Give each mesh a sensible size so the
camera can skip what is behind it: split by quadrant only when it pays. Nothing within 45 m of the player may look like a bare box.
No new surfaces, packages, real brands or Malayalam. Windows need no real rooms: dark glass set back 0.15 to 0.25 m.

**Pass:** `npx tsc --noEmit` and `node tools/buildings/check.mjs`. No browser: the lead takes pictures and sends notes.
**Do not touch** anything outside `src/world/buildings/` and `tools/buildings/`; leave `shells.ts` output as it is. No commits.
**Final message, under 20 lines:** the check table, where the landmarks stand, what you are least happy with.
