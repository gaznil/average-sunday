import { PlaneGeometry, type BufferGeometry, type Matrix4, type Mesh } from "three/webgpu";
import type { Collider, Context } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, contact, cylinder, lathe, matrix, random, tube } from "./kit.ts";
import { island, islandBollards, islandColumn, islandFrangipani, islandMasts } from "./placements.ts";
import { createRainTree } from "./tree.ts";

const GRASS = 0.68;

/** Block lettering in geometry so all four faces share the painted metal material. */
const glyphs: Record<string, string[]> = {
  S: ["01111", "10000", "01110", "00001", "11110"],
  U: ["10001", "10001", "10001", "10001", "01110"],
  N: ["10001", "11001", "10101", "10011", "10001"],
  D: ["11110", "10001", "10001", "10001", "11110"],
  A: ["01110", "10001", "11111", "10001", "10001"],
  Y: ["10001", "01010", "00100", "00100", "00100"],
  R: ["11110", "10001", "11110", "10010", "10001"],
  I: ["11111", "00100", "00100", "00100", "11111"],
  O: ["01110", "10001", "10001", "10001", "01110"],
};

/** Painted metal in the concrete material, which is four times darker than paint: no draw call of its own. */
function painted(batch: Batch, g: BufferGeometry, tint: number | [number, number, number], at?: Matrix4): void {
  batch.add("concrete", g, typeof tint === "number" ? tint * 4.2 : [tint[0] * 4.2, tint[1] * 4.2, tint[2] * 4.2], at);
}

function column(batch: Batch): Collider {
  const { x, z } = islandColumn;
  const base = GRASS + 1.6, middle = base + 1.8, top = base + 3.6;
  for (const dx of [-0.29, 0.29]) for (const dz of [-0.29, 0.29]) {
    painted(batch, box(0.055, 1.64, 0.055, [x + dx, base - 0.82, z + dz]), 0.065);
  }
  batch.add("contact", contact(1.05, 1.05, [x, GRASS + 0.025, z]));
  const blue: [number, number, number] = [0.025, 0.095, 0.36];
  painted(batch, box(0.75, 3.6, 0.75, [x, middle, z]), blue);
  painted(batch, box(0.75, 0.75, 0.75, [x, top + 0.575, z]), blue);
  painted(batch, box(0.16, 0.22, 0.16, [x, top + 0.1, z]), 0.08);

  const letters = "SUNDAY RADIO";
  const pixel = 0.046;
  for (let side = 0; side < 4; side++) {
    const face = matrix([x, middle, z], side * Math.PI / 2);
    for (const [i, letter] of [...letters].entries()) {
      glyphs[letter]?.forEach((row, v) => {
        [...row].forEach((on, u) => {
          if (on === "1") {
            const y = (letters.length / 2 - i - 0.5) * 0.275 + (2 - v) * pixel;
            painted(batch, new PlaneGeometry(pixel, pixel).translate((u - 2) * pixel, y, 0.377), 1.15, face);
          }
        });
      });
    }
  }
  const height = top + 0.95 - GRASS;
  return { center: [x, GRASS + height / 2, z], half: [0.375, height / 2, 0.375] };
}

