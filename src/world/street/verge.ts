import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshStandardNodeMaterial, Sphere, Vector3 } from "three/webgpu";
import { cameraViewMatrix, positionLocal, sin, time, uv, vec3, vec4 } from "three/tsl";
import type { Context, Part } from "../../core/types.ts";
import { NOT_MIRRORED } from "../../look/light.ts";
import { groundAt, inBuilding, inRing, surfaceAt } from "./geo.ts";
import { random } from "./kit.ts";
import { apron, bushRows, drum, lateriteWalls, officeWalls, roadTrees } from "./placements.ts";

/** What the photos of the real junction show at every edge: fallen leaflets in the gutters and under the trees, weeds and thin
 * grass at the foot of the walls, higher grass only on the open plots. One mesh per square, fewer plants the further away. */
const CELL = 22, REACH = 66, SEEN = 48;
export type Green = [x: number, z: number, r: number];
type Rand = ReturnType<typeof random>;
type RGB = [number, number, number];

/** Everything growing or lying in one square. The order is shuffled at the end, so that a shorter draw thins it out evenly. */
class Square {
  plants: { p: number[]; c: number[]; bend: number[]; i: number[] }[] = [];
}

/** Lumps: 0 to 1, about `size` metres wide. */
const lumps = (x: number, z: number, size: number) =>
  0.5 + 0.25 * (Math.sin(x / size * 2.1 + Math.sin(z / size * 1.3) * 1.7) + Math.sin(z / size * 1.9 + Math.sin(x / size * 1.1 + 2) * 1.6));

