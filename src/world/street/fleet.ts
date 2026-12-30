import { BufferAttribute, BufferGeometry, CanvasTexture, Group, SRGBColorSpace } from "three/webgpu";
import { fitted } from '../../core/device.ts'
import type { Matrix4 } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Collider, Context, Part } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, contact, cylinder, lathe, matrix, paint, prepare, random } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { autoStand, bus, carrier, cars, scooterRows } from "./placements.ts";
import type { Placement } from "./placements.ts";
import { cabin, darkGlass, line, lowerBody, panels, roadWheel } from "./car.ts";
import type { Add } from "./car.ts";

const BUS_BLUE: Tint = [.036, .215, .71];
const BUS_CRIMSON: Tint = [1.08, .048, .21];
const CREAM: Tint = [1.30, 1.24, 1.10];
const GOLD: Tint = [1.38, .76, .06];
const ALUM: Tint = [.72, .76, .80];
const YELLOW: Tint = [1.23, .72, .123];

const BUS_HALF_W = 1.242;
const BUS_STRAIGHT_Z = 4.94;
const BUS_CORNER_R = 0.24;

/** Smoothly flowing Kerala private bus stripe elevation along Z. */
function stripeBase(z: number): number {
  const u = (z + 5.0) / 10.0;
  return 1.245 + 0.085 * Math.sin((u - 0.18) * Math.PI * 1.15) - 0.065 * (u - 0.5);
}

/** Organic road-spray mud darkening on the lower skirt and around wheel arches. */
function busDirt(x: number, y: number, z: number): number {
  const nearWheel = Math.max(
    Math.max(0, 1 - Math.abs(z + 3.1) / 1.35),
    Math.max(0, 1 - Math.abs(z - 3.2) / 1.35),
  );
  const skirt = Math.max(0, 0.88 - y);
  const speckle = 0.32 + Math.sin(z * 19 + x * 7) ** 2 * 0.42 + Math.sin(z * 43 + y * 29) ** 2 * 0.24;
  return Math.max(0.28, 1 - skirt * (0.48 + nearWheel * 0.45) * speckle);
}

/** Build a UV-mapped quad with outward normal and exact atlas window. */
function decalQuad(
  a: Point3, b: Point3, c: Point3, d: Point3,
  u0: number, v0: number, u1: number, v1: number,
): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1]), 2));
  g.computeVertexNormals();
  return prepare(g);
}

/** Curved multi-segment UV quad across X for the rounded front brow destination board. */
function curvedFrontDecal(
  halfW: number, y0: number, y1: number, zEdge: number, zCrown: number,
  u0: number, v0: number, u1: number, v1: number, steps = 4,
): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps, t1 = (i + 1) / steps;
    const x0 = -halfW + 2 * halfW * t0, x1 = -halfW + 2 * halfW * t1;
    const z0 = zEdge + (zCrown - zEdge) * (1 - (x0 / halfW) ** 2);
    const z1 = zEdge + (zCrown - zEdge) * (1 - (x1 / halfW) ** 2);
    parts.push(decalQuad(
      [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0],
      u0 + (u1 - u0) * t0, v0, u0 + (u1 - u0) * t1, v1,
    ));
  }
  return mergeGeometries(parts);
}

/**
 * Shared printed graphics mesh for every town bus (1 draw call for all buses):
 * illuminated Malayalam/English destination board, big side bus name, rear Horn OK, and plates.
 */
export function busSignGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [
    // Front illuminated destination board on rounded upper brow (v in [0.75, 1.0]).
    curvedFrontDecal(0.75, 2.635, 2.875, 4.912, 4.922, 0.01, 0.76, 0.99, 0.99, 4),
    // Left (+X) side big bus name banner (u=0 front +Z, u=1 rear -Z).
    decalQuad([1.253, 1.155, 1.88], [1.253, 1.155, -1.88], [1.253, 1.505, -1.88], [1.253, 1.505, 1.88], 0.01, 0.445, 0.99, 0.745),
    // Right (-X) side big bus name banner (u=0 rear -Z, u=1 front +Z).
    decalQuad([-1.253, 1.155, -1.88], [-1.253, 1.155, 1.88], [-1.253, 1.505, 1.88], [-1.253, 1.505, -1.88], 0.01, 0.445, 0.99, 0.745),
    // Front waist small name strip below windscreen (proud of curved nose skin at z = 5.206..5.222).
    curvedFrontDecal(0.62, 1.34, 1.49, 5.214, 5.232, 0.655, 0.01, 0.995, 0.215, 2),
    // Rear upper bus name above rear glass (u=0 +X, u=1 -X).
    decalQuad([0.74, 2.49, -5.195], [-0.74, 2.49, -5.195], [-0.74, 2.67, -5.195], [0.74, 2.67, -5.195], 0.655, 0.01, 0.995, 0.215),
    // Rear lower "HORN OK PLEASE" / "SOUND HORN" banner (centre-right, clear of spare wheel & ladder).
    decalQuad([0.52, 0.95, -5.218], [-0.08, 0.95, -5.218], [-0.08, 1.44, -5.218], [0.52, 1.44, -5.218], 0.01, 0.01, 0.64, 0.43),
    // Front & rear yellow commercial number plates.
    decalQuad([-0.23, 0.585, 5.254], [0.23, 0.585, 5.254], [0.23, 0.705, 5.254], [-0.23, 0.705, 5.254], 0.655, 0.225, 0.995, 0.43),
    decalQuad([0.23, 0.74, -5.234], [-0.23, 0.74, -5.234], [-0.23, 0.86, -5.234], [0.23, 0.86, -5.234], 0.655, 0.225, 0.995, 0.43),
  ];
  return mergeGeometries(parts);
}

