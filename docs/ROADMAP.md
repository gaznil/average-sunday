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

## Now
**29 December 2026, evening:** the [blueprint](BLUEPRINT.md) is written; its section 8 holds the order from now on: start menu, carol band with music while driving, court, light and quick, ground work, living town A, character, clock, B, vehicles, C, E, F.

**29 December 2026:** the first version is live at https://averagesunday.gaznil.com, with the owner's yes. Step 6 is not finished: nobody has opened it on a real phone, and voice between players is off (needs a TURN key). Next: [brief 26](briefs/26-play-together.md), [brief 25](briefs/25-the-court.md), [brief 27](briefs/27-the-living-town.md), then the rest of [brief 21](briefs/21-owner-feedback.md), then [brief 22](briefs/22-entrance.md); order in [HANDOFF.md](HANDOFF.md).

**28 December 2026:** the night build is joined and played by the owner. Now: [brief 21](briefs/21-owner-feedback.md), part A first; read [the owner's words](OWNER-NOTES.md). Below is the record before that.

Step 5 works and passes its checks on the owner's laptop, but the owner did not approve it (27 December 2026): the quality is too weak to go live. Now: a **quality batch** (riding, movement, motion blur, picture) against the owner's
reference videos, described in [HANDOFF.md](HANDOFF.md). Step 6 waits for it. The workflow check is done: we keep our own, see [WORKFLOW.md](WORKFLOW.md).

The ride batch is approved (27 December 2026). Now: realism, batch 1 ([brief 17](briefs/17-realism-1.md)), then batch 2 with vehicles and the people in them.

## After step 6
1. Compare the junction with the goal in [VISION.md](VISION.md), list what is not perfect yet, and fix it in batches, until the owner calls the place perfect.
2. More to do there, from [IDEAS.md](IDEAS.md). Suggested first: people who react and talk with a closer camera, first-person view, then car and bus, then shops.
   The first festival is the Christmas party on the Police Maidan, planned in [FESTIVALS.md](FESTIVALS.md); building it waits for its turn.
3. Then enlarge, one area at a time, at the same quality, towards full Kerala.

## Later
Buses, train station, airport, temple festival, homes, more streets.

## The owner's ideas and open points
All ideas are in [IDEAS.md](IDEAS.md); new wishes go there. They join a step only when the owner picks them, so the plan does not drift.
- Drive a car, drive a bus (27 December 2026, named as an example, not ordered yet). The scooter code in `src/core/ride.ts` is the starting point.
- Polish left from step 4: rider sits too far forward, blank number plate, plain rear body, pale petrol-pump forecourt.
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

## 29 December 2026, evening: blueprint first, then agents side by side
From here on the order of building is section 8 of the [blueprint](BLUEPRINT.md), not this page. Done: blueprint (brief 29), start menu (brief 28). Begun: carol band (30), Police Maidan (35), new people (33).
