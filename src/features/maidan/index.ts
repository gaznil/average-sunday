// The Police Maidan west of the junction: road, walls and ground are solid from the start and cost nothing to look at.
// Everything one sees there (scene.ts) is fetched and built only when somebody takes the west road.
import { Color, DirectionalLight, Group, HemisphereLight } from "three/webgpu";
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
    let made: Awaited<ReturnType<typeof import("./scene.ts")["createScene"]>> | null = null, state: "far" | "building" | "here" | "failed" = "far", took = 0, dusk = -1;
    let sun: DirectionalLight | undefined, sky: HemisphereLight | undefined;
    scene.traverse((o) => { if (o instanceof DirectionalLight) sun ??= o; if (o instanceof HemisphereLight) sky ??= o; });
    const was = { sun: sun?.intensity ?? 0, sky: sky?.intensity ?? 0, colour: sky?.color.clone(), ground: sky?.groundColor.clone(), back: scene.backgroundIntensity, air: scene.environmentIntensity };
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
    /** It is later on the maidan than in the town: the sky goes down with every step, until the tree is the brightest thing there. */
    function evenings(out: number) {
      if (!evening || Math.abs(out - dusk) < 0.002) return;
      dusk = out;
      const down = (to: number) => 1 - out * (1 - to);
      scene.backgroundIntensity = was.back * down(0.24);
      scene.environmentIntensity = was.air * down(0.62);
      if (sun) sun.intensity = was.sun * down(0.1);
    }
    return {
      update(dt, time) {
        const { x, z } = camera.position;
        // A turn round Caltex also faces west, but the houses hide the field.
        // The west exit still leaves 27 m of travel to prepare the first visible tree.
        const distance = Math.hypot(TREE.x - x, TREE.z - z);
        if (state === "far" && game.state.ready && distance < NEAR) void open();
        const out = outward(x, z);
        evenings(out);
        if (!made) return;
        made.far(distance > SEEN);
        const syncTime = serverTime(game.scene);
        const t = syncTime !== null ? syncTime / 1000 : time;
        made.update(dt, still.matches ? 0 : t, out, evening ? 1 - out * 0.76 : 1);
        if (evening && sky && was.colour && was.ground) {
          // Under the crown its light falls on everybody's face and shoulders.
          const near = Math.max(0, 1 - Math.max(0, distance - 20) / 60) * out, warm = 0.5 + 0.5 * Math.sin(t * 0.55);
          sky.intensity = was.sky * (1 - out * 0.25) + near * 2.1;
          sky.color.copy(was.colour).lerp(mixed.copy(cool).lerp(gold, 0.25 + warm * 0.3), near);
          sky.groundColor.copy(was.ground).lerp(earth, near * 0.6);
        }
      },
      read: () => ({ state, settled: state === "here" || state === "far" || state === "failed", took: Math.round(took), draws: made?.draws, triangles: made?.triangles, bulbs: made?.bulbs, crowd: made?.crowdRead() }),
    };
  },
} satisfies Feature;
