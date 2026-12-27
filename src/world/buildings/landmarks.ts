import { Matrix4 } from "three/webgpu";
import type { Collider } from "../../core/types.ts";
import { bar, contact, matrix, quad, random, tube } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import { facade } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";

export const PHOTO_CAMERA = { eye: [-7, 1.6, -15], target: [-17.4, 9.3, 34], verticalFov: 38.5 } as const;
const DEG = Math.PI / 180;

// Envelopes include the furthest ledges, plinths and roofs. All clear the
// street apron and the triangulated road, footpath, kerb and OSM footprints.
export const LANDMARKS = {
  arcade: { x: -48.74, z: 88.39, yaw: 203.02 * DEG, width: 11, depth: 5, height: 7.15 },
  tower: { x: -34.91, z: 95.02, yaw: 105.77 * DEG, width: 7.5, depth: 6, height: 23.66 },
  glass: { x: -48.07, z: 63.96, yaw: 227.52 * DEG, width: 11, depth: 3.8, height: 11.56 },
  canopy: { x: -53.77, z: 44.90, yaw: 142.02 * DEG, width: 11, depth: 7, height: 4.76 },
};
type Landmark = keyof typeof LANDMARKS;

export function buildLandmark(batch: GeometryBatch, name: Landmark): Collider[] {
  const { x, z, yaw, width, depth, height } = LANDMARKS[name];
  const place = matrix([x, 0, z], yaw);
  const { add, face, solid } = facade(batch, place);
  const collider = ([u, y, v]: Point3, half: Point3): Collider => ({
    center: [x + Math.cos(yaw) * u + Math.sin(yaw) * v, y, z - Math.sin(yaw) * u + Math.cos(yaw) * v],
    half,
    yaw,
  });
  add("contact", contact(width + 0.4, depth + 0.4, [0, -0.025, 0]));

  if (name === "arcade") {
    const cream: Point3 = [0.95, 0.89, 0.79];
    solid("wallWhite", 10.48, 6.55, 3.6, [0, 3.28, -0.56], cream);
    solid("wallGrey", 10.46, 2.65, 0.035, [0, 1.39, 1.26], 0.46);
    for (const y of [0.22, 3.20, 6.79, 7.09]) {
      solid("trimRed", 11, 0.12, 5, [0, y, 0], y === 0.22 ? 0.70 : 0.92);
    }
    solid("wallWhite", 10.86, 0.20, 4.92, [0, 6.94, 0], cream);
    solid("concrete", 10.8, 0.17, 4.89, [0, 3.32, 0], 0.91);
    for (let i = 0; i < 5; i++) {
      const u = -4.16 + i * 2.08;
      face("shutter", u - 0.89, u + 0.89, 0.31, 2.57, 1.284, i % 2 ? 0.8 : 0.66);
      solid("trimRed", 1.9, 0.38, 0.11, [u, 2.81, 1.35], 0.8);
      face("window", u - 0.78, u + 0.78, 4.0, 5.91, 1.255, 0.7);
      solid("wallWhite", 0.25, 2.69, 0.37, [u - 1.04, 1.62, 2.21], cream);
      solid("wallWhite", 0.24, 3.32, 0.34, [u - 1.04, 4.99, 2.23], cream);
      // Curved soffit and the flat plaster above each arch.
      const arch = (k: number): Point3 => [u + 0.94 * Math.cos(k * Math.PI / 10), 5.52 + 0.83 * Math.sin(k * Math.PI / 10), 2.40];
      for (let k = 0; k < 10; k++) {
        const a = arch(k + 1), b = arch(k);
        add("wallWhite", quad(a, b, [b[0], 6.73, 2.40], [a[0], 6.73, 2.40]), cream);
        add("wallGrey", quad(b, a, [a[0], a[1], 1.93], [b[0], b[1], 1.93]), 0.79);
      }
      for (let k = -3; k <= 3; k++) {
        solid("metalDark", 0.034, 0.58, 0.052, [u + k * 0.235, 3.68, 2.11], 0.84);
      }
      solid("trimRed", 1.95, 0.08, 0.10, [u, 4.0, 2.11], 0.92);
    }
    solid("wallWhite", 0.28, 6.49, 0.37, [5.2, 3.49, 2.21], cream);
    return [
      collider([0, 3.275, -0.56], [5.24, 3.275, 1.8]),
      ...Array.from({ length: 6 }, (_, i) => collider([-5.2 + i * 2.08, 1.65, 2.21], [0.15, 1.65, 0.185])),
    ];
  }

  if (name === "tower") {
    const rand = random(916);
    const step = 2.56;
    // Lift core, dark open bays, small lengths of infill and exposed formwork.
    solid("concrete", 2.43, height - 0.35, 2.58, [0.14, (height - 0.35) / 2, -0.48], 0.57);
    for (let floor = 0; floor < 9; floor++) {
      const y = floor * step;
      const tone = rand(0.47, 0.81);
      solid("concrete", 7.38, 0.22, 5.88, [0, y + 0.11, 0], tone);
      for (const u of [-3.3, 0, 3.3]) for (const v of [-2.61, 2.61]) {
        solid("concrete", 0.48, step, 0.5, [u, y + step / 2, v], tone * rand(0.85, 1.19));
      }
      for (const v of [-2.68, 2.68]) solid("concrete", 7.15, 0.32, 0.38, [0, y + step - 0.11, v], tone);
      for (const u of [-3.36, 3.36]) {
        solid("concrete", 0.38, 0.32, 5.74, [u, y + step - 0.11, 0], tone);
        solid("concrete", 0.45, step, 0.52, [u, y + step / 2, -0.18], tone * 0.86);
      }
      if (floor !== 5 && floor !== 8) {
        const u = floor % 3 === 0 ? -1.78 : 1.81;
        const h = floor % 3 === 2 ? 1.71 : 0.85;
        solid("wallGrey", 2.77, h, 0.18, [u, y + 0.22 + h / 2, 2.45], [0.43, 0.38, 0.32]);
        const sideInfill = floor % 2 ? 0.64 : 1.7;
        solid("concrete", 0.22, sideInfill, 2.39, [-3.1, y + 0.22 + sideInfill / 2, -1.32], tone * 0.82);
      }
    }
    solid("concrete", 7.48, 0.24, 6, [0, 23.15, 0], 0.72);
    for (const u of [-3.28, 0, 3.28]) for (const v of [-2.59, 2.59]) {
      add("metalDark", bar([u, 23.25, v], [u + rand(-0.14, 0.14), rand(23.48, height), v], 0.042), 0.66);
    }
    return [collider([0, height / 2, 0], [width / 2, height / 2, depth / 2])];
  }

  if (name === "glass") {
    const glassPlace = place.clone().multiply(new Matrix4().makeScale(width / 10, 1, depth / 6));
    const { face, solid } = facade(batch, glassPlace);
    const returns = [-1, 1].map(side => facade(batch,
      matrix([side * 4.91, 0, 0], side * Math.PI / 2).premultiply(glassPlace)));
    const storeys = [0.19, 3.18, 5.83, 8.48, 11.12];
    const rand = random(490);
    const brown: Point3 = [0.74, 0.64, 0.55];
    solid("wallGrey", 9.56, 11.22, 5.15, [0, 5.61, -0.30], brown);
    solid("wallGrey", 10, 0.53, 6, [0, 11.295, 0], brown);
    solid("concrete", 9.85, 0.22, 5.9, [0, 0.11, 0], 0.79);
    for (let i = 0; i < 4; i++) {
      const y = storeys[i], top = storeys[i + 1];
      solid("wallGrey", 9.84, 0.26, 0.27, [0, top - 0.10, 2.68], brown);
      for (let j = 0; j < 8; j++) {
        const a = -4.65 + j * 1.16, b = a + 1.16;
        face("window", a, b, y + 0.08, top - 0.15, 2.52, [rand(0.66, 0.87), rand(0.82, 1.04), rand(1.06, 1.35)]);
        solid("metalDark", 0.053, top - y - 0.11, 0.11, [a, (y + top) / 2, 2.58], 1.15);
        if ((j + i * 3) % 7 < 2) {
          face("wallGrey", a + 0.09, a + 0.16, y + 0.12, top - 0.23, 2.535, [0.64, 0.69, 0.67]);
        }
      }
      for (const u of [-4.78, 4.78]) solid("wallGrey", 0.28, top - y, 0.55, [u, (top + y) / 2, 2.66], brown);
      for (const side of returns) {
        side.face("window", -2.45, 2.45, y + 0.18, top - 0.22, 0, [0.70, 0.87, 1.10]);
        side.solid("wallGrey", 5.6, 0.26, 0.16, [0, top - 0.10, -0.01], brown);
        for (const u of [-2.45, -1.225, 0, 1.225, 2.45]) {
          side.solid("metalDark", 0.06, top - y - 0.36, 0.04, [u, (y + top) / 2, 0.025]);
        }
      }
    }
    return [collider([0, height / 2, 0], [width / 2, height / 2, depth / 2])];
  }

  solid("concrete", 10.84, 0.115, 6.84, [0, 0.0575, 0], 0.9);
  solid("metalDark", 10.82, 0.25, 6.83, [0, 4.34, 0], 0.82);
  solid("metalBlue", 11, 0.34, 7, [0, 4.55, 0], [0.87, 0.93, 1.08]);
  for (const v of [-3.49, 3.49]) solid("metalYellow", 11, 0.112, 0.02, [0, 4.41, v]);
  for (const u of [-5.49, 5.49]) solid("metalYellow", 0.02, 0.112, 6.96, [u, 4.41, 0]);
  solid("wallGrey", 10.81, 0.04, 6.79, [0, 4.74, 0], 0.89);
  const colliders: Collider[] = [];
  for (const u of [-3.25, 3.25]) {
    for (const v of [-0.87, 0.87]) {
      solid("wallWhite", 0.34, 4.1, 0.34, [u, 2.16, v], [0.90, 0.89, 0.86]);
      solid("metalBlue", 0.39, 0.62, 0.39, [u, 0.44, v], 0.68);
      colliders.push(collider([u, 2.15, v], [0.19, 2.04, 0.19]));
    }
    const pump = u * 0.67;
    solid("concrete", 1.44, 0.13, 1.05, [pump, 0.17, 0], 1.18);
    solid("wallWhite", 0.76, 1.28, 0.53, [pump, 0.88, 0], [1.01, 0.99, 0.87]);
    solid("metalBlue", 0.79, 0.35, 0.56, [pump, 0.42, 0], 0.95);
    solid("metalYellow", 0.79, 0.09, 0.56, [pump, 1.48, 0], 1.07);
    solid("metalDark", 0.56, 0.34, 0.56, [pump, 1.19, 0], 0.85);
    face("glass", pump - 0.19, pump + 0.19, 1.16, 1.30, 0.283, 1.2);
    add("metalDark", tube([[pump + 0.39, 0.96, 0.03], [pump + 0.54, 0.51, 0.13], [pump + 0.53, 0.38, 0.29],
      [pump + 0.41, 0.93, 0.28]], 0.023, 8, 5), 0.7);
    colliders.push(collider([pump, 0.82, 0], [0.40, 0.70, 0.28]));
  }
  colliders.push(collider([0, 4.5, 0], [5.5, 0.26, 3.5]));
  return colliders;
}
