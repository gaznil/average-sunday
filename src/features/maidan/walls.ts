// Compound walls, ropes, barriers, lamps, gate and the houses behind the walls, all in the one plaster material.
import { PlaneGeometry, type Material, type Matrix4, type MeshStandardNodeMaterial } from "three/webgpu";
import { diffuseColor, vec3 } from "three/tsl";
import type { Context } from "../../core/types.ts";
import { GATE, TREE } from "../../world/maidan/area.ts";
import { crown } from "../../world/street/greenery.ts";
import { bar, Batch, box, cylinder, matrix, paint, random, type Point3, type Tint } from "../../world/street/kit.ts";
import { lit, type Node } from "./air.ts";
import type { Glow } from "./glow.ts";
import { createStalls, dressGate } from "./stalls.ts";
import { beside, FLOODLIGHTS, RING, SHADE, SHELLS, SHELTERS, WALLS, type Shell } from "./place.ts";

// Places and sizes are numbers in place.ts. All geometry goes into the shared wallWhite and leaves batches.
const srgb = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = (h: number): Tint => [srgb(((h >> 16) & 255) / 255), srgb(((h >> 8) & 255) / 255), srgb((h & 255) / 255)];

const coping: Tint = [0.5, 0.47, 0.42], dark: Tint = [0.04, 0.045, 0.05], yellow: Tint = [1.7, 0.92, 0.05];
const lateriteTint = hex(0x894b37), policeTint = hex(0x919fa0), steelTint = hex(0x484745);

/** Pillars every few metres, a plinth, and a cap that throws a line of shade. */
function wall(b: Batch, a: Point3, c: Point3, height: number, tint: Tint, cap: Tint, pierHeight = height + 0.2, pierEvery = 3.6) {
  const long = Math.hypot(c[0] - a[0], c[2] - a[2]), yaw = Math.atan2(a[2] - c[2], c[0] - a[0]), m = matrix([(a[0] + c[0]) / 2, -0.03, (a[2] + c[2]) / 2], yaw);
  b.add("wallWhite", paint(box(long, height, 0.2, [0, height / 2, 0]), (_, y) => y < 0.1 ? 0.45 : 1), tint, m);
  b.add("wallWhite", box(long, 0.09, 0.32, [0, height + 0.04, 0]), cap, m);
  const bays = Math.max(1, Math.round(long / pierEvery));
  for (let k = 0; k <= bays; k++) {
    const px = -long / 2 + (long * k) / bays;
    b.add("wallWhite", box(0.36, pierHeight, 0.36, [px, pierHeight / 2, 0]), tint, m);
    b.add("wallWhite", box(0.46, 0.09, 0.46, [px, pierHeight + 0.04, 0]), cap, m);
  }
}

function windows(b: Batch, w: number, d: number, h: number, m: Matrix4, face: number, litWindow: Material, rand: ReturnType<typeof random>, startFloor = 0) {
  const storeys = Math.max(1, Math.round(h / 3.4)), high = h / storeys;
  for (let s = startFloor; s < storeys; s++) {
    b.add("wallWhite", box(w - 0.6, 0.09, 0.62, [0, s * high + 2.55, face * (d / 2 + 0.3)]), 0.62, m);
    const bays = Math.max(1, Math.round(w / 3.4));
    for (let k = 0; k < bays; k++) {
      const X = -w / 2 + (w * (k + 0.5)) / bays, on = rand() < 0.36;
      b.add("wallWhite", pane(1.52, 1.52, X, s * high + 1.7, face, d / 2 + 0.02), 0.62, m);
      for (const half of [-0.34, 0.34]) b.add(on ? litWindow : "wallWhite", pane(0.6, 1.3, X + half, s * high + 1.7, face, d / 2 + 0.04), [0.07, 0.09, 0.1], m);
    }
  }
}

