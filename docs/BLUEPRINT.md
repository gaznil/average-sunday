# Blueprint: how everything in the game fits together

Made 29 December 2026 from the code and [the owner's words](OWNER-NOTES.md) ([brief 29](briefs/29-one-blueprint.md)). **Read this before building any feature, and change it here first when a decision changes.** Decisions are numbered D1, D2 and so on, so that a brief can point at them. A decision the owner has not seen yet is marked (to review).

## 1. The systems: one owner for each fact
Nobody else keeps a copy of a fact. Whoever needs it asks its owner.

| System | Owns | Today | Goes to |
| --- | --- | --- | --- |
| **Person** | body, face, clothes, things worn, name | `core/avatar.ts`, `costumes.ts`, `body.ts`; 13 people, 8 choices | look format 2 (D1 to D7) |
| **Health** | 0 to 100, how it was lost | not built | `core/health.ts` |
| **Purse and belongings** | rupees, clothes bought, petrol, home, vehicles owned | `features/hotel/purse.ts`: rupees only | `core/purse.ts` |
| **Vehicles** | who drives which, petrol, plate, damage | 37 numbered vehicles in `world/traffic`, 3 free scooters in `core/ride.ts`, taking in `features/social/vehicle.ts` | same |
| **Clock and weather** | time of day, sky, rain | chosen on the start screen, stands still; `look/light.ts` | `core/clock.ts` (D13) |
| **Law** | offences, police, challan | not built | `features/law` |
| **Street people** | 28 places, their ways, tempers, lines | `people/roster.ts`, `social.ts`, `dialogue.ts` | same, with shifts (D15) |
| **Occasions** | what happens sometimes: carol band, star, rally, march, race | `features/christmas/carol.ts` only | one timetable (D16) |
| **Phone and family** | contacts, calls, their lines | not built | `features/phone` |
| **Home** | which door is mine, what is inside | not built | `features/home` |
| **Missions** | what is open, done, earned | not built | `features/missions` |
| **Places** | rooms you can enter: tea shop, Milma, later grocery, hospital, cinema | `features/hotel`, `features/milma` | one folder each |
| **Online** | who is here, who holds what | `online/`, `server/` | same |
| **Sound and music** | everything heard, and what goes quiet for what | `audio/`, plus two outputs beside it (voices, carol band) | one output (D18) |
| **Screens and controls** | keys, buttons, offers, panels, the design | in about ten features, each with its own style | `core/design.ts`, `core/use.ts` (D8 to D11) |
| **Settings** | what the player set | `core/settings.ts` | same |
| **Save** | everything kept between visits | 15 separate entries without a version | `core/save.ts` (D12) |

## 2. Who touches whom
What passes, and who wins when both act at once.

| | Person | Health | Purse | Vehicles | Law | Street people | Online |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Health** | limps under 30, never dies | | hospital costs, but never refuses (D14) | a hit or a fall takes health; helmet halves it | no health is lost to police | they fight back, they help you up | server decides only between players |
| **Purse** | buys extra clothes, never who you are (D3) | | | petrol, repairs, own vehicle | challan; an empty purse means a scolding and a debt, not a stop | jobs and thief | money never passes between players (D5) |
| **Vehicles** | long clothes fold up by themselves; head rule (D6) | above | above | | plate names the driver | they brace, run, scold | only the driver's numbers count; the rest are seen by each player alone (D17) |
| **Clock** | umbrella in rain | rest at home heals | shops have hours, tea stall always open | lamps at dusk | patrol at night | shifts, shelter | the server's clock for all (D13) |
| **Places** | sit in what you wear | tea +5, meal +20, hospital 100 | prices | park outside, engine off | police wait at the door | guests | room is shared, your order is yours |
| **Occasions** | | none hurts | none takes money unasked | road is kept clear, or traffic waits | police guide, never chase in a crowd | the same 28 people come, few new ones | same moment for all, from the clock |
| **Phone, music** | hand is busy: no fight, no driving with a call in the hand | | recharge is free | music goes quiet for a call | call while riding: challan | they wait until you hang up | same street first (D19) |

**When two things want the player at once, this order wins:** fall or hit, then police, then a fight, then a call, then talk, then an offer. What loses waits or ends politely, it never overlaps.

## 3. What every feature must answer before it is built
Copy this list into its brief. "Not in this case" is an answer, an empty line is not.
1. On foot, riding, riding along, seated in the tea shop, inside a room: what happens?
2. Alone and online: who decides, what is sent and when (only on change), what could a cheater do, what does a friend see?
3. Which offer or button, in which situation (section 5)? What else uses that key?
4. Phone sideways, phone upright, computer: where does it stand, what does it cover?
5. What is saved, and how is an older save read?
6. Morning, noon, evening, night, rain.
7. Cost: triangles, draw calls, download, memory, messages (section 6).
8. What does it do when health is 0, the purse is 0, the line breaks, the friend leaves?
9. Is anybody made fun of for faith, body, poverty or work? Then it changes.

## 4. The decisions
### Person
- **D1. Look format 2.** Today's text holds 24 characters and 8 choices. New: a leading `2`, then pairs (which choice, which value) for what differs from the standard, up to 160 characters. Unknown pairs are skipped. Format 1 stays readable for ever and is turned into 2 on reading. **Careful:** a page of today refuses any format but its own and then writes a new person over the saved one, and today's server refuses the look too. So in this order: first the server and the game learn to *read* 2 and stay out for a week or longer; then 2 is written, in the new save (D12), never over the old entry. A page that is too old for the street is told by the server to load itself anew.
- **D2. The look is sent once, not ten times a second.** Today every snapshot carries every person's look. It moves to a message of its own when somebody comes or changes. Must be done before D1.
- **D3. Who you are is free, what is special costs.** Free for ever on the start screen: body, face, skin, hair, beard, headscarves, marks of faith, tattoos and a full wardrobe of plain clothes, all that exists today included. Shops in the street sell extras (jacket, kasavu with a broad border, sunglasses, watch). Bought things are then free to choose on your "own person"; the five characters keep their costume (D4).
- **D4. The five characters stay whole.** Face, hair and costume are fixed; name, helmet and later sunglasses are open. Everything else is for the "own person". Names: suggestions fit the person, a typed name is always kept.
- **D5. Money is private.** There are no accounts, so a purse can always be faked in the browser. Therefore money never passes between players, buys no advantage over them and has no ranking. Then cheating hurts nobody and the purse stays on the device.
- **D6. The head, from strongest to weakest:** helmet, turban or headscarf, cap, hair. The stronger one hides or flattens the weaker. The headscarf stays on under the helmet; a turban is worn instead of one, and police accept that. Beard goes under a scarf or strap, sunglasses under the visor.
- **D7. One body for men, one for women, with sliders,** is tried first, with pieces cut to fit both. First candidate to look at: the MakeHuman base body (assets CC0, tool GPL and used only in Blender). It must beat today's people beside a photo and stay under 1.5 MB on a phone, otherwise today's bodies stay and get more pieces. Always at least shorts and an undershirt.
- **D30. Ready-made first** (owner, twenty-sixth message). Before anything is modelled, rigged or animated by hand, look whether a tool or library with a clear licence does it: [brief 33](briefs/33-ready-made-tools.md). Heavy work (bodies, bones, detail baked into pictures) runs once, ahead of time, on Colab or in Blender, by an agent of its own, one element after the other. What comes out must still keep the limits of section 6.
- **D31. All peoples, faces and bodies.** Where somebody is from is a starting point, never a cage: choosing it (Malayali, Tamil, Bengali, Marathi, Chinese and on, India first) sets face, skin, hair, names and first clothes, and every slider stays free afterwards. The 20 face shapes of his chart become a few sliders (width of forehead, cheeks, jaw and chin, length, roundness) with 20 ready settings as pictures; bodies the same way (thin to heavy, soft to strong, short to tall, age, also a walking stick or a wheelchair). It is only looks: nobody walks, earns or is spoken to differently for it. In portions, eight peoples at a time.
- **D32. Characters from films and living people** (limits are ours, to review). Minnal Murali, Lokah, Dashamoolam Damu, Odiyan, Enthiran, Rocky Bhai and Doctor Doom belong to film companies; Alinjose Perera and Boby Chemmanur are living people. Built after the new body stands (D7). On the public site they appear as our own costume in that spirit with an own funny name, no logos, no film music, no copied lines, so that nobody can have the game taken down; the original names only with permission. The golden Rolls becomes "the golden car" with our own badge. Living people do only friendly things, and carry no weapons (D28).

### Screens and controls
- **D8. One design for all screens** (`core/design.ts`): the shop-sign typeface everywhere, cream words, mango only for what is chosen, no boxes around words, one kind of panel, one movement, one click sound. A feature brings words, never its own style. Decided on the start menu ([brief 28](briefs/28-start-menu.md)), then every other screen follows. The owner's pictures and the places on the screen are in [brief 31](briefs/31-interface-and-what-every-game-has.md): that is the look.
- **D9. One offer at a time, in one place (built 30 December 2026).** Every part hands its offer to `core/use.ts` (`offer(name, {key, order, act})`, then `show(words or null)`); of two on the same key only the more important one is shown, and only what is shown acts. **Where:** never over the player and never in the middle third. Computer: bottom right, one under the other, words first, key at the edge (as in big open-world games). Phone: what has a round button under the right thumb is that button, which changes its word and picture (Ride, Song, Order, Sit); only what has none (Stop, the answers in a talk) stands right above them. No feature draws an offer of its own. Check: `tools/offers-check.mjs`.
- **D10. One table of keys and buttons per situation** (section 5). A key that is not in the table does not exist.
- **D11. M opens the map, nothing else.** Today it also mutes the whole game while the carol band's or the Milma booth's panel is open, on the start screen, and when somebody types an M into the name or the code; and that is remembered for the next visit. Sound is switched only in Settings.

### Keeping, time and place
- **D12. One save** with a version number, in one entry, read once at the start. The 15 old entries are taken over once and left alone. Settings of the device (quality, screen) stay separate from the life (purse, health, home), so that "start again" can clear only the life. (to review)
- **D13. The town has one clock.** On the public street and with friends the time comes from the server's clock by calculation, without messages: one day in the town is 48 minutes, 32 of light and 16 of dark. Rain is not an hour: it comes over any of the lights, day or night, in spells worked out from the same clock. Who is not connected to anybody may choose, as today. The sun does not wander: six fixed lights (early, noon, sunny afternoon, evening, dusk, night), each also as a rainy one, fade into each other, because kept shadows and the sky picture belong to one sun. Until it is built, each player's own choice stays. (to review: 48 minutes)
- **D14. Nobody gets stuck.** Health 0: a comic fall, dark screen, you wake in the government hospital of the street you were in (if a friends' street has closed meanwhile: on the public street), well again, ₹10 poorer or not at all. Purse 0: free tea "on the account", and help in the tea shop pays ₹40 as today. Petrol 0: it rolls out. A scooter or auto can be pushed, slowly; a passer-by gives half a litre once a day, enough for the pump. Car and bus stay where they are and can be left; passengers can get off.
- **D15. Shifts, not more people.** The 28 places stay. By hour other people stand in them: school, office, night.
- **D16. One timetable of occasions.** At most one large occasion at a time (rally, march, public meeting; the carol band and a race are small ones), worked out from the clock, so everybody in a street sees it. An occasion says beforehand which road and which people it takes; the road it takes is closed to the town's traffic for that time, and a race is only offered on roads that are free. If a rally starts while a race is on, the race ends normally and the rally waits.
- **D17. The town's traffic is each player's own.** Two friends do not see the same bus today, only the vehicles players drive are shared, and that stays (sharing 37 vehicles would use up the free server in hours). So police, an angry driver and a thief act for the one they belong to; friends see him talk, run or pay. A race is between players' own vehicles.
- **D26. Where you arrive:** by invitation beside the friend; after health 0 at the hospital; otherwise at your own door once homes exist; until then at today's place. Your home belongs to you, not to the street, so it stays when a friends' street closes.

### Playing together
- **D19. Calls** first only between people in the same street, over the voice link that exists. Who is falling, held by police or fighting is not rung: the phone buzzes, and afterwards "Missed call" stands there with one touch to ring back. Ringing somebody in another street comes after that and costs one message a ring.
- **D20. Fights.** Pushing stays as today. Fists between players need a yes from both in Settings: standard is on in friends' streets and off on the public street. The server checks distance and pace and tells both the same result. Knocked down is over; no kicking somebody who lies.
- **D28. Things to fight with** (owner, 29 December 2026; the limits are ours, to review). Tools, knives, guns, and the local bomb and thotta from people one meets. This ends "no weapons" in [VISION.md](VISION.md); no blood stays. How it works:
  - After fists, health, hospital and police (living town A and B): each of them needs those four. One thing in the hand, a wheel to choose it, bought with rupees, gone after use or when police catch you.
  - Nobody dies: who is hit falls and wakes in the hospital (D14). A bomb is noise, white smoke, people running and stars from the police, never injuries shown. Children, animals and places of faith cannot be harmed.
  - Sellers are invented people in invented corners. No party, faith, real shop or real case is named or hinted at, and the game never says how such a thing is made: a bought item with a name, nothing more.
  - The five real people (Gandhiji, Modi and the others) carry and buy none, so that no real person is shown as a killer. Fists and running stay open to them.
  - Between players: on in friends' streets, off on the public street, like D20. The server checks distance, pace and number of shots.
- **D29. Sensitivity.** Steering, mouse and finger each have five steps in Settings, 3 is as it was. Steering changes how quickly and how far the bar turns at low speed, never what tyres can hold, so nobody drives faster through a bend with it.
- **D21. Two in one vehicle.** Driving offences go to the driver, a missing helmet to the one without it. Petrol is the driver's. If the driver falls to health 0 the vehicle rolls out and the friend may take it. If the driver runs from the police the friend stays aboard, is not fined for it, and can get off whenever it stands.
- **D27. Climbing onto a vehicle** (bus roof, jeep, back of a lorry): only on one that stands or goes slower than walking pace, and only on vehicles a player drives or that stand parked, since the town's own traffic is not the same for two friends (D17). Whoever is up there counts as riding along with the driver; above 40 km/h he must hold on, and in a hard curve or a crash he falls (health, D14). The town's bus is boarded through its door at the stop.
- **D22. Quiet when alone.** With nobody within 60 m a player sends 2 messages a second instead of 8. That stretches the free allowance up to four times.

### Phone, shops and earning
Details and his pictures: [brief 34](briefs/34-a-life-in-town.md).
- **D33. The phone is one thing with apps,** key P, standing upright at the right side while the street stays visible: Camera, Messages, Calls, Jobs, Food, Ride, Challan, Property, Bank, Settings. It is held in the hand, others see that. One app after the other; a missing app is not shown.
- **D34. Photos.** Selfie: the arm holds the phone, the picture comes from the phone's own lens, and one turns, tilts and steps about freely until it fits, as with a real one; front and back lens, 1x and 2x, countdown, faces look into the lens, friends lean in. Ask a passer-by: he takes the phone, steps back, counts to three. Anybody may be photographed; some pose, some turn away.
- **D35. Pictures are sent as a recipe, not as an image:** place, time, who stood how, lens. The friend's own game draws the same picture again. That costs 300 bytes, needs no storage, and nobody can ever send a foreign or indecent picture.
- **D36. Private messages** go to people in the same street: ready sentences and pictures to everybody, free typing only between people who both accepted each other. Block and report in every chat. (to review)
- **D37. Shops.** Every shop is entered or served at its counter the same way: walk up, one offer, then the screen that fits: clothes on your own body with the panel of the character screen and a price where "choose" stood (try first, pay after), food on a counter, tools on a wall. Dress shop first, because its screen exists already. One shop at a time, each finished.
- **D38. Hunger, thirst, sun.** Three quiet needs, shown only when low. Hunger and thirst fall over two town days and two hours, sun only outdoors at noon; shade, water, umbrella help. At zero one walks slower and health sinks to 30, never lower (D14): a need reminds, it never punishes. Free water at the tea shop. Can be switched off in Settings. (to review)
- **D39. Jobs** come from the phone or from a notice in the shop: tea shop (exists), food delivery, ride driver, shop help, school bus, later more. Pay is real enough to live on in one town day. Property: rent, then a home, then a plot, then what stands on it. Belongs to the life's save, never against another player (D5).
- **D40. Emergency call.** India's number 112, and 911 works too: police, ambulance or fire service, as in open-world games where the called vehicle really drives up. One vehicle of the player's own town traffic (D17) changes its task, so nothing is added; a false call is scolded, the third costs a challan.
- **D41. Camera of the traffic police.** Stands at fixed places, is marked on the map, flashes, and the challan comes as a notice on the phone with the photo. No chase. Same offences and same place in the law as D21.
- **D42. Meeting somebody.** Grown-ups only, women and men, people of the street with own tempers. Talk, compliments, a tea, a walk, the cinema, the beach. They can say no, and no is taken well. It stays at tea and talk: no touching, nothing bodily.
- **D43. Pets.** One dog, cat or bird, bought or taken in from the street; walks along, sits behind on the scooter, is never hurt.

### Solid and alive
- **D44. Solid is solid** (owner, twenty-eighth message). Nothing a player drives goes through a barrier, wall, pole or another vehicle. What is fixed stops you; what stands loose (police barrier, cone, crate, parked scooter) flies, falls and lies there for a while. Weight and pace decide: a scooter bounces off a car, a bus pushes the car. The rider falls from about 25 km/h, as today. The town's own traffic takes part for the player who hit it (D17); between two players the server's vehicle positions decide.
- **D45. After a crash** the other driver stops, gets out, looks at the damage and is angry, in hard but clean words, no swearing at family, sex or caste. Then he drives on, or the police come once they exist (living town B).
- **D46. Kerbs.** Going up costs pace once, at the edge. On the footpath a vehicle drives as on the road, only a little rougher. People there jump aside and scold.
- **D47. The street speaks to who you are.** Every line that names the player has a form for a man and one for a woman (എടാ / എടീ, മോനേ / മോളേ, -ടാ / -ടീ), chosen by the person played, written and recorded as a pair. A line without a pair names nobody. Elders and strangers say ചേച്ചി or മോളേ, not -ടീ, unless they are angry.
- **D48. Doors and rooms in vehicles.** Bus: the door opens at the stop, one climbs the steps, stands or sits inside among passengers, the conductor asks for the fare. Car: door opens, one sits down, door closes. A room is drawn only when somebody is close to it or in it. Needs the player to move with the bus: the same ground work as climbing (D27).
- **D49. Hands do the real thing.** Tea, cigarette, food, petrol: hand and thing meet, the mouth is reached, the glass gets emptier, smoke comes from where it should. One tool for all of it (hand to a point on a thing, look at it, timing), built once. At the pump the man opens the cap, puts the nozzle in, the display counts, he closes it.
- **D50. Children** come with their families: run about, play cricket or catch, buy toys and ice cream, and a grown-up runs after them ("എടാ ഓടല്ലടാ, വണ്ടി അടിക്കും!"). As today they always see a vehicle early and are held back or jump aside: no child is ever hit, pushed, robbed or fought, and no child is a player's target for talk of love (D42).
- **D51. Buses are a family, not one bus:** KSRTC ordinary, fast passenger, super fast and low floor, each in its true shape and colours, private Kannur buses each with a name and paint of their own; every kind has its own horn. Real lettering of KSRTC only as far as the rights allow (to review); otherwise own words in the same place.
- **D52. Stunts.** Wheelie, stoppie, jump over a ramp, drift; for scooters and motorbikes first, cars drift and jump. The keys come from the table in section 5, a failed one ends as a fall (D44).

- **D53. Every building real, rooms after pictures** (owner, thirtieth message). Name, floors and front of every building along the recordings; where the shop itself shows its room in public pictures, the room is built after them: layout, shelves, counter, colours, things on sale. Pictures are looked at, never copied: no logo, photo or poster art of others, boards in our own lettering. A shop without pictures of its room gets a plain, fitting room and stands in the list as "not known". Nothing unkind happens in or is said about a shop with a real name. Rooms are drawn only when somebody is near; the limits of section 6 decide how many are open. List: [brief 38](briefs/38-shops-and-rooms.md).

### Sound and music
- **D18. One output with one order of importance:** voices of players, voices of the street, horn, music, engine, street. Whoever is higher makes the lower ones step back. Today people's voices and the carol band have outputs of their own and know nothing of each other. **First half built 30 December 2026:** one sound output for the page (`audio/context.ts`), opened by the first touch, so an iPhone lets everything sound from Play on. No part makes an `AudioContext` of its own. Still open: who steps back for whom. Check: `tools/voice-check.mjs`.
- **D23. Music while driving.** (Changed by the owner, 29 December 2026: not the carol songs, but film songs of its own, marked `drive` in the list. Until there are some, the car is silent and shows no button.) Starts by itself; one button switches it, and that is remembered. Key **N** on and off, **Shift+N** next song. On a phone a small note stands in the top row, only while driving, never among the driving buttons. Tap: on or off; beside it the name of the song, tap: next. Outside it is heard muffled from a car, clear from an auto, soft from a scooter, up to 12 m. Friends in the same vehicle hear the same song at the same moment (song and starting time are sent once). Getting out: it fades in half a second and goes on there next time. It steps back for voices and stops for a call. Own level in Settings.
- **D24. The carol band** ([brief 30](briefs/30-carol-band.md)) plays the main lines of the owner's songs and dances. Its music wins over the car's music within 15 m. the tea shop's radio stays in the tea shop.
- **D25. Rights.** (The owner confirmed permission for the first five songs on 29 December 2026.) A recording made by others goes on the public site only after the owner says once that he may use it. Until then it plays only on his computer: the files are not in this repo, and the public build leaves them out by itself unless the list says `"cleared": true`.

## 5. Keys and buttons
Phone: at most five round buttons at the right thumb, the biggest is the offer. Everything rare is in the top row or in Settings.

| Situation | Computer | Phone, right thumb | Phone, top row |
| --- | --- | --- | --- |
| On foot | WASD, Shift run, Space jump or climb, E offer, F talk, G push, C messages, T voice, M map, V view, P phone | **Offer**, Jump, Talk, Push | Map, Messages, Phone, Voice, Settings |
| In a fight | left mouse or G hit, Q block, Space step back, Shift run away | **Hit**, Block, Back | Settings |
| Driving | WASD, Space handbrake, H horn, E get off, N music, V view, M map | **Gas**, Brake, Drift, Horn, Get off; left thumb: steering, as today | Music, Map, Voice, Settings |
| Riding along | E get off, C messages, F talk, T voice, V view | **Get off**, Talk | Messages, Map, Voice, Settings |
| Seated, in a panel, in a call | E, Space or Enter next, 1 to 9 choose, Esc back | **Next**, Back | none |
| Start screen | arrow keys, Enter, Esc; Q and E turn your person | touch the words, drag to turn | none |

Changes to today: V (View) leaves the phone's driving buttons and goes to Settings and a double tap on the picture. Space on foot does nothing yet and becomes jump; in the tea shop it stays "next bite", and a panel or a chosen button always gets it first. B (speed effects) stays, only on a computer. While somebody types, no key does anything else. Free: J K L O X Y Z, I, U.

## 6. What it may cost
| | Today | Limit | Rule |
| --- | --- | --- | --- |
| Picture, laptop, High | 48 to 58 a second | 95 of 100 pictures within 33 ms | measured after every batch, riding |
| Triangles in view | 1.2 million | 1.3 million | new things replace or take turns, they do not add |
| Phone download | 18 MB | 12 MB | speed batch first, then new people and vehicles |
| Computer download | 46 MB | 25 MB | same |
| Phone memory | 510 to 600 MB | 600 MB | a room or occasion frees what it brought |
| Messages of a moving player | 8 a second | 8, alone 2 | everything new is sent on change only |
| Start screen, phone | 108 MB, 5 to 8 s | the same | the living scene loads nothing before Play is usable |
| Song | none | 1 MB, loaded when it starts | |

**Own server (Oracle, free):** not now. The free Arm machine was reportedly halved to 2 processors and 12 GB in August 2026, and Oracle's own page says idle machines may be taken back. That is enough for the voice relay (coturn), hardly a reason to move the streets, which run on Cloudflare without care. Look at it when voice chat is next: it could replace the TURN key. The owner signs in, nothing is changed without his yes.

## 7. Clashes that exist today, and who mends them
| Clash | Mended in |
| --- | --- |
| M opens the map and can mute the game for good (D11) | menu batch |
| Seven listeners for E (D9) | done, 30 December 2026 |
| Look sent in every snapshot (D2) | first step of the living town |
| Three sound outputs (D18) | one output since 30 December 2026; the order of importance is open |
| Two friends in one street, one in sun and one in rain (D13) | clock |
| Each player has his own carol band at another corner with another song | clock and timetable (D16) |
| Purse inside the tea shop's folder (D5) | first step of the living town |
| 15 saved entries, none with a version (D12) | first step of the living town |
| Vehicle numbers 0 to 36 written into the server | with the first new vehicle |
| Every panel with its own look (D8) | menu batch, then all screens |

## 8. The order of building
1. **Start menu** ([brief 28](briefs/28-start-menu.md)): decides the design (D8), mends M. Everybody stands upright.
2. **Carol band and music while driving** ([brief 30](briefs/30-carol-band.md)): same sound work.
2a. **Christmas on the Police Maidan** (owner: "as prior", the season is ending): the lit tree first, then the road there and the places around it, order in [brief 35](briefs/35-police-maidan.md).
2c. **Solid world** ([brief 36](briefs/36-solid-and-alive.md), part A, faults he met on the live game): walls one cannot see through, barriers and vehicles one cannot drive through, kerbs, horn, lines for women. Goes live with the start menu if it is ready.
2b. **New people** (D7, D30, D31), beside everything else, by an agent of its own: tools, one trial body beside a photo and beside today's, then eight peoples, then the face and body sliders. Files of its own until it wins.
3. **The court** ([brief 25](briefs/25-the-court.md)). Its first order: all other screens in the new design, with the buttons of section 5. With them the first two apps of the phone: Camera (D34) and Messages (D36, D35); both need nothing from the later steps.
4. **Light and quick:** download, D22.
5. **Ground work without anything to see:** `use.ts` (D9), `save.ts` (D12), purse to `core`, look sent once (D2). Half of the living town would have to be rebuilt without it.
6. **Living town A:** jump, climb, health, hospital, fists, rain. Jump first: climbing needs it.
7. **The character** (D1, D3, D6, D7). Before money, because clothes are the first thing to buy.
8. **The clock** (D13, D15, D16). Before police at night, homes and missions, which all need the hour.
9. **Living town B:** money, petrol, police, challan, plates, the traffic camera (D41), emergency call (D40), dress shop and the next shops (D37), jobs (D39), hunger, thirst and sun (D38).
10. **Vehicles D,** two at a time between the other batches: they touch nothing else once plates exist.
11. **Things to fight with** (D28). Then **living town C:** phone, family, homes, meeting somebody (D42), property (D39), pets (D43). Then **E** (occasions, more places) and **F** (missions, race), which use everything above.

## 9. Every other wish, and where it belongs
So that nothing is forgotten. "Later" means: nothing in the blueprint stands against it, and it gets its details in its own brief.
| Wish | Belongs to | When |
| --- | --- | --- |
| Living, high-end start scene; lines of the menu; follow and visit links | D8, [brief 28](briefs/28-start-menu.md) | now |
| Two songs from one video, dance, one who flips | D24, [brief 30](briefs/30-carol-band.md) | now |
| Better and louder lines, a list of them all, own lines | Street people; list = the dialogue page; loudness D18 | louder with D18, lines in every batch |
| Crows, stray cats | Street people without talk; crows are drawn as one, cats walk short fixed ways | living town A |
| Pump with ₹50 at least, red signal, settle or say sorry, run from police | Law and purse | living town B |
| Bicycle and the other vehicles of the list | Vehicles | step 10 |
| Girlfriend, mother, brothers and sisters with names | Phone and family; names chosen once, kept in the life's save | living town C |
| Tea gossip, selfie with a guest and bodyguards | Occasions (D16), one line list | living town E |
| Homeless people, beggars, somebody throwing clothes | Street people, question 9 first: they are people with a name, a line and a way to help, never a joke | living town B |
| All peoples, face shapes, body types | D31 | step 2b, eight at a time |
| Film characters, Alinjose Perera, Boby Chemmanur with the golden car | D32 | after the new body |
| Bus with doors and a room, car doors | D48 | after living town A (same ground work as climbing) |
| Petrol filled by hand, smoking, drinking and eating up close | D49 | tea, smoke and food with the new people (2b); petrol in living town B |
| The other driver gets out angry | D45 | scolding with 2c, getting out as soon as car doors exist |
| Stunts | D52 | living town A, with the jump |
| Kinds of buses, own horns | D51 | horns with 2c, buses in step 10, first there |
| Children with families, toys | D50 | after 2b; toy shop with the shops (D37) |
| People inside shops have lives of their own | D15, D37 | each shop when it opens |
| Walking and body language | D30, D31 | with the new people: several walks by age, build and mood |
| Selfie, photos of others, "take one of us", sending them | D34, D35 | with the court's first order |
| School | Places; children only as pupils who walk, greet and play, never in fights or harm | living town E, school bus as a job in B |
| Food and ride booking | D33, D39 | living town B |
| Tools, knives, guns, local bombs | D28 | after living town B |
| Everything every game has (Settings, wheel, bag, photo mode, pause menu and more) | the list in [brief 31](briefs/31-interface-and-what-every-game-has.md) | as said there |
| Church, mosque, temple | Places; entered like the tea shop, all three in the same care and the same batch | living town E |
| Own lines for every character, Modi's too | an ordinary voice, harmless lines (rules in [brief 27](briefs/27-the-living-town.md)) | with the lines, living town F |
| A phone map that can be zoomed with two fingers | Screens (D8), map | the court's first order |
| 1,000 people on the public side | D2 and D22 make it cheaper; past the free allowance only the paid plan helps, and only the owner switches it on | before a post that brings many |

## 10. Ten wishes put through it
Done by an agent who did not write it, see the end of [brief 29](briefs/29-one-blueprint.md).
