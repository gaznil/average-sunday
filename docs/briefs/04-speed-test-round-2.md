# Brief 4: speed test, round 2 (Astra)

Claude's review of round 1. The setup, matching scenes and camera path are good. Three problems make the numbers unsafe:

1. **`native-1` is invalid.** From 22.8 s every frame took about 1,000 ms: Chrome slows a covered window. 37 frames used 62% of the
   minute, yet it was marked as a pass, because the pass rule counts frames instead of time.
2. **Every arm sits at the 60 fps cap**, so the comparison says nothing about which engine is faster.
3. **The scene is lighter than the game will be:** about 110,000 triangles, 35 draw calls, one person, a round blob under the
   walker instead of a visible sun shadow, flat-coloured signs and vehicles, no reflections on the wet road.

## Fix the measurement
- Start Chrome with `--disable-backgrounding-occluded-windows`, `--disable-renderer-backgrounding`,
  `--disable-background-timer-throttling`. Reject a run if the page was hidden or three frames in a row pass 500 ms.
- Pass rule: at least 95% of frames **and** at least 95% of the **time** in frames at or under 33.4 ms.
- Refuse a final (60 s) run on battery, unless `--allow-battery`, and label it.
- Add `--uncapped` (`--disable-gpu-vsync --disable-frame-rate-limit`), so engines can be compared below the cap. If a WebGPU arm
  stays capped, say so and compare at a load where all arms fall under 60 fps.

## Make the scene as heavy as the game: `?load=game`
- 16 walking people of 4 different bodies: 6 near at `mid`, the rest further away
- low evening sun, real soft sun shadows from buildings, trees, wires and people on the road and walls (`?time=evening`)
- 300,000 to 500,000 triangles in view on average; 20 different hoarding pictures at 1024 px (drawn on canvas is fine)
- wet road that reflects the sky and mirrors nearby bright shapes, by the cheapest believable method
- one full-screen pass: colour grade plus edge smoothing

## Run, one arm at a time
1. Uncapped, `load=game`, rain, 20 s, all three arms, twice, in the order A B C C B A.
2. The best two arms: 60 s, capped, `load=game`, rain, on the charger.
3. For the winner, 15 s each: shadows off, reflections off, people 1, screen pass off. This gives the cost of each part.

Same limits as brief 1: files, no commits, no packages. **Final message under 25 lines:** measured table, cost of each part, engine
choice with the reason, and what you would cut first if the real scene runs slow.
