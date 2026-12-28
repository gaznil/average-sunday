import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Point3 } from "./kit.ts";

export type SeatedPose = "handlebar" | "wheel" | "window" | "grab" | "doze" | "phone";

export interface SeatedOptions {
  pose: SeatedPose;
  seed: number;
  far?: boolean;
  /** Kerala autorickshaw/bus uniform khaki shirt. */
  khaki?: boolean;
  /** Mirror asymmetric poses (e.g. right-side window or grab bar). */
  mirror?: boolean;
}

type HairKind = "short" | "parting" | "balding" | "plait" | "bun" | "headscarf";
type BottomKind = "mundu" | "trousers" | "saree";
type RGB = [number, number, number];

interface Variant {
  female: boolean;
  scaleW: number;
  scaleD: number;
  scaleH: number;
  belly: number;
  bust: number;
  hair: HairKind;
  moustache: boolean;
  bottom: BottomKind;
  skin: RGB;
  hairCol: RGB;
  topCol: RGB;
  bottomCol: RGB;
  trimCol: RGB;
  sandalCol: RGB;
  check: boolean;
}

const SKIN_HEX = ["#583829", "#694533", "#79513c", "#885d44", "#976b4f", "#a3785b"] as const;
const SHIRT_HEX = ["#cad4dc", "#7a323b", "#4e6b58", "#d7c9ab", "#3b516e", "#9a6c3c", "#586b74", "#c9b592"] as const;
const SAREE_HEX = ["#245b5f", "#8a293a", "#c8a962", "#474278", "#2d5f42", "#9e4930"] as const;
const SAREE_TRIM = ["#e2be62", "#f0d484", "#982834", "#e6c670", "#dfb85a", "#f2dc96"] as const;
const SCARF_HEX = ["#e4ddd0", "#617d70", "#9f626a", "#2b3f5e", "#b9813a"] as const;
const LUNGI_HEX = ["#354962", "#35574e", "#6a3a44"] as const;
const LUNGI_TRIM = ["#8fa2ae", "#8ba07d", "#b58578"] as const;
const TROUSER_HEX = ["#22252c", "#2d323b", "#3a352e", "#282e38"] as const;
const KHAKI_HEX = ["#9f8756", "#967e4f", "#a8905e"] as const;

const tmpCol = new Color();
function hexRgb(hex: string, mul = 1): RGB {
  tmpCol.set(hex);
  return [
    Math.min(1, tmpCol.r * mul),
    Math.min(1, tmpCol.g * mul),
    Math.min(1, tmpCol.b * mul),
  ];
}

