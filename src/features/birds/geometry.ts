// Sculpted, anatomically distinct Kerala bird geometries (Indian House Crow, Eastern Cattle Egret, Rock Pigeon)
// and a zero-`any` TSL WebGPU vertex-animated material for wing flapping, wrist folding, head look/peck, tail flare and leg tuck.
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, InterleavedBuffer, InterleavedBufferAttribute, MeshStandardNodeMaterial, type Node, type NodeBuilder,
} from "three/webgpu";
import {
  abs, attribute, cos, float, mix, positionGeometry, positionLocal, sin, step, vec3,
} from "three/tsl";

export interface BirdPivots {
  readonly shoulderX: number;
  readonly shoulderY: number;
  readonly shoulderZ: number;
  readonly neckY: number;
  readonly neckZ: number;
  readonly tailY: number;
  readonly tailZ: number;
  readonly hipY: number;
  readonly hipZ: number;
}

interface BirdSpec {
  readonly pivots: BirdPivots;
  readonly torsoLen: number;
  readonly torsoRx: number;
  readonly torsoRy: number;
  readonly torsoTilt: number; // positive tilts chest up, tail down
  readonly torsoY: number;
  readonly neckLen: number;
  readonly neckR: number;
  readonly neckCurveZ: number;
  readonly headR: number;
  readonly beakLen: number;
  readonly beakR: number;
  readonly beakDroop: number;
  readonly tailLen: number;
  readonly tailW0: number;
  readonly tailW1: number;
  readonly legLen: number;
  readonly legX: number;
  readonly legR: number;
  readonly toeLen: number;
  readonly wingSpan: number; // single wing length from shoulder
  readonly wingChord: number;
  readonly wingSweep: number;
  readonly bodyCol: string;
  readonly collarCol: string;
  readonly bellyCol: string;
  readonly headCol: string;
  readonly beakCol: string;
  readonly tailCol: string;
  readonly tailTipCol: string;
  readonly legCol: string;
  readonly wingUpperCol: string;
  readonly wingBarCol: string;
  readonly wingTipCol: string;
  readonly wingUnderCol: string;
}

export const CROW_SPEC: BirdSpec = {
  pivots: {
    shoulderX: 0.052, shoulderY: 0.195, shoulderZ: 0.032,
    neckY: 0.215, neckZ: 0.095,
    tailY: 0.135, tailZ: -0.105,
    hipY: 0.115, hipZ: 0.005,
  },
  torsoLen: 0.23, torsoRx: 0.058, torsoRy: 0.064, torsoTilt: 0.34, torsoY: 0.168,
  neckLen: 0.068, neckR: 0.034, neckCurveZ: 0.025,
  headR: 0.038, beakLen: 0.066, beakR: 0.014, beakDroop: 0.012,
  tailLen: 0.175, tailW0: 0.032, tailW1: 0.054,
  legLen: 0.115, legX: 0.028, legR: 0.007, toeLen: 0.044,
  wingSpan: 0.385, wingChord: 0.145, wingSweep: 0.055,
  bodyCol: "#17181d",
  collarCol: "#3a3d45", // Indian House Crow smoky grey nape/collar
  bellyCol: "#1f2127",
  headCol: "#111216",
  beakCol: "#18181b",
  tailCol: "#131418",
  tailTipCol: "#101114",
  legCol: "#1d1d20",
  wingUpperCol: "#16181e",
  wingBarCol: "#191c24",
  wingTipCol: "#0e0f13",
  wingUnderCol: "#262830",
};