/** One small 1024x512 canvas atlas shared by all buses (lit board + invented Kerala bus lettering). */
export function busSignTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const g = canvas.getContext("2d")!;
  g.clearRect(0, 0, 1024, 512);

  // Region A (top 0..128): Backlit destination board in Malayalam & English.
  g.fillStyle = "#0a1020";
  g.fillRect(0, 0, 1024, 128);
  const glow = g.createLinearGradient(0, 0, 0, 128);
  glow.addColorStop(0, "rgba(255, 210, 110, 0.22)");
  glow.addColorStop(0.5, "rgba(255, 228, 155, 0.08)");
  glow.addColorStop(1, "rgba(18, 28, 52, 0.25)");
  g.fillStyle = glow;
  g.fillRect(8, 8, 1008, 112);
  g.strokeStyle = "#f2b830";
  g.lineWidth = 4;
  g.strokeRect(10, 10, 1004, 108);
  // Route badge on left.
  g.fillStyle = "#d9283c";
  g.fillRect(24, 22, 116, 84);
  g.fillStyle = "#fff7dc";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "800 34px system-ui, sans-serif";
  g.fillText("TOWN", 82, 50);
  g.font = "700 22px system-ui, sans-serif";
  g.fillText("LS · 14", 82, 86);
  // Malayalam destination line + English subtitle.
  g.fillStyle = "#ffe27a";
  g.font = "700 40px 'Noto Sans Malayalam', 'Kartika', system-ui, sans-serif";
  g.fillText("കണ്ണൂർ · കാൾടെക്സ് · തലശ്ശേരി", 574, 48, 830);
  g.fillStyle = "#f9f6ea";
  g.font = "800 30px system-ui, sans-serif";
  g.fillText("KANNUR  ·  CALTEX  ·  THALASSERY", 574, 93, 830);

  // Region B (128..288): Big invented side bus name ("MAYILPEELI" / "മയിൽപ്പീലി") on transparent ground.
  g.save();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "italic 900 84px Georgia, 'Times New Roman', serif";
  g.lineWidth = 10;
  g.strokeStyle = "#16204a";
  g.strokeText("MAYILPEELI", 360, 198, 660);
  const nameGrad = g.createLinearGradient(0, 155, 0, 238);
  nameGrad.addColorStop(0, "#fffdf5");
  nameGrad.addColorStop(0.55, "#ffe49e");
  nameGrad.addColorStop(1, "#f2a628");
  g.fillStyle = nameGrad;
  g.fillText("MAYILPEELI", 360, 198, 660);
  g.font = "700 44px 'Noto Sans Malayalam', 'Kartika', system-ui, sans-serif";
  g.lineWidth = 7;
  g.strokeStyle = "#141d42";
  g.strokeText("മയിൽപ്പീലി", 845, 196, 300);
  g.fillStyle = "#fff8e6";
  g.fillText("മയിൽപ്പീലി", 845, 196, 300);
  g.font = "700 24px system-ui, sans-serif";
  g.lineWidth = 5;
  g.strokeStyle = "#0e1533";
  g.strokeText("LIMITED STOP  ·  KANNUR TOWN SERVICE", 512, 258, 920);
  g.fillStyle = "#ffd66b";
  g.fillText("LIMITED STOP  ·  KANNUR TOWN SERVICE", 512, 258, 920);
  g.restore();

  // Region C (bottom-left 0..655, 288..512): Rear "HORN OK PLEASE" & Kerala bus small words.
  g.save();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "rgba(12, 34, 96, 0.85)";
  g.fillRect(14, 300, 628, 200);
  g.strokeStyle = "#f4be36";
  g.lineWidth = 5;
  g.strokeRect(20, 306, 616, 188);
  g.fillStyle = "#ffd24c";
  g.font = "800 30px system-ui, sans-serif";
  g.fillText("✦  SOUND HORN  ✦", 328, 338);
  g.fillStyle = "#fff8eb";
  g.font = "900 48px Georgia, serif";
  g.fillText("HORN  OK  PLEASE", 328, 388, 580);
  g.fillStyle = "#ff7890";
  g.font = "700 22px system-ui, sans-serif";
  g.fillText("KEEP DISTANCE  ·  STOP SIGNAL", 328, 434, 580);
  g.fillStyle = "#e6edf8";
  g.font = "700 20px system-ui, sans-serif";
  g.fillText("MAX SPEED 50 KM/H  ·  SAFE JOURNEY", 328, 468, 580);
  g.restore();

  // Region D (mid-right 666..1024, 288..400): Commercial yellow registration plate.
  g.fillStyle = "#f2ba20";
  g.fillRect(666, 294, 352, 100);
  g.strokeStyle = "#161618";
  g.lineWidth = 6;
  g.strokeRect(672, 300, 340, 88);
  g.fillStyle = "#141416";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "800 50px system-ui, sans-serif";
  g.fillText("KL 13 AS 4028", 842, 346, 320);

  // Region E (bottom-right 666..1024, 400..512): Front waist & rear header mini name.
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "italic 900 42px Georgia, serif";
  g.lineWidth = 6;
  g.strokeStyle = "#141d42";
  g.strokeText("MAYILPEELI", 845, 440, 330);
  g.fillStyle = "#ffe494";
  g.fillText("MAYILPEELI", 845, 440, 330);
  g.font = "700 28px 'Noto Sans Malayalam', 'Kartika', system-ui, sans-serif";
  g.strokeText("മയിൽപ്പീലി", 845, 484, 310);
  g.fillStyle = "#ffffff";
  g.fillText("മയിൽപ്പീലി", 845, 484, 310);

  const tex = new CanvasTexture(fitted(canvas));
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Curved dark wheelhouse tub recessed behind a bus tyre. */
function wheelArchTub(add: Add, x: number, z: number, r: number, span: number, far: boolean): void {
  const s = x < 0 ? -1 : 1;
  const xOut = s * (BUS_HALF_W - 0.015), xIn = s * (BUS_HALF_W - 0.44);
  const segs = far ? 4 : 8;
  const outer: Point3[] = [], inner: Point3[] = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    const pz = z - span * Math.cos(a);
    const py = 0.44 + (2 * r + 0.055 - 0.44) * Math.sin(a);
    outer.push([xOut, py, pz]);
    inner.push([xIn, py, pz]);
  }
  add("rubber", panels([outer, inner], s > 0), 0.34);
  // Inner backing wall so you never see daylight through the wheel well.
  add("rubber", box(0.03, r * 1.15, span * 1.8, [xIn, 0.44 + r * 0.55, z]), 0.3);
}