function shell(b: Batch, { at: [x, z], w, d, h, yaw, tint, kind }: Shell, litWindow: Material, rand: ReturnType<typeof random>) {
  const m = matrix([x, 0, z], yaw);
  const cos = Math.cos(yaw), sin = Math.sin(yaw), face = (z < -120 ? cos : yaw < -1 ? sin : -cos) >= 0 ? 1 : -1;

  if (kind === "shops") {
    // Stained grey 2-storey (east) + narrow 4-storey white (west)
    const mEast = matrix([x + 6 * cos, 0, z - 6 * sin], yaw);
    b.add("wallWhite", box(17.5, 7.2, d, [0, 3.6, 0]), hex(0x928c81), mEast);
    b.add("wallWhite", box(18, 0.18, d + 0.5, [0, 7.25, 0]), 0.45, mEast);
    windows(b, 17.5, d, 7.2, mEast, 1, litWindow, rand, 1);
    b.add("wallWhite", box(8.2, 0.9, 0.14, [-4.2, 3.1, d / 2 + 0.08]), hex(0xb5332a), mEast);
    b.add("wallWhite", box(8.2, 0.9, 0.14, [4.4, 3.1, d / 2 + 0.08]), hex(0x25578b), mEast);

    const mWest = matrix([x - 9 * cos, 0, z + 9 * sin], yaw);
    b.add("wallWhite", box(11.5, 13.4, d, [0, 6.7, 0]), [0.86, 0.85, 0.82], mWest);
    b.add("wallWhite", box(12, 0.2, d + 0.5, [0, 13.45, 0]), 0.5, mWest);
    windows(b, 11.5, d, 13.4, mWest, 1, litWindow, rand, 1);
    b.add("wallWhite", box(5.4, 0.85, 0.14, [-2.8, 3.1, d / 2 + 0.08]), hex(0xd9a630), mWest);
    b.add("wallWhite", box(5.4, 0.85, 0.14, [2.8, 3.1, d / 2 + 0.08]), hex(0xb5332a), mWest);
    return;
  }

  if (kind === "blue") {
    // Red #813C32 base + faded blue #7198AD upper verandah
    b.add("wallWhite", box(w, 3.4, d, [0, 1.7, 0]), hex(0x813c32), m);
    b.add("wallWhite", box(w + 0.4, 3.8, d + 0.4, [0, 5.3, 0]), tint, m);
    b.add("wallWhite", box(w + 0.8, 0.22, d + 0.8, [0, 7.25, 0]), hex(0x626363), m);
    windows(b, w, d, h, m, 1, litWindow, rand, 1);
    return;
  }

  if (kind === "medical") {
    // Grey #626464 upper over dark charcoal #484B49 ground shops
    b.add("wallWhite", box(w, 3.5, d, [0, 1.75, 0]), hex(0x484b49), m);
    b.add("wallWhite", box(w, 3.7, d, [0, 5.35, 0]), hex(0x626464), m);
    b.add("wallWhite", box(w + 0.5, 0.18, d + 0.5, [0, 7.25, 0]), 0.42, m);
    windows(b, w, d, h, m, 1, litWindow, rand, 1);
    b.add("wallWhite", box(7.5, 0.9, 0.14, [-7, 3.1, d / 2 + 0.08]), hex(0x1f5c8f), m);
    b.add("wallWhite", box(7.0, 0.9, 0.14, [0.5, 3.1, d / 2 + 0.08]), [0.85, 0.85, 0.82], m);
    b.add("wallWhite", box(6.8, 0.9, 0.14, [7.6, 3.1, d / 2 + 0.08]), [0.06, 0.06, 0.07], m);
    return;
  }

  if (kind === "traffic") {
    trafficStation(b, m, w, d, h, tint, litWindow, rand);
    return;
  }

  // Base volume
  b.add("wallWhite", box(w, h, d, [0, h / 2, 0]), tint, m);
  b.add("wallWhite", box(w + 0.7, 0.16, d + 0.7, [0, h, 0]), 0.5, m);
  b.add("wallWhite", box(w, 0.7, 0.14, [0, h + 0.4, d / 2 - 0.1]), tint, m);
  b.add("wallWhite", box(w, 0.7, 0.14, [0, h + 0.4, -d / 2 + 0.1]), tint, m);

  if (kind === "tower") {
    // Rooftop inset block + blue bank & printing fascia bands
    b.add("wallWhite", box(14, 3.2, 12, [0, h + 1.6, -2]), tint, m);
    b.add("wallWhite", box(14.5, 0.18, 12.5, [0, h + 3.25, -2]), 0.48, m);
    b.add("wallWhite", box(w - 2, 1.05, 0.18, [0, 3.4, d / 2 + 0.1]), hex(0x1a4e8a), m);
    b.add("wallWhite", box(16, 0.9, 0.18, [-6, 6.7, d / 2 + 0.1]), hex(0x215c9e), m);
  } else if (kind === "school") {
    // Curved/stepped dark roof ridge
    b.add("wallWhite", box(w - 2.5, 0.9, d - 2, [0, h + 0.5, 0]), hex(0x3a3d3e), m);
    b.add("wallWhite", box(w - 7, 0.7, d - 4, [0, h + 1.2, 0]), hex(0x323536), m);
  } else if (kind === "slate") {
    // Raised light square at north end
    b.add("wallWhite", box(7, 1.1, 7, [0, h + 0.55, -d / 2 + 6]), [0.76, 0.75, 0.7], m);
  } else if (kind === "lab") {
    // Red hip roof #A95C50
    const hip = hex(0xa95c50);
    b.add("wallWhite", box(w + 0.8, 0.8, d + 0.8, [0, h + 0.4, 0]), hip, m);
    b.add("wallWhite", box(w - 5, 0.8, d - 5, [0, h + 1.2, 0]), hip, m);
    b.add("wallWhite", box(w - 12, 0.6, d - 12, [0, h + 1.9, 0]), hip, m);
  }

  if (kind === "school") windows(b, w, d, h, m, face, litWindow, rand, 1);
  else windows(b, w, d, h, m, face, litWindow, rand);
  if (kind === "slate") windows(b, w, d, h, m, -face, litWindow, rand);
}
const pane = (w: number, h: number, x: number, y: number, face: number, z: number) => new PlaneGeometry(w, h).rotateY(face > 0 ? 0 : Math.PI).translate(x, y, face * z);

