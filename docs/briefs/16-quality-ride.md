# Brief 16: the quality batch

**Status: proposed on 27 December 2026, waits for the owner's yes. Nothing is built.**

**Goal.** Beat the reference game in riding, movement and picture. All four of the owner's videos were watched on 27 December 2026.

## What the videos show
- **Three keyword videos** (snow rally: 12 words, pirate ship: 12, jet: 6). Nearly all their words are already in [LOOK.md](../LOOK.md). What we lack while playing: motion blur, spray off
  the wheels, visible headlight beams. The rally video adds blur after everything else and says "now it feels fast".
- **The game to beat**: a motorbike in open country. Its maker says AI writes most of the code and he models and shades everything himself. The engine is not named. No other vehicle or person appears in the video.

## Side by side

| | Reference | Ours, recorded the same evening |
| --- | --- | --- |
| View while riding | From the rider's eyes, free to look aside | Only from 4 to 5 m behind |
| In front of you | Handlebar, levers, cables, hands, tank, working speedometer | The rider's back |
| Speed | Needle about 30 to 100 km/h | 27 km/h reached in the recording; the code stops at 41 |
| Motion blur | Road edge and grass smear, the handlebar stays sharp | None |
| Things passing the eye | Rain, leaves, spray from the wheels, drops on the lens | Thin rain only |
| Bike movement | Bar and view rock on rough ground | Leans up to 27 degrees, otherwise rigid |
| Bike model | Reads well from half a metre | Smooth blob, blank plate; made to be seen from far away |
| Light | Moving clouds, storm, lightning, night with headlight | One grey evening, dark blue road, black windows |
| World | Empty road | A real junction with traffic, people and shops. **Our advantage** |

Limits of these numbers: reference values are read off a 720p video by eye. Our recording was made on battery with the processor half busy: about 20 frames a second and a minute of loading. Do not compare
that with the 56 measured on mains. The test rider also met oncoming traffic after 13 s and stood still from then on.

## Decision proposed: keep the engine
Nothing in the reference needs another engine. What is missing is a view, a close-up model, movement and effects, and those would have to be made in any engine. A change would mean rebuilding the junction, traffic and online play.
Look at it again only if part 0 fails.

## Parts, in this order
0. **Speed check first, on mains.** Rough versions of the blur and the rider's view, measured with `node tools/measure.mjs --seconds 60 --ride`. Limit: 95% of frames within 33.3 ms. What does not fit gets a cheaper version. Also find out why loading is slow.
1. **Ride from the rider's eyes.** Default view on the scooter; V switches to the view from behind. Handlebar, hands, brake levers and mirrors in close-up; speedometer that works; look aside with the mouse. Weight: the front dips on braking, suspension over
   kerbs and rough patches, slight engine shake, the view leans into bends, the head leads the turn. Top speed 60 km/h, with braking and safety distances adjusted to it.
2. **Feeling of speed.** Motion blur on road and surroundings, never on the bike. Spray from wet road, drops on the visor, wind, wider view with speed. A switch to turn blur and shake off.
3. **Scooter and rider.** New close-up scooter; the rider sits further back with relaxed arms and shifts his body into bends. Walking and running get smoother starts, stops and turns.
4. **Picture, only what the ride passes.** Richer evening light and colour, road that reflects shop light, headlight beam, no more black windows, goods and people in the shops around the circle, weathered signs.

## Done when
- Same-length clips side by side: a model that built nothing prefers ours for riding, movement and picture. Two rounds of fixes at most.
- `node tools/check-all.mjs` passes, extended with: both views, no wall or body part in front of the eyes, speedometer equals real speed, blur off at standstill.
- 30 frames a second or more on the owner's laptop on mains; battery measured and written down too.
- The owner rides it and agrees. Going live stays a separate yes.

**Not in this batch:** day and night cycle, map, tent, backpack, going live.