function shadeRgb(c: RGB, k: number): RGB {
  return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const s = 1 - t;
  return [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
}

function hashInt(n: number): number {
  let x = (Math.floor(n) ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

function pick<T>(list: readonly T[], h: number): T {
  return list[h % list.length];
}

function chooseVariant(seed: number, khaki: boolean): Variant {
  const h0 = hashInt(seed + 17);
  const h1 = hashInt(seed * 31 + 7);
  const h2 = hashInt(seed * 97 + 13);
  // Khaki uniform drivers use the 3 male archetypes; passengers span all 6 archetypes.
  const arch = khaki ? h0 % 3 : Math.abs(Math.floor(seed)) % 6;
  const skinBase = hexRgb(pick(SKIN_HEX, (arch + (h1 % 3)) % SKIN_HEX.length), 0.94 + ((h2 % 13) / 100));
  const sandalCol = hexRgb(h1 % 2 === 0 ? "#2b2420" : "#3d2c22");

  if (arch === 0) {
    // Broad-shouldered Kannur man, side parting + moustache, collared shirt & white/checked mundu.
    const whiteMundu = !khaki && h1 % 3 !== 0;
    return {
      female: false, scaleW: 1.05, scaleD: 1.08, scaleH: 1.01, belly: 0.018, bust: 0,
      hair: "parting", moustache: true, bottom: khaki ? "trousers" : "mundu",
      skin: skinBase, hairCol: hexRgb("#181514"),
      topCol: hexRgb(khaki ? pick(KHAKI_HEX, h1) : pick(SHIRT_HEX, h1)),
      bottomCol: hexRgb(khaki ? pick(TROUSER_HEX, h2) : whiteMundu ? "#e2dcc8" : pick(LUNGI_HEX, h2)),
      trimCol: hexRgb(whiteMundu ? "#c49a3c" : pick(LUNGI_TRIM, h2)),
      sandalCol, check: !khaki && !whiteMundu,
    };
  }
  if (arch === 1) {
    // Lean younger man, short hair, collared shirt & trousers.
    return {
      female: false, scaleW: 0.96, scaleD: 0.94, scaleH: 1.03, belly: 0.004, bust: 0,
      hair: "short", moustache: khaki || h2 % 3 === 0, bottom: "trousers",
      skin: skinBase, hairCol: hexRgb("#1c1816"),
      topCol: hexRgb(khaki ? pick(KHAKI_HEX, h1) : pick(SHIRT_HEX, h1 + 2)),
      bottomCol: hexRgb(pick(TROUSER_HEX, h2)),
      trimCol: hexRgb("#1c1f24"),
      sandalCol, check: false,
    };
  }
  if (arch === 2) {
    // Older uncle, rounded build, balding grey hair & moustache, folded lungi/mundu.
    const checked = !khaki && h1 % 2 === 0;
    return {
      female: false, scaleW: 1.07, scaleD: 1.13, scaleH: 0.97, belly: 0.026, bust: 0,
      hair: "balding", moustache: true, bottom: khaki ? "trousers" : "mundu",
      skin: skinBase, hairCol: hexRgb("#6f6c68"),
      topCol: hexRgb(khaki ? pick(KHAKI_HEX, h1) : pick(SHIRT_HEX, h1 + 4)),
      bottomCol: hexRgb(khaki ? pick(TROUSER_HEX, h2) : checked ? pick(LUNGI_HEX, h2) : "#dfd7be"),
      trimCol: hexRgb(checked ? pick(LUNGI_TRIM, h2) : "#6d704a"),
      sandalCol, check: checked,
    };
  }
  if (arch === 3) {
    // Woman in woven Kerala saree with low bun & jasmine flowers.
    const idx = h1 % SAREE_HEX.length;
    const saree = hexRgb(SAREE_HEX[idx]);
    return {
      female: true, scaleW: 0.89, scaleD: 0.92, scaleH: 0.94, belly: 0.006, bust: 0.022,
      hair: "bun", moustache: false, bottom: "saree",
      skin: skinBase, hairCol: hexRgb("#161414"),
      topCol: shadeRgb(saree, 0.72),
      bottomCol: saree,
      trimCol: hexRgb(SAREE_TRIM[idx]),
      sandalCol, check: false,
    };
  }
  if (arch === 4) {
    // Slender young woman with long braided plait in kasavu / festive saree.
    const idx = (h1 + 2) % SAREE_HEX.length;
    const saree = hexRgb(idx % 2 === 0 ? "#dfd4b8" : SAREE_HEX[idx]);
    const trim = hexRgb(idx % 2 === 0 ? "#d6a944" : SAREE_TRIM[idx]);
    return {
      female: true, scaleW: 0.85, scaleD: 0.87, scaleH: 0.93, belly: 0.002, bust: 0.018,
      hair: "plait", moustache: false, bottom: "saree",
      skin: skinBase, hairCol: hexRgb("#191514"),
      topCol: hexRgb(idx % 2 === 0 ? "#7c2635" : SAREE_HEX[(idx + 1) % SAREE_HEX.length], 0.78),
      bottomCol: saree,
      trimCol: trim,
      sandalCol, check: false,
    };
  }
  // Arch 5: Kannur woman in draped headscarf (thattam) and modest saree/kurta.
  const scarf = hexRgb(pick(SCARF_HEX, h1));
  const dress = hexRgb(SAREE_HEX[(h2 + 1) % SAREE_HEX.length]);
  return {
    female: true, scaleW: 0.88, scaleD: 0.91, scaleH: 0.95, belly: 0.006, bust: 0.02,
    hair: "headscarf", moustache: false, bottom: "saree",
    skin: skinBase, hairCol: scarf,
    topCol: shadeRgb(dress, 0.82),
    bottomCol: dress,
    trimCol: mixRgb(dress, scarf, 0.55),
    sandalCol, check: false,
  };
}

/** Indexed smooth loft with shared wrap seam so computeVertexNormals has zero hard creases. */
function loft(
  rings: Point3[][],
  closedU: boolean,
  capStart: Point3 | null,
  capEnd: Point3 | null,
  colorAt: (r: number, c: number, p: Point3) => RGB,
  roughAt: number | ((r: number, c: number) => number),
): BufferGeometry {
  const rowCount = rings.length;
  const cols = rings[0].length;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rowCount; r++) {
    const ring = rings[r];
    for (let c = 0; c < cols; c++) {
      const p = ring[c];
      positions.push(p[0], p[1], p[2]);
      const rgb = colorAt(r, c, p);
      colors.push(rgb[0], rgb[1], rgb[2]);
      const rough = typeof roughAt === "function" ? roughAt(r, c) : roughAt;
      uvs.push(rough, 0);
    }
  }

  const segs = closedU ? cols : cols - 1;
  for (let r = 0; r < rowCount - 1; r++) {
    const rowA = r * cols;
    const rowB = (r + 1) * cols;
    for (let c = 0; c < segs; c++) {
      const cn = (c + 1) % cols;
      const a = rowA + c;
      const b = rowA + cn;
      const cIdx = rowB + c;
      const d = rowB + cn;
      indices.push(a, b, d, a, d, cIdx);
    }
  }

  if (capStart) {
    const apex = positions.length / 3;
    positions.push(capStart[0], capStart[1], capStart[2]);
    const rgb = colorAt(0, 0, capStart);
    colors.push(rgb[0], rgb[1], rgb[2]);
    uvs.push(typeof roughAt === "function" ? roughAt(0, 0) : roughAt, 0);
    for (let c = 0; c < segs; c++) {
      const cn = (c + 1) % cols;
      indices.push(apex, cn, c);
    }
  }

  if (capEnd) {
    const apex = positions.length / 3;
    const lastRow = (rowCount - 1) * cols;
    positions.push(capEnd[0], capEnd[1], capEnd[2]);
    const rgb = colorAt(rowCount - 1, 0, capEnd);
    colors.push(rgb[0], rgb[1], rgb[2]);
    uvs.push(typeof roughAt === "function" ? roughAt(rowCount - 1, 0) : roughAt, 0);
    for (let c = 0; c < segs; c++) {
      const cn = (c + 1) % cols;
      indices.push(apex, lastRow + c, lastRow + cn);
    }
  }

  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Smooth elliptical tube along 3D stations using parallel transport so limbs never pinch or twist. */
function tubeChain(
  pts: Point3[],
  radii: [number, number][],
  sides: number,
  colorAt: (r: number, c: number, p: Point3) => RGB,
  rough: number,
  capStart = true,
  capEnd = true,
  refHint: Point3 = [1, 0, 0],
): BufferGeometry {
  const n = pts.length;
  const vecs = pts.map((p) => new Vector3(...p));
  const tangents: Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const prev = vecs[Math.max(0, i - 1)];
    const next = vecs[Math.min(n - 1, i + 1)];
    const t = next.clone().sub(prev);
    if (t.lengthSq() < 1e-8) t.set(0, 1, 0);
    else t.normalize();
    tangents.push(t);
  }

  const uAxis = new Vector3(...refHint);
  uAxis.addScaledVector(tangents[0], -uAxis.dot(tangents[0]));
  if (uAxis.lengthSq() < 1e-4) {
    if (Math.abs(tangents[0].x) < 0.8) uAxis.set(1, 0, 0);
    else uAxis.set(0, 1, 0);
    uAxis.addScaledVector(tangents[0], -uAxis.dot(tangents[0]));
  }
  uAxis.normalize();
  const vAxis = new Vector3().crossVectors(tangents[0], uAxis).normalize();

  const rings: Point3[][] = [];
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const tPrev = tangents[i - 1], tCur = tangents[i];
      const dot = Math.max(-1, Math.min(1, tPrev.dot(tCur)));
      if (dot < 0.9999) {
        const axis = new Vector3().crossVectors(tPrev, tCur);
        const len = axis.length();
        if (len > 1e-5) {
          axis.divideScalar(len);
          const ang = Math.acos(dot);
          uAxis.applyAxisAngle(axis, ang);
          vAxis.applyAxisAngle(axis, ang);
        }
      }
      uAxis.addScaledVector(tCur, -uAxis.dot(tCur)).normalize();
      vAxis.crossVectors(tCur, uAxis).normalize();
    }
    const [ru, rv] = radii[i];
    const c = vecs[i];
    const ring: Point3[] = [];
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const ca = Math.cos(a) * ru;
      const sa = Math.sin(a) * rv;
      ring.push([
        c.x + uAxis.x * ca + vAxis.x * sa,
        c.y + uAxis.y * ca + vAxis.y * sa,
        c.z + uAxis.z * ca + vAxis.z * sa,
      ]);
    }
    rings.push(ring);
  }

  const startCap: Point3 | null = capStart
    ? [
        vecs[0].x - tangents[0].x * radii[0][0] * 0.45,
        vecs[0].y - tangents[0].y * radii[0][0] * 0.45,
        vecs[0].z - tangents[0].z * radii[0][0] * 0.45,
      ]
    : null;
  const endCap: Point3 | null = capEnd
    ? [
        vecs[n - 1].x + tangents[n - 1].x * radii[n - 1][0] * 0.45,
        vecs[n - 1].y + tangents[n - 1].y * radii[n - 1][0] * 0.45,
        vecs[n - 1].z + tangents[n - 1].z * radii[n - 1][0] * 0.45,
      ]
    : null;
  return loft(rings, true, startCap, endCap, colorAt, rough);
}

/** Analytical 2-bone limb IK so arms bend naturally at the elbow with exact lengths. */
function solveElbow(shoulder: Point3, wrist: Point3, upperLen: number, foreLen: number, poleHint: Point3): Point3 {
  const s = new Vector3(...shoulder);
  const w = new Vector3(...wrist);
  const line = w.clone().sub(s);
  const raw = line.length();
  const maxReach = (upperLen + foreLen) * 0.992;
  const d = Math.max(0.02, Math.min(raw, maxReach));
  const dir = raw > 1e-5 ? line.divideScalar(raw) : new Vector3(0, 0, 1);
  const along = (upperLen * upperLen - foreLen * foreLen + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));
  const pole = new Vector3(...poleHint);
  pole.addScaledVector(dir, -pole.dot(dir));
  if (pole.lengthSq() < 1e-5) pole.set(0, -1, 0);
  else pole.normalize();
  return [
    s.x + dir.x * along + pole.x * out,
    s.y + dir.y * along + pole.y * out,
    s.z + dir.z * along + pole.z * out,
  ];
}

function lerp3(a: Point3, b: Point3, t: number): Point3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function rotatePoint(p: Point3, pivot: Point3, rx: number, ry: number, rz: number): Point3 {
  let x = p[0] - pivot[0];
  let y = p[1] - pivot[1];
  let z = p[2] - pivot[2];
  if (rz !== 0) {
    const cz = Math.cos(rz), sz = Math.sin(rz);
    const nx = x * cz - y * sz;
    const ny = x * sz + y * cz;
    x = nx; y = ny;
  }
  if (rx !== 0) {
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const ny = y * cx - z * sx;
    const nz = y * sx + z * cx;
    y = ny; z = nz;
  }
  if (ry !== 0) {
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const nx = x * cy + z * sy;
    const nz = -x * sy + z * cy;
    x = nx; z = nz;
  }
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}