function masts(batch: Batch): Collider[] {
  const base = GRASS + 0.02, top = base + 15;
  const colliders: Collider[] = [];
  for (const { x, z } of islandMasts) {
    batch.add("contact", contact(0.95, 0.95, [x, base + 0.01, z]));
    batch.add("concrete", cylinder(0.28, 0.24, 0.24, 10, [x, base - 0.035, z]), 1.2);
    painted(batch, cylinder(0.1, 0.047, 15, 10, [x, base, z]), 0.5);
    painted(batch, lathe([[0.19, -0.05], [0.25, -0.05], [0.25, 0.02], [0.19, 0.02], [0.19, -0.05]], 12),
      0.32, matrix([x, top - 0.16, z]));
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3, dx = Math.sin(angle), dz = Math.cos(angle);
      painted(batch, bar([x, top - 0.16, z], [x + dx * 0.32, top - 0.16, z + dz * 0.32], 0.045), 0.32);
      const head = matrix([x + dx * 0.32, top - 0.12, z + dz * 0.32], angle, 0.45);
      painted(batch, bevelBox(0.21, 0.135, 0.105), 0.22, head);
      painted(batch, box(0.17, 0.10, 0.012, [0, 0, 0.052]), 0.88, head);
    }
    colliders.push({ center: [x, base + 7.5, z], half: [0.1, 7.5, 0.1] });
  }

  const { x, z } = islandMasts[0];
  const cabinetX = x + 0.96;
  batch.add("contact", contact(1.3, 0.72, [cabinetX, base + 0.01, z]));
  batch.add("concrete", box(0.42, 0.14, 0.32, [cabinetX, base + 0.05, z]));
  painted(batch, bevelBox(0.36, 0.52, 0.27, [cabinetX, base + 0.37, z]), 0.48);
  painted(batch, box(0.035, 0.065, 0.018, [cabinetX + 0.11, base + 0.37, z + 0.14]), 0.12);
  for (const dx of [-0.42, 0.42]) {
    painted(batch, cylinder(0.055, 0.051, 0.48, 8, [cabinetX + dx, base - 0.02, z]), 1.1);
  }
  return colliders;
}

function frangipani(batch: Batch, ctx: Context): void {
  const { x, z } = islandFrangipani;
  const at = matrix([x, GRASS + 0.025, z]);
  batch.add("soil", cylinder(0.8, 0.75, 0.065, 24, [x, GRASS - 0.03, z]));
  batch.add("contact", contact(0.83, 0.83, [x, GRASS + 0.035, z]));
  const bark: [number, number, number] = [0.82, 0.86, 0.88];
  batch.add("concrete", tube([[0, -0.07, 0], [-0.08, 0.58, 0.04], [0.04, 1.32, 0]], 0.22, 6, 8, 0.7), bark, at);
  for (const [dx, dz, height] of [[0.83, 0.1, 2.37], [-0.65, 0.62, 2.46], [-0.57, -0.59, 2.6], [0.43, -0.75, 2.51], [0.32, 0.73, 2.28]]) {
    batch.add("concrete", tube([[0.01, 1.04, 0], [dx * 0.45, 1.9, dz * 0.45], [dx, height, dz]], 0.136, 5, 7, 0.26), bark, at);
  }
  // Reuse the rain tree's cut-out cards, compressed into a low umbrella.
  const donor = createRainTree(ctx, true).object.children.find((child) => child.name === "leaves") as Mesh;
  batch.add("leaves", donor.geometry.scale(0.17, 0.23, 0.17).translate(0, 0.91, 0), 1.1, at);
}

function bollards(batch: Batch): void {
  const rand = random(26);
  const radius = island.wall - 0.55;
  const bands = [-0.04, 0.135, 0.27, 0.405, 0.54];
  const count = Math.round(Math.PI * radius / islandBollards.spacing);
  for (let i = 0; i <= count; i++) {
    if (islandBollards.missing.includes(i)) continue;
    const angle = islandBollards.start + i * Math.PI / count;
    const x = Math.sin(angle) * radius, z = -Math.cos(angle) * radius;
    const post = matrix([x, GRASS + rand(-0.018, 0.005), z], angle, rand(-0.045, 0.045), rand(-0.045, 0.045), rand(0.95, 1.05));
    bands.slice(1).forEach((top, k) => batch.add("concrete", lathe([[0.085, bands[k]], [0.085, top]], 10), k % 2 ? 1.85 : 0.055, post));
    batch.add("concrete", lathe([[0.085, 0.54], [0.078, 0.572], [0.058, 0.604], [0.03, 0.616], [0, 0.62]], 10), [2.25, 1.6, 0.065], post);
    batch.add("contact", contact(0.56, 0.56, [x, GRASS - 0.01, z]));
  }
}

/** The island as it stands in 2026. It fills the caller's batch, so it costs one extra draw call (the leaves). */
export function addToday(batch: Batch, ctx: Context): Collider[] {
  frangipani(batch, ctx);
  bollards(batch);
  return [column(batch), ...masts(batch)];
}
