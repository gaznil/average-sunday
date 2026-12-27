# Brief 5: game core for the first corner (Astra)

**Goal.** A person walks around the real junction in the browser, smoothly. Engine: plain Three.js `three/webgpu` 0.187, see
[SPEED-TEST.md](../SPEED-TEST.md). Physics: `@dimforge/rapier3d-compat`. The shared contract is `src/core/types.ts`. Ask before changing it.

**Build**, in `src/core/`, plus `index.html`, `tools/shots.mjs`, `tools/measure.mjs`:
1. `main.ts`: read the address options, create the renderer (WebGPU, falls back to WebGL2), load, run the loop, resize.
   Drawing size 0.8333 of the window by default, `?scale=`; automatic resolution between 0.65 and 1 that changes slowly.
2. The world: `buildMap` from `src/world/map/index.ts` with `data/osm-caltex.json`. Ground beyond the roads. Plain building shells for
   now in `wallWhite`, `wallGrey` and `concrete`. Merge static geometry by material and by about 50 m cell.
3. Street parts: `createStreet(ctx): Promise<{ parts: Part[]; replacesBuildings: number[] }>` from `src/world/street/index.ts` (Sonnet
   is writing it now). Until it exists use your own stub under `src/core/`, loaded only if the real one is missing.
4. Look: `createLook(ctx-without-look): Promise<Look>` from `src/look/index.ts` (Claude is writing it now). Same rule for a stub.
5. Player: Rocketbox `/assets/people/Male_Adult_08.mid.glb` with `rocketbox-anims-male.glb` (your speed test already loads them).
   WASD or arrows, mouse or drag to look, Shift to walk faster. Rapier character controller: kerbs of 0.2 m are climbed, walls
   stop you, no falling out of the world. Turning eases, feet do not slide: playback follows real speed.
6. Camera: follows behind at 3.2 m, eye height about 1.6 m, slight lag, never through a wall, 50 degree vertical view at 16:9.
7. Fixed spots from CONVENTIONS (`?cam=`), positions in one table in `src/core/cameras.ts`. First guess for `circle-2022`: on the road
   north-northwest of the pillar, looking south. Claude tunes it against the photo.
8. `window.__SUNDAY__` as in CONVENTIONS, plus `setCamera(spot)` and `walk(seconds, heading)` for tests.
9. `tools/shots.mjs`: opens each spot, waits for ready, saves `captures/shots/<spot>.png` and one JSON of numbers. Under a minute.
10. `tools/measure.mjs`: from your branch's rules (time and frame share, rejects hidden windows, power label), on a walk around the circle.
11. `tools/playtest.mjs`: real key presses: walk forward 5 s, into a wall, over a kerb, once around the pillar. Fails if stuck, fallen, or
    any page error.

**Pass:** `npx tsc --noEmit`, `node tools/playtest.mjs` and `node tools/shots.mjs` succeed, and a 20 s measure holds the 95% rule.

**You have the graphics chip.** Port 5182. Stop only what you started. Do not touch `src/look/`, `src/world/`, `docs/`, `package.json`. No commits.
**Final message, under 25 lines:** what works, measured numbers, what the other two must know.
