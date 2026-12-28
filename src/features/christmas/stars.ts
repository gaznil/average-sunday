// Folded 5- and 7-pointed Kerala Christmas paper stars with interior glow, cut-out patterns and breeze sway.
// All stars, paper tails and hanging cords merge into one single draw call.
import {
  BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshStandardNodeMaterial, Vector3,
} from "three/webgpu";
import {
  abs, attribute, float, mix, positionLocal, pow, select, sin, smoothstep, step, uniform, uv, vec2, vec3, vec4, renderGroup
} from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { NOT_MIRRORED } from "../../look/light.ts";
import { map } from "../../world/street/geo.ts";
import { random } from "../../world/street/kit.ts";
import { byBuilding, electricPoles, indianOilCanopyId } from "../../world/street/placements.ts";
import { STAR_COLOURS, STAR_COLOUR_ORDER, type StarColourName } from "./season.ts";

type Node = any;

export interface StarPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  points: 5 | 7;
  radius: number;
  drop: number;
  colour: StarColourName;
  pattern: 0 | 1 | 2;
  phase: number;
  sway: number;
}

const CORNER_BUILDING_ID = 532550301;
const CIVIL_STATION_ID = 532563629;

function cornerLocalToWorld(lx: number, ly: number, lz: number, localYaw = 0): { x: number; y: number; z: number; yaw: number } {
  const p = byBuilding(lx, lz, localYaw, ly);
  return { x: p.x, y: ly, z: p.z, yaw: p.yaw };
}

