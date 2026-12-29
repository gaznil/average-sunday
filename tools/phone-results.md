# Brief 40 phone measurements

Run `node tools/phone-build.mjs` from the repository root before Vite. It uses Python with Pillow, OpenCV and fonttools[woff], plus the global gltf-transform CLI (tested with 4.5.1). The originals stay untouched. The main checkout writes to public/assets/phone. In the restricted worktree, Vite combines the main originals with public/assets/phone and build/phone-clips. The generated files are ignored.

## Production preview

`node tools/weight-check.mjs` measures encoded response bodies including the HTML and compressed code. A local copy used Vite's runner config loader and build/ for temporary output because shared Vite and captures directories were read-only. The menu boundary excludes the street downloads initiated by the first live kite frame. The original menu value sums the recorded menu resources before street prefetch. Both endpoints below used the same starting body.

| Stage | Original | Final |
| --- | ---: | ---: |
| Kite | 3,236,803 B | 1,230,691 B |
| Additional through Play | 16,043,453 B | 7,349,444 B |
| Street cumulative | 19,280,256 B | 8,580,135 B |
| Peak combined memory, separate development run with memory.mjs --tight | 637 MB | 594 MB |

The intermediate production build with smaller models, textures, sky, signs and fonts used 1.81 MB at the kite and 9.26 MB cumulatively with a different random body. Moving crowd clips out of the player download saved 475,224 bytes on the male menu. Excluding silent weather and evening beds saved 604,677 bytes on the sunny street. Two matched views, circle-2022 and tree-road, retained lane markings, signs and vehicle detail. Clouds looked softer.

## Scooter ride

Chrome WebGPU, 844 by 390 CSS pixels, touch, DPR 3, CDP CPU slowdown 4x during the ride. Eight seconds steering around the junction. Each pair gives median and 95th percentile.

| Change | Frame ms | Calls | Triangles |
| --- | ---: | ---: | ---: |
| Original | 166.7 / 283.4 | 303 / 327 | 1,168,960 / 1,229,891 |
| Asset changes | 100 / 166.7 | 301 / 329 | 1,137,026 / 1,235,601 |
| Split clips, weather filtering, one adaptive size controller, alternate shadows, no motion blur, earlier traffic detail and pedestrian limits | 116.7 / 200 | 277 / 307 | 1,018,916 / 1,131,589 |

The middle run ended at 919 by 424, the last at 1094 by 505. Frame time varies with load, rendering size and traffic. The last group cut geometry and calls but did not beat the middle run on time. These are grouped measurements, not isolated timing claims. The mirror was already disabled on phones. A real iPhone still needs checking.

## iPhone

[WebKit fullscreen tracking](https://bugs.webkit.org/show_bug.cgi?id=328773) describes the iPhone limitation on arbitrary elements. Keep the gesture-based request where supported. [WebKit's Home Screen guidance](https://webkit.org/blog/13878/) and [Chrome for iOS help](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DiOS&hl=en) describe Share and Add to Home Screen. The installed app requests standalone landscape mode. The browser and OS retain control over rotation and system UI.
