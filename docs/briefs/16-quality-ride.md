# Brief 16: the quality batch

**Status: approved by the owner on 27 December 2026, and built the same evening on the branch `quality-ride`. The outside judge still prefers the reference (see Verdict). The owner rode it and said yes the same evening; the realism batch follows ([brief 17](17-realism-1.md)).**

**Owner's additions when approving:** a little more speed for the vehicles, the bike and the meter must be shown, look for things the videos do not name, "make it more premium".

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
   kerbs and rough patches, slight engine shake, the view leans into bends, the head leads the turn. Top speed 70 km/h (first planned: 60), with braking and safety distances adjusted to it.
2. **Feeling of speed.** Motion blur on road and surroundings, never on the bike. Spray from wet road, drops on the visor, wind, wider view with speed. A switch to turn blur and shake off.
3. **Scooter and rider.** New close-up scooter; the rider sits further back with relaxed arms and shifts his body into bends. Walking and running get smoother starts, stops and turns.
4. **Picture, only what the ride passes.** Richer evening light and colour, road that reflects shop light, headlight beam, no more black windows, goods and people in the shops around the circle, weathered signs.

## Done when
- Same-length clips side by side: a model that built nothing prefers ours for riding, movement and picture. Two rounds of fixes at most.
- `node tools/check-all.mjs` passes, extended with: both views, no wall or body part in front of the eyes, speedometer equals real speed, blur off at standstill.
- 30 frames a second or more on the owner's laptop on mains; battery measured and written down too.
- The owner rides it and agrees. Going live stays a separate yes.

**Not in this batch:** day and night cycle, map, tent, backpack, going live.

## Built
- **Ride** (`core/ride.ts`, `core/chase.ts`, `core/body.ts`): rider's eyes by default, V for the view from behind. Top speed 70 km/h, before 41. Springs for pitch, lean and bumps. Hands really close round the grips, thumb under the bar. The head stops short of walls when leaning.
- **Scooter** (`world/street/scooterFine.ts`): dial with moving needle, mirrors (`look/mirror.ts`: worked out, not a second picture of the street), levers, cables, plate, turning wheels, brake light, indicators, a pool of headlight on the road. Shadow and road reflection use the simple scooter.
- **Speed** (`look/motion.ts`, `look/spray.ts`, `core/meter.ts`): blur from the camera's movement, never on the scooter; spray from the player's wheels and from traffic; drops on the visor; round meter on the screen in the view from behind; B or the button switches blur and shake off.
- **On foot** (`core/player.ts`): starts, stops and turns build up and fade out, with a slight lean.
- **Street** (`look/rooms.ts`, `world/street/openShop.ts`): rooms behind every building window, with shelves, curtains and people, at no triangles; every second or third shop open, with light on the pavement; wet road neutral instead of blue.
- **Traffic**: 41 km/h on straights, before 34. Bends stay as they were: with faster bends the check found contacts with riders.

- **After the judge's rounds:** road with real grain, mended squares, cracks, sharp puddles and worn lane lines (`look/materials.ts`, `world/map/roads.ts`); clouds painted over the burnt-out sky round the sun (`look/light.ts`);
  shivering bar, sway, deeper paint with rain beads, recessed dial, gloves and rain jacket (`core/ride.ts`, `core/body.ts`); less smear from turning than from moving (`look/motion.ts`); leaves in the wind (`look/rain.ts`).

## Verdict of the outside judge (Gemini, two pictures of 8 frames, not told which is ours)

| | Reference | Ours, first | After round 1 | After round 2 |
| --- | --- | --- | --- | --- |
| Riding | 8 to 8.5 | 5.5 | 5 | 5 |
| Speed | 8 to 8.5 | 5.5 | 5.5 | 5 |
| Picture | 7.5 to 8.5 | 5 | 4.5 | 4.5 |

**The goal "a judge prefers ours" is not reached.** Both rounds are used. The marks hardly move although the picture changed a lot, so a mark alone says little; the complaints are more useful. It named the smudged road every time: the cause (soft noise in shine and
puddles) was taken out after the last verdict and has **not** been judged. What is left is mostly shapes: a toy-like scooter and hands, box-like buildings, vehicles that do not sit on the ground. That is the next job, "Everything as real as it can be" in [IDEAS.md](../IDEAS.md).

## Learned
- A new material for each person who joins online stopped the picture for up to 0.75 s. Clothes for the ride are only on the player's own body.
- Soft noise on a road reads as smudges. Use fine grain, hard-edged repairs and puddles with an edge.
- Compare speed with the old version in the same minutes. The laptop's own pace changed by 9 frames a second within one evening, and an old number made the new version look free. Side by side: old 52, new 49.
- The cost is pixels, not triangles: at 60% picture size both reach 58. Blur costs about 2 frames a second, the road mirror about 4.
- `measure.mjs` counted frames of 33.4 to 33.7 ms as late, although two screen refreshes are 33.3. The limit is now 34 ms.
- A name such as `from` for a vertex attribute is reserved in WGSL and stops the whole material.
- Rocketbox shirts have few points near the shoulder. Cut the arms out by "any corner belongs to the arm", or spikes stay.
