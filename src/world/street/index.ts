import { Group } from "three/webgpu";
import { getClock } from "../../core/clock.ts";
import type { Context, Part } from "../../core/types.ts";
import { createCornerBuilding } from "./cornerBuilding.ts";
import { createDetails } from "./details.ts";
import { createEnds } from "./ends.ts";
import { createFleet } from "./fleet.ts";
import { createFurniture } from "./furniture.ts";
import { createGreenery } from "./greenery.ts";
import { createGround } from "./ground.ts";
import { createLots } from "./lots.ts";
import { createPillar } from "./pillar.ts";
import * as at from "./placements.ts";
import { createPoles } from "./poles.ts";
import { BULBS, createTeaStall } from "./teaStall.ts";
import { createStandTree } from "./standTree.ts";
import { createRainTree } from "./tree.ts";
import { createVehicles } from "./vehicles.ts";
import { createWalls } from "./walls.ts";

function place(part: Part, p: at.Placement, name: string): Part {
  part.object.position.set(p.x, p.y ?? 0, p.z);
  part.object.rotation.y = p.yaw;
  part.object.name = name;
  return part;
}

/** The junction: the hero corner, then the rest of the street. All but the placed pieces are in world space. */
export async function createStreet(ctx: Context): Promise<{ parts: Part[]; replacesBuildings: number[] }> {
  const world = { x: 0, z: 0, yaw: 0 };
  const stall = place(createTeaStall(ctx), at.teaStall, "teaStall");
  stall.object.updateMatrixWorld();
  const bulbPos = stall.object.localToWorld(BULBS.clone());
  let lastGlow = (getClock(ctx.scene)?.night ?? (ctx.params.time === "evening" ? 1 : 0)) * 7;
  ctx.look.glow?.(bulbPos, "#ff9d4d", lastGlow, 9);
  const stallGlow: Part = {
    object: new Group(),
    update() {
      const strength = (getClock(ctx.scene)?.night ?? (ctx.params.time === "evening" ? 1 : 0)) * 7;
      if (Math.abs(strength - lastGlow) > 0.02) {
        lastGlow = strength;
        ctx.look.glow?.(bulbPos, "#ff9d4d", strength, 9);
      }
    },
  };
  return {
    parts: [
      stallGlow,
      place(createPillar(ctx), at.pillar, "pillar"),
      place(createCornerBuilding(ctx), at.building, "cornerBuilding"),
      stall,
      place(createRainTree(ctx), at.rainTree, "tree"),
      place(createPoles(ctx), world, "poles"),
      place(createVehicles(ctx), world, "vehicles"),
      place(createDetails(ctx), world, "details"),
      place(createGround(ctx), world, "ground"),
      place(createWalls(ctx), world, "walls"),
      place(createGreenery(ctx), world, "greenery"),
      place(createStandTree(ctx), world, "standTree"),
      place(createEnds(ctx), world, "checkpoints"),
      place(createLots(ctx), world, "lots"),
      place(createFleet(ctx), world, "fleet"),
      place(createFurniture(ctx), world, "furniture"),
    ],
    replacesBuildings: [532550301, at.indianOilCanopyId],
  };
}
