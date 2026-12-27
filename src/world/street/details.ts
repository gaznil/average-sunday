import { BufferAttribute, BufferGeometry, PlaneGeometry, Shape, ShapeGeometry, Vector2 } from "three/webgpu";
import type { Collider, Context, Part } from "../../core/types.ts";
import { contact, Batch, bar, bevelBox, box, cylinder, instances, lathe, matrix, move, quad, random, tube } from "./kit.ts";
import { apron, byBuilding, crows, drum, dustbin, electricPoles, island, PAVEMENT, plants, rainTree } from "./placements.ts";
import type { Placement } from "./placements.ts";
import { addToday } from "./today.ts";

type Rand = ReturnType<typeof random>;
const at = (p: Placement) => matrix([p.x, p.y ?? 0, p.z], p.yaw);

/** A curled dead leaf, pointed at both ends, four triangles. */
export function deadLeaf(): BufferGeometry {
  const g = new BufferGeometry();
  const tip = [0, 0.012, 0.075], tail = [0, 0.004, -0.07], left = [-0.035, 0.018, 0], right = [0.033, 0.009, 0.005], mid = [0, 0.001, 0];
  g.setAttribute("position", new BufferAttribute(new Float32Array([tip, left, mid, mid, left, tail, tip, mid, right, mid, tail, right].flat()), 3));
  g.computeVertexNormals();
  return g;
}

function crow(batch: Batch, p: Placement, rand: Rand): void {
  if ((p.y ?? 0) < 0.5) batch.add("contact", contact(0.24, 0.42), 1, at(p));
  const place = at(p), size = rand(0.92, 1.08);
  const add = (g: BufferGeometry, tint = 0.3) => batch.add("rubber", g.scale(size, size, size), tint, place);
  add(move(lathe([[0, -0.16], [0.045, -0.11], [0.075, -0.02], [0.068, 0.07], [0.038, 0.14], [0, 0.17]], 10), [0, 0.17, 0], 0, 1.25));
  add(move(lathe([[0, -0.05], [0.042, -0.02], [0.044, 0.015], [0.025, 0.045], [0, 0.052]], 9), [0, 0.28, 0.14]), 0.25);
  add(move(cylinder(0.018, 0.002, 0.08, 6), [0, 0.28, 0.17], 0, 1.65), 0.15);
  add(bevelBox(0.07, 0.018, 0.17, [0, 0.14, -0.2], 0.006), 0.2);
  for (const x of [-0.03, 0.03]) {
    add(bar([x, 0.12, 0.01], [x, 0.004, 0.03], 0.012), 0.5);
    add(box(0.012, 0.008, 0.07, [x, 0.004, 0.045]), 0.5);
  }
}

function plant(batch: Batch, p: Placement, rand: Rand): void {
  const place = at(p), r = rand(0.17, 0.26);
  batch.add("contact", contact(r * 4, r * 4), 1, place);
  batch.add("contact", contact(r * 2.2, r * 2.2, [0, 0.002, 0]), 1, place);
  batch.add("trimRed", lathe([[0, 0], [r * 0.7, 0], [r, r * 1.6], [r * 1.12, r * 1.65], [r * 1.12, r * 1.85], [r * 0.9, r * 1.85], [r * 0.88, r * 1.7]], 12), rand(0.45, 0.7), place);
  batch.add("soil", cylinder(r * 0.9, r * 0.9, 0.02, 10, [0, r * 1.68, 0]), 0.6, place);
  // Broad bent leaves on stalks.
  const count = Math.round(rand(16, 26));
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + rand(-0.3, 0.3), reach = rand(0.12, 0.42), h = r * 1.7 + rand(0.18, 0.75), w = rand(0.05, 0.1);
    const s = Math.sin(a), c = Math.cos(a), tip = reach + rand(0.12, 0.24);
    const base: [number, number, number] = [s * reach, h, c * reach];
    const left: [number, number, number] = [s * (reach + 0.09) + c * w, h + 0.04, c * (reach + 0.09) - s * w];
    const right: [number, number, number] = [s * (reach + 0.09) - c * w, h + 0.04, c * (reach + 0.09) + s * w];
    const end: [number, number, number] = [s * tip, h - 0.07, c * tip];
    const shade = rand(0.7, 1.2);
    batch.add("grass", quad(base, left, end, right), shade, place);
    batch.add("grass", quad(base, right, end, left), shade * 0.8, place);
    batch.add("grass", bar([0, r * 1.7, 0], base, 0.008), 0.6, place);
  }
}