export const EGRET_SPEC: BirdSpec = {
  pivots: {
    shoulderX: 0.056, shoulderY: 0.285, shoulderZ: 0.025,
    neckY: 0.300, neckZ: 0.088,
    tailY: 0.225, tailZ: -0.115,
    hipY: 0.220, hipZ: 0.004,
  },
  torsoLen: 0.25, torsoRx: 0.062, torsoRy: 0.068, torsoTilt: 0.36, torsoY: 0.260,
  neckLen: 0.165, neckR: 0.024, neckCurveZ: 0.045,
  headR: 0.034, beakLen: 0.088, beakR: 0.011, beakDroop: 0.004,
  tailLen: 0.105, tailW0: 0.028, tailW1: 0.044,
  legLen: 0.220, legX: 0.030, legR: 0.0065, toeLen: 0.054,
  wingSpan: 0.435, wingChord: 0.165, wingSweep: 0.045,
  bodyCol: "#f5f3ec",
  collarCol: "#f4efe0",
  bellyCol: "#e6e3da",
  headCol: "#f0e3c6", // Warm cream-buff crown wash on Cattle Egret
  beakCol: "#e89c1e", // Bright yellow-orange dagger bill
  tailCol: "#f2f0ea",
  tailTipCol: "#e8e6df",
  legCol: "#3a3d2f", // Dark olive-grey legs
  wingUpperCol: "#f6f5ef",
  wingBarCol: "#f2f0e8",
  wingTipCol: "#edeae0",
  wingUnderCol: "#dddad0",
};

export const PIGEON_SPEC: BirdSpec = {
  pivots: {
    shoulderX: 0.050, shoulderY: 0.148, shoulderZ: 0.018,
    neckY: 0.168, neckZ: 0.068,
    tailY: 0.105, tailZ: -0.095,
    hipY: 0.075, hipZ: 0.002,
  },
  torsoLen: 0.195, torsoRx: 0.062, torsoRy: 0.064, torsoTilt: 0.30, torsoY: 0.128,
  neckLen: 0.052, neckR: 0.032, neckCurveZ: 0.014,
  headR: 0.030, beakLen: 0.026, beakR: 0.0085, beakDroop: 0.003,
  tailLen: 0.130, tailW0: 0.028, tailW1: 0.044,
  legLen: 0.075, legX: 0.024, legR: 0.006, toeLen: 0.034,
  wingSpan: 0.305, wingChord: 0.120, wingSweep: 0.065,
  bodyCol: "#7d8b9b",
  collarCol: "#3e5456", // Iridescent dark slate-teal pigeon neck
  bellyCol: "#8a96a3",
  headCol: "#4f5b69",
  beakCol: "#2b2c32",
  tailCol: "#738090",
  tailTipCol: "#23262d", // Bold dark terminal tail band
  legCol: "#b9646b", // Pink-red pigeon feet
  wingUpperCol: "#98a4b2",
  wingBarCol: "#252932", // Twin dark charcoal Rock Pigeon wingbars
  wingTipCol: "#343944",
  wingUnderCol: "#b4bec8",
};

interface MeshBuilder {
  pos: number[];
  norm: number[];
  col: number[];
  rig: number[];
}

function makeRGB(hex: string): [number, number, number] {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
}

function pushTri(
  out: MeshBuilder,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  c: readonly [number, number, number],
  rgbA: readonly [number, number, number],
  rgbB: readonly [number, number, number],
  rgbC: readonly [number, number, number],
  rigA: readonly [number, number, number, number],
  rigB: readonly [number, number, number, number],
  rigC: readonly [number, number, number, number],
): void {
  const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
  const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
  let nx = e1y * e2z - e1z * e2y;
  let ny = e1z * e2x - e1x * e2z;
  let nz = e1x * e2y - e1y * e2x;
  const len = Math.hypot(nx, ny, nz);
  if (len > 1e-6) {
    nx /= len;
    ny /= len;
    nz /= len;
  } else {
    nx = 0;
    ny = 1;
    nz = 0;
  }
  out.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  out.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  out.col.push(rgbA[0], rgbA[1], rgbA[2], rgbB[0], rgbB[1], rgbB[2], rgbC[0], rgbC[1], rgbC[2]);
  out.rig.push(
    rigA[0], rigA[1], rigA[2], rigA[3],
    rigB[0], rigB[1], rigB[2], rigB[3],
    rigC[0], rigC[1], rigC[2], rigC[3],
  );
}

