# Street interactions and vehicle takeovers

Use E at the nearest door, E to get out, and V to switch between the cabin and the chase camera. A driver brakes when approached at up to 3.2 m/s. A stopped vehicle stays at its exit position and can be taken again. The traffic controller treats it as an obstacle and recovers it if it holds up a queue. Parked and moving vehicles share IDs, model dimensions, and collision boxes.

F starts talking and walking away ends the conversation. G plays the shove over locomotion. Social interactions send the same `talk`, `shove`, `bump`, and `take` events on `game.events`.

The room still receives the existing `take` and `return` actions. The room validator has to accept the added fleet IDs and reach the longer cabins before it can grant every vehicle online. Existing moving IDs stay in their original slots.

Run `node tools/people/take-check.mjs` for the hidden-browser regression. Set `TAKE_PICTURES=1` to save the side and cabin pictures in `captures/`.