/** Posters and stickers without words: blocks of colour, a face-like circle, ruled stripes. */
function posterSheet(g: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = random(71);
  const colours = ["#b8463c", "#d8b23f", "#2f6c8f", "#e6e0d0", "#3e7d52", "#27252b"];
  const pick = () => colours[Math.floor(rand(0, colours.length))];
  for (let i = 0; i < 4; i++) {
    const x = (i * w) / 4, cw = w / 4;
    g.fillStyle = i % 2 ? "#e6e0d0" : pick();
    g.fillRect(x, 0, cw, h);
    g.fillStyle = pick();
    g.fillRect(x + cw * 0.08, h * 0.06, cw * 0.84, h * 0.18);
    g.fillStyle = pick();
    g.beginPath();
    g.arc(x + cw * 0.5, h * 0.47, cw * rand(0.2, 0.33), 0, Math.PI * 2);
    g.fill();
    for (let k = 0; k < 5; k++) {
      g.fillStyle = k % 2 ? "#27252b" : pick();
      g.fillRect(x + cw * 0.12, h * (0.68 + k * 0.055), cw * rand(0.4, 0.76), h * 0.025);
    }
    for (let k = 0; k < 18; k++) {
      g.fillStyle = `rgba(214,205,188,${rand(0.2, 0.6)})`;
      g.fillRect(x + rand(0, cw), rand(0, h), rand(2, cw * 0.18), rand(2, 10));
    }
  }
}

