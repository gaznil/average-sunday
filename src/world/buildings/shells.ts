import { Earcut } from 'three/src/extras/Earcut.js';
import { MeshBuilder, signedArea } from '../map/mesh.ts';
import type { MeshData } from '../map/mesh.ts';
import { closestPoint, isPath } from '../map/parse.ts';
import type { Footprint, MapData, Point } from '../map/parse.ts';
import { MILMA_OPENING, PINK_FRONT, PINK_ROOF, PINK_ROW_ID, pinkPoint, pinkRing } from './pinkLayout.ts';
import { MEASURED } from './measured.ts';
import { TERMINAL, terminalCollision } from './terminalLayout.ts';

/** Golden Dish is owned by the hotel lane and keeps its existing height. */
export const GOLDEN_DISH_ID = 1130886743;

/** A feature can supply the ground floor collision for one signed shop before worldFor runs. */
export const walkIns = new Map<number, number>();

export interface Wall {
  buildingId: number;
  a: Point;
  b: Point;
  height: number;
  outwardNormal: Point;
  facesRoad: boolean;
  distanceToRoad: number;
}

export interface Shell {
  buildingId: number;
  name?: string;
  height: number;
  rings: Point[][];
  walls: Wall[];
  geometry: MeshData;
  footprint: MeshData;
}

function floorsFor(id: number, area: number): number {
  const seed = (Math.imul(id ^ (id >>> 16), 0x45d9f3b) >>> 0) / 2 ** 32;
  if (area < 45) return 1;
  if (area < 140) return 1 + Math.floor(seed * 2);
  if (area < 320) return 1 + Math.floor(seed * 3);
  return 2 + Math.floor(seed * 2);
}

function orientedRings(building: Footprint): Point[][] {
  return building.rings.map((ring, i) => (signedArea(ring) > 0) === (i === 0) ? ring : ring.slice().reverse());
}

export function buildShells(data: MapData): Shell[] {
  const segments = data.roads.filter(road => !isPath(road)).flatMap(road =>
    road.points.slice(1).map((b, i) => ({ a: road.points[i], b, half: road.width / 2 })));

  // A retired generated lot reserves its index without producing a shell.
  return data.buildings.filter(building => building.rings[0]?.length >= 3).map(building => {
    const pink = building.id === PINK_ROW_ID;
    const rings = pink ? [pinkRing] : orientedRings(building);
    const area = rings.reduce((sum, ring) => sum + signedArea(ring), 0);
    const measured = building.id !== GOLDEN_DISH_ID && building.levels === undefined ? MEASURED[building.id] : undefined;
    const height = pink ? PINK_ROOF : measured !== undefined
      ? Math.max(3.0, measured)
      : (building.levels ?? floorsFor(building.id, area)) * 3.4;
    const mesh = new MeshBuilder(), footprint = new MeshBuilder();
    const walls: Wall[] = [];
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const outwardNormal = { x: (b.z - a.z) / length, z: (a.x - b.x) / length };
        const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
        let distanceToRoad = Number.MAX_VALUE;
        let facesRoad = false;
        for (const segment of segments) {
          const near = closestPoint(mid, segment.a, segment.b);
          const dx = near.x - mid.x, dz = near.z - mid.z;
          const centerDistance = Math.hypot(dx, dz);
          const edgeDistance = Math.max(0, centerDistance - segment.half);
          if (edgeDistance >= distanceToRoad) continue;
          distanceToRoad = edgeDistance;
          facesRoad = ring === rings[0] && dx * outwardNormal.x + dz * outwardNormal.z > centerDistance * 0.25;
        }
        if (pink && walls.length === PINK_FRONT) {
          const { left, right, height: head } = MILMA_OPENING;
          mesh.wall(a, pinkPoint(right), 0, height);
          mesh.wall(pinkPoint(right), pinkPoint(left), head, height);
          mesh.wall(pinkPoint(left), b, 0, height);
        } else if (walkIns.get(building.id) !== walls.length) mesh.wall(a, b, 0, height);
        walls.push({ buildingId: building.id, a, b, height, outwardNormal, facesRoad, distanceToRoad });
      }
    }
    const points = rings.flat();
    let offset = 0;
    const starts = rings.map(ring => {
      const start = offset;
      offset += ring.length;
      return start;
    });
    const indices = Earcut.triangulate(points.flatMap(p => [p.x, p.z]), starts.slice(1));
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = indices.slice(i, i + 3).map(index => points[index]);
      mesh.flat(a, b, c, height);
      mesh.flat(a, b, c, 0, false);
      footprint.flat(a, b, c, 0);
    }
    const geometry = mesh.finish();
    return { buildingId: building.id, name: building.name, height, rings, walls,
      geometry: building.id === TERMINAL.depotShell ? terminalCollision(geometry) : geometry,
      footprint: footprint.finish() };
  });
}
