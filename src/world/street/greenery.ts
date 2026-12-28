import { BufferAttribute, BufferGeometry, Group, Mesh } from "three/webgpu";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { clear, groundAt, inBuilding, inViewWedge, surfaceAt } from "./geo.ts";
import { Batch, contact, instances, matrix, prepare, random, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { bushRows, lateriteWalls, officeWalls, palms, rainTree, roadTrees } from "./placements.ts";
import { createCrownShadeMaterial, makeCrownShadePatch, selectShadeTrees } from "./lots.ts";
import { createRainTree } from "./tree.ts";

type Rand = ReturnType<typeof random>;

/** Loose leaf cards filling an ellipsoid, lit as one rounded mass. 2 triangles a card. */
function crown(rand: Rand, count: number, rx: number, ry: number, cy: number, size: number): BufferGeometry {
  const position: number[] = [], uv: number[] = [], normal: number[] = [], color: number[] = [];
  for (let i = 0; i < count; i++) {
    // Spread evenly round, mostly near the outside.
    const up = 1 - (2 * (i + 0.5)) / count, turn = i * 2.39996, r = rand(0.45, 1);
    const flat = Math.sqrt(1 - up * up);
    const cx = Math.cos(turn) * flat * rx * r, y = cy + up * ry * r, cz = Math.sin(turn) * flat * rx * r;
    const a = turn + rand(-0.6, 0.6), tilt = rand(-0.5, 0.5), s = (size * rand(0.8, 1.2)) / 2;
    const u = [Math.sin(a) * s, 0, -Math.cos(a) * s];
    const v = [Math.cos(a) * Math.sin(tilt) * s, Math.cos(tilt) * s, Math.sin(a) * Math.sin(tilt) * s];
    const length = Math.hypot(cx, y - cy + ry * 0.4, cz) || 1;
    const n = [cx / length, (y - cy + ry * 0.4) / length, cz / length];
    const shade = rand(0.7, 1.1) * (0.8 + up * 0.25);
    for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      position.push(cx + u[0] * (p * 2 - 1) + v[0] * (q * 2 - 1), y + v[1] * (q * 2 - 1), cz + u[2] * (p * 2 - 1) + v[2] * (q * 2 - 1));
      uv.push(p, q);
      normal.push(n[0], n[1], n[2]);
      color.push(shade, shade, shade);
    }
  }
  const g = new BufferGeometry();
  for (const [name, data, itemSize] of [["position", position, 3], ["normal", normal, 3], ["uv", uv, 2], ["color", color, 3]] as const) {
    g.setAttribute(name, new BufferAttribute(new Float32Array(data), itemSize));
  }
  return g;
}

