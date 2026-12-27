import { PlaneGeometry, Vector3 } from "three/webgpu";
import type { Collider, Context } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, contact, matrix, tube, type Point3 } from "../../world/street/kit.ts";

const white: Point3 = [0.78, 0.75, 0.67];
const glass: Point3 = [0.046, 0.083, 0.091];
const dark: Point3 = [0.044, 0.039, 0.034];
const orange: Point3 = [0.69, 0.077, 0.021];
const blue: Point3 = [0.038, 0.16, 0.48];
const yellow: Point3 = [0.86, 0.57, 0.05];

export function buildPumps(ctx: Context, batch: Batch, material: Parameters<Batch["add"]>[0], shadows: Batch, colliders: Collider[]) {
  const signs = ctx.look.sign((g, w, h) => {
    const rows = [["Indian Oil", "#b63c16"], ["Bharat Petroleum", "#164596"], ["Indian Oil   |   Fuel", "#22292b"]];
    rows.forEach(([label, fill], i) => {
      const top = h * i / rows.length;
      g.fillStyle = fill;
      g.fillRect(0, top, w, h / rows.length);
      g.fillStyle = "#fff5de";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "700 43px Arial";
      g.fillText(label, w / 2, top + h / 6, w - 36);
    });
  }, 512, 192);

  function station(x: number, z: number, yaw: number, indian: boolean) {
    const base = matrix([x, 0, z], yaw);
    const fascia = indian ? orange : blue, trim = indian ? dark : yellow;
    const solid = (w: number, h: number, d: number, p: Point3, tint: Point3, rounded = false) =>
      batch.add(material, rounded ? bevelBox(w, h, d, p, 0.05) : box(w, h, d, p), tint, base);
    const shade = (w: number, d: number, p: Point3) => shadows.add("contact", contact(w, d, p), 1, base);
    const obstacle = (p: Point3, half: Point3) => {
      const at = new Vector3(...p).applyMatrix4(base);
      colliders.push({ center: at.toArray(), half, yaw });
    };
    const sign = (w: number, h: number, p: Point3, cell: number) => {
      const face = new PlaneGeometry(w, h).translate(...p), uv = face.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) + 2 - cell) / 3);
      batch.add(signs, face, 1, base);
    };
    for (const u of indian ? [0] : [-3.95, 3.95]) {
      const w = indian ? 17.2 : 7.35, d = indian ? 10.8 : 6.4, y = indian ? 4.92 : 4.55;
      solid(w, 0.47, d, [u, y, 0], fascia);
      solid(w + 0.07, 0.065, d + 0.07, [u, y + 0.23, 0], trim);
      solid(w, 0.13, d, [u, y - 0.245, 0], white);
      sign(indian ? 4.4 : 5.2, 0.46, [u, y - 0.005, d / 2 + 0.016], indian ? 0 : 1);
      obstacle([u, y, 0], [w / 2, 0.31, d / 2]);
      for (const panel of [-0.29 * w, 0.29 * w]) for (const v of [-d * 0.29, d * 0.29]) {
        solid(1.55, 0.037, 0.45, [u + panel, y - 0.32, v], [1, 0.94, 0.73]);
      }
    }
    if (indian) {
      // At the old building footprint the road mesh leaves a hole. Fill it at
      // grade once the joining lead opts that shell out of the world.
      solid(20.4, 0.052, 16, [-0.4, -0.027, -3.8], [0.21, 0.195, 0.18]);
      obstacle([-0.4, -0.026, -3.8], [10.2, 0.026, 8]);
    }
    // Two rows with clear aisles. Roof loads go down the columns between dispensers.
    for (const u of [-3.95, 3.95]) {
      solid(2.55, 0.115, 4.45, [u, 0.056, -0.12], [0.33, 0.30, 0.26], true);
      obstacle([u, 0.055, -0.12], [1.25, 0.055, 2.19]);
      shade(3.1, 4.9, [u, 0.012, -0.12]);
      const top = indian ? 4.61 : 4.24;
      solid(0.45, top, 0.45, [u, top / 2, -0.12], white);
      solid(0.49, 0.45, 0.49, [u, 0.33, -0.12], fascia);
      obstacle([u, top / 2, -0.12], [0.24, top / 2, 0.24]);
      for (const v of [-1.36, 1.23]) {
        solid(0.92, 1.45, 0.56, [u, 0.83, v], white, true);
        solid(0.95, 0.17, 0.59, [u, 1.52, v], fascia);
        solid(0.68, 0.27, 0.018, [u, 1.16, v + 0.286], glass);
        solid(0.09, 0.14, 0.018, [u - 0.23, 1.16, v + 0.299], [0.51, 0.62, 0.43]);
        batch.add(material, tube([[u + 0.44, 1.07, v], [u + 0.68, 0.54, v], [u + 0.53, 0.37, v + 0.19],
          [u + 0.43, 1.1, v + 0.2]], 0.022, 9, 5), dark, base);
        obstacle([u, 0.82, v], [0.47, 0.72, 0.29]);
        for (const side of [-0.91, 0.91]) {
          const gz = v + (v > 0 ? 0.42 : -0.42);
          for (let band = 0; band < 4; band++) solid(0.13, 0.15, 0.13, [u + side, 0.18 + band * 0.15, gz], band % 2 ? yellow : dark);
          obstacle([u + side, 0.42, gz], [0.072, 0.42, 0.072]);
        }
      }
    }

    const officeZ = indian ? -7.15 : -4.9, officeW = indian ? 9 : 7.7;
    solid(officeW, 2.75, 2.8, [0, 1.37, officeZ], white);
    solid(officeW + 0.13, 0.26, 2.02, [0, 2.5, officeZ + 0.73], fascia);
    solid(officeW + 0.24, 0.16, 2.94, [0, 2.75, officeZ], white);
    solid(1, 1.95, 0.025, [-0.4, 1, officeZ + 1.41], dark);
    for (const u of [-2.8, 2.2]) {
      solid(2.14, 1.05, 0.025, [u, 1.47, officeZ + 1.41], glass);
      solid(0.054, 1.05, 0.03, [u, 1.47, officeZ + 1.43], white);
    }
    obstacle([0, 1.43, officeZ], [officeW / 2, 1.43, 1.4]);
    shade(officeW + 0.6, 3.3, [0, 0.012, officeZ]);

    if (indian) {
      solid(2.7, 4.1, 3.1, [-5.9, 2.04, officeZ], [0.69, 0.64, 0.57]);
      solid(2.8, 0.12, 3.2, [-5.9, 4.12, officeZ], white);
      obstacle([-5.9, 2.06, officeZ], [1.35, 2.06, 1.55]);
      solid(1.36, 3.6, 0.33, [8.2, 1.8, 6.2], orange, true);
      solid(1.26, 1.48, 0.345, [8.2, 1.76, 6.2], dark);
      sign(1.21, 0.32, [8.2, 3.15, 6.38], 2);
      for (let i = 0; i < 3; i++) solid(0.69, 0.085, 0.018, [8.2, 1.35 + i * 0.36, 6.382], [0.72, 0.43, 0.1]);
      obstacle([8.2, 1.8, 6.2], [0.69, 1.8, 0.18]);
      solid(6.1, 0.23, 1.24, [0, 0.115, 8], [0.39, 0.32, 0.27], true);
      solid(5.91, 0.085, 1.08, [0, 0.24, 8], [0.26, 0.15, 0.08]);
      obstacle([0, 0.35, 8], [3.05, 0.35, 0.62]);
      for (let u = -2.7; u <= 2.8; u += 0.54) {
        batch.add(material, tube([[u - 0.23, 0.23, 8.49], [u - 0.18, 0.64, 8.49], [u + 0.18, 0.64, 8.49],
          [u + 0.23, 0.23, 8.49]], 0.018, 8, 5), dark, base);
        const shrub = bevelBox(0.47, 0.29, 0.55, [u, 0.35 + 0.05 * Math.sin(u * 7), 8], 0.12);
        batch.add(material, shrub, [0.17, 0.24 + 0.04 * Math.sin(u * 9), 0.09], base);
      }
    } else {
      for (let u = -7.2; u <= 7.2; u += 0.48) {
        batch.add(material, bar([u, 0.011, 3.3], [u + 0.45, 0.011, 3.3], 0.27), [0.32, 0.14, 0.105], base);
      }
    }
  }

  station(42.2, -9.4, -Math.PI / 2, true);
  station(-37.6, 70.1, -1.18, false);
}