/** Collect all star hanging spots: hero corner shops, tea stall, Sheen Bakery, pole span and nearby OSM shop fronts. */
export function collectStarPlacements(): StarPlacement[] {
  const rand = random(1225);
  const out: StarPlacement[] = [];
  let idx = 0;

  const push = (
    x: number, y: number, z: number, yaw: number,
    points: 5 | 7, radius: number, drop: number, colour: StarColourName,
  ) => {
    out.push({
      x, y, z, yaw, points, radius, drop, colour,
      pattern: (idx % 3) as 0 | 1 | 2,
      phase: (idx * 1.6180339) % (Math.PI * 2),
      sway: 0.045 + (idx % 4) * 0.014,
    });
    idx++;
  };

  // 1. Hero Corner Building — North face (tea stall & open shops facing the circle).
  const northSpecs: [number, number, number, 5 | 7, number, number, StarColourName][] = [
    [-4.75, 2.82, 3.22, 7, 0.62, 0.38, "red"],     // Big hero star right at the tea stall tarp front
    [-5.85, 3.32, 0.72, 5, 0.46, 0.48, "white"],   // Over tea stall east corner
    [-3.10, 3.12, 0.74, 5, 0.52, 0.62, "yellow"],  // Between tea stall and bay 1
    [-1.45, 4.95, 0.68, 7, 0.68, 1.15, "red"],     // High hero star above bay 1 open shop
    [0.25, 3.15, 0.72, 5, 0.50, 0.60, "green"],    // Bay 2 left
    [2.05, 3.35, 0.72, 7, 0.58, 0.45, "white"],    // Bay 2 right
  ];
  for (const [lx, ly, lz, pts, r, drop, col] of northSpecs) {
    const w = cornerLocalToWorld(lx, ly, lz, 0);
    push(w.x, w.y, w.z, w.yaw, pts, r, drop, col);
  }

  // 2. Hero Corner Building — Rounded corner facing the circle (3 staggered stars).
  const curveCentreX = 3.0, curveCentreZ = -3.5, curveOut = 4.22;
  const curveSpecs: [number, number, 5 | 7, number, number, StarColourName][] = [
    [0.28, 3.18, 7, 0.64, 0.58, "yellow"],
    [0.78, 5.10, 7, 0.72, 1.10, "red"],
    [1.26, 3.32, 5, 0.54, 0.46, "green"],
  ];
  for (const [angle, ly, pts, r, drop, col] of curveSpecs) {
    const lx = curveCentreX + Math.sin(angle) * curveOut;
    const lz = curveCentreZ + Math.cos(angle) * curveOut;
    const w = cornerLocalToWorld(lx, ly, lz, angle);
    push(w.x, w.y, w.z, w.yaw, pts, r, drop, col);
  }

  // 3. Hero Corner Building — East face (Sheen Bakery & east bays).
  const eastSpecs: [number, number, 5 | 7, number, number, StarColourName][] = [
    [-2.05, 3.25, 5, 0.50, 0.52, "yellow"],
    [-5.68, 3.02, 7, 0.66, 0.48, "white"],   // Right above Sheen Bakery!
    [-5.68, 5.15, 5, 0.56, 1.05, "red"],     // Upper floor over Sheen Bakery
    [-9.50, 3.30, 7, 0.54, 0.48, "green"],
    [-13.10, 3.15, 5, 0.52, 0.60, "red"],
    [-19.20, 3.15, 7, 0.56, 0.45, "yellow"],
    [-27.50, 3.40, 5, 0.50, 0.55, "white"],
  ];
  for (const [lz, ly, pts, r, drop, col] of eastSpecs) {
    const w = cornerLocalToWorld(-7.18, ly, lz, -Math.PI / 2);
    push(w.x, w.y, w.z, w.yaw, pts, r, drop, col);
  }

  // 4. Hero Corner Building — West face (facing west road & rain tree).
  const westSpecs: [number, number, 5 | 7, number, number, StarColourName][] = [
    [-5.60, 3.20, 7, 0.58, 0.55, "red"],
    [-9.60, 4.85, 5, 0.54, 1.15, "white"],
    [-13.40, 3.30, 7, 0.56, 0.48, "yellow"],
    [-19.80, 3.10, 5, 0.50, 0.50, "green"],
  ];
  for (const [lz, ly, pts, r, drop, col] of westSpecs) {
    const w = cornerLocalToWorld(7.18, ly, lz, Math.PI / 2);
    push(w.x, w.y, w.z, w.yaw, pts, r, drop, col);
  }

  // 5. Overhead stars suspended from the main pole-to-pole festive span across the shop apron (Pole 0 <-> Pole 1).
  const p0 = electricPoles[0], p1 = electricPoles[1];
  const spanYaw = Math.atan2(-(p1.z - p0.z), p1.x - p0.x);
  for (const [t, pts, r, col] of [
    [0.28, 7, 0.64, "red"],
    [0.50, 7, 0.72, "white"],
    [0.72, 5, 0.60, "yellow"],
  ] as const) {
    const x = p0.x + (p1.x - p0.x) * t;
    const z = p0.z + (p1.z - p0.z) * t;
    const sag = 0.95 * 4 * t * (1 - t);
    const wireY = 6.9 - sag;
    const drop = 0.75 + (t === 0.5 ? 0.35 : 0);
    push(x, wireY - drop - r, z, spanYaw, pts, r, drop, col);
  }

  // 6. Nearby OSM shop fronts facing the junction roads (within 82 m of circle).
  let osmStars = 0;
  for (const shell of map.buildings) {
    if (shell.buildingId === CORNER_BUILDING_ID || shell.buildingId === indianOilCanopyId || shell.buildingId === CIVIL_STATION_ID) continue;
    if (osmStars >= 16) break;
    const outer = shell.rings[0].length;
    for (let wi = 0; wi < outer && osmStars < 16; wi++) {
      const wall = shell.walls[wi];
      if (!wall.facesRoad || wall.distanceToRoad > 17) continue;
      const len = Math.hypot(wall.b.x - wall.a.x, wall.b.z - wall.a.z);
      if (len < 4.5) continue;
      const mx = (wall.a.x + wall.b.x) * 0.5;
      const mz = (wall.a.z + wall.b.z) * 0.5;
      if (Math.hypot(mx, mz) > 82) continue;
      const count = len > 11 ? 2 : 1;
      const wallYaw = Math.atan2(wall.outwardNormal.x, wall.outwardNormal.z);
      for (let k = 0; k < count && osmStars < 16; k++) {
        const frac = count === 1 ? 0.5 : 0.28 + k * 0.44;
        const sx = wall.a.x + (wall.b.x - wall.a.x) * frac + wall.outwardNormal.x * 0.75;
        const sz = wall.a.z + (wall.b.z - wall.a.z) * frac + wall.outwardNormal.z * 0.75;
        const radius = rand(0.46, 0.66);
        const drop = rand(0.42, 0.95);
        const maxHook = Math.max(3.35, Math.min(shell.height - 0.35, 3.7 + (osmStars % 3) * 0.72));
        const starY = Math.max(2.65, maxHook - drop - radius * 0.85);
        const points: 5 | 7 = osmStars % 2 === 0 ? 7 : 5;
        const colour = STAR_COLOUR_ORDER[osmStars % STAR_COLOUR_ORDER.length];
        push(sx, starY, sz, wallYaw, points, radius, drop, colour);
        osmStars++;
      }
    }
  }

  return out;
}

