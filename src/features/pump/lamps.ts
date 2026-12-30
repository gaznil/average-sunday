import { CircleGeometry, Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial } from "three/webgpu";
import type { Collider } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, contact, cylinder, matrix, type Point3 } from "../../world/street/kit.ts";
import { groundAt } from "../../world/street/geo.ts";
import { at, routes } from "../../world/traffic/routes.ts";
import { approaches, type Aspect, type createSignals } from "../../world/traffic/signals.ts";

const sites = {
  north: [24, -8, 15.4, -9],
  south: [10, 26, 14.4, 25.5],
  west: [-25, 15, -20.5, 16],
  northwest: [-14, -17, -20.4, -14.8],
} as const;
const aspects = ["red", "amber", "green"] as const;
const lit = [0xff361a, 0xffad18, 0x27ef79].map(hex => new Color(hex).multiplyScalar(2));
const dark = [0x48150e, 0x4c3009, 0x103b22].map(hex => new Color(hex));
const yellow: Point3 = [0.72, 0.43, 0.042];
const charcoal: Point3 = [0.033, 0.036, 0.038];

export function buildSignals(solid: Batch, material: Parameters<Batch["add"]>[0], shadows: Batch, colliders: Collider[]) {
  const bulbs = new InstancedMesh(new CircleGeometry(0.114, 16), new MeshBasicMaterial({ toneMapped: false }), 26);

  const sets: { offset: number; count: number; pedestrian: boolean; approach: typeof approaches[number] }[] = [];
  let offset = 0;
  for (const approach of approaches) {
    const [x, z, tx, tz] = sites[approach];
    const y = groundAt(x, z);
    const route = routes.find(route => route.from === approach)!;
    const before = at(route, route.stop - 2, { x: 0, z: 0 });
    const after = at(route, route.stop + 2, { x: 0, z: 0 });
    const yaw = Math.atan2(before.x - after.x, before.z - after.z);
    const add = (geometry: ReturnType<typeof box>, tint: Point3) => solid.add(material, geometry, tint);
    add(bevelBox(0.5, 0.27, 0.5, [x, y + 0.12, z]), [0.31, 0.29, 0.26]);
    add(cylinder(0.135, 0.093, 6.65, 10, [x, y, z]), yellow);
    add(bar([x, y + 6.2, z], [tx, y + 6.05, tz], 0.13), yellow);
    add(bar([x, y + 6.68, z], [(x + tx) / 2, y + 6.13, (z + tz) / 2], 0.037), yellow);
    add(bar([x, y + 5.45, z], [x + (tx - x) * 0.19, y + 6.17, z + (tz - z) * 0.19], 0.07), yellow);
    add(box(0.33, 0.53, 0.24, [x, y + 4.39, z]), charcoal);
    shadows.add("contact", contact(0.95, 0.95, [x, y + 0.012, z]));
    colliders.push({ center: [x, y + 3.3, z], half: [0.18, 3.3, 0.18] });

    function head(hx: number, hy: number, hz: number, across: boolean, pedestrian = false) {
      const count = pedestrian ? 2 : 3;
      const transform = matrix([hx, hy, hz], yaw);
      solid.add(material, bevelBox(across ? 1.04 : 0.35, across ? 0.34 : 0.33 * count + 0.06, 0.24), charcoal, transform);
      sets.push({ offset, count, pedestrian, approach });
      for (let i = 0; i < count; i++) {
        const d = (i - (count - 1) / 2) * 0.31, bx = across ? d : 0, by = across ? 0 : -d;
        solid.add(material, box(0.258, 0.045, 0.23, [bx, by + 0.127, 0.203]), charcoal, transform);
        bulbs.setMatrixAt(offset, matrix([bx, by, 0.128]).premultiply(transform));
        bulbs.setColorAt(offset++, dark[i === 1 && pedestrian ? 2 : i]);
      }
    }
    head(tx, y + 5.88, tz, true);
    head(x, y + 3.67, z, false);
    if (approach === "south") head(x, y + 2.2, z, false, true);
  }
  bulbs.name = "junction-lenses";
  bulbs.instanceColor?.setUsage(DynamicDrawUsage);
  const previous: (Aspect | undefined)[] = [];
  function sync(signals?: ReturnType<typeof createSignals>) {
    for (let n = 0; n < sets.length; n++) {
      const { offset, count, pedestrian, approach } = sets[n];
      const current = signals ? pedestrian ? signals.pedestrian : signals.aspect(approach) : "red";
      if (current === previous[n]) continue;
      previous[n] = current;
      for (let i = 0; i < count; i++) {
        const lamp = pedestrian && i === 1 ? 2 : i;
        const active = aspects[lamp] === current || (pedestrian && lamp === 0 && current === "amber");
        bulbs.setColorAt(offset + i, (active ? lit : dark)[lamp]);
      }
      bulbs.instanceColor!.needsUpdate = true;
    }
  }
  sync();
  return { bulbs, sync };
}