export function createWalls({ look }: Context, glows: Glow[]) {
  const b = new Batch(), leaves = new Batch(), rand = random(88);
  const wallBase = look.surface("wallWhite") as MeshStandardNodeMaterial;
  const litEmissive = wallBase.clone() as MeshStandardNodeMaterial;
  litEmissive.name = "Maidan lit fixtures";
  litEmissive.emissiveNode = ((wallBase.emissiveNode ?? vec3(0)) as Node).add((diffuseColor as Node).rgb.mul(lit).mul(6.5));
  const litWindow = wallBase.clone() as MeshStandardNodeMaterial;
  litWindow.name = "Maidan lit windows";
  litWindow.emissiveNode = ((wallBase.emissiveNode ?? vec3(0)) as Node).add(vec3(3.2, 2.1, 1.0).mul(lit));
  for (const { points, height, kind } of WALLS) for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], long = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(az - bz, bx - ax), m = matrix([(ax + bx) / 2, 0, (az + bz) / 2], yaw);
    if (kind === "wall" || kind === "police") {
      const laterite = kind === "police" && Math.max(ax, bx) > -265;
      if (laterite) wall(b, [ax, 0, az], [bx, 0, bz], 1.05, lateriteTint, coping, 1.5, 5);
      else wall(b, [ax, 0, az], [bx, 0, bz], height, kind === "police" ? policeTint : [0.8, 0.79, 0.74], kind === "police" ? coping : 0.46);
    } else if (kind === "barrier") {
      const bays = Math.max(1, Math.round(long / 1.9)), w = long / bays;
      for (let k = 0; k < bays; k++) {
        const X = -long / 2 + w * (k + 0.5);
        for (const s of [-1, 1]) { b.add("wallWhite", box(0.06, height, 0.06, [X + s * (w / 2 - 0.12), height / 2, 0]), yellow, m); b.add("wallWhite", box(0.07, 0.05, 0.7, [X + s * (w / 2 - 0.12), 0.05, 0]), dark, m); }
        b.add("wallWhite", box(w - 0.18, 0.42, 0.04, [X, height - 0.24, 0]), k % 2 ? [0.9, 0.86, 0.72] : yellow, m);
        b.add("wallWhite", box(w - 0.18, 0.07, 0.045, [X, height - 0.6, 0]), [0.85, 0.03, 0.02], m);
      }
    } else {
      // The outline of the earth: a plain low bank of laterite.
      b.add("wallWhite", box(long + 0.3, height, 0.34, [0, height / 2, 0]), [0.52, 0.27, 0.17], m);
      b.add("wallWhite", box(long + 0.36, 0.08, 0.46, [0, height + 0.02, 0]), [0.36, 0.2, 0.14], m);
    }
  }
  // Rope round the trunk, on bamboo posts.
  for (let i = 0; i < 24; i++) {
    const p = (k: number): [number, number] => { const a = (k / 24) * 2 * Math.PI; return [TREE.x + Math.sin(a) * RING, TREE.z + Math.cos(a) * RING]; };
    rope(b, p(i), p(i + 1), 1, 2.4, 0.2);
  }
  for (const s of SHELLS) shell(b, s, litWindow, rand);
  schoolGateway(b);
  schoolClassroom(b, litWindow);
  trafficGate(b);
  turfGate(b);
  shelters(b);
  turf(b, glows, litEmissive);
  floodlights(b, glows, litEmissive);
  gate(b, glows, litEmissive); dressGate(b, glows, litEmissive); createStalls(b, glows, litEmissive);

  // Fuller arching rain tree crowns behind the walls.
  const leaf = crown(random(9), 50, 5.2, 3.0, 0, 4.0);
  for (const [x, z, scale] of SHADE) {
    const m = matrix([x, 0, z], rand(0, 6.28), 0, 0, scale);
    b.add("wallWhite", cylinder(0.38, 0.24, 5.6, 5, [0, -0.05, 0], true), [0.15, 0.11, 0.08], m);
    for (const [bx, bz] of [[-2.6, -1.0], [2.6, 1.0], [-0.8, 2.5]]) b.add("wallWhite", bar([0, 2.5, 0], [bx, 6.4, bz], 0.28), 0.12, m);
    leaves.add("leaves", leaf.clone(), [rand(0.6, 1), rand(0.7, 1), 0.57], matrix([x, 6.6 * scale, z], rand(0, 6.28), 0, 0, scale));
    if (scale >= 1.15) {
      leaves.add("leaves", leaf.clone(), [rand(0.65, 0.95), rand(0.72, 0.98), 0.55], matrix([x + rand(-2.2, 2.2), 6.2 * scale, z + rand(-2.2, 2.2)], rand(0, 6.28), 0, 0, scale * 0.82));
    }
  }
  return { walls: b.build(look), trees: leaves.build(look) };
}

