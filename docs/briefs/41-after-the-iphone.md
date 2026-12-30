# Brief 41: after his first evening on the iPhone

From the owner's forty-second message ([exact words](../OWNER-NOTES.md)). **Nothing here is started.** Publishing it needs a new yes.

| # | Work | Done when |
| --- | --- | --- |
| 1 | **Police Maidan and the lit tree go live** ([brief 35](35-police-maidan.md), state and next steps at its end on branch `n-maidan`, folder `.worktrees/street`) | `n-dress` joined in, checks pass, pictures looked at, live. Its `traffic/check` failed on one front contact in 20 runs: run it again first, the check on `n-dress` has since stopped blaming the traffic for a rider who overtakes and cuts in |
| 2 | **Rooms of the shops** ([brief 38](38-shops-and-rooms.md), "Rooms seen": notes for 12 shops, none built) | first the Indian Coffee House on the north road, then in the order written there |
| 3 | **Offers leave the middle of the screen**, computer and phone | see below |
| 4 | **A bus can push its way through** at the auto stand in front of Milma | see below |
| 5 | **Voices on the first visit** on an iPhone | see below |

## 3. Where the offers go
He sees them over his own character: "Esc Stop", "E Ask for a song", "Talk", "Push", and in a vehicle a second "Get out". Look first, as he asks, at how big games place them, on a computer and on a phone, with pictures, then choose one rule for the whole game.
- **Phone:** one button for each act. What is at the right thumb already (Talk, Push, Ride, Get off, Get out) is never shown a second time. An offer that has no button yet (Ask for a song, Stop, Order) appears in the thumb group, not in the scene.
- **Computer:** all offers in one fixed place away from the character and the middle, one under the other, never two groups.
- **Files:** `src/features/social/speech.ts` (`#social`), `src/core/prompt.ts` (`#use`), `src/features/christmas/carol.ts` (`#carol-prompt`, `#carol-stopkey`, `#carol-call`), `src/features/social/vehicle.ts` (`#aboard`), `src/features/hotel/menu.ts`, `src/features/milma/menu.ts`, `src/features/touch/controls.ts`. One place should own them all.
- **Check:** with every kind of offer on show, on a computer and on a phone held sideways and upright, no offer lies over the character or in the middle third of the screen, and no act has two buttons.

## 4. The bus at Milma
The road is narrow there; between the barrier in the middle and the waiting autos his bus stood still and the game told him to reverse. He expects a bus to hit them and go on. Autos, scooters and cars should be shoved aside by a heavy bus, by weight, slowly and with a sound; walls and the barrier stay solid. Also look whether the auto stand leaves a bus enough room at all: the real road does. `crash-check` has one old failed cell of the same kind (a bus at 5 km/h beside a building never moves). **Check:** a bus drives past the stand from both sides, and with an auto put in its way it pushes it aside and goes on.

## 5. No voices on the first visit
On his iPhone nobody spoke after the first opening; after a refresh they did. Cause not looked for. To look at first: sound on an iPhone only starts inside a touch (is it woken on Play, before the street is loaded, and again after a pause?), and whether the recordings are still loading when the first person speaks. **Check:** a first visit with an empty store and a slow line, Play once, the first line is heard.

## Full screen on an iPhone (answered)
Apple does not let a website fill the screen on an iPhone (videos only; on an iPad and on Android it works; checked 30 December 2026, WebKit bug 206854 is the open wish). Two ways for the player: **Share, Add to Home Screen**, then open the game from there; or in Safari the page menu in the address bar, **Hide Toolbar**, which leaves a thin strip. The hint stands only in the settings, where he did not see it: show it once at the first start on an iPhone.
