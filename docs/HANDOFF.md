# Handoff: start here

## LIVE NOW (30 December 2026, 18:45): `n-maidan` at `7172913`
Published with the owner's yes ("deploy you have my yes"), Cloudflare version `21af7efc` (`21af7efc-bb6b-4009-bb01-46278e949b45`), built and deployed from `.worktrees/street` (`n-maidan`, `7172913`). **That deploy yes is now used up; the next deploy needs a new one.**
- **Live check:** `tools/live-check.mjs https://averagesunday.gaznil.com` passed on first run (`30.0 s` and `42.4 s` after Play, `3.45 m` apart).
- **Queue #3 — Police Maidan Huge Christmas Party & DJ Concert Stage (`src/features/maidan/stage.ts`, `crowd.ts`, `place.ts`, `scene.ts`, `index.ts`):**
  - 28 m × 12 m elevated stage, 14 m steel box-truss gantry, dual subwoofer + line-array PA towers, elevated DJ booth, 3 animated 3D performers (DJ + 2 wing dancers), 18 m × 7.5 m TSL animated LED concert backdrop, 12 sweeping volumetric light beams, floodlight wash pools, D18-compliant spatial procedural 128 BPM festival EDM audio, and a dense 480-person Maidan crowd with ~30% filming smartphones in the concert zone.
- **Message 46 — Turf Football, Auto-Run Lock, Voice Mode, iPhone Rapier WASM Speed, Night Lights:**
  - **Turf Football (`src/features/turf/{index,ball,players}.ts`):** Playable match football + 2 goals with diamond-mesh nets + 8 rigged 3D NPCs (4v4 with GKs) + `E` Kick offer via `core/use.ts` + damped net-cage rebounds.
  - **PUBG Auto-Run Lock (`src/features/touch/controls.ts`):** Slide-up `#touch-autorun` lock above `#touch-stick`, steers with right-thumb look pad, cancels on tap/stick/vehicle/holds.
  - **Voice Mode (`src/online/{voice,panel,visitors,index}.ts`):** `Nearby` (26 m) / `All in street` / `Off` selector persisted in `localStorage`.
  - **iPhone Cold-Load Speed (`tools/rapier-wasm.ts`, `vite.config.ts`, `src/core/files.ts`):** Extracted 4.1 MB base64 Rapier WASM out of `field-*.js` (`4,322 KB` -> `325.6 KB` JS + `3,009.9 KB` stream-compiled `rapier-17cfa80e.wasm`, preloaded on lobby).
  - **Night Visuals (`src/core/clock.ts`, `src/look/{light,index}.ts`, `src/world/street/furniture.ts`, `src/world/traffic/index.ts`, `src/core/ride.ts`):** Deep Kannur night sky/grade, batched street lamp halos & amber road pools (+1 draw, +66 tris), dual-layer vehicle & scooter headlight cones.
- **Message 47 — World-Wide Anti-Statue Pedestrian & Heavy-Vehicle Physics (`src/core/ride.ts`, `src/features/social/index.ts`, `src/people/social.ts`, `src/features/maidan/crowd.ts`):**
  - Reverse intent tracking (`S` from standstill), unblockable multi-angle dodge escape, wide `H` horn scatter for both scooters and borrowed buses/cars/autos, proactive dodging around moving/revving vehicles, and low-speed bus/car push-through momentum with strong lateral knockdowns (children remain 100% protected per D50).