function transformGeom(g: BufferGeometry, pivot: Point3, rx: number, ry: number, rz: number): BufferGeometry {
  if (rx === 0 && ry === 0 && rz === 0) return g;
  const pos = g.getAttribute("position") as BufferAttribute;
  const nrm = g.getAttribute("normal") as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const p = rotatePoint([pos.getX(i), pos.getY(i), pos.getZ(i)], pivot, rx, ry, rz);
    pos.setXYZ(i, p[0], p[1], p[2]);
    const n = rotatePoint([nrm.getX(i), nrm.getY(i), nrm.getZ(i)], [0, 0, 0], rx, ry, rz);
    nrm.setXYZ(i, n[0], n[1], n[2]);
  }
  return g;
}

/** Sculpted anatomical head (skull, jaw, chin, brow ridge, eye sockets, nose, neck) + ears + vertex-colour face. */
function buildHead(v: Variant, neckPivot: Point3, headRot: Point3, far: boolean): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const hs = v.female ? 0.94 : 1.0;
  const deg = (d: number) => (d * Math.PI) / 180;
  // Front-clustered azimuth angles so nose (0), inner eyes (±13), eyes (±25), cheeks (±42) land on exact columns.
  const angles = far
    ? [0, 56, 118, 180, -118, -56].map(deg)
    : [0, 13, 25, 42, 66, 100, 138, 180, -138, -100, -66, -42, -25, -13].map(deg);

  // [yOffset, rx, rz, zShift] from neck base up to cranium.
  const spec: [number, number, number, number][] = far
    ? [
        [-0.045, 0.050, 0.050, -0.012],
        [0.014, 0.058, 0.072, 0.006],
        [0.082, 0.078, 0.095, 0.002],
        [0.148, 0.068, 0.086, -0.008],
      ]
    : [
        [-0.055, 0.052, 0.052, -0.014], // 0: neck base
        [-0.006, 0.046, 0.048, -0.013], // 1: upper neck / under-jaw tuck
        [0.022, 0.056, 0.078, 0.006],   // 2: chin & jawline
        [0.045, 0.066, 0.085, 0.007],   // 3: lower lip / jaw
        [0.059, 0.071, 0.088, 0.006],   // 4: mouth line / upper lip
        [0.081, 0.075, 0.092, 0.004],   // 5: nose tip & cheekbones
        [0.103, 0.077, 0.092, 0.001],   // 6: eye sockets & nasal bridge
        [0.122, 0.079, 0.096, 0.000],   // 7: brow ridge & temples
        [0.156, 0.074, 0.094, -0.008],  // 8: forehead & upper cranium
      ];

  const rings: Point3[][] = spec.map(([dy, rx, rz, zs], r) =>
    angles.map((a) => {
      const sa = Math.sin(a), ca = Math.cos(a);
      const absDeg = Math.abs((a * 180) / Math.PI);
      let radX = rx * hs, radZ = rz * hs;
      const y = neckPivot[1] + dy * hs;
      const zOff = zs * hs;

      if (!far) {
        if (r === 2) {
          if (absDeg < 30) radZ += (1 - absDeg / 30) * 0.012 * hs;
          if (absDeg > 95) radZ *= 0.72;
        }
        if (r === 3 && absDeg < 28) radZ += (1 - absDeg / 28) * 0.007 * hs;
        if (r === 4 && absDeg < 28) radZ += (1 - absDeg / 28) * 0.004 * hs;
        if (r === 5) {
          if (absDeg < 18) radZ += (1 - absDeg / 18) * 0.024 * hs; // 3D nose tip
          else if (absDeg < 48) radX += 0.004 * hs; // cheekbones
        }
        if (r === 6) {
          if (absDeg < 10) radZ += 0.011 * hs; // nose bridge
          else if (absDeg > 12 && absDeg < 36) radZ -= 0.009 * hs; // recessed eye socket
        }
        if (r === 7 && absDeg < 46) radZ += (1 - absDeg / 46) * 0.008 * hs; // brow ridge
        if (r >= 6 && r <= 8 && ca < -0.2) radZ += (-ca - 0.2) * 0.013 * hs; // occiput
      } else if (r === 2 && absDeg < 15) {
        radZ += 0.012 * hs;
      }

      return [neckPivot[0] + sa * radX, y, neckPivot[2] + zOff + ca * radZ];
    }),
  );

  const eyeDark = hexRgb("#140f0c");
  const browCol = v.hair === "headscarf" ? hexRgb("#1a1513") : shadeRgb(v.hairCol, 0.9);
  const lipUpper = mixRgb(shadeRgb(v.skin, 0.68), hexRgb("#6b3230"), 0.42);
  const lipLower = mixRgb(shadeRgb(v.skin, 0.84), hexRgb("#7e403c"), 0.36);

  const headGeo = loft(
    rings,
    true,
    [neckPivot[0], neckPivot[1] - 0.06 * hs, neckPivot[2] - 0.014 * hs],
    [neckPivot[0], neckPivot[1] + (far ? 0.178 : 0.190) * hs, neckPivot[2] - 0.011 * hs],
    (r, c) => {
      const absDeg = Math.abs((angles[c] * 180) / Math.PI);
      if (r === 0) return shadeRgb(v.skin, 0.82);
      if (r === 1) return shadeRgb(v.skin, 0.78);
      if (far) return v.skin;
      if (r === 6 && Math.abs(absDeg - 25) < 4) return eyeDark;
      if (r === 6 && Math.abs(absDeg - 13) < 3) return shadeRgb(v.skin, 0.85);
      if (r === 7 && absDeg >= 12 && absDeg <= 43) return mixRgb(v.skin, browCol, absDeg < 30 ? 0.88 : 0.58);
      if (r === 4 && absDeg <= 26) return absDeg <= 14 ? lipUpper : mixRgb(v.skin, lipUpper, 0.52);
      if (r === 3 && absDeg <= 15) return lipLower;
      if (r === 2 && absDeg > 60) return shadeRgb(v.skin, 0.88);
      if (r === 5 && absDeg < 14) return shadeRgb(v.skin, 1.04);
      return v.skin;
    },
    0.64,
  );
  parts.push(transformGeom(headGeo, neckPivot, headRot[0], headRot[1], headRot[2]));

  // Sculpted 3D ears (near only, outward CCW winding on both sides).
  if (!far) {
    const earCol = mixRgb(v.skin, hexRgb("#8c4d3e"), 0.16);
    for (const s of [-1, 1]) {
      const earRings: Point3[][] = [
        [0.003, -0.020, -0.008, 0.005, 0.007],
        [0.011, 0.002, -0.011, 0.006, 0.011],
        [0.005, 0.022, -0.004, 0.004, 0.007],
      ].map(([ex, ey, ez, tx, wz]) => {
        const pts: Point3[] = [];
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          pts.push([
            neckPivot[0] + (s * (0.075 + ex) + Math.sin(ang) * tx) * hs,
            neckPivot[1] + (0.095 + ey) * hs,
            neckPivot[2] + (-0.005 + ez + Math.cos(ang) * wz) * hs,
          ]);
        }
        return pts;
      });
      const earGeo = loft(
        earRings, true,
        [neckPivot[0] + s * 0.077 * hs, neckPivot[1] + 0.068 * hs, neckPivot[2] - 0.010 * hs],
        [neckPivot[0] + s * 0.077 * hs, neckPivot[1] + 0.122 * hs, neckPivot[2] - 0.006 * hs],
        (r) => shadeRgb(earCol, r === 0 ? 0.88 : 1),
        0.66,
      );
      parts.push(transformGeom(earGeo, neckPivot, headRot[0], headRot[1], headRot[2]));
    }
  }

  parts.push(...buildHair(v, neckPivot, headRot, hs, far));
  return parts;
}

