// Christmas lights at Caltex (Part 1 of docs/FESTIVALS.md).
// On by default from 1 December through 6 January, or with ?festival=christmas.
// Budget: at most 8 draw calls total (1 paper stars, 1 rain tree lights, 1 strings + crib + bakery cake, 5 carolers).
import { Group } from "three/webgpu";
import type { Feature } from "../../core/feature.ts";
import { createCarolGroup } from "./carol.ts";
import { createRainTreeLights, createStreetDecor } from "./lights.ts";
import { isChristmasActive } from "./season.ts";
import { createPaperStars } from "./stars.ts";

export { isChristmasActive } from "./season.ts";
export { CAROL_ROUTE } from "./carol.ts";
export { CRIB_SPOT } from "./lights.ts";

/** Build the 3 static decoration meshes (usable offline by checks as well as in the live scene). */
export function buildChristmasDecor(evening: boolean) {
  const object = new Group();
  object.name = "christmas";
  const stars = createPaperStars(evening);
  const treeLights = createRainTreeLights(evening);
  const streetDecor = createStreetDecor(evening);
  object.add(stars.mesh, treeLights.mesh, streetDecor.mesh);

  const starPoints = [...new Set(stars.placements.map((s) => s.points))].sort((a, b) => a - b);
  const starColours = [...new Set(stars.placements.map((s) => s.colour))].sort();

  return {
    object,
    colliders: streetDecor.colliders,
    stars,
    treeLights,
    streetDecor,
    update(time: number, reduced: boolean) {
      stars.update(time, reduced);
      treeLights.update(time, reduced);
      streetDecor.update(time, reduced);
    },
    read() {
      return {
        staticMeshes: object.children.length,
        stars: stars.placements.length,
        starPoints,
        starColours,
        treeLights: treeLights.count,
        stringBulbs: streetDecor.stringBulbs,
        crib: streetDecor.crib,
      };
    },
  };
}

let active = false;
let decor: ReturnType<typeof buildChristmasDecor> | null = null;

export default {
  build(ctx, parts) {
    active = isChristmasActive();
    decor = null;
    if (!active) return;
    decor = buildChristmasDecor(ctx.params.time === "evening");
    parts.push({ object: decor.object, colliders: decor.colliders });
  },
  start(game) {
    if (!active || !decor) {
      return {
        read: () => ({
          active: false,
          meshes: 0,
          stars: 0,
          treeLights: 0,
          stringBulbs: 0,
          crib: null,
          carol: null,
        }),
      };
    }
    const built = decor;
    const carol = createCarolGroup(game);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    return {
      update(dt, time) {
        const still = reduced.matches;
        built.update(time, still);
        carol?.update(dt, time, game.camera, still);
      },
      read() {
        const base = built.read();
        const carolState = carol?.read() ?? null;
        return {
          active: true,
          meshes: base.staticMeshes + (carol ? carol.count : 0),
          ...base,
          carol: carolState,
        };
      },
    };
  },
} satisfies Feature;