function schoolGateway(b: Batch) {
  const m = matrix([-272, 0, -128], 0);
  const redPier = hex(0x8e3e30), cream = hex(0xdfd7c4), tile = hex(0x9b422e), gold = hex(0xd29a3b);
  for (const sx of [-3.0, 3.0]) {
    b.add("wallWhite", box(0.75, 2.6, 0.75, [sx, 1.3, 0]), redPier, m);
    b.add("wallWhite", box(0.55, 0.9, 0.8, [sx, 1.6, 0]), gold, m);
  }
  b.add("wallWhite", box(7.0, 0.65, 0.85, [0, 2.85, 0]), cream, m);
  b.add("wallWhite", box(4.8, 0.28, 0.9, [0, 2.85, 0]), gold, m);
  // Two tiers of Mangalore red roof tile
  b.add("wallWhite", box(7.6, 0.48, 2.3, [0, 3.4, 0]), tile, m);
  b.add("wallWhite", box(6.8, 0.25, 1.7, [0, 3.72, 0]), tile, m);
  b.add("wallWhite", box(5.4, 0.45, 1.5, [0, 4.05, 0]), tile, m);
  b.add("wallWhite", box(4.6, 0.25, 0.65, [0, 4.35, 0]), tile, m);
}

function windowUnit(b: Batch, x: number, y: number, z: number, yaw: number, m: Matrix4, litWindow: Material) {
  const wm = m.clone().multiply(matrix([x, y, z], yaw));
  b.add(litWindow, box(1.5, 1.25, 0.14, [0, 0, 0]), [0.12, 0.16, 0.19], wm);
  b.add("wallWhite", box(1.7, 0.1, 0.34, [0, -0.66, 0]), [0.76, 0.74, 0.69], wm);
  b.add("wallWhite", box(1.66, 0.08, 0.24, [0, 0.66, 0]), [0.76, 0.74, 0.69], wm);
  b.add("wallWhite", box(0.08, 1.25, 0.18, [0, 0, 0]), [0.42, 0.3, 0.18], wm);
}

function trafficGate(b: Batch) {
  for (const sx of [-277, -283]) {
    const pm = matrix([sx, 0, -111.0], 0);
    b.add("wallWhite", box(0.55, 2.2, 0.55, [0, 1.1, 0]), policeTint, pm);
    b.add("wallWhite", box(0.68, 0.12, 0.68, [0, 2.24, 0]), coping, pm);
    b.add("wallWhite", box(0.18, 0.95, 0.18, [0, 2.75, 0]), steelTint, pm);
  }
  const bm = matrix([-280, 0, -111.0], 0);
  b.add("wallWhite", box(6.4, 0.72, 0.18, [0, 3.35, 0]), [0.9, 0.89, 0.86], bm);
  b.add("wallWhite", box(6.1, 0.3, 0.22, [0, 3.51, 0]), hex(0xb52b25), bm);
  b.add("wallWhite", box(6.1, 0.3, 0.22, [0, 3.21, 0]), hex(0x172b54), bm);
}

function turfGate(b: Batch) {
  for (const sx of [-323, -327]) {
    const pm = matrix([sx, 0, -110.6], 0);
    b.add("wallWhite", box(0.42, 1.85, 0.42, [0, 0.92, 0]), policeTint, pm);
    b.add("wallWhite", box(0.52, 0.1, 0.52, [0, 1.88, 0]), coping, pm);
  }
}

