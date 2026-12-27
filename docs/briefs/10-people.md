# Brief 10: people with routines (Sol)

**Goal.** The junction is finished but empty. Fill it with people who look like Kannur on a wet evening and who are busy with something.
Read `docs/CONVENTIONS.md`, `src/people/index.ts` (your slot, already called by the game and the preview), `src/core/player.ts` (loading, root
motion taken out of `walk`, pace tied to distance) and `src/world/street/placements.ts` (where everything stands).
Files: `public/assets/people/<Body>.mid.glb` and `.low.glb` for the 11 bodies in `tools/fetch_people.py`, clips in `rocketbox-anims-male|female.glb`:
idle, idle_breathe, idle_look_around, walk, stroll, talk, listen, wave, phone_talk, phone_text, drink, newspaper, sit_down_table,
sit_table_idle, sit_chair_idle, stand_up_chair, turn_left_90, turn_right_90, walk_start, walk_stop, yawn.
These assets are served from the main checkout's `public/`; read them there with Node.

**Build in `src/people/`, most important first:**
1. **Local clothes.** The bodies wear western clothes. Make a skinned **mundu / lungi** (`clothes.ts`): a wrapped cloth from the waist to the ankle, or
   folded up to the knee, built around each male body's own hips and thighs in its bind pose, skinned to pelvis, thighs and calves so it swings with
   the legs and is never cut by them. Overlap edge in front, soft folds, thickness at the hem. White and cream with a thin coloured border, and
   checked lungis (blue, green, maroon) by vertex colour or one small canvas texture. For women a long kameez or a saree-like drape over one shoulder in the
   same way. Hide what the cloth covers (shoes may become bare feet with sandals by tint). At least 60% of men wear one.
2. **Look.** Skin in natural South Indian browns, dark hair, varied shirts: tint by classifying the texture's skin and cloth colours in one TSL material
   shared by everybody (per-person values through instance or object uniforms, not cloned materials per person when avoidable). No two people alike near each other.
   Heights 1.5 to 1.78 m. Rough, slightly wet surfaces; nothing shiny.
3. **Routines** (`routines.ts`, all places in one table): two men on the tea stall's stools or standing with a glass, the tea seller behind the counter,
   someone reading a newspaper, two people talking under the rain tree, four or five waiting at the bus stop who look up the road, one on the phone, a security
   guard at an office gate, a family crossing at the zebra crossing, 8 to 10 walkers who follow the footpaths with different speeds, pause, look around and go on.
   Walkers stay on footpath and paving, cross only at crossings, never pass through walls, poles, vehicles, stalls or each other, slow down and step aside for the
   player, and turn smoothly. Simple waypoint graphs are enough. About 28 people in total.
4. **Life.** Feet must not slide: pace follows distance. Random clip offsets, small speed differences, heads that turn to the player within 3 m and then away.
   Nobody starts the same clip together.
5. A few **umbrellas** (black, one coloured) when `ctx.params.rain` is true.

**Speed (Intel Iris Xe, everything else already uses 58 of 60 frames).** Total for you: 26 draw calls, 90,000 triangles in the main view. `mid` within 12 m, `low` beyond,
beyond 45 m update the animation every third frame, beyond 80 m hide. Load each file once and share geometry, textures and materials (`SkeletonUtils.clone`).
Everyone gets a soft `contact` patch. Give moving people `castShadow` only within 25 m. If you need fewer draws, merge each body's parts into one skinned mesh.

**Check:** write `tools/people/check.mjs` (Node, no browser): loads the bodies, runs 120 simulated seconds, and fails when someone leaves the walkable area, comes within
0.35 m of a solid (street and building colliders, map building shells) or another person, foot slide while walking is over 3 cm per step, cloth is cut by a thigh or calf by more than 1 cm in
any walk frame, or draws/triangles exceed the limits. Finish within one minute. Also `npx tsc --noEmit`.
You have no browser: the lead takes pictures and sends notes. **Do not touch** anything outside `src/people/` and `tools/people/`. No new packages. No commits.
**Final message, under 20 lines:** the check table, who is where, what you are least happy with.