/** Lower bus body with rounded 0.24 m corners, stepped belt/rub rails, wheel arches, door cutouts & flowing stripes. */
function busLowerSkin(add: Add, far: boolean, blue: Tint): void {
  const axles: [number, number, number][] = [[-3.1, 0.488, 0.575], [3.2, 0.488, 0.575]];
  const archSegs = far ? 2 : 8;
  const rawZ: number[] = far
    ? [-BUS_STRAIGHT_Z, -3.76, 0.0, 3.80, BUS_STRAIGHT_Z]
    : [-BUS_STRAIGHT_Z, -4.52, -3.76, -2.35, -1.55, -0.75, 0.05, 0.85, 1.65, 2.42, 3.80, 4.58, BUS_STRAIGHT_Z];
  for (const [cz, , span] of axles) {
    for (let i = 0; i <= archSegs; i++) rawZ.push(cz - span * Math.cos((i / archSegs) * Math.PI));
  }
  rawZ.sort((a, b) => a - b);
  const zs: number[] = [];
  for (const z of rawZ) if (!zs.length || z - zs[zs.length - 1] > (far ? 0.08 : 0.012)) zs.push(z);

  const skirtHeight = (z: number): number => {
    const endRise = Math.max(0, (Math.abs(z) - 4.1) / 1.08) * 0.14;
    let y = 0.42 + endRise;
    for (const [cz, r, span] of axles) {
      const u = (z - cz) / span;
      if (Math.abs(u) < 1) y = Math.max(y, 0.43 + (2 * r + 0.045 - 0.43) * Math.sqrt(1 - u * u));
    }
    return y;
  };

  // Profile rows from window sill (top) down to skirt return (bottom).
  const sideSection = (s: number, z: number): Point3[] => {
    const arch = skirtHeight(z), sb = stripeBase(z);
    const w = BUS_HALF_W;
    if (far) {
      return [
        [s * w, 1.595, z],
        [s * w, sb + 0.15, z],
        [s * w, sb + 0.04, z],
        [s * w, sb - 0.05, z],
        [s * (w - 0.02), arch, z],
      ];
    }
    const rubTop = Math.max(arch + 0.036, 0.89);
    const rubBot = Math.max(arch + 0.016, 0.855);
    return [
      [s * (w - 0.05), 1.605, z],      // 0: sill top inner
      [s * w, 1.592, z],               // 1: sill outer lip
      [s * (w + 0.008), 1.535, z],     // 2: stepped belt moulding top
      [s * (w - 0.004), 1.505, z],     // 3: belt crease
      [s * w, sb + 0.155, z],          // 4: top of cream flowing stripe
      [s * w, sb + 0.055, z],          // 5: bottom of cream / top of crimson
      [s * w, sb - 0.028, z],          // 6: bottom of crimson / top of gold
      [s * w, sb - 0.068, z],          // 7: bottom of gold -> lower blue
      [s * (w + 0.007), rubTop, z],    // 8: stepped lower rub-rail
      [s * (w - 0.008), rubBot, z],    // 9: recessed skirt panel
      [s * (w - 0.026), arch, z],      // 10: lower skirt tuck
      [s * (w - 0.24), arch, z],       // 11: inward return
    ];
  };

  for (const s of [-1, 1]) {
    const rings = zs.map((z) => sideSection(s, z));
    // Cut out the two left-side (+X) door openings so steps are recessed inside the body.
    const solidBay = (r: number) => {
      if (s < 0 || far) return true;
      const midZ = (zs[r] + zs[r + 1]) * 0.5;
      return !((midZ > 3.80 && midZ < 4.58) || (midZ > -4.52 && midZ < -3.76));
    };
    const rev = s < 0;
    const creamCol = far ? 1 : 4, crimsonCol = far ? 2 : 5, goldCol = far ? -1 : 6;
    const blueMesh = panels(rings, rev, (r, c) => solidBay(r) && c !== creamCol && c !== crimsonCol && c !== goldCol);
    add("paint", paint(blueMesh, busDirt), blue);
    add("paint", panels(rings, rev, (r, c) => solidBay(r) && c === creamCol), CREAM);
    add("paint", panels(rings, rev, (r, c) => solidBay(r) && c === crimsonCol), BUS_CRIMSON);
    if (!far) add("paint", panels(rings, rev, (r, c) => solidBay(r) && c === goldCol), GOLD);
  }

  // Front & rear rounded lower wraps: 0.24 m quarter-circle corners smoothly tangent to z = ±4.94.
  const wrapEnd = (front: boolean) => {
    const sign = front ? 1 : -1;
    const cornerSteps = far ? 1 : 4;
    const flatSteps = far ? 1 : 6;
    const pts: [number, number][] = []; // [x, z] from +X side around the nose/tail to -X side
    for (let i = 0; i <= cornerSteps; i++) {
      const t = (i / cornerSteps) * (Math.PI / 2);
      pts.push([BUS_HALF_W - BUS_CORNER_R + BUS_CORNER_R * Math.cos(t), sign * (BUS_STRAIGHT_Z + BUS_CORNER_R * Math.sin(t))]);
    }
    const flatX = BUS_HALF_W - BUS_CORNER_R;
    const crown = front ? 0.042 : 0.025;
    for (let i = 1; i < flatSteps; i++) {
      const x = flatX * (1 - (2 * i) / flatSteps);
      const z = sign * (BUS_STRAIGHT_Z + BUS_CORNER_R + crown * (1 - (x / flatX) ** 2));
      pts.push([x, z]);
    }
    for (let i = cornerSteps; i >= 0; i--) {
      const t = (i / cornerSteps) * (Math.PI / 2);
      pts.push([-(BUS_HALF_W - BUS_CORNER_R + BUS_CORNER_R * Math.cos(t)), sign * (BUS_STRAIGHT_Z + BUS_CORNER_R * Math.sin(t))]);
    }
    const yBot = front ? 0.56 : 0.54;
    const rings = pts.map(([x, z]): Point3[] => {
      const dip = front ? -0.055 * (1 - Math.min(1, (x / flatX) ** 2)) : 0;
      const sb = stripeBase(sign * BUS_STRAIGHT_Z) + dip;
      if (far) {
        return [
          [x, 1.595, z], [x, sb + 0.15, z], [x, sb + 0.04, z], [x, sb - 0.05, z], [x * 0.98, yBot, z],
        ];
      }
      return [
        [x * 0.96, 1.605, z * 0.996], [x, 1.592, z], [x * 1.005, 1.535, z * 1.001], [x * 0.998, 1.505, z * 0.999],
        [x, sb + 0.155, z], [x, sb + 0.055, z], [x, sb - 0.028, z], [x, sb - 0.068, z],
        [x * 1.004, 0.89, z * 1.001], [x * 0.995, 0.855, z * 0.999], [x * 0.98, yBot, z], [x * 0.85, yBot, z * 0.96],
      ];
    });
    // Cross product check: r goes +X -> -X across front (dr = -X), c goes top -> bottom (dc = -Y), dr x dc = +Z (outward on front!).
    const rev = !front;
    const creamCol = far ? 1 : 4, crimsonCol = far ? 2 : 5, goldCol = far ? -1 : 6;
    const blueMesh = panels(rings, rev, (_r, c) => c !== creamCol && c !== crimsonCol && c !== goldCol);
    add("paint", paint(blueMesh, busDirt), blue);
    add("paint", panels(rings, rev, (_r, c) => c === creamCol), CREAM);
    add("paint", panels(rings, rev, (_r, c) => c === crimsonCol), BUS_CRIMSON);
    if (!far) add("paint", panels(rings, rev, (_r, c) => c === goldCol), GOLD);
  };
  wrapEnd(true);
  wrapEnd(false);
}

/** Rounded multi-segment bus roof with 0.25 m cant-rail corners and rounded front/rear brows. */
function busRoofShell(add: Add, far: boolean, blue: Tint): void {
  // [z, yHeader, yCrown, halfW]
  const stations: [number, number, number, number][] = far
    ? [
        [-5.16, 2.54, 2.66, 0.98], [-4.85, 2.54, 3.05, 1.23],
        [0.0, 2.54, 3.07, 1.242], [4.62, 2.54, 3.02, 1.22], [4.93, 2.54, 2.64, 0.98],
      ]
    : [
        [-5.17, 2.53, 2.64, 0.96], [-5.12, 2.53, 2.81, 1.11], [-5.02, 2.53, 2.96, 1.195],
        [-4.86, 2.53, 3.045, 1.232], [-4.55, 2.53, 3.07, 1.242], [-2.5, 2.53, 3.07, 1.242],
        [0.0, 2.53, 3.07, 1.242], [2.5, 2.53, 3.07, 1.242], [4.28, 2.53, 3.07, 1.242],
        [4.56, 2.53, 3.045, 1.228], [4.74, 2.54, 2.965, 1.185], [4.85, 2.54, 2.845, 1.12],
        [4.91, 2.54, 2.705, 1.035], [4.93, 2.54, 2.58, 0.96],
      ];

  // Continuous open arch from -w UP over crown 0 and DOWN to +w (outward normals all round).
  const rings = stations.map(([z, yH, yC, w]): Point3[] => {
    const h = Math.max(0.04, yC - yH);
    const r = Math.min(0.26, h * 0.72, w * 0.24);
    const half: Point3[] = far
      ? [
          [0, yC, z],
          [w - r * 0.9, yC - h * 0.08, z],
          [w - r * 0.14, yH + h * 0.42, z],
          [w, yH, z],
        ]
      : [
          [0, yC, z],
          [w * 0.48, yC - h * 0.02, z],
          [w - r, yC - h * 0.06, z],
          [w - r * 0.48, yC - h * 0.22, z],
          [w - r * 0.14, yH + h * 0.45, z],
          [w - r * 0.015, yH + h * 0.16, z],
          [w, yH, z],
        ];
    const left = half.slice(1).reverse().map(([x, y, dz]): Point3 => [-x, y, dz]);
    return [...left, ...half];
  });

  const cols = rings[0].length - 1;
  const isCreamCrown = (c: number) => !far && c >= 4 && c <= 7;
  const isCantAccent = (c: number) => !far && (c === 0 || c === cols - 1);
  add("paint", panels(rings, false, (_r, c) => !isCreamCrown(c) && !isCantAccent(c)), blue);
  if (!far) {
    // Sun-reflective pale roof crown (classic Kerala bus) and crisp cream header cant stripe.
    add("paint", panels(rings, false, (_r, c) => isCreamCrown(c)), [1.14, 1.12, 1.06]);
    add("paint", panels(rings, false, (_r, c) => isCantAccent(c)), CREAM);
  }
  // Smooth front/rear brow end caps.
  for (const front of [false, true]) {
    const ring = front ? rings[rings.length - 1] : rings[0];
    const cz = ring[0][2];
    const center: Point3 = [0, 2.54, cz];
    add("paint", panels([ring.map(() => center), ring], front), blue);
  }
}

