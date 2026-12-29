# Brief 25: the court (planned 29 December 2026, starts after brief 24)

From the owner's sixteenth message and his addition ([OWNER-NOTES.md](../OWNER-NOTES.md)). His two priorities, in this order: **1. quality, 2. light and smooth.** His complaint: "we think and do our own and drift sometimes". So nobody here judges his own work, and nobody chooses his own work.

## Who sits in it
| Name | Only job | May change files | Model |
| --- | --- | --- | --- |
| **Emperor** | Sets the bar, then says NO until it is reached. Looks in this order: as a game, as a multiplayer game, quality, smoothness, speed, screens and controls, missing features | never | Opus |
| **Herald** | Receives every word the owner says in the middle of the work and brings it to the right place (see "The Herald") | the order book only | Haiku, Sonnet when it is unclear |
| **Scribe** | Reads the owner's exact words against the plan and the result. Stops work nobody asked for | the order book only | Haiku |
| **Minister** (the lead) | Turns each NO into one order, hands it out, joins the results. Adds no ideas of his own | plan, joins | the session's own |
| **Scout** | Finds tools, methods and features that reach the bar, with licence, cost and proof that they work in a browser | notes only | Sonnet |
| **Alchemist** | Greatest realism: light baked ahead, Colab, Blender, scans, using what the Scout found | assets | Sonnet |
| **General** | A shooter studio's developer: controls, camera, feel, netcode | code in his order | Sonnet |
| **Masons** | Build one order each, in their own folder | code in their order | Sonnet |
| **Treasurer** | Frame time, memory, download size, credits spent. Can stop a join that makes the game slower than its limit | never | Haiku |
| **Commoner** | An ordinary player with a phone: opens it, knows nothing, says where he got lost or bored | never | Sonnet |
| **Rival** | Makes a competing game and wants to mock this one: the worst picture, the worst five seconds | never | Sonnet |
| **Assassin** | Breaks it: odd keys, bad network, two tabs, leaving mid-ride, small screens. Each kill comes with steps that repeat it | tests only | Sonnet |
| **Physician** | Finds the cause of each kill and heals it, with a test that failed before | code in his order | Sonnet |

## One round
1. **Emperor** looks at fresh pictures, a recording and the numbers, never at the builder's explanation. For every subject: NO or PASS, the evidence, and the one thing that would change his answer.
2. **Scribe** strikes out what the owner did not ask for and adds what was forgotten.
3. **Minister** picks at most three orders, the ones that move the bar most. Each has: files, the bar in numbers, the reference picture, what not to touch.
4. **Scout** looks only for these three. Then **General**, **Alchemist** and **Masons** build, side by side, never in the same files.
5. **Treasurer** measures. Too slow or too heavy goes back before anybody looks at it.
6. **Assassin**, **Rival** and **Commoner** attack the joined game. **Physician** heals.
7. Back to 1.

## Rules that keep it honest
- **The bar is written before the work** in `docs/BAR.md`: per subject a number or a reference picture. It can be raised after a PASS, never lowered or moved in the middle of a round. A judge who may always say no without a fixed bar never ends, and only costs credits.
- **What the bar compares with:** a newest big shooter for controls, response, clarity of screens and multiplayer smoothness, where a browser can really equal it. For the picture: real photos of the junction and the best browser games. A 200 GB game on a graphics card is not a picture this laptop can draw at 60 frames, and the Emperor says so instead of pretending.
- **Blind comparison:** where possible he gets old and new without being told which is which.
- **Two NOs on the same thing with the same method:** the method is dropped, the Scout brings another one.
- **After each round** one line for the owner: what passed, what is still NO, what it cost.
- Deploying still needs the owner's yes. A PASS is not a yes.

## What it judges: the whole game
The owner, 29 December: "court is not only for controls and multiplayer, for full game. and for future games too, any type of games, web, pc, mobile". The Emperor walks through all twelve subjects in every full review. None is left out; a subject that a game does not have is marked "not in this game" with the reason.

| Subject | Asked of any game |
| --- | --- |
| 1. The game itself | What do I do, why do I stay, what do I tell a friend? First minute, first ten, second day |
| 2. Controls and camera | Answers at once, feels right on every device the game is for |
| 3. Picture | Light, materials, people, moving things, compared with its reference pictures |
| 4. Movement | Bodies, vehicles, cloth, weight, contact with the ground |
| 5. Sound | Place, distance, voices, music, silence |
| 6. World and life | Does it live without me? Do people and things react? |
| 7. Screens | Start, menus, signs in the game, text, reading on a small screen |
| 8. Playing together | Joining, seeing others, bad connection, coming back, safety |
| 9. Smooth and light | Even frames, memory, heat, download, time to play |
| 10. Solid | Bugs, odd use, saving, losing the connection |
| 11. For everybody | Language, colour blindness, one hand, motion sickness, children |
| 12. Missing | What the best games of this kind have and this one has not |

