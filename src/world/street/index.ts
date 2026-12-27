import type { Context, Part } from "../../core/types.ts";
import { createCornerBuilding } from "./cornerBuilding.ts";
import { createDetails } from "./details.ts";
import { createPillar } from "./pillar.ts";
import * as at from "./placements.ts";
import { createPoles } from "./poles.ts";
import { BULBS, createTeaStall } from "./teaStall.ts";
import { createRainTree } from "./tree.ts";
import { createVehicles } from "./vehicles.ts";

function place(part: Part, p: at.Placement, name: string): Part {
  part.object.position.set(p.x, p.y ?? 0, p.z);
  part.object.rotation.y = p.yaw;
  part.object.name = name;
  return part;
}

/** The hero corner of the junction. Poles, vehicles and details are already in world space. */
export async function createStreet(ctx: Context): Promise<{ parts: Part[]; replacesBuildings: number[] }> {
  const world = { x: 0, z: 0, yaw: 0 };
  const stall = place(createTeaStall(ctx), at.teaStall, "teaStall");
  stall.object.updateMatrixWorld();
  if (ctx.params.time === "evening") ctx.look.glow(stall.object.localToWorld(BULBS.clone()), "#ff9d4d", 7, 9);
  return {
    parts: [
      place(createPillar(ctx), at.pillar, "pillar"),
      place(createCornerBuilding(ctx), at.building, "cornerBuilding"),
      stall,
      place(createRainTree(ctx), at.rainTree, "tree"),
      place(createPoles(ctx), world, "poles"),
      place(createVehicles(ctx), world, "vehicles"),
      place(createDetails(ctx), world, "details"),
    ],
    replacesBuildings: [532550301],
  };
}
