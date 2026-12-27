# Brief 12: the first ride (Gate 4)

**Goal.** Walk up to a parked scooter, get on, ride around the junction among the traffic, park and get off, and never get stuck.
Read `docs/HANDOFF.md` and `docs/CONVENTIONS.md` first. Work as one batch: plan, build in lanes, check once, show the owner one result.

**Start from what exists**
- `src/world/street/vehicles.ts` `scooterParts()`: the scooter. `src/world/traffic/rider.ts`: a person seated with both hands on the bar.
- `src/core/player.ts`: walking, camera and collision. `src/core/world.ts` `follow()`: moving solid boxes.
- `src/world/traffic/drive.ts`: how traffic sees and gives way to things. The ridden scooter must count as one of them.
- `src/audio/`: `moving(kind)` gives an engine sound to anything that moves.

**The ride**
1. A clear prompt near a free scooter, one key to get on and off, and a short move into and out of the seat.
2. Speed, brake, steering that gets slower with speed, lean in bends, kerbs climbed slowly, walls and vehicles stop it softly.
3. A follow camera that never goes inside a building or bus. Getting off always finds free ground beside the scooter.
4. Traffic brakes for the rider. People step back or wait.

**Movement, from the owner's Gate 3 feedback (same batch, same files)**
- Shift only speeds up the walk to 2.65 m/s. The character pack has no run animation: find an openly licensed one or make one, then a real run.
- Walking feels weak: ease into and out of steps, turn with weight, blend idle, walk and run, soften the camera.

**Picture quality, from the same feedback**
- The live game looks softer than the result sheet. Cause: the game draws at 83% size and drops as low as 65% by itself
  (`src/core/main.ts`, `scale`), while the sheet was drawn at 100%. An earlier speed test found that resolution makes little difference,
  so first try 100% on the laptop with everything in, and add a sharper upscale only if that fails.
- Towards the sun the paving burns out to near white (stand by the signal pole and look south-west).
- From now on result pictures come from the live game, not the preview page.

**Done when**
`node tools/playtest.mjs` also gets on, rides a full lap, parks and gets off, from several random starts; every other check passes;
`node tools/measure.mjs --seconds 60` passes while riding.