function trafficStation(b: Batch, m: Matrix4, w: number, d: number, h: number, tint: Tint, litWindow: Material, rand: ReturnType<typeof random>) {
  const gf = 3.6, wood = hex(0x6b4426), cream = hex(0xdcd6c9), greyTile = hex(0xb4b1aa);
  // Upper floor + roof + pitched cap + Kerala Police red-over-navy fascia facing north (-Z)
  b.add("wallWhite", box(w, h - gf, d, [0, gf + (h - gf) / 2, 0]), tint, m);
  b.add("wallWhite", box(w + 0.7, 0.16, d + 0.7, [0, h, 0]), 0.5, m);
  b.add("wallWhite", box(w + 0.9, 0.55, d + 0.9, [0, h + 0.3, 0]), hex(0x919596), m);
  b.add("wallWhite", box(w - 1.5, 0.6, d - 2.2, [0, h + 0.85, 0]), hex(0x7c8082), m);
  b.add("wallWhite", box(6.8, 0.55, 0.14, [0, 3.75, -d / 2 - 0.1]), hex(0xb52b25), m);
  b.add("wallWhite", box(6.8, 0.55, 0.14, [0, 3.2, -d / 2 - 0.1]), hex(0x172b54), m);
  windows(b, w, d, h, m, -1, litWindow, rand, 1);
  windows(b, w, d, h, m, 1, litWindow, rand, 1);

  // Tiled ground floor + bright cream plaster inner lining so the interior reads clearly by day and evening
  const innerWall = hex(0xdcd6c8);
  for (let ix = 0; ix < 6; ix++) for (let iz = 0; iz < 6; iz++) {
    const tx = -w / 2 + 1.15 + ix * ((w - 0.4) / 6), tz = -d / 2 + 1.05 + iz * ((d - 0.4) / 6);
    b.add("wallWhite", box((w - 0.5) / 6, 0.06, (d - 0.5) / 6, [tx, 0.03, tz]), (ix + iz) % 2 ? cream : greyTile, m);
  }
  b.add("wallWhite", box(w - 0.6, 0.08, d - 0.6, [0, gf - 0.06, 0]), [1.1, 1.08, 1.02], m);
  b.add("wallWhite", box(w - 0.6, gf - 0.1, 0.06, [0, gf / 2, d / 2 - 0.31]), innerWall, m);
  b.add("wallWhite", box(0.06, gf - 0.1, d - 0.6, [-w / 2 + 0.31, gf / 2, 0]), innerWall, m);
  b.add("wallWhite", box(0.06, gf - 0.1, d - 0.6, [w / 2 - 0.31, gf / 2, 0]), innerWall, m);
  b.add("wallWhite", box(1.8, 0.06, 0.5, [0, gf - 0.12, 0]), [4.2, 3.8, 2.9], m);
  // Ground-floor perimeter walls (leaving 2.8 m open doorway at x = -1.4..1.4, z = -d/2)
  b.add("wallWhite", box(w, gf, 0.28, [0, gf / 2, d / 2 - 0.14]), tint, m);
  b.add("wallWhite", box(0.28, gf, d, [-w / 2 + 0.14, gf / 2, 0]), tint, m);
  b.add("wallWhite", box(0.28, gf, d, [w / 2 - 0.14, gf / 2, 0]), tint, m);
  b.add("wallWhite", box(5.1, gf, 0.28, [-3.95, gf / 2, -d / 2 + 0.14]), tint, m);
  b.add("wallWhite", box(5.1, gf, 0.28, [3.95, gf / 2, -d / 2 + 0.14]), tint, m);
  b.add("wallWhite", box(2.8, gf - 2.5, 0.28, [0, 2.5 + (gf - 2.5) / 2, -d / 2 + 0.14]), tint, m);
  for (const sx of [-3.95, 3.95]) windowUnit(b, sx, 1.55, -d / 2, 0, m, litWindow);
  for (const sz of [-2.4, 2.4]) {
    windowUnit(b, -w / 2, 1.55, sz, Math.PI / 2, m, litWindow);
    windowUnit(b, w / 2, 1.55, sz, Math.PI / 2, m, litWindow);
  }

  // Front porch steps & canopy
  b.add("wallWhite", box(4.2, 0.05, 1.6, [0, 0.025, -d / 2 - 0.8]), [0.72, 0.7, 0.66], m);
  b.add("wallWhite", box(4.4, 0.16, 1.8, [0, 2.85, -d / 2 - 0.9]), hex(0x919596), m);
  for (const px of [-1.95, 1.95]) b.add("wallWhite", box(0.14, 2.85, 0.14, [px, 1.425, -d / 2 - 1.65]), [0.85, 0.84, 0.8], m);

  // Interior furniture: reception counter, duty officer desk + chair, waiting bench, wall notice board
  b.add("wallWhite", box(3.4, 1.05, 0.72, [2.8, 0.525, -1.2]), wood, m);
  b.add("wallWhite", box(3.55, 0.08, 0.86, [2.8, 1.08, -1.2]), cream, m);
  b.add("wallWhite", box(2.0, 0.08, 1.0, [3.2, 0.76, 2.4]), wood, m);
  for (const lx of [2.3, 4.1]) for (const lz of [1.98, 2.82]) b.add("wallWhite", box(0.08, 0.74, 0.08, [lx, 0.37, lz]), steelTint, m);
  b.add("wallWhite", box(0.55, 0.45, 0.55, [3.2, 0.225, 3.3]), steelTint, m);
  b.add("wallWhite", box(0.55, 0.5, 0.08, [3.2, 0.7, 3.55]), wood, m);
  b.add("wallWhite", box(2.6, 0.08, 0.56, [-3.8, 0.46, -1.5]), wood, m);
  for (const bx of [-4.9, -2.7]) b.add("wallWhite", box(0.1, 0.44, 0.48, [bx, 0.22, -1.5]), steelTint, m);
  b.add("wallWhite", box(2.4, 1.2, 0.08, [-2.2, 1.75, d / 2 - 0.32]), wood, m);
  b.add("wallWhite", box(2.15, 0.98, 0.04, [-2.2, 1.75, d / 2 - 0.35]), hex(0xc9a875), m);
  for (const nx of [-2.85, -2.2, -1.55]) b.add("wallWhite", box(0.45, 0.58, 0.03, [nx, 1.78, d / 2 - 0.37]), [0.94, 0.93, 0.9], m);
}

