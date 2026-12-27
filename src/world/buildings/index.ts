import { Group } from "three/webgpu";
import type { Context, Part } from "../../core/types.ts";
import { Batch, random } from "../street/kit.ts";
import { dressWall } from "./facades.ts";
import type { Finish } from "./facades.ts";
import type { GeometryBatch } from "./geometry.ts";
import { buildLandmark, LANDMARKS } from "./landmarks.ts";
import { distanceToShell, flatRoof, pitchedRoof } from "./roofs.ts";
import type { Shell } from "./shells.ts";

const FINISHES: Finish[] = [
  { surface: "wallWhite", tint: [0.98, 0.98, 0.95] }, // Dirty white
  { surface: "wallWhite", tint: [1.00, 0.88, 0.69] }, // Cream
  { surface: "wallWhite", tint: [0.88, 0.70, 0.48] }, // Faded ochre
  { surface: "wallWhite", tint: [0.76, 0.89, 0.74] }, // Pale green
  { surface: "wallWhite", tint: [0.76, 0.88, 0.96] }, // Pale blue
  { surface: "concrete", tint: [0.98, 0.99, 1.02] }, // Exposed concrete
];

const SIGN_ART = [
  ["Rainfern Textiles", "COTTON & LINEN", "#794948", "#d8b98a"],
  ["West Quay Stores", "GROCERIES & PROVISIONS", "#3e5c51", "#e2cb91"],
  ["Laterite Hardware", "TOOLS & FITTINGS", "#465b73", "#ddd4b6"],
  ["Palm Court Bakery", "BREAD & SAVOURIES", "#8d6943", "#f0d59f"],
  ["Tideglass Optics", "FRAMES & REPAIRS", "#50636c", "#cfdbd7"],
  ["Forestlane Tailors", "ALTERATIONS & FABRICS", "#6a555e", "#e2c9b9"],
];

function makeSigns(look: Context["look"]) {
  return SIGN_ART.map(([title, line, ground, ink], index) => look.sign((g, w, h) => {
    const rand = random(index + 507);
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.strokeRect(8, 7, w - 16, h - 14);
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `bold ${h * 0.39}px ${index % 3 === 0 ? "Georgia" : "sans-serif"}`;
    g.fillText(title, w / 2, h * 0.42, w * 0.87);
    g.font = `bold ${h * 0.15}px sans-serif`;
    g.fillText(line, w / 2, h * 0.76, w * 0.85);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = i % 2 ? "#e4dcc616" : "#29201417";
      g.fillRect(rand(1, w - 1), rand(2, h * 0.75), rand(1, 4), rand(6, 37));
    }
  }, 512, 148));
}

const REGIONAL = new Set(["wallWhite", "concrete", "glass", "metalDark"]);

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
  const signs = makeSigns(ctx.look);

  for (const shell of shells) {
    const rand = random(shell.buildingId);
    const civil = shell.buildingId === 532563629;
    // The invented rows stand almost wall to wall: only their fronts are worth bars, shutter ribs and pipes.
    const mapped = shell.buildingId < 9_000_000 || shell.buildingId > 100_000_000;
    const near = distanceToShell(shell) <= 75;
    const floors = Math.max(1, Math.round(shell.height / 3.4));
    const finish = civil ? FINISHES[1] : FINISHES[Math.floor(rand(0, FINISHES.length))];
    const pitched = civil || (floors === 1 && rand() < 0.55);
    const tiled = civil || rand() < 0.48;
    const eaves = shell.height - (civil ? 1.86 : 0.77);
    const roofDeck = shell.height - Math.min(0.52, shell.height * 0.12);
    const outer = shell.rings[0].length;
    const centre = shell.rings[0].reduce((p, q) => ({ x: p.x + q.x / outer, z: p.z + q.z / outer }), { x: 0, z: 0 });
    const batch = region(centre.x, centre.z);
    const sign = signs[Math.floor(rand(0, signs.length))];
    for (const [index, wall] of shell.walls.entries()) {
      const exterior = index < outer;
      const retail = exterior && wall.facesRoad && wall.distanceToRoad < 16;
      dressWall(batch, wall, {
        finish, floors, height: pitched ? eaves : shell.height, parapet: !pitched,
        detail: near && exterior && (mapped || (wall.facesRoad && distanceToShell(shell) <= 52)), civil: civil && exterior,
        sign: near && retail && !civil ? sign : undefined,
      }, rand);
    }
    if (pitched) pitchedRoof(batch, shell, eaves, tiled, civil);
    else flatRoof(batch, shell, roofDeck, finish, near, signs, rand);
  }

  const colliders = (Object.keys(LANDMARKS) as (keyof typeof LANDMARKS)[]).flatMap(name => {
    const { x, z } = LANDMARKS[name];
    return buildLandmark(region(x, z), name);
  });
  shared.build(ctx.look, object);
  const labels = ["Northwest", "Northeast", "Southwest", "Southeast"];
  quarters.forEach((batch, index) => {
    const group = batch.build(ctx.look);
    group.name = labels[index];
    object.add(group);
  });
  for (const mesh of object.children) {
    if (mesh.name === "contact") mesh.castShadow = false;
  }
  return { object, colliders };
}
