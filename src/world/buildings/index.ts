import { Box3, Group, Mesh, Vector3 } from "three/webgpu";
import type { Context, Part } from "../../core/types.ts";
import { closestPoint, insideRing } from "../map/parse.ts";
import { addCornerShop } from "../street/cornerBuilding.ts";
import { Batch, matrix, random, box } from "../street/kit.ts";
import { building } from "../street/placements.ts";
import { CORNER_SHOP, SHOP_NAMES } from "./names.ts";
import { INVENTED_NAMES, makeSignAtlas } from "./signAtlas.ts";
import { bayCountFor, bayKindFor, boardDimensions } from "./bays.ts";
import { buildClutter } from "./clutter.ts";
import { dressWall } from "./facades.ts";
import type { Finish } from "./facades.ts";
import { buildingScheme, hashSeed, SE_CORNER_ID } from "./paints.ts";
import { facade, wallFrame } from "./geometry.ts";
import type { GeometryBatch } from "./geometry.ts";
import { buildLandmark, LANDMARKS } from "./landmarks.ts";
import { CINEMA } from "./placeArt.ts";
import { CINEMA_FINISH, dressPlaceFront, PLACE_FRONTS } from "./placeFronts.ts";
import { distanceToShell, flatRoof, pitchedRoof } from "./roofs.ts";
import type { Shell, Wall } from "./shells.ts";
import { dressTerminal } from "./terminal.ts";
import { TERMINAL } from "./terminalLayout.ts";
import { GOLDEN_DISH_ID, walkIns } from "./shells.ts";

const FINISHES: Finish[] = [
  { surface: "wallWhite", tint: [0.98, 0.98, 0.95] }, // Dirty white
  { surface: "wallWhite", tint: [1.00, 0.88, 0.69] }, // Cream
  { surface: "wallWhite", tint: [0.88, 0.70, 0.48] }, // Faded ochre
  { surface: "wallWhite", tint: [0.76, 0.89, 0.74] }, // Pale green
  { surface: "wallWhite", tint: [0.76, 0.88, 0.96] }, // Pale blue
  { surface: "concrete", tint: [0.98, 0.99, 1.02] }, // Exposed concrete
];

const REGIONAL = new Set(["wallWhite", "concrete", "window", "metalDark"]);

// B24, house A. The library shares the upper storeys but keeps its own ground floor.
function coffeeFront(batch: GeometryBatch, wall: Wall, index: number, atlas: ReturnType<typeof makeSignAtlas>) {
  const { width: w, place } = wallFrame(wall);
  const { face, solid } = facade(batch, place);
  const trim = "#ac392f", plaster = "#eeeada";
  function block(x: number, y: number, z: number, width: number, h: number, d: number, colour: string) {
    batch.add(atlas.material, atlas.solid(box(width, h, d, [x, y, z]), colour), 1, place);
  }
  const mid = w / 2;
  const open = index === 1 && walkIns.get(wall.buildingId) === index;
  if (open) {
    const x = w / 4;
    for (const [a,b] of [[0,x-1.2],[x+1.2,x+1.9],[x+4.26,w]]) block((a+b)/2,1.25,-.07,b-a,2.5,.14,plaster);
    block(mid,3,-.07,w,1,.14,plaster);
    for (const edge of [x-1.23,x+1.23]) block(edge,1.25,-.06,.08,2.5,.22,trim);
    block(x,2.47,-.06,2.54,.06,.22,trim);
    block(x+3.08,.4,-.07,2.36,.8,.14,plaster);
    for (const u of [1.9,2.69,3.47,4.26]) block(x+u,1.65,-.05,.046,1.7,.21,"#463a36");
    block(x+3.08,.8,0,2.49,.09,.36,trim);
    // Keep the dark shell behind the glazing when the dining room is culled.
    face("wallGrey", 0, w-.07, 0, 3.35, -10.1, .14);
    for (const u of [.03,w-.09]) solid("wallGrey",.04,3.35,10.1,[u,1.675,-5.05],.14);
    solid("wallGrey",w-.1,.04,10.1,[mid-.04,3.33,-5.05],.14);
  } else if (index !== 2) block(mid,1.75,-.07,w,3.5,.14,plaster);
  if (index === 1) {
    const art = SHOP_NAMES.findIndex(s => s.wall[0] === wall.buildingId && s.wall[1] === index);
    block(mid,2.97,.095,w,.88,.19,"#861e1c");
    batch.add(atlas.material,atlas.board(art,w-.06,.81).translate(mid,2.97,.196),1,place);
    block(mid,2.52,.11,w,.06,.24,"#8a2924");
  }
  block(mid,7,-.07,w,7,.14,plaster);
  const bays = Math.round(w / 2.35), pitch = w / bays;
  for (const y of [5.09,8.55]) {
    block(mid,y+1.72,.03,w,.13,.16,"#d6d2bf");
    for (let i=0;i<bays;i++) {
      const x = (i+.5)*pitch, span = pitch*.72;
      face("window",x-span/2,x+span/2,y-.76,y+.76,.02,[.61,.84,1.02]);
      for (const s of [-1,1]) {
        block(x+s*span/2,y,.1,.13,1.63,.24,trim);
        block(x,y+s*.78,.13,span+.16,.14,.32,trim);
      }
      block(x,y,.06,.045,1.45,.08,"#493837");
      block(x,y+.37,.06,span-.1,.044,.08,"#493837");
    }
  }
}

