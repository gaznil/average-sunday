import { BufferAttribute, BufferGeometry, Group, Mesh } from "three/webgpu";
import type { MeshStandardNodeMaterial } from "three/webgpu";
import { attribute, positionWorld, texture } from "three/tsl";
import { noiseTexture } from "../../look/textures.ts";
import type { Context, Part, SurfaceName } from "../../core/types.ts";
import { mergeBands, sweep } from "../map/sweep.ts";
import type { Shape } from "../map/sweep.ts";
import { deadLeaf } from "./details.ts";
import { clear, inBuilding, inRing, map, surfaceAt } from "./geo.ts";
import type { XZ } from "./geo.ts";
import { instances, matrix, random } from "./kit.ts";
import { apron, bushRows, lateriteWalls, officeWalls } from "./placements.ts";
import { createVerge } from "./verge.ts";
import type { Green } from "./verge.ts";

/** Flat triangles facing up, with a shade per corner. */
class Flat {
  position: number[] = [];
  color: number[] = [];
  /** 1 in the middle of a patch, 0 at its rim. Only for what is cut out by it. */
  inner: number[] = [];
  triangle(a: XZ, b: XZ, c: XZ, y: number, shade: (x: number, z: number) => number | number[]) {
    const turn = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    // Hairline slivers, left where road triangles meet, are dropped.
    const longest = Math.max(Math.hypot(b.x - a.x, b.z - a.z), Math.hypot(c.x - b.x, c.z - b.z), Math.hypot(a.x - c.x, a.z - c.z));
    if (Math.abs(turn) < 0.02 * longest) return;
    for (const p of turn < 0 ? [a, b, c] : [a, c, b]) {
      const k = shade(p.x, p.z);
      this.position.push(p.x, y, p.z);
      this.color.push(...(typeof k === "number" ? [k, k, k] : k));
    }
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry(), count = this.position.length / 3;
    const normal = new Float32Array(count * 3), uv = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      normal[i * 3 + 1] = 1;
      uv[i * 2] = this.position[i * 3];
      uv[i * 2 + 1] = this.position[i * 3 + 2];
    }
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute("normal", new BufferAttribute(normal, 3));
    g.setAttribute("uv", new BufferAttribute(uv, 2));
    g.setAttribute("color", new BufferAttribute(new Float32Array(this.color), 3));
    if (this.inner.length) g.setAttribute("inner", new BufferAttribute(new Float32Array(this.inner), 1));
    return g;
  }
}

/** A rectangle of half width `half` along a -> b, a little longer at both ends so joins close. */
function band(a: XZ, b: XZ, half: number): XZ[] {
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const ux = (b.x - a.x) / length, uz = (b.z - a.z) / length, e = half * 0.5;
  return [
    { x: a.x - ux * e - uz * half, z: a.z - uz * e + ux * half }, { x: b.x + ux * e - uz * half, z: b.z + uz * e + ux * half },
    { x: b.x + ux * e + uz * half, z: b.z + uz * e - ux * half }, { x: a.x - ux * e + uz * half, z: a.z - uz * e - ux * half },
  ];
}