function schoolClassroom(b: Batch, litWindow: Material) {
  const m = matrix([-273, 0, -162], 0);
  const wallTint = [0.84, 0.82, 0.76] as Tint, cream = hex(0xdfd8c8), greyTile = hex(0xb5b3ac);
  const wood = hex(0x6e4627), benchWood = hex(0x825530), tile = hex(0x9b422e), boardGreen = hex(0x214a32);
  const w = 22, d = 12, h = 4.2;

  // Tiled cream/grey floor across classroom (z = -6..6) and verandah (z = 6..9.5)
  for (let ix = 0; ix < 11; ix++) for (let iz = 0; iz < 8; iz++) {
    const tx = -w / 2 + 1.0 + ix * 2.0, tz = -d / 2 + 0.97 + iz * 1.94;
    b.add("wallWhite", box(1.96, 0.06, 1.9, [tx, 0.03, tz]), (ix + iz) % 2 ? cream : greyTile, m);
  }
  // Low verandah step at south approach
  b.add("wallWhite", box(4.6, 0.04, 0.9, [0, 0.02, 9.95]), greyTile, m);

  // Classroom walls (open 3.4 m doorway at x = -1.7..1.7, z = 6)
  b.add("wallWhite", box(w, h, 0.28, [0, h / 2, -d / 2]), wallTint, m);
  b.add("wallWhite", box(0.28, h, d, [-w / 2, h / 2, 0]), wallTint, m);
  b.add("wallWhite", box(0.28, h, d, [w / 2, h / 2, 0]), wallTint, m);
  b.add("wallWhite", box(9.3, h, 0.28, [-6.35, h / 2, d / 2]), wallTint, m);
  b.add("wallWhite", box(9.3, h, 0.28, [6.35, h / 2, d / 2]), wallTint, m);
  b.add("wallWhite", box(3.4, h - 2.6, 0.28, [0, 2.6 + (h - 2.6) / 2, d / 2]), wallTint, m);
  b.add("wallWhite", box(w + 0.6, 0.24, d + 0.6, [0, h + 0.12, 0]), hex(0x3a3d3e), m);

  // Windows with sills on south front & side walls
  for (const wx of [-8.2, -4.4, 4.4, 8.2]) windowUnit(b, wx, 1.7, d / 2, 0, m, litWindow);
  for (const wz of [-2.8, 2.8]) {
    windowUnit(b, -w / 2, 1.7, wz, Math.PI / 2, m, litWindow);
    windowUnit(b, w / 2, 1.7, wz, Math.PI / 2, m, litWindow);
  }

  // Verandah pillars, low parapet, and Mangalore-trimmed verandah roof
  for (const px of [-10.2, -6.0, -2.2, 2.2, 6.0, 10.2]) {
    b.add("wallWhite", box(0.32, 3.6, 0.32, [px, 1.8, 9.2]), wallTint, m);
    b.add("wallWhite", box(0.42, 0.1, 0.42, [px, 3.55, 9.2]), coping, m);
  }
  for (const rx of [-6.2, 6.2]) {
    b.add("wallWhite", box(8.0, 0.85, 0.22, [rx, 0.425, 9.2]), wallTint, m);
    b.add("wallWhite", box(8.0, 0.08, 0.3, [rx, 0.88, 9.2]), coping, m);
  }
  b.add("wallWhite", box(w + 0.6, 0.22, 4.0, [0, 3.65, 7.7]), cream, m);
  b.add("wallWhite", box(w + 0.8, 0.22, 0.45, [0, 3.72, 9.75]), tile, m);

  // Green blackboard with chalk lines on north wall (z = -5.75)
  b.add("wallWhite", box(5.4, 1.65, 0.08, [0, 1.9, -5.76]), wood, m);
  b.add("wallWhite", box(5.1, 1.4, 0.04, [0, 1.9, -5.71]), boardGreen, m);
  b.add("wallWhite", box(5.4, 0.08, 0.18, [0, 1.06, -5.68]), wood, m);
  for (const [cy, cw] of [[2.28, 3.6], [2.02, 2.8], [1.76, 3.2]] as const) {
    b.add("wallWhite", box(cw, 0.03, 0.02, [-2.1 + cw / 2, cy, -5.68]), [0.92, 0.92, 0.88], m);
  }

  // Teacher's desk + chair
  b.add("wallWhite", box(1.8, 0.07, 0.9, [-2.8, 0.76, -3.4]), wood, m);
  for (const lx of [-3.6, -2.0]) for (const lz of [-3.78, -3.02]) b.add("wallWhite", box(0.08, 0.74, 0.08, [lx, 0.37, lz]), steelTint, m);
  b.add("wallWhite", box(0.5, 0.45, 0.5, [-2.8, 0.225, -4.3]), steelTint, m);
  b.add("wallWhite", box(0.5, 0.45, 0.07, [-2.8, 0.68, -4.52]), wood, m);

  // 6 wooden student desks & benches in two rows (west & east of central aisle)
  for (const sx of [-5.5, 5.5]) for (const sz of [-1.2, 1.2, 3.6]) {
    b.add("wallWhite", box(2.4, 0.06, 0.6, [sx, 0.74, sz]), benchWood, m);
    for (const lx of [sx - 1.05, sx + 1.05]) b.add("wallWhite", box(0.07, 0.72, 0.52, [lx, 0.36, sz]), steelTint, m);
    b.add("wallWhite", box(2.4, 0.06, 0.36, [sx, 0.45, sz + 0.62]), wood, m);
    for (const lx of [sx - 1.05, sx + 1.05]) b.add("wallWhite", box(0.07, 0.43, 0.3, [lx, 0.215, sz + 0.62]), steelTint, m);
  }
}

