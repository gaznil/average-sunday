// Run from the worktree with node src/world/buildings/check-places.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three/webgpu";
import { buildMap, toBufferGeometry } from "../map/index.ts";
import * as three from "three/webgpu";
import { cross, intersectionArea, triangles } from "../map/mesh.ts";
import { insideRing, parseMap, project } from "../map/parse.ts";
import { clutterSpots } from "./clutter.ts";
import { createBuildings } from "./index.ts";
import { MEASURED } from "./measured.ts";
import { CORNER_SHOP } from "./names.ts";
import { CINEMA } from "./placeArt.ts";
import { makeSignAtlas } from "./signAtlas.ts";
import { GOLDEN_DISH_ID } from "./shells.ts";
import { TERMINAL, terminalPoint } from "./terminalLayout.ts";

const data = JSON.parse(readFileSync(new URL("../../../data/osm-caltex.json", import.meta.url), "utf8"));
const map = buildMap(data);
const mapped = parseMap(data);
for (const [id, roof] of Object.entries(MEASURED)) {
  const source = mapped.buildings.find(building => building.id === +id);
  const built = map.buildings.find(building => building.buildingId === +id);
  if (!source || +id === GOLDEN_DISH_ID || source.levels !== undefined) continue;
  assert(built && Math.abs(built.height - roof) <= 1.7, `Measured roof ${id}`);
}

const site = data.elements.find(element => element.id === TERMINAL.osmId);
assert.equal(site.tags.name, TERMINAL.name);
assert.equal(data.elements.find(element => element.id === CINEMA.osmId).tags.name, CINEMA.name);
assert(map.buildings.some(shell => shell.buildingId === CINEMA.osmId));
const boundary = site.geometry.map(project);
const drivingSurfaces = ["asphalt", "kerb", "footpath"].flatMap(key => triangles(map.surfaces[key]))
  .filter(triangle => Math.abs(cross(...triangle)) > 1e-8);
const footprints = map.buildings.flatMap(shell => triangles(shell.footprint));
function clear(rect, obstacles, label) {
  const [a, b, c, d] = rect;
  for (const polygon of obstacles) {
    assert(intersectionArea([a, b, c], polygon) + intersectionArea([a, c, d], polygon) < 0.015, label);
  }
}
const corners = (u, v, w, d) => [[u - w / 2, v - d / 2], [u + w / 2, v - d / 2],
  [u + w / 2, v + d / 2], [u - w / 2, v + d / 2]];
const terminalParts = [
  corners(0, 0, TERMINAL.width + 0.26, TERMINAL.depth + 0.24),
  ...TERMINAL.buses.map(({ u, v }) => corners(u, v, 11.38, 3.32)),
];
for (const part of terminalParts) {
  const rect = part.map(([u, v]) => terminalPoint(u, v));
  assert(rect.every(point => insideRing(point, boundary)), "Terminal clears its mapped boundary");
  clear(rect, drivingSurfaces, "Terminal clears road and footpath");
  clear(rect, footprints, "Terminal clears the existing buildings");
}

const depot = map.buildings.find(shell => shell.buildingId === TERMINAL.depotShell);
const solid = new Mesh(toBufferGeometry(depot.geometry, three), new MeshBasicMaterial());
const world = (u, v) => {
  const { x, z } = terminalPoint(u, v);
  return new Vector3(x, 1.6, z);
};
const hallEntrance = world(2, 2.8);
const intoHall = world(2, 0).sub(hallEntrance).normalize();
assert.equal(new Raycaster(hallEntrance, intoHall, 0, 4.0).intersectObject(solid).length, 0, "Hall is open at walking height");
assert(new Raycaster(hallEntrance, intoHall, 0, 5.5).intersectObject(solid).length, "Hall has a solid rear wall");

const furniture = clutterSpots(map.buildings);
assert(furniture.length >= 4, "Furniture is present on several main fronts");
for (const { u, place } of furniture) {
  const rect = corners(u, 0.45, 1.90, 0.81).map(([x, z]) => new Vector3(x, 0, z).applyMatrix4(place));
  clear(rect, drivingSurfaces, "Furniture stays off the walking and driving lines");
}

const material = new MeshBasicMaterial({ vertexColors: true });
const buildings = createBuildings({ look: { surface: () => material } },
  map.buildings.filter(shell => shell.buildingId !== CORNER_SHOP.wall[0]));
const signMesh = buildings.object.children.find(child => child.name === "sign");
const sourceAtlas = makeSignAtlas();
const signUV = signMesh.geometry.getAttribute("uv");
for (const art of ["cinema", "ferry", "sunday", "rain", "tickets", "terminal", "bay1", "bay2"]) {
  const reference = sourceAtlas.placeArt(art, 1, 1).getAttribute("uv");
  assert(Array.from({ length: signUV.count / 6 }, (_, slot) => slot * 6).some(i =>
    Math.abs(reference.getX(0) - signUV.getX(i)) < 1e-6 && Math.abs(reference.getY(0) - signUV.getY(i)) < 1e-6), `Missing ${art}`);
}
const pieces = buildings.object.children.find(child => child.name === "Shop furniture");
assert(pieces?.isInstancedMesh && pieces.count > 0, "Furniture shares an instanced draw");
console.log(`PASS | Roof heights, terminal clearance and collision, cinema and terminal boards, ${furniture.length} furniture groups`);
