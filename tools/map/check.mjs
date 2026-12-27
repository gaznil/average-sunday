import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildMap } from '../../src/world/map/index.ts';
import { cross, intersectionArea, signedArea, triangles } from '../../src/world/map/mesh.ts';

const data = JSON.parse(readFileSync(new URL('../../data/osm-caltex.json', import.meta.url), 'utf8'));
const { surfaces, buildings, circleCenter, rawConflict } = buildMap(data);
assert(circleCenter, 'Missing the Caltex circle');
const centerError = Math.hypot(circleCenter.x, circleCenter.z);
console.log(`Circle centre offset: ${centerError.toFixed(3)} m`);
assert(centerError <= 0.5, 'Circle centre is more than 0.5 m from the origin');

function finiteMesh(mesh, name) {
  assert.equal(mesh.positions.length % 9, 0, name);
  assert.equal(mesh.uvs.length, mesh.positions.length / 3 * 2, name);
  assert(mesh.positions.every(Number.isFinite) && mesh.uvs.every(Number.isFinite), `Non-finite mesh: ${name}`);
}

function bounds(triangle) {
  const xs = triangle.map(p => p.x), zs = triangle.map(p => p.z);
  return { triangle, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

function overlap(a, b) {
  if (a.minX >= b.maxX || a.maxX <= b.minX || a.minZ >= b.maxZ || a.maxZ <= b.minZ) return 0;
  return intersectionArea(a.triangle, b.triangle);
}

function closed(mesh, id) {
  const vertices = [];
  for (let i = 0; i < mesh.positions.length; i += 3) vertices.push(mesh.positions.slice(i, i + 3).join(','));
  const edges = new Map();
  for (let i = 0; i < vertices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = vertices[i + j], b = vertices[i + (j + 1) % 3];
      assert.notEqual(a, b, `Collapsed shell edge: ${id}`);
      const forward = a < b;
      const key = forward ? `${a} / ${b}` : `${b} / ${a}`;
      const edge = edges.get(key) ?? { count: 0, balance: 0 };
      edge.count++;
      edge.balance += forward ? 1 : -1;
      edges.set(key, edge);
    }
  }
  for (const [key, { count, balance }] of edges) {
    assert(count === 2 && balance === 0, `Open or non-manifold shell ${id}: ${key}`);
  }
}

let total = 0;
for (const [name, mesh] of Object.entries(surfaces)) {
  finiteMesh(mesh, name);
  assert(mesh.positions.length, `Empty ${name} surface`);
  for (const triangle of triangles(mesh)) {
    const area = cross(...triangle);
    assert(name === 'kerb' ? area <= 0 : area < 0, `Downward or degenerate ${name} triangle`);
  }
  total += mesh.positions.length / 9;
}
finiteMesh(rawConflict, 'raw conflicts');
const road = triangles(surfaces.asphalt).map(bounds).sort((a, b) => a.minX - b.minX);
let selfOverlap = 0;
for (let i = 0; i < road.length; i++) {
  for (let j = i + 1; j < road.length && road[j].minX < road[i].maxX; j++) {
    selfOverlap += overlap(road[i], road[j]);
  }
}
assert(selfOverlap < 0.01, `Duplicate asphalt area: ${selfOverlap.toFixed(3)} m²`);
const raw = triangles(rawConflict).map(bounds);
const overlaps = [], sourceConflicts = [];
assert(buildings.length, 'Missing building shells');
for (const building of buildings) {
  const { buildingId: id, geometry, footprint, height, rings, walls } = building;
  finiteMesh(geometry, `shell ${id}`);
  finiteMesh(footprint, `footprint ${id}`);
  assert(Number.isFinite(height) && height > 0);
  assert.equal(walls.length, rings.flat().length);
  for (const { a, b, outwardNormal, distanceToRoad } of walls) {
    assert([a.x, a.z, b.x, b.z, outwardNormal.x, outwardNormal.z, distanceToRoad].every(Number.isFinite));
    assert(Math.abs(Math.hypot(outwardNormal.x, outwardNormal.z) - 1) < 1e-6);
  }
  closed(geometry, id);
  const footprintTriangles = triangles(footprint).map(bounds);
  const expectedArea = rings.reduce((sum, ring) => sum + signedArea(ring), 0);
  const capArea = footprintTriangles.reduce((sum, { triangle }) => sum - cross(...triangle) / 2, 0);
  assert(Math.abs(expectedArea - capArea) < 0.01, `Incorrect cap area for ${id}`);
  let area = 0, rawArea = 0;
  for (const face of footprintTriangles) {
    for (const triangle of road) area += overlap(face, triangle);
    for (const triangle of raw) rawArea += overlap(face, triangle);
  }
  if (area > 1) overlaps.push(`${id} (${area.toFixed(2)} m²)`);
  if (rawArea > 0.005) sourceConflicts.push(`${id} (${rawArea.toFixed(2)} m²)`);
  total += geometry.positions.length / 9;
}

console.log(`Finite coordinates, upward road faces, and no duplicate asphalt: pass`);
console.log(`Closed shells: ${buildings.length}`);
console.log(`Raw road/footprint conflicts before trimming: ${sourceConflicts.join(', ') || 'none'}`);
console.log(`Final overlaps > 1 m²: ${overlaps.join(', ') || 'none'}`);
console.log(`Total rendered triangles: ${total.toLocaleString('en-US')}`);
assert.equal(overlaps.length, 0, 'Building footprint overlaps exceed 1 m²');
