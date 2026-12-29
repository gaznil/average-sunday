# Tech decisions

Checked 27 December 2026. Target: any modern browser, playable on a laptop with built-in graphics.

## Using or testing

| Need | Choice | Why |
| --- | --- | --- |
| Engine | **Plain Three.js 0.187, `WebGPURenderer`** (MIT). Decided 27 December 2026 | Fastest in both uncapped rounds of the [speed test](SPEED-TEST.md): 75 and 71 fps, against 72 and 66 for ThreeNative and 41 for the older WebGL mode. Falls back to WebGL2 where WebGPU is missing |
| Physics | **Rapier** (Apache-2.0) | Runs in the browser, light. Jolt is the fallback |
| Walking paths for people | **recast-navigation-js** (MIT) for people's routes | Browser version of the industry-standard Recast |
| Particles (steam, rain splashes, dust) | Own small shader effects first, then **three.quarks** (MIT) | Check that it supports WebGPU before using it |
| People | **Microsoft Rocketbox**, via rocketbox-threejs (MIT) | 115 realistic rigged humans with lip-sync; clothing needs local work |
| Trees | **Our own small generator** in `src/world/street/tree.ts` | ez-tree (MIT) made the wrong shape for a rain tree and added about 4 MB to the download |
| Map data | **OpenStreetMap** (ODbL) | See [MAP-DATA.md](MAP-DATA.md) |
| Online | **Cloudflare** Worker with one Durable Object per room, plain WebSockets, `wrangler` for local running | Free plan: 100,000 requests a day (20 incoming messages count as 1) and 13,000 GB-s, about 28 hours a day of one busy room. Public streets of 16, up to 505 of them, the busiest with a free place first (29 December 2026). When it runs out the game plays on alone. **The server may import only plain lists** (`roster.ts`, `placements.ts`, `avatar.ts`), never `geo.ts` or anything that builds the map: Cloudflare refuses a Worker that computes at start (error 10021, 29 December 2026) |
| Voice | **Browser to browser (WebRTC)**, always through Cloudflare's TURN relay once live | Decided 27 December 2026 instead of the Realtime SFU: same code on the laptop and live, only the settings differ. The relay hides players' IP addresses from each other. First 1,000 GB a month free, then $0.05 per GB. Needs a TURN key from the owner's Cloudflare account; without it voice stays off. The server part that asks for the relay is not written yet, see HANDOFF |

### ThreeNative facts, checked in the package on 27 December 2026
- Use the npm packages. The full source repository is 5.7 GB, too big for the build laptop.
- The package lists "MIT AND GPL-2.0-or-later", but its readme says the runtime is MIT and the GPL part is a separate Blender
  package that we do not install.
- Its install script patches Three.js and adds connectors to AI tools. npm blocks it by default. `three-plain` in our
  `package.json` is an untouched Three.js, so the speed comparison stays fair.

## Agent skills

| Set | Use |
| --- | --- |
| threejs-game-skills (MIT) | Main game skills: director, graphics, gameplay, QA |
| world-taste (MIT) | Art direction against real photos |
| awesome-gamedev-agent-skills (Apache-2.0) | Only a few of its 82: game-feel, camera-systems, performance-optimization, web-game-playtest |
| blender-game-skills (MIT) | Turning reference photos into models |

## Considered and not used

| Tool | Reason |
| --- | --- |
| ThreeNative | Passed the speed test but was never faster than plain Three.js, needs a patched Three.js, and is a young project |
| Terrain3D | Works only inside the Godot engine |
| godot_voxel | Works only inside the Godot engine; voxels suit digging and block worlds |
| Jolt Physics | Excellent, and has a browser version (JoltPhysics.js). Not worth replacing the engine's built-in physics unless vehicles feel wrong with Rapier |
| Effekseer | Has a browser version, but its effects are made in a separate desktop editor |
| Google Photorealistic 3D Tiles | See [MAP-DATA.md](MAP-DATA.md) |
| Claude-Code-Game-Studios | 49 agents is too heavy for a small game |
