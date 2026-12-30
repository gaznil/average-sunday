# Caltex junction join

The east-side head governs the mapped north approach. The west head sits on the inbound split near (-25, 15), clear of the running lane. The family uses the south crossing and starts on its walk phase. Four crossings are painted from the same table that locates the stop lines.

The lane owns the open models and the road layout. Three assembly changes are needed when the lead joins it.

- In `src/world/street/index.ts`, add `at.indianOilCanopyId` to `replacesBuildings` when the pump feature is active. This removes the mapped canopy shell and its solid collision.
- In `src/world/street/poles.ts`, remove the old southern `signal(batch, colliders, signalPole)` call. The other dummy positions are already removed from the placement table.
- In the building assembly, skip the old `LANDMARKS.canopy` near (-54, 45) while the pump feature is active. The new Bharat Petroleum station is near (-37.6, 70.1).

Run `node tools/traffic/browser.mjs` after joining. It checks the actual lamps and sweeps the game's scooter through both Indian Oil drives. `node tools/traffic/junction.mjs` checks the new station fixtures, driveway grade and mesh budget without launching Chrome.

Set `$env:JOIN_PREVIEW="1"` before the browser command to preview those three assembly changes without editing any of the joining lead's files. The preview passed in Chrome.
