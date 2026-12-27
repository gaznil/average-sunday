import { quad, random } from "../street/kit.ts";
import type { Point3 } from "../street/kit.ts";
import { facade, scaleTint } from "./geometry.ts";
import type { WallSurface } from "./geometry.ts";

export type FrontFacade = ReturnType<typeof facade>;

export interface ColourScheme {
  surface: WallSurface;
  primary: Point3;
  trim: Point3;
  shutter: Point3;
  awning: Point3;
  awningStriped: boolean;
  awningTarp: boolean;
  age: number;
}

/** Deterministic integer hash for seeding per building, wall, floor and bay. */
export function hashSeed(a: number, b = 0, c = 0): number {
  let h = (a | 0) ^ Math.imul((b | 0) + 17, 0x9e3779b1) ^ Math.imul((c | 0) + 31, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

export function seededRand(a: number, b = 0, c = 0) {
  return random(hashSeed(a, b, c) || 1);
}

/**
 * Fourteen sun-baked Kerala two-colour schemes (never plain white).
 * Base `wallWhite` is warm plaster (#c9c6be) and post-grade boosts saturation,
 * so tints stay grounded and authentic to Kannur streets.
 */
const SCHEMES: readonly { primary: Point3; trim: Point3; surface?: WallSurface }[] = [
  { primary: [0.68, 0.91, 0.78], trim: [0.22, 0.48, 0.40] }, // Mint green + deep teal
  { primary: [0.64, 0.84, 0.99], trim: [0.22, 0.36, 0.62] }, // Sky blue + cobalt trim
  { primary: [0.95, 0.67, 0.70], trim: [0.54, 0.21, 0.22] }, // Kerala pink + oxblood
  { primary: [0.97, 0.82, 0.48], trim: [0.52, 0.24, 0.14] }, // Yellow ochre + brick brown
  { primary: [0.95, 0.86, 0.65], trim: [0.52, 0.18, 0.17] }, // Warm cream + maroon
  { primary: [0.84, 0.48, 0.40], trim: [0.91, 0.79, 0.56] }, // Brick red + sandal cream
  { primary: [0.79, 0.73, 0.91], trim: [0.43, 0.26, 0.56] }, // Pale lilac + violet trim
  { primary: [0.79, 0.89, 0.65], trim: [0.26, 0.44, 0.25] }, // Pistachio + leaf green
  { primary: [0.95, 0.75, 0.57], trim: [0.29, 0.41, 0.52] }, // Warm peach + slate blue
  { primary: [0.58, 0.86, 0.84], trim: [0.43, 0.24, 0.45] }, // Seafoam + violet trim
  { primary: [0.97, 0.89, 0.58], trim: [0.20, 0.44, 0.56] }, // Butter yellow + peacock blue
  { primary: [0.87, 0.65, 0.72], trim: [0.45, 0.20, 0.29] }, // Dusty rose + deep wine
  { primary: [0.90, 0.78, 0.56], trim: [0.34, 0.45, 0.28] }, // Ochre cream + olive
  { primary: [0.74, 0.86, 0.94], trim: [0.58, 0.28, 0.22] }, // Powder blue + terracotta
];

const SHUTTER_TINTS: readonly Point3[] = [
  [0.74, 0.94, 1.32], // Kerala blue steel
  [0.64, 1.06, 0.84], // Mint-green shutter
  [1.24, 0.76, 0.48], // Faded oxide red-ochre
  [0.98, 0.92, 0.76], // Cream-grey steel
  [0.66, 0.82, 0.96], // Dusty slate blue
  [1.10, 0.94, 0.54], // Mustard shutter
];

const AWNING_TINTS: readonly Point3[] = [
  [0.14, 0.36, 0.74], // Kerala blue tarpaulin
  [0.16, 0.48, 0.27], // Green tarpaulin
  [0.72, 0.26, 0.16], // Terracotta/red tarpaulin
  [0.78, 0.56, 0.18], // Ochre-yellow tarp
  [0.24, 0.42, 0.54], // Slate teal
  [0.54, 0.20, 0.34], // Maroon-violet
];

/** Prominent SE corner building near the circle (right side of fronts view 1). */
export const SE_CORNER_ID = 1061452991;

export function buildingScheme(buildingId: number, civil = false): ColourScheme {
  if (buildingId === SE_CORNER_ID) {
    // Rich Kerala sandal-ochre + terracotta-maroon two-colour scheme (never pale white).
    return {
      surface: "wallWhite",
      primary: [0.92, 0.77, 0.53],
      trim: [0.54, 0.20, 0.16],
      shutter: [0.66, 0.96, 0.84],
      awning: [0.16, 0.44, 0.30],
      awningStriped: true,
      awningTarp: true,
      age: 0.62,
    };
  }
  if (civil) {
    return {
      surface: "wallWhite",
      primary: [0.96, 0.85, 0.64],
      trim: [0.52, 0.22, 0.14],
      shutter: [0.82, 0.78, 0.72],
      awning: [0.52, 0.22, 0.14],
      awningStriped: false,
      awningTarp: false,
      age: 0.55,
    };
  }
  const rand = seededRand(buildingId, 11);
  const pick = SCHEMES[hashSeed(buildingId, 3) % SCHEMES.length];
  const jitter = rand(0.93, 1.05);
  const primary: Point3 = [
    Math.min(0.98, pick.primary[0] * jitter * rand(0.96, 1.04)),
    Math.min(0.96, pick.primary[1] * jitter * rand(0.96, 1.04)),
    Math.min(0.98, pick.primary[2] * jitter * rand(0.96, 1.04)),
  ];
  const trim: Point3 = scaleTint(pick.trim, rand(0.90, 1.08));
  const shutter = SHUTTER_TINTS[hashSeed(buildingId, 7) % SHUTTER_TINTS.length];
  const awning = AWNING_TINTS[hashSeed(buildingId, 13) % AWNING_TINTS.length];
  const age = rand(0.22, 0.92);
  const concreteBlock = hashSeed(buildingId, 19) % 13 === 0;
  return {
    surface: concreteBlock ? "wallGrey" : (pick.surface ?? "wallWhite"),
    primary: concreteBlock ? scaleTint(primary, 1.08) : primary,
    trim,
    shutter: [...shutter],
    awning: [...awning],
    awningStriped: hashSeed(buildingId, 23) % 3 === 0,
    awningTarp: hashSeed(buildingId, 29) % 2 === 0,
    age,
  };
}

export interface Weathering {
  base: Point3;
  age: number;
  seed: number;
  /** Y heights of projecting ledges, floor bands or sills that cast rain streaks below them. */
  ledges: readonly number[];
  /** Above this Y, black monsoon algae gathers along the parapet. */
  parapetLow: number;
}

/**
 * Vertex-colour weathering for Kerala walls:
 * - Damp splash & moss rising from the foot (0..0.9 m)
 * - Vertical rain streaks beneath ledges, sills and floor bands
 * - Black algae darkening along parapets (feeds materials.ts grime gather)
 * - Subtle repainted plaster patches so wide walls never read flat
 */
export function weatherColor(w: Weathering): (x: number, y: number, z: number) => Point3 {
  const phase = (w.seed % 997) * 0.13;
  const footH = 0.62 + 0.42 * w.age;
  return (x: number, y: number) => {
    const streak = 0.5 + 0.5 * Math.sin(x * 5.7 + phase) * Math.sin(x * 1.9 + phase * 0.7);
    const patch = 0.96 + 0.07 * Math.sin(x * 0.65 + y * 0.42 + phase);
    let r = w.base[0] * patch;
    let g = w.base[1] * patch;
    let b = w.base[2] * patch;

    // Damp foot with greenish-brown splash near ground.
    if (y < footH) {
      const t = 1 - Math.max(0, y) / footH;
      const damp = t * t * (0.34 + 0.24 * w.age) * (0.72 + 0.28 * streak);
      r *= 1 - damp * 1.05;
      g *= 1 - damp * 0.90;
      b *= 1 - damp * 1.18;
    }

    // Rain streaks running down under every projecting ledge or sill.
    for (let i = 0; i < w.ledges.length; i++) {
      const under = w.ledges[i] - y;
      if (under >= -0.02 && under < 0.78) {
        const reach = 1 - Math.max(0, under) / 0.78;
        const drip = reach * (0.24 + 0.26 * w.age) * (0.45 + 0.55 * streak);
        r *= 1 - drip * 0.98;
        g *= 1 - drip * 1.04;
        b *= 1 - drip * 1.10;
      }
    }

    // Black monsoon algae on parapets and coping edges.
    if (y >= w.parapetLow) {
      const span = Math.max(0.25, 0.58);
      const t = Math.min(1, (y - w.parapetLow) / span);
      const algae = (0.20 + 0.34 * t) * (0.55 + 0.45 * w.age) * (0.58 + 0.42 * streak);
      r *= 1 - algae * 1.04;
      g *= 1 - algae * 1.06;
      b *= 1 - algae * 1.00;
    }

    return [Math.max(0.08, r), Math.max(0.08, g), Math.max(0.08, b)];
  };
}

/**
 * Emits a wall plaster strip subdivided only enough for vertex-tinted damp foot,
 * under-ledge rain streaks and parapet algae. Cheap single quad outside 60 m.
 */
export function weatheredPlaster(
  front: FrontFacade,
  surface: WallSurface,
  a: number,
  b: number,
  low: number,
  high: number,
  z: number,
  weather: Weathering,
  detail: boolean,
) {
  if (b - a < 0.005 || high - low < 0.005) return;
  const tint = weatherColor(weather);
  const cols = detail && b - a > 3.8 ? 2 : 1;
  const ys: number[] = [low];
  if (detail && high - low > 1.25) {
    const foot = 0.62 + 0.42 * weather.age;
    if (low < foot && high > foot + 0.18) ys.push(foot);
    else if (weather.parapetLow > low + 0.18 && weather.parapetLow < high - 0.18) ys.push(weather.parapetLow);
    else {
      for (const ledge of weather.ledges) {
        const bandLow = ledge - 0.62;
        if (bandLow > low + 0.18 && bandLow < high - 0.18) {
          ys.push(bandLow);
          break;
        }
      }
    }
  } else if (high - low > 2.2 && low < 0.4) {
    ys.push(Math.min(high - 0.3, 0.85));
  }
  ys.push(high);
  ys.sort((p, q) => p - q);
  const rows: number[] = [ys[0]];
  for (let i = 1; i < ys.length; i++) {
    if (ys[i] - rows[rows.length - 1] > 0.08) rows.push(ys[i]);
  }
  if (rows[rows.length - 1] < high) rows[rows.length - 1] = high;

  for (let c = 0; c < cols; c++) {
    const x0 = a + ((b - a) * c) / cols;
    const x1 = a + ((b - a) * (c + 1)) / cols;
    for (let r = 0; r < rows.length - 1; r++) {
      front.face(surface, x0, x1, rows[r], rows[r + 1], z, tint);
    }
  }
}

/** Small recessed side-jamb / soffit box for openings, omitting hidden bottom on ground floor. */
export function recessBox(
  front: FrontFacade,
  surface: WallSurface,
  a: number,
  b: number,
  low: number,
  high: number,
  depth: number,
  base: Point3,
) {
  if (b - a < 0.01 || high - low < 0.01 || depth < 0.01) return;
  front.add(surface, quad([a, low, 0], [a, low, -depth], [a, high, -depth], [a, high, 0]), scaleTint(base, 0.62));
  front.add(surface, quad([b, low, -depth], [b, low, 0], [b, high, 0], [b, high, -depth]), scaleTint(base, 0.66));
  if (low > 0.35) {
    front.add(surface, quad([a, low, 0], [b, low, 0], [b, low, -depth], [a, low, -depth]), scaleTint(base, 0.80));
  }
  front.add(surface, quad([a, high, -depth], [b, high, -depth], [b, high, 0], [a, high, 0]), scaleTint(base, 0.46));
}
