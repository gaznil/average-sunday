# Hoardings, brief 18 lane 6

Nine placements live in [boards.ts](boards.ts). The south stack faces the initial walk heading. The LED cabinet sits below the maker print, with the coconut print on the east-facing roof edge. The flip stands above the eastern laterite wall. Tea and pickle face the road from the southwest shop and police-yard side. Viral faces the east arm beside the straight section of OSM way 26325188. Placement dimensions are in-game estimates from the map and the brief.

The feature uses one WebP and three meshes. The frames, backs and fittings share one lit mesh. The prints, LED and tea share a second mesh. The triangular slats share the third. They skip the puddle pass and cast no additional shadow pass. Only the animations facing the camera and in its frustum advance. Reduced-motion preferences show the opening image.

## For the joining lead

- In [cornerBuilding.ts](../../world/street/cornerBuilding.ts#L381), gate the call on line 381, `roofSteel(batch, ctx)`, to run only when hoardings are off. That call builds the old competing steel, catwalk, adverts and fixtures. The individual legacy art calls are lines 276, 277 and 279. Gate the blank, red-rimmed display at line 361, signBox(batch, matrix([-3.9, 0, -0.05])), the same way. Keep the storefront below it.
- Keep [placements.ts](../../world/street/placements.ts#L126) lines 126–127. Those are a north-island lightbox and a direction sign. Keep the hand-painted office walls in [walls.ts](../../world/street/walls.ts#L127). Lane 6 does not replace those signs.
- The mattress board uses infill shell 9419708. The existing random-board block in [roofs.ts](../../world/buildings/roofs.ts#L59) lines 59–80 emitted no legacy steel on that roof in this build.
- Existing perching crows are placed in [placements.ts](../../world/street/placements.ts#L53) lines 53–56. Their two south-roof positions were authored for the old frame. If kept, move those two points onto the new top rail at y = 22.2 m. The feature's rail is centred at x = −5.42, z = 41.25.

## Checks

- `npx.cmd tsc --noEmit`
- `node tools/street/check.mjs`
- `python tools/hoardings/pack.py --check`
- `node tools/hoardings/check.mjs`
- `node tools/hoardings/browser.mjs` uses the shared graphics-chip runner and writes street views to `captures/`. In a worktree with the parent packages, an empty worktree-local `node_modules` directory gives Vite a writable cache location.

