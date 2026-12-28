import { Raycaster, Vector3 } from "three/webgpu";
import { project } from "../../src/world/map/parse.ts";
import { Box3 } from "three/webgpu";
import { createCornerBuilding } from "../../src/world/street/cornerBuilding.ts";
import { building } from "../../src/world/street/placements.ts";
import { CORNER_SHOP, SHOP_NAMES } from "../../src/world/buildings/names.ts";
import { ATLAS_SIZE, CORNER_SIGN, INVENTED_NAMES, signAtlasSlot } from "../../src/world/buildings/signAtlas.ts";
import {
  electricPoles, roadPoles, roadTrees, palms, rainTree, officeWalls, lateriteWalls, signalPole, lamps, signals,
} from "../../src/world/street/placements.ts";

const sourcePoint = element => {
  if (element.lat !== undefined) return project(element);
  const points = element.geometry.slice(0, -1).map(project);
  return points.reduce((p, q) => ({ x: p.x + q.x / points.length, z: p.z + q.z / points.length }), { x: 0, z: 0 });
};

export function checkNames(source, map, part, ctx, failures) {
  const atlas = part.object.children.filter(mesh => mesh.name === "sign");
  if (atlas.length !== 1) {
    failures.push("expected one shop-sign draw");
    return;
  }
  const geometry = atlas[0].geometry;
  const uv = geometry.getAttribute("uv");
  const vertices = geometry.getAttribute("position");

  if (ATLAS_SIZE > 2048) failures.push("shop atlas exceeds 2048 pixels per side");
  const inventedNames = new Set();
  const found = new Map();
  const footprints = [];
  const rowsForReport = [];
  const mapNames = new Set(source.elements.flatMap(e => [e.tags?.name, e.tags?.["name:en"], e.tags?.["name:ml"]]).filter(Boolean).map(s => s.toLowerCase()));
  const obstacles = [...electricPoles, ...roadPoles, signalPole, ...lamps, ...signals].map(p => [p.x, p.z, 0.25])
    .concat(roadTrees.map(([x,z,size]) => [x,z,size * 0.55]), palms.map(([x,z]) => [x,z,0.3]), [[rainTree.x,rainTree.z,0.65]]);
  const walls = [...officeWalls.map(line => [line, 2]), ...lateriteWalls.map(line => [line, 1.2])];
  for (let i = 0; i < vertices.count; i += 6) {
    const ids = Array.from({ length: 6 }, (_, k) => i + k);
    const slot = signAtlasSlot(uv.getX(i), uv.getY(i));
    if (slot < 0) continue; // Recess art and clean paint share the draw.
    const corners = [ids[0], ids[1], ids[2], ids[4]].map(id => new Vector3().fromBufferAttribute(vertices, id));
    const center = corners.reduce((p, q) => p.add(q), new Vector3()).multiplyScalar(0.25);
    if (found.has(slot)) failures.push(`duplicate sign atlas slot ${slot}`);
    found.set(slot, center);
    const bounds = new Box3().setFromPoints(corners);
    if (footprints.some(other => bounds.intersectsBox(other))) failures.push(`intersecting sign at slot ${slot}`);
    footprints.push(bounds);
    if (slot === CORNER_SIGN) continue;
    const sign = SHOP_NAMES[slot];
    if (!sign) {
      const invented = INVENTED_NAMES[slot - CORNER_SIGN - 1]?.name.toLowerCase();
      if (!invented || mapNames.has(invented) || inventedNames.has(invented)) {
        failures.push(`invalid invented name at slot ${slot}`);
      } else inventedNames.add(invented);
      continue;
    }
    // The restaurant one can walk into has an invented room, so its board must NOT show the real name.
    const walkIn = sign.osmId === 5168639807;
    const element = source.elements.find(e => e.id === sign.osmId && [e.tags?.name, e.tags?.["name:en"]].includes(sign.name) !== walkIn);
    if (!element) {
      failures.push(`${sign.name}: no exact OSM name`);
      continue;
    }
    const expectedMalayalam = walkIn ? undefined : element.tags["name:ml"] ?? (element.tags.name !== sign.name ? element.tags.name : undefined);
    if (sign.malayalam !== expectedMalayalam) failures.push(`${sign.name}: Malayalam differs from OSM`);
    const { x, z } = sourcePoint(element);
    if (Math.hypot(x - sign.point.x, z - sign.point.z) > 0.12) failures.push(`${sign.name}: stale map point`);
    const distance = Math.hypot(center.x - x, center.z - z);
    if (distance > 15) failures.push(`${sign.name}: ${distance.toFixed(2)} m from OSM point`);
    const wall = map.buildings.find(b => b.buildingId === sign.wall[0])?.walls[sign.wall[1]];
    if (!wall?.facesRoad) {
      failures.push(`${sign.name}: wall faces away from road`);
      continue;
    }
    const normal = wall.outwardNormal;
    const eye = new Vector3(center.x + normal.x * 8, 1.6, center.z + normal.z * 8);
    for (const target of [center, ...corners]) {
      const path = target.clone().sub(eye);
      const ray = new Raycaster(eye, path.clone().normalize(), 0, path.length() - 0.015);
      const hit = ray.intersectObject(part.object)[0];
      if (hit) {
        failures.push(`${sign.name}: building occludes the sign (${hit.object.name}, ${hit.distance.toFixed(2)} m)`);
        break;
      }
      const { x: dx, z: dz } = path;
      const len2 = dx * dx + dz * dz;
      const post = obstacles.some(([x, z, r]) => {
        const t = ((x - eye.x) * dx + (z - eye.z) * dz) / len2;
        return t > 0 && t < 1 && Math.hypot(x - eye.x - t * dx, z - eye.z - t * dz) < r;
      });
      const fence = walls.some(([line, height]) => line.slice(1).some(([bx, bz], i) => {
        const [ax, az] = line[i], ux = bx - ax, uz = bz - az;
        const det = dx * uz - dz * ux;
        if (Math.abs(det) < 0.0001) return false;
        const t = ((ax - eye.x) * uz - (az - eye.z) * ux) / det;
        const s = ((ax - eye.x) * dz - (az - eye.z) * dx) / det;
        return t > 0 && t < 1 && s >= 0 && s <= 1 && eye.y + t * path.y <= height;
      }));
      if (post || fence) {
        failures.push(`${sign.name}: street obstacle occludes the sign`);
        break;
      }
    }
    rowsForReport.push({
      name: sign.name, wall: sign.wall.join("/"), distance: distance.toFixed(2),
      view: [...eye.toArray(), ...center.toArray()].map(n => n.toFixed(2)).join("_"),
    });
  }
  for (const [i, sign] of SHOP_NAMES.entries()) if (!found.has(i)) failures.push(`${sign.name}: missing rendered sign`);
  if (inventedNames.size < 40) failures.push("fewer than 40 unique invented names");
  const { object: corner, colliders } = createCornerBuilding(ctx);
  corner.position.set(building.x, 0, building.z);
  corner.rotation.y = building.yaw;
  corner.updateMatrixWorld(true);
  const board = found.get(CORNER_SIGN);
  const mappedCorner = map.buildings.find(b => b.buildingId === CORNER_SHOP.wall[0]);
  const cornerSource = source.elements.find(e => e.id === CORNER_SHOP.osmId && e.tags?.name === CORNER_SHOP.name);
  if (!board || !mappedCorner?.walls[CORNER_SHOP.wall[1]]?.facesRoad || !cornerSource) {
    failures.push("Sheen Bakery: missing rendered, road-facing OSM sign");
  } else {
    const center = board;
    const [, , shopZ] = CORNER_SHOP.local;
    // The bakery recess sits in the existing solid bay behind the arcade, with no new collision.
    const roomBounds = new Box3(new Vector3(-6.5, 0.2, shopZ - 1.63), new Vector3(-4.73, 2.825, shopZ + 1.63));
    if (!colliders.some(({ center: c, half, yaw }) => !yaw && new Box3(
      new Vector3(...c).sub(new Vector3(...half)), new Vector3(...c).add(new Vector3(...half)),
    ).containsBox(roomBounds))) failures.push("Sheen Bakery: interior protrudes outside the existing collider");
    const normal = new Vector3(-1, 0, 0).transformDirection(corner.matrixWorld);
    const eye = center.clone().addScaledVector(normal, 8);
    eye.y = 1.6;
    const roomEye = eye.clone();
    roomEye.y = 1.65;
    const roomRay = new Raycaster(roomEye, normal.clone().negate(), 0, 12);
    const roomHit = roomRay.intersectObjects([part.object, corner])[0];
    if (roomHit?.object !== atlas[0] || !roomHit.uv || signAtlasSlot(roomHit.uv.x, roomHit.uv.y) !== -1
      || roomHit.distance - eye.distanceTo(center.clone().setY(eye.y)) < 1.7) {
      failures.push("Sheen Bakery: expected an unobstructed back wall at least 1.6 m inside the bay");
    }
    const point = sourcePoint(cornerSource);
    const distance = Math.hypot(center.x - point.x, center.z - point.z);
    if (distance > 15) failures.push("Sheen Bakery: more than 15 m from its map point");
    const path = center.clone().sub(eye);
    if (new Raycaster(eye, path.clone().normalize(), 0, path.length() - 0.015)
      .intersectObjects([corner, part.object]).length) failures.push("Sheen Bakery: building occludes the sign");
    rowsForReport.push({ name: CORNER_SHOP.name, wall: CORNER_SHOP.wall.join("/"), distance: distance.toFixed(2),
      view: [...eye.toArray(), ...center.toArray()].map(n => n.toFixed(2)).join("_") });
  }
  console.table(rowsForReport);
  console.log(`Shop atlas: ${ATLAS_SIZE} ? ${ATLAS_SIZE}, ${SHOP_NAMES.length + 1} real and ${inventedNames.size} unique invented signs`);
}

