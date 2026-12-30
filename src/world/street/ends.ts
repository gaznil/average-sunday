import { Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, type Node } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as THREE from "three/webgpu";
import { cameraPosition, float, mix, positionWorld, renderGroup, smoothstep, uniform, vec3, vec4 } from "three/tsl";
import { clockNightUniform } from "../../core/clock.ts";
import data from "../../../data/osm-caltex.json" with { type: "json" };
import type { Collider, Context, Part } from "../../core/types.ts";
import { BOX_OVERHANG, FACE_FRONT, slabBox } from "../buildings/geometry.ts";
import { toBufferGeometry } from "../map/index.ts";
import { HORIZON, parseMap, closestPoint, type OsmData, type Point, type Road } from "../map/parse.ts";
import { buildRoads } from "../map/roads.ts";
import { routes } from "../traffic/routes.ts";
import { GATE, onWay, outward, ROAD_END } from "../maidan/area.ts";
import { groundAt, inBuilding, surfaceAt } from "./geo.ts";
import { crown } from "./greenery.ts";
import { Batch, bar, box, contact, cylinder, instances, matrix, paint, prepare, quad, random, type Point3, type Tint } from "./kit.ts";

const CHECK = 141;
const HAZE = 236;
const footing = (x: number, z: number) => surfaceAt(x, z) ? groundAt(x, z) : -0.025;
const radius = (p: Point) => Math.hypot(p.x, p.z);
const bearing = (p: Point) => Math.atan2(p.x, p.z);
const radial = (angle: number, r = CHECK) => ({ x: r * Math.sin(angle), z: r * Math.cos(angle) });
const map = parseMap(data as OsmData, HORIZON);
const segments = map.roads.flatMap(road => road.points.slice(1).map((b, i) => {
  const a = road.points[i];
  return { a, b, road, length: Math.hypot(b.x - a.x, b.z - a.z) };
}));

// Use the driven line where there is one. The south highway curves sharply
// through the checkpoint, and its incoming lane is offset from the map.
function gates() {
  const lanes = routes.flatMap(r => Array.from(r.x, (x, i) => ({ x, z: r.z[i] })))
    .filter(p => Math.abs(radius(p) - CHECK) < 0.55);
  return segments.filter(({ a, b }) => (radius(a) < CHECK) !== (radius(b) < CHECK)).map(({ a, b, length, road }) => {
    const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
    const t = Math.sqrt(CHECK ** 2 - (a.x * dz - a.z * dx) ** 2) * Math.sign(radius(b) - radius(a)) - a.x * dx - a.z * dz;
    const p = { x: a.x + t * dx, z: a.z + t * dz };
    const lane = lanes.find(q => Math.hypot(q.x - p.x, q.z - p.z) < 2);
    const angle = bearing(lane ?? p);
    const yaw = Math.atan2(dx, dz) + (radius(b) < radius(a) ? Math.PI : 0);
    // The two carriageways west lead on to the Police Maidan (features/maidan).
    const open = p.x < -90 && p.z < -60;
    return { angle, yaw, width: road.width, traffic: !!lane, p: radial(angle), dx, dz, open };
  }).sort((a, b) => a.angle - b.angle);
}

const yellow: Tint = [1.8, 0.94, 0.032], red: Tint = [1.55, 0.018, 0.009];
const dark: Tint = [0.035, 0.034, 0.029];

