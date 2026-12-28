# Brief 21: what the owner found when playing (28 December 2026)

Read [the owner's exact words](../OWNER-NOTES.md) first. This brief sorts them and says where in the code each thing sits. "Read" means found by reading the code, **not yet reproduced**: reproduce it before fixing it.

## How the owner wants it done
1. **Study references first**, properly, and write down what was seen. The owner knows this was skipped too often. For every element: 2 or 3 real references, plus how the best open-world games solve it (learn, never copy content).
2. Get a rough version working. Zoom in and compare it with the reference, side by side, same view. Fix what is off. Look again.
3. "Done" is a first draft. Then a second opinion from an agent that did not build it. Fix what it finds; no second full pass.
4. A question comes up: make the best call, write it under "Calls to review" below, go on.
5. Final message: what still feels rough, and what could not be checked.

Small things count: one fake tree or the water on the road is noticed. Use ready tools and libraries before building by hand: search the index of the public repo `gaznil/finds` (malparit-bcn, "20 repos", "Browser 3D games in 1-2 days", realistic MIT humans), [RIVAL-GAME](../RIVAL-GAME.md), [TECH-DECISIONS](../TECH-DECISIONS.md), then GitHub and what game developers say publicly. Check the licence of everything.

## A. Broken, first
| Owner's point | What is known | Where |
| --- | --- | --- |
| First person on the scooter | In the picture the character's own clothes fill half the view: open jacket flaps and the scarf stand in front of the lens. Read: `eyes(true)` hides parts of the body mesh; the newer costumes seem not to be covered. Test all 8 bodies with every top, on foot, scooter, looking down and aside | `src/core/body.ts` `eyes()` near 1216 and 1607, `src/core/ride.ts` 601 to 640 (`EYE`, `DOWN`, `WIDE`) |
| The world ends | Same picture: at Taluk Bus Stop the road stops at a row of bushes on bare ground. Needs a believable end: road going on into trees and houses, a bend, a barrier with police or road works | `src/world/map/`, `src/world/street/ground.ts`, `lots.ts` |
| Shaking when riding | Read: made on purpose, camera shake plus sway plus heave. Take most of it out by default and keep only what follows real bumps | `ride.ts` 620 to 636; the `calm` switch |
| Laggy | 40 fps on High on the Iris Xe. Look for uneven frames, not only the average: shader compiles, shadow and mirror redraws taking turns. Goal 50+ on High | `tools/profile.mjs`, `tools/measure.mjs`; mirror and shadow first |
| "Sometime dont moving" | Not understood. Candidates: a hold left behind (`input.holds`: social, borrow, hotel, map, menu), scooter blocked at an edge, the online room refusing a move. Write a long random test that fails when input gives no movement for 2 s | `src/core/player.ts` holds, `ride.ts` `unstick`, `tools/playtest.mjs stuck` |
| Vehicles can be taken only sometimes | Read: only a car or autorickshaw, only when it has stood still for 0.35 s, only from beside the door. Buses, goods carriers and riders on two-wheelers never | `src/people/social.ts` `beside()` line 114, `src/features/social/vehicle.ts` |
| Cannot run while pushing | Read: a push sets the hold `social`, which stops all walking until the scene ends | `src/features/social/index.ts` 27 to 60, 112 |
| Buttons overlap | In the first picture the "Speed effects" button lies under the message button | right top corner, one row for all features |

## B. Voices and dialogue
- People speak aloud: Malayalam and Manglish, different voices, from where they stand, lips or jaw moving, subtitles stay. Today it is text only.
- First test three ways with the same five lines and let the ear decide: recorded lines made beforehand with a good Malayalam speech tool, an open model, the browser's own voice (weakest, differs per device). Check licence and price for use in a public game; paid credits need the owner's yes. Files made beforehand cost nothing while playing.
- Found 28 December, not tried yet: [indic-tiny-tts-malayalam](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-malayalam) (CC BY 4.0, so usable in the game with a credit; one woman and one man; runs on a processor without a graphics card; reads Malayalam script and also has a Manglish word list). Two voices are few: pitch and speed make more. Its base, AI4Bharat Rasa, was recorded with feelings. Not allowed: Meta's mms-tts-mal (no commercial use).
- Dialogue like the big open-world games: short, overlapping, reacting to what the player just did, remembering him, different per character. Write it by character, not one shared list (`src/people/dialogue.ts`).
- Swearing: the owner wants it. Real street annoyance is fine; nothing about religion, caste, sex, looks or origin, and children never take part.

## C. People
- **Fight and flight:** each person has a temper: laughs it off, shouts, shoves back, chases, fights, runs, calls others. The player can run, dodge, shove and hit back at any time. No weapons, no blood.
- **Pushing and falling** look cheap. Read: falling is one tilt of the whole body (`src/people/index.ts` 85). Use real motion clips (stagger, fall, get up) with matching licence, or a physics body blended with clips.
- **Any vehicle** can be taken, also moving slowly, with a proper door or pull-out move and a driver who reacts.
- **Faces and hands:** the present people are not the best possible. Find out what the source models offer above the version used now, then skin, eyes, hair and hand shape. Say honestly what this laptop can carry.
- **Clothes:** fit like cloth, not paint: thickness, folds, hems, own shape at shoulder and waist. More kinds, men and women, plus jewellery (gold chain, bangles, jhumka, ring, watch, jasmine).
- **All movements:** jump, climb a kerb, crouch, sit, lean, turn on the spot.

## D. The same quality near and far
A far bus must not look like a toy that changes when it comes close. Read: vehicles have only two versions (`vehicleGeometry(shape, far)`, `src/world/traffic/index.ts` 423 and 470 to 490), people switch at 12 m (`nearLOD`, `src/people/index.ts` 11). Put a middle version in between, keep colour, outline, windows and wheels equal in all, blend the change. Test: film an approach from 80 m to 3 m; no visible jump.

## E. Small life and sound
- Crows hop, look and fly off when somebody comes near, and land elsewhere.
- Carol singers: walk up and ask for a song or a beat. The owner will supply music: make a folder and a small list so that a file only has to be dropped in. Only music with the right to use it goes online.
- The sound before the game starts is a thin, windy hiss "like old radio". Cause not found yet. Replace it with a real morning: crows, distant temple or mosque, tea shop, bus horn, or a short music theme. Compare all sound beds by ear and level.

## F. The place
- Water on the road and trees look fake: rebuild both from references. Greenery round two on `n-places` was left out (see HANDOFF).
- Places are not accurate enough: check every building of Caltex against the map and openly published photos, list what is true and what is invented.
- More than one shop to enter. Same room kit as the tea shop: bakery, textile shop, barber, medical shop, one by one.
- Light: clear morning sun as a choice, strong contact shadows (the judge's third point, HANDOFF).

## G. Online
Not live yet: it runs only on the owner's laptop. When live, people open one link, choose a character and arrive at the circle; a room link brings friends together. Needs the owner's clear "go live", a Cloudflare sign-in, a key for voice between players, and the name question of the tea shop. Phone: test on a real one.

## H. Second message, 28 December 15:10 (after part A)
| Owner's point | What it means here |
| --- | --- |
| The blue stall is **Milma** | `stalls[0]` at (28,-37): blue Milma booth. Tea and cigarettes to buy, people smoking on benches beside it, "no Google Pay" said by the seller |
| The big tree | A grown rain tree over the auto stand (27 to 35, -23): crown and shadow cover the area drawn in red in picture 4, from the stand over the road to the kerb where the player stands |
| Birds in it | White birds and pigeons; under it now and then a dropping lands on the player's head, with a real reaction and lines from those who see it |
| Scooter on the island, crossed out in red | The free scooter at (11.5,-22.6) does not belong there: moved to the roadside |
| Plain 3D a little farther away | Part D, for everything: vehicles, people, trees, houses |
| (third message) A few steps back everything gets plain; circled: trees, riders, autorickshaw, cars, kerb corner, hut | Part D first, then those objects one by one, compared with real photos |
| Speech | Part B: every character his own lines and voice, real Kannur slang |

## Order
A, then voices (B) and the fight and vehicle part of C together, D, faces and clothes, E, F. Go live after A at the earliest, with the owner's yes; much of the rest can follow live. Codex and Gemini build, one lane per row, no two on the same files; the lead joins and checks. Every batch ends with: checks, speed on the Iris Xe, a side-by-side picture, a judge who did not build it.

## Calls to review
- Fighting is now wanted, more than the "comic pushing" of [VISION](../VISION.md). Decided: fists and shoves, no weapons, no blood, no children.
- Swearing yes, slurs no.
- **The scooter's shake is gone completely**, not just smaller. What is left follows the road and the kerb.
- **The world ends at police checkpoints** on all 13 roads: barrier, cones, a wall, and behind it the street goes on into haze. The barrier lifts for traffic but not for the player.
- **The picture gets a little less sharp by itself** when the laptop falls under about 50 pictures a second (down to three quarters), and sharp again when there is room. Smooth was the complaint, so smooth wins.
- **Small, thin and far things are left out of the wet road's reflection.** Nobody finds them there, and it saved time in every picture.
- **Every vehicle can be taken**, also the bus, the goods carrier, two-wheelers and parked ones. It must stand or roll slowly. A left one stays there, the traffic queues, and after a while it is cleared away out of sight.
- **When a scooter cannot move, the screen says why.** The random test found it standing against an edge with full throttle and no word about it.
- **Buttons:** one row along the top, view and quality left, everything else right.