/** Build one folded 3D paper star (plus notched hanging tails and top cord) in world space. */
function buildSingleStarGeometry(spec: StarPlacement): BufferGeometry {
  const { x, y, z, yaw, points, radius, drop, colour, pattern, phase, sway } = spec;
  const col = STAR_COLOURS[colour];
  const depth = radius * (points === 5 ? 0.27 : 0.24);
  const innerR = radius * (points === 5 ? 0.39 : 0.46);
  const pivotX = x, pivotY = y + radius + drop, pivotZ = z;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const pivots: number[] = [];
  const phases: number[] = [];
  const metas: number[] = [];

  const aV = new Vector3(), bV = new Vector3(), cV = new Vector3();
  const ab = new Vector3(), ac = new Vector3(), nV = new Vector3();

  const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cy + lz * sy,
    y + ly,
    z - lx * sy + lz * cy,
  ];

  const pushTri = (
    p0: [number, number, number], p1: [number, number, number], p2: [number, number, number],
    uv0: [number, number], uv1: [number, number], uv2: [number, number],
    partKind: number, rgb: readonly [number, number, number],
  ) => {
    const w0 = toWorld(p0[0], p0[1], p0[2]);
    const w1 = toWorld(p1[0], p1[1], p1[2]);
    const w2 = toWorld(p2[0], p2[1], p2[2]);
    aV.set(w0[0], w0[1], w0[2]);
    bV.set(w1[0], w1[1], w1[2]);
    cV.set(w2[0], w2[1], w2[2]);
    ab.subVectors(bV, aV);
    ac.subVectors(cV, aV);
    nV.crossVectors(ab, ac).normalize();

    const pts = [w0, w1, w2];
    const triUvs = [uv0, uv1, uv2];
    for (let i = 0; i < 3; i++) {
      positions.push(pts[i][0], pts[i][1], pts[i][2]);
      normals.push(nV.x, nV.y, nV.z);
      uvs.push(triUvs[i][0], triUvs[i][1]);
      colors.push(rgb[0], rgb[1], rgb[2]);
      pivots.push(pivotX, pivotY, pivotZ);
      phases.push(phase, sway);
      metas.push(partKind, pattern, points);
    }
  };

  // Outer tips & inner valleys (tip 0 points straight up at +PI/2 so the cord hooks cleanly onto it).
  const tips: [number, number][] = [];
  const valleys: [number, number][] = [];
  const stepAngle = (Math.PI * 2) / points;
  for (let i = 0; i < points; i++) {
    const aTip = Math.PI / 2 + i * stepAngle;
    const aVal = aTip + stepAngle * 0.5;
    tips.push([Math.cos(aTip) * radius, Math.sin(aTip) * radius]);
    valleys.push([Math.cos(aVal) * innerR, Math.sin(aVal) * innerR]);
  }

  const frontApex: [number, number, number] = [0, 0, depth];
  const backApex: [number, number, number] = [0, 0, -depth];

  // Folded 3D triangular facets: uv.x = 0 on centre ridge, 1 at valley; uv.y = 0 at centre apex, 1 at outer tip.
  for (let i = 0; i < points; i++) {
    const tip: [number, number, number] = [tips[i][0], tips[i][1], 0];
    const vPrev = valleys[(i + points - 1) % points];
    const vNext = valleys[i];
    const leftVal: [number, number, number] = [vPrev[0], vPrev[1], 0];
    const rightVal: [number, number, number] = [vNext[0], vNext[1], 0];

    // Front two facets
    pushTri(frontApex, tip, leftVal, [0, 0], [0, 1], [1, 0.36], 1, col);
    pushTri(frontApex, rightVal, tip, [0, 0], [1, 0.36], [0, 1], 1, col);
    // Back two facets
    pushTri(backApex, leftVal, tip, [0, 0], [1, 0.36], [0, 1], 1, col);
    pushTri(backApex, tip, rightVal, [0, 0], [0, 1], [1, 0.36], 1, col);
  }

  // Two notched Kerala paper streamer tails hanging from the two lowest tips.
  const lowestIndices = tips
    .map((t, i) => ({ i, ty: t[1] }))
    .sort((a, b) => a.ty - b.ty)
    .slice(0, 2)
    .map((e) => e.i);

  for (const ti of lowestIndices) {
    const [tx, ty] = tips[ti];
    const tailLen = radius * 0.44;
    const halfW = radius * 0.085;
    const notchY = ty - tailLen * 0.76;
    const botY = ty - tailLen;
    // Slight crease in Z so the ribbon catches light.
    const topL: [number, number, number] = [tx - halfW * 0.55, ty + 0.01, 0.008];
    const topR: [number, number, number] = [tx + halfW * 0.55, ty + 0.01, -0.008];
    const botL: [number, number, number] = [tx - halfW, botY, 0.014];
    const botR: [number, number, number] = [tx + halfW, botY, -0.014];
    const notch: [number, number, number] = [tx, notchY, 0];
    pushTri(topL, botL, notch, [0.2, 0.2], [0.8, 1], [0.5, 0.75], 2, col);
    pushTri(topL, notch, topR, [0.2, 0.2], [0.5, 0.75], [0.2, 0.2], 2, col);
    pushTri(topR, notch, botR, [0.2, 0.2], [0.5, 0.75], [0.8, 1], 2, col);
  }

  // Hanging wire/cord from top tip (0, radius, 0) up to hook (0, radius + drop, 0).
  const cordR = 0.0065;
  const cordCol: readonly [number, number, number] = [0.09, 0.08, 0.07];
  for (let s = 0; s < 3; s++) {
    const a0 = (s * Math.PI * 2) / 3;
    const a1 = ((s + 1) * Math.PI * 2) / 3;
    const x0 = Math.cos(a0) * cordR, z0 = Math.sin(a0) * cordR;
    const x1 = Math.cos(a1) * cordR, z1 = Math.sin(a1) * cordR;
    const b0: [number, number, number] = [x0, radius - 0.02, z0];
    const b1: [number, number, number] = [x1, radius - 0.02, z1];
    const t0: [number, number, number] = [x0, radius + drop, z0];
    const t1: [number, number, number] = [x1, radius + drop, z1];
    pushTri(b0, b1, t1, [0, 0], [0, 0], [0, 1], 0, cordCol);
    pushTri(b0, t1, t0, [0, 0], [0, 1], [0, 1], 0, cordCol);
  }

  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  g.setAttribute("aColor", new BufferAttribute(new Float32Array(colors), 3));
  g.setAttribute("aPivot", new BufferAttribute(new Float32Array(pivots), 3));
  g.setAttribute("aPhase", new BufferAttribute(new Float32Array(phases), 2));
  g.setAttribute("aMeta", new BufferAttribute(new Float32Array(metas), 3));
  return g;
}