- **Queued next (no drift):**
  - **Commuter motorcycle wheel/visual bug** (owner's 18:36 screenshot: front wheel floating/offset when moving/riding).
  - **Visitor analytics** (Cloudflare Web Analytics / Worker Durable Object visit counter to track how many people enter).
- **Checks passed:** `tsc --noEmit` (0 errors), `check-all.mjs offline` (6/6), `vite build`, `touch-check.mjs`, `maidan-crowd-physics-check.mjs` (4/4), `people/knock-check.mjs`, `people/solid-check.mjs`, `maidan-ride.mjs` (217/217, 0 leaks), `online/check.mjs`, and Playwright batch verification (DJ stage, bus forward/reverse/horn through crowd, turf 8 NPCs + ball, auto-run lock, night visuals, 0 console/page errors).
- **Honest caveats:** Physical iPhone Safari hardware and 60 s Iris Xe FPS benchmark were not run in this batch.

## Previous live (30 December 2026, 16:12): `n-maidan` at `86351fa`
Published with the owner's yes ("yes for deploy"), Cloudflare version `09a616be` (`09a616be-aa1d-4021-a48d-78cc13e2f677`), built and deployed from `.worktrees/street` (`n-maidan`, `86351fa`). **That deploy yes is now used up; the next deploy needs a new one.**
- **Live Voice Chat (Verified LIVE):** Cloudflare Realtime TURN key (`average-sunday-voice`, `TURN_KEY_ID` + `TURN_KEY_API_TOKEN`) bound + `server/relay.ts` fixed (`redirect: 'manual'` + object/array `iceServers` handling). Verified `online.voice === 'off'` (unlocked, `26 m` proximity spatial audio; `T` on PC / Voice button on phone).
- **Gemini Kannur Malayalam Voices:** 10-voice pipeline (`src/people/spoken.ts`, `src/audio/talk.ts`, `tools/voices/list.mjs --gemini`, `tools/voices/gemini_speak.py`) is live-ready with 3 Gemini MP3s active and 752 legacy MP3s preserved beep-free; hit Google AI Studio Free Tier `10` req/day cap on `gemini-2.5-flash-tts` (needs billing enabled to synthesize remaining lines).
- **Live check:** `tools/live-check.mjs https://averagesunday.gaznil.com` passed (`21.6 s` and `34.4 s` after Play, `2.30 m` apart).
- **Queued from Message 46 (added in order, no drift):**
  - **Turf football:** walkable football + NPCs playing inside the Police Maidan turf pitch.
  - **Joystick auto-run lock:** swipe-up lock on touch joystick (PUBG-style).
  - **Voice chat mode option:** Settings choice (`Nearby` / `Friends` / `Off`) on top of existing 26 m proximity audio.
  - **iPhone cold-load speed:** split/shrink heavy bundles (`field.js`) for fast mobile & PC load.
  - **Night visuals & street/vehicle lights polish** (part of realism & smoothness pass).

## Previous live (30 December 2026, 15:25): `n-maidan` at `9b30b33`
Published with the owner's yes ("yes for deploy"), Cloudflare version `39bc4cf3` (`39bc4cf3-b3ba-4a13-a6e6-23e7938c9c9e`), built and deployed from `.worktrees/street` (`n-maidan`, `9b30b33`). **That deploy yes is now used up; the next deploy needs a new one.**
- **Live check:** `tools/live-check.mjs https://averagesunday.gaznil.com` passed on first run (two visitors reached the street in `21.8 s` and `33.2 s` after Play and saw each other, `3.64 m` apart).
- **Queue #2 — 24-hour day/night clock + Kochi-level night tree lighting (`src/core/clock.ts`, `src/look/*`, `src/world/*`, `src/features/maidan/*`, `src/core/bar.ts`, `src/core/settings.ts`, `src/audio/engine.ts`):**
  - Moving 48-minute town clock (`DAY_MS = 48 * 60 * 1000`, server-synced online, `Auto` / `Morning` / `Afternoon` / `Dusk` / `Night` in Settings, compact `#clock-pill` in `#bar`) driving a 6-keyframe Kannur atmosphere curve with fixed sun direction so `keptShadows` never invalidates.
  - All `params.time === "evening"` static gates replaced with live `clockNightUniform()` / `getClock(scene)?.night`: Caltex lamps, shop windows, vehicle headlights & bus boards, and night crickets/frogs transition smoothly from day to dusk to night with zero shader recompiles.
  - Kochi-level night tree on Police Maidan: dual-mode daytime cords + blazing gold/ice LED cascades, trunk uplighting, canopy micro-bulbs, punched-paper stars, floodlights, and red-earth bounce pools all driven smoothly by `lit`.
- **Owner's Message 45 — 3D Maidan Crowd, Real-World Physics, & Gemini Kannur Multi-Voice Pipeline (`src/people/index.ts`, `src/features/maidan/crowd.ts`, `src/features/khadi/people.ts`, `src/core/ride.ts`, `src/core/use.ts`, `src/features/social/index.ts`, `src/people/spoken.ts`, `src/audio/talk.ts`, `tools/voices/gemini_speak.py`, `tools/voices/kannur-v2.json`):**
  - **Hybrid 3D near-pool:** up to 18 real 3D rigged Rocketbox characters (`15` adults + `3` children; `8 + 2` on phone) replace nearby 2D billboard cards within `24 m` (hiding the billboard quad completely), with LOD switching, articulated falls (`feet.ts` `bodyMotion`), and dynamic contact shadows.
  - **Real-world physics:** swept continuous vehicle collision in both Maidan (`crowd.ts`) and Caltex (`social/index.ts`), mass-weighted slowdown (`scooter 0.35–0.36`, `auto/car 0.44–0.45`, `bus 0.68`), post-rise `runner` / `fighter` / `caller` / `scold` reactions + witness gasps, desktop `F` Talk & `G` Push via `use.ts`, solid Khadi shop staff, and strict D50 child dodging.
  - **Gemini Kannur Malayalam voice pipeline:** 10 distinct Gemini voice profiles (`spoken.ts`), zero-404 `gemini-manifest.json` drop-in (`talk.ts`, preserving all 752 existing MP3s until generated), 70-line scene-accurate Kannur slang script (`tools/voices/kannur-v2.json`), and `tools/voices/gemini_speak.py` (`--dry-run` validated; awaiting `GEMINI_API_KEY` to synthesize).
- **Checks passed (Critic `PASS`):** `tsc --noEmit` (0 errors), `check-all.mjs offline` (6/6), `clock-check.mjs`, `maidan-crowd-physics-check.mjs` (4/4), `maidan-ride.mjs` (217/217 waypoints, 0 stops/jumps/leaks), `touch-check.mjs` (portrait, landscape, `844x315`, `667x290`, quality steps), `settings-check.mjs`, `voice-check.mjs`, `offers-check.mjs`, `map-view-check.mjs`, `people/solid-check.mjs` (0 overlaps), `people/knock-check.mjs` (`scooter`, `car`, `child`), `people/fight-check.mjs`, `gemini_speak.py --dry-run` (70 lines), and `vite build`.
- **Honest caveats / not checked:** Physical iPhone Safari hardware, full 60s Iris Xe riding FPS benchmark, and `online/check.mjs` were not re-run in this batch. Gemini TTS `.mp3` generation requires `GEMINI_API_KEY`.

## 30 December 2026 morning | Brief 41 checkpoint

**Saved, not deployed.** Live remains the 29 December version below. Release held on the 60-second riding speed gate. No permission to merge PR 2 or change settings.

- **Combined code** in `.worktrees/street`, `n-maidan` at `3ad0d49`. Includes the latest released game, the Police Maidan route and server bounds, lit tree, crowd and five scenic stalls, Milma bus pushing, single set of offers, first-visit audio and iPhone hint. Roadside buildings and distant crowd are simplified. No physical iPhone retest.
- **Completed** `node tools/maidan-ride.mjs` on this commit. The earlier run timed out in the graphics queue. Retry reached the tree on foot, no boundary leaks in 117,590 cells. Scooter passed 217/217 waypoints in 115 s, 44 km/h peak, no stops or height jumps. See `captures/q/maidan-resume.txt` and `captures/m.png` in street. The gate and stalls were reviewed after Neon's critique in `.worktrees/lanes/log/neon2.txt`.
- **Checks** from the interrupted session include all six offline checks after the bus merge, bus 17/17, touch, Christmas, first voice and offers. Built game and server passed types, build, room protocol, two-browser connection, shared auto ride and reconnect. Full online suite passed in 214 s, including reconnect and eight visible players at 47.1 fps (714 x 401).
- **Separate GitHub backups, excluded from the build**. Indian Coffee House B24 in `.worktrees/boards` on `n-coffee` at `efdd3c6` includes the second pass. Builder stopped during verification, final browser and hotel checks unconfirmed. Khadi B04 in `.worktrees/solid` on `n-khadi` at `48553d0` passed its builder's walkthroughs. Both still need independent review and integration. See brief 38, prompts `p54.txt`, `p55.txt` and logs in `.worktrees/lanes`. Preserve both additions to brief 38.
- **Release decision** Held. On mains, Iris Xe, 1600 x 900, evening rain, 60 seconds riding, the two runs averaged 29.5 and 37.4 fps. Frames within 34 ms were 81.9% and 94.9%, elapsed time within budget 69.3% and 88.6%. Both must reach 95%. Logs in street under `captures/q/` as `online-resume.txt`, `speed-resume.txt` and `speed-confirm.txt`. Next release step is to profile against `realism-1` under the same conditions before tuning, then rerun `node tools/measure.mjs --seconds 60 --ride`. Verify the built game and server together before publishing. No live check this session.
- **Later queue** Keep both shops separate from the Maidan release. Check Coffee House on desktop and touch, rerun the hotel test, review Khadi independently, then integrate both on `n-shops-41`. On a real iPhone check cold loading, first speech, controls and the full-screen hint. Review the dark Maidan approach, roadside buildings, distant crowd and tree line. Recheck car panels, hair through hats and fog. Follow [Caltex from above](briefs/39-caltex-from-above.md), locate the second Coffee House before placing it ([brief 38](briefs/38-shops-and-rooms.md)), and retain the [blueprint queue](BLUEPRINT.md), [roadmap](ROADMAP.md) and [ideas](IDEAS.md).

## Live version (29 December 2026, night): the batch of [brief 40](briefs/40-fast-and-real.md)
**https://averagesunday.gaznil.com**, Cloudflare version `d0e7c2bf`. Published with the owner's yes for this one release; **that yes is used up, the next deploy needs a new one.** Pull request 2 is not merged to `main`, that needs a yes too. Nobody is running.
- **New:** half the download on a phone (menu 3.2 to 1.2 MB, street 19.3 to 8.6 MB) and the browser keeps every file for the second visit; link, menu, character page, loading and credits are one kite scene; five car shapes instead of two, and everybody fits under the roof; a dance for each carol, chenda melam in place of the drums, Esc stops the band; people are solid and wait on the footpath; walls and crashes from brief 36, part A; arms no longer grow on the character page.
- **Checked on the joined version:** types, six offline checks, solid, heads, crash, arrival, menu, christmas, music, settings, touch, quality, weight, memory, loading-look, arms, address, moving, walls, small-life, milma, hotel, knock (scooter, car, child), take, fight, map-view, online, audio, and `live-check` on the live address: two visitors see each other, start screen 6 s, street 31 s after an immediate Play on a computer. Its first run, right after publishing, timed out once; the next two runs were fine.
- **Rough, known:** car sides are flat, no pressed lines yet; the band's hair pokes through the Santa caps from close behind; the mist at the edge of the map (from about 150 m out) is so thick that cars vanish in it (old); a bus at 5 km/h beside a building stays stuck in `crash-check` (old, the version before does it too). He has tried it on his iPhone (30 December) and said nothing about speed; nobody has said how the melam sounds.
- **Numbers on this computer only:** phone screen with a 4 times slowed processor, 167 to about 100-117 ms a picture; memory 637 to 594 MB.
- **Ask the owner:** on which road is the second Indian Coffee House (one storey, red front, juice counter)?
- **Before every release, always `tools/online/check.mjs`:** it is the only check that opens the *built* game. This time all others passed while the build could not start, because the versioned asset folder (`tools/asset-version.ts`) missed two addresses. The build now stops by itself if one is left.
- **Tools:** `.worktrees/lanes/log/release.sh <name>=<command> ...` runs checks one after another and keeps each result; `tools/cars-look.mjs` photographs every kind of car in the running game; `tools/traffic/vehicles.mjs --offline` checks sizes and triangles of all shapes.
- **Next: [brief 41](briefs/41-after-the-iphone.md)**, his remarks after trying it on his iPhone (30 December), nothing started: Police Maidan live, rooms, offers away from the middle, the bus at Milma, voices on the first visit. Then Caltex from above ([brief 39](briefs/39-caltex-from-above.md)). **Thursday 31 December, morning:** the repo check in [IDEAS.md](IDEAS.md). **Later, ask him first:** profiles and saved games ([IDEAS.md](IDEAS.md)). Hunyuan3D-2 is answered in [brief 33](briefs/33-ready-made-tools.md), part 5: not for the public game.
- **Codex:** all three accounts were empty this evening; the second should come back about 00:40 on 30 December (not tested). Free disk about 6 GB, stop at 500 MB.

## The version before (29 December 2026, 18:30)
The old address https://average-sunday.gaznil-work.workers.dev works too. Cloudflare version `da4982b4`, published 29 December about 18:30 with the owner's yes ("if some main tasks done then deploy it"). **That yes is used up: every new deploy needs a new one.** Pull request 2 is not merged to `main`, that needs a yes too.
- **New in this version:** the start menu ([brief 28](briefs/28-start-menu.md)), everybody stands upright, the carol band dances and flips to his five songs ([brief 30](briefs/30-carol-band.md)), walls are solid from both sides, the footpath no longer slows, the horn is right, sensitivity in Settings, the map arrow turns. All release checks passed (types, six offline, menu, arrival, music, christmas, small-life, touch, walls, settings, people/take, complete online) and `live-check` on the live address. **Known faults, not new:** `people/knock-check car` (the car drives over him, he does not move) and `moving-check` with seed 70267; both are in the solid lane. Not checked: speed on a real phone.
- **All lanes stopped with that chat, everything is committed on the branches:**
- **Lanes, each in its own folder and branch, nobody edits another's files.** Joining: look at the pictures yourself, let an agent who did not build it judge, run the checks, then merge into `n-dress`.

| Work | Folder, branch | State and next step |
| --- | --- | --- |
| Police Maidan, portion 1: the way there and the lit tree | `.worktrees/street`, `n-maidan` | built at the corrected place. State and exact next steps at the end of [brief 35](briefs/35-police-maidan.md) on that branch. **Not ready to join:** `traffic/check` fails (one contact in 20 runs), and the last `online/check` there failed (auto trip timed out after 12 s; the page says ONLINE_RESULT, that is this) |
| Solid world (brief 36, part A) | joined | live since the release above |
| The Maidan and the road, corrected by his satellite recording (Astra) | joined | [brief 37](briefs/37-maidan-place.md) is exact now: field 184 by 177 m, 2.3 ha, gate (-414,-95), tree (-399,12) |
| Caltex from above (Astra) | joined | [brief 39](briefs/39-caltex-from-above.md): ten corrections in order, the first is to clear invented buildings from the bus depot. Not built |
| Names of 33 buildings and their rooms (Sol) | joined | [brief 38](briefs/38-shops-and-rooms.md): the gallery pictures did not open for Sol. Next: an agent with a real browser looks at the galleries (look only), then rooms are built in the order written there |
| Trial of six people made with MakeHuman | joined, not in the game | faces lose, body and clothes win. Later: the face alone ([brief 33](briefs/33-ready-made-tools.md)) |

- **After the lanes:** Sol or Astra builds the roadsides, walls, gate, red ground and shops from briefs 37 to 39 on top of `n-maidan`. The owner wants Codex builders used, not one chat doing everything: `.worktrees/lanes/go.ps1 <name> <folder> <model> <effort> <prompt file>`, `go-web.ps1` with web search, `then.sh` starts a job after another; usage: `usage.sh`. Frames of his recordings: `.worktrees/lanes/ref/maidan`, not in git.
- **Disk C: has about 2 GB free.** Look before building or making pictures.
- **For the new chat, driving music (D23):** the machinery is built and waits for songs. Put files into `public/assets/music`, list them in `songs.json` with `"drive": true` and `"cleared": true`; cut the main lines to a loop as for the carol songs (brief 30). The owner wants film songs. A film song from a label may not be downloaded and published without its permission: use songs he has the right to (ask him which, as he did for the carols), or free ones that sound like film songs. Check: `node tools/music-check.mjs`.
- **After these:** order of building in section 8 of the [blueprint](BLUEPRINT.md); wishes of his messages 25 to 27 are in [brief 34](briefs/34-a-life-in-town.md) and D30 to D43. Work in the folder `.worktrees/dress` (branch `n-dress`), join with `git -C <main folder> merge --ff-only n-dress`, push `realism-1`.
- **Pictures not in git:** the 25 tiles of the character page, `public/assets/menu/pick/*.webp`, made by `node tools/menu-faces.mjs`; make them again after changing people, clothes or light. The songs of the carol band lie in `public/assets/music` of the main folder and are not in git; the owner has permission for all five (29 December), so they are marked `cleared` and go into the public build.
- When building, `dist/assets/sound/skid.mp3` must be there; it is not in git.
- **Waits for the owner:** remarks on the lines (a private page with all 351, made by `node tools/voices/page.mjs <file.html>`; its place is in the session memory, not here), a TURN key for voice chat, the paid Cloudflare plan before many people come (brief 28, "How many can play"), one look on a real phone.
- **Own server, to look at:** the owner has a free Oracle server and does not know how much room is left on it. It could carry the streets without Cloudflare's daily allowance, and the voice relay (coturn) that otherwise needs the TURN key. Not checked: what kind it is, what already runs there, free memory, disk and traffic, distance to Kerala. Needs the owner to sign in; decide in the blueprint, change nothing on it without a yes.
- **Slow on a first visit, next to fix:** a computer downloads 46 MB (26 MB ground and wall pictures as JPG, most of the rest people), a phone 18 MB. Files asked for quietly before Play wait at the back of the line afterwards (asphalt for 35 s): raise them at Play. Ways: pictures as WebP or KTX2, people packed with meshopt, only what the first view needs before the street opens. Measure on the live address, not on this computer.
- **Still open from before:** rewrite and record the lines once his remarks are there (brief 26, point 11); [brief 25](briefs/25-the-court.md), the court, first order the phone screens, then this download; [brief 27](briefs/27-the-living-town.md), the living town, one batch at a time.
- **Publish again:** `npx vite build`, then `npx wrangler deploy`, then `node tools/live-check.mjs https://averagesunday.gaznil.com` (2 to 4 minutes over a normal line, two visitors must see each other). Right after the first deploy the address answered 404 for about a minute; that is normal.
- **Brief 26 checked, 29 December:** types, six offline checks, complete online check (119 s; friends’ streets, riding along), touch, settings, map, start screen, sound, arrival, `ride1`, `stuck`, drift with scooter, car and auto. Not checked: drift with a bus, a real phone.
- **Checked before publishing, 29 December:** types, six offline checks, start screen (`menu-check`), arrival without a stop (`arrival-check`), phone controls, settings, picture quality, `ride1`, `stuck`, Milma, tea shop, taking vehicles, the complete online check (8 visible players, 58 frames a second).
- **Not run:** speed while riding, a real phone.
- **Checked on the live address, 29 December:** two visitors see each other, credits open, no errors. Over a line of about 1 MB a second: start screen 5 to 8 s; street 23 s after an immediate Play on a phone-sized screen (18 MB), 48 s on a computer (46 MB). Watch it with `node tools/live-watch.mjs <address> [phone]`.

**Done on 29 December, before going live:**
- The skin colour reaches the lightest hands and faces (`body.ts`, `models.ts`: the limit follows measured texture colours, `.66` to `.85`).
- The start screen is redrawn after the owner's fourteenth message: words instead of icons, the shop-sign typeface (`tools/menu-font.py` cuts it), cream and mango only, "Play as <name>", weather as the seventh list. Gone: heading over the title, Enter badge, pencil, turn buttons (still there for the keyboard), purse, glow. Pictures in every size: `node tools/menu-views.mjs`.
- Tests put right, the game was not at fault: the online test has its own address (5196), because an open `play.cmd` window joined it as a third player; three reports instead of two; E is pressed only when the offer has no message.

**Seen, for the next batch:** the scarf has a torn, jagged edge where it meets the top (Meera from behind, first to fix); the title touches the head on a phone; every visit asks for all files again (a `_headers` caching rule would make the second visit quicker); collars and wrists fade to white on some bodies; Ananya wears a hood under "Hair"; panels inside the game still use the system typeface; Settings too.

**New on the night of 28 December:** vehicle sounds per kind (the owner: "sounds is good"), leaf-by-leaf plants, painted poster picture and hand-cut title lettering after the owner's two references, with a small auto driving along the progress line (`index.html`; pictures in `public/assets/menu`, not in git, originals in `captures/entrance`; look at it with `node tools/loading-look.mjs`), purse, light and settings at the top right of the start screen (`src/features/menu/panel.ts`), three reports from three connections before somebody is removed (`server/moderation.ts`), the walk-in tea shop has an invented name, Credits link.

## Brief 24, 29 December 2026: live
His words, 29 December: "yes go live when the characters are done". It covers this one release (new version and the short address), not the merge of pull request 2.
The phone could not hold the game (1.1 GB, iPhone Safari ends such a page and says "A problem repeatedly occurred"). What is different now:
- **Two steps** (`src/core/main.ts`): `features/menu/lobby.ts` shows only the player in front of a still picture taken from the same eye (`core/lobbyView.ts`, pictures made with `node tools/lobby-picture.mjs sunny|evening|rain`, kept in `public/assets/menu`, not in git). After Play the loading picture covers `core/street.ts`. `?off=menu` and `?cam=` go straight to the street. Weather changes without loading the page again.
- **Phone sizes** (`core/device.ts`, `light` 0 to 2, `?light=` for tests): small textures (`assets/tex/small`, made by `tools/fetch_assets.py`), small shadows, no mirror, `slim.ts` frees shapes the graphics chip already has. If the page dies while the street loads, the next visit notices and starts one step lighter.
- **Memory on a phone-sized screen** (`node tools/memory.mjs [address] --tight`): start screen 108 MB, highest 600 MB (extra light 560), playing about 510 MB; before 1,104. The goal of 450 is not reached. **No real iPhone was tested.**
- **Freezes removed:** three 0.187 changed the depth picture's format at the first change of size and built every material again (1.2 to 1.5 s in the middle of play), see `view.renderTarget.depthTexture.type` in `look/index.ts`. Sounds are made during loading. Check: `node tools/arrival-check.mjs`.
- **Map credit:** one small line on the loading picture and in Settings (OpenStreetMap allows that for games, it must stay readable).
- **Characters** (`src/core/costumes.ts`, `avatar.ts` 8 to 12): Gandhiji, Ezhuthachan, Modi, Pablo Escobar, Bin Laden, first in the list and for new visitors. Look: `node tools/people/dress-look.mjs <name>`.
- **Short address:** `wrangler.jsonc` has averagesunday.gaznil.com next to the long address. Live since 29 December.

**Work begun, saved and pushed, not joined. Nobody is running. Go on in this order:**
| Lane | Branch, folder | State and next step |
| --- | --- | --- |
| speed | `n-speed`, `core` | vehicles outside the picture skipped, hidden riders not drawn, first pictures prepared behind the loading screen. Not proven: measure old against new on a quiet computer. The small map is 184.77 px off centre (`map-view-check`), the first vehicle sometimes stutters (`take-check`). Codex conversation id kept: `go.ps1 speed core gpt-6.3-astra medium p30.txt` goes on with it |
| exact places 1 | `n-exact`, `astra` | pink row with Milma ([brief 23](briefs/23-exact-places.md), part 1). Over two triangle limits. Goes on the same way: `go.ps1 exact astra gpt-6.2-sol medium p33.txt` |
| exact places 2 | `n-northwest`, `boards` | AKG statue, wall, scaffolded column built, **never seen in the game**. 15,349 triangles, over the street limit (320,683 of 302,000): the speed lane must make room first. Look from reference frames 098, 101, 091 |
| cloth | `n-cloth`, `cloth` | standing mundus look real in Blender, seated ones bunch at the hips, not seen in the game. Next: `node tools/cloth/drape.mjs captures/cloth sitLong` with `BLENDER` set, over 3 minutes |
| vehicles | `n-cars`, `sol` | not started. 47 photos with licences in `refs/photos/vehicles` (`found.json`), not looked at yet; no Piaggio Ape, no Omni or Eeco. Prompt `p31.txt` |
| light | `n-light`, `look` | good below roofs and the big tree, costs about 1.1 ms. Joins after the speed lane, then the full bake |

**Still missing for the entrance ([brief 22](briefs/22-entrance.md)):** the picture is one layer with a slow drift, not three; the signpost menu; the start in the same viewpoint as the picture; a judge who did not build it.
**Voice chat stays off** on the live site: it needs a TURN key from Cloudflare (`TURN_KEY_ID`, `TURN_KEY_API_TOKEN`), which only the owner can make.
**Not checked:** a real phone, voices by a Kannur speaker, a full room over the real internet.

## First now (28 December 2026, evening): the owner's eighth message
His words: [OWNER-NOTES.md](OWNER-NOTES.md), eighth message. These come before the "Next, in order" list below. Tick them here as they are done.
- [x] Changing the quality breaks the ground. Cause: three 0.187 writes still objects again after a texture is remade, but not their places (`repairStill` in `src/look/index.ts`). Check: `tools/quality-check.mjs`.
- [x] Look around with the mouse while driving an auto, car or bus. Check: `tools/people/look-round-check.mjs`.
- [x] No captions when people talk; "Subtitles" in Settings turns them on.
- [x] Clean screen: one Settings panel (gear or Esc, `src/core/settings.ts`); key hints go after two uses. Check: `tools/settings-check.mjs`.
- [x] Hitting people: they brace, are thrown, lie, get up, shout or chase. Children are never hit. Check: `tools/people/knock-check.mjs scooter|car|child`.
- [x] Lines rewritten (`characters.ts`, `dialogue.ts`, `hotel/talk.ts`) and recorded; the tea shop has voices too. New recordings: `node tools/voices/list.mjs > lines.json`, then `speak.py`. **Nobody who speaks Kannur Malayalam has listened yet: the owner should.**

### Queued by the owner's ninth message (28 December, evening), after the tasks above
- [x] **Vehicle sounds** (approved by the owner, 28 December, night): engines and all horns were not good. Study real recordings of each kind (auto, scooter, car, town bus, KSRTC, lorry), then replace; `src/audio/`, `public/assets/sound`, `tools/fetch_sounds.py`.
- [ ] **Different vehicles, each built properly:** real models seen in Kannur, each from its own photos (openly licensed ones in the repo, others only to look at). Rough version, zoom in, compare, fix, look again. `src/world/traffic/index.ts`. Goes together with "clear coat, rounder cars" below.
- [ ] **Water on the road looks fake**, and single trees: he notices small things.
- [ ] **All places exact (tenth message):** go through his own screen recordings picture by picture, Milma first, then every shop and building; list each with name, position and a cut-out picture. Where the recording is not clear, find the place's pin or map code and look at it in the browser. One agent only finds and lists places, another builds. The owner confirmed (28 December): open Google Maps in the browser, take screenshots to look at and to understand how the real place is, then build our own from that. Their pictures, textures and map data do not go into the game or this public repo; positions come from OpenStreetMap. The real Caltex Milma booth is a deep shop under a wide sky blue and white board with a milk wave, blue crates and gas cylinders in front.
- **Google Colab is allowed (eleventh message)** for heavy work done once, ahead of time: baked light, textures, Blender models. It cannot speed up the live game. Check that units are left before using it.
- Way of working he asked for: references first; at "done" treat it as a first draft and get a second opinion from another agent (Antigravity, Claude, Codex; he can connect a second Codex account when the limit is reached: ask him then). Decide open questions yourself and flag them; at the end say what is still rough and what could not be checked.

## Newest (28 December 2026, 16:05): read this first, the list below it is older
- **Goal in the owner's words:** [OWNER-NOTES.md](OWNER-NOTES.md), messages 4 to 6: circled things are only examples, fix everything; benchmark is polished games; use the keywords. Honest state of each keyword: [LOOK.md](LOOK.md), "Honest check".
- **Done since:** vehicles stay detailed to 90 m (`tools/traffic/approach.mjs` shows it); big rain tree over the auto stand (`standTree.ts`) with shade (`look/shade.ts`), finer leaves on all trees, five autos, scooter moved off the island; birds repaired (joints were bent after placing: never use `positionNode` for that on instanced things); **clear afternoon sun is the standard light** (`MOODS.sunny`; `?time=evening` is the old one).
- **Next, in order (state 28 December, 18:50):**
  - [x] Ground cover: `src/world/street/verge.ts`, limits in `tools/street/check.mjs`.
  - [x] Milma: booth, benches, buying tea and cigarettes, no GPay (`src/features/milma/`, `tools/milma-check.mjs`). An outside judge gave the first version 5/10 for the booth and 3/10 for the people; the second round fixed most of the booth.
  - [ ] **Milma's people are still weak:** mundus like balloons, two faces too pale. Two rounds are used up, so change the approach: simulate the cloth once in Blender on the seated and the standing body, store the shape (replaces `dressSeat` in `milma/tailoring.ts`), then use it for all people. The banana plant beside the benches (`street/lots.ts`) looks like paper.
  - [ ] **Light worked out ahead on Colab** (sky light and bounce for houses, ground, people, vehicles): an agent builds it on branch `n-light`, folder `.worktrees/look`, only in `src/look/` and `tools/light/`. State 28 December, 19:00: interrupted. Export, a first small bake on Colab (0.02 units, 173.74 left, no session open) and the game's side exist (`src/look/baked.ts`, `src/look/baked/`), saved as work in progress. Still to do: look at pictures with and without (`?baked=0`), full bake, `tools/light/check.mjs`, cost, `tools/quality-check.mjs`.
  - [ ] Banana plant: rebuilt leaf by leaf (`src/world/street/banana.ts`, within 48 m), types and street check pass, **no picture looked at yet**: `node tools/look-at.mjs "30,1.7,-28,32,0.9,-36" "30.5,1.5,-33.2,34.5,1.6,-37.5"`.
  - [ ] **After the restart, in this order:** those pictures; `bash captures/checks/run5.sh` (repeats take, map-view, touch, menu, hotel keyboard, online one after another and notes memory errors; results in `captures/checks/run5.txt`); then wake the light agent or go on in `.worktrees/look`; then speed; then `npx vite build` for `play.cmd`. At 19:05 on 28 December nothing could be tested: 0.3 GB of memory and 0.16 GB of disk left.
  - [ ] Speed back (see below); clear coat, rounder cars; house fronts; kerb corner; the rest of the older list.
  - [x] `poop` connected to `street-reaction`.
- **Checks:** pass: types, map, street, people, quality, milma, hotel room, knock, look-round, settings, audio, small-life, bar, `ride1`, `stuck`. Online passed 13 steps, then ran into the 280 s limit of the queue: repeat with more time. Being repeated: take, map-view, touch, menu (they failed while the computer had no memory left). Not measured: speed after all this.
- **Test queue:** `tools/chip.mjs` signs its lock again every 4 s and drops one older than 45 s; before, Codex could not see our process and took the lock away.
- **Disk:** 0.3 GB free at 18:50, because the Windows page file grew to 13.7 GB. Look before starting builders or a build.
- **After that:** [brief 22](briefs/22-entrance.md), loading screen, entrance, player dashboard. The owner said: queue, do not drift.
- **Tried:** ambient occlusion (3 ms) and bloom (6 ms) hardly show, so they are off; `?ao=1&bloom=1` turns them on. Shadows on the ground were hidden by the wet-road glare limit in `materials.ts`; it now depends on wetness.
- **Checked 16:12:** 6 offline checks, `ride1`, `stuck`, `fight-check` pass. Riding on High, charger in: **48.5 frames a second, 1.21 million triangles, 19 of 1196 pictures slow** (51.3 before the tree, the sun and the detailed vehicles). `dist` is built from this state.
- **Not checked:** phone, online, hotel, menu, start sound, voices by ear, playing by hand (`captures/checks/run2.sh` runs the first ones). A control for the player to choose the light is missing (brief 22).
- Look with `Q="time=evening" node tools/look-at.mjs "x,y,z,tx,ty,tz"`.

## Now (28 December 2026, 15:55): start with these
1. Read [the owner's exact words](OWNER-NOTES.md), all three messages, then [brief 21](briefs/21-owner-feedback.md). Everything is on `realism-1` (pull request 2, not merged). Quality counts as much as speed: the goal is to beat [the rival's game](RIVAL-GAME.md) in every corner and texture.
2. **Joined and working:** part A; speech (`src/people/characters.ts` 27 people with their own lines, `dialogue.ts` shared lines, `spoken.ts`, `src/audio/talk.ts`; 450 recordings in `public/assets/voice`, which is not on GitHub: made with `tools/voices/list.mjs` and `speak.py`, model `sulabhkatiyar/indic-tiny-tts-malayalam`, CC BY 4.0, voices from AI4Bharat Rasa); people who fight back, chase, flee, call others, real falls (`feet.ts` `bodyMotion`, `social.ts`, `player.hit`), look at them with `tools/people/motion-strip.mjs`; woven checks on lungis; birds, carol songs and the new start sound (branch `n-birds`, joined, **pictures not looked at, sound not listened to**).
3. **Left, most important first:**
   - The same quality near and far: vehicles changed to a plain version at 15 to 19 m (`RANGE` in `src/world/traffic/index.ts`), then houses, trees, people. Prompt with the full task: `.worktrees/lanes/p26.txt`.
   - Everything circled in picture c3: trees, cars, kerb corner, hut.
   - The auto stand corner: big rain tree, Milma booth with smokers and benches. Prompt `p24.txt`; Codex only began it (branch `n-corner`: does not compile, `foliage.ts`, the `standTree` and `src/features/milma/` are missing).
   - The dropping: `src/features/birds/dropping.ts` sends `poop`; the social feature listens to `street-reaction` (`reactAt` in `social.ts`). Connect them. Old still crows in `street/details.ts` must go.
   - Getting in and out of vehicles as a movement, hands on the wheel (`p25.txt`, point 4).
   - Checks not repeated since the joins: `captures/checks/run2.sh` runs them in turn; then `lag.mjs` with the charger in, `shake-check.mjs` old against new (`.worktrees/phone` stands on f28d7e5, afterwards `git checkout -f n-phone` there).
   - A judge who did not build it.
4. Codex's allowance is back at 18:01. The disk was down to 0.25 GB this afternoon: look at the free space before starting builders or tests.
5. Do not run tests while the owner plays (`play.cmd`, port 5195). `dist` is the 14:12 build: `npx vite build` when he has closed the game, so that he sees the new things.

**Decided 27 December 2026:** the first place is the real **Caltex junction (Caltex Circle / Gandhi Circle), Kannur**,
as close to the exact real place as we can get. Target: playable by the morning of 28 December, 29 December at the latest.

## Night of 28 December 2026: the live state (whoever leads reads this first)

**Goal, unchanged:** by the morning the owner opens a full Caltex junction on this laptop, at least as good as [the rival's game](RIVAL-GAME.md). Plan: [brief 18](briefs/18-night.md), [brief 19](briefs/19-hotel.md) (hotel), [brief 20](briefs/20-real-fronts.md) (building fronts).
**Lead:** Claude joins and checks, Codex builds. If this chat stops, any agent can lead from this section alone: Claude on another account, Codex (Astra, Sol), Gemini in Antigravity, Cursor or another tool. Only one lead at a time: `git pull`, read the last commits and `log/*.started` first. The owner is asleep: ask nothing, decide and note it here.
**Without Codex:** the unfinished work is in the branches, not in the conversations. Open the job's branch, read its lane in brief 18 (hotel 19, fronts 20) and `git diff realism-1...HEAD`, then go on. On another computer: clone, `npm i`, then the download scripts under "Fresh computer" below.
**Going live needs the owner's own yes in the morning.** So do merging to `main`, force-push, deleting anything, and paid credits.

### Done: joined on `realism-1` and pushed
Scooter, view toggle and map, junction with signals and pump, start screen with own character, people who talk and scuffle, hoardings, phone controls, Christmas. Joined in the morning (07:16 to 07:32): the tea shop with ordering food (brief 19, both parts), shop fronts, KSRTC stand and landmarks (brief 20), the new town bus, autorickshaw and cars, and online for all of it (avatars, quick messages, pushing with consent, shared vehicles).
**Speed after all joins:** riding on High 40 frames a second (99.3% of frames in time, 270 draw calls, 1.03 million triangles), Medium 51 (measured before the trees). Eight visible players online: 53. Always compare with `--with "off=menu&quality=high"`; without `off=menu` the start screen stays open and the number is false.

### The outside judge, 28 December 07:35 (Gemini, given only pictures, not told whose they are)
| | Ours | Rival |
| --- | --- | --- |
| Street and buildings | 4 | 8 |
| Inside the tea shop | 5 | 7 |
| People | 2 | 7 |
| Vehicles | 5 | 7 |
| Whole picture | 4 | 8 |

The lead agrees with the order. **The bar is not reached yet.** What to do, most important first:
1. One kind of people: replace the block figures in the bus and autorickshaw, better heads and hair for the tea shop guests.
2. Green: trees over the road, hedges and palms on the bare lots, real clutter. His road is framed by trees, ours is open.
3. Light: clear sun with dark contact shadows under wheels, feet and tables. Our light is flat; his is a sunny morning.
4. Autorickshaw proportions, bus wheels with depth and dirt.

**Since that judgement (08:10):** drivers and passengers are real figures now (`src/world/street/seated.ts`), and the first round of trees, hedges and lot walls is joined (`src/world/street/lots.ts`). Both passed the checks. The judge has not seen them yet. On phones the small map covered the thumb stick, so nobody could walk: fixed.

### Half done: on its own branch, not joined
| Job | Branch | Folder in `.worktrees/` | Prompt | State |
| --- | --- | --- | --- | --- |
| Greenery, round two | `n-places` | `boards` | `p21.txt` | compiles, all offline checks pass, **left out on purpose**: grass tufts and hoarding hedges are better, but the mango crowns came out thin, and the lots at (-40,-28) and (-45,45) are still bare. Take the tufts, bring back round one's crowns |

### Restarting a job
Everything is in `.worktrees/lanes/` on the laptop (not on GitHub): prompts, scripts, `log/`.
- In PowerShell from the main folder, only if the job is not running:
  `powershell -NoProfile -ExecutionPolicy Bypass -File .worktrees/lanes/go.ps1 green2 boards gemini-4-neon-high high p21.txt`. For Codex use `gpt-6.2-sol` or `gpt-6.3-astra` as the model.
- Codex's allowance is back at 10:01 on 28 December. Gemini's five-hour allowance ran out at 08:08 and starts again at 08:49.
- A finished job writes `log/<job>.done` and saves and pushes its branch by itself. `save.sh <folder> <job>` does the same by hand. Two jobs at a time is safe.
- If the scripts are gone: open the job's branch in any agent and give it the matching point of the list above, and this file.

### Next steps, in order
1. Greenery: as described above, a new approach (not a third round of the same).
2. Tea shop guests, then points 3 and 4 of the judge's list, then the judge again with new pictures (`.worktrees/lanes/judge/`).
3. Speed on High back to 50 or more: the wet-road mirror and the big shadow are what Medium leaves out, look there first.
4. Make the buttons and panels on the screen one style.
5. The pull request from `realism-1` to `main` is not merged. Merging and going live need the owner's own yes.

### Playing it
First load on the laptop: 25 seconds. Two windows share one graphics chip and are slow; test online with the first window made small.
Double-click `play.cmd` in the main folder: http://127.0.0.1:5195, with online play between two windows on the same computer. It serves the last build: run `npx vite build` after changes. The pull request is number 2.

### How to join
In the main folder on `realism-1`: `git merge --no-ff n-<job> -m "Join: <job>"`, then `npx tsc --noEmit`, the job's own check, look at the pictures, `git push`.

### Checks
| When | Command |
| --- | --- |
| after every join | `npx tsc --noEmit`, `node tools/check-all.mjs offline` |
| hotel | `node tools/hotel-check.mjs` (parts: `room`, `compare`, `keyboard`, `touch`, `all`), pictures of an order: `node tools/hotel-look.mjs` |
| online | `node tools/online/check.mjs`, `node tools/check-all.mjs online` |
| vehicles | `node tools/traffic/vehicles.mjs`, `node tools/traffic/check.mjs` |
| places | `node tools/buildings/check.mjs`, `node tools/look-at.mjs "x,y,z,tx,ty,tz"` |
| map, Christmas, start screen, phone | `node tools/map-view-check.mjs`, `christmas-check.mjs`, `menu-check.mjs`, `touch-check.mjs` |
| at the end | `node tools/check-all.mjs sound`, `play`, `speed` (alone, no builder running, charger in) |

Limits: riding at least 98% of frames in time (34 ms). The browser tests wait for the graphics chip by themselves.

### Rules that are easy to forget
Public repo: no keys, private paths or personal details. Nothing copied or traced from Google. A real shop name with an invented room needs the shop's yes or an invented name before going live. Comedy only: no blood, weapons or insults. Update this section after every finished step and push.

---
Below: the older record. Where it differs, the section above counts.

## The place
- Centre: 11.8761, 75.3735 (OpenStreetMap roundabout, way 26475380, on NH66)
- Build radius: about 150 m. OpenStreetMap buildings / road pieces inside it: 51/31
- Named in the map: Caltex Tower (3 floors, way 762245860), a Milma booth (way 799286817), two bus stops

## What "exact" means
- From map data: roads, the circle, building outlines and positions. Check them against photos, since the map can be out of date.
- From our own photos: heights, shop fronts, colours, walls, wires, trees, signs.
- Never copied from Google Maps or Street View. See [MAP-DATA.md](MAP-DATA.md).
- Decided by the owner on 27 December: real shop names, taken from OpenStreetMap. Details in [ROADMAP.md](ROADMAP.md).

## Who builds
Astra and Claude are equal leads; Sol, Sonnet, Luna, Haiku and Gemini help. Follow [WORKFLOW.md](WORKFLOW.md) and
[LOOK.md](LOOK.md).
The owner said yes on 27 December 2026 to starting the look and the speed test. Do not wait for the owner's photos: start from
[refs/COMMONS.md](../refs/COMMONS.md) and OpenStreetMap, then correct details when newer photos arrive.
Codex is updated to 0.180.0 and the installed copy reaches Astra 6.3 (tested). Free disk was 6.8 GB on 27 December.

## Where we are (27 December 2026)
- **Gate 0 done:** [CONVENTIONS.md](CONVENTIONS.md), [photo notes](../refs/OBSERVATIONS.md), map data in `data/`, credits.
- **Gate 1 passed.** Target picture approved ([circle-evening.jpg](../refs/target/circle-evening.jpg)). Engine chosen by the
  [speed test](SPEED-TEST.md): plain Three.js in WebGPU mode. Real map built, with open points in [MAP-DATA.md](MAP-DATA.md).
- **Gate 2 passed.** The owner said yes on 27 December ("Gate 2 yes, fix the statue first"). The statue is now sculpted from the
  photo by `tools/statue/` (posed body plus cloth as a distance field, about 11,500 triangles).
- **Gate 3 passed.** The owner said yes on 27 December ("Gate 3 yes, start the first ride in new chat"). Everything is joined: 51 mapped buildings and four landmarks
  ([brief 08](briefs/08-buildings.md)), 108 **invented** shops and houses on plots the map leaves empty (`tools/buildings/infill.mjs`
  writes `src/world/buildings/infill.ts`; the AKG garden stays empty), the street ([brief 09](briefs/09-street-life.md)), 28 people
  ([brief 10](briefs/10-people.md)), moving traffic, and sound ([brief 11](briefs/11-sound.md)).
  - Speed, last run: **58 fps** over 60 s on mains power, 99% of frames in time, 265 draw calls, 926,000 triangles. It is above the
    starting limits in CONVENTIONS and still passes.
  - Independent judge: 5/10, then 4/10 from a second model, both "not yet". After that, one last round: the rain tree moved off the
    tower, the long side of Sunday Stores became four shops, smaller headlights, people under the bus shelter, straighter mundus.
    **It was not judged again after that round.**
  - Measured against the target picture, and rejected: "hoardings too small" (0.79 of the building's height, 0.73 in the picture)
    and "road too bright" (near road 114 of 255, 108 in the picture).
  - Known weak points: window and shutter shapes repeat, the people are western models in local clothes, no Malayalam on any sign
    (the owner has since chosen real shop names, see ROADMAP).
  - The owner had the game open with sound on and said nothing about it, so the sound is still not confirmed good.
  - Owner's feedback, kept for the Gate 4 batch: the live game looks softer than the result sheet, movement feels weak, Shift does not run.
  - Fixed after the yes: the player sank 16 cm into the shop paving, so the feet were hidden. `playtest.mjs` now checks it.
- **Gate 4 passed.** The owner said yes on 27 December ("gate 4 is yes") ([brief 12](briefs/12-ride.md)). Three free yellow scooters: E to get on, ride, park, get off. Shift runs, walking has
  weight, the camera is softer and never inside a wall or bus, traffic and people mind the rider (`src/core/ride.ts`, `body.ts`, `chase.ts`, `prompt.ts`).
  - Speed while riding: **55 fps** over 60 s on mains power, 98.9% of frames in time, 258 draw calls, 962,000 triangles.
  - Drawing at 100% failed (42 fps). Now 83% of the window's real pixels plus a sharpening filter (`look/index.ts`), as crisp side by side. The game tries a larger
    picture by itself when every frame is in time. The softness the owner saw came from Windows' 150% scaling: only 56% of the real pixels were drawn.
  - The same laptop was slower that day: Gate 3's version measured 52 fps instead of 58. Compare versions on the same day, never with an old number.
  - Judges after two rounds: Neon rider 6, camera 8, picture 7 (first round 4, 6, 6). Not judged again after the last fixes (feet on the board, lamp glow, helmet height).
  - Known weak points: the rider sits far forward because his arms are short, blank number plate, plain rear body, pale petrol-pump forecourt, no gear or horn sound.
    Getting on checks for walls at chest height only, so it works across a low barrier.
  - The central island follows what stands there in 2026, from the owner's screen recording, looked at only. Kept by the owner's decision, see [MAP-DATA.md](MAP-DATA.md).
- **Gate 5 built and joined on 27 December 2026. The owner's verdict: NOT approved, "this quality is weak", and it must not go live.** The functions stay; the quality comes first, see "Do next". Briefs [13](briefs/13-online.md), [14](briefs/14-premium-sound.md), [15](briefs/15-shop-names.md). All ten checks passed on this computer. (Live since 29 December 2026, see the top.)
  - Online (`server/`, `src/online/`): two browsers see each other walk, ride and share the three scooters, and hear each other's voice by distance. Mute, block, report. If the server dies the game plays on alone and joins again later.
  - Scooters left behind go home (solo: unseen, or after 40 s from 10 m off; online: after 45 s with nobody within 12 m). One parked on the circle had jammed all traffic.
  - Sound: own engine that follows the throttle, traffic with separate engines, cues, tea stall, street echo. 11 new recordings, licence of each looked up at its source. **Nobody has listened yet**: measured only. The owner's ear decides.
  - Shop names: 20 real ones from the map in 19 walls plus Sheen Bakery, painted signs, lit interiors, 50 invented names for the rest. Left out: Bharat Petroleum, E sand, PWD, Caltex Tower, Khadi (no fitting wall near enough, or more than 130 m away), the jail on purpose.
  - Speed riding: **56 fps** on mains power, 98.1% of frames in time, 247 draw calls, 961,000 triangles, playing alone. Not measured with a full room.
  - Outside judge (Neon, one round): signs 2, interiors 2, other players 4 (their mundus stood out like cones; fixed after), panel 7. It wants people and clutter in the shops, brushwork and weathering on the signs, Malayalam (we only have it where the map does), less repeated facades.
- The road flicker is gone: the renderer uses `reversedDepthBuffer`.

Fresh computer or missing files: `npm i`, `python tools/fetch_assets.py`, `python refs/fetch_photos.py refs/photos`. Then
`python tools/fetch_people.py` and `python tools/fetch_sounds.py`.

## Do next, in order
1. **Quality batch, before anything goes live** (ordered by the owner on 27 December 2026, in a new chat). Goal in the owner's words: beat the game in the reference video "in the bike riding, motion movements, motion blurs, and everything".
   - The owner gave four videos (file names below, in the owner's Downloads folder; not in this repo). The first three show keywords that are said to make agents build better quality; the fourth shows a game somebody built, and that is the one to beat.
     `5456v1sdmqpl82ebrf6v.mp4`, `bwbuxcvdz7aznb7zyopj.mp4`, `AQPEeiJN6H9BqiH9FAeOE43TeQIY2_qxxYM_TBGTURtJ1wk8rT8EdI3L_VehyBuPXIee.mp4`, then the game: `AQOZCy49GVJBAzGuNGoBaeSNGtVXgTN3IPuogHD_SKBIMtOj4Q9_d5vzqTcp_hK.mp4`.
     **Watched, compared, approved and built on 27 December 2026, on the branch `quality-ride` (not pushed, not merged): [brief 16](briefs/16-quality-ride.md).** The ride is now from the rider's eyes (V: from behind, B: speed effects off).
     **Approved by the owner on 27 December 2026.** The outside judge still prefers the reference (ours about 5 of 10, theirs about 8); both fix rounds are used, do not start a third.
   - The keywords are only a start: use own knowledge and research. The owner is open to another engine or system, or to improving this one. Check what limits us first; the engine was chosen by the [speed test](SPEED-TEST.md).
   - **Next job, planned in [brief 17](briefs/17-realism-1.md):** every element as real as it can be, each from 2 or 3 real references, scooter first ([IDEAS.md](IDEAS.md), "Quality"). The owner's wish of 27 December 2026. It needs its own brief and a plan shown first.
   - Done when an independent judge, seeing both videos side by side, prefers ours for riding, movement and picture, at 30 frames a second or more on the owner's laptop, and the owner agrees.
2. Not confirmed by the owner: the new sound. The verdict did not name it.
3. Gate 6, live, only after 1. Needs from the owner: a yes to deploy, a Cloudflare account, and for voice a TURN key (`TURN_KEY_ID`, `TURN_KEY_API_TOKEN`). Before it goes live:
   - Write the server part that fetches short-lived TURN passwords. It does not exist: a safety check stopped the builder, because it uses account credentials. Until then voice works on localhost only and the button says so elsewhere.
   - Make reports harder to abuse: one person with three browsers can have somebody removed for 24 hours, and a removed person can come back by clearing the browser.
   - Measure a full room (8 visible players) on the laptop. Touch controls for the phone.
4. Festivals are planned in [FESTIVALS.md](FESTIVALS.md); not started. The owner's wishes are in [IDEAS.md](IDEAS.md). Do not start them unasked.

**To show online play:** `npx vite build`, then `npx wrangler dev --local --ip 127.0.0.1 --port 5195`, and open http://127.0.0.1:5195 in two windows, one of them private (the same browser profile counts as one person). `vite` alone always plays solo.

To show the owner the game: `npx vite --port 5180 --strictPort --host 127.0.0.1`, then http://127.0.0.1:5180. Pushing to GitHub is part of the work since the evening of 27 December 2026 (the owner's order): see "GitHub" in [WORKFLOW.md](WORKFLOW.md). Going live still needs its own yes.

**How the owner wants it done:** as a system, not as single fixes. Collect feedback, put it in the next gate's brief, build in parallel lanes,
run all checks once, show one result. Do not stop to fix or ask about each remark.

## Checks
**All of them, in the right order:** `node tools/check-all.mjs`, or parts: `offline`, `sound`, `online`, `play`, `speed`. The single commands:

`npx tsc --noEmit`, `node tools/street/check.mjs`, `node tools/buildings/check.mjs`, `node tools/traffic/check.mjs`,
`node tools/people/check.mjs` (these can run together), then `node tools/audio/check.mjs` (it hung once beside the others), then alone on the graphics chip:
`node tools/playtest.mjs` (or one part: `walk`, `view`, `ride1`, `ride2`, `ride3`, `stuck`, then a seed) and `node tools/measure.mjs --seconds 60 --ride`. A frame counts as in time up to 34 ms.
To see the ride: `node tools/ride-look.mjs <folder> rain=1` saves pictures, `FILM=1` a film; `node tools/look-at.mjs "x,y,z,tx,ty,tz"` shows any corner. Builders working at the same time make the speed number wrong.

Owner's notes: the owner told us to use the screen recording of Google's view on 27 December. It was looked at only, for the central island; nothing is copied from it
(see MAP-DATA). A phone video from the junction may come and is still the better source.
Update the place to today's look later.

## Already researched, do not repeat
Tools, rejected tools and reasons are in [TECH-DECISIONS.md](TECH-DECISIONS.md).

- Free online limit: 100,000 Cloudflare requests a day, and 20 incoming messages count as 1. The game must still work solo.
- Rocketbox people wear mostly western clothes, and have no run, dance or drive animation. Both need work.
- The build laptop had about 8 GB of free disk. Check before downloading; use the `mid` avatar pack, not `high`.
- Traffic: letting cars and walkers both say "after you" jams for ever, however it is tuned. What works is a strict order on the circle and
  one shared zebra crossing (`src/world/traffic/zebra.ts`). Test many random starts: one lucky start hid a jam.
- The processor's work per object is the main cost (about 80% of a frame is handing objects to the chip), so fewer, larger objects help most. With the frame cap on,
  picture size counts too: 100% cost about 8 frames a second against 83%.
- Film mode for video: render frame by frame, separate from live play.