function pushQuad(
  out: MeshBuilder,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  c: readonly [number, number, number],
  d: readonly [number, number, number],
  rgbA: readonly [number, number, number],
  rgbB: readonly [number, number, number],
  rgbC: readonly [number, number, number],
  rgbD: readonly [number, number, number],
  rigA: readonly [number, number, number, number],
  rigB: readonly [number, number, number, number],
  rigC: readonly [number, number, number, number],
  rigD: readonly [number, number, number, number],
): void {
  pushTri(out, a, b, c, rgbA, rgbB, rgbC, rigA, rigB, rigC);
  pushTri(out, a, c, d, rgbA, rgbC, rgbD, rigA, rigC, rigD);
}

function lerpRGB(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Builds one bird mesh with a fixed vertex topology so two specs (e.g. Egret + Pigeon)
 * produce identical vertex counts and can morph cleanly in the vertex shader.
 */
function buildBirdData(spec: BirdSpec): MeshBuilder {
  const out: MeshBuilder = { pos: [], norm: [], col: [], rig: [] };
  const bodyRGB = makeRGB(spec.bodyCol);
  const collarRGB = makeRGB(spec.collarCol);
  const bellyRGB = makeRGB(spec.bellyCol);
  const headRGB = makeRGB(spec.headCol);
  const beakRGB = makeRGB(spec.beakCol);
  const tailRGB = makeRGB(spec.tailCol);
  const tailTipRGB = makeRGB(spec.tailTipCol);
  const legRGB = makeRGB(spec.legCol);
  const wingUpRGB = makeRGB(spec.wingUpperCol);
  const wingBarRGB = makeRGB(spec.wingBarCol);
  const wingTipRGB = makeRGB(spec.wingTipCol);
  const wingUnderRGB = makeRGB(spec.wingUnderCol);

  // ---- 1. Sculpted Torso (8 radial sides x 6 rings along body axis) ----
  const SIDES = 8;
  const torsoProfile: readonly [number, number, number][] = [
    [-0.50, 0.20, 0.20], // rump
    [-0.28, 0.72, 0.68],
    [0.00, 1.00, 1.00], // chest/mid
    [0.25, 0.94, 0.96],
    [0.44, 0.64, 0.68], // breast front
    [0.54, 0.24, 0.26], // neck base cap
  ];
  const ct = Math.cos(spec.torsoTilt), st = Math.sin(spec.torsoTilt);
  const rings: [number, number, number][][] = [];
  const ringCols: [number, number, number][][] = [];
  const rigZero: [number, number, number, number] = [0, 0, 0, 0];

  for (let r = 0; r < torsoProfile.length; r++) {
    const [lz, rxK, ryK] = torsoProfile[r];
    const zAxis = lz * spec.torsoLen;
    const ring: [number, number, number][] = [];
    const cols: [number, number, number][] = [];
    for (let s = 0; s < SIDES; s++) {
      const a = (s / SIDES) * Math.PI * 2;
      const lx = Math.sin(a) * spec.torsoRx * rxK;
      const ly = Math.cos(a) * spec.torsoRy * ryK;
      const wy = spec.torsoY + ly * ct + zAxis * st;
      const wz = zAxis * ct - ly * st;
      ring.push([lx, wy, wz]);
      const collarMix = r >= 3 ? (r === 3 ? 0.55 : 0.92) : 0;
      const underMix = Math.cos(a) < -0.15 ? 0.7 : 0;
      const base = lerpRGB(bodyRGB, bellyRGB, underMix);
      cols.push(lerpRGB(base, collarRGB, collarMix));
    }
    rings.push(ring);
    ringCols.push(cols);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < SIDES; s++) {
      const sn = (s + 1) % SIDES;
      pushQuad(
        out,
        rings[r][s], rings[r][sn], rings[r + 1][sn], rings[r + 1][s],
        ringCols[r][s], ringCols[r][sn], ringCols[r + 1][sn], ringCols[r + 1][s],
        rigZero, rigZero, rigZero, rigZero,
      );
    }
  }

  // ---- 2. S-Curved Neck + Head + Pointed Beak (aRig.y = 0.25..1.0) ----
  const neckRings: [number, number, number][][] = [];
  const neckCols: [number, number, number][] = [];
  const neckRigs: [number, number, number, number][] = [];
  const NECK_STEPS = 4;
  for (let i = 0; i <= NECK_STEPS; i++) {
    const t = i / NECK_STEPS;
    const ny = spec.pivots.neckY + t * spec.neckLen;
    // Gentle S-curve (especially expressive on the Cattle Egret!)
    const nz = spec.pivots.neckZ + Math.sin(t * Math.PI) * spec.neckCurveZ + t * 0.02;
    const rad = spec.neckR * (1.05 - 0.25 * t);
    const ring: [number, number, number][] = [];
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      ring.push([Math.sin(a) * rad, ny, nz + Math.cos(a) * rad]);
    }
    neckRings.push(ring);
    neckCols.push(lerpRGB(collarRGB, headRGB, t * 0.7));
    neckRigs.push([0, 0.22 + t * 0.78, 0, 0]);
  }
  for (let i = 0; i < NECK_STEPS; i++) {
    for (let s = 0; s < 6; s++) {
      const sn = (s + 1) % 6;
      pushQuad(
        out,
        neckRings[i][s], neckRings[i][sn], neckRings[i + 1][sn], neckRings[i + 1][s],
        neckCols[i], neckCols[i], neckCols[i + 1], neckCols[i + 1],
        neckRigs[i], neckRigs[i], neckRigs[i + 1], neckRigs[i + 1],
      );
    }
  }

  // Head dome at top of neck
  const headY = spec.pivots.neckY + spec.neckLen + spec.headR * 0.55;
  const headZ = spec.pivots.neckZ + 0.028 + spec.neckCurveZ * 0.18;
  const rigHead: [number, number, number, number] = [0, 1, 0, 0];
  const hRings: [number, number, number][][] = [];
  const hProfile: readonly [number, number][] = [
    [-0.85, 0.55], [-0.30, 0.96], [0.25, 0.98], [0.75, 0.65], [1.0, 0.08],
  ];
  for (const [fy, fr] of hProfile) {
    const ring: [number, number, number][] = [];
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      ring.push([
        Math.sin(a) * spec.headR * fr * 0.88,
        headY + fy * spec.headR * 0.86,
        headZ + Math.cos(a) * spec.headR * fr * 1.12,
      ]);
    }
    hRings.push(ring);
  }
  for (let i = 0; i < hRings.length - 1; i++) {
    for (let s = 0; s < 6; s++) {
      const sn = (s + 1) % 6;
      pushQuad(
        out,
        hRings[i][s], hRings[i][sn], hRings[i + 1][sn], hRings[i + 1][s],
        headRGB, headRGB, headRGB, headRGB,
        rigHead, rigHead, rigHead, rigHead,
      );
    }
  }

  // Pointed 4-sided beak extending from front of head (+Z)
  const bBaseZ = headZ + spec.headR * 0.95;
  const bBaseY = headY - spec.headR * 0.08;
  const bTip: [number, number, number] = [0, bBaseY - spec.beakDroop, bBaseZ + spec.beakLen];
  const bRing: [number, number, number][] = [
    [0, bBaseY + spec.beakR, bBaseZ],
    [spec.beakR * 0.82, bBaseY, bBaseZ],
    [0, bBaseY - spec.beakR * 0.85, bBaseZ],
    [-spec.beakR * 0.82, bBaseY, bBaseZ],
  ];
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    pushTri(out, bRing[s], bRing[sn], bTip, beakRGB, beakRGB, beakRGB, rigHead, rigHead, rigHead);
  }

  // ---- 3. Tail fan (aRig.z = +1) ----
  const rigTail: [number, number, number, number] = [0, 0, 1, 0];
  const ty = spec.pivots.tailY, tz = spec.pivots.tailZ;
  const tDrop = spec.tailLen * 0.24;
  const tL0: [number, number, number] = [-spec.tailW0, ty, tz];
  const tR0: [number, number, number] = [spec.tailW0, ty, tz];
  const tL1: [number, number, number] = [-spec.tailW1, ty - tDrop, tz - spec.tailLen];
  const tR1: [number, number, number] = [spec.tailW1, ty - tDrop, tz - spec.tailLen];
  const tMid0: [number, number, number] = [0, ty + 0.008, tz];
  const tMid1: [number, number, number] = [0, ty - tDrop + 0.005, tz - spec.tailLen * 1.05];
  pushQuad(out, tL0, tMid0, tMid1, tL1, tailRGB, tailRGB, tailTipRGB, tailTipRGB, rigTail, rigTail, rigTail, rigTail);
  pushQuad(out, tMid0, tR0, tR1, tMid1, tailRGB, tailRGB, tailTipRGB, tailTipRGB, rigTail, rigTail, rigTail, rigTail);

  // ---- 4. Legs & toes (aRig.z = -1) ----
  const rigLeg: [number, number, number, number] = [0, 0, -1, 0];
  for (const side of [-1, 1] as const) {
    const lx = side * spec.legX;
    const hy = spec.pivots.hipY, hz = spec.pivots.hipZ;
    const r = spec.legR;
    const footZ = hz + 0.014;
    const topPts: [number, number, number][] = [[lx - r, hy, hz - r], [lx + r, hy, hz - r], [lx + r, hy, hz + r], [lx - r, hy, hz + r]];
    const botPts: [number, number, number][] = [[lx - r, 0.004, footZ - r], [lx + r, 0.004, footZ - r], [lx + r, 0.004, footZ + r], [lx - r, 0.004, footZ + r]];
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      pushQuad(out, topPts[s], topPts[sn], botPts[sn], botPts[s], legRGB, legRGB, legRGB, legRGB, rigLeg, rigLeg, rigLeg, rigLeg);
    }
    // Forward toe fan + short hind toe touching y = 0.004
    const f0: [number, number, number] = [lx - r * 1.1, 0.005, footZ];
    const f1: [number, number, number] = [lx + r * 1.1, 0.005, footZ];
    const f2: [number, number, number] = [lx + spec.toeLen * 0.42, 0.004, footZ + spec.toeLen];
    const f3: [number, number, number] = [lx - spec.toeLen * 0.42, 0.004, footZ + spec.toeLen];
    pushQuad(out, f0, f1, f2, f3, legRGB, legRGB, legRGB, legRGB, rigLeg, rigLeg, rigLeg, rigLeg);
  }

  // ---- 5. Left & Right Cambered Sculpted Wings (4 spanwise stations, spread pose; folded by vertex shader when perched) ----
  // Stations: [u span frac, chord scale, leading-edge Z offset, camber lift Y]
  const stations: readonly [number, number, number, number][] = [
    [0.04, 0.92, 0.025, 0.004],
    [0.36, 1.00, 0.036, 0.018],
    [0.70, 0.78, 0.008, 0.012],
    [1.00, 0.34, -spec.wingSweep, 0.002],
  ];
  for (const side of [-1, 1] as const) {
    const sx = side * spec.pivots.shoulderX;
    const sy = spec.pivots.shoulderY;
    const sz = spec.pivots.shoulderZ;
    const leads: [number, number, number][] = [];
    const mids: [number, number, number][] = [];
    const trails: [number, number, number][] = [];
    const rigLeads: [number, number, number, number][] = [];
    const rigMids: [number, number, number, number][] = [];
    const rigTrails: [number, number, number, number][] = [];
    const colLeads: [number, number, number][] = [];
    const colMids: [number, number, number][] = [];
    const colTrails: [number, number, number][] = [];

    for (let k = 0; k < stations.length; k++) {
      const [u, cScale, zOff, camber] = stations[k];
      const wx = sx + side * u * spec.wingSpan;
      const chord = spec.wingChord * cScale;
      const zL = sz + zOff + chord * 0.36;
      const zM = sz + zOff - chord * 0.06;
      const zT = sz + zOff - chord * 0.64;
      leads.push([wx, sy + camber * 0.4, zL]);
      mids.push([wx, sy + camber, zM]);
      trails.push([wx, sy - 0.006, zT]);

      rigLeads.push([side * u, 0, 0.0, 1]);
      rigMids.push([side * u, 0, 0.5, 1]);
      rigTrails.push([side * u, 0, 1.0, 1]);

      // Wingbars on station 1/2 mid-trailing, darker primary tips on station 3.
      const isTip = k === 3;
      const isBar = k === 1 || k === 2;
      colLeads.push(isTip ? wingTipRGB : wingUpRGB);
      colMids.push(isTip ? wingTipRGB : isBar ? wingBarRGB : wingUpRGB);
      colTrails.push(isTip ? wingTipRGB : lerpRGB(wingUnderRGB, wingBarRGB, isBar ? 0.55 : 0.15));
    }

    for (let k = 0; k < stations.length - 1; k++) {
      if (side > 0) {
        pushQuad(
          out, leads[k], mids[k], mids[k + 1], leads[k + 1],
          colLeads[k], colMids[k], colMids[k + 1], colLeads[k + 1],
          rigLeads[k], rigMids[k], rigMids[k + 1], rigLeads[k + 1],
        );
        pushQuad(
          out, mids[k], trails[k], trails[k + 1], mids[k + 1],
          colMids[k], colTrails[k], colTrails[k + 1], colMids[k + 1],
          rigMids[k], rigTrails[k], rigTrails[k + 1], rigMids[k + 1],
        );
      } else {
        pushQuad(
          out, leads[k], leads[k + 1], mids[k + 1], mids[k],
          colLeads[k], colLeads[k + 1], colMids[k + 1], colMids[k],
          rigLeads[k], rigLeads[k + 1], rigMids[k + 1], rigMids[k],
        );
        pushQuad(
          out, mids[k], mids[k + 1], trails[k + 1], trails[k],
          colMids[k], colMids[k + 1], colTrails[k + 1], colTrails[k],
          rigMids[k], rigMids[k + 1], rigTrails[k + 1], rigTrails[k],
        );
      }
    }
  }

  return out;
}

