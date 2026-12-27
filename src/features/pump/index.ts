import { Group, MeshStandardMaterial } from "three/webgpu";
import type { Feature } from "../../core/feature.ts";
import type { Collider, Context } from "../../core/types.ts";
import { Batch } from "../../world/street/kit.ts";
import { signalsFor } from "../../world/traffic/drive.ts";
import { approaches } from "../../world/traffic/signals.ts";
import { addRoadEdges, ringPavers } from "./edges.ts";
import { buildPumps } from "./stations.ts";
import { buildSignals } from "./lamps.ts";

const lamps = new WeakMap<Context["scene"], ReturnType<typeof buildSignals>>();
export default {
  build(ctx, parts) {
    const object = new Group(), colliders: Collider[] = [];
    object.name = "Caltex junction additions";
    const batch = new Batch(), shadows = new Batch();
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    const lights = buildSignals(batch, material, shadows, colliders);
    lamps.set(ctx.scene, lights);
    addRoadEdges(batch, material);
    object.add(ringPavers());
    buildPumps(ctx, batch, material, shadows, colliders);
    batch.build(ctx.look, object);
    const shadowGroup = shadows.build(ctx.look);
    for (const mesh of shadowGroup.children) mesh.castShadow = false;
    object.add(shadowGroup, lights.bulbs);
    parts.push({ object, colliders });
  },
  start(game) {
    const lights = lamps.get(game.scene);
    const signals = signalsFor(game.traffic.vehicles);
    lights?.sync(signals);
    return {
      update() { lights?.sync(signals); },
      read() { return { aspects: approaches.map(id => signals?.aspect(id)), pedestrian: signals?.pedestrian }; },
    };
  },
} satisfies Feature;