function grass(rand: Rand, x: number, y: number, z: number, height: number, dry: number): Square["plants"][number] {
  const p: number[] = [], c: number[] = [], bend: number[] = [], i: number[] = [];
  const count = Math.round(rand(4, 8)), spread = 0.05 + height * 0.35;
  for (let k = 0; k < count; k++) {
    const a = rand(0, Math.PI * 2), r = rand(0, spread), h = height * rand(0.45, 1), w = rand(0.0026, 0.005), lean = h * rand(0.15, 0.95);
    const bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r, dx = Math.cos(a), dz = Math.sin(a), n = p.length / 3;
    const straw = Math.min(1, Math.max(0, dry + rand(-0.35, 0.35)));
    const low: RGB = [0.1 + straw * 0.12, 0.1 + straw * 0.07, 0.025 + straw * 0.03];
    const top: RGB = [0.24 + straw * 0.3, 0.27 + straw * 0.14, 0.05 + straw * 0.09];
    p.push(bx - dz * w, y - 0.01, bz + dx * w, bx + dz * w, y - 0.01, bz - dx * w);
    p.push(bx + dx * lean * 0.35 - dz * w * 0.8, y + h * 0.62, bz + dz * lean * 0.35 + dx * w * 0.8, bx + dx * lean * 0.35 + dz * w * 0.8, y + h * 0.62, bz + dz * lean * 0.35 - dx * w * 0.8);
    p.push(bx + dx * lean, y + h, bz + dz * lean);
    c.push(...low, ...low, ...top.map((t, q) => (t + low[q]) / 2), ...top.map((t, q) => (t + low[q]) / 2), ...top);
    bend.push(0, 0, h * 0.35, h * 0.35, h);
    i.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  return { p, c, bend, i };
}

/** A roadside weed: a few stems with pairs of broad leaves, folded along the middle. */
function weed(rand: Rand, x: number, y: number, z: number, height: number): Square["plants"][number] {
  const p: number[] = [], c: number[] = [], bend: number[] = [], i: number[] = [];
  for (let s = Math.round(rand(2, 4)); s > 0; s--) {
    const a = rand(0, Math.PI * 2), h = height * rand(0.55, 1), lean = h * rand(0.1, 0.45), sx = x + Math.cos(a) * 0.03, sz = z + Math.sin(a) * 0.03;
    const at = (t: number) => [sx + Math.cos(a) * lean * t * t, y + h * t, sz + Math.sin(a) * lean * t * t] as const;
    const pairs = Math.max(2, Math.round(h / 0.08));
    for (let k = 0; k <= pairs; k++) {
      const t = 0.18 + 0.82 * (k / pairs), [cx, cy, cz] = at(t), size = rand(0.032, 0.055) * (1.25 - t * 0.55) * (0.7 + height);
      const shade = rand(0.65, 1.15) * (0.55 + t * 0.6), young = t > 0.85 ? 1.35 : 1;
      const tone: RGB = [0.12 * shade * young, 0.17 * shade * young, 0.04 * shade];
      for (const turn of [0, Math.PI]) {
        const b = a + k * 1.57 + turn, ux = Math.cos(b), uz = Math.sin(b), n = p.length / 3, up = rand(0.1, 0.5) * size;
        p.push(cx, cy, cz, cx + ux * size * 0.55 - uz * size * 0.42, cy + up + size * 0.14, cz + uz * size * 0.55 + ux * size * 0.42);
        p.push(cx + ux * size * 1.35, cy + up * 0.4, cz + uz * size * 1.35, cx + ux * size * 0.55 + uz * size * 0.42, cy + up + size * 0.14, cz + uz * size * 0.55 - ux * size * 0.42);
        c.push(...tone.map((v) => v * 0.7), ...tone, ...tone.map((v) => v * 1.15), ...tone.map((v) => v * 0.88));
        bend.push(h * t * 0.6, h * t, h * t, h * t);
        i.push(n, n + 2, n + 1, n, n + 3, n + 2);
      }
    }
    const [tx, ty, tz] = at(1), n = p.length / 3;
    p.push(sx - 0.003, y - 0.01, sz, sx + 0.003, y - 0.01, sz, tx, ty, tz);
    c.push(0.07, 0.06, 0.03, 0.07, 0.06, 0.03, 0.09, 0.11, 0.04);
    bend.push(0, 0, h);
    i.push(n, n + 1, n + 2);
  }
  return { p, c, bend, i };
}

/** A handful of small fallen leaflets, curled a little, none lying quite flat. */
function fallen(rand: Rand, x: number, z: number, spread: number, allowed: (x: number, z: number) => boolean): Square["plants"][number] {
  const p: number[] = [], c: number[] = [], bend: number[] = [], i: number[] = [];
  for (let k = 0; k < 8; k++) {
    const px = x + rand(-spread, spread), pz = z + rand(-spread, spread);
    if (!allowed(px, pz)) continue;
    const y = groundAt(px, pz) + rand(0.006, 0.014), a = rand(0, Math.PI * 2);
    // Mostly leaflets of the rain trees, now and then a whole dry leaf.
    const l = rand() < 0.16 ? rand(0.038, 0.062) : rand(0.015, 0.034), w = l * rand(0.35, 0.6), curl = l * rand(0.15, 0.42);
    const ux = Math.cos(a), uz = Math.sin(a), n = p.length / 3, tone = rand(0.55, 1.25), kind = rand();
    const colour: RGB = kind < 0.5 ? [0.42 * tone, 0.25 * tone, 0.065 * tone] : kind < 0.8 ? [0.17 * tone, 0.095 * tone, 0.04 * tone] : [0.55 * tone, 0.42 * tone, 0.11 * tone];
    p.push(px - ux * l, y + curl, pz - uz * l, px - uz * w, y, pz + ux * w, px + ux * l, y + curl * rand(0.2, 1), pz + uz * l, px + uz * w, y + curl * 0.5, pz - ux * w);
    c.push(...colour, ...colour, ...colour.map((v) => v * 0.85), ...colour);
    bend.push(0, 0, 0, 0);
    i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  return { p, c, bend, i };
}

export function createVerge(ctx: Context, greens: readonly Green[]): Part {
  const rand = random(733), squares = new Map<string, Square>();
  const put = (x: number, z: number, plant: Square["plants"][number]) => {
    if (!plant.i.length) return;
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    let square = squares.get(key);
    if (!square) squares.set(key, square = new Square());
    square.plants.push(plant);
  };
  const open = (x: number, z: number) => !surfaceAt(x, z) && !inRing(x, z, apron) && !inBuilding(x, z);
  const lies = (x: number, z: number) => !inBuilding(x, z) && Math.hypot(x - drum.x, z - drum.z) > 3;
  const near = (x: number, z: number, r = REACH) => Math.hypot(x, z) < r;

  // The foot of the walls: thin grass and weeds in lumps, with leaves blown against them.
  for (const [lines, thick] of [[officeWalls, 0.14], [lateriteWalls, 0.2]] as const) for (const line of lines) for (let k = 1; k < line.length; k++) {
    const [ax, az] = line[k - 1], [bx, bz] = line[k], length = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / length, nz = (bx - ax) / length;
    for (let s = 0; s < length; s += 0.17) for (const side of [-1, 1]) {
      const t = (s + rand(0, 0.17)) / length, off = side * (thick + rand() ** 2 * 0.3), x = ax + (bx - ax) * t + nx * off, z = az + (bz - az) * t + nz * off;
      if (!near(x, z)) continue;
      const lump = lumps(x, z, 2.2);
      if (rand() < 0.36) put(x, z, fallen(rand, x + nx * side * 0.1, z + nz * side * 0.1, 0.16, lies));
      if (surfaceAt(x, z) === "asphalt" || inBuilding(x, z)) continue;
      if (rand() < (lump - 0.42) * 1.5) put(x, z, grass(rand, x, groundAt(x, z), z, rand(0.05, 0.2) * (0.6 + lump), 0.35));
      if (rand() < (lump - 0.6) * 0.55) put(x, z, weed(rand, x, groundAt(x, z), z, rand(0.08, 0.32)));
    }
  }

  // Under the trees: a carpet of leaflets, thinning outwards, on road, paving and soil alike.
  for (const [tx, tz, size] of roadTrees) {
    if (!near(tx, tz)) continue;
    for (let k = 0; k < 130 * size; k++) {
      const a = rand(0, Math.PI * 2), d = 0.5 + rand() ** 0.8 * 6.4 * size, x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d;
      if (surfaceAt(x, z) === "asphalt" && rand() < 0.75) continue;
      put(x, z, fallen(rand, x, z, 0.24, lies));
    }
  }

  // Every edge between road, kerb, paving and open ground.
  const STEP = 0.42;
  for (let gx = -REACH; gx < REACH; gx += STEP) for (let gz = -REACH; gz < REACH; gz += STEP) {
    if (!near(gx, gz)) continue;
    const here = surfaceAt(gx, gz);
    if (here === "kerb" || here === "footpath") continue;
    const beside = [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].find(([dx, dz]) => {
      const s = surfaceAt(gx + dx, gz + dz);
      return here === "asphalt" ? s === "kerb" : s === "kerb" || s === "footpath";
    });
    const lump = lumps(gx, gz, 3.1), x = gx + rand(-0.15, 0.15), z = gz + rand(-0.15, 0.15);
    if (!beside) {
      // The soil where the roads split is never swept: thin dry grass and leaves all over it, in lumps.
      if (here !== "soil" || surfaceAt(x, z) !== "soil") continue;
      if (rand() < (lump - 0.35) * 0.45) put(x, z, grass(rand, x, groundAt(x, z), z, rand(0.03, 0.12), 0.7));
      if (rand() < lump * 0.12) put(x, z, fallen(rand, x, z, 0.4, lies));
      continue;
    }
    if (here === "asphalt") {
      // The gutter: the wind and the wheels leave the leaves against the kerb.
      for (let k = Math.max(1, Math.round(lump * 5)); k > 0; k--) put(x, z, fallen(rand, x, z, 0.21, (px, pz) => surfaceAt(px, pz) === "asphalt"));
      continue;
    }
    if (here === null && !open(x, z)) continue;
    if (rand() < lump * 0.6) put(x, z, fallen(rand, x, z, 0.25, lies));
    if (surfaceAt(x, z) !== here) continue;
    if (rand() < (lump - 0.12) * 1.3) put(x, z, grass(rand, x, groundAt(x, z), z, rand(0.06, 0.2) * (0.6 + lump), 0.45));
    if (rand() < (lump - 0.5) * 0.6) put(x, z, weed(rand, x, groundAt(x, z), z, rand(0.07, 0.24)));
  }

  // The green patches of the open plots really have grass on them, higher in the middle and reaching over the rim.
  for (const [gx, gz, r] of greens) {
    if (!near(gx, gz)) continue;
    for (let k = Math.min(15, 4 + r * r * 2); k > 0; k--) {
      const a = rand(0, Math.PI * 2), d = Math.sqrt(rand()) * 1.08, x = gx + Math.cos(a) * d * r, z = gz + Math.sin(a) * d * r;
      const on = surfaceAt(x, z);
      if (on === "asphalt" || on === "kerb" || on === "footpath" || (!on && !open(x, z)) || lumps(x, z, 1.1) < rand(0, 0.6)) continue;
      put(x, z, rand() < 0.045 ? weed(rand, x, groundAt(x, z), z, rand(0.1, 0.3)) : grass(rand, x, groundAt(x, z), z, rand(0.05, 0.17) * (1.3 - d * 0.6), 0.25 + d * 0.3));
    }
  }
  // Where the hedges stand, the ground under them is never bare.
  for (const [ax, az, bx, bz] of bushRows) for (let s = Math.hypot(bx - ax, bz - az) * 4; s > 0; s--) {
    const t = rand(), x = ax + (bx - ax) * t + rand(-0.8, 0.8), z = az + (bz - az) * t + rand(-0.8, 0.8);
    if (near(x, z) && open(x, z)) put(x, z, rand() < 0.4 ? fallen(rand, x, z, 0.3, lies) : grass(rand, x, groundAt(x, z), z, rand(0.08, 0.24), 0.35));
  }

  const material = new MeshStandardNodeMaterial({ side: DoubleSide, vertexColors: true, roughness: 0.95, metalness: 0 });
  material.name = "verge";
  // Lit like the ground they stand on, from behind as from the front: turned-away blades would be black.
  material.normalNode = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;
  const breeze = sin(time.mul(1.7).add(positionLocal.x.mul(0.9)).add(positionLocal.z.mul(0.7)));
  material.positionNode = positionLocal.add(vec3(breeze.mul(0.09), 0, breeze.mul(0.06)).mul(uv().y));

  const object = new Group();
  const meshes: { mesh: Mesh; x: number; z: number; ends: number[]; shown: number }[] = [];
  let triangles = 0;
  for (const [key, { plants }] of squares) {
    for (let k = plants.length - 1; k > 0; k--) {
      const other = Math.floor(rand(0, k + 1));
      [plants[k], plants[other]] = [plants[other], plants[k]];
    }
    const vertices = plants.reduce((n, q) => n + q.p.length / 3, 0), index: number[] = [], ends: number[] = [];
    const p = new Float32Array(vertices * 3), c = new Float32Array(vertices * 3), up = new Float32Array(vertices * 3), bend = new Float32Array(vertices * 2);
    let n = 0;
    for (const q of plants) {
      p.set(q.p, n * 3);
      c.set(q.c, n * 3);
      q.bend.forEach((b, k) => { bend[(n + k) * 2 + 1] = b; up[(n + k) * 3 + 1] = 1; });
      for (const k of q.i) index.push(k + n);
      n += q.p.length / 3;
      ends.push(index.length);
    }
    const g = new BufferGeometry();
    for (const [name, array, size] of [["position", p, 3], ["normal", up, 3], ["color", c, 3], ["uv", bend, 2]] as const) g.setAttribute(name, new BufferAttribute(array, size));
    g.setIndex(index);
    const [cx, cz] = key.split(",").map((k) => (Number(k) + 0.5) * CELL);
    g.boundingSphere = new Sphere(new Vector3(cx, 0.1, cz), CELL * 0.75);
    const mesh = new Mesh(g, material);
    mesh.name = "verge";
    mesh.receiveShadow = true;
    mesh.layers.set(NOT_MIRRORED);
    object.add(mesh);
    meshes.push({ mesh, x: cx, z: cz, ends, shown: -1 });
    triangles += index.length / 3;
  }
  object.userData.triangles = triangles;
  return {
    object,
    update() {
      const { x, z } = ctx.camera.position;
      for (const m of meshes) {
        const d = Math.max(0, Math.hypot(m.x - x, m.z - z) - CELL * 0.6);
        // In eight steps, so that a square changes seldom.
        const share = d > SEEN ? 0 : Math.ceil((1 - d / SEEN) ** 1.7 * 8) / 8;
        if (share === m.shown) continue;
        m.shown = share;
        m.mesh.visible = share > 0;
        if (share) m.mesh.geometry.setDrawRange(0, m.ends[Math.ceil(share * m.ends.length) - 1]);
      }
    },
  };
}