/** Forecourts: worn concrete round the buildings, red pavers beside the footpaths, both cut exactly to the road. */
function paving(): { red: Flat; concrete: Flat } {
  const G = { Road: 0, Taken: 1, Red: 2, Concrete: 3, Bounds: 4 };
  const shapes: Shape[] = [];
  const add = (group: number, ring: XZ[]) => shapes.push({ group, rings: [ring] });
  const near = (p: XZ, r = 95) => Math.hypot(p.x, p.z) < r;
  for (const name of ["asphalt", "kerb", "footpath", "soil"] as const) {
    const p = map.surfaces[name].positions;
    for (let i = 0; i < p.length; i += 9) {
      const t = [0, 3, 6].map((k) => ({ x: p[i + k], z: p[i + k + 2] }));
      add(G.Road, t);
    }
  }
  add(G.Taken, apron.map(([x, z]) => ({ x, z })));
  for (const building of map.buildings) {
    const ring = building.rings[0];
    if (!ring.some((p) => near(p, 85))) continue;
    add(G.Taken, ring);
    ring.forEach((a, i) => add(G.Concrete, band(a, ring[(i + 1) % ring.length], 2.6)));
  }
  // Along the road edges: the reach beyond the footpath changes from stretch to stretch.
  const edge = map.surfaces.footpath.positions;
  const rand = random(131);
  for (let i = 0; i < edge.length; i += 9) {
    const a = { x: edge[i], z: edge[i + 2] }, b = { x: edge[i + 3], z: edge[i + 5] }, c = { x: edge[i + 6], z: edge[i + 8] };
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const length = Math.hypot(q.x - p.x, q.z - p.z);
      if (length < 2.5 || !near(p, 80)) continue;
      add(p.x > 0 ? G.Red : G.Concrete, band(p, q, p.x > 0 ? rand(2.4, 3.6) : rand(1.2, 2)));
    }
  }
  // Bus stop bay on the north side of the east road, and the west office gate apron.
  add(G.Red, [{ x: 37.5, z: -30.5 }, { x: 53.5, z: -31.5 }, { x: 53.5, z: -37.2 }, { x: 37.5, z: -36.2 }]);
  add(G.Concrete, [{ x: -35.8, z: 4.8 }, { x: -31.8, z: 4.8 }, { x: -31.8, z: 8.5 }, { x: -35.8, z: 8.5 }]);
  add(G.Bounds, Array.from({ length: 40 }, (_, i) => ({ x: Math.cos((i / 40) * Math.PI * 2) * 100, z: Math.sin((i / 40) * Math.PI * 2) * 100 })));
  const out = { red: new Flat(), concrete: new Flat() };
  const bands = mergeBands(sweep(shapes, (n) => (!n[G.Bounds] || n[G.Road] || n[G.Taken] ? -1 : n[G.Concrete] ? 1 : n[G.Red] ? 0 : -1)));
  for (const { material, corners: [a, b, c, d] } of bands) {
    const into = material ? out.concrete : out.red;
    const shade = (x: number, z: number) => (material ? 0.78 : 0.85) + 0.18 * Math.sin(x * 0.31 + z * 0.17) * Math.sin(z * 0.23 - x * 0.11);
    into.triangle(a, b, c, material ? 0.014 : 0.012, shade);
    into.triangle(a, c, d, material ? 0.014 : 0.012, shade);
  }
  return out;
}

/** Grass ends in clumps and bare spots, not along a line: the rim is cut out by two sizes of noise. */
function ragged(material: MeshStandardNodeMaterial): MeshStandardNodeMaterial {
  const cut = material.clone(), noise = noiseTexture(128), at = positionWorld.xz;
  const clump = texture(noise, at.mul(1 / 3.1)).x.mul(0.62).add(texture(noise, at.mul(1 / 0.55)).y.mul(0.38));
  cut.maskNode = attribute<"float">("inner", "float").mul(1.5).greaterThan(clump);
  return cut;
}

