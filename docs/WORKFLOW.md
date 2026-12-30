# Workflow: how the agents build this

Set 27 December 2026 by Claude, then challenged and corrected by Astra as co-lead. Read after [HANDOFF.md](HANDOFF.md). The visual checklist is [LOOK.md](LOOK.md).

## The loop, for every piece of work
1. **Target**: a real photo or the approved picture, plus one number to hit (frame time, size, triangles).
2. **Build**: one agent, own files, own git worktree.
3. **Play**: a scripted playtest with real key presses. A screenshot alone does not prove it works.
4. **Judge**: a different model compares the result with the photo.
5. **Fix**: two rounds at most, then change the approach.

One batch per gate: brief (one page per lane), shared hooks committed first, lanes side by side in their own worktrees, join, `node tools/check-all.mjs`, judges, one result, notes.

**Checked against others on 27 December 2026, and kept.** Read, not installed: gstack, pstack (`cursor/plugins`), `mattpocock/skills`, the Karpathy rules, superpowers. gstack's own published tests show no clear benefit of its skills on Opus 5.6, and cost up to 16 times
a plain review. pstack is the same loop as ours with more steps, made for code reviews. Pocock's version needs a ticket tracker. The Karpathy rules are already in how we work. Nothing was installed. Taken over: commit the shared hooks before the
lanes start, so that no lane waits, and one command for all checks. Look again only if a gate takes clearly longer than it should.

## GitHub
Ordered by the owner on 27 December 2026: part of the work, never a brake on it.
- One branch and one pull request per batch. `main` always holds the last version the owner approved.
- Commit after every passing check and push at once. A crash or a full disk then costs minutes, not days.
- [check.yml](../.github/workflows/check.yml) runs types, build, map, street, buildings and traffic on GitHub's machines, side by side, on every push to a pull request. Nobody waits for it: go on building and look before merging.
- Checks that need the graphics chip or the downloaded people stay on the laptop: `node tools/check-all.mjs sound online play speed`, and `node tools/people/check.mjs`.
- Merge when the owner has said yes to the batch and the checks are green. Then the next batch starts from `main`.
- Lanes keep their local worktrees; only the joined batch branch is pushed. No issues, boards, or review rounds on top: the brief is the ticket and the judge is the review.
- Before each push: no keys, private paths, names of clients, or pictures from Google in the difference.

## Who does what
Astra and Claude are equal leads. Each decides in its own area. When they disagree, measure it in the game: the number wins.

| Model | Owns |
| --- | --- |
| **GPT-6.3 Astra** (Codex) | Engine, rendering structure, speed, walking and vehicle physics, online, joining the parts |
| **Claude Opus** | Target picture, light, material standards, rain, photo matching |
| **GPT-6.2 Sol** (Codex) | Map data into geometry, procedural buildings, people and their animation |
| **Claude Sonnet** | Main shop fronts, trees, street details, sound |
| **GPT-6 Luna, Claude Haiku** | Photo search, credits table, asset processing, running checks |
| **Gemini Neon** (`agy`) | Independent critic of pictures and of code. Works in every batch beside the three Codex accounts (owner, 30 December 2026). Its limits are hard to predict, so nothing may wait for it |

Both leads spend their time on decisions, joining and hard failures. In published tests Astra was about three times faster and
Opus won the 3D scene round (one attempt each, so a hint and not proof).

Nobody judges their own work: Astra judges what Claude builds, Claude judges what Astra builds.

## Order

The clock starts when building starts. If a limit is missed, cut size, never quality.

**Gate 0. Shared rules, 15 minutes.** Metres, north, origin at the circle's centre, file ownership, asset sizes. Photo
collection starts at the same time. Camera spots are fixed as photos arrive.

**Gate 1. Look and speed, in parallel**
- Claude: photo notes and the target picture.
- Astra: engine test. It must use realistic building density, textured surfaces, trees, one animated person, shadows and rain.
  An empty street passing 30 fps proves nothing. Compare engines with identical content.