/** Smooth curved corner pillars connecting the side window line to the front windscreen and rear glass. */
function busCornerPillars(add: Add, far: boolean, blue: Tint): void {
  const steps = far ? 1 : 4;
  for (const s of [-1, 1]) {
    // Front A-pillar curving smoothly from side bay (+4.58) to windscreen edge.
    const fLow: Point3[] = [], fHigh: Point3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * (Math.PI / 2);
      const xL = s * (1.06 + 0.182 * Math.cos(t)), zL = 4.60 + 0.34 * Math.sin(t);
      const xH = s * (1.00 + 0.215 * Math.cos(t)), zH = 4.54 + 0.26 * Math.sin(t);
      fLow.push([xL, 1.59, zL]);
      fHigh.push([xH, 2.55, zH]);
    }
    add("paint", panels([fLow, fHigh], s < 0), blue);
    // Rear corner pillar curving around the 0.24 m rear corner.
    const rLow: Point3[] = [], rHigh: Point3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * (Math.PI / 2);
      const xL = s * (0.94 + 0.302 * Math.cos(t)), zL = -4.90 - 0.275 * Math.sin(t);
      const xH = s * (0.91 + 0.315 * Math.cos(t)), zH = -4.90 - 0.255 * Math.sin(t);
      rLow.push([xL, 1.59, zL]);
      rHigh.push([xH, 2.55, zH]);
    }
    add("paint", panels([rLow, rHigh], s > 0), blue);
  }
}