/** A coconut palm 10 m to the crown: a curved ringed trunk and twelve drooping fronds. Under 1,200 triangles. */
function palm(): { trunk: BufferGeometry; top: BufferGeometry } {
  const rand = random(127);
  const lean = 1.3;
  const stem: Point3[] = [[0, -0.05, 0], [lean * 0.12, 2.6, 0], [lean * 0.45, 6.2, 0], [lean, 10, 0]];
  const trunk = prepare(tube(stem, 0.19, 10, 7, 0.65));
  const position: number[] = [], color: number[] = [];
  const triangle = (a: Point3, b: Point3, c: Point3, shade: number, tint: Point3 = [1, 1, 1]) => {
    // Both faces.
    position.push(...a, ...b, ...c, ...a, ...c, ...b);
    for (let i = 0; i < 6; i++) {
      const k = i < 3 ? shade : shade * 0.75;
      color.push(tint[0] * k, tint[1] * k, tint[2] * k);
    }
  };
  for (let f = 0; f < 12; f++) {
    const turn = f * 2.39996, lift = 1.5 - (f / 12) * 1.9 + rand(-0.2, 0.2), reach = rand(3.1, 4);
    const dx = Math.cos(turn), dz = Math.sin(turn);
    const at = (t: number): Point3 => [
      lean + dx * reach * t * (1 - 0.18 * t), 10.05 + lift * 2.4 * t - 2.7 * t * t, dz * reach * t * (1 - 0.18 * t),
    ];
    // The oldest, lowest fronds turn brown.
    const tint: Point3 = f > 9 ? [1.9, 1.15, 0.6] : [1, 1, 1];
    const shade = rand(0.55, 0.95);
    for (let i = 0; i < 4; i++) {
      const a = at(i / 4), b = at((i + 1) / 4), w = 0.045 * (1 - i / 5);
      triangle(a, [b[0], b[1] + w, b[2]], [a[0], a[1] - w, a[2]], 0.75, [1.5, 1.2, 0.6]);
    }
    for (let i = 0; i < 11; i++) {
      const t = 0.1 + i * 0.082, a = at(t), b = at(t + 0.065), long = 1.3 * Math.sin(Math.PI * (0.16 + t * 0.8));
      for (const side of [-1, 1]) {
        const tip = at(Math.min(1.08, t + 0.17));
        triangle(a, b, [tip[0] - dz * side * long * 0.7, tip[1] - long * rand(0.6, 1), tip[2] + dx * side * long * 0.7], shade * rand(0.85, 1.15), tint);
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26, c: Point3 = [lean + Math.cos(a) * 0.24, 9.72, Math.sin(a) * 0.24];
    const k: Point3[] = [[0.16, 0, 0], [0, 0, 0.16], [-0.16, 0, 0], [0, 0, -0.16]].map(([x, , z]) => [c[0] + x, c[1], c[2] + z]);
    for (let j = 0; j < 4; j++) {
      triangle([c[0], c[1] + 0.2, c[2]], k[j], k[(j + 1) % 4], 0.7, [1.6, 1.1, 0.6]);
    }
  }
  const top = new BufferGeometry();
  top.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  top.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  top.computeVertexNormals();
  return { trunk, top: prepare(top) };
}

export function createGreenery(ctx: Context): Part {
  const rand = random(103);
  const object = new Group();
  const colliders: Collider[] = [];
  const shadows = new Batch();
  const crownShade = createCrownShadeMaterial();
  const put = (name: string, g: BufferGeometry, surface: SurfaceName, transforms: ReturnType<typeof matrix>[], tints?: Tint[]) => {
    const mesh = instances(g, ctx.look.surface(surface), transforms, tints);
    mesh.name = name;
    object.add(mesh);
    return mesh;
  };
  const patchAt = (x: number, z: number, size: number) => shadows.add("contact", contact(size, size), 1, matrix([x, groundAt(x, z), z]));
  const shadeUnderCrown = (cx: number, cz: number, rx: number, rz: number, segs: number) =>
    shadows.add(crownShade, makeCrownShadePatch(cx, cz, rx, rz, segs));

  // Hero rain tree soft ground shadow under its overhanging crown.
  shadeUnderCrown(rainTree.x + Math.sin(rainTree.yaw + 3.8) * 1.0, rainTree.z + Math.cos(rainTree.yaw + 3.8) * 1.0, 8.2, 7.6, 3);

  // Rain trees: one lighter copy of the hero tree, turned, scaled and tinted, with a soft darker ground patch under every crown.
  const trees = [...roadTrees, ...selectShadeTrees()].map(([x, z, size, turn]) => {
    patchAt(x, z, 2.2 * size);
    const ox = Math.sin(turn + 3.8) * 0.9 * size;
    const oz = Math.cos(turn + 3.8) * 0.9 * size;
    shadeUnderCrown(x + ox, z + oz, 7.4 * size, 6.8 * size, 3);
    colliders.push({ center: [x, 1.8, z], half: [0.6 * size, 1.8, 0.6 * size] });
    return matrix([x, groundAt(x, z) - 0.06, z], turn, 0, 0, size);
  });
  const treePalette: Point3[] = [
    [1, 1, 0.94],
    [0.76, 0.90, 0.68],
    [1.16, 1.10, 0.78],
    [0.84, 0.92, 0.74],
    [1.06, 1.02, 0.78],
  ];
  const tints: Tint[] = trees.map((_, i) => treePalette[i % treePalette.length]);
  for (const mesh of createRainTree(ctx, true).object.children as Mesh[]) {
    put(`tree-${mesh.name}`, mesh.geometry, mesh.name as SurfaceName, trees, mesh.name === "leaves" ? tints : undefined);
  }

  const { trunk, top } = palm();
  const stands = palms.map(([x, z, height]) => {
    const yaw = rand(0, 6.3);
    const scale = height / 10;
    patchAt(x, z, 1.1);
    shadeUnderCrown(x + Math.cos(yaw) * 1.3 * scale, z - Math.sin(yaw) * 1.3 * scale, 3.8 * scale, 3.8 * scale, 2);
    colliders.push({ center: [x, 2, z], half: [0.22, 2, 0.22] });
    return matrix([x, 0, z], yaw, rand(-0.05, 0.05), rand(-0.05, 0.05), scale);
  });
  put("palm-trunk", trunk, "bark", stands);
  put("palm-fronds", top, "grass", stands, stands.map(() => rand(0.6, 0.9)));

  // Bushes inside the walls, weeds at their feet.
  const bushes: ReturnType<typeof matrix>[] = [], shades: Tint[] = [];
  const bush = (x: number, z: number, size: number) => {
    if (surfaceAt(x, z) || inBuilding(x, z, size)) return;
    bushes.push(matrix([x, 0, z], rand(0, 6.3), 0, 0, size));
    const k = rand(0.55, 1.1);
    shades.push([k * rand(0.85, 1.2), k, k * rand(0.7, 1)]);
    if (size > 0.6) patchAt(x, z, size * 1.8);
  };
  for (const [ax, az, bx, bz] of bushRows) {
    const length = Math.hypot(bx - ax, bz - az);
    for (let d = rand(0, 1.5); d < length; d += rand(1.1, 3.2)) {
      bush(ax + ((bx - ax) * d) / length + rand(-0.5, 0.5), az + ((bz - az) * d) / length + rand(-0.5, 0.5), rand(0.65, 1.35));
    }
  }
  for (const line of [...officeWalls, ...lateriteWalls]) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i];
      for (let k = 0; k < Math.hypot(bx - ax, bz - az) / 5; k++) {
        const t = rand(), side = rand() < 0.5 ? -0.3 : 0.3, length = Math.hypot(bx - ax, bz - az);
        bush(ax + (bx - ax) * t - ((bz - az) / length) * side, az + (bz - az) * t + ((bx - ax) / length) * side, rand(0.22, 0.4));
      }
    }
  }
  put("bushes", crown(random(5), 16, 0.85, 0.65, 0.6, 0.8), "leaves", bushes, shades);

  // A far belt of treetops so no direction ends on an empty horizon.
  const belt: ReturnType<typeof matrix>[] = [], far: Tint[] = [];
  const treetop = (distance: number, a: number) => {
    const x = Math.sin(a) * distance, z = Math.cos(a) * distance;
    if (inViewWedge(x, z) || (distance < 150 && !clear(x, z, 5))) return;
    belt.push(matrix([x, rand(-1.5, 0.5), z], rand(0, 6.3), 0, 0, rand(0.75, 1.3)));
    const k = rand(0.6, 1);
    far.push([k, k, k * rand(0.8, 1.1)]);
  };
  for (let i = 0; i < 76; i++) treetop(rand(152, 165), (i / 76) * Math.PI * 2);
  for (let i = 0; i < 60; i++) treetop(rand(170, 190), ((i + 0.5) / 60) * Math.PI * 2);
  for (let i = 0; i < 60 && belt.length < 136; i++) treetop(rand(85, 135), rand(0, Math.PI * 2));
  const horizon = put("belt", crown(random(9), 14, 6.8, 5.2, 5, 8.2), "leaves", belt, far);
  horizon.castShadow = horizon.receiveShadow = false;

  const builtShadows = shadows.build(ctx.look, new Group());
  for (const child of [...builtShadows.children]) {
    if (child.name === "sign") child.name = "crown-shade";
    child.castShadow = child.receiveShadow = false;
    object.add(child);
  }
  return { object, colliders };
}