export function buildCrowGeometry(): BufferGeometry {
  const data = buildBirdData(CROW_SPEC);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(data.pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(data.norm), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(data.col), 3));
  g.setAttribute("aRig", new BufferAttribute(new Float32Array(data.rig), 4));
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius += 0.55;
  return g;
}

/**
 * Builds the dual-species flock geometry (Cattle Egret in primary attributes, Rock Pigeon in aPosAlt / aColAlt)
 * so ONE InstancedMesh batch renders both white egrets and grey pigeons with anatomically accurate shapes.
 */
export function buildFlockGeometry(): BufferGeometry {
  const egret = buildBirdData(EGRET_SPEC);
  const pigeon = buildBirdData(PIGEON_SPEC);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(egret.pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(egret.norm), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(egret.col), 3));
  g.setAttribute("aRig", new BufferAttribute(new Float32Array(egret.rig), 4));
  // Both in one buffer: a picture may read at most 8 buffers per thing, and this one is at the limit.
  const count = pigeon.pos.length / 3, both = new Float32Array(count * 6);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
    both[i * 6 + k] = pigeon.pos[i * 3 + k];
    both[i * 6 + 3 + k] = pigeon.col[i * 3 + k];
  }
  const alt = new InterleavedBuffer(both, 6);
  g.setAttribute("aPosAlt", new InterleavedBufferAttribute(alt, 3, 0));
  g.setAttribute("aColAlt", new InterleavedBufferAttribute(alt, 3, 3));
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius += 0.65;
  return g;
}