function shelters(b: Batch) {
  const tan = hex(0xc49a55);
  for (const { at: [x, z], yaw } of SHELTERS) {
    const m = matrix([x, 0, z], yaw);
    for (const sx of [-2.2, 2.2]) for (const sz of [-0.65, 0.65]) {
      b.add("wallWhite", box(0.09, 3.5, 0.09, [sx, 1.75, sz]), dark, m);
    }
    // Bench + white box fascia with tan edge
    b.add("wallWhite", box(3.0, 0.08, 0.5, [0, 0.48, -0.25]), [0.42, 0.4, 0.36], m);
    for (const bx of [-1.2, 1.2]) b.add("wallWhite", box(0.08, 0.46, 0.42, [bx, 0.23, -0.25]), dark, m);
    b.add("wallWhite", box(5.0, 0.62, 1.85, [0, 3.32, 0]), [0.88, 0.87, 0.84], m);
    b.add("wallWhite", box(5.06, 0.12, 1.9, [0, 3.01, 0]), tan, m);
    b.add("wallWhite", box(5.06, 0.1, 1.9, [0, 3.63, 0]), tan, m);
  }
}

function turf(b: Batch, glows: Glow[], litEmissive: Material) {
  const m = matrix([-336, 0, -65], 0.105);
  const darkGreen = hex(0x38684d), lightGreen = hex(0x53834e);
  // Paved border + striped green turf
  b.add("wallWhite", box(49, 0.08, 65, [0, 0.04, 0]), [0.42, 0.41, 0.39], m);
  for (let i = 0; i < 10; i++) {
    b.add("wallWhite", box(44, 0.04, 6.0, [0, 0.09, -27 + i * 6.0]), i % 2 ? lightGreen : darkGreen, m);
  }
  // White pitch lines
  for (const sx of [-21.8, 21.8]) b.add("wallWhite", box(0.14, 0.02, 59.6, [sx, 0.115, 0]), 0.92, m);
  for (const sz of [-29.8, 0, 29.8]) b.add("wallWhite", box(43.6, 0.02, 0.14, [0, 0.115, sz]), 0.92, m);

  // 9 m tall black net cage: 20 perimeter posts + top perimeter truss + fine mesh lines
  const hw = 22.5, hd = 30.5, h = 9.0;
  for (let i = 0; i <= 6; i++) {
    const pz = -hd + (2 * hd * i) / 6;
    for (const sx of [-hw, hw]) {
      b.add("wallWhite", box(0.16, h, 0.16, [sx, h / 2, pz]), dark, m);
      b.add("wallWhite", box(0.08, 0.55, 0.08, [sx, h - 0.3, pz]), dark, m);
    }
  }
  for (let i = 1; i <= 3; i++) {
    const px = -hw + (2 * hw * i) / 4;
    for (const sz of [-hd, hd]) b.add("wallWhite", box(0.16, h, 0.16, [px, h / 2, sz]), dark, m);
  }
  for (const y of [h - 0.05, h - 0.65]) {
    for (const sx of [-hw, hw]) b.add("wallWhite", box(0.12, 0.1, 2 * hd, [sx, y, 0]), dark, m);
    for (const sz of [-hd, hd]) b.add("wallWhite", box(2 * hw, 0.1, 0.12, [0, y, sz]), dark, m);
  }
  // Fine dark mesh silhouette lines + overhead cables
  for (const y of [3.0, 6.0]) {
    for (const sx of [-hw, hw]) b.add("wallWhite", box(0.03, 0.03, 2 * hd, [sx, y, 0]), dark, m);
    for (const sz of [-hd, hd]) b.add("wallWhite", box(2 * hw, 0.03, 0.03, [0, y, sz]), dark, m);
  }
  for (const pz of [-20, -10, 0, 10, 20]) b.add("wallWhite", box(2 * hw, 0.03, 0.03, [0, h + 0.02, pz]), dark, m);

  // Small top floodlights on the cage corners/sides
  const cos = Math.cos(0.105), sin = Math.sin(0.105);
  for (const sx of [-hw, hw]) for (const pz of [-20, 0, 20]) {
    b.add("wallWhite", box(0.45, 0.25, 0.35, [sx, h + 0.22, pz]), dark, m);
    b.add(litEmissive, box(0.38, 0.18, 0.06, [sx - Math.sign(sx) * 0.12, h + 0.2, pz]), [0.85, 0.92, 1.0], m);
    glows.push({ at: [-336 + sx * cos + pz * sin, h + 0.22, -65 - sx * sin + pz * cos], size: 2.2, colour: [0.45, 0.56, 0.72], near: 3 });
  }

  // Adjacent short silver roof (-309, -66) 4x17 and narrow dark strip (-292, -41) 16x4
  b.add("wallWhite", box(4, 3.2, 17, [0, 1.6, 0]), [0.65, 0.68, 0.7], matrix([-309, 0, -66], 0.105));
  b.add("wallWhite", box(16, 3.0, 4, [0, 1.5, 0]), [0.12, 0.13, 0.14], matrix([-292, 0, -41], 0));
}

