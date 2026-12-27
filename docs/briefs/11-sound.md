# Brief 11: sound (Sonnet)

**Goal.** Close your eyes and you are at a wet Kerala town junction at dusk. Your slot: `src/audio/index.ts`, already called by the game.
Read it, `docs/CONVENTIONS.md`, `docs/LOOK.md` (sound lines) and `src/world/street/placements.ts` (positions of trees, poles, stall, bus stop, vehicles).

**Get the sounds.** Real recordings, only CC0, public domain, or CC BY with credit (check the licence on each file's own page, not in search results): Wikimedia Commons, Openverse,
archive.org, Kenney, BigSoundBank, OpenGameArt. No account, no payment, no video rips, no Freesound files whose licence you cannot see. Write `tools/fetch_sounds.py` in the style of
`tools/fetch_assets.py`: it downloads into `public/assets/sound/` (not in git) and, if ffmpeg exists on this PC, cuts, levels and saves small mono files (at most 3 MB in all; note
what it does without ffmpeg). Run it from the main checkout `C:/Projects/average-sunday`, because assets are served from there. One row per file in `CREDITS.md`: title, author, link, licence, change.
Do not send any personal details with requests; use a generic User-Agent.

**Needed, most important first:** steady rain; rain on tin (tea stall roof, bus stop) and on leaves (under trees); drips when it is dry after rain; distant town traffic bed; autorickshaw idle and pass-by;
bus or truck pass-by; short horns, far away, now and then; house crows; evening insects or frogs in the green plots; tea stall clatter and a low murmur of voices without recognisable words; footsteps on wet asphalt,
paving, soil or grass (4 variants each). What you cannot find with a clear licence, make with WebAudio (rain, drips, wind and insects can be good that way) and say so.

**Play them.** Plain WebAudio, no package. One master bus with a gentle compressor. Beds loop without a click (overlap two copies). Place sounds with `PannerNode` (HRTF only for the 4 nearest, else equalpower), falling off
naturally; the listener follows the camera. One-shots come at random times, pitches and places, never regularly. Footsteps follow metres walked (one step per 0.72 m, 0.95 m when running) and the ground name. Rain volume and
type follow `params.rain`. Also export `moving(name: "auto" | "car" | "bus" | "scooter"): (position: Vector3, speed: number) => void`, which returns a function that a moving vehicle calls each frame (engine loop, pitch from speed, at most 4 audible at once).
Browsers allow sound only after a key or click: start then, fade in over 1.5 s. A small round button at the top right and the M key mute and unmute; remember the choice in localStorage (guard with try/catch). Button: at least 44 px, visible
focus, `aria-label`, plain icon drawn as SVG, no text. If a file is missing, the game goes on without it and logs one warning.

**Check:** `tools/audio/check.mjs` renders 20 s of the evening and of the rain scene with `OfflineAudioContext` in headless Chrome (`npx vite --port 5191 --strictPort --host 127.0.0.1`, stop only your own at the end) and fails on silence, clipping (peak over
0.95), loop clicks, or a load over 3 MB. It must finish within a minute and not use the graphics chip. Also `npx tsc --noEmit`.
**Do not touch** anything outside `src/audio/`, `tools/audio/`, `tools/fetch_sounds.py`, `CREDITS.md`. Commit on your own branch in small steps; never push or merge.
**Final message, under 20 lines:** sound table (name, source, licence, real or made), check result, what you are least happy with.