export function createGround(ctx: Context): Part {
  const rand = random(101);
  const object = new Group();
  const { red, concrete } = paving();
  const grass = new Flat(), earth = new Flat();
  const greens: Green[] = [];

  /** A ragged fan, only where every part of it is open ground. Soil fades at its rim to the soil below, grass is cut out. */
  const patch = (into: Flat, x: number, z: number, r: number, y: number, tone: number, sides: number) => {
    const rim = Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2, k = r * rand(0.55, 1.25);
      return { x: x + Math.cos(a) * k, z: z + Math.sin(a) * k };
    });
    const dry = [tone * 1.5, tone * 1.12, tone * 1.1];
    rim.forEach((p, i) => into.triangle({ x, z }, p, rim[(i + 1) % sides], y, (px, pz) => {
      const middle = px === x && pz === z;
      if (into === grass) into.inner.push(middle ? 1 : 0);
      return middle ? tone : into === grass ? dry : 1;
    }));
  };
  // Grass and darker trodden soil over the open plots, thinning with distance.
  for (const [count, from, to, small, big, sides] of [[640, 24, 62, 0.8, 2.8, 9], [330, 62, 100, 2, 4.5, 8], [150, 100, 140, 4, 8, 7]]) {
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 6; tries++) {
      const a = rand(0, Math.PI * 2), d = Math.sqrt(rand(from * from, to * to));
      const x = Math.sin(a) * d, z = Math.cos(a) * d, r = rand(small, big);
      if (!clear(x, z, r * 1.25)) continue;
      const green = rand() < 0.68;
      patch(green ? grass : earth, x, z, r, (green ? 0.004 : 0.001) + placed * 0.000004, green ? rand(0.4, 0.7) : rand(0.5, 0.7), sides);
      if (green) greens.push([x, z, r]);
      placed++;
    }
  }
  // The soil islands where the roads split: sparse dry grass.
  const islands = map.surfaces.soil.positions;
  for (let i = 0, placed = 0; i < 5000; i++) {
    const t = Math.floor(rand(0, islands.length / 9)) * 9, u = rand(), v = rand(0, 1 - u);
    const x = islands[t] + u * (islands[t + 3] - islands[t]) + v * (islands[t + 6] - islands[t]);
    const z = islands[t + 2] + u * (islands[t + 5] - islands[t + 2]) + v * (islands[t + 8] - islands[t + 2]);
    const r = rand(0.25, 0.8);
    if (placed < 130 && Math.hypot(x, z) > 24 && [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7]]
      .every(([dx, dz]) => surfaceAt(x + dx * r * 1.25, z + dz * r * 1.25) === "soil")) {
      patch(grass, x, z, r, 0.174 + placed++ * 0.000004, rand(0.4, 0.65), 9);
      greens.push([x, z, r]);
    }
  }

  for (const [name, flat] of [["soil", earth], ["grass", grass], ["concrete", concrete], ["footpath", red]] as [SurfaceName, Flat][]) {
    const material = ctx.look.surface(name) as MeshStandardNodeMaterial;
    const mesh = new Mesh(flat.geometry(), name === "grass" ? ragged(material) : material);
    mesh.name = `ground-${name}`;
    mesh.receiveShadow = true;
    object.add(mesh);
  }

  // Litter: dead leaves and scraps drifted against walls, bushes and the outer edge of the footpaths.
  const transforms: ReturnType<typeof matrix>[] = [], tints: [number, number, number][] = [];
  const lines = [...officeWalls, ...lateriteWalls, ...bushRows.map(([a, b, c, d]) => [[a, b], [c, d]] as [number, number][])];
  const drop = (x: number, z: number) => {
    if (surfaceAt(x, z) || inBuilding(x, z) || inRing(x, z, apron)) return;
    const paper = rand() < 0.07;
    transforms.push(matrix([x, 0.02 + rand(0, 0.012), z], rand(0, 6.3), rand(-0.2, 0.2), rand(-0.2, 0.2), paper ? rand(1.2, 2) : rand(0.7, 1.4)));
    const k = rand(0.5, 1.3);
    tints.push(paper ? [6, 6.5, 7] : [k * rand(0.9, 1.6), k, k * 0.6]);
  };
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i], length = Math.hypot(bx - ax, bz - az);
      for (let k = 0; k < length * 1.2; k++) {
        const t = rand(), off = (rand() - 0.5) * rand(0.4, 2.4);
        drop(ax + (bx - ax) * t - ((bz - az) / length) * off, az + (bz - az) * t + ((bx - ax) / length) * off);
      }
    }
  }
  for (let i = 0; i < 4000 && transforms.length < 500; i++) {
    const a = rand(0, Math.PI * 2), d = rand(24, 55), x = Math.sin(a) * d, z = Math.cos(a) * d;
    // Only near an edge: a footpath within a metre and a half.
    if ([[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([dx, dz]) => surfaceAt(x + dx, z + dz))) drop(x, z);
  }
  const litter = instances(deadLeaf(), ctx.look.surface("soil"), transforms, tints);
  litter.name = "litter";
  litter.castShadow = false;
  object.add(litter);
  const verge = createVerge(ctx, greens);
  object.add(verge.object);
  return { object, update: verge.update };
}
