# Roadmap

A step is done only when its check passes. If time runs short, cut from the bottom, never from the look.

Steps 1 to 4 are done and approved by the owner (step 4 on 27 December 2026). A "gate" is the check at the end of a step.

| # | Step | Done when |
| --- | --- | --- |
| 1 | Look | Real reference photos collected, one target picture approved |
| 2 | Speed test | One street and one walking person hold 30 fps on an Intel Iris Xe laptop at 1080p window size |
| 3 | The scene | Light, rain, sound and people with routines; a separate critic finds no major fake-looking item beside the photos |
| 4 | One ride | Enter, drive, park and leave without getting stuck |
| 5 | Online | Two browsers see and hear each other; mute, block and report work; the game still plays solo if online is down |
| 6 | Live | Opens from the public address on a computer and a phone. The phone needs touch controls, which do not exist yet |

## Now, between steps 4 and 5: one short workflow check
Asked for by the owner on 27 December 2026. It must not delay the plan.
- Read, do not install first: `garrytan/gstack`, `cursor/plugins` (folder `pstack`), `mattpocock/skills`, `karpathy`, and a few other proven agent workflows on GitHub.
- Compare them with [WORKFLOW.md](WORKFLOW.md) on time and tokens per finished step for this game. Switch, or take over a single idea, only if it is clearly faster. Otherwise change nothing.
- Install one only if it is really useful now; note the rest as saved finds.
- Result: one system that the next chats follow without thinking about it again: brief, parallel lanes, one command for all checks, judges, one result, notes saved.
  Keep it general enough to reuse for another game, because everything here is open source.
- Judge everything against the feeling in [VISION.md](VISION.md): small, finished, beautiful in the first second.

## After step 6
1. Compare the junction with the goal in [VISION.md](VISION.md), list what is not perfect yet, and fix it in batches, until the owner calls the place perfect.
2. More to do there, from [IDEAS.md](IDEAS.md). Suggested first: people who react and talk with a closer camera, first-person view, then car and bus, then shops.
   The first festival is the Christmas party on the Police Maidan. Plan it, with its research, right after the workflow check, as a brief only; building it waits for its turn.
3. Then enlarge, one area at a time, at the same quality, towards full Kerala.

## Later
Buses, train station, airport, temple festival, homes, more streets.

## The owner's ideas and open points
All ideas are in [IDEAS.md](IDEAS.md); new wishes go there. They join a step only when the owner picks them, so the plan does not drift.
- Drive a car, drive a bus (27 December 2026, named as an example, not ordered yet). The scooter code in `src/core/ride.ts` is the starting point.
- Polish left from step 4: rider sits too far forward, blank number plate, plain rear body, pale petrol-pump forecourt, no horn.
- Try motion blur and headlight beams when a frame has room ([LOOK.md](LOOK.md)).
- For the owner to bring, if possible: own phone photos or a video of the junction. They help the look. What the screen recording informed stays: decided by the owner,
  who heard the concern about Google's terms twice (27 December 2026). Do not raise it again. The rule stays: look only, copy nothing.

## Decided by the owner on 27 December 2026: two extra lanes in the step 5 batch
They touch other files than the online work, so they run beside it.
1. **Premium sound.** "Like a premium game." Goal: close your eyes and you know where you are. Scooter engine that follows the throttle, brake, kerb bump, stand and helmet;
   horns, passing vehicles with depth, crows, rain by surface, steps, tea stall; quiet sounds for the buttons; a careful mix. Real recordings with a clear licence only, listed in
   `CREDITS.md`. The start is [brief 11](briefs/11-sound.md). Done when `tools/audio/check.mjs` passes and the owner says it sounds right.
2. **Real shop names.** Take them from OpenStreetMap (`data/osm-caltex.json`, about 25 named shops and offices within 130 m, some with Malayalam), on the building where they really are:
   Sheen Bakery, Golden Dish, Milma, Lakshmi Medical Supplies, Indian Coffee House and so on. Plain hand-painted lettering, no copied logos. Not from the Google recording.
   Names the map lacks: from the owner's own photos or from the owner. Real names never go on anything unflattering or made up. Unknown plots keep an invented name.