/** Build the single-draw-call Christmas paper stars mesh and its animation uniforms. */
export function createPaperStars(evening: boolean) {
  const placements = collectStarPlacements();
  const geometries = placements.map(buildSingleStarGeometry);
  const merged = mergeGeometries(geometries);
  if (!merged) throw new Error("Failed to merge Christmas paper stars");
  merged.computeBoundingSphere();
  if (merged.boundingSphere) merged.boundingSphere.radius += 0.6;

  const swayTime = uniform(0).setGroup(renderGroup);
  const motionScale = uniform(1).setGroup(renderGroup);

  const material = new MeshStandardNodeMaterial({ side: DoubleSide, name: "Christmas paper stars" });

  // GPU pendulum sway + gentle twist hinged around each star's top hanging hook.
  const pivot: Node = attribute("aPivot", "vec3");
  const phaseAttr: Node = attribute("aPhase", "vec2");
  const phase: Node = phaseAttr.x;
  const amp: Node = phaseAttr.y.mul(motionScale);
  const rel: Node = positionLocal.sub(pivot);

  const angZ: Node = sin((swayTime as Node).mul(1.35).add(phase)).mul(amp);
  const angX: Node = sin((swayTime as Node).mul(1.02).add(phase.mul(1.73))).mul(amp.mul(0.65));
  const angY: Node = sin((swayTime as Node).mul(0.58).add(phase.mul(2.17))).mul(amp.mul(1.45));

  const cy: Node = angY.cos(), sy: Node = angY.sin();
  const x1: Node = rel.x.mul(cy).add(rel.z.mul(sy));
  const z1: Node = rel.z.mul(cy).sub(rel.x.mul(sy));

  const cz: Node = angZ.cos(), sz: Node = angZ.sin();
  const x2: Node = x1.mul(cz).sub(rel.y.mul(sz));
  const y2: Node = x1.mul(sz).add(rel.y.mul(cz));

  const cx: Node = angX.cos(), sx: Node = angX.sin();
  const y3: Node = y2.mul(cx).sub(z1.mul(sx));
  const z3: Node = y2.mul(sx).add(z1.mul(cx));

  material.positionNode = pivot.add(vec3(x2, y3, z3));

  // Interior-lit folded paper with procedural geometric cut-out holes (diamonds, circles & centre rosette).
  const baseCol: Node = attribute("aColor", "vec3");
  const meta: Node = attribute("aMeta", "vec3"); // x: partKind (0 cord, 1 star, 2 tail), y: pattern, z: points
  const uCoord: Node = uv().x; // 0 along centre ridge, 1 at valley corner
  const vCoord: Node = uv().y; // 0 at glowing centre apex, 1 at outer tip

  const isStar: Node = step(0.5, meta.x).mul(step(meta.x, 1.5));
  const isTail: Node = step(1.5, meta.x);

  // Pattern 0: diamond punch-outs along each arm + centre petal cutout.
  const d0a: Node = abs(uCoord.sub(0.30)).mul(1.35).add(abs(vCoord.sub(0.36)).mul(1.45));
  const d0b: Node = abs(uCoord.sub(0.22)).mul(1.55).add(abs(vCoord.sub(0.62)).mul(1.55));
  const d0c: Node = vec2(uCoord.sub(0.52).mul(1.4), vCoord.sub(0.24).mul(1.8)).length();
  const hole0: Node = smoothstep(0.105, 0.145, d0a).oneMinus()
    .max(smoothstep(0.085, 0.12, d0b).oneMinus())
    .max(smoothstep(0.08, 0.115, d0c).oneMinus());

  // Pattern 1: circular polka-filigree cutouts down the arm + crisp inner slit.
  const c1a: Node = vec2(uCoord.sub(0.26).mul(1.5), vCoord.sub(0.29).mul(1.5)).length();
  const c1b: Node = vec2(uCoord.sub(0.20).mul(1.7), vCoord.sub(0.52).mul(1.7)).length();
  const c1c: Node = vec2(uCoord.sub(0.14).mul(2.1), vCoord.sub(0.73).mul(2.1)).length();
  const c1d: Node = vec2(uCoord.sub(0.54).mul(1.6), vCoord.sub(0.36).mul(1.6)).length();
  const hole1: Node = smoothstep(0.095, 0.135, c1a).oneMinus()
    .max(smoothstep(0.08, 0.115, c1b).oneMinus())
    .max(smoothstep(0.065, 0.10, c1c).oneMinus())
    .max(smoothstep(0.075, 0.11, c1d).oneMinus());

  // Pattern 2: ornate lattice slits + star-center ring.
  const s2a: Node = abs(uCoord.sub(0.34)).mul(1.8).max(abs(vCoord.sub(0.42)).mul(0.85));
  const s2b: Node = abs(uCoord.sub(0.18)).mul(1.6).add(abs(vCoord.sub(0.68)).mul(1.6));
  const s2c: Node = vec2(uCoord.sub(0.46).mul(1.6), vCoord.sub(0.20).mul(2.0)).length();
  const hole2: Node = smoothstep(0.085, 0.125, s2a).oneMinus()
    .max(smoothstep(0.075, 0.11, s2b).oneMinus())
    .max(smoothstep(0.07, 0.105, s2c).oneMinus());

  const patSel01: Node = select(meta.y.lessThan(0.5), hole0, hole1);
  const cutout: Node = select(meta.y.greaterThan(1.5), hole2, patSel01).mul(isStar);

  // Subtle dark trim border right around the outer paper edge and along the folded crease.
  const ridgeHighlight: Node = smoothstep(0.0, 0.14, uCoord).oneMinus().mul(0.22);
  const valleyShade: Node = smoothstep(0.62, 1.0, uCoord).mul(0.32);
  const edgeTrim: Node = smoothstep(0.88, 0.96, vCoord.add(uCoord.mul(0.62))).mul(isStar);

  // Paper fiber variation + warm radial bulb falloff from the star's core.
  const grain: Node = sin(uCoord.mul(73).add(vCoord.mul(41))).mul(sin(vCoord.mul(97).sub(uCoord.mul(29)))).mul(0.045).add(1);
  const coreGlow: Node = float(1).div(vCoord.mul(vCoord).mul(2.1).add(uCoord.mul(0.45)).add(0.34)).clamp(0.22, 2.4);
  const flicker: Node = sin((swayTime as Node).mul(2.1).add(phase.mul(3.0))).mul(0.04).add(1);

  const warmBulb: Node = vec3(1.0, 0.86, 0.56);
  const paperTint: Node = mix(baseCol, vec3(0.98, 0.94, 0.84), edgeTrim.mul(0.55))
    .mul(float(1).sub(valleyShade).add(ridgeHighlight))
    .mul(grain);

  const albedo: Node = mix(
    mix(baseCol, paperTint.mul(0.75), isTail),
    mix(paperTint, warmBulb, cutout.mul(0.85)),
    isStar,
  );

  // Lit from inside: saturated glowing paper + luminous incandescent cutouts (stronger at evening).
  const power = evening ? 1.0 : 0.42;
  const paperEmit: Node = paperTint.mul(coreGlow.mul(0.95).add(0.35)).mul(vec3(1.08, 0.98, 0.86)).mul(power);
  const holeEmit: Node = vec3(5.6, 4.1, 1.85).mul(power);
  const tailEmit: Node = baseCol.mul(pow(vCoord.oneMinus().clamp(0, 1), 1.8)).mul(0.38 * power);
  const finalEmit: Node = mix(
    tailEmit.mul(isTail),
    mix(paperEmit, holeEmit, cutout).mul(flicker),
    isStar,
  );

  // Keep normals normalized so PBR specular behaves gently on the folded paper creases.
  material.colorNode = vec4(albedo, 1);
  material.emissiveNode = finalEmit;
  material.roughnessNode = mix(float(0.72), float(0.88), isStar.oneMinus());
  material.metalnessNode = float(0);

  const mesh = new Mesh(merged, material);
  mesh.name = "ChristmasStars";
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.layers.set(NOT_MIRRORED);

  return {
    mesh,
    placements,
    update(time: number, reduced: boolean) {
      swayTime.value = reduced ? 0 : time;
      motionScale.value = reduced ? 0 : 1;
    },
  };
}
