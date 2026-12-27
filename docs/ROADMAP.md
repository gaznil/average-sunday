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
- Judge everything against the feeling in [VISION.md](VISION.md): small, finished, beautiful in the first second.

## Later
Buses, train station, airport, temple festival, homes, more streets.

## The owner's ideas and open points
New wishes go here first. They join a step only when the owner picks them, so the plan does not drift.
- Drive a car, drive a bus (27 December 2026, named as an example, not ordered yet). The scooter code in `src/core/ride.ts` is the starting point.
- Polish left from step 4: rider sits too far forward, blank number plate, plain rear body, pale petrol-pump forecourt, no horn.
- Try motion blur and headlight beams when a frame has room ([LOOK.md](LOOK.md)).
- For the owner to decide: real shop signs or invented names, and Malayalam on signs. Until then: invented names, no Malayalam.
- For the owner to check: is the sound good? For the owner to bring: own phone photos or a video of the junction, before going public.