/** Separate 3D hair volumes (short, side parting, balding grey, long plait, bun, headscarf) + moustache. */
function buildHair(v: Variant, neckPivot: Point3, headRot: Point3, hs: number, far: boolean): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const hCol = v.hairCol;
  const hairRough = v.hair === "headscarf" ? 0.88 : 0.78;
  const cols = far ? 6 : 10;

  if (v.hair === "headscarf") {
    const rows: [number, number, number, number][] = far
      ? [
          [-0.050, 0.098, 0.094, -0.010],
          [0.062, 0.092, 0.106, -0.006],
          [0.158, 0.082, 0.100, -0.010],
        ]
      : [
          [-0.066, 0.124, 0.104, -0.010],
          [-0.012, 0.088, 0.096, -0.008],
          [0.052, 0.089, 0.103, -0.010],
          [0.118, 0.090, 0.106, -0.008],
          [0.168, 0.076, 0.094, -0.010],
        ];
    const rings: Point3[][] = rows.map(([dy, rx, rz, zs], r) => {
      const ring: Point3[] = [];
      for (let c = 0; c < cols; c++) {
        const a = (c / cols) * Math.PI * 2;
        const sa = Math.sin(a), ca = Math.cos(a);
        const front = Math.max(0, ca);
        let rZ = rz, rX = rx, y = dy;
        if (!far && r >= 2 && r <= 3 && front > 0.35) {
          rZ = 0.064;
          rX = 0.066;
        } else if (far && r === 1 && front > 0.45) {
          rZ = 0.060;
        }
        if (r === 1 && front > 0.5) y += 0.016;
        const fold = Math.sin(a * 5 + r * 1.4) * 0.003;
        ring.push([
          neckPivot[0] + sa * (rX + fold) * hs,
          neckPivot[1] + y * hs,
          neckPivot[2] + (zs + ca * (rZ + fold)) * hs,
        ]);
      }
      return ring;
    });
    const scarfGeo = loft(
      rings, true, null,
      [neckPivot[0], neckPivot[1] + 0.198 * hs, neckPivot[2] - 0.012 * hs],
      (r, c) => shadeRgb(hCol, (r === 0 ? 0.88 : 1) * (0.94 + Math.sin((c / cols) * Math.PI * 10 + r) * 0.05)),
      hairRough,
    );
    parts.push(transformGeom(scarfGeo, neckPivot, headRot[0], headRot[1], headRot[2]));
    return parts;
  }

  const balding = v.hair === "balding";
  const parting = v.hair === "parting";
  const woman = v.female;
  const capSpec: [number, number, number, number][] = far
    ? [
        [0.088, 0.084, 0.102, -0.008],
        [0.162, 0.074, 0.092, -0.010],
      ]
    : balding
      ? [
          [0.036, 0.072, 0.086, -0.016],
          [0.088, 0.085, 0.102, -0.010],
          [0.140, 0.082, 0.100, -0.014],
        ]
      : [
          [0.038, 0.072, 0.086, -0.016],
          [0.095, 0.085, 0.102, -0.008],
          [0.146, 0.086, 0.105, -0.006],
          [0.180, 0.068, 0.086, -0.010],
        ];

  const capRings: Point3[][] = capSpec.map(([dy, rx, rz, zs], r) => {
    const ring: Point3[] = [];
    for (let c = 0; c < cols; c++) {
      const a = (c / cols) * Math.PI * 2;
      const sa = Math.sin(a), ca = Math.cos(a);
      const front = Math.max(0, ca);
      let y = dy;
      let radX = rx, radZ = rz;
      if (balding) {
        if (ca > -0.15) {
          radZ *= 0.86 - front * 0.22;
          radX *= 0.96 - front * 0.12;
          if (r >= 1) y -= front * 0.022;
        }
      } else {
        if (r === 0) {
          if (ca > -0.25) {
            y = woman ? 0.114 : 0.132;
            radZ = 0.084;
            radX = 0.075;
          } else if (woman) {
            y = 0.028;
            radZ = 0.098;
          }
        } else if (r === 1 && !far && ca > 0.1) {
          y += front * (woman ? 0.040 : 0.048);
          radZ -= front * 0.005;
        }
        if (parting && !far && r >= 2) {
          const partGroove = Math.exp(-(((sa - 0.42) / 0.18) ** 2)) * 0.008;
          const wave = sa < 0.35 ? 0.009 * (1 - Math.abs(sa + 0.15)) : 0;
          y += wave - partGroove;
          radX += wave * 0.6;
        }
        if (woman && !far && r >= 1 && r <= 2) {
          radX += 0.007;
          radZ += 0.006;
        }
      }
      ring.push([
        neckPivot[0] + sa * radX * hs,
        neckPivot[1] + y * hs,
        neckPivot[2] + (zs + ca * radZ) * hs,
      ]);
    }
    return ring;
  });

  const capGeo = loft(
    capRings,
    true,
    null,
    balding ? null : [neckPivot[0], neckPivot[1] + (parting ? 0.204 : 0.198) * hs, neckPivot[2] - 0.011 * hs],
    (r, c) => shadeRgb(hCol, 0.90 + (r / capSpec.length) * 0.16 + Math.sin(c * 2.1) * 0.04),
    hairRough,
  );
  parts.push(transformGeom(capGeo, neckPivot, headRot[0], headRot[1], headRot[2]));

  // Sculpted 3D moustache on male variants.
  if (v.moustache && !far) {
    const mPts: Point3[] = [
      [neckPivot[0] - 0.031 * hs, neckPivot[1] + 0.056 * hs, neckPivot[2] + 0.079 * hs],
      [neckPivot[0] - 0.012 * hs, neckPivot[1] + 0.066 * hs, neckPivot[2] + 0.094 * hs],
      [neckPivot[0] + 0.012 * hs, neckPivot[1] + 0.066 * hs, neckPivot[2] + 0.094 * hs],
      [neckPivot[0] + 0.031 * hs, neckPivot[1] + 0.056 * hs, neckPivot[2] + 0.079 * hs],
    ];
    const mGeo = tubeChain(
      mPts, [[0.004, 0.004], [0.009, 0.007], [0.009, 0.007], [0.004, 0.004]],
      4, () => shadeRgb(hCol, 0.85), hairRough, true, true, [0, 1, 0],
    );
    parts.push(transformGeom(mGeo, neckPivot, headRot[0], headRot[1], headRot[2]));
  }

  // Low chignon bun + white jasmine flowers (mullappoo) for bun variant.
  if (v.hair === "bun") {
    const bunCenter: Point3 = [neckPivot[0], neckPivot[1] + 0.066 * hs, neckPivot[2] - 0.106 * hs];
    const bSides = far ? 4 : 8;
    const bSpec: [number, number][] = far ? [[-0.022, 0.036], [0.020, 0.036]] : [[-0.028, 0.028], [0.0, 0.046], [0.026, 0.030]];
    const bRings: Point3[][] = bSpec.map(([dy, rad]) => {
      const ring: Point3[] = [];
      for (let c = 0; c < bSides; c++) {
        const a = (c / bSides) * Math.PI * 2;
        ring.push([bunCenter[0] + Math.sin(a) * rad * hs, bunCenter[1] + dy * hs, bunCenter[2] + Math.cos(a) * rad * 0.86 * hs]);
      }
      return ring;
    });
    const bunGeo = loft(
      bRings, true,
      [bunCenter[0], bunCenter[1] - 0.040 * hs, bunCenter[2]],
      [bunCenter[0], bunCenter[1] + 0.038 * hs, bunCenter[2]],
      (r) => shadeRgb(hCol, r === 0 ? 0.8 : 1), hairRough,
    );
    parts.push(transformGeom(bunGeo, neckPivot, headRot[0], headRot[1], headRot[2]));

    if (!far) {
      const jasPts: Point3[] = [];
      for (let i = 0; i < 4; i++) {
        const t = (i / 3 - 0.5) * 2.0;
        jasPts.push([
          bunCenter[0] + Math.sin(t) * 0.047 * hs,
          bunCenter[1] + (0.018 + Math.cos(t) * 0.016) * hs,
          bunCenter[2] + (0.012 - Math.cos(t) * 0.030) * hs,
        ]);
      }
      const jasCol = hexRgb("#f2ede0");
      const jasGeo = tubeChain(
        jasPts, [[0.007, 0.007], [0.012, 0.011], [0.012, 0.011], [0.007, 0.007]],
        4, () => jasCol, 0.82, true, true, [0, 0, 1],
      );
      parts.push(transformGeom(jasGeo, neckPivot, headRot[0], headRot[1], headRot[2]));
    }
  }

  // Long braided plait hanging down the back.
  if (v.hair === "plait") {
    const pPts: Point3[] = far
      ? [
          [neckPivot[0], neckPivot[1] + 0.055 * hs, neckPivot[2] - 0.095 * hs],
          [neckPivot[0] + 0.020, neckPivot[1] - 0.21 * hs, neckPivot[2] - 0.105 * hs],
        ]
      : [
          [neckPivot[0], neckPivot[1] + 0.06 * hs, neckPivot[2] - 0.096 * hs],
          [neckPivot[0] + 0.008, neckPivot[1] - 0.03 * hs, neckPivot[2] - 0.114 * hs],
          [neckPivot[0] + 0.015, neckPivot[1] - 0.12 * hs, neckPivot[2] - 0.114 * hs],
          [neckPivot[0] + 0.020, neckPivot[1] - 0.21 * hs, neckPivot[2] - 0.104 * hs],
          [neckPivot[0] + 0.023, neckPivot[1] - 0.28 * hs, neckPivot[2] - 0.094 * hs],
        ];
    const pRadii: [number, number][] = far
      ? [[0.028, 0.024], [0.011, 0.010]]
      : [[0.031, 0.026], [0.026, 0.022], [0.022, 0.018], [0.017, 0.014], [0.009, 0.008]];
    const ribbon = v.trimCol;
    const plaitGeo = tubeChain(
      pPts, pRadii, far ? 4 : 5,
      (r, c) => (r === pPts.length - 2 ? ribbon : shadeRgb(hCol, 0.88 + ((r + c) % 2) * 0.12)),
      hairRough, true, true, [1, 0, 0],
    );
    parts.push(transformGeom(plaitGeo, neckPivot, headRot[0] * 0.4, headRot[1] * 0.4, headRot[2] * 0.3));
  }

  return parts;
}

