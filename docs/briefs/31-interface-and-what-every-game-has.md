# Brief 31: the interface of the whole game, and what every game has

Order: the owner's twenty-fourth message ([OWNER-NOTES.md](../OWNER-NOTES.md)). It fills decision D8 of the [blueprint](../BLUEPRINT.md) and replaces "no panels, no pictures in lists" from his fourteenth message where the pictures below show it otherwise. Take the order and the calm from them, copy no drawing, logo or name.

## What his pictures show
| Picture | What we take |
| --- | --- |
| GTA 6 role-play concept, on foot and on a motorbike (two), and a small third one | The street fills the screen. **Top left:** weather, time, money in one tiny row, under it the place in larger letters. **Bottom left:** a see-through map without a frame, one small message line above it. **Bottom middle:** a row of small slots, a yellow bar for health, a thin second one under it. **Bottom right:** on foot what is in the hand, with its number; riding a thin half ring and large plain digits for the speed, petrol small beside it. **Top right:** the stars of the police. Everything white, small, without boxes |
| Agents: Biohunters | Health as large digits with bars beside the own face; friends as small faces above it; the round map with a north mark; three slots with their keys |
| VRTL (character) | Name, pencil and dice top left; groups down the left (face, hair, body, outfits, accessories, tattoos, details); the person large in the middle in a real room; right a panel with **pictures** to choose from; undo, redo, reset at the bottom; one clear button to finish |
| Sims, khy, inZOI | The same order: groups, person, pictures. The chosen one has a mark. A round floor under the person, arrows to turn. Price and "buy" in the same place as "choose" |
| Potionomics, and from before Call of the Sea and Zelda | A painted scene with one light, the title large, five plain words, the chosen one marked by one small golden thing |

## One design from them (`core/design.ts`)
- Typeface Sunday (shop sign) for everything; digits always the same width. Cream `#ffecba` for words, mango `#ffb02e` only for what is chosen, night `#0b0f0d` for panels at 60 to 72%, red only for danger.
- **On the street no boxes:** words with a soft shadow. **For choosing** one kind of panel: night, see-through, corners 14 px, no line round it.
- One movement (0.32 s, quick start, soft end), one click sound, one mark for the chosen thing.
- Phone sideways first. The map stands top left there, because the left thumb steers at the bottom.

| Screen | Comes in |
| --- | --- |
| Start menu, character, Settings | menu batch (now) |
| On the street: place, time, money, map, speed, offers, messages | the court's first order |
| Health, stars, what is in the hand, wheel to choose it | with living town A and B, in the places kept free for them |

## Orders in this message
1. **Sensitivity in Settings:** steering, looking round with the mouse, looking round with the finger. Now.
2. **The small map:** it turns with the view, which is right, but the arrow in the middle always pointed up, also when person or scooter face another way. The arrow has to show where the body faces, a light cone where the eyes look. Now.
3. **Tools, knives, guns, bombs from the locals:** decision D28 in the blueprint. After fists, health and police.
4. **What every game has:** the list below.

## What every game has, against ours
| | We have | Missing | Comes with |
| --- | --- | --- | --- |
| Settings | quality, sound on or off, voices, subtitles, view, pedals or stick, screen, speed effects | **steering and look sensitivity (now)**, up and down turned round, separate levels (music, voices, street), brightness, size of words, field of view, camera distance, own keys, vibration, buttons for left-handers, colours for colour-blind people, "start again" | court's first order |
| Screen | offers, map, speed dial, messages | health, breath for running, stars, money, clock, what is in the hand, damage from which side, hints that teach once | A and B |
| Map | small and large, places | own mark (zoom with two fingers exists), way to it drawn on the road, friends' names | court's first order |
| Movement | walk, run, ride, drive, drift, ride along | jump, climb, crouch, swim, sit anywhere | A |
| Doing | talk, push, tea, milk booth | wheel to choose from (things, gestures, songs), bag, picking up and giving | A, B |
| Fighting | push, scuffle | fists, block, step back, aim, things D28 | A, then after B |
| Life | purse, tea shop job | shops, jobs, home, phone, garage, day and night | B, C |
| Reasons to return | none | missions, race with times, daily present, medals, photo mode, album of places found | F; photo mode earlier, it is cheap and people post the pictures |
| Friends | streets with code, invite, voice (key missing), 16 people | list of who is here, mark on the map, party of friends who arrive together, gestures together | court, C |
| Pause | Settings with Esc | one pause menu: go on, map, character, friends, Settings, back to the start screen | court's first order |

## Done when
Each screen was judged beside his picture for it, phone sideways first; nothing covers the thumbs, nothing is cut off at 844 x 390, 390 x 844 and 1366 x 768; touch targets 44 px.
