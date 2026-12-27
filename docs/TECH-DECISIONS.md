# Tech decisions

Checked 27 December 2026. Target: any modern browser, playable on a laptop with built-in graphics.

## Using or testing

| Need | Choice | Why |
| --- | --- | --- |
| Engine | **ThreeNative** (MIT), on trial | Three.js with physics, traffic template and automatic playtests. Young project, so it must pass the speed test. Fallback: plain Three.js |
| Physics | **Rapier** (Apache-2.0) | Built into ThreeNative. Jolt is the fallback |
| Walking paths for people | **recast-navigation-js** (MIT) if the engine's own navigation is not enough | Browser version of the industry-standard Recast |
| Particles (steam, rain splashes, dust) | Engine effects first, then **three.quarks** (MIT) | Made for Three.js |
| People | **Microsoft Rocketbox**, via rocketbox-threejs (MIT) | 115 realistic rigged humans with lip-sync; clothing needs local work |
| Trees | **ez-tree** (MIT) | Generates trees in Three.js |
| Map data | **OpenStreetMap** (ODbL) | See [MAP-DATA.md](MAP-DATA.md) |
| Online and voice | **Cloudflare** Durable Objects and Realtime | Free tiers cover a small launch |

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
| Terrain3D | Works only inside the Godot engine |
| godot_voxel | Works only inside the Godot engine; voxels suit digging and block worlds |
| Jolt Physics | Excellent, and has a browser version (JoltPhysics.js). Not worth replacing the engine's built-in physics unless vehicles feel wrong |
| Effekseer | Has a browser version, but its effects are made in a separate desktop editor |
| Google Photorealistic 3D Tiles | See [MAP-DATA.md](MAP-DATA.md) |
| Claude-Code-Game-Studios | 49 agents is too heavy for a small game |