/** Compute world-space Box3 of a local board rectangle with a safety padding margin. */
function boardWorldBox(place: ReturnType<typeof wallFrame>["place"], x: number, y: number, w: number, h: number, z: number, pad = 0.08): Box3 {
  const hw = w / 2, hh = h / 2;
  const corners = [
    new Vector3(x - hw, y - hh, z),
    new Vector3(x + hw, y - hh, z),
    new Vector3(x + hw, y + hh, z),
    new Vector3(x - hw, y + hh, z),
  ];
  for (const c of corners) c.applyMatrix4(place);
  return new Box3().setFromPoints(corners).expandByScalar(pad);
}

/** The core already makes each map shell solid. Return colliders for the four additions. */
export function createBuildings(ctx: Context, shells: Shell[]): Part {
  const object = new Group();
  object.name = "Buildings";
  const shared = new Batch();
  const quarters = [new Batch(), new Batch(), new Batch(), new Batch()];
  const region = (x: number, z: number): GeometryBatch => ({
    add(key, geometry, tint, transform) {
      const local = quarters[(x < 0 ? 0 : 1) + (z < 0 ? 0 : 2)];
      (typeof key === "string" && REGIONAL.has(key) ? local : shared).add(key, geometry, tint, transform);
    },
  });
  const atlas = makeSignAtlas();
  // Append the old picture to the sign batch last. Shorten its draw range up close.
  const last: (() => void)[] = [];
  let vertices = 0;
  const backdrop: GeometryBatch = { add(key, g, tint, place) {
    vertices += g.index?.count ?? g.attributes.position.count;
    last.push(() => shared.add(key, g, tint, place));
  }};

  // Precompute per-shell roof / floor geometry metadata so sign assignment matches rendering exactly.
  interface ShellMeta {
    shell: Shell;
    rand: ReturnType<typeof random>;
    civil: boolean;
    goldenDish: boolean;
    distance: number;
    near45: boolean;
    near60: boolean;
    within100: boolean;
    floors: number;
    finish: Finish;
    scheme: ReturnType<typeof buildingScheme> | undefined;
    pitched: boolean;
    tiled: boolean;
    eaves: number;
    roofDeck: number;
    wallHeight: number;
    storey: number;
    band: number;
  }

  const metas: ShellMeta[] = shells.map((shell) => {
    const rand = random(shell.buildingId);
    const civil = shell.buildingId === 532563629;
    const goldenDish = shell.buildingId === GOLDEN_DISH_ID;
    const distance = distanceToShell(shell);
    const near45 = distance <= 45;
    const near60 = distance <= 60;
    const within100 = distance <= 100;
    const floors = Math.max(1, Math.round(shell.height / 3.4));
    const original = civil ? FINISHES[1] : FINISHES[Math.floor(rand(0, FINISHES.length))];
    const place = PLACE_FRONTS.get(shell.buildingId);
    const scheme = goldenDish ? undefined : buildingScheme(shell.buildingId, civil);
    const finish: Finish = place ? { surface: "wallWhite", tint: place.paint }
      : shell.buildingId === CINEMA.osmId ? CINEMA_FINISH
      : goldenDish || !scheme ? original
      : { surface: scheme.surface, tint: scheme.primary };
    // Keep short 1-storey roofs (< 3.3 m, e.g. fuel canopy) flat so OSM signs have full headroom.
    const pitched = civil || (floors === 1 && shell.height >= 3.3 && rand() < 0.55);
    const tiled = civil || rand() < 0.48;
    const eaves = shell.height - (civil ? 1.86 : 0.77);
    const roofDeck = shell.height - Math.min(0.52, shell.height * 0.12);
    const wallHeight = pitched ? eaves : shell.height;
    const roofBand = !pitched ? Math.min(0.52, wallHeight * 0.12) : 0;
    const storey = (wallHeight - roofBand) / floors;
    const band = civil ? 0 : Math.min(0.84, Math.max(0.54, storey * 0.24));
    rand();
    return {
      shell, rand, civil, goldenDish, distance, near45, near60, within100,
      floors, finish, scheme, pitched, tiled, eaves, roofDeck, wallHeight, storey, band,
    };
  });

  // Track world-space bounding boxes of every sign board so no two signs ever intersect.
  const reservedBoxes: Box3[] = [];
  if (!shells.some(shell => shell.buildingId === CORNER_SHOP.wall[0])) {
    const world = matrix([building.x, 0, building.z], building.yaw);
    const [cx, cy, cz] = CORNER_SHOP.local;
    const boardAt = matrix([cx, cy, cz], -Math.PI / 2).premultiply(world);
    reservedBoxes.push(boardWorldBox(boardAt, 0, 0, 3.05, 0.66, 0, 0.12));
  }

  // First reserve real OSM signs and prepare per-wall bay sign maps.
  const wallBaySigns = new Map<Wall, Map<number, { art: number; isReal: boolean }>>();
  const placeFrontInvented = new Map<Wall, number[]>();

  interface CandidateWall {
    meta: ShellMeta;
    wall: Wall;
    wallIndex: number;
    dist: number;
    isPlaceFront: boolean;
  }
  const candidates: CandidateWall[] = [];

  for (const meta of metas) {
    const { shell, civil, goldenDish, near45, storey, band, wallHeight } = meta;
    const outer = shell.rings[0].length;
    const plan = PLACE_FRONTS.get(shell.buildingId);
    for (let index = 0; index < outer; index++) {
      const wall = shell.walls[index];
      const real = SHOP_NAMES.flatMap((sign, art) =>
        sign.wall[0] === shell.buildingId && sign.wall[1] === index ? [{ art, point: sign.point }] : []);
      const { width, place } = wallFrame(wall);
      const isSeCornerSide = shell.buildingId === SE_CORNER_ID && index === 2;
      const isSeCorner = shell.buildingId === SE_CORNER_ID && (index === 2 || index === 3);
      const handledByPlace = (plan !== undefined && !(plan.style === "civil" && index !== 22)
        && !(plan.style === "shops" && real.length === 0)) || shell.buildingId === CINEMA.osmId;

      if (real.length > 0 && !handledByPlace && !goldenDish && !walkIns.has(shell.buildingId) && width >= 1.65) {
        const count = bayCountFor(shell.buildingId, index, width, civil, near45 || isSeCorner, real.length);
        const bay = width / count;
        const map = new Map<number, { art: number; isReal: boolean }>();
        for (const sign of real) {
          const along = ((sign.point.x - wall.b.x) * (wall.a.x - wall.b.x)
            + (sign.point.z - wall.b.z) * (wall.a.z - wall.b.z)) / width;
          const slots = Array.from({ length: count }, (_, k) => k).filter(k => !map.has(k));
          slots.sort((p, q) => Math.abs((p + 0.5) * bay - along) - Math.abs((q + 0.5) * bay - along));
          if (slots[0] !== undefined) {
            const slot = slots[0];
            map.set(slot, { art: sign.art, isReal: true });
            const baySeed = hashSeed(shell.buildingId, index * 31 + slot, 7);
            const dims = boardDimensions({
              bayIndex: slot, bayCount: count, start: slot * bay, end: (slot + 1) * bay,
              storey, band, baySeed, isRealSign: true,
            });
            reservedBoxes.push(boardWorldBox(place, dims.x, dims.y, dims.w, dims.h, 0.20));
          }
        }
        wallBaySigns.set(wall, map);
      } else if (real.length > 0 && handledByPlace && width >= 1.55) {
        const pfFloors = Math.max(1, Math.round(wallHeight / 3.4));
        const pfStep = wallHeight / pfFloors;
        const style = plan?.style;
        const glassWall = style === "bank" || style === "electronics";
        const signH = style === "electronics" ? Math.min(0.76, pfStep * 0.24) : Math.min(0.60, pfStep * 0.20);
        const pfBand = style === "civil" ? 2.55 : Math.min(2.96, pfStep - signH * 0.5 - 0.14);
        for (const sign of real) {
          const size = Math.min(width - 0.64, glassWall ? 6.65 : style === "civil" || style === "lattice" ? 5.9 : 4.55);
          const along = ((sign.point.x - wall.b.x) * (wall.a.x - wall.b.x)
            + (sign.point.z - wall.b.z) * (wall.a.z - wall.b.z)) / width;
          const x = Math.min(width - size / 2 - 0.24, Math.max(size / 2 + 0.24, along));
          reservedBoxes.push(boardWorldBox(place, x, pfBand, size, signH, 0.168));
        }
      }

      // Skip buildings that should not receive invented signs.
      if (goldenDish || walkIns.has(shell.buildingId) || shell.buildingId === CORNER_SHOP.wall[0]
        || shell.buildingId === CINEMA.osmId || civil) continue;
      if (!wall.facesRoad && !isSeCornerSide) continue;
      if (width < 2.2) continue;
      const mx = (wall.a.x + wall.b.x) / 2, mz = (wall.a.z + wall.b.z) / 2;
      const wallDist = Math.hypot(mx, mz);
      if (wallDist > 105 || (wall.distanceToRoad >= 22 && !isSeCornerSide)) continue;
      if (handledByPlace && (real.length > 0 || shell.name || (plan?.style !== "green" && plan?.style !== "pink"))) continue;
      candidates.push({ meta, wall, wallIndex: index, dist: wallDist, isPlaceFront: handledByPlace });
    }
  }

  // Sort strictly closest to the circle first so EVERY open shop readable from 40 m gets a unique real name!
  candidates.sort((a, b) => a.dist - b.dist);

  let nextInvented = 0;
  const takeBox = (box: Box3): boolean => {
    if (reservedBoxes.some(other => box.intersectsBox(other))) return false;
    reservedBoxes.push(box);
    return true;
  };

  for (const { meta, wall, wallIndex, isPlaceFront } of candidates) {
    if (nextInvented >= INVENTED_NAMES.length) break;
    const { shell, civil, near45, floors, storey, band, wallHeight } = meta;
    const { width, place } = wallFrame(wall);
    const isSeCorner = shell.buildingId === SE_CORNER_ID && (wallIndex === 2 || wallIndex === 3);

    if (isPlaceFront) {
      // One centered sign on unsigned green/pink place fronts (exact size & height match with placeFronts.ts).
      const pfFloors = Math.max(1, Math.round(wallHeight / 3.4));
      const pfStep = wallHeight / pfFloors;
      const signH = Math.min(0.60, pfStep * 0.20);
      const pfBand = Math.min(2.96, pfStep - signH * 0.5 - 0.14);
      const size = Math.min(width - 0.64, 4.55);
      if (size >= 1.0 && takeBox(boardWorldBox(place, width / 2, pfBand, size, signH, 0.168))) {
        placeFrontInvented.set(wall, [SHOP_NAMES.length + 1 + nextInvented++]);
      }
      continue;
    }

    const existing = wallBaySigns.get(wall) ?? new Map<number, { art: number; isReal: boolean }>();
    const count = bayCountFor(shell.buildingId, wallIndex, width, civil, near45 || isSeCorner, existing.size);
    if (!count) continue;
    const bay = width / count;

    for (let i = 0; i < count && nextInvented < INVENTED_NAMES.length; i++) {
      if (existing.has(i)) continue;
      const kind = bayKindFor(shell.buildingId, wallIndex, i, count, floors);
      if (kind === "shutter" || kind === "stair") continue;
      const baySeed = hashSeed(shell.buildingId, wallIndex * 31 + i, 7);
      const dims = boardDimensions({
        bayIndex: i, bayCount: count, start: i * bay, end: (i + 1) * bay,
        storey, band, baySeed, isRealSign: false,
      });
      if (dims.w < 0.72) continue;
      if (!takeBox(boardWorldBox(place, dims.x, dims.y, dims.w, dims.h, 0.20))) continue;
      existing.set(i, { art: SHOP_NAMES.length + 1 + nextInvented++, isReal: false });
    }
    if (existing.size) wallBaySigns.set(wall, existing);
  }

  // Precompute 2D outer bounds for fast neighbour proximity checks (< 1.2 m) on non-road side walls.
  const shellBounds = shells.map((shell) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of shell.rings[0]) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    return { minX, maxX, minZ, maxZ };
  });

  function hasCloseNeighbour(shell: Shell, wall: Wall): boolean {
    const nx = wall.outwardNormal.x, nz = wall.outwardNormal.z;
    const minX = Math.min(wall.a.x, wall.b.x) - 1.25;
    const maxX = Math.max(wall.a.x, wall.b.x) + 1.25;
    const minZ = Math.min(wall.a.z, wall.b.z) - 1.25;
    const maxZ = Math.max(wall.a.z, wall.b.z) + 1.25;

    const sampleBlocked = (t: number): boolean => {
      const px = wall.a.x + (wall.b.x - wall.a.x) * t;
      const pz = wall.a.z + (wall.b.z - wall.a.z) * t;
      const p = { x: px, z: pz };
      const probeNear = { x: px + nx * 0.35, z: pz + nz * 0.35 };
      const probeFar = { x: px + nx * 1.05, z: pz + nz * 1.05 };
      for (let s = 0; s < shells.length; s++) {
        const other = shells[s];
        if (other.buildingId === shell.buildingId) continue;
        const b = shellBounds[s];
        if (b.maxX < minX || b.minX > maxX || b.maxZ < minZ || b.minZ > maxZ) continue;
        const ring = other.rings[0];
        if (insideRing(probeNear, ring) || insideRing(probeFar, ring)) return true;
        for (let i = 0; i < ring.length; i++) {
          const near = closestPoint(p, ring[i], ring[(i + 1) % ring.length]);
          const dx = near.x - px, dz = near.z - pz;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.2 && dx * nx + dz * nz > Math.max(0.02, dist * 0.25)) return true;
        }
      }
      return false;
    };

    return sampleBlocked(0.5) || (sampleBlocked(0.25) && sampleBlocked(0.75));
  }

  // Build every shell's facades and roofs.
  for (const meta of metas) {
    const {
      shell, rand, civil, goldenDish, distance, near45, near60, within100,
      floors, finish, scheme, pitched, tiled, eaves, roofDeck, wallHeight,
    } = meta;
    const outer = shell.rings[0].length;
    const centre = shell.rings[0].reduce((p, q) => ({ x: p.x + q.x / outer, z: p.z + q.z / outer }), { x: 0, z: 0 });
    const batch = region(centre.x, centre.z);

    for (const [index, wall] of shell.walls.entries()) {
      const exterior = index < outer;
      const real = SHOP_NAMES.flatMap((sign, art) =>
        sign.wall[0] === shell.buildingId && sign.wall[1] === index ? [{ art, point: sign.point }] : []);
      const pfInv = placeFrontInvented.get(wall);
      const signs: { art: number; point?: { x: number; z: number } }[] = pfInv
        ? [...real, ...pfInv.map(art => ({ art }))]
        : real;
      const within130 = exterior && distance <= 130;
      const needsNeighbourCheck = within130 && !wall.facesRoad && signs.length === 0
        && Math.hypot(wall.b.x - wall.a.x, wall.b.z - wall.a.z) > 2.5;
      const closeNeighbour = needsNeighbourCheck ? hasCloseNeighbour(shell, wall) : false;
      if (shell.buildingId === 884260855) {
        coffeeFront(batch, wall, index, atlas);
        if (index === 2) dressPlaceFront(batch, wall, index, 3.5, signs, atlas);
        continue;
      }
      if (exterior && dressPlaceFront(batch, wall, index, wallHeight, signs, atlas, { within130, closeNeighbour })) continue;
      const isSeCornerSide = shell.buildingId === SE_CORNER_ID && index === 2;
      dressWall(batch, wall, {
        backdrop: walkIns.get(shell.buildingId) === index ? backdrop : undefined,
        finish,
        floors,
        height: wallHeight,
        parapet: !pitched,
        detail: exterior && (goldenDish ? distance <= 75 : near45 && (wall.facesRoad || isSeCornerSide)),
        civil: civil && exterior,
        atlas,
        signs,
        baySigns: wallBaySigns.get(wall),
        wallIndex: index,
        near45: near45 && exterior,
        near60: near60 && exterior,
        within100,
        within130,
        closeNeighbour,
        scheme,
      }, rand);
    }
    if (pitched) pitchedRoof(batch, shell, eaves, tiled, civil, !near60);
    else if (shell.buildingId === CINEMA.osmId) flatRoof(batch, shell, shell.height - 0.18, finish, false, () => 0.99);
    else flatRoof(batch, shell, roofDeck, finish, near45 && distance <= 45, rand);
  }

  if (shells.some(shell => shell.buildingId === TERMINAL.depotShell)) {
    dressTerminal(region(TERMINAL.x, TERMINAL.z), atlas);
  }

  const colliders = (Object.keys(LANDMARKS) as (keyof typeof LANDMARKS)[]).flatMap(name => {
    const { x, z } = LANDMARKS[name];
    return buildLandmark(region(x, z), name);
  });
  if (!shells.some(shell => shell.buildingId === CORNER_SHOP.wall[0])) addCornerShop(shared, atlas);
  atlas.finish();
  const clutter = buildClutter(ctx.look, shared, shells);
  if (clutter) object.add(clutter);
  for (const append of last) append();
  shared.build(ctx.look, object);
  const labels = ["Northwest", "Northeast", "Southwest", "Southeast"];
  quarters.forEach((batch, index) => {
    const group = batch.build(ctx.look);
    group.name = labels[index];
    object.add(group);
  });
  for (const mesh of object.children) {
    if ("material" in mesh && mesh.material === atlas.material && "castShadow" in mesh) {
      mesh.castShadow = mesh.receiveShadow = false;
      if (vertices && mesh instanceof Mesh) {
        const g = mesh.geometry;
        object.userData.showBackdrop = (show: boolean) => g.setDrawRange(0, g.attributes.position.count - (show ? 0 : vertices));
      }
    }
    if (mesh.name === "contact" || mesh.name === "spill") mesh.castShadow = false;
  }
  return { object, colliders };
}
