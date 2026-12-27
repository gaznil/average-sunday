import type * as Three from 'three';
import { INFILL } from '../buildings/infill.ts';
import { buildShells } from '../buildings/shells.ts';
import type { MeshData } from './mesh.ts';
import { parseMap } from './parse.ts';
import type { OsmData } from './parse.ts';
import { buildRoads } from './roads.ts';

export type { MeshData } from './mesh.ts';
export type { OsmData, MapData, Point } from './parse.ts';

/** Invented buildings for empty plots. They become solid and get walls and signs like the mapped ones. */
const infill = INFILL.map(({ levels, ring }, i) => ({ id: 9_000_001 + i * 7919, levels, rings: [ring.map(([x, z]) => ({ x, z }))] }));

export function buildMap(data: OsmData) {
  const map = parseMap(data);
  return { ...buildRoads(map), buildings: buildShells({ ...map, buildings: [...map.buildings, ...infill] }) };
}

type ThreeGeometry = Pick<typeof Three, 'BufferGeometry' | 'BufferAttribute'>;

export function toBufferGeometry(mesh: MeshData, THREE: ThreeGeometry): Three.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(mesh.uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function toSurfaceGeometries(surfaces: ReturnType<typeof buildMap>['surfaces'], THREE: ThreeGeometry) {
  return {
    asphalt: toBufferGeometry(surfaces.asphalt, THREE),
    kerb: toBufferGeometry(surfaces.kerb, THREE),
    footpath: toBufferGeometry(surfaces.footpath, THREE),
    soil: toBufferGeometry(surfaces.soil, THREE),
    marking: toBufferGeometry(surfaces.marking, THREE),
  };
}