/** 10.5 m Kerala private town bus with rounded corners, sliding barred windows, interior & livery. */
export function privateBus(add: Add, far = false, glaze = darkGlass(add), blue: Tint = BUS_BLUE): void {
  // 1. Round near tyres, stamped steel hubs, dark arches and rubber mudflaps.
  for (const [z, w] of [[-3.1, 0.37], [3.2, 0.32]] as const) {
    for (const x of [-1.061, 1.061]) {
      roadWheel(add, x, z, 0.488, w, far, false, far ? 8 : 20, far ? 0 : 6);
      if (!far) {
        wheelArchTub(add, x, z, 0.488, 0.575, false);
        add("rubber", box(0.42, 0.46, 0.036, [x, 0.46, z - 0.57]), 0.52);
      }
    }
  }

  // 2. Rounded lower body skin, roof shell and corner pillars.
  busLowerSkin(add, far, blue);
  busRoofShell(add, far, blue);
  busCornerPillars(add, far, blue);

  // Underbody chassis belly pan & dark cabin floor (notched on +X for the two door stairwells).
  if (!far) {
    add("metalDark", box(2.30, 0.06, 9.65, [0, 1.13, -0.10]), 1.25);
    // Inner ceiling panel so looking up through windows shows a finished cream headliner.
    add("wallWhite", box(2.12, 0.04, 9.20, [0, 2.94, -0.18]), 0.72);
    // Modesty bulkhead behind the driver's seat.
    add("metalDark", box(0.86, 0.78, 0.045, [-0.75, 1.55, 3.74]), 1.35);
    add("metalYellow", bar([-0.33, 1.18, 3.74], [-0.33, 2.72, 3.74], 0.032), 1.15);
  }

  // 3. Side window bays: pillars, aluminium frames, half-open sliding panes & THREE horizontal bars.
  const bayEdges = [-4.90, -4.52, -3.76, -2.50, -1.24, 0.02, 1.28, 2.54, 3.80, 4.58];
  const openShift = [0.0, 0.24, 0.38, 0.14, 0.44, 0.26, 0.42, 0.20, 0.32];
  for (const s of [-1, 1]) {
    // Structural painted window pillars.
    const pillarZ = far ? [-3.76, -1.30, 1.28, 3.80, 4.58] : bayEdges.slice(1);
    for (const z of pillarZ) {
      const w = (z === 3.80 || z === -3.76) && s === 1 ? 0.105 : 0.072;
      add("paint", bar([s * 1.236, 1.59, z], [s * 1.224, 2.55, z], w), blue);
    }

    // Three horizontal stainless/aluminium window safety bars (top bar at y=2.10 matches holding passenger hands).
    for (const y of [1.78, 1.94, 2.10]) {
      if (s === 1) {
        // Left side: bars span between the two doors (-3.76..+3.80) and behind the rear door (-4.90..-4.52).
        add("paint", box(0.020, 0.022, 7.56, [s * 1.216, y, 0.02]), ALUM);
        if (!far) add("paint", box(0.020, 0.022, 0.38, [s * 1.216, y, -4.71]), ALUM);
      } else {
        // Right side: continuous across all passenger bays; driver's front window stays clear.
        add("paint", box(0.020, 0.022, 8.70, [s * 1.216, y, -0.55]), ALUM);
      }
    }

    if (far) {
      // Cheap dark glass band on far bus.
      const gRing: Point3[][] = [
        [[s * 1.212, 1.62, -4.88], [s * 1.212, 1.62, 4.58]],
        [[s * 1.202, 2.52, -4.88], [s * 1.202, 2.52, 4.58]],
      ];
      glaze(panels(gRing, s < 0));
      continue;
    }

    // Near: continuous upper & lower brushed-aluminium window frame channels.
    for (const [z0, z1] of s === 1 ? [[-4.88, -4.54], [-3.74, 3.78]] : [[-4.88, 4.56]]) {
      const len = z1 - z0, cz = (z0 + z1) * 0.5;
      add("paint", box(0.036, 0.030, len, [s * 1.222, 1.618, cz]), ALUM);
      add("paint", box(0.036, 0.030, len, [s * 1.212, 2.522, cz]), ALUM);
    }

    // Per-bay aluminium stiles and half-open sliding glass panes.
    for (let i = 0; i < bayEdges.length - 1; i++) {
      const z0 = bayEdges[i] + 0.04, z1 = bayEdges[i + 1] - 0.04;
      // Skip the two left-side doorways (built with steps & folding doors below).
      if (s === 1 && (i === 1 || i === 8)) continue;
      const bw = z1 - z0;
      add("paint", box(0.032, 0.89, 0.024, [s * 1.218, 2.07, z0]), ALUM);
      add("paint", box(0.032, 0.89, 0.024, [s * 1.218, 2.07, z1]), ALUM);

      if (bw < 0.55) {
        // Rear fixed corner window bay.
        glaze(panels([[[s * 1.212, 1.635, z0], [s * 1.212, 1.635, z1]], [[s * 1.204, 2.505, z0], [s * 1.204, 2.505, z1]]], s < 0));
        continue;
      }
      // Two overlapping sliding panes: rear half fixed/outer, front half slid open on inner track!
      const paneW = bw * 0.52;
      const rearStart = z0, rearEnd = z0 + paneW;
      const shift = openShift[(i + (s < 0 ? 2 : 0)) % openShift.length] * (bw - paneW);
      const frontStart = z1 - paneW - shift, frontEnd = frontStart + paneW;
      glaze(panels([
        [[s * 1.214, 1.635, rearStart], [s * 1.214, 1.635, rearEnd]],
        [[s * 1.206, 2.505, rearStart], [s * 1.206, 2.505, rearEnd]],
      ], s < 0));
      glaze(panels([
        [[s * 1.196, 1.635, frontStart], [s * 1.196, 1.635, frontEnd]],
        [[s * 1.188, 2.505, frontStart], [s * 1.188, 2.505, frontEnd]],
      ], s < 0));
      // Vertical aluminium sliding sash stiles with recessed finger grip.
      add("paint", box(0.024, 0.87, 0.022, [s * 1.214, 2.07, rearEnd]), ALUM);
      add("paint", box(0.024, 0.87, 0.022, [s * 1.196, 2.07, frontEnd]), ALUM);
    }

    // Pressed skirt locker panel seams, latches, hinges & thin rivet lines along the flank.
    for (const z of [-4.62, -2.46, -0.58, 1.26, 2.52, 3.78]) {
      add("rubber", box(0.006, 0.62, 0.010, [s * 1.245, 1.19, z]), 0.45);
      add("metalDark", box(0.014, 0.022, 0.095, [s * 1.248, 1.05, z + 0.18]), 2.1);
      add("metalDark", box(0.012, 0.085, 0.018, [s * 1.246, 1.44, z + 0.04]), 1.6);
    }
    // Thin horizontal rivet lines under belt rail and along skirt seam.
    add("metalDark", box(0.008, 0.008, 9.68, [s * 1.249, 1.552, 0.0]), 2.35);
    add("metalDark", box(0.008, 0.008, 5.20, [s * 1.249, 0.885, 0.05]), 2.15);
    // Subtle dark mud/road-grime scuff marks near the lower skirt.
    for (let i = 0; i < 14; i++) {
      const z = -4.6 + i * 0.66 + 0.11 * Math.sin(i * 9.7);
      if (Math.abs(z + 3.1) < 0.62 || Math.abs(z - 3.2) < 0.62) continue;
      if (s === 1 && ((z > 3.75 && z < 4.62) || (z > -4.56 && z < -3.72))) continue;
      const y = 0.50 + 0.24 * Math.sin(i * 6.3) ** 2;
      add("paint", box(0.005, 0.012, 0.08 + 0.14 * Math.sin(i * 4.1) ** 2, [s * 1.236, y, z]), [0.11, 0.075, 0.048]);
    }
  }

  // 4. Two left-side (+X) doors with recessed stairwells, 3 real steps, folding leaves & yellow grab rails.
  for (const [z0, z1] of [[-4.52, -3.76], [3.80, 4.58]] as const) {
    const cz = (z0 + z1) * 0.5, dw = z1 - z0;
    if (far) {
      add("metalDark", box(0.05, 1.92, dw, [1.235, 1.52, cz]), 0.85);
      continue;
    }
    // Recessed stairwell jamb walls and back riser box.
    add("metalDark", box(0.50, 0.72, 0.03, [0.98, 0.79, z0 + 0.015]), 0.95);
    add("metalDark", box(0.50, 0.72, 0.03, [0.98, 0.79, z1 - 0.015]), 0.95);
    add("metalDark", box(0.03, 0.72, dw, [0.74, 0.79, cz]), 0.85);
    // Three treaded entry steps with bright yellow anti-slip nosing strips.
    for (let st = 0; st < 3; st++) {
      const sy = 0.46 + st * 0.23, sx = 1.15 - st * 0.13;
      add("metalDark", box(0.18, 0.045, dw - 0.04, [sx, sy, cz]), 1.15);
      add("metalYellow", box(0.022, 0.014, dw - 0.06, [sx + 0.085, sy + 0.022, cz]), 1.35);
    }
    // Aluminium doorway perimeter frame.
    add("paint", box(0.045, 0.04, dw, [1.24, 2.52, cz]), ALUM);
    // Pneumatic jackknife door leaf partially folded inward at rear jamb so the 3 steps show clearly!
    const leafZ = z0 + 0.14;
    add("paint", box(0.032, 0.84, 0.24, [1.22, 1.04, leafZ]), blue);
    add("paint", box(0.034, 1.06, 0.032, [1.22, 1.98, z0 + 0.03]), ALUM);
    add("paint", box(0.034, 1.06, 0.032, [1.22, 1.98, z0 + 0.25]), ALUM);
    glaze(panels([
      [[1.228, 1.48, z0 + 0.04], [1.228, 1.48, z0 + 0.24]],
      [[1.224, 2.48, z0 + 0.04], [1.224, 2.48, z0 + 0.24]],
    ], false));
    // Twin vertical yellow entry grab rails.
    add("metalYellow", bar([1.15, 0.70, z0 + 0.08], [1.15, 2.38, z0 + 0.08], 0.030), 1.15);
    add("metalYellow", bar([1.15, 0.70, z1 - 0.08], [1.15, 2.38, z1 - 0.08], 0.030), 1.15);
  }

  // 5. Interior (near only): seats in rows, overhead grab rails & straps, driver's cockpit with big steering wheel.
  if (!far) {
    const seatRow = (cx: number, cz: number, w: number) => {
      add("rubber", box(w, 0.095, 0.42, [cx, 1.49, cz]), [1.45, 1.15, 1.05]);
      add("rubber", box(w, 0.44, 0.085, [cx, 1.75, cz - 0.20]), [1.62, 1.25, 1.12]);
      add("paint", box(w + 0.02, 0.024, 0.024, [cx, 1.99, cz - 0.20]), ALUM);
      add("metalDark", box(0.035, 0.34, 0.035, [cx - Math.sign(cx) * (w * 0.38), 1.31, cz]), 1.6);
    };
    for (const z of [-3.42, -2.36, -1.30, -0.22, 0.85, 1.90, 2.95]) seatRow(-0.74, z, 0.82);
    for (const z of [-2.36, -1.30, -0.22, 0.85, 1.90, 2.95]) seatRow(0.74, z, 0.82);
    // Conductor's seat beside rear door.
    seatRow(0.84, -3.42, 0.48);
    // Full-width 5-seater rear bench.
    add("rubber", box(2.24, 0.10, 0.44, [0, 1.49, -4.78]), [1.45, 1.15, 1.05]);
    add("rubber", box(2.24, 0.46, 0.09, [0, 1.76, -4.98]), [1.62, 1.25, 1.12]);

    // Twin overhead ceiling grab rails, stanchions and hanging hand straps.
    for (const sx of [-0.34, 0.34]) {
      add("paint", bar([sx, 2.60, -4.20], [sx, 2.60, 3.65], 0.026), ALUM);
      for (const sz of [-3.5, -1.2, 1.1, 3.4]) {
        add("paint", bar([sx, 1.98, sz], [sx, 2.92, sz], 0.022), ALUM);
      }
      for (let i = 0; i < 5; i++) {
        const hz = -3.0 + i * 1.45;
        add("rubber", box(0.018, 0.16, 0.024, [sx, 2.51, hz]), 0.85);
        add("metalYellow", box(0.024, 0.075, 0.085, [sx, 2.41, hz]), 1.2);
      }
    }

    // Driver's place: raised engine-hood dash, binnacle, driver seat, gear lever & big 0.51 m steering wheel!
    add("rubber", bevelBox(2.24, 0.46, 0.44, [0, 1.38, 4.92], 0.04), 1.05);
    add("rubber", bevelBox(0.68, 0.18, 0.28, [-0.74, 1.66, 4.92], 0.03), 0.78);
    add("rubber", box(0.46, 0.095, 0.44, [-0.74, 1.52, 4.30]), 1.25);
    add("rubber", bevelBox(0.46, 0.48, 0.11, [-0.74, 1.82, 4.10], 0.035), 1.2);
    // Big 3-spoke commercial steering wheel (r = 0.255 m) & steering column.
    add("metalDark", bar([-0.74, 1.32, 4.86], [-0.74, 1.91, 4.65], 0.044), 1.15);
    add("rubber", lathe([[0.238, -0.018], [0.256, 0], [0.238, 0.018], [0.220, 0], [0.238, -0.018]], 20)
      .rotateX(1.12).translate(-0.74, 1.92, 4.64), 0.72);
    add("metalDark", cylinder(0.048, 0.048, 0.036, 12, [0, -0.018, 0]).rotateX(1.12).translate(-0.74, 1.92, 4.64), 1.2);
    for (const a of [0, 2.1, -2.1]) {
      const dx = Math.sin(a) * 0.23, dz = Math.cos(a) * 0.23;
      add("metalDark", bar([-0.74, 1.92, 4.64], [-0.74 + dx, 1.92 - dz * Math.sin(1.12), 4.64 + dz * Math.cos(1.12)], 0.022), 1.35);
    }
    // Tall Kerala bus gear shift lever + knob.
    add("metalDark", bar([-0.36, 1.16, 4.46], [-0.40, 1.72, 4.52], 0.018), 2.1);
    add("rubber", bevelBox(0.052, 0.055, 0.052, [-0.40, 1.74, 4.52], 0.016), 0.55);
  }

  // 6. Big two-part curved front windscreen, sun visor strip & peak, wipers, destination box.
  const sill: Point3[] = far
    ? [[-1.12, 1.60, 4.94], [-0.45, 1.61, 5.19], [0.45, 1.61, 5.19], [1.12, 1.60, 4.94]]
    : [
        [-1.12, 1.60, 4.94], [-0.94, 1.605, 5.08], [-0.66, 1.608, 5.16], [-0.33, 1.61, 5.20],
        [0, 1.612, 5.215],
        [0.33, 1.61, 5.20], [0.66, 1.608, 5.16], [0.94, 1.605, 5.08], [1.12, 1.60, 4.94],
      ];
  const header: Point3[] = sill.map(([x, y, z]) => [x * 0.945, 2.535 + (y - 1.60) * 0.5, z - 0.275]);
  const mid: Point3[] = sill.map(([x, y, z], i) => [
    (x + header[i][0]) * 0.5, (y + header[i][1]) * 0.5, (z + header[i][2]) * 0.5 + 0.026,
  ]);
  glaze(panels(far ? [sill, header] : [sill, mid, header], true));
  // Rubber windscreen gasket + vertical two-part center divider mullion.
  add("rubber", line(sill, 0.048, far), 0.72);
  add("rubber", line(header, 0.054, far), 0.72);
  add("rubber", bar([0, 1.60, 5.22], [0, 2.545, 4.945], 0.044), 0.65);

  // Tinted sun visor strip across top of front glass + curved exterior sun-visor peak!
  const visorBot: Point3[] = header.map(([x, y, z], i) => [
    x + (sill[i][0] - x) * 0.16, y - 0.15, z + (sill[i][2] - z) * 0.16 + 0.008,
  ]);
  add("paint", panels([visorBot, header.map(([x, y, z]) => [x, y, z + 0.008])], true), [0.02, 0.08, 0.28]);
  const peakOut: Point3[] = header.map(([x, y, z]) => [x * 1.01, y + 0.035, z + 0.125]);
  const peakTop: Point3[] = header.map(([x, y, z]) => [x * 0.985, y + 0.085, z + 0.02]);
  add("paint", panels([peakOut, peakTop], true), BUS_CRIMSON);
  if (!far) {
    // Articulated dual wipers with pivot hubs and angled blades.
    for (const s of [-1, 1]) {
      add("rubber", cylinder(0.022, 0.022, 0.03, 8).rotateX(Math.PI / 2).translate(s * 0.30, 1.635, 5.20), 0.55);
      add("metalDark", bar([s * 0.30, 1.64, 5.21], [s * 0.54, 2.02, 5.07], 0.014), 0.95);
      add("rubber", bar([s * 0.38, 1.88, 5.14], [s * 0.68, 2.15, 5.01], 0.020), 0.45);
    }
  }

  // Illuminated destination board recessed housing on the rounded front brow.
  if (far) {
    add("rubber", box(1.62, 0.30, 0.09, [0, 2.755, 4.85]), 0.52);
  } else {
    add("rubber", bevelBox(1.62, 0.31, 0.10, [0, 2.755, 4.85], 0.025), 0.52);
    add("paint", box(1.64, 0.022, 0.05, [0, 2.91, 4.88]), ALUM);
    add("paint", box(1.64, 0.022, 0.05, [0, 2.60, 4.91]), ALUM);
  }

  // 7. Round double headlamps, indicators, slatted grille, bumpers, rear glass, mirrors.
  if (far) {
    add("rubber", box(1.06, 0.24, 0.07, [0, 0.945, 5.175]), 0.55);
    add("metalDark", box(2.38, 0.19, 0.18, [0, 0.635, 5.15]), 0.88);
    add("metalDark", box(2.38, 0.18, 0.18, [0, 0.59, -5.15]), 0.86);
  } else {
    add("rubber", bevelBox(1.06, 0.25, 0.075, [0, 0.945, 5.175], 0.022), 0.55);
    for (let i = 0; i < 4; i++) {
      add("paint", box(0.96, 0.016, 0.026, [0, 0.865 + i * 0.052, 5.212]), ALUM);
    }
    add("paint", box(0.18, 0.045, 0.024, [0, 0.945, 5.222]), GOLD);
    add("metalDark", bevelBox(2.38, 0.19, 0.18, [0, 0.635, 5.15], 0.06), 0.88);
    add("metalDark", bevelBox(2.38, 0.18, 0.18, [0, 0.59, -5.15], 0.055), 0.86);
    add("rubber", box(2.34, 0.055, 0.035, [0, 0.635, 5.235]), 0.45);
    add("rubber", box(2.34, 0.055, 0.035, [0, 0.59, -5.235]), 0.45);
    for (const s of [-1, 1]) add("metalDark", box(0.05, 0.05, 0.07, [s * 0.62, 0.56, 5.23]), 1.4);
  }
  add("metalYellow", box(0.48, 0.135, 0.018, [0, 0.645, 5.242]), [1.35, 0.86, 0.08]);
  add("metalYellow", box(0.48, 0.135, 0.018, [0, 0.80, -5.222]), [1.35, 0.86, 0.08]);

  // Round double headlamps per side + amber indicators + tail lamp stacks + tall mirrors on twin arms.
  for (const s of [-1, 1]) {
    if (far) {
      add("rubber", box(0.40, 0.19, 0.065, [s * 0.84, 0.945, 5.12]), 0.55);
      add("wallWhite", box(0.14, 0.13, 0.04, [s * 0.745, 0.945, 5.16]), 1.72);
      add("wallWhite", box(0.14, 0.13, 0.04, [s * 0.935, 0.945, 5.13]), 1.72);
      add("metalYellow", box(0.10, 0.11, 0.06, [s * 1.09, 0.945, 5.04]), [1.65, 0.92, 0.18]);
      add("trimRed", box(0.14, 0.28, 0.045, [s * 0.98, 1.02, -5.20]), [2.2, 0.72, 0.52]);
      add("metalDark", bar([s * 1.13, 2.38, 4.68], [s * 1.44, 2.24, 4.90], 0.032), 1.25);
      add("rubber", box(0.15, 0.32, 0.08, [s * 1.45, 2.20, 4.91]), 0.72);
      continue;
    }
    // Dark headlamp bezel pod holding TWO distinct round headlamps side by side!
    add("rubber", bevelBox(0.41, 0.20, 0.07, [s * 0.84, 0.945, 5.12], 0.022), 0.55);
    for (const ox of [0.745, 0.935]) {
      const lx = s * ox, lz = 5.145 - (ox - 0.745) * 0.16;
      const ring = (r0: number, r1: number, d: number) =>
        lathe([[r0, 0], [r1, 0], [r1 * 0.96, d], [r0, d]], 18).rotateX(Math.PI / 2).translate(lx, 0.945, lz);
      add("paint", ring(0.068, 0.084, 0.034), ALUM);
      add("wallWhite", lathe([[0, 0.024], [0.068, 0.020], [0.072, 0]], 18).rotateX(Math.PI / 2).translate(lx, 0.945, lz + 0.008), 1.72);
    }
    // Corner amber indicator lamp & roof marker lamp.
    add("metalYellow", bevelBox(0.11, 0.115, 0.065, [s * 1.09, 0.945, 5.04], 0.018), [1.65, 0.92, 0.18]);
    add("metalYellow", bevelBox(0.08, 0.042, 0.04, [s * 0.94, 2.93, 4.78], 0.012), [1.7, 0.85, 0.15]);

    // Rear vertical triple-stack tail lamps (red brake, amber turn, white reverse).
    add("rubber", bevelBox(0.16, 0.34, 0.05, [s * 0.98, 1.02, -5.18], 0.016), 0.52);
    add("trimRed", box(0.125, 0.145, 0.032, [s * 0.98, 1.09, -5.205]), [2.2, 0.72, 0.52]);
    add("metalYellow", box(0.125, 0.075, 0.032, [s * 0.98, 0.97, -5.205]), [1.6, 0.92, 0.25]);
    add("wallWhite", box(0.125, 0.06, 0.032, [s * 0.98, 0.89, -5.205]), 1.35);

    // Tall west-coast side mirrors on upper & lower tubular arms.
    add("metalDark", line([[s * 1.13, 2.44, 4.68], [s * 1.43, 2.40, 4.88], [s * 1.44, 2.02, 4.89]], 0.030, false), 1.25);
    add("metalDark", bar([s * 1.21, 1.94, 4.82], [s * 1.44, 2.00, 4.89], 0.024), 1.25);
    add("rubber", bevelBox(0.155, 0.34, 0.085, [s * 1.45, 2.20, 4.91], 0.022), 0.72);
    add("wallGrey", box(0.118, 0.285, 0.016, [s * 1.45, 2.20, 4.864]), 1.15);
  }
  // Kerb-side convex blind-spot mirror on front-left brow arm.
  if (!far) {
    add("metalDark", line([[1.15, 2.54, 4.78], [1.30, 2.52, 5.06]], 0.022, false), 1.3);
    add("rubber", cylinder(0.075, 0.072, 0.036, 12).rotateX(1.25).translate(1.31, 2.49, 5.08), 0.65);
  }

  // Rear window (framed in aluminium with rubber gasket).
  glaze(panels([
    [[-0.91, 1.72, -5.19], [-0.88, 2.44, -5.16]],
    [[0.91, 1.72, -5.19], [0.88, 2.44, -5.16]],
  ], true));
  add("rubber", box(1.90, 0.045, 0.05, [0, 1.70, -5.18]), 0.62);
  add("rubber", box(1.86, 0.045, 0.05, [0, 2.455, -5.15]), 0.62);
  if (!far) {
    // Rear window horizontal protective bar (common on Kerala buses).
    add("paint", box(1.80, 0.022, 0.022, [0, 1.96, -5.20]), ALUM);
  }

  // 8. Rear access ladder, rear-mounted spare wheel & full-length roof rails + escape hatch.
  for (const x of [0.60, 0.92]) {
    add("metalDark", line([[x, 0.74, -5.245], [x, 2.66, -5.24], [x, 2.98, -4.98], [x, 3.09, -4.74]], 0.028, far), 2.2);
  }
  for (let y = 0.90; y < 2.66; y += far ? 0.60 : 0.24) {
    add("metalDark", bar([0.60, y, -5.245], [0.92, y, -5.245], 0.024), 2.2);
  }

  // Spare wheel mounted cleanly on the rear-left carrier bracket (total Z stays within -5.25 m!).
  const spR = 0.43, spW = 0.21;
  const spX = -0.52, spY = 1.07, spZ = -5.14;
  if (far) {
    add("rubber", cylinder(spR, spR, spW, 6).rotateX(Math.PI / 2).translate(spX, spY, spZ - spW * 0.5), 0.56);
  } else {
    add("rubber", lathe([
      [spR * 0.56, -spW / 2], [spR, -spW * 0.36], [spR, spW * 0.36], [spR * 0.56, spW / 2],
    ], 20).rotateX(Math.PI / 2).translate(spX, spY, spZ), 0.56);
    add("metalDark", lathe([[spR * 0.56, -spW * 0.46], [0, -spW * 0.42]], 20).rotateX(Math.PI / 2).translate(spX, spY, spZ), 2.8);
    add("metalDark", box(0.28, 0.10, 0.14, [spX, spY, -5.08]), 1.2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add("wallGrey", box(0.026, 0.026, 0.022, [spX + Math.cos(a) * 0.13, spY + Math.sin(a) * 0.13, spZ - spW * 0.46]), 1.6);
    }
  }

  // Full-length tubular roof rails with stanchions + central escape hatch (max Y = 3.139 m <= 3.19 m).
  for (const s of [-1, 1]) {
    add("paint", bar([s * 0.88, 3.122, -4.52], [s * 0.88, 3.122, 4.02], 0.028), ALUM);
    if (!far) {
      add("paint", bar([s * 0.88, 3.065, -4.52], [s * 0.88, 3.065, 4.02], 0.020), ALUM);
      for (const rz of [-4.45, -3.0, -1.5, 0.0, 1.5, 3.0, 3.95]) {
        add("metalDark", bar([s * 0.88, 3.00, rz], [s * 0.88, 3.122, rz], 0.022), 2.0);
      }
    }
  }
  if (far) {
    add("paint", box(0.86, 0.06, 0.64, [0, 3.095, -0.36]), CREAM);
  } else {
    for (const rz of [-4.52, 4.02]) add("paint", bar([-0.88, 3.122, rz], [0.88, 3.122, rz], 0.026), ALUM);
    add("paint", bevelBox(0.86, 0.065, 0.64, [0, 3.095, -0.36], 0.02), CREAM);
    add("paint", bevelBox(0.78, 0.045, 0.56, [0, 3.112, -0.36], 0.014), blue);
  }
}

