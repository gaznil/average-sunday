# Brief 1: speed test (Astra)

**Goal.** Find out which engine holds 30 fps on this laptop (Intel Iris Xe, 1080p window) with a realistic street, and how much
content we can afford. Read `docs/CONVENTIONS.md`, `docs/LOOK.md` (frame budget) and `refs/OBSERVATIONS.md` first.

**Arms, with identical content, camera path and drawing size**
1. `?engine=plain-webgl`: Three.js `WebGLRenderer` from the package `three-plain`
2. `?engine=plain-webgpu`: Three.js `WebGPURenderer` from `three-plain`
3. `?engine=native`: ThreeNative (`@threenative/core`), using its own fast paths the way its docs intend. `node_modules/three`
   is not patched yet. Its patch script is `node_modules/@threenative/core/scripts/apply-three-patch.mjs`. Tell the lead if it
   is needed. Do not run its MCP setup.

**The street** (`src/speed/`): a stand-in 150 m x 150 m junction block, built once from one seeded description so all arms match.
- 50 buildings, 2 to 4 floors, with real window, shutter, ledge, parapet and roof geometry, not plain boxes
- textured surfaces from `/assets/tex/<name>_{col,nor,arm}.jpg` (arm = AO, roughness, metal), at least 8 materials
- 14 trees from ez-tree with alpha-cut leaves, 40 poles with sagging wires, 60 parked two-wheelers and 12 vehicles as
  simple shaped meshes, 20 hoardings
- one walking Rocketbox person near the camera: `/assets/people/Male_Adult_08.mid.glb` + `rocketbox-anims-male.glb`
  (meshopt; pick a walk clip; feet must not slide). `?people=N` adds more, for finding the limit
- one sun with soft shadows, sky light from `/assets/sky/*.hdr`, distance haze, filmic tone curve
- `?rain=1`: wet road (dark, shiny), falling rain, a few splashes
- `?scale=` drawing resolution against 1920 x 1080. Default 0.8333 (1600 x 900)

**The measurement** (`tools/measure.mjs`, playwright-core with the installed Chrome, headed, 1920 x 1080 page, hardware graphics)
- a fixed camera path at walking height through the street, 60 seconds, starts only after loading and shader warm-up are done
- writes p50, p95, p99 frame time, share of frames at or under 33.3 ms, draw calls, triangles, renderer name, drawing size,
  battery or mains, and a mid-path screenshot, to `captures/speed/<arm>-<rain>.json` and `.png`
- must refuse to report if the graphics name is a software renderer
- `--seconds` for short trial runs. Final numbers use 60. Run arms one after another, never together: they share one chip

**Pass:** 95% of frames at or under 33.3 ms over 60 s, rain on, with everything above visible.

**You may** run Chrome: the graphics chip is reserved for you. Use at most two fix rounds per problem.
**Do not touch** anything outside `src/speed/`, `src/core/`, `tools/` (not `tools/fetch_assets.py`), `speed.html`. No commits, no
new packages. If you cannot run Chrome or something is missing, finish the code, make `npx tsc --noEmit` pass, and say so.

**Final message, under 25 lines:** the table of numbers you really measured, what costs the most, engine recommendation, files.
