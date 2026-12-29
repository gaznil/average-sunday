# Brief 29: one blueprint for the whole game

Order: the owner's twenty-first message ([OWNER-NOTES.md](../OWNER-NOTES.md)): don't add things one by one without looking at what they do to the rest. Everything is connected; everything goes through one blueprint. **This comes before every new feature**, also before the start menu is built ([brief 28](28-start-menu.md)).

## What to make
`docs/BLUEPRINT.md`, short enough to be read at the start of every chat. No game code.
1. **The systems and what each owns**, one owner for each fact: person (looks, name), health, purse and belongings, vehicles (petrol, plate, owner), clock and weather, law (police, challan), people of the street, phone and family, home, missions and race, places, online, sound, screens and controls, settings. For each: where it lives in the code now, or "not built".
2. **Who touches whom**: a table of systems against systems. Each filled field says what passes between them and what happens when both act at once.
3. **What every feature must answer before it is built:** on foot, riding, riding along, in the tea shop; alone and online (who decides, what is sent, what a cheater could do); phone and computer; what is saved and how old saves are read; day, night, rain; cost in triangles, download, memory and messages; which key or button, and what else uses it; the start menu and Settings.
4. **Conflicts found now**, each with a decision.
5. **The order of building** that follows from it, for [brief 27](27-the-living-town.md) A to F, the character below and the menu. Change the order in ROADMAP and brief 27 where the blueprint says so.

## Conflicts already seen, to be decided in it
- The look of a person travels online as one text of at most 24 characters. Many more choices do not fit: a new, versioned format, old saves still readable (`src/core/avatar.ts`, `server/index.ts`).
- Costumes to buy against everything free on the start screen: what is free, what costs, and is the purse saved.
- Free choice against the five real characters, whose looks are fixed. Free choice against names that fit the person.
- Hair against helmet, cap and headscarf; beard against headscarf; sunglasses against the helmet visor; long clothes against seats and climbing.
- Health, hospital and home against where a player arrives, and against friends' streets that close.
- Police, petrol and challan when two players share a vehicle. Purse and fights must be decided by the server or they can be cheated.
- A shared 24-hour clock online against the weather each player picks.
- Phone buttons: jump, climb, fight, call and drift do not all fit. One set for each situation.
- More people, looks and vehicles against the triangle limit and an 18 MB phone download that is already slow.
- 16 in a street and the daily allowance of the server against a phone call to somebody in another street.

## The character: everything a person can choose
Goes into the blueprint as one system, then gets its own building brief.
- **Body:** height, build, shoulders, belly, age, skin tone. **Face:** shape, nose, eyes and their colour, lips, ears, jaw, moles, dimples.
- **Hair:** style, length, colour, grey, curls, bald, oil shine, jasmine flowers. **Eyebrows:** shape, thickness, a cut. **Beard and moustache:** many, the Kerala moustache too.
- **Clothes** as separate pieces: shirt, T-shirt, kurta, churidar, sari, mundu (folded or long), lungi, jeans, shorts, jacket, football shirt without real club badges; pattern and colour of each. Own costumes put together and saved under a name.
- **On the feet:** chappals, sandals, shoes, boots, barefoot. **On the person:** sunglasses, spectacles, watch, chain, rings, earrings, nose stud, bangles, thorthu, bag, cap, headscarf styles, turban, helmet, umbrella.
- **On the skin:** tattoos (place and motif), mehndi, sandalwood paste, kumkum, scars.
- **How they are:** walk, way of standing, voice, laugh, greeting.
Way to look for first: one body for men and one for women with sliders (morph targets) and pieces that fit both, instead of ready-made people. Check licence, size on a phone and look beside the people of today before deciding. Nobody can be undressed below shorts or an undershirt.

## Music while driving (twenty-second message)
- Music plays by itself as soon as you drive; one button turns it off and on, and the choice is remembered. Five songs, carol band songs, which **the owner shares in the new chat**; a small, beautiful way to choose the song.
- To decide in the blueprint: which button on a phone (the driving row is full: Drift, Horn, View, Get off) and which key; music against engine, horn, street voices and voice chat (it goes quieter when somebody speaks); whether people riding along and people outside hear the same song at the same moment; a level of its own in Settings; the tea shop radio and the band in the street stay as they are; what plays when you get out.
- Before a song goes on the public site: ask the owner once whose recording it is. A recording of others needs their permission, also a carol whose tune is free. The files stay out of this public repo, small (about 1 MB each) and loaded only when a song starts.

## The look of all screens (twenty-second message)
**The owner is not satisfied with any screen of today: all must look premium**, not only the start menu. So one design for everything, decided once: type, sizes, spacing, colours, sounds of the buttons, movement, for the start menu, character, song choice, Settings, map, speed dial, phone buttons, offers ("E Get off"), messages, friends' streets, loading. Study five to eight high-end games, make two or three directions, show the owner the best on real screens (phone sideways first), then rebuild every screen in it. This is also the court's first order ([brief 25](25-the-court.md)): do it once, not twice.

## Done when
A builder who reads only the blueprint can say for any wish of briefs 27 and 28 what it touches. Somebody who did not write it (the court's Emperor, once he exists) tried ten wishes against it and found no conflict left without a decision. The owner gets the result on half a page in plain words.

## Result, 29 December 2026
[BLUEPRINT.md](../BLUEPRINT.md) is written. An agent who had not written it put ten wishes through it and checked the claims against the code:

| Wish | Found | Now decided in |
| --- | --- | --- |
| Climb onto a moving bus with a friend | nothing decided | D27 |
| Buy a jacket, then be Gandhiji | "free everywhere" was wrong | D3, D4 |
| Jump the red light with a friend behind | nothing for the friend | D21 |
| Health 0 while the friends' street closes | which hospital? | D14, D26 |
| Music in the car, a friend speaks, the band is near | clear, one sentence unreadable | D18, D24 |
| Race and rally on the same road | two answers | D16 |
| Phone rings in the middle of a fight | nothing decided | D19 |
| Petrol gone in the middle of the circle | two answers | D14 |
| An old page meets a new look | **wrong: today's page would overwrite the look** | D1, D12 |
| Rain at night, alone and with friends | rain counted as an hour | D13 |

Also put right: 15 saved entries, not 13; the phone's steering and voice button were missing in the table; about fifteen wishes that were named nowhere now have their place in section 9. Not checked again by a second reader after the corrections.