function floodlights(b: Batch, glows: Glow[], litEmissive: Material) {
  for (const [x, z, h, yaw] of FLOODLIGHTS) {
    const m = matrix([x, 0, z], yaw);
    b.add("wallWhite", cylinder(0.13, 0.07, h, 6, [0, 0, 0], true), dark, m);
    b.add("wallWhite", box(2.1, 0.1, 0.1, [0, h, 0]), dark, m);
    for (const dx of [-0.78, -0.26, 0.26, 0.78]) {
      b.add("wallWhite", box(0.38, 0.26, 0.14, [dx, h + 0.16, 0]), dark, m);
      b.add(litEmissive, box(0.32, 0.2, 0.04, [dx, h + 0.16, 0.08]), [0.88, 0.94, 1.0], m);
    }
    glows.push({ at: [x, h + 0.2, z], size: h > 10 ? 3.2 : 1.8, colour: [0.55, 0.62, 0.75], near: 4 });
  }
}

function rope(b: Batch, a: [number, number], c: [number, number], height: number, every = 3.1, ground = 0.05) {
  const long = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(long / every));
  const at = (t: number): [number, number] => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  for (let k = 0; k < n; k++) {
    const [x, z] = at(k / n), [u, w] = at((k + 1) / n), [mx, mz] = at((k + 0.5) / n);
    b.add("wallWhite", cylinder(0.045, 0.04, height + 0.12, 4, [x, ground - 0.1, z], true), [0.5, 0.36, 0.17]);
    for (const h of [height, height * 0.55]) {
      const sag = 0.09, y = ground + h;
      b.add("wallWhite", bar([x, y, z], [mx, y - sag, mz], 0.026), [0.72, 0.62, 0.42]);
      b.add("wallWhite", bar([mx, y - sag, mz], [u, y, w], 0.026), [0.72, 0.62, 0.42]);
    }
  }
}

/** Two square posts with a lamp on each, plus open dark iron leaves folded cleanly inside the Maidan. */
function gate(b: Batch, glows: Glow[], litEmissive: Material) {
  for (const s of [-1, 1]) {
    const [x, z] = beside(s * GATE.half), m: Matrix4 = matrix([x, 0, z], GATE.yaw);
    b.add("wallWhite", box(0.58, 2, 0.58, [0, 0.97, 0]), [0.58, 0.64, 0.64], m);
    b.add("wallWhite", box(0.72, 0.1, 0.72, [0, 2, 0]), 0.5, m);
    b.add(litEmissive, box(0.26, 0.3, 0.26, [0, 2.2, 0]), [1.0, 0.82, 0.55], m);
    glows.push({ at: [x, 2.2, z], size: 1.3, colour: [0.7, 0.43, 0.19] }, { at: [x, 0.09, z], size: 11, colour: [0.11, 0.068, 0.03], flat: true });

    // Swung-open iron gate leaf folded cleanly inside the Maidan (+Z), leaving the drive opening unobstructed
    const leafW = 3.1, hinge = matrix([x, 0, z], GATE.yaw).multiply(matrix([-s * 0.15, 0, 0.28], s * 1.43));
    const dir = -s;
    for (const ry of [0.22, 0.85, 1.45]) b.add("wallWhite", box(leafW, 0.045, 0.04, [(dir * leafW) / 2, ry, 0]), steelTint, hinge);
    for (const sx of [0, dir * leafW]) b.add("wallWhite", box(0.05, 1.55, 0.05, [sx, 0.8, 0]), steelTint, hinge);
    for (let k = 1; k <= 9; k++) {
      const bx = dir * ((leafW * k) / 10);
      b.add("wallWhite", box(0.024, 1.5, 0.024, [bx, 0.82, 0]), steelTint, hinge);
      b.add("wallWhite", box(0.036, 0.08, 0.036, [bx, 1.61, 0]), steelTint, hinge);
    }
  }
}