/** 3.8 m light carrier with a cab-over axle and a 2.2 m drop-side bed. */
export function goods(add: Add, far = false, glaze = darkGlass(add)) {
  const axles: [number, number, number][] = [[-.965,.273,.328],[1.135,.273,.325]];
  for (const [z,r] of axles) for (const s of [-1,1]) roadWheel(add,s*.635,z,r,.174,far);
  add("metalDark", bevelBox(1.244,.144,3.55,[0,.397,-.085],.033), 1.07);
  lowerBody(add, [
    [.216,.685,.359,1.064],[.291,.731,.357,1.065],[.488,.748,.349,1.08],
    [.892,.75,.356,1.087],[1.405,.743,.358,1.095],[1.69,.724,.375,1.099],
    [1.86,.677,.405,1.073],[1.895,.609,.487,.985],
  ], [axles[1]], far, YELLOW, [], [.34,1.76]);
  cabin(add,glaze,[1.081,.715,1.818,.303],[1.748,.632,1.434,.37],1.845,YELLOW,[.933,.805,.77,.13]);
  if (!far) {
    add("rubber", bevelBox(1.284,.154,.238,[0,1.051,1.648],.037), 1.1);
    add("rubber", box(1.315,.055,1.286,[0,.64,1.03]), 1.15);
    add("metalDark", lathe([[.157,-.019],[.169,.003],[.154,.014],[.137,0],[.157,-.019]],13)
      .rotateX(1.35).translate(-.352,1.135,1.396), 1.22);
  }
  for (const s of [-1,1]) {
    add("wallWhite", bevelBox(.235,.135,.085,[s*.512,.797,1.864],.022), 1.52);
    add("metalYellow", box(.088,.111,.016,[s*.646,.795,1.848]), [1.32,.96,.29]);
    add("metalDark", bar([s*.641,1.211,1.612],[s*.809,1.373,1.648],.026), 1.38);
    add("rubber", bevelBox(.107,.214,.11,[s*.808,1.429,1.674],.024), .96);
    add("wallGrey", box(.076,.152,.015,[s*.812,1.424,1.61]), .95);
    add("trimRed", box(.149,.076,.037,[s*.567,.56,-1.884]), [2.1,.75,.55]);
    if (!far) {
      add("rubber", bevelBox(.371,.318,.107,[s*.357,1.176,.53],.042), 1.49);
      add("metalDark", line([[s*.735,.532,.59],[s*.748,.758,.52],[s*.733,1.05,.516]],.009,false), 1.23);
      add("metalDark", line([[s*.734,.602,1.538],[s*.742,.867,1.577],[s*.721,1.069,1.665]],.009,false), 1.23);
      add("metalDark", box(.021,.05,.139,[s*.748,.984,.655]), .91);
      add("rubber", bar([s*.136,1.094,1.822],[s*.335,1.238,1.746],.016), .63);
    }
  }
  add("metalDark", bevelBox(1.411,.133,.187,[0,.501,1.802],.044), 1.34);
  add("rubber", bevelBox(.66,.132,.077,[0,.805,1.88],.026), .76);
  for (const y of [.774,.807,.841]) add("metalDark", box(.576,.011,.015,[0,y,1.926]), 1.78);
  add("wallWhite", box(.315,.099,.018,[0,.612,1.901]), 1.19);
  add("wallWhite", box(.304,.097,.013,[0,.57,-1.906]), 1.02);
  add("paint", bevelBox(1.498,.093,2.197,[0,.695,-.785],.018), YELLOW);
  add("metalDark", box(1.381,.022,2.091,[0,.753,-.783]), 2.08);
  for (const x of [-.724,.724]) {
    add("paint", bevelBox(.055,.3,2.187,[x,.879,-.785],.015),YELLOW);
    for (const y of [.787,.877,.964]) add("paint",bar([x*1.025,y,-1.871],[x*1.025,y,.292],.026),[1.25,.802,.281]);
    for (const y of [1.171,1.42]) add("paint",bar([x,y,-1.884],[x,y,.306],.037), YELLOW);
    const posts = far ? 5 : 11;
    for(let i=0;i<posts;i++) add("paint",box(.042,.406,.029,[x,1.223,-1.873+2.166*i/(posts-1)]),YELLOW);
    for(const z of [-1.681,-.805,.166]) add("metalDark",box(.035,.114,.037,[x*1.023,.881,z]),1.46);
  }
  add("paint", bevelBox(1.49,.303,.048,[0,.881,-1.875],.012), YELLOW);
  add("paint", bar([-.725,1.411,-1.88],[.725,1.411,-1.88],.041), YELLOW);
  add("paint", bar([-.725,1.628,.287],[.725,1.628,.287],.045), YELLOW);
  for(const x of [-.69,-.46,-.23,0,.23,.46,.69]){
    add("paint",box(.034,.607,.041,[x,1.321,.285]),YELLOW);
    if (!far) add("paint",box(.029,.366,.04,[x,1.233,-1.879]),YELLOW);
  }
}

