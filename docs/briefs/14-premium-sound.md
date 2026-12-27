# Brief 14: premium sound (Gate 5, side lane, Sonnet)

**Goal, in the owner's words:** "like a premium game". Close your eyes and you know where you are: on foot by the tea stall, on the scooter in the rain, beside a passing bus. Read [brief 11](11-sound.md) (rules for sources and licences still hold),
`src/audio/engine.ts`, `src/audio/index.ts`, and where the hooks are called in `src/core/ride.ts`.

**Your files:** `src/audio/engine.ts`, `src/audio/index.ts`, new files in `src/audio/`, `tools/audio/`, `tools/fetch_sounds.py`, `CREDITS.md`. Leave `src/audio/voice.ts` and the exported names and types as they are: another lane uses them.

**Build, most important first**
1. **Scooter you ride.** A real small scooter or moped, not the pitched autorickshaw. At least two loops (idle, pulling) mixed and pitched by speed and `gas`; it rises at once with the throttle, falls and burbles when released, tyre hiss on wet road by speed, wind from about 6 m/s,
   a light brake squeak at the end of a hard stop. The engine starts and stops with the `start` and `stop` cues. It sits under the rider, close and warm, never thin or buzzing.
2. **Cues** (`cue()` queue, now only cleared): helmet on, start, stop, stand up and down, bump (louder by `strength`), horn (small scooter horn, H key), tap (quiet click for buttons), join and leave (two soft notes, almost nothing). At most three variants each, slight changes of pitch.
3. **Traffic with depth.** Autorickshaw, car, bus and scooter each with their own recording. Pitch bends as they pass (work it out from the closing speed, WebAudio no longer does it), high tones fade with distance, buses have weight. Horns come from real vehicles near you, not from nowhere, and not too often.
4. **Other players:** steps from the `feet` set, by ground, placed where they walk.
5. **Place:** rain that differs on road, tin, leaves and on the helmet while riding; crows with a natural rhythm that fall silent in rain; tea stall with glass, pouring and low voices; quiet echo of the street (one short convolution made in code). Under a roof the rain moves overhead.
6. **Mix.** Three buses (place, vehicles, me), gentle ducking of the place under your own engine, about -20 LUFS on average, true peak under -1 dB, and real quiet moments. No sound repeats recognisably within a minute. Buttons on the page play `tap`.

**Sources.** Real recordings with a clear licence only (CC0, public domain, CC BY), checked on each file's own page. One row each in `CREDITS.md`. At most 4 MB in all. Work from `tools/fetch_sounds.py`; the files land in the main checkout's `public/assets/sound/` (from your worktree: `../../public/assets/sound/`), keep the
old names working until the end. Listen with numbers: pitch, loudness and spectrum of every cut, because nobody can hear it for you. If no honest recording exists, make it in code and say so.

**Done when** `node tools/audio/check.mjs` passes with these added: a ride (idle, full throttle, release, stop) whose engine pitch and level follow the throttle within 150 ms; a bus passing whose pitch falls; every cue audible; loudness and peak inside the limits above; loops without clicks; load under 4 MB. Also save
`captures/audio/ride.wav` and `captures/audio/place.wav` (30 s each) for judging. No graphics chip. `npx tsc --noEmit`.
**Rules.** Checks finish in about a minute: split them into independent parts that run side by side (never two on the graphics chip), and still run every one. Commit on your branch in small steps. No push, no merge. No agents of your own. **Final message, under 20 lines:** table (sound, source, licence, real or made), check output, weakest sound.