export function createDetails(ctx: Context): Part {
  const rand = random(67);
  const batch = new Batch();
  const colliders: Collider[] = [];

  // Red paving between the road's footpath and the shops.
  const ground = new ShapeGeometry(new Shape(apron.map(([x, z]) => new Vector2(x, -z))));
  ground.rotateX(-Math.PI / 2).translate(0, PAVEMENT, 0);
  ground.deleteAttribute("uv");
  batch.add("footpath", ground, 0.9);
  // Gutter line along the shop front, with a slab lid here and there.
  for (let x = -3.4; x < 7; x += 0.62) {
    const p = byBuilding(x, 0.55);
    batch.add("soil", box(0.62, 0.012, 0.2, [0, 0, 0]), 0.35, at(p));
    if (rand() < 0.35) batch.add("concrete", bevelBox(0.55, 0.04, 0.3, [0, 0.015, 0], 0.01), rand(0.6, 0.9), at(p));
  }

  // A few broken pieces of paving, lying flat a centimetre proud.
  for (const [x, z] of [[-1.7, 4.4], [-1.2, 4.9], [1.9, 3.5], [3.8, 5.2], [4.3, 4.8], [7.9, 3.1], [-6.9, 4.4], [6.2, 2.9]]) {
    const corners = Math.round(rand(4, 6)), size = rand(0.1, 0.2), turn = rand(0, 6.3);
    const shape = new Shape(Array.from({ length: corners }, (_, i) => {
      const a = turn + (i / corners) * Math.PI * 2 + rand(-0.3, 0.3), r = size * rand(0.6, 1.3);
      return new Vector2(Math.cos(a) * r, Math.sin(a) * r);
    }));
    const piece = new ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, PAVEMENT + 0.01, 0);
    piece.deleteAttribute("uv");
    const p = byBuilding(x, z);
    batch.add("footpath", piece, rand(0.6, 1.15), matrix([p.x, 0, p.z]));
  }

  // Leaf litter: at the island kerb, under the tree, along the gutter.
  const leaves = [], browns: [number, number, number][] = [];
  for (let i = 0; i < 2600; i++) {
    let x: number, z: number, y: number;
    if (i < 1500) {
      // Drifts on the soil between the island wall and its kerb, thickest against the wall.
      const a = i < 1100 ? rand(-1.5, 0.8) : rand(0, 6.3), slope = rand(0, 1) ** 1.6;
      const r = island.wall + 0.05 + slope * (island.kerbIn - island.wall - 0.1);
      [x, z, y] = [Math.sin(a) * r, Math.cos(a) * r, island.soilHigh - slope * (island.soilHigh - island.soilLow) + 0.005];
    } else if (i < 2000) {
      const a = rand(0, 6.3), r = Math.sqrt(rand(0.4, 14));
      [x, z, y] = [rainTree.x + Math.sin(a) * r, rainTree.z + Math.cos(a) * r, 0.19];
    } else {
      const p = byBuilding(rand(-6, 8), i < 2450 ? rand(0.35, 0.8) : rand(0.8, 5));
      [x, z, y] = [p.x, p.z, PAVEMENT + 0.012];
    }
    leaves.push(matrix([x, y + rand(0, 0.012), z], rand(0, 6.3), rand(-0.25, 0.25), rand(-0.25, 0.25), rand(0.6, 1.2)));
    const k = rand(0.5, 1.3);
    browns.push([k * rand(0.9, 1.5), k, k * 0.6]);
  }

  for (const p of crows) crow(batch, p, rand);
  for (const p of plants) plant(batch, p, rand);

  // Dustbin with a lid ajar.
  const bin = at(dustbin);
  batch.add("contact", contact(1.05, 1.05), 1, bin);
  batch.add("contact", contact(0.72, 0.72, [0, 0.002, 0]), 1, bin);
  batch.add("metalBlue", lathe([[0, 0.04], [0.24, 0.04], [0.25, 0.1], [0.3, 0.86], [0.33, 0.88], [0.33, 0.92], [0.29, 0.92]], 14), 0.6, bin);
  for (const y of [0.3, 0.62]) batch.add("metalBlue", lathe([[0.27 + y * 0.03, y - 0.02], [0.285 + y * 0.03, y], [0.27 + y * 0.03, y + 0.02]], 14), 0.45, bin);
  batch.add("metalBlue", lathe([[0.34, 0], [0.31, 0.04], [0.12, 0.08], [0, 0.085]], 14), 0.3, matrix([0.03, 0.93, 0], 0, 0.12).premultiply(bin));
  colliders.push({ center: [dustbin.x, 0.6, dustbin.z], half: [0.32, 0.45, 0.32] });
  // A few dropped bits by the bin.
  for (let i = 0; i < 9; i++) batch.add("concrete", bevelBox(rand(0.04, 0.12), 0.015, rand(0.03, 0.09), [rand(-0.8, 0.8), 0.01, rand(0.3, 1)], 0.005), rand(1.1, 1.6), bin);

  // Posters on the shutters' pillars, the poles, and stickers on the drum plinth.
  const posters = ctx.look.sign(posterSheet, 1024, 384);
  const poster = (w: number, h: number) => {
    const g = new PlaneGeometry(w, h);
    const uv = g.getAttribute("uv"), cell = Math.floor(rand(0, 4));
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + cell) / 4);
    return g;
  };
  for (const x of [-6.3, -3.27, -0.24, 2.8]) {
    for (let y = 1.95; y > 0.9 && rand() < 0.8; y -= 0.48) {
      batch.add(posters, poster(0.3, 0.42), rand(0.75, 1), matrix([rand(-0.03, 0.03), y, 0.012], 0, 0, rand(-0.06, 0.06)).premultiply(at(byBuilding(x, 0, 0, 0))));
    }
  }
  for (const pole of electricPoles.slice(0, 2)) {
    for (let k = 0; k < 3; k++) {
      const turn = rand(-1.5, 1.5);
      batch.add(posters, poster(0.18, 0.28), 0.9, matrix([pole.x + Math.sin(pole.yaw + turn) * 0.155, 1.5 + k * 0.22, pole.z + Math.cos(pole.yaw + turn) * 0.155], pole.yaw + turn));
    }
  }
  for (const [a, y] of [[-0.35, 1.55], [-0.12, 1.3], [0.22, 1.7], [2.6, 1.45]]) {
    batch.add(posters, poster(0.28, 0.36), 0.7, matrix([drum.x + Math.sin(a) * 1.34, y, drum.z + Math.cos(a) * 1.34], a, 0, rand(-0.12, 0.12)));
  }
  // A drain pipe mouth and hose coil by the right corner.
  const hose = byBuilding(7.2, -1.4);
  batch.add("rubber", tube([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [Math.sin(i * 1.55) * (0.3 - i * 0.012), 0.03 + i * 0.006, Math.cos(i * 1.55) * (0.3 - i * 0.012)]), 0.02, 40, 4), 1, at(hose));

  colliders.push(...addToday(batch, ctx));
  const object = batch.build(ctx.look);
  object.add(instances(deadLeaf(), ctx.look.surface("soil"), leaves, browns));
  return { object, colliders };
}
