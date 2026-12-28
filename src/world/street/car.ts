import { BufferGeometry, Float32BufferAttribute } from "three/webgpu";
import type { SurfaceName } from "../../core/types.ts";
import { bar, bevelBox, box, lathe, paint, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";

export type Add = (name: SurfaceName, geometry: BufferGeometry, tint?: Tint) => void;
/** A pane has an opaque, reflective far version and real tinted glass nearby. */
export type Glaze = (geometry: BufferGeometry) => void;
export const darkGlass = (add: Add): Glaze => (geometry) =>
  add("glass", paint(geometry, (x, y, z) => 1.6 + y * 0.85 + Math.sin(x * 2 + z * 3) * 0.4));

/** Bridge cross-sections, sharing normals even where a band changes paint or ends at glass. */
export function panels(
  rings: Point3[][], reverse = false, keep: (row: number, column: number) => boolean = () => true,
): BufferGeometry {
  const g = new BufferGeometry();
  const width = rings[0].length;
  const faces: number[] = [], visible: number[] = [];
  for (let r = 1; r < rings.length; r++) for (let c = 0; c < width - 1; c++) {
    const a = (r - 1) * width + c, b = a + width;
    const face = reverse ? [a, b + 1, b, a, a + 1, b + 1] : [a, b, b + 1, a, b + 1, a + 1];
    faces.push(...face);
    if (keep(r - 1, c)) visible.push(...face);
  }
  g.setAttribute("position", new Float32BufferAttribute(rings.flat(2), 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  g.setIndex(visible);
  return g;
}

// Longitudinal stations, in metres: z, shoulder half-width, sill height, bonnet / waist height.
export type Station = [number, number, number, number];
export type Axle = [z: number, radius: number, archHalfWidth: number];

function profile(stations: Station[], z: number): Station {
  let i = 1;
  while (i < stations.length - 1 && z > stations[i][0]) i++;
  const [a, b] = [stations[i - 1], stations[i]];
  const k = (z - a[0]) / (b[0] - a[0]);
  return [z, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
}

/** Lower shell with openings swept over the tyres and a recessed return inside each arch. */
export function lowerBody(
  add: Add, stations: Station[], axles: Axle[], far: boolean, tint: Tint,
  bands: { y: number; width: number; tint: Tint }[] = [],
  opening?: [number, number],
): void {
  const last = stations.length - 1;
  const rows = stations.filter((_, i) => !far || i % 2 === 0 || i === last).map(([z]) => z);
  const profileRows = far ? rows.map(z => profile(stations, z)) : stations;
  if (opening && !far) rows.push(...opening);
  const arches = far ? 4 : 8;
  for (const [z, , w] of axles) for (let i = 0; i <= arches; i++)
    rows.push(z - w * Math.cos(i / arches * Math.PI));
  rows.sort((a, b) => a - b);
  const dirt = (x: number, y: number, z: number) =>
    1 - Math.max(0, 0.82 - y) * (0.28 + Math.sin(z * 24 + x * 5) ** 2 * 0.55);
  const form = [...new Set(rows)].map((z) => {
    const [, w, y, top] = profile(profileRows, z);
    let arch = y;
    for (const [centre, radius, span] of axles) {
      const u = (z - centre) / span;
      if (Math.abs(u) < 1) arch = Math.max(arch, y + (2 * radius + 0.042 - y) * Math.sqrt(1 - u * u));
    }
    const swell = far ? 0 : .006 * Math.sin(z * 11) * Math.sin(z * 3);
    const right: Point3[] = [
      [0, top + .012, z], [w * .7, top, z], [w * .95, top - .055, z],
      ...bands.flatMap(({ y: h, width }): Point3[] => [[w + swell, h + width, z], [w + swell, h, z]]),
      [w + swell, Math.max(top - .1, arch + .045) - (bands.length ? .12 : 0), z],
      [w * .977, arch, z], [w * .74, arch, z], [0, arch - .005, z],
    ];
    if (bands.length) right[3 + bands.length * 2][1] = Math.max(arch + .026, bands.at(-1)!.y - .095);
    return [...right, ...right.slice(0, -1).reverse().map(([x, h, d]): Point3 => [-x, h, d])];
  });
  const columns = form[0].length - 1;
  const colourBand = (i: number) => {
    const c = Math.min(i, columns - 1 - i);
    return c >= 3 && c < 3 + bands.length * 2 && c % 2 === 1 ? (c - 3) / 2 : -1;
  };
  const colour = panels(form, false, (r, c) => {
    const roof = c < 2 || c >= columns - 2;
    const cabin = opening && !far && form[r][0][2] >= opening[0] && form[r + 1][0][2] <= opening[1];
    return colourBand(c) < 0 && !(roof && cabin);
  });
  add("paint", bands.length ? paint(colour, dirt) : colour, tint);
  for (const [i, band] of bands.entries()) add("paint", panels(form, false, (_r, c) => colourBand(c) === i), band.tint);
  const cap = (ring: Point3[], front: boolean) => {
    const [,,z] = ring[0];
    const center: Point3 = [0, (ring[0][1] + ring[columns / 2][1]) / 2, z];
    add("paint", panels([ring.map(() => center), ring], front), tint);
  };
  cap(form[0], false);
  cap(form.at(-1)!, true);
}

// Each ring runs clockwise from the centre of the windscreen towards the right-hand seat.
export type CabinRing = [y: number, halfWidth: number, nose: number, tail: number];
export function cabinRing([y, w, nose, tail]: CabinRing, divisions: number[] = [.48, .85, .94, 1]): Point3[] {
  const front: Point3[] = [[0, y, nose], [w * .52, y, nose - .018], [w * .88, y, nose - .069]];
  const side: Point3[] = divisions.map((f) => [w, y, tail + (nose - tail) * f]);
  return [[...front], [...side]].flat().concat(
    [[w * .86, y, tail + .06], [w * .49, y, tail + .015], [0, y, tail]],
  ).concat([...front, ...side, [w * .86, y, tail + .06], [w * .49, y, tail + .015]]
    .reverse().map(([x, h, z]): Point3 => [-x, h, z]));
}

/** A crowned roof, pillars, rubber window surrounds and panes from the same perimeter rings. */
export function cabin(
  add: Add, glaze: Glaze, low: CabinRing, high: CabinRing, crown: number, tint: Tint,
  fractions: number[],
): void {
  const outer = cabinRing(low, fractions);
  const upper = cabinRing(high, fractions);
  const roof = cabinRing([crown - .013, high[1] * .83, high[2] - .095, high[3] + .095], fractions);
  const ridge = roof.map(([, , z]): Point3 => [0, crown, z]);
  add("paint", panels([upper, roof, ridge], true), tint);
  const edge = (a: Point3, b: Point3, k: number): Point3 =>
    [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const bottom = outer.map((p, i) => edge(p, upper[i], .055));
  const top = upper.map((p, i) => edge(p, outer[i], .055));
  const mid = (outer.length - 1) / 2;
  const pillar = (i: number) => {
    const c = Math.min(i, 2 * mid - 1 - i);
    return c === 2 || c === 4 || c === mid - 3;
  };
  add("paint", panels([outer, upper], true, (_r, i) => pillar(i)), tint);
  add("rubber", panels([outer, bottom], true, (_r, i) => !pillar(i)), 0.75);
  add("rubber", panels([top, upper], true, (_r, i) => !pillar(i)), 0.75);
  glaze(panels([bottom, top], true, (_r, i) => !pillar(i)));
}

/** Tyre shoulder, wheel dish, hub and ventilated stamped rim. Axle is along X. */
export function roadWheel(
  add: Add, x: number, z: number, r: number, w: number, far: boolean, spokes = false,
  sides = far ? 9 : 16, nuts = 0,
): void {
  const side = x < 0 ? -1 : 1;
  const shape = (rows: [number, number][], segments = sides) =>
    lathe(rows, segments).rotateZ(-side * Math.PI / 2).translate(x, r, z);
  if (far) {
    add("rubber", shape([[r * .58, -w / 2], [r, -.38 * w], [r, .38 * w], [r * .58, w / 2]]), .58);
    add("metalDark", shape([[0, .44 * w], [r * .58, .48 * w]]), spokes ? 4.0 : 2.9);
    if (x === 0) add("metalDark", shape([[r * .58, -.48 * w], [0, -.44 * w]]), 3.1);
    return;
  }
  add("rubber", shape([
    [r * .58, -w / 2], [r * .88, -w / 2], [r, -.33 * w], [r, .33 * w], [r * .89, w / 2], [r * .58, .48 * w],
  ]), .58);
  add("metalDark", shape([
    [0, .38 * w], [r * .36, .36 * w], [r * .48, .45 * w], [r * .58, .49 * w],
  ]), spokes ? 4.0 : 2.9);
  add("metalDark", shape([
    [0, .61 * w], [r * .21, .60 * w], [r * .26, .40 * w],
  ], Math.min(14, Math.max(10, Math.round(sides / 2)))), 3.8);
  if (nuts > 0) {
    const nutSize = Math.max(.016, r * .062);
    const ring = r * .33;
    for (let i = 0; i < nuts; i++) {
      const a = (i / nuts) * Math.PI * 2;
      add("wallGrey", box(nutSize * .85, nutSize, nutSize, [0, ring, 0])
        .rotateX(a).translate(x + side * w * .455, r, z), 1.65);
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    add(spokes ? "wallGrey" : "rubber", box(.005, r * .16, r * .10, [0, r * .46, 0])
      .rotateX(a).translate(x + side * w * .47, r, z), spokes ? 1.35 : .68);
  }
  if (x === 0) {
    add("metalDark", shape([[r * .58, -.49 * w], [r * .48, -.45 * w], [r * .36, -.36 * w], [0, -.38 * w]]), 3.1);
    add("metalDark", shape([[r * .26, -.40 * w], [r * .21, -.60 * w], [0, -.61 * w]], 10), 3.6);
  }
}

export function line(points: Point3[], width: number, far: boolean): BufferGeometry {
  return far ? bar(points[0], points.at(-1)!, width) : tube(points, width / 2, points.length * 2, 5);
}

// Wagon-class hatch (3.655 × 1.62 × 1.675, wheelbase 2.435 m) and sub-4 m sedan
// (3.995 × 1.735 × 1.525, wheelbase 2.450 m). Brand-free styling on the production envelope.
export function car(add: Add, sedan: boolean, tint: Tint, far = false, glaze = darkGlass(add)): void {
  const tail = sedan ? -1.9975 : -1.8275, nose = -tail, w = sedan ? .8675 : .81;
  const back = sedan ? -1.49 : -1.70, front = sedan ? .94 : 1.02;
  const axles: Axle[] = [[sedan ? -1.21 : -1.19, .303, .35], [sedan ? 1.24 : 1.245, .303, .35]];
  const stations: Station[] = [
    [tail, w * .81, .33, sedan ? .9 : .87], [tail + .055, w * .91, .27, .99],
    [-1.5, w * .97, .21, 1.02], [-1.02, w, .22, 1.008],
    [-.4, w * .99, .21, .984], [.36, w * .997, .2, .962],
    [.88, w, .21, .939], [1.37, w * .982, .23, .856],
    [nose - .07, w * .88, .28, .749], [nose, w * .78, .35, .68],
  ];
  lowerBody(add, stations, axles, far, tint, [], [back + .025, front - .04]);
  cabin(add, glaze, [.971, w * .94, front, back], [
    sedan ? 1.436 : 1.59, w * .784, sedan ? .19 : .39, sedan ? -.94 : -1.43,
  ], sedan ? 1.525 : 1.675, tint, [.945, .528, .494, .153]);
  if (!far) {
    add("rubber", bevelBox(w * 1.81, .145, .337, [0, .9, front - .123], .035), 1.35);
    add("rubber", box(w * 1.85, .063, front - back, [0, .385, (front + back) / 2]), .89);
    add("rubber", bevelBox(w * 1.67, .146, .407, [0, .74, back + .378], .039), 1.28);
    add("rubber", bevelBox(w * 1.68, .32, .108, [0, .867, back + .177], .036), 1.29);
  }
  for (const s of [-1, 1]) {
    for (const [z, r] of axles) roadWheel(add, s * (w - .101), z, r, .192, far, true);
    add("rubber", bevelBox(.171, .12, .144, [s * (w + .047), 1.05, front - .245], .034), 1.6);
    add("paint", bevelBox(.163, .083, .114, [s * (w + .05), 1.068, front - .216], .029), tint);
    add("wallGrey", box(.113, .054, .006, [s * (w + .053), 1.061, front - .32]), .68);
    // The lens follows the fender to the outer tip and sits flush with the bumper at the grille.
    const lens: Point3[][] = [
      [[s*w*.394,.645,nose+.013],[s*w*.613,.643,nose+.013],[s*w*.805,.688,nose+.003],[s*w*.921,.745,nose-.135]],
      [[s*w*.396,.711,nose+.013],[s*w*.619,.747,nose+.002],[s*w*.824,.789,nose-.067],[s*w*.936,.801,nose-.174]],
    ];
    add("wallWhite", panels(lens, s > 0), 1.45);
    if (!far) {
      for (let i = 1; i < lens[0].length; i++) {
        const lo = lens[0], hi = lens[1];
        add("metalDark", bar(lo[i-1],lo[i],.007), 1.35);
        add("metalDark", bar(hi[i-1],hi[i],.006), 1.35);
      }
    }
    add("trimRed", bevelBox(.185, sedan ? .13 : .32, .078, [s * w * .788, sedan ? .855 : .957, tail + .027], .018), [2.1,.69,.52]);
    add("wallWhite", box(.13, .029, .012, [s * w * .792, .856, tail - .014]), .76);
    if (far) continue;
    for (const [z, low, slope] of [[.739,.261,.058],[-.346,.238,0],[-1.088,.62,-.081]]) {
      const edge: Point3[] = [0,.23,.49,.75,1].map(k => {
        const d = z + k * slope, [, width, sill, top] = profile(stations,d);
        const y = low + k * (top - .058 - low);
        const shoulder = top - .102;
        const radius = y > shoulder
          ? width * (1 - .05 * (y - shoulder) / .047)
          : width * (.977 + .023 * (y - sill) / (shoulder - sill));
        return [s*(radius+.005),y,d];
      });
      add("metalDark", line(edge,.009,false), 1.31);
    }
    for (const z of [-.116, -1.04]) {
      add("metalDark", box(.016, .031, .161, [s * w, .863, z]), 1.16);
      add("paint", box(.021, .015, .151, [s * (w + .008), .867, z]), tint);
    }
    add("rubber", bar([s * w * .975,.297,-.824],[s * w * .984,.297,.854],.025), 1.03);
    add("rubber", bar([s * .21,.997,front + .024],[s * .47,1.059,front - .106],.013), .62);
  }
  add("rubber", bevelBox(.99,.123,.068,[0,.506,nose - .018],.026), .75);
  add("rubber", bevelBox(.58,.084,.079,[0,.676,nose - .017],.019), .68);
  add("wallGrey", box(.49,.011,.017,[0,.696,nose + .028]), 1.28);
  add("wallWhite", box(.367,.093,.019,[0,.563,nose + .022]), 1.24);
  add("wallWhite", box(.367,.093,.019,[0,.64,tail - .016]), 1.21);
  if (!far) {
    for (const x of [-.372,.372]) {
      add("rubber", bevelBox(.428,.096,.386,[x,.67,-.077],.029), 1.22);
      add("rubber", bevelBox(.419,.512,.107,[x,.909,-.30],.044), 1.35);
      add("rubber", bevelBox(.189,.15,.091,[x,1.212,-.325],.024), 1.29);
    }
    add("metalDark", lathe([[.14,-.016],[.156,0],[.14,.015],[.127,.002],[.14,-.016]],12)
      .rotateX(1.19).translate(-.366,1.029,.53), 1.02);
  }
}

