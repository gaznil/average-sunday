// The Police Maidan west of the junction: road, walls and ground are solid from the start and cost nothing to look at.
// Everything one sees there (scene.ts) is fetched and built only when somebody takes the west road.
import { Color, Group, HemisphereLight } from "three/webgpu";
import { getClock } from "../../core/clock.ts";
import type { Feature } from "../../core/feature.ts";
import { serverTime } from "../../online/clock.ts";
import { outward, TREE } from "../../world/maidan/area.ts";
import { fieldTriangles } from "./field.ts";
import { solids } from "./place.ts";

const cool = new Color(0.72, 0.84, 1), gold = new Color(1, 0.78, 0.5), earth = new Color(0.62, 0.42, 0.26), mixed = new Color();

/** Metres to the tree. Fetched from NEAR on (the mouth of the road west); the tree itself is drawn from SEEN on. */
const NEAR = 372, SEEN = 345;

export default {
  build(_ctx, parts) {
    const object = new Group();
    object.name = "Maidan, solid";
    parts.push({ object, colliders: solids(), ground: { soil: fieldTriangles() } });
  },
  start(game) {
    const { scene, camera, params, look } = game, evening = params.time === "evening";
    let made: Awaited<ReturnType<typeof import("./scene.ts")["createScene"]>> | null = null, state: "far" | "building" | "here" | "failed" = "far", took = 0;
    let sky: HemisphereLight | undefined;
    scene.traverse((o) => { if (o instanceof HemisphereLight) sky ??= o; });
    const still = matchMedia("(prefers-reduced-motion:reduce)");
    window.addEventListener("keydown", (ev) => {
      if (game.input.holds.size || game.params.cam) return;
      if (ev.code === "KeyH" && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) made?.horn();
    });
    async function open() {
      state = "building";
      const begun = performance.now();
      try {
        const scenery = await (await import("./scene.ts")).createScene(game);
        await look.late(scenery.root);
        scene.add(scenery.root);
        made = scenery; state = "here"; took = performance.now() - begun;
      } catch (e) { state = "failed"; console.error("Maidan", e); }
    }
    return {
      update(dt, time) {
        const { x, z } = camera.position;
        // A turn round Caltex also faces west, but the houses hide the field.
        // The west exit still leaves 27 m of travel to prepare the first visible tree.
        const distance = Math.hypot(TREE.x - x, TREE.z - z);
        if (state === "far" && game.state.ready && distance < NEAR) void open();
        const out = outward(x, z);
        if (!made) return;
        made.far(distance > SEEN);
        const syncTime = serverTime(game.scene);
        const t = syncTime !== null ? syncTime / 1000 : time;
        const liveClock = getClock(game.scene);
        const night = liveClock ? liveClock.night : (evening ? 1 : 0);
        made.update(dt, still.matches ? 0 : t, out, night);
        if (night > 0.05 && sky) {
          // Under the crown its light falls on everybody's face and shoulders.
          const near = Math.max(0, 1 - Math.max(0, distance - 20) / 60) * out * night;
          if (near > 0.005) {
            const warm = 0.5 + 0.5 * Math.sin(t * 0.55);
            sky.color.lerp(mixed.copy(cool).lerp(gold, 0.25 + warm * 0.3), near * 0.35);
            sky.groundColor.lerp(earth, near * 0.3);
          }
        }
      },
      read: () => ({ state, settled: state === "here" || state === "far" || state === "failed", took: Math.round(took), draws: made?.draws, triangles: made?.triangles, bulbs: made?.bulbs, lit: made?.lit, crowd: made?.crowdRead(), stage: made?.stageRead() }),
    };
  },
} satisfies Feature;