/** Sculpted hand with palm, curved finger mitten (closed round a bar or relaxed), and separate thumb. */
function buildHand(
  wrist: Point3,
  handTarget: Point3,
  side: number,
  grip: "bar" | "wheel" | "lap" | "phone",
  skin: RGB,
): BufferGeometry[] {
  const w = new Vector3(...wrist);
  const t = new Vector3(...handTarget);
  const fwd = t.clone().sub(w);
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1);
  else fwd.normalize();

  const palmUp = grip === "wheel" || grip === "phone"
    ? new Vector3(side, 0.25, 0).normalize()
    : new Vector3(side * 0.18, 1, 0).normalize();
  const across = new Vector3().crossVectors(palmUp, fwd);
  if (across.lengthSq() < 1e-4) across.set(0, 0, 1).cross(fwd);
  across.normalize();
  palmUp.crossVectors(fwd, across).normalize();

  const pt = (f: number, a: number, u: number): Point3 => [
    w.x + fwd.x * f + across.x * a + palmUp.x * u,
    w.y + fwd.y * f + across.y * a + palmUp.y * u,
    w.z + fwd.z * f + across.z * a + palmUp.z * u,
  ];

  const parts: BufferGeometry[] = [];
  const curl = grip === "bar" || grip === "wheel";
  const palmPts: Point3[] = curl
    ? [pt(0, 0, 0), pt(0.044, 0, 0.002), pt(0.084, 0, -0.009), pt(0.094, 0, -0.036), pt(0.068, 0, -0.048)]
    : [pt(0, 0, 0), pt(0.045, 0, 0.002), pt(0.088, 0, -0.005), pt(0.118, 0, -0.016)];
  const palmRadii: [number, number][] = curl
    ? [[0.026, 0.020], [0.039, 0.017], [0.037, 0.015], [0.032, 0.013], [0.024, 0.011]]
    : [[0.026, 0.020], [0.039, 0.017], [0.036, 0.014], [0.025, 0.010]];
  parts.push(
    tubeChain(
      palmPts, palmRadii, 5,
      (r) => shadeRgb(skin, r >= 3 ? 0.90 : 0.97),
      0.64, true, true, [across.x, across.y, across.z],
    ),
  );

  // Separate sculpted thumb on the medial side of the hand.
  const thumbSide = grip === "wheel" || grip === "phone" ? 1 : -side;
  const thumbPts: Point3[] = curl
    ? [pt(0.018, thumbSide * 0.024, -0.006), pt(0.052, thumbSide * 0.036, -0.020), pt(0.068, thumbSide * 0.016, -0.034)]
    : [pt(0.018, thumbSide * 0.024, -0.004), pt(0.054, thumbSide * 0.038, -0.008), pt(0.082, thumbSide * 0.032, -0.012)];
  parts.push(
    tubeChain(
      thumbPts, [[0.014, 0.012], [0.012, 0.011], [0.009, 0.008]],
      4, () => shadeRgb(skin, 0.96), 0.64, true, true, [palmUp.x, palmUp.y, palmUp.z],
    ),
  );
  return parts;
}

/** Bare foot with arch & toes inside a 3D Kerala sandal (flat sole + instep strap). */
function buildFootSandal(ankle: Point3, skin: RGB, sandalCol: RGB): BufferGeometry[] {
  const [ax, ay, az] = ankle;
  const soleY = ay - 0.036;
  const parts: BufferGeometry[] = [
    tubeChain(
      [
        [ax, ay - 0.008, az - 0.032],
        [ax, ay - 0.010, az + 0.024],
        [ax, ay - 0.016, az + 0.088],
        [ax, ay - 0.020, az + 0.142],
      ],
      [[0.032, 0.025], [0.038, 0.027], [0.042, 0.021], [0.033, 0.014]],
      5, (r) => shadeRgb(skin, r === 0 ? 0.88 : 0.96), 0.66, true, true, [1, 0, 0],
    ),
    tubeChain(
      [[ax, soleY, az - 0.042], [ax, soleY, az + 0.055], [ax, soleY + 0.003, az + 0.154]],
      [[0.038, 0.009], [0.046, 0.009], [0.039, 0.008]],
      4, () => shadeRgb(sandalCol, 0.85), 0.76, true, true, [1, 0, 0],
    ),
    tubeChain(
      [
        [ax - 0.044, soleY + 0.005, az + 0.052],
        [ax - 0.028, ay + 0.006, az + 0.074],
        [ax, ay + 0.011, az + 0.088],
        [ax + 0.028, ay + 0.006, az + 0.074],
        [ax + 0.044, soleY + 0.005, az + 0.052],
      ],
      [[0.006, 0.010], [0.006, 0.012], [0.006, 0.012], [0.006, 0.012], [0.006, 0.010]],
      3, () => sandalCol, 0.72, false, false, [0, 0, 1],
    ),
  ];
  return parts;
}

/**
 * Returns one smooth, indexed, vertex-coloured BufferGeometry for a seated Kerala adult at real size.
 * Near: ~1,150–1,310 triangles; far: ~236–254 triangles.
 * Origin `(0, 0, 0)` is the hip/seat centre; facing `+Z`, `+Y` up, `+X` figure's left.
 * Attributes: `position`, `normal`, `color` (linear RGB), `uv` (`[roughness, 0]`).
 */
