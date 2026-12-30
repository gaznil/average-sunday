import { privateBus } from "../street/fleet.ts";
import { bar, box, contact, matrix, quad } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import { cleanGeometry, facade } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";
import type { makeSignAtlas } from "./signAtlas.ts";
import { TERMINAL, terminalPoint } from "./terminalLayout.ts";

export function dressTerminal(batch: GeometryBatch, atlas: ReturnType<typeof makeSignAtlas>) {
  const { x, z, yaw, width, depth, posts, buses } = TERMINAL;
  const at = matrix([x, 0, z], yaw);
  const { solid, add, face } = facade(batch, at);
  const red: Point3 = [0.47, 0.10, 0.058], cream: Point3 = [0.93, 0.78, 0.50];
  const iron: Point3 = [0.87, 0.85, 0.77];
  add("contact", contact(width + 0.42, depth + 0.42));
  solid("concrete", width + 0.04, 0.07, depth, [0, -0.033, 0], 0.77);
  solid("wallWhite", width - 0.15, 3.51, 0.28, [0, 1.755, -2.35], cream);
  face("wallWhite", -8.68, 8.68, 0.02, 0.88, -2.203, [0.31, 0.38, 0.26]);
  for (const u of posts) {
    solid("concrete", 0.32, 3.54, 0.38, [u, 1.77, 1.96], 0.84);
    solid("wallWhite", 0.37, 0.76, 0.43, [u, 0.38, 1.96], red);
    solid("wallWhite", 0.50, 0.20, 0.57, [u, 3.41, 1.96], cream);
    for (const v of [-2.17, 2.37]) add("metalDark",
      bar([u, 3.46, (v - 2.38) / 2], [u, 3.91, v], 0.067), 1.1);
  }
  solid("concrete", width + 0.18, 0.16, depth + 0.24, [0, 3.66, 0], 0.78);
  solid("wallWhite", width + 0.22, 0.46, 0.18, [0, 3.79, 2.65], red);
  solid("wallWhite", width + 0.26, 0.07, 0.21, [0, 4.04, 2.65], cream);
  solid("wallWhite", width + 0.20, 0.07, 0.20, [0, 3.55, 2.65], cream);
  for (let u = -8.54; u < 8.60; u += 0.42) {
    solid("metalDark", 0.072, 0.043, depth + 0.17, [u, 3.765 + (u % 2) * 0.003, 0], iron);
  }
  solid("wallWhite", 10.0, 0.78, 0.18, [0, 4.33, 2.52], red);
  for (const u of [-4.52, 4.52]) solid("metalDark", 0.09, 0.83, 0.09, [u, 4.11, 2.38], 1.15);
  batch.add(atlas.material, atlas.placeArt("terminal", 9.85, 0.62).translate(0, 4.33, 2.62), 1, at);
  for (const [i, u] of [-6.13, 2.16].entries()) {
    const bay = i === 0 ? "bay1" : "bay2";
    solid("metalDark", 0.91, 0.39, 0.056, [u, 2.95, 1.87], 1);
    batch.add(atlas.material, atlas.placeArt(bay, 0.86, 0.35).translate(u, 2.95, 1.904), 1, at);
    solid("metalDark", 0.81, 0.07, 0.17, [u, 3.51, 0.66], 0.94);
    batch.add(atlas.material, atlas.solid(box(0.73, 0.025, 0.11, [u, 3.46, 0.66]), "#ffe3ab"), 1, at);
  }
  for (const u of [-6.0, -2.0, 2.0, 5.9]) {
    solid("wallWhite", 2.75, 0.075, 0.42, [u, 0.46, -1.65], [0.54, 0.25, 0.118]);
    solid("wallWhite", 2.75, 0.21, 0.065, [u, 0.73, -1.83], [0.58, 0.30, 0.13]);
    for (const offset of [-1.05, 1.05]) {
      solid("metalDark", 0.072, 0.85, 0.089, [u + offset, 0.428, -1.83], 1.08);
      solid("metalDark", 0.068, 0.46, 0.08, [u + offset, 0.23, -1.49], 1.08);
    }
    add("contact", contact(3.1, 0.8, [u, 0.001, -1.65]));
  }

  for (const [i, { u, v }] of buses.entries()) {
    const p = terminalPoint(u, v);
    const busAt = matrix([p.x, 0, p.z], yaw + (i === 0 ? Math.PI / 2 : -Math.PI / 2));
    privateBus((name, geometry, tint = 1) => {
      const clean = cleanGeometry(geometry);
      if (!clean) return;
      if (name === "paint") {
        // The existing body uses RGB for its blue panels and a scalar for the pale waist stripes.
        tint = typeof tint === "number" ? [0.97, 0.78, 0.49] : [0.58, 0.055, 0.034];
      }
      batch.add(name === "rubber" ? "metalDark" : name, clean, name === "rubber" ? 0.42 : tint, busAt);
    });
    batch.add("contact", contact(2.95, 10.9), 1, busAt);
    const w = 5.69, d = 1.60;
    for (const edge of [-d, d]) {
      add("concrete", quad([u - w, 0.009, v + edge + 0.06], [u + w, 0.009, v + edge + 0.06],
        [u + w, 0.009, v + edge - 0.06], [u - w, 0.009, v + edge - 0.06]), [1.08, 0.85, 0.36]);
    }
    solid("concrete", 0.17, 0.12, 1.4, [u + (i === 0 ? -1 : 1) * 5.51, 0.06, v], 0.66);
  }
}