/** Bends the bird first and places it in the world afterwards. A plain positionNode comes after the placing and tears the wings and necks apart. */
class BirdMaterial extends MeshStandardNodeMaterial {
  pose: Node<"vec3"> | null = null;
  override setupPosition(builder: NodeBuilder) {
    if (this.pose) positionLocal.assign(this.pose);
    return super.setupPosition(builder);
  }
}

/**
 * WebGPU TSL material that bends wings, folds them flush when perched, turns & pecks the head,
 * fans the tail on landing flare, and tucks legs back during flight — zero `any`, zero per-frame uniforms.
 */
export function createBirdMaterial(isFlock: boolean): MeshStandardNodeMaterial {
  const mat = new BirdMaterial({
    name: isFlock ? "Birds flock (egrets & pigeons)" : "Birds crows",
    roughness: isFlock ? 0.82 : 0.72,
    metalness: isFlock ? 0.02 : 0.08,
    side: DoubleSide,
  });

  const rig = attribute("aRig", "vec4");
  const anim = attribute("aAnim", "vec4");   // x: flapAngle, y: spread (0..1), z: headYaw, w: headPitch
  const anim2 = attribute("aAnim2", "vec4"); // x: wristFold, y: tailSpread, z: speciesBlend, w: legTuck

  const species = isFlock ? anim2.z : float(0);
  const basePos = isFlock
    ? mix(positionGeometry, attribute("aPosAlt", "vec3"), species)
    : positionGeometry;
  const baseCol = isFlock
    ? mix(attribute("color", "vec3"), attribute("aColAlt", "vec3"), species)
    : attribute("color", "vec3");

  // Pivots interpolated for flock batch (Egret vs Pigeon) or fixed for Crow.
  const pA = isFlock ? EGRET_SPEC.pivots : CROW_SPEC.pivots;
  const pB = isFlock ? PIGEON_SPEC.pivots : CROW_SPEC.pivots;

  const shX = isFlock ? mix(float(pA.shoulderX), float(pB.shoulderX), species) : float(pA.shoulderX);
  const shY = isFlock ? mix(float(pA.shoulderY), float(pB.shoulderY), species) : float(pA.shoulderY);
  const shZ = isFlock ? mix(float(pA.shoulderZ), float(pB.shoulderZ), species) : float(pA.shoulderZ);
  const nkY = isFlock ? mix(float(pA.neckY), float(pB.neckY), species) : float(pA.neckY);
  const nkZ = isFlock ? mix(float(pA.neckZ), float(pB.neckZ), species) : float(pA.neckZ);
  const tlY = isFlock ? mix(float(pA.tailY), float(pB.tailY), species) : float(pA.tailY);
  const tlZ = isFlock ? mix(float(pA.tailZ), float(pB.tailZ), species) : float(pA.tailZ);
  const hpY = isFlock ? mix(float(pA.hipY), float(pB.hipY), species) : float(pA.hipY);
  const hpZ = isFlock ? mix(float(pA.hipZ), float(pB.hipZ), species) : float(pA.hipZ);

  // ---- 1. Wing folding & asymmetric flapping with wrist bend (rig.w == 1) ----
  const isWing = rig.w;
  const side = step(float(0), rig.x).mul(float(2)).sub(float(1));
  const spanU = abs(rig.x);
  const wx = basePos.x.sub(side.mul(shX));
  const wy = basePos.y.sub(shY);
  const wz = basePos.z.sub(shZ);
  const outX = abs(wx);

  // Folded along the flank when perched/walking (spread == 0).
  const foldX = side.mul(float(0.008).add(outX.mul(float(0.08))));
  const foldY = wy.mul(float(0.62)).sub(outX.mul(float(0.14)));
  const foldZ = wz.mul(float(0.54)).sub(outX.mul(float(0.68)));

  // Spread & flapping (spread == 1): outer wing bends inward on upstroke (wristFold) and lags tip slightly.
  const outer = spanU.sub(float(0.35)).max(float(0));
  const ang = anim.x.mul(float(1).add(spanU.mul(float(0.35)))).sub(anim2.x.mul(outer).mul(float(0.95)));
  const reach = float(1).sub(anim2.x.mul(spanU).mul(float(0.28)));
  const flapX = side.mul(outX.mul(cos(ang)).mul(reach));
  const flapY = wy.add(outX.mul(sin(ang)).mul(reach));
  const flapZ = wz.sub(outX.mul(anim2.x).mul(spanU).mul(float(0.22)));

  const wingPos = vec3(
    side.mul(shX).add(mix(foldX, flapX, anim.y)),
    shY.add(mix(foldY, flapY, anim.y)),
    shZ.add(mix(foldZ, flapZ, anim.y)),
  );
  const afterWing = mix(basePos, wingPos, isWing);

  // ---- 2. Head & neck yaw/pitch for alert look-around & pecking (rig.y > 0) ----
  const headW = rig.y;
  const hy = afterWing.y.sub(nkY);
  const hz = afterWing.z.sub(nkZ);
  const hx = afterWing.x;
  const hPitch = anim.w.mul(headW);
  const hYaw = anim.z.mul(headW);
  const cp = cos(hPitch), sp = sin(hPitch);
  const hy1 = hy.mul(cp).sub(hz.mul(sp));
  const hz1 = hy.mul(sp).add(hz.mul(cp));
  const cy = cos(hYaw), sy = sin(hYaw);
  const hx2 = hx.mul(cy).add(hz1.mul(sy));
  const hz2 = hz1.mul(cy).sub(hx.mul(sy));
  const headPos = vec3(hx2, nkY.add(hy1), nkZ.add(hz2));
  const afterHead = mix(afterWing, headPos, step(float(0.01), headW));

  // ---- 3. Tail flare & pitch (rig.z > 0.5, only non-wing) ----
  const isTail = step(float(0.5), rig.z).mul(float(1).sub(isWing));
  const tyRel = afterHead.y.sub(tlY);
  const tzRel = afterHead.z.sub(tlZ);
  const tAng = anim2.y.mul(float(0.38));
  const ct = cos(tAng), st = sin(tAng);
  const tailPos = vec3(
    afterHead.x.mul(float(1).add(abs(anim2.y).mul(float(0.42)))),
    tlY.add(tyRel.mul(ct).add(tzRel.mul(st))),
    tlZ.add(tzRel.mul(ct).sub(tyRel.mul(st))),
  );
  const afterTail = mix(afterHead, tailPos, isTail);

  // ---- 4. Leg tuck backward in flight (rig.z < -0.5, only non-wing) ----
  const isLeg = step(float(0.5), rig.z.negate()).mul(float(1).sub(isWing));
  const lyRel = afterTail.y.sub(hpY);
  const lzRel = afterTail.z.sub(hpZ);
  const lAng = anim2.w.mul(float(1.42));
  const cl = cos(lAng), sl = sin(lAng);
  const legPos = vec3(
    afterTail.x,
    hpY.add(lyRel.mul(cl).sub(lzRel.mul(sl))),
    hpZ.add(lzRel.mul(cl).add(lyRel.mul(sl))),
  );
  const finalPos = mix(afterTail, legPos, isLeg);

  mat.pose = finalPos;
  mat.colorNode = baseCol;
  return mat;
}
