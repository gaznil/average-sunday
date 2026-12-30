# Brief 28: the start menu

**First [brief 29](29-one-blueprint.md)**, the blueprint: the menu leads to the character, the streets, the purse and the settings, so it is drawn after these are thought through together.

Order: the owner's twentieth message ([OWNER-NOTES.md](../OWNER-NOTES.md)), with a picture of the start screen of Zelda: Breath of the Wild. It comes right after the blueprint, before the court and the living town. It takes the place of the menu part of [brief 22](22-entrance.md) and of the start screen in the court's first order.

## What the picture shows (learn from it, copy nothing)
- One painted scene fills the whole screen, dark towards the edges, so that plain words can be read on it without boxes.
- The title is large on the left, the menu is a short list on the right, below the middle, aligned to the right.
- Five words, one under the other, one size, thin and calm. The chosen one gets a soft brush stroke behind it and one small golden sign.
- A thin line under the list, below it the keys (Back, Select), in the corner a tiny line.

## The menu
| Line | Does |
| --- | --- |
| **Play** | the public street; everybody gets in, new streets open by themselves (up to 505 with 16 each) |
| **Friends only** | makes a private street and shows its code and "Send invite" |
| **I have a code** | six letters, then in |
| **Your character** | what the start screen offers now: person, clothes, colours, name, weather |
| **Settings** | the same panel as in the game |
Apart from these, small, at the bottom or the side: **Follow @gznl.ai** (Instagram), **Visit gaznil.com**, Credits. "Market me slightly": one quiet line, "A game by Gaznil", never a pop-up and never in the way of Play. Links open in a new tab.

Already there: `features/menu/where.ts` (Public street, Friends only, I have a code), `online/room.ts` (make, look, enter, invite), `features/menu/panel.ts`, `lobby.ts`, `core/settings.ts`. Mostly a new order and a new look.

## The scene behind it (twenty-first message)
**Animated, like a live scene, and not thought of as a Kannur scene: the picture of a high-end game.** So not the still picture of the junction from today. One strong idea with depth and one light: something always moves (wind in leaves, light shafts, mist, water, birds, cloth, a slow camera), it answers the finger or mouse a little, and the choice of a line changes the scene gently. Collect five to eight start screens of premium games that move, say what makes each strong, make three rough ideas, show the owner the best as a short moving sample before finishing it.
Limits: the start screen must stay light on a phone (today 108 MB of memory, 5 to 8 s), stop moving when the system asks for less motion, and not hold up Play. Ways to compare: a real 3D scene of few parts, painted layers with depth, a short loop as video. The player's own character should be seen in it or one touch away.

## Rules
- It is the first screen of the one new design for all screens ([brief 29](29-one-blueprint.md), "The look of all screens"): the owner is not satisfied with those of today.
- Phone sideways first (844 x 390), then upright, then computer. Neat, not stretched, not full: his seventeenth message.
- Mouse, finger, arrow keys with Enter and Esc. Touch targets 44 px. Key hints only with a keyboard.
- Typeface and colours of the game (cream, mango, the shop-sign letters). No boxes, no icons in the list.
- Load `frontend-design` and `impeccable` first and read the owner's taste notes.

## Done when
`tools/menu-check.mjs`, `tools/touch-check.mjs` and `tools/menu-views.mjs` pass and nothing is cut off in any size; Play needs one touch; an invite link leads straight to that street; the pictures were judged beside the reference. Then ask the owner for a yes: every deploy needs its own.

## How many can play
Until 29 December only 128 people got into the public side (8 streets). Now the next streets open as people come, tested with 200 at the door. In one street a computer cannot draw 1,000 people, so they are spread over streets of 16.
**The free Cloudflare plan is the real limit:** 100,000 requests a day, 20 messages count as 1, a moving player sends 8 a second. 1,000 people moving use it up in about 4 minutes, one full street in about 4 hours; afterwards everybody plays alone. The paid plan (5 dollars a month) includes about 40 minutes of 1,000 people moving, then roughly 0.60 dollars an hour for them (calculated from the price page of 23 December 2026, not measured). Only the owner can switch it on, best before a post that brings many people.

## Result, 29 December 2026 (built, not live yet)
A hill at the edge of the town with kites, in sun, evening and rain; the wind, grass, clouds and kites move, the picture follows the mouse a little. Five lines, a character page with pictures, the player stands in the scene. Files: `src/features/menu/` (`hill.ts`, `kite.ts`, `home.ts`, `lobby.ts`, `panel.ts`, `style.ts`).
Checks: `menu-check`, `settings-check`, `touch-check`, `map-view-check`, `arrival-check`; pictures `node tools/menu-views.mjs` with `tools/menu-sheet.py`, posture `node tools/menu-stance.mjs`, speed `node tools/menu-speed.mjs` (56 to 60 pictures a second on the build laptop), memory 99 MB of 108.
A second opinion gave 5 of 10 beside the reference games; arm, side light, sun, kites behind words and the sideways phone were put right after it. **Still rough:** puffy jacket shoulders and gaps at its collar, grey hair like a paper cap, coat without folds, caps too big (all wait for the new people, brief 33); the tiles show standard colours, not the chosen ones; rain looks like dusk. **Not checked:** a real phone.