- Sol: OpenStreetMap data into real roads, circle and building shapes.
- Haiku: openly licensed photos.
- Passes when the owner approves the picture and the speed check below passes.

**Gate 2. One finished corner, by hour 6.** A 20 m stretch at final quality: road, one shop, one tree, one person, light,
rain. Everything after this copies its materials and rules. This is what prevents a flat-looking game.

**Gate 3. The visible junction, by hour 16, in parallel.** Buildings the player cannot get close to stay simple.

| Lane | Owner | Files |
| --- | --- | --- |
| Buildings | Sol | `src/world/buildings/` |
| Shop fronts, wires, poles, trees, signs | Sonnet | `src/world/street/` |
| People and routines | Sol, after buildings | `src/people/` |
| Light, materials, rain | Claude | `src/look/` |
| Sound | Sonnet, after street | `src/audio/` |
| Joining and speed | Astra | `src/core/` |

**The final quarter of the time is only for joining, speed and visual fixes.** No new features.

**Gate 4. Ride. Gate 5. Online. Gate 6. Live** (needs the owner's yes). One after another.

## Rules that save time and credits
- **One agent uses the graphics chip at a time.** Writing code can be parallel; playtests queue. The engine's own notes show
  a second job on the same Intel chip turning 58 ms into 158 ms, which makes every speed number wrong.
- At most three builders at once.
- Every brief fits one page: goal, files, reference, the check, what not to touch. Agents get file paths, not pasted chat.
- Start at low effort. Go up one level only after a real failure caused by reasoning.
- Start from an existing kit, example or asset. Search the engine's feature list before writing an effect.
- Choose the model by usage left, how hard the task is, and measured quality. Astra and Sol share one Codex allowance.
- Read the Codex usage before each Astra job. Above 70% of the 5-hour window, only Sol and Luna. Above 85%, stop until it resets.
- If a model hits its limit, the lane moves to the next one: Astra to Claude, Sol to Sonnet, Gemini to Haiku.
- Commit after every passing check, so nothing is ever lost.

## Two checks that decide "done"
- **Speed:** a 60-second moving camera on Iris Xe, with 95 of every 100 frames at 33.3 ms or faster. Write down the internal
  resolution used.
- **Look:** same camera height, lens, road width, building outline and light as the photo, overlaid at 50%. Fix wrong shapes
  before polishing materials.

## Test tools to build first
- `window.__SUNDAY__`: position, mode, frame time, draw calls, triangles, whether loading has finished.
- Six fixed camera spots, each paired with a real photo.
- Start any scene directly from the address: time of day, rain on or off, camera spot.
- One command that visits all six, takes screenshots and writes the numbers.

## Commands
- Astra 6.3 needs Codex 0.180.0 or newer. Checked 27 December 2026: 0.164.0 refuses it, 0.180.0 works. For a lean run add
  `--ignore-user-config --ephemeral --no-subagents`, which avoids loading every connector.
- Codex waits for the keyboard unless it gets its text: pipe the question in (`codex exec ... - < question.txt`). In read-only mode it may refuse to open files, so put the files into that text. Pictures: `-i`. Astra then answered in 29 seconds.
- Gemini: `agy -p "..." --model gemini-4-neon-low`. Checked the same day.

## Sources
- [OpenAI: Building games with Astra](https://developers.openai.com/blog/how-to-build-games-with-astra): concept images first, named test scenes, state counters
- [BitsMinds: Opus 5.6 vs GPT-6.3 Astra](https://www.bitsminds.com/news/claude-opus-5-6-vs-gpt-6-3-astra-build-off-2026): one attempt each, so a hint and not proof
- [Codex pricing](https://learn.chatgpt.com/docs/pricing): token rates per model
- [Antigravity limits thread](https://discuss.ai.google.dev/t/antigravity-cli-workspace-and-google-ai-pro-accounts-are-practically-unusable/188232): one user's report
- [ThreeNative performance notes](https://github.com/ThreeNativeHQ/threenative-engine/blob/main/PERFORMANCE-LEARNINGS.md)