**First order in the book, from the owner on 29 December:** the phone. "Typography, layouts, ui it should be neat, not stacked and full on screen." The start screen on a phone today is five rows of names over the character's legs, and the title, lists and buttons each stand for themselves. Study how the best phone games lay out the choice of a character, then redraw start screen, loading, buttons in play, map and Settings as one design, upright and on its side. Check on small and large phones that nothing is crowded and nothing covers the player.

**Order of work:** the first round is a full review of all twelve, so that the weakest subject leads, not our favourite. Known to go in: controls and multiplayer (the owner named them), the rest of [brief 21](21-owner-feedback.md) and the lanes at the top of [HANDOFF](../HANDOFF.md).

## For every later game: web, PC, phone
Three layers, so that nothing about Kannur is in the court itself:
1. **The court** (`.claude/agents/` and one command that runs a round): roles and rules, the same for every game and engine.
2. **The platform sheet**, one each for web, PC and phone: how to start the game, take pictures, record, measure frames and memory there, and its hard limits.
3. **The game's own sheet**: kind of game, for whom, devices, the owner's words, its references, `docs/BAR.md`.
A new game needs only layer 3, written in one talk with the owner. It is proven general when it has judged a second, different game without a change in layer 1. Then it can be published by itself.

## The Herald: what happens with a message in the middle of the work
The owner writes while others build. Nothing he says may be lost, and nothing he says may throw the running work off its path.
1. **Save first:** his exact words, before anything else.
2. **Split:** one message often holds several things. Each becomes its own entry, with his words behind it.
3. **Sort each one:**
   | He says or means | What happens |
   | --- | --- |
   | "now", "stop", something live is broken, or it makes the running work wrong | goes at once to the agent who holds that part. If nobody does, the running order is saved at a safe point first |
   | "later", "queue", "don't do now" | into the order book, at the place where it fits best: beside orders on the same files, before what depends on it |
   | nothing about time | small and in the part somebody has open: joins that order. Everything else: the queue. Never "now" by guess |
   | an answer or a yes | goes to the order that waits for it, and only for that action |
   | a new idea for the game | [IDEAS.md](../IDEAS.md), and the Emperor hears of it at the next full review |
4. **Answer in two lines:** where it stands and when it comes. "Added as number 3, after phone controls and before sound, because both change the same screen. Two orders are ahead of it." A time only when there is one measured from earlier orders, otherwise "after these two".
5. **Merge and warn:** the same wish twice becomes one entry. If a new wish contradicts an old one, he shows both sentences and asks which counts.
6. **Close the loop:** when it is done, the owner is told in his own words what he asked for and what came of it.

The Herald never builds, never judges and never makes a wish larger than it was.

## One pipeline, and each one alone
The whole chain runs as one: Herald, Emperor, Scribe, Minister, Scout, builders, Treasurer, attackers, Physician, Emperor. One order book connects them; no agent passes work on by any other way. Each can also be called alone, by a slash command or in plain words:
`/court` a full round, `/court small` for a small change, `/emperor` judge what is there now, `/herald` a note, `/assassin` try to break it, `/scout` find a way, `/queue` what comes when.

## How an order is written
From the picture the owner sent ("All six in one prompt", by the makers of Claude). It is for work that is **made and looked at**: places, people, vehicles, screens, sound.
1. The idea in one or two sentences.
2. "I'll notice small details like if [one tree or the water in the background] looks fake." Name the real details of this order.
3. "Take your time. If a question comes up, make your best call and flag it so I can review it at the end."
4. "Start by studying references of the real thing and get a rough version working. Zoom in and compare it to your references. Fix whatever looks off, then look again."
5. "When you think you're done, treat that as your first draft. I'll get a second opinion and bring back notes for another full pass." The second opinion is the Emperor.
6. "At the end, tell me what still feels rough and what you couldn't check."

**Not for everything:** a bug gets steps that repeat it, the cause, and a test. A search gets a question and what counts as an answer. A measurement gets a number. Point 6 belongs in every order.

## Improvements to the raw idea
- **It learns:** every NO that turned out right, and every method that failed, goes into one casebook that the next game reads first.
- **Small and full court:** a small change meets the Emperor, Treasurer and Assassin only. All twelve sit at the end of a batch. This saves most of the credits.
- **The judge is tested too:** now and then he is given a known bad picture and a known good one. If he passes the bad one, his instructions are repaired first.
- **The owner is above the Emperor:** what he dislikes is NO, also after a PASS, and the bar is corrected.

**Done when:** the agents exist, `docs/BAR.md` has a bar for each subject with its source, and one full review of all twelve subjects and one complete round on the weakest have run, with a verdict the owner can read in a minute.