/** Scooters parked in rows, filled by createFleet. */
export const rows: { at: Matrix4; colour: Tint }[] = [];

export function createFleet(ctx: Context): Part {
  const rand = random(107);
  const object = new Group();
  const colliders: Collider[] = [];
  const batch = new Batch();
  const stand = (p: Placement, w: number, l: number, h: number): Matrix4 => {
    const at = matrix([p.x, p.y ?? 0, p.z], p.yaw);
    batch.add("contact", contact(w + 0.5, l + 0.5), 1, at);
    colliders.push({ center: [p.x, (p.y ?? 0) + h / 2, p.z], half: [w / 2, h / 2, l / 2], yaw: p.yaw });
    return at;
  };
  const tyres = (at: Matrix4, xs: number[], zs: number[], w: number) => {
    for (const x of xs) for (const z of zs) batch.add("contact", contact(w, w * 2, [x, 0.002, z]), 1, at);
  };

  const busAt = stand(bus, 2.5, 10.5, 3.1);
  tyres(busAt, [-1.08, 1.08], [-3.1, 3.2], 0.55);

  for (const c of cars) {
    const sedan = c.shape === "sedan", at = stand(c, 1.62, sedan ? 4.1 : 3.7, 1.55);
    tyres(at, [-0.72, 0.72], [sedan ? -1.35 : -1.18, 1.2], 0.35);
  }
  for (const p of autoStand) stand(p, 1.3, 2.6, 1.7);
  const loadAt = stand(carrier, 1.55, 3.75, 1.9);
  tyres(loadAt, [-0.66, 0.66], [-1.05, 1.2], 0.32);

  // More scooters in rows. features/scooters draws them: detailed when near, cheap when far.
  const paints: Tint[] = [0.025, 0.9, 0.13, [0.3, 0.025, 0.04], 0.03, [0.07, 0.14, 0.3]];
  let parked = 0;
  rows.length = 0;
  for (const row of scooterRows) {
    for (let i = 0; i < row.count; i++) {
      const x = row.x + row.dx * i + rand(-0.06, 0.06), z = row.z + row.dz * i + rand(-0.06, 0.06), yaw = row.yaw + rand(-0.13, 0.13);
      const at = matrix([x, 0.015, z], yaw, 0, rand(0.07, 0.13), rand(0.94, 1.03)), colour = paints[parked++ % paints.length];
      rows.push({ at, colour });
      batch.add("contact", contact(0.95, 2.2), 1, matrix([x, 0.015, z], yaw));
      colliders.push({ center: [x, 0.7, z], half: [0.25, 0.55, 0.9], yaw });
    }
  }
  batch.build(ctx.look, object);
  return { object, colliders };
}