function checkpoint(ctx: Context, batch: Batch, colliders: Collider[]) {
  const board = ctx.look.sign((g, w, h) => {
    g.fillStyle = "#fff5cc";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#bc1614";
    g.fillRect(0, h - 14, w, 14);
    g.font = "900 83px Arial";
    g.textAlign = "center";
    g.fillText("POLICE", w / 2, 84);
  }, 384, 112);
  const openings = gates();
  // The way west is closed only at its far end.
  const closed = openings.filter(o => !o.open).concat([-4.15, 4.15].map(d => (
    { angle: ROAD_END.yaw, yaw: ROAD_END.yaw, width: 3.5, traffic: true, p: { x: ROAD_END.x + Math.cos(ROAD_END.yaw) * d, z: ROAD_END.z - Math.sin(ROAD_END.yaw) * d },
      dx: Math.sin(ROAD_END.yaw), dz: Math.cos(ROAD_END.yaw), open: false })));
  const arms: Matrix4[] = [];
  for (const { angle, yaw, width, p } of closed) {
    // Local +Z points out of town.
    function at(x: number, z: number): Point3 {
      const X = p.x + Math.cos(yaw) * x + Math.sin(yaw) * z;
      const Z = p.z - Math.sin(yaw) * x + Math.cos(yaw) * z;
      return [X, X < -200 ? (Math.abs(x) > 1.75 ? 0.17 : 0) : footing(X, Z), Z];
    }
    for (const side of [-1, 1]) {
      const depth = side < 0 ? -3.2 : -1.35;
      // Leave the bus mirrors room on the highway bends. Tuck the narrower
      // depot drive's frame inside the kerb where the building cuts the lane.
      const offset = width > 4 ? 2.68 : 2.58;
      const site = at(side * offset, depth);
      const tight = inBuilding(site[0], site[2], 0.74);
      const [x, y, z] = tight ? at(side * 0.78, depth) : site;
      const turn = yaw + side * 0.11;
      const m = matrix([x, y, z], turn);
      const rail = (g: THREE.BufferGeometry, tint: Tint = yellow) => batch.add("paint", g, tint, m);
      for (const k of [-0.71, 0.71]) {
        const lift = x < -200 ? 0 : footing(x + k * Math.cos(turn), z - k * Math.sin(turn)) - y;
        rail(cylinder(0.03, 0.03, 0.95 - lift, 6, [k, 0.15 + lift, 0], true));
        rail(box(0.065, 0.065, 0.57, [k, 0.16 + lift, 0]));
        for (const foot of [-0.21, 0.21]) {
          rail(cylinder(0.077, 0.077, 0.05, 6, [0, -0.025, 0]).rotateZ(Math.PI / 2).translate(k, 0.077 + lift, foot), dark);
        }
      }
      for (const h of [0.29, 0.63, 1.08]) {
        rail(cylinder(0.028, 0.028, 1.5, 6, [0, -0.75, 0], true).rotateZ(Math.PI / 2).translate(0, h, 0));
      }
      rail(box(1.39, 0.405, 0.04, [0, 0.855, 0]), 1);
      batch.add(board, new PlaneGeometry(1.39, 0.405).rotateY(Math.PI).translate(0, 0.855, -0.023), 1, m);
      rail(box(1.44, 0.064, 0.04, [0, 0.49, 0]), red);
      batch.add("contact", contact(2, 0.96), 1, m);
      colliders.push({ center: [x, y + 0.55, z], half: [0.75, 0.55, 0.23], yaw: turn });

      const cone = matrix(at(side * (tight ? 0.89 : width > 4 ? 2.5 : 1.96), -4.7 + side));
      batch.add("paint", box(0.35, 0.05, 0.35, [0, 0.025, 0]), dark, cone);
      for (const [lo, hi, tint] of [[0.05, 0.29, red], [0.29, 0.41, 1], [0.41, 0.61, red]] as const) {
        batch.add("paint", cylinder(0.15 - lo * 0.2, 0.15 - hi * 0.2, hi - lo, 7, [0, lo, 0], true), tint, cone);
      }
      batch.add("contact", contact(0.66, 0.66), 1, cone);
    }
    const m = matrix([p.x, 0, p.z], angle);
    batch.add("paint", box(0.23, 1.05, 0.26, [-2.05, 0.525, 0]), yellow, m);
    batch.add("paint", box(4.4, 0.075, 0.46, [0, 0.035, 0]), dark, m);
    for (let i = -2; i <= 2; i++) batch.add("paint", new PlaneGeometry(0.44, 0.44)
      .rotateX(-Math.PI / 2).translate(i * 0.88, 0.075, 0), yellow, m);
    colliders.push({ center: [p.x, 0.52, p.z], half: [2.25, 0.55, 0.2], yaw: angle });
    arms.push(m.clone().multiply(matrix([-2.05, 0.96, 0])));
  }
  // Every chord meets its neighbours, including the ends of the striped
  // stop pads. This closes the gaps on footpaths and unbuilt plots too.
  const rand = random(477);
  for (const [i, gate] of openings.entries()) {
    const after = openings[(i + 1) % openings.length];
    if (gate.open && after.open) continue;
    const start = gate.angle + (gate.open ? 4.7 : 2.17) / CHECK;
    const end = (openings[i + 1]?.angle ?? openings[0].angle + 2 * Math.PI) - (after.open ? 4.7 : 2.17) / CHECK;
    const count = Math.ceil((end - start) * CHECK / 9);
    for (let k = 0; k < count; k++) {
      const a = radial(start + (end - start) * k / count), b = radial(start + (end - start) * (k + 1) / count);
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;

      const yaw = Math.atan2(a.z - b.z, b.x - a.x);
      const length = Math.hypot(b.x - a.x, b.z - a.z) + 0.06;
      const m = matrix([x, 0, z], yaw);
      const h = count <= 2 || k === 0 || k === count - 1 ? 1.15 : rand(1.5, 1.95);
      const tint: Tint = rand() < 0.35 ? [0.51, 0.29, 0.2] : [0.78, 0.74, 0.63];
      batch.add("wallWhite", paint(box(length, h + 0.04, 0.28, [0, h / 2 - 0.02, 0]),
        (_, y) => y < 0 ? 0.19 : tint), 1, m);
      batch.add("wallWhite", box(length, 0.11, 0.38, [0, h + 0.05, 0]), 0.28, m);
      batch.add("wallWhite", box(0.42, h + 0.24, 0.42, [-length / 2, h / 2 + 0.08, 0]), 0.56, m);
      batch.add("contact", contact(length * 1.3, 1.5), 1, m);
      colliders.push({ center: [x, h / 2, z], half: [length / 2, h / 2 + 0.1, 0.15], yaw });
    }
  }
  // The moving boom is visual. The marked stop pad stays solid even while
  // authorised traffic passes, so a player cannot tailgate out of the map.
  const stripes = [prepare(box(4.1, 0.125, 0.085, [2.05, 0, 0]), red)];
  for (let i = 0; i < 5; i++) {
    stripes.push(prepare(new PlaneGeometry(0.4, 0.125).rotateY(Math.PI).translate(0.4 + i * 0.8, 0, -0.046)));
  }
  const booms = instances(mergeGeometries(stripes), ctx.look.surface("paint"), arms);
  booms.frustumCulled = false;
  const rotation = new Matrix4(), transform = new Matrix4();
  const raised = arms.map(() => 0);
  // The contact instances carry the live transforms for every vehicle,
  // independently of its detail level. Find one batch per kind at startup.
  const traffic = new Map<string, InstancedMesh>();
  function update(dt: number) {
    if (!traffic.size) ctx.scene.traverse(o => {
      if (o instanceof InstancedMesh && o.name.startsWith("traffic-") && o.material.name === "contact") traffic.set(o.name, o);
    });
    for (let i = 0; i < closed.length; i++) {
      const gate = closed[i];
      if (!gate.traffic) continue;
      const { p, dx, dz } = gate;
      let open = false;
      for (const mesh of traffic.values()) {
        const a = mesh.instanceMatrix.array;
        for (let j = 0; j < mesh.count * 16; j += 16) {
          const x = a[j + 12] - p.x, z = a[j + 14] - p.z;
          if (Math.abs(x * dx + z * dz) < 17 && Math.abs(x * dz - z * dx) < 3.2) open = true;
        }
      }
      const angle = Math.min(1.49, Math.max(0, raised[i] + dt * (open ? 2.6 : -1.5)));
      if (angle === raised[i]) continue;
      raised[i] = angle;
      booms.setMatrixAt(i, transform.multiplyMatrices(arms[i], rotation.makeRotationZ(angle)));
      booms.instanceMatrix.needsUpdate = true;
    }
  }
  return { booms, update };
}

