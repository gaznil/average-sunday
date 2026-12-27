import { MeshBuilder } from "../map/mesh.ts";
import type { MeshData } from "../map/mesh.ts";

export const TERMINAL = {
  osmId: 924858639,
  depotShell: 924858637,
  name: "Kannur KSRTC Bus Stand",
  x: 115.5, z: 76.5, yaw: 2.10,
  width: 17.6, depth: 5.2,
  posts: [-8.35, -4.15, 0, 4.15, 8.35],
  buses: [{ u: -5.75, v: 5.0 }, { u: 6.65, v: 8.2 }],
};

export function terminalPoint(u: number, v: number) {
  const { x, z, yaw } = TERMINAL;
  return { x: x + u * Math.cos(yaw) + v * Math.sin(yaw), z: z - u * Math.sin(yaw) + v * Math.cos(yaw) };
}

/** Independent closed volumes for the annex and buses, with the waiting hall open between the posts. */
export function terminalCollision(depot: MeshData): MeshData {
  const mesh = new MeshBuilder();
  function cuboid(u: number, v: number, w: number, d: number, low: number, high: number) {
    const [a, b, c, e] = [
      terminalPoint(u - w / 2, v - d / 2), terminalPoint(u + w / 2, v - d / 2),
      terminalPoint(u + w / 2, v + d / 2), terminalPoint(u - w / 2, v + d / 2),
    ];
    mesh.wall(a, b, low, high);
    mesh.wall(b, c, low, high);
    mesh.wall(c, e, low, high);
    mesh.wall(e, a, low, high);
    mesh.flat(a, b, c, low, false);
    mesh.flat(a, c, e, low, false);
    mesh.flat(a, b, c, high);
    mesh.flat(a, c, e, high);
  }
  const { posts, buses, width, depth } = TERMINAL;
  cuboid(0, -2.35, width - 0.15, 0.28, 0, 3.51);
  cuboid(0, 0, width, depth, 3.58, 3.94);
  for (const u of posts) cuboid(u, 1.96, 0.32, 0.38, 0, 3.54);
  for (const { u, v } of buses) cuboid(u, v, 10.6, 2.55, 0.07, 3.1);
  const annex = mesh.finish();
  const positions = new Float32Array(depot.positions.length + annex.positions.length);
  const uvs = new Float32Array(depot.uvs.length + annex.uvs.length);
  positions.set(depot.positions);
  positions.set(annex.positions, depot.positions.length);
  uvs.set(depot.uvs);
  uvs.set(annex.uvs, depot.uvs.length);
  return { positions, uvs };
}
