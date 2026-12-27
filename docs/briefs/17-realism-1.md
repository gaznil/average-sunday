# Brief 17: realism, batch 1

**Status: plan, challenged by Astra and corrected, waiting for the owner's yes.** Read [HANDOFF.md](../HANDOFF.md), [CALTEX-TODAY.md](../CALTEX-TODAY.md) and [CONVENTIONS.md](../CONVENTIONS.md) first. Branch `realism-1`, from `main`.

**Goal, in the owner's words:** the scooter "must look like a scooter that exists in the world", first and third person with a toggle, a premium map at the bottom left with place names and real road names, the petrol pump
beside the circle, working signals, better road edges, and every famous spot of Caltex.

## Order: three parts, each shown to the owner when it passes
Astra asked for smaller deliveries, and it is right: the scooter must not wait for the signals.
- **Part 1: scooter, view toggle, map** (lanes 1 and 3). **Part 2: junction, pump, edges, signals** (lane 2, points 1 to 4). **Part 3: famous places** (lane 2, point 5).
- One pull request per part. At most two builders at once: the laptop ran out of memory on 27 December.
- Committed first, before any lane starts: `street/scooterSpec.ts` (axles, pivots, grips, hips, eye and lamp points, read by ride, rider and traffic), and in `core/main.ts` one place that owns view, body visibility and player position
  for the map. Only the joining lead edits `main.ts`.

**Lane 1, scooter (first and most important).** Claude shapes and materials, Astra judges.
- Real measurements of the most common family scooter in India (Activa class; two specification pages agree): 1833 mm long, 677 wide without mirrors, 1165 high, wheelbase 1260, seat 765, ground clearance 162, tyres 90/90-12 front and
  90/100-10 rear, so the two wheels differ (radius about 233 and 217 mm). Ours has equal wheels of 215 mm.
- References: three openly licensed photos on Wikimedia Commons (`TVS Jupiter Scooter.jpg`, `Suzuki Access 125, 2023.jpg`, `Suzuki access 125.jpg`). A shape of our own in that class, no brand or logo.
- **How:** a new `street/scooterShell.ts`. Cross-sections along the length, each with its own shoulder, waist, crown and underside, joined to one skin; hard creases only where a panel ends. Today's `pod()` scales one round section, which is why the body looks
  inflated. All detail levels come from the same sections. Keep the merged paint of `traffic/index.ts`; its `dress()` overwrites texture coordinates, so no picture textures on the body.
- **First check, before any detail:** the plain grey shape must already read as a real scooter from the side, front and back.
- One smooth body with real panel gaps instead of stacked round parts: front apron, handlebar cover, floor board, side panels, seat with stitching, grab rail, tail lamp, engine and exhaust, telescopic fork, foot stand, plate, tyre tread.
- Same scooter for the owner's ride, for parked ones and for traffic, in three detail levels.
- Rider: sits further back, longer arms, hands that look like hands.
- Check: measurements within 3% of the specification. Outlines beside the photos are judged by eye, since three different models in perspective cannot prove 3%.

**Lane 2, the junction as it really is.** Sol builds, Astra the traffic logic.
1. Road in the circle: grey interlocking blocks, uneven seam to the asphalt of the arms.
2. Road edges: chipped kerbs, soil and gravel band round the island, dust and ragged asphalt on the west road, rails and barricades where they stand.
3. Indian Oil as an open station you can ride into. The false wall and building go. Bharat Petroleum to its mapped place.
4. Four working signals with red, amber and green. Traffic stops and goes by them, people cross on them, and nothing jams. 
   Known traps in the present code: `routes.ts` has entries from north, north-west, west and south but none from the east, so map each head to a real lane first. The order in `drive.ts` (`minds()`) can run in a ring where three vehicles
   each wait for the next. `zebra.ts` knows one crossing and tries again after seven seconds, which would fight the signal.
   Smallest safe design: a new `traffic/signals.ts` with one clock, one approach green at a time, amber, a moment of red for all, then people. Nobody enters without room behind the exit for a whole bus; whoever is past the line may always clear.
   `ringBusy()` stays. **Simulate it without pictures first**; poles and lamps come after it passes.
5. Famous places: NS cinema, KSRTC bus stand, own fronts for the known offices, the missing shops from the list. Names from OpenStreetMap only, or from the owner.

**Lane 3, view and map.** Sonnet builds.
- **View:** V and a button on the screen, on foot and on the scooter, with a smooth change. The choice is remembered. On foot in first person: own body when looking down, steps in the view, never inside a wall.
  V is used twice today: online it also switches the microphone. The microphone moves to T.
- **Map, bottom left:** rounded, slightly tilted, turns with the player, zooms out with speed. Roads, circle, buildings, green, own arrow, free scooters, other players, small signs for fuel, food, bus, bank. Name of the road and place you are on,
  fading in when it changes. M opens the big map with all names. North mark. Our own design, in the colours of the game.
  Road names as in OpenStreetMap: NH 66 with its highway names, Caltex Circle (Gandhi Circle). Roads without a name there stay nameless until the owner names them.
  Drawn from `data/osm-caltex.json` once per size, then only moved and turned, so it costs the graphics chip next to nothing.

## Batch 2, after the owner's yes to this one
Autos, buses and cars with **people inside**, then building fronts and hoardings, trees and wires, people and clothes. Same method, one element at a time.

## Done when
- `node tools/check-all.mjs` passes, with new parts: both views on foot and riding, map position equal to real position, no car over a red line, 20 random starts of traffic for 10 simulated minutes without a jam (waiting at red is not a jam), riding into the pump and out again.
- Speed, on mains, old and new version in the same minutes: 95% of frames within 34 ms, measured at a fixed picture size, and at most 2 frames a second slower than today (that is only 0.9 ms). Biggest risk: fine scooters repeated in traffic with shadows, so far ones stay cheap. What does not fit gets cheaper, not left ugly.
- Neon, not told what is ours, names the scooter as a real scooter type and finds no major fake thing on it. Two rounds of fixes at most.
- The owner rides it and says yes. Going live is a separate yes.

## Not in this batch
People in buses and cars (batch 2), places beyond 150 m, festivals, going live.
