# Speed test: result

27 December 2026, Intel Iris Xe. Built and measured by Astra, checked by Claude. The code and tools stay on branch `speed-test`
and are not merged, because they need engine packages the game does not use.

**Claude's check from the raw frames:** both finalists pass the 95% rule, with 97.0% (WebGPU) and 95.1% (ThreeNative) of the time on
budget, a little lower than the table. The cost probes are noisy: the same scene ran at 62 and at 84 fps. Trust only that sun shadows
and people cost the most. The scene was plain-looking, so the finished corner must be measured again.

# Round 2 on Intel Iris Xe

Choose plain WebGPU. It led both uncapped comparisons and had the best capped time share.
This supersedes round 1. The old native-1 trace fails the consecutive-stall check.
Only round2-* files in captures/speed belong to this comparison. Exclude earlier calibration
files with missing shadows, incorrect orientation or a blank output.

Headed Chrome on mains, 1920 x 1080 viewport, 1600 x 900 drawing buffer, evening rain.
Six sequential uncapped 20 s runs in ABC CBA order. Each pair below is chronological.
The two fastest engines then ran capped for 60 s. Both passed the 95% tests for
frame count and elapsed time at or below 33.4 ms.

| Engine | Uncapped fps | Capped fps | p50 / p95 / p99 ms | Frames / time on budget | Mean draws / triangles |
| --- | --- | --- | --- | --- | --- |
| Plain WebGL | 40.99 / 40.64 | — | — | — | — |
| Plain WebGPU | 75.34 / 70.55 | 57.84 | 16.7 / 17.1 / 33.4 | 99.08% / 98.16% | 208.4 / 456394 |
| ThreeNative | 72.19 / 65.67 | 56.80 | 16.7 / 17.1 / 33.5 | 98.99% / 96.41% | 208.4 / 456399 |

## Cost probes

Plain WebGPU, uncapped, 15 s each. Mean frame ms in order. Savings use the first baseline for
the first group and the last baseline for the repeat. These are whole-frame changes and include
scheduling noise. No individual GPU timers were used.

| Configuration | Mean ms | Saving ms |
| --- | ---: | ---: |
| Full | 11.98 | — |
| Shadows off | 9.28 | 2.70 |
| Mirrored shapes off | 15.83 | -3.85 |
| One walker | 9.50 | 2.48 |
| Screen pass off | 15.31 | -3.33 |
| Screen pass off again | 15.47 | 0.58 |
| Mirrored shapes off again | 17.49 | -1.44 |
| Full again | 16.05 | — |

Baseline drift was substantial. No reliable savings from cutting the screen pass or mirrors.
Try reducing distant shadow casters first and retain contact shadows near the camera.
Six near and ten farther walkers share four mid-detail bodies. No low meshes were installed.
Triangle counts include shadow submissions and mirrored geometry. The no-shadow trial averaged
223906 submitted triangles. The reflection switch removes the mirrored bright geometry and restores
opaque asphalt while retaining HDR sky lighting. The post pass combines edge-aware filtering and grading.

Compared only for evening light, shadow length and wetness, the reference has diffuse light from
the right, indistinct shadow ends and broken highlights. The test uses low right-hand light.
Shadows are faint at the midpoint, so exact length is unverified. Mirrored signs look too crisp.

## Reproduction from the worktree

Start node tools/speed-server.mjs on port 5181. The ThreeNative patch stays in an ignored copy.
ThreeNative uses its renderer factory, patched raw renderer for offscreen drawing, InstancedBatch
and markStatic. Run the following sequentially in another terminal. Game load, rain and evening
are defaults in the tool. Each timestamped JSON includes the query, power source and samples.
Battery finals require --allow-battery. The screenshot replays route second 30 after timing.

```sh
node tools/measure.mjs --compare --uncapped --seconds 20
node tools/measure.mjs --engine plain-webgpu
node tools/measure.mjs --engine native
node tools/measure.mjs --engine plain-webgpu --seconds 15 --uncapped
node tools/measure.mjs --engine plain-webgpu --seconds 15 --uncapped --shadows 0
node tools/measure.mjs --engine plain-webgpu --seconds 15 --uncapped --reflections 0
node tools/measure.mjs --engine plain-webgpu --seconds 15 --uncapped --people 1
node tools/measure.mjs --engine plain-webgpu --seconds 15 --uncapped --screen 0
```