/** Lamp heads along the way west, for the light round them (features/maidan). */
export const wayLamps: Point3[] = [];

/** Render-only continuation. No colliders, sun pass or mirror beyond the playable map. */
function horizon(ctx: Context) {
  const group = new Group();
  group.name = "Outer roads";
  // The short drive from the road to the gate of the maidan. Not in the map; it only opens the kerb there.
  const drive: Road = { id: -35, points: [{ x: GATE.x, z: -105 }, { x: GATE.x, z: GATE.z }], nodeIds: [], highway: "service", lanes: 1, width: 7.6, oneWay: false, roundabout: false, tags: {} };
  const { surfaces } = buildRoads({ ...map, roads: [...map.roads, drive] }, true);
  const ground: Part["ground"] = {};
  for (const key of Object.keys(surfaces) as (keyof typeof surfaces)[]) {
    const p = surfaces[key].positions;
    if (!p.length) continue;
    // Beyond the town only the way west is walked and driven, so only that is solid.
    const near: number[] = [];
    if (key !== "marking") for (let i = 0; i < p.length; i += 9) {
      const x = (p[i] + p[i + 3] + p[i + 6]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      if (x < -108 && z < -72 && z > -150) for (let j = i; j < i + 9; j++) near.push(p[j]);
    }
    if (near.length) ground[key] = near;
    group.add(new Mesh(toBufferGeometry(surfaces[key], THREE), ctx.look.surface(key)));
  }

  const rand = random(7103), batch = new Batch();
  const leaves = crown(random(712), 38, 6.4, 3.6, 0, 5.35);
  const hedge = crown(random(8), 10, 2.4, 1.3, 1.3, 2.65);
  function tree(x: number, z: number, scale: number) {
    const m = matrix([x, 0, z], rand(0, 6.28), 0, 0, scale);
    batch.add("wallWhite", cylinder(0.39, 0.24, 5.9, 6, [0, -0.05, 0], true), [0.14, 0.1, 0.07], m);
    for (const k of [-1, 1]) batch.add("wallWhite", bar([0, 2.5, 0], [k * 2.9, 6.5, k], 0.34), 0.12, m);
    batch.add("leaves", leaves.clone(), [rand(0.55, 1), rand(0.68, 1), 0.57],
      matrix([x, 7.2 * scale, z], rand(0, 6.28), 0, 0, scale));
    batch.add("leaves", hedge.clone(), [0.61, 0.7, 0.38], m);
  }
  function palm(x: number, z: number) {
    const m = matrix([x, 0, z], rand(0, 6.28), 0, 0, rand(0.84, 1.35));
    batch.add("wallWhite", cylinder(0.2, 0.12, 11.1, 6, [0, -0.05, 0], true).rotateZ(-0.09), [0.38, 0.3, 0.22], m);
    for (let k = 0; k < 12; k++) {
      const a = k * 2.4, rise = rand(0.4, 2.8);
      const point = (t: number, w: number): Point3 => [1 + Math.cos(a) * t * 4 - Math.sin(a) * w,
        11 + t * (rise * 2 - t * 3.8) - Math.abs(w) * 0.6, Math.sin(a) * t * 4 + Math.cos(a) * w];
      // A drooping blade, folded across the rib. The broad silhouette
      // survives at distance without modelling individual leaflets.
      const w = rand(0.46, 0.76);
      const left = point(0.48, -w), right = point(0.48, w);
      const root = point(0, 0), tip = point(1, 0), rib = point(0.48, 0);
      for (const [a, b] of [[left, right], [right, left]]) {
        batch.add("wallWhite", quad(root, a, tip, rib), [0.084, 0.21, 0.036], m);
        batch.add("wallWhite", quad(root, rib, tip, b), [0.06, 0.16, 0.03], m);
      }
    }
  }
  const clear = (x: number, z: number, margin: number) => !inBuilding(x, z, margin) && !segments.some(({ a, b, road }) => {
    const p = closestPoint({ x, z }, a, b);
    return Math.hypot(p.x - x, p.z - z) < road.width / 2 + margin;
  });
  // Poles go on along the way west. Houses, walls and trees there belong to the maidan.
  const reach = (x: number, z: number) => x < -150 && z < -75 && z > -135 ? 500 : HAZE;
  const own = (x: number, z: number) => onWay(x, z) || x < -120 && z < -60 && z > -175;
  const poles = new Map<number, Point3>();
  for (const { a, b, road, length } of segments) {
    if (Math.max(radius(a), radius(b)) < 150) continue;
    const ux = (b.x - a.x) / length, uz = (b.z - a.z) / length;
    for (const side of [-1, 1]) {
      const angle = Math.atan2(-uz * side, ux * side);
      const edge = road.width / 2;
      const at = (d: number, offset: number): Point => ({
        x: a.x + ux * d + uz * side * (edge + offset), z: a.z + uz * d - ux * side * (edge + offset),
      });
      // One run of wires follows each mapped way across intermediate nodes.
      if (side === 1) for (let d = 4; d < length; d += 23) {
        const { x, z } = at(d, 1.15);
        if (Math.hypot(x, z) < 151 || Math.hypot(x, z) > reach(x, z) || Math.abs(x - GATE.x) < 8 && z > -108 || !clear(x, z, 0.5)) continue;
        const m = matrix([x, 0, z], angle);
        const last = poles.get(road.id);
        const gap = last ? Math.hypot(x - last[0], z - last[2]) : Infinity;
        if (gap < 13) continue;
        batch.add("wallWhite", cylinder(0.14, 0.08, 8.7, 6, [0, -0.05, 0], true), 0.46, m);
        batch.add("wallWhite", bar([0, 7.4, 0], [0, 8.2, 1.6], 0.085), 0.22, m);
        batch.add("wallWhite", box(0.35, 0.14, 0.76, [0, 8.16, 1.85]), 1.5, m);
        if (x < -135 && z < -75) wayLamps.push([x + Math.sin(angle) * 1.85, 8.05, z + Math.cos(angle) * 1.85]);
        const top: Point3 = [x, 8.5, z];
        if (last && gap < 44) for (let k = 0; k < 2; k++) {
          const span = (t: number, y: number): Point3 => [x + (last[0] - x) * t,
            8.5 - k * 0.39 - t * (1 - t) * (3 + k) + y, z + (last[2] - z) * t];
          for (let i = 0; i < 4; i++) {
            const l = i / 4, r = (i + 1) / 4;
            for (const h of [-0.046, 0.046]) {
              batch.add("wallWhite", quad(span(l, 0), span(r, 0), span(r, h), span(l, h)), dark);
            }
          }
        }
        poles.set(road.id, top);
      }
      for (let d = 5; d < length; d += rand(13, 18)) {
        const p = at(d, 8.5);
        if (radius(p) < 155 || radius(p) > 239 || own(p.x, p.z) || !clear(p.x, p.z, 6.1)) continue;
        const m = matrix([p.x, 0, p.z], angle);
        const shop = rand() > 0.48;
        const h = shop && rand() > 0.6 ? 3.7 : rand(6.6, 7.6);
        const w = rand(8.5, 12);
        function block(x: number, y: number, z: number, width: number, height: number, depth: number, tint: Tint) {
          const g = depth < 0.15 ? slabBox(width, height, depth, [x, y, z], FACE_FRONT)
            : z > 0 && y > 2 ? slabBox(width, height, depth, [x, y, z], BOX_OVERHANG)
            : new THREE.BoxGeometry(width, height, depth).translate(x, y, z);
          batch.add("wallWhite", g, tint, m);
        }
        const plaster: Tint = [rand(0.61, 1.03), rand(0.65, 0.92), rand(0.49, 0.81)];
        const accent: Tint = rand() > 0.55 ? [0.51, 0.09, 0.045] : [0.04, 0.18, 0.27];
        block(0, h / 2 - 0.03, 0, w, h, 8, plaster);
        block(0, h - 0.24, 0, w + 0.48, 0.2, 8.68, 0.57);
        for (const k of [-1, 0, 1]) {
          block(k * w * 0.31, 1.48, 4.05, shop ? w * 0.27 : 1.45, shop ? 2.65 : 1.68, 0.13, dark);
          if (h > 5) {
            block(k * w * 0.31, 5, 4.03, 1.68, 1.58, 0.1, [0.06, 0.1, 0.11]);
            block(k * w * 0.31, 5.89, 4.18, 2.16, 0.11, 0.62, 0.56);
          }
        }
        if (h > 5) for (const face of [-1, 1]) {
          for (const bay of [-2, 1]) {
            const pane = new PlaneGeometry(1.42, 1.52).rotateY(face * Math.PI / 2).translate(face * (w / 2 + 0.04), 5, bay);
            batch.add("wallWhite", pane, [0.08, 0.105, 0.115], m);
          }
        }
        block(0, 3.26, 4.12, w, shop ? 0.78 : 0.27, 0.28, accent);
        block(0, 2.86, 4.62, w, 0.14, 1.46, 0.44);
        if (!shop) {
          block(0, 0.78, 6.25, w + 1.8, 1.65, 0.34, 0.53);
          block(0, 1.63, 6.25, w + 1.9, 0.12, 0.48, 0.23);
        }
        const t = at(d + w * 0.54, 2.4);
        if (clear(t.x, t.z, 1.1)) tree(t.x, t.z, rand(0.8, 1.3));
        const rear = at(d, 14);
        if (rand() < 0.46 && clear(rear.x, rear.z, 0.8)) palm(rear.x, rear.z);
      }
    }
  }
  // Headlight sprites bypass fog. A low skyline in the fully hazed area
  // depth-tests those last points of light before a vehicle is recycled.
  const skyline = Array.from({ length: 160 }, (_, i): Point3 => {
    const p = radial(i * Math.PI / 80, HAZE + 1);
    return [p.x, 4 + 0.7 * Math.sin(i * 3.7), p.z];
  });
  skyline.forEach(([x, y, z], i) => {
    const [u, v, w] = skyline[(i + 1) % skyline.length];
    if (x < -130 && z > -160 && z < 150) return;
    batch.add("wallWhite", quad([x, -0.1, z], [x, y, z], [u, v, w], [u, -0.1, w]));
  });
  // Tall, uneven canopies behind the boundary walls, clear of every road.
  for (let i = 0; i < 92; i++) {
    const { x, z } = radial((i + rand(-0.35, 0.35)) * Math.PI / 46, rand(145, 158));
    if (clear(x, z, 3.8) && !own(x, z)) {
      tree(x, z, rand(0.85, 1.45));
      if (i % 4 === 1) palm(x + 2, z);
    }
  }
  batch.build(ctx.look, group);

  for (const child of group.children) {
    child.layers.set(1);
    child.castShadow = child.receiveShadow = false;
  }
  ctx.scene.add(group);
  // Fade the last blocks and traffic together before either route endpoint.
  if (ctx.scene.fogNode) {
    const lit = ctx.scene.fogNode as Node<"vec4">;
    // deno-lint-ignore no-explicit-any
    const night = clockNightUniform() as any;
    const mist = mix(vec3(0.58, 0.56, 0.53), vec3(0.11, 0.14, 0.20), night);
    // On the way west the mist goes with the eye instead: the ground lies beyond the ring of mist round the town.
    const out = uniform(0).setGroup(renderGroup), eye = positionWorld.xz.sub(cameraPosition.xz);
    const town = smoothstep(225 ** 2, HAZE ** 2, positionWorld.xz.dot(positionWorld.xz)).mul(out.oneMinus());
    const far = smoothstep(240 ** 2, 460 ** 2, eye.dot(eye)).max(smoothstep(-475, -515, positionWorld.x)).mul(out);
    const cap = mix(float(0.55), float(0.65), night);
    // It is later in the evening there, and the air is darker.
    const dim = out.mul(mix(float(-0.3), float(-0.78), night)).add(1);
    ctx.scene.fogNode = vec4(mix(lit.rgb, mist, town.max(far).mul(cap)).mul(dim), lit.a);
    return { ground, walk: (x: number, z: number) => { out.value = outward(x, z); } };
  }
  return { ground, walk() {} };
}

export function createEnds(ctx: Context): Part {
  const { ground, walk } = horizon(ctx);
  const batch = new Batch(), colliders: Collider[] = [];
  const { booms, update } = checkpoint(ctx, batch, colliders);
  const object = batch.build(ctx.look);
  object.add(booms);
  for (const child of object.children) {
    child.layers.set(1);
    child.castShadow = false;
  }
  return { object, colliders, ground, update(dt) { update(dt); walk(ctx.camera.position.x, ctx.camera.position.z); } };
}
