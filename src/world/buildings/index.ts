import { Group, Mesh } from "three/webgpu";
import type { Context, Part } from "../../core/types.ts";
import { addCornerShop } from "../street/cornerBuilding.ts";
import { Batch, random } from "../street/kit.ts";
import { CORNER_SHOP, SHOP_NAMES } from "./names.ts";
import { INVENTED_NAMES, makeSignAtlas } from "./signAtlas.ts";
import { dressWall, GOLDEN_DISH_ID } from "./facades.ts";
import type { Finish } from "./facades.ts";
import { buildingScheme } from "./paints.ts";
import type { GeometryBatch } from "./geometry.ts";
import { buildLandmark, LANDMARKS } from "./landmarks.ts";
import { CINEMA } from "./placeArt.ts";
import { CINEMA_FINISH, dressPlaceFront, PLACE_FRONTS } from "./placeFronts.ts";
import { distanceToShell, flatRoof, pitchedRoof } from "./roofs.ts";
import type { Shell, Wall } from "./shells.ts";
import { dressTerminal } from "./terminal.ts";
import { TERMINAL } from "./terminalLayout.ts";
import { walkIns } from "./shells.ts";

const FINISHES: Finish[] = [
  { surface: "wallWhite", tint: [0.98, 0.98, 0.95] }, // Dirty white
  { surface: "wallWhite", tint: [1.00, 0.88, 0.69] }, // Cream
  { surface: "wallWhite", tint: [0.88, 0.70, 0.48] }, // Faded ochre
  { surface: "wallWhite", tint: [0.76, 0.89, 0.74] }, // Pale green
  { surface: "wallWhite", tint: [0.76, 0.88, 0.96] }, // Pale blue
  { surface: "concrete", tint: [0.98, 0.99, 1.02] }, // Exposed concrete
];

const REGIONAL = new Set(["wallWhite", "concrete", "window", "metalDark"]);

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
  const namedShells = new Set(SHOP_NAMES.map(sign => sign.wall[0]));
  const nearFronts: Wall[] = [], outerFronts: Wall[] = [];
  for (const shell of shells) {
    if (shell.name || namedShells.has(shell.buildingId) || shell.buildingId === CORNER_SHOP.wall[0]) continue;
    const distance = distanceToShell(shell);
    if (distance > 100) continue;
    const fronts = distance <= 60 ? nearFronts : outerFronts;
    for (const wall of shell.walls.slice(0, shell.rings[0].length)) {
      if (wall.facesRoad && wall.distanceToRoad < 16 && Math.hypot(wall.a.x - wall.b.x, wall.a.z - wall.b.z) > 2.5) {
        fronts.push(wall);
      }
    }
  }
  const inventedSigns = new Map<Wall, number[]>();
  let nextInvented = 0;
  const assignInvented = (wall: Wall) => {
    if (nextInvented >= INVENTED_NAMES.length) return;
    const art = SHOP_NAMES.length + 1 + nextInvented++;
    const list = inventedSigns.get(wall);
    if (list) list.push(art);
    else inventedSigns.set(wall, [art]);
  };
  for (const wall of [...nearFronts, ...outerFronts]) assignInvented(wall);
  // Give remaining invented Malayalam+English boards to wide multi-bay near fronts (skip PLACE_FRONTS which centers unsigned boards).
  for (const wall of nearFronts) {
    if (PLACE_FRONTS.has(wall.buildingId)) continue;
    const w = Math.hypot(wall.a.x - wall.b.x, wall.a.z - wall.b.z);
    if (w >= 6.8) assignInvented(wall);
    if (w >= 10.5) assignInvented(wall);
  }

  for (const shell of shells) {
    const rand = random(shell.buildingId);
    const civil = shell.buildingId === 532563629;
    const goldenDish = shell.buildingId === GOLDEN_DISH_ID;
    // The invented rows stand almost wall to wall: only their fronts are worth bars, shutter ribs and pipes.
    const mapped = shell.buildingId < 9_000_000 || shell.buildingId > 100_000_000;
    const distance = distanceToShell(shell);
    const near60 = distance <= 60;
    const within100 = distance <= 100;
    const floors = Math.max(1, Math.round(shell.height / 3.4));
    // Keep the seeded finish and roof choices stable for existing shells, Golden Dish untouched.
    const original = civil ? FINISHES[1] : FINISHES[Math.floor(rand(0, FINISHES.length))];
    const place = PLACE_FRONTS.get(shell.buildingId);
    const scheme = goldenDish ? undefined : buildingScheme(shell.buildingId, civil);
    const finish: Finish = place ? { surface: "wallWhite", tint: place.paint }
      : shell.buildingId === CINEMA.osmId ? CINEMA_FINISH
      : goldenDish || !scheme ? original
      : { surface: scheme.surface, tint: scheme.primary };
    const pitched = civil || (floors === 1 && rand() < 0.55);
    const tiled = civil || rand() < 0.48;
    const eaves = shell.height - (civil ? 1.86 : 0.77);
    const roofDeck = shell.height - Math.min(0.52, shell.height * 0.12);
    const outer = shell.rings[0].length;
    const centre = shell.rings[0].reduce((p, q) => ({ x: p.x + q.x / outer, z: p.z + q.z / outer }), { x: 0, z: 0 });
    const batch = region(centre.x, centre.z);
    rand();
    for (const [index, wall] of shell.walls.entries()) {
      const exterior = index < outer;
      const real = SHOP_NAMES.flatMap((sign, art) => sign.wall[0] === shell.buildingId && sign.wall[1] === index ? [{ art, point: sign.point }] : []);
      const invented = inventedSigns.get(wall);
      const signs: { art: number; point?: { x: number; z: number } }[] = invented === undefined
        ? real
        : [...real, ...invented.map(art => ({ art }))];
      if (exterior && dressPlaceFront(batch, wall, index, pitched ? eaves : shell.height, signs, atlas)) continue;
      dressWall(batch, wall, {
        backdrop: walkIns.get(shell.buildingId) === index ? backdrop : undefined,
        finish, floors, height: pitched ? eaves : shell.height, parapet: !pitched,
        detail: near60 && exterior && (wall.facesRoad || mapped && distance < 42) && (mapped || distance <= 52),
        civil: civil && exterior,
        atlas, signs,
        wallIndex: index,
        near60,
        within100,
        scheme,
      }, rand);
    }
    if (pitched) pitchedRoof(batch, shell, eaves, tiled, civil);
    else if (shell.buildingId === CINEMA.osmId) flatRoof(batch, shell, shell.height - 0.18, finish, false, () => 0.99);
    else flatRoof(batch, shell, roofDeck, finish, near60 && distance <= 48, rand);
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
