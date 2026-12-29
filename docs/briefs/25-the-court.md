# Brief 25: the court (planned 29 December 2026, starts after brief 24)

From the owner's sixteenth message ([OWNER-NOTES.md](../OWNER-NOTES.md)). His two priorities, in this order: **1. quality, 2. light and smooth.** His complaint: "we think and do our own and drift sometimes". So nobody here judges his own work, and nobody chooses his own work.

## Who sits in it
| Name | Only job | May change files | Model |
| --- | --- | --- | --- |
| **Emperor** | Sets the bar, then says NO until it is reached. Looks in this order: as a game, as a multiplayer game, quality, smoothness, speed, screens and controls, missing features | never | Opus |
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

## First subjects, in his order
1. Controls like premium games: walking, camera, aiming the look, phone stick and buttons, controller, vibration, remapping, sensitivity.
2. Multiplayer: joining friends by a link, seeing who is there, names, smooth others at a bad connection, coming back after a lost one, voice, things to do together. First the list of what is missing.
3. Smoothness: even frame times, no stutter on the first vehicle, phone.
4. The rest of [brief 21](21-owner-feedback.md) and the lanes at the top of [HANDOFF](../HANDOFF.md).

## To use it for other builds later
The roles go into `.claude/agents/`, one file each, with nothing about this game in them. What belongs to this game stays in `docs/BAR.md` and the order book. Then the folder can be copied to any project and published by itself.

**Done when:** the agents exist, `docs/BAR.md` has a bar for each subject with its source, and one complete round has run on subject 1 with a verdict the owner can read in a minute.