export function seatedFigure(options: SeatedOptions): BufferGeometry {
  const far = options.far ?? false;
  const khaki = options.khaki ?? false;
  const flip = options.mirror ? -1 : 1;
  const v = chooseVariant(options.seed, khaki);
  const parts: BufferGeometry[] = [];
  const clothRough = 0.86;
  const skinRough = 0.64;

  let torsoPitch = 0.03;
  let torsoYaw = 0;
  let headRot: Point3 = [0, 0, 0];
  let leftHand: Point3 = [0.11, 0.035, 0.24];
  let rightHand: Point3 = [-0.11, 0.035, 0.24];
  let leftGrip: "bar" | "wheel" | "lap" | "phone" = "lap";
  let rightGrip: "bar" | "wheel" | "lap" | "phone" = "lap";
  let leftPole: Point3 = [0.7, -0.7, -0.25];
  let rightPole: Point3 = [-0.7, -0.7, -0.25];

  if (options.pose === "handlebar") {
    torsoPitch = 0.08;
    headRot = [-0.04, 0, 0];
    leftHand = [0.22, 0.25, 0.375];
    rightHand = [-0.22, 0.25, 0.375];
    leftGrip = rightGrip = "bar";
    leftPole = [0.55, -0.80, -0.20];
    rightPole = [-0.55, -0.80, -0.20];
  } else if (options.pose === "wheel") {
    torsoPitch = 0.02;
    headRot = [-0.02, 0, 0];
    leftHand = [0.185, 0.32, 0.385];
    rightHand = [-0.185, 0.32, 0.385];
    leftGrip = rightGrip = "wheel";
    leftPole = [0.60, -0.78, -0.20];
    rightPole = [-0.60, -0.78, -0.20];
  } else if (options.pose === "window") {
    torsoPitch = 0.02;
    torsoYaw = 0.09 * flip;
    headRot = [0.02, 0.58 * flip, 0.04 * flip];
    if (flip > 0) {
      // Left hand grips the bus upper window bar at exact HOLD = [0.153, 0.488, 0.172].
      leftHand = [0.153, 0.488, 0.172];
      leftGrip = "bar";
      leftPole = [0.28, -0.94, -0.15];
      rightHand = [-0.10, 0.045, 0.25];
      rightGrip = "lap";
    } else {
      rightHand = [-0.153, 0.488, 0.172];
      rightGrip = "bar";
      rightPole = [-0.28, -0.94, -0.15];
      leftHand = [0.10, 0.045, 0.25];
      leftGrip = "lap";
    }
  } else if (options.pose === "grab") {
    torsoPitch = 0.10;
    headRot = [0.0, -0.14 * flip, 0.02 * flip];
    if (flip > 0) {
      rightHand = [-0.14, 0.39, 0.50];
      rightGrip = "bar";
      rightPole = [-0.45, -0.85, -0.20];
      leftHand = [0.11, 0.04, 0.25];
      leftGrip = "lap";
    } else {
      leftHand = [0.14, 0.39, 0.50];
      leftGrip = "bar";
      leftPole = [0.45, -0.85, -0.20];
      rightHand = [-0.11, 0.04, 0.25];
      rightGrip = "lap";
    }
  } else if (options.pose === "doze") {
    torsoPitch = -0.06;
    headRot = [0.23, 0.15 * flip, 0.33 * flip];
    leftHand = [0.095, 0.032, 0.25];
    rightHand = [-0.095, 0.032, 0.25];
  } else if (options.pose === "phone") {
    torsoPitch = 0.08;
    headRot = [0.36, 0.04 * flip, 0.02 * flip];
    leftHand = [0.048, 0.185, 0.295];
    rightHand = [-0.048, 0.185, 0.295];
    leftGrip = rightGrip = "phone";
    leftPole = [0.65, -0.75, -0.10];
    rightPole = [-0.65, -0.75, -0.10];
  }

  const sw = v.scaleW, sd = v.scaleD, sh = v.scaleH;
  const torsoCol = v.topCol;

  // 1. Torso & upper garment (rounded shoulders, chest, belly, open neck & shirt hem).
  const torsoSides = far ? 6 : 12;
  const torsoProfile: [number, number, number, number][] = far
    ? [
        [0.00, 0.152 * sw, 0.112 * sd, 0.005],
        [0.19, 0.160 * sw, 0.118 * sd, 0.010 + v.belly * 0.5],
        [0.37, 0.172 * sw, 0.104 * sd, 0.000],
      ]
    : [
        [-0.015, 0.156 * sw, 0.114 * sd, 0.004],
        [0.065, 0.148 * sw, 0.116 * sd, 0.009 + v.belly * 0.7],
        [0.155, 0.148 * sw, 0.121 * sd, 0.012 + v.belly],
        [0.255, 0.165 * sw, 0.122 * sd, 0.007 + v.bust * 0.5],
        [0.340, 0.184 * sw, 0.110 * sd, 0.002],
        [0.398, 0.135 * sw, 0.082 * sd, -0.004],
        [0.425, 0.056 * sw, 0.052 * sd, -0.010],
      ];

  const torsoRings: Point3[][] = torsoProfile.map(([ry, rx, rz, zs], r) => {
    const ring: Point3[] = [];
    for (let c = 0; c < torsoSides; c++) {
      const a = (c / torsoSides) * Math.PI * 2;
      const sa = Math.sin(a), ca = Math.cos(a);
      let x = sa * rx;
      let z = zs + ca * rz;
      let y = ry * sh;
      if (!far && v.bust > 0 && (r === 3 || r === 4) && ca > 0.25) {
        const lobe = Math.exp(-(((Math.abs(sa) - 0.42) / 0.34) ** 2));
        z += v.bust * (r === 3 ? 1.0 : 0.65) * lobe * ca;
      }
      if (!far && r === 0 && v.bottom !== "saree") {
        x *= 1.04;
        z *= 1.05;
      }
      if (!far && r === 5) y -= Math.abs(sa) * 0.014 * sh;
      ring.push([x, y, z]);
    }
    return ring;
  });

  const torsoGeo = loft(
    torsoRings,
    true,
    [0, -0.02 * sh, 0],
    [0, 0.425 * sh, -0.010],
    (r, c) => {
      const a = (c / torsoSides) * Math.PI * 2;
      const sa = Math.sin(a), ca = Math.cos(a);
      if (!far) {
        if ((r === 5 || r === 6) && ca > 0.48 && Math.abs(sa) < 0.48) return shadeRgb(v.skin, 0.94);
        if (r === 4 && ca > 0.85 && Math.abs(sa) < 0.24) return shadeRgb(v.skin, 0.92);
        if (!v.female && r >= 1 && r <= 4 && ca > 0.92 && Math.abs(sa) < 0.14) return shadeRgb(torsoCol, 0.88);
        if (khaki && r === 3 && ca > 0.55 && sa > 0.25 && sa < 0.65) return shadeRgb(torsoCol, 0.88);
      }
      const fold = 0.95 + Math.sin(a * 5 + r * 0.6) * 0.04;
      const ao = r === 0 ? 0.86 : 1.0;
      return shadeRgb(torsoCol, fold * ao);
    },
    clothRough,
  );
  parts.push(transformGeom(torsoGeo, [0, 0, 0], torsoPitch, torsoYaw, 0));

  // 2. 3D Folded Shirt Collar (outer base -> lapel edge -> top crease -> inner neck for outward CCW winding).
  if (!far && !v.female) {
    const colSegs = 8;
    const colAngles: number[] = [];
    for (let i = 0; i <= colSegs; i++) {
      colAngles.push(((24 + (i / colSegs) * 312) * Math.PI) / 180);
    }
    const colSpec: [number, number, number][] = [
      [0.394, 0.072, 0.064], // 0: outer base tucked onto shoulders
      [0.404, 0.084, 0.074], // 1: outer turned-down collar lapel tip
      [0.440, 0.065, 0.056], // 2: top fold crease of collar
      [0.404, 0.056, 0.050], // 3: inner collar band against neck
    ];
    const colRings: Point3[][] = colSpec.map(([cy, rx, rz], ri) =>
      colAngles.map((a) => {
        const front = Math.max(0, Math.cos(a));
        const tipDrop = ri === 1 ? front * 0.022 : 0;
        return [
          Math.sin(a) * rx * sw,
          (cy - tipDrop) * sh,
          -0.010 + Math.cos(a) * rz * sd,
        ];
      }),
    );
    const collarGeo = loft(
      colRings, false, null, null,
      (r) => shadeRgb(torsoCol, r === 2 ? 1.06 : r === 3 ? 0.80 : 0.96),
      clothRough,
    );
    parts.push(transformGeom(collarGeo, [0, 0, 0], torsoPitch, torsoYaw, 0));
  }

  // 3D Draped Saree Pallu sweeping diagonally across chest, over left shoulder (+X), down back.
  if (v.bottom === "saree" && !far) {
    const palluRows = 8;
    const palluCols = 4;
    const palluRings: Point3[][] = [];
    for (let i = 0; i <= palluRows; i++) {
      const t = i / palluRows;
      let cx: number, cy: number, cz: number;
      let nx: number, ny: number, nz: number;
      let halfW: number;
      if (t <= 0.54) {
        const u = t / 0.54;
        cx = (-0.115 + 0.215 * u) * sw;
        cy = (0.04 + 0.345 * u) * sh;
        cz = 0.125 * sd + v.bust * Math.sin(u * Math.PI) * 0.9 + 0.012;
        nx = 0.05; ny = 0.15; nz = 0.98;
        halfW = (0.088 - 0.032 * u) * sw;
      } else if (t <= 0.68) {
        const u = (t - 0.54) / 0.14;
        const ang = u * Math.PI;
        cx = 0.102 * sw;
        cy = (0.385 + Math.sin(ang) * 0.030) * sh;
        cz = Math.cos(ang) * 0.115 * sd;
        nx = 0.08; ny = Math.sin(ang); nz = Math.cos(ang);
        halfW = 0.054 * sw;
      } else {
        const u = (t - 0.68) / 0.32;
        cx = (0.102 - 0.03 * u) * sw;
        cy = (0.38 - 0.31 * u) * sh;
        cz = -(0.118 * sd + 0.010);
        nx = 0; ny = 0; nz = -1;
        halfW = (0.056 + 0.024 * u) * sw;
      }
      const ring: Point3[] = [];
      for (let j = 0; j < palluCols; j++) {
        const f = (j / (palluCols - 1) - 0.5) * 2;
        const pleat = Math.cos(j * Math.PI) * 0.004;
        const tuck = Math.abs(f) > 0.9 ? -0.008 : 0;
        ring.push([
          cx + f * halfW + nx * tuck,
          cy - (t <= 0.54 ? f * 0.024 * (1 - t) : 0) + ny * (pleat + tuck),
          cz + nz * (pleat + tuck),
        ]);
      }
      palluRings.push(ring);
    }
    const palluGeo = loft(
      palluRings, false, null, null,
      (r, c) => {
        const isBorder = c === 0 || c === palluCols - 1 || r === palluRows;
        const base = isBorder ? v.trimCol : v.bottomCol;
        return shadeRgb(base, c % 2 === 1 ? 0.90 : 1.02);
      },
      clothRough,
    );
    parts.push(transformGeom(palluGeo, [0, 0, 0], torsoPitch, torsoYaw, 0));
  }

  // 3. Head, neck, ears, hair/headscarf.
  const neckPivot = rotatePoint([0, 0.422 * sh, -0.008], [0, 0, 0], torsoPitch, torsoYaw, 0);
  parts.push(...buildHead(v, neckPivot, [headRot[0] + torsoPitch * 0.5, headRot[1] + torsoYaw, headRot[2]], far));

  // 4. Arms: 3D short sleeves with folded hem lip + smooth bare arms + sculpted hands.
  const upperLen = 0.255 * sh;
  const foreLen = 0.235 * sh;
  for (const s of [-1, 1]) {
    const shoulder = rotatePoint([s * 0.178 * sw, 0.352 * sh, 0.004], [0, 0, 0], torsoPitch, torsoYaw, 0);
    const handTarget = s > 0 ? leftHand : rightHand;
    const grip = s > 0 ? leftGrip : rightGrip;
    const pole = s > 0 ? leftPole : rightPole;
    const toTarget = new Vector3(...handTarget).sub(new Vector3(...shoulder));
    const len = toTarget.length();
    const pullBack = grip === "bar" || grip === "wheel" ? 0.068 : 0.075;
    const wrist: Point3 = len > pullBack + 0.05
      ? [
          handTarget[0] - (toTarget.x / len) * pullBack,
          handTarget[1] - (toTarget.y / len) * pullBack,
          handTarget[2] - (toTarget.z / len) * pullBack,
        ]
      : handTarget;

    const elbow = solveElbow(shoulder, wrist, upperLen, foreLen, pole);
    if (options.pose === "window" && ((flip > 0 && s > 0) || (flip < 0 && s < 0))) {
      elbow[0] = s * Math.min(Math.abs(elbow[0]), 0.185);
    }

    const rArm = v.female ? 0.86 : 1.0;
    const sleeveEndT = v.hair === "headscarf" ? 0.92 : v.female ? 0.46 : 0.62;
    const sleeveEnd = lerp3(shoulder, elbow, Math.min(0.92, sleeveEndT));

    if (far) {
      parts.push(
        tubeChain(
          [shoulder, elbow, wrist, handTarget],
          [
            [0.056 * rArm, 0.052 * rArm],
            [0.042 * rArm, 0.040 * rArm],
            [0.032 * rArm, 0.026 * rArm],
            [0.030 * rArm, 0.018 * rArm],
          ],
          4,
          (r) => (r === 0 ? torsoCol : v.skin),
          clothRough, true, true, [0, 0, 1],
        ),
      );
      continue;
    }

    // 3D short sleeve ending in a crisp turned-in hem lip (monotonic stations).
    const midSleeve = lerp3(shoulder, sleeveEnd, 0.52);
    const hemOuter = lerp3(shoulder, sleeveEnd, 0.94);
    parts.push(
      tubeChain(
        [shoulder, midSleeve, hemOuter, sleeveEnd],
        [
          [0.062 * rArm, 0.058 * rArm],
          [0.058 * rArm, 0.055 * rArm],
          [0.056 * rArm, 0.053 * rArm],
          [0.041 * rArm, 0.039 * rArm],
        ],
        7,
        (r) => shadeRgb(torsoCol, r === 3 ? 0.68 : r === 2 ? 0.92 : 1.0),
        clothRough, true, false, [0, 0, 1],
      ),
    );

    // Smooth bare arm emerging cleanly from inside the sleeve down to the wrist.
    const armStart = lerp3(shoulder, sleeveEnd, 0.72);
    const midFore = lerp3(elbow, wrist, 0.48);
    const armCol = v.hair === "headscarf" ? torsoCol : v.skin;
    parts.push(
      tubeChain(
        [armStart, elbow, midFore, wrist],
        [
          [0.043 * rArm, 0.041 * rArm],
          [0.041 * rArm, 0.039 * rArm],
          [0.036 * rArm, 0.034 * rArm],
          [0.028 * rArm, 0.024 * rArm],
        ],
        6,
        (r) => shadeRgb(armCol, r === 0 ? 0.84 : 0.98),
        v.hair === "headscarf" ? clothRough : skinRough,
        false, false, [0, 0, 1],
      ),
    );

    parts.push(...buildHand(wrist, handTarget, s, grip, v.skin));
  }

  // 3D smartphone held between hands in `"phone"` pose (top tilted slightly forward so screen faces the eyes).
  if (options.pose === "phone" && !far) {
    const pCenter: Point3 = [0, 0.192, 0.302];
    const phonePts: Point3[] = [
      [pCenter[0], pCenter[1] - 0.062, pCenter[2] - 0.025],
      [pCenter[0], pCenter[1], pCenter[2]],
      [pCenter[0], pCenter[1] + 0.062, pCenter[2] + 0.025],
    ];
    const bodyCol = hexRgb("#181b20");
    const screenCol = hexRgb("#b8cde0");
    parts.push(
      tubeChain(
        phonePts, [[0.034, 0.006], [0.036, 0.006], [0.034, 0.006]],
        4, (r, c) => (r === 1 && c === 1 ? screenCol : bodyCol),
        0.24, true, true, [1, 0, 0],
      ),
    );
  }

  // 5. Lower body: seated hips, thighs, knees, shins, and clothes (folded mundu / trousers / saree) + sandals.
  const legSpread = options.pose === "handlebar" ? 0.135 : v.female ? 0.088 : 0.105;
  const kneeZ = 0.345 * sh;
  const kneeY = -0.062;
  const ankleZ = options.pose === "handlebar" ? 0.39 : 0.355;
  const ankleY = -0.305;

  if (v.bottom === "mundu" || v.bottom === "saree") {
    const wrapSides = far ? 6 : 10;
    const isSaree = v.bottom === "saree";
    const kneeDrop = isSaree ? -0.265 : -0.175;
    const wrapStations: [Point3, number, number][] = far
      ? [
          [[0, 0.02, 0.00], 0.165 * sw, 0.120 * sd],
          [[0, -0.05, 0.19], 0.175 * sw, 0.112 * sd],
          [[0, kneeDrop, 0.34], 0.145 * sw, 0.095 * sd],
        ]
      : [
          [[0, 0.028, 0.002], 0.162 * sw, 0.120 * sd],
          [[0, -0.025, 0.075], 0.178 * sw, 0.126 * sd],
          [[0, -0.052, 0.195], 0.184 * sw, 0.114 * sd],
          [[0, -0.072, 0.325], 0.174 * sw, 0.102 * sd],
          [[0, kneeDrop, 0.348], 0.158 * sw, 0.092 * sd],
          [[0, kneeDrop - 0.004, 0.348], 0.128 * sw, 0.074 * sd],
        ];

    parts.push(
      tubeChain(
        wrapStations.map((s) => s[0]),
        wrapStations.map((s) => [s[1], s[2]]),
        wrapSides,
        (r, c) => {
          const a = (c / wrapSides) * Math.PI * 2;
          const fold = 0.94 + Math.cos(a * 6 + r) * 0.05;
          if (!far && r === wrapStations.length - 1) return shadeRgb(v.bottomCol, 0.65);
          if (r === (far ? 2 : 4) && !v.check) return shadeRgb(v.trimCol, fold);
          if (v.check && (r + c) % 2 === 0) return shadeRgb(mixRgb(v.bottomCol, v.trimCol, 0.42), fold);
          return shadeRgb(v.bottomCol, fold);
        },
        clothRough, true, false, [1, 0, 0],
      ),
    );

    if (!far && v.bottom === "mundu") {
      const rollRings: Point3[][] = [
        [0.002, 0.168, 0.124], [0.028, 0.176, 0.130], [0.044, 0.164, 0.120],
      ].map(([ry, rx, rz]) => {
        const ring: Point3[] = [];
        for (let c = 0; c < 8; c++) {
          const a = (c / 8) * Math.PI * 2;
          ring.push([Math.sin(a) * rx * sw, ry, 0.006 + Math.cos(a) * rz * sd]);
        }
        return ring;
      });
      parts.push(loft(rollRings, true, null, null, (r) => shadeRgb(v.bottomCol, r === 1 ? 1.02 : 0.85), clothRough));
    }

    for (const s of [-1, 1]) {
      const lx = s * legSpread;
      const shinTopY = isSaree ? -0.23 : -0.14;
      const ankle: Point3 = [lx, ankleY, ankleZ];
      if (far) {
        parts.push(
          tubeChain(
            [[lx, shinTopY, ankleZ - 0.01], ankle, [lx, ankleY - 0.02, ankleZ + 0.13]],
            [[0.046, 0.044], [0.036, 0.036], [0.034, 0.018]],
            4, (r) => (r === 2 ? v.sandalCol : v.skin), skinRough, false, true, [1, 0, 0],
          ),
        );
        continue;
      }
      parts.push(
        tubeChain(
          isSaree
            ? [[lx, shinTopY, ankleZ - 0.01], ankle]
            : [[lx, shinTopY, ankleZ - 0.015], [lx, (shinTopY + ankleY) * 0.5, ankleZ - 0.006], ankle],
          isSaree
            ? [[0.042, 0.040], [0.035, 0.036]]
            : [[0.048, 0.046], [0.046, 0.044], [0.035, 0.036]],
          5,
          (r) => shadeRgb(v.skin, r === 0 ? 0.82 : 0.96),
          skinRough, false, false, [1, 0, 0],
        ),
      );
      parts.push(...buildFootSandal(ankle, v.skin, v.sandalCol));
    }
  } else {
    parts.push(
      tubeChain(
        far ? [[0, 0.02, -0.01], [0, -0.055, 0.10]] : [[0, 0.03, -0.02], [0, -0.035, 0.03], [0, -0.06, 0.11]],
        far
          ? [[0.160 * sw, 0.116 * sd], [0.156 * sw, 0.104 * sd]]
          : [[0.158 * sw, 0.116 * sd], [0.168 * sw, 0.120 * sd], [0.156 * sw, 0.104 * sd]],
        far ? 6 : 8,
        (r) => shadeRgb(v.bottomCol, r === 0 ? 0.88 : 0.96),
        clothRough, true, true, [1, 0, 0],
      ),
    );

    for (const s of [-1, 1]) {
      const hx = s * 0.088 * sw;
      const lx = s * legSpread;
      const hip: Point3 = [hx, -0.025, 0.045];
      const knee: Point3 = [lx, kneeY, kneeZ];
      const cuff: Point3 = [lx, ankleY + 0.025, ankleZ - 0.004];
      const ankle: Point3 = [lx, ankleY, ankleZ];
      if (far) {
        parts.push(
          tubeChain(
            [hip, knee, ankle, [lx, ankleY - 0.02, ankleZ + 0.13]],
            [[0.080 * sw, 0.076 * sd], [0.066 * sw, 0.066 * sd], [0.048 * sw, 0.048 * sd], [0.036, 0.018]],
            4, (r) => (r === 3 ? v.sandalCol : v.bottomCol), clothRough, false, true, [1, 0, 0],
          ),
        );
        continue;
      }
      const midThigh: Point3 = [lerp3(hip, knee, 0.5)[0], -0.045, 0.195];
      parts.push(
        tubeChain(
          [hip, midThigh, knee, cuff],
          [
            [0.084 * sw, 0.080 * sd],
            [0.078 * sw, 0.074 * sd],
            [0.068 * sw, 0.068 * sd],
            [0.052 * sw, 0.052 * sd],
          ],
          6,
          (r) => shadeRgb(v.bottomCol, r === 2 ? 1.04 : 0.96),
          clothRough, false, true, [1, 0, 0],
        ),
      );
      parts.push(
        tubeChain(
          [[lx, ankleY + 0.032, ankleZ - 0.004], ankle],
          [[0.036, 0.036], [0.034, 0.035]],
          5, () => shadeRgb(v.skin, 0.90), skinRough, false, false, [1, 0, 0],
        ),
      );
      parts.push(...buildFootSandal(ankle, v.skin, v.sandalCol));
    }
  }

  return mergeGeometries(parts);
}
