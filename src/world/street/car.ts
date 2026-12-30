import { BufferGeometry, Float32BufferAttribute, PlaneGeometry, Ray, Vector3 } from "three/webgpu";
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
  if (opening) rows.push(...opening);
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
    const cabin = opening && form[r][0][2] >= opening[0] && form[r + 1][0][2] <= opening[1];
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

type CarSpec = {
  size: readonly [length: number, width: number, height: number, wheelbase: number];
  rear: number;
  radius: number;
  tyre: number;
  track: number;
  stations: Station[];
  belt: CabinRing;
  roof: CabinRing;
  doors: number[];
  hip: Point3;
  lamps: readonly [height: number, halfSpacing: number, tailHeight: number];
  plate: string;
  badge: string;
};

// Width excludes mirrors. Each profile is drawn in local metres with +Z towards the grille.
export const CAR_SPECS = {
  hatch: {
    size: [3.76, 1.69, 1.53, 2.39], rear: 1.235, radius: .304, tyre: .175, track: .735,
    stations: [
      [-1.88,.66,.38,.83],[-1.85,.738,.28,.94],[-1.73,.805,.25,.981],
      [-1.34,.841,.267,.976],[-.85,.835,.215,.935],[.20,.826,.206,.902],
      [.79,.845,.22,.887],[1.20,.831,.24,.854],[1.54,.78,.267,.791],
      [1.78,.73,.29,.711],[1.88,.608,.355,.648],
    ],
    belt: [.882,.786,.835,-1.766], roof: [1.432,.675,.225,-1.48],
    doors: [.64,-.49,-1.24], hip: [-.347,.59,.045], lamps: [.718,.57,.927],
    plate: '1847', badge: 'Kite',
  },
  sedan: {
    size: [3.995,1.735,1.515,2.45], rear: 1.225, radius: .302, tyre: .181, track: .756,
    stations: [
      [-1.9975,.70,.37,.852],[-1.95,.787,.287,.937],[-1.73,.831,.267,.953],[-1.30,.862,.245,.927],
      [-.92,.866,.225,.918],[.10,.852,.208,.885],[.81,.863,.21,.868],[1.35,.851,.23,.826],
      [1.73,.796,.263,.779],[1.92,.744,.291,.718],[1.9975,.642,.33,.66],
    ],
    belt: [.877,.795,.877,-1.517], roof: [1.428,.647,.179,-.98],
    doors: [.67,-.42,-1.28], hip: [-.347,.555,.087], lamps: [.704,.616,.831],
    plate: '3162', badge: 'Plover',
  },
  van: {
    size: [3.370,1.410,1.640,1.840], rear: 1.089, radius: .256, tyre: .145, track: .61,
    stations: [
      [-1.685,.621,.362,.965],[-1.655,.684,.306,.975],[-1.54,.704,.279,.978],
      [-1.07,.705,.275,.969],[-.44,.704,.27,.964],[.39,.703,.27,.961],
      [1.08,.704,.277,.955],[1.53,.691,.306,.947],[1.642,.651,.326,.937],[1.685,.587,.362,.902],
    ],
    belt: [.943,.671,1.647,-1.638], roof: [1.576,.628,1.235,-1.583],
    doors: [1.421,.62,-.91], hip: [-.317,.65,.775], lamps: [.714,.474,.825],
    plate: '6259', badge: 'Jetty',
  },
  mpv: {
    size: [4.555,1.770,1.755,2.750], rear: 1.398, radius: .324, tyre: .205, track: .773,
    stations: [
      [-2.2775,.738,.405,.963],[-2.208,.822,.331,1.066],[-1.99,.872,.263,1.074],
      [-1.43,.885,.263,1.068],[-.8,.878,.252,1.022],[.35,.875,.249,1.011],
      [1.0,.878,.251,.996],[1.57,.858,.273,.927],[1.97,.814,.293,.865],
      [2.18,.769,.342,.801],[2.2775,.671,.397,.744],
    ],
    belt: [.993,.829,1.075,-2.166], roof: [1.685,.711,.291,-1.872],
    doors: [.854,-.345,-1.38], hip: [-.382,.745,.174], lamps: [.81,.63,1.13],
    plate: '4736', badge: 'Estuary',
  },
  classic: {
    size: [4.325,1.662,1.593,2.464], rear: 1.228, radius: .322, tyre: .164, track: .714,
    stations: [
      [-2.1625,.607,.382,.674],[-2.074,.711,.311,.781],[-1.89,.777,.287,.855],[-1.59,.795,.279,.892],
      [-1.26,.821,.257,.902],[-.72,.828,.234,.891],[.03,.823,.223,.872],[.72,.822,.247,.869],
      [1.17,.831,.267,.884],[1.66,.807,.26,.881],[1.97,.739,.299,.825],[2.1625,.603,.35,.771],
    ],
    belt: [.864,.747,.855,-1.536], roof: [1.473,.593,.376,-.931],
    doors: [.715,-.343,-1.18], hip: [-.333,.596,.118], lamps: [.715,.589,.764],
    plate: '0274', badge: 'Regent',
  },
} satisfies Record<string, CarSpec>;
export type CarShape = keyof typeof CAR_SPECS;

const GLYPHS: Record<string, string> = {
  K:"101101110101101", L:"100100100100111", A:"010101111101101", B:"110101110101110",
  I:"111010010010111", T:"111010010010010", E:"111100110100111", P:"110101110100100",
  O:"010101101101010", V:"101101101101010", R:"110101110101101", S:"111100111001111",
  U:"101101101101111", Y:"101101010010010", G:"111100101101111", N:"101111111111101",
  "0":"111101101101111","1":"010110010010111","2":"111001111100111",
  "3":"111001111001111","4":"101101111001001","5":"111100111001111",
  "6":"111100111101111","7":"111001010010010","8":"111101111101111","9":"111101111001111",
};

/** Small stamped plates. Keep the high-contrast plate rectangle at the far LOD. */
export function numberPlate(add: Add, y: number, z: number, outward: number, id: string, far: boolean, width = .36, yellow = false): void {
  const height = width * .245;
  add("rubber", box(width + .015,height + .012,.012,[0,y,z]), .6);
  add(yellow ? "metalYellow" : "wallWhite", box(width,height,.005,[0,y,z+outward*.008]), 1.42);
  if (far) return;
  lettering(add,'KL 13 ' + id,y,z+outward*.012,outward,width,'rubber');
}

function badge(add: Add, name: string, y: number, z: number, outward: number, width: number) {
  lettering(add,name.toUpperCase(),y,z,outward,width,'wallGrey');
}

function lettering(add: Add, message: string, y: number, z: number, outward: number, width: number, material: SurfaceName) {
  const dot = width / (message.length * 4 + 2);
  for (const [i, char] of [...message].entries()) {
    const glyph = GLYPHS[char];
    if (!glyph) continue;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3;) {
        if (glyph[row*3+col] === "0") { col++; continue; }
        const start = col++;
        while (col < 3 && glyph[row*3+col] === "1") col++;
        const x = (i*4 + (start+col-1)/2 - (message.length*4-2)/2) * dot * outward;
        add(material, new PlaneGeometry(dot*(col-start),dot*1.27)
          .rotateY(outward === 1 ? 0 : Math.PI).translate(x,y+(2-row)*dot*1.27,z), material==="rubber"?.41:1.74);
      }
    }
  }
}

function fitLamp(shell: BufferGeometry[], lens: Point3[][], outward: number, divisions = 1): Point3[][] {
  const ray = new Ray(new Vector3(),new Vector3(0,0,-outward));
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const hit = new Vector3();
  const lerp = (a: Point3, b: Point3, t: number): Point3 => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,0];
  const subdivide = (row: Point3[]) => [...row.slice(0,-1).flatMap((p,i)=>
    Array.from({length:divisions},(_,j)=>lerp(p,row[i+1],j/divisions))),row.at(-1)!];
  const lattice = lens.length===1 ? lens : Array.from({length:divisions+1},(_,i)=>
    subdivide(lens[0].map((p,j)=>lerp(p,lens[1][j],i/divisions))));
  // Seen from the front a lens may climb onto the bonnet; there it would lie flat and sink in and out of the sheet.
  const foot: number[] = [];
  return lattice.map(row => row.map(([x,y],column): Point3 => {
    for (let attempt=0;attempt<40;attempt++) {
      ray.origin.set(x,y,4*outward);
      let face = -Infinity;
      for (const g of shell) {
        const p=g.getAttribute("position"), index=g.index;
        for (let i=0;i<(index?.count??p.count);i+=3) {
          a.fromBufferAttribute(p,index?.getX(i)??i);
          b.fromBufferAttribute(p,index?.getX(i+1)??i+1);
          c.fromBufferAttribute(p,index?.getX(i+2)??i+2);
          if (ray.intersectTriangle(a,b,c,false,hit)) face=Math.max(face,hit.z*outward);
        }
      }
      if (Number.isFinite(face) && face > (foot[column]??face)-.11) {
        foot[column]??=face;
        return [x,y,(face+.017)*outward];
      }
      if (foot[column]!==undefined) { y-=.006; continue; }
      // The outer tip follows the fall of the fender.
      x*=.98;
      y-=.009;
    }
    return [x,y,shell[0].getAttribute("position").getZ(0)*outward*-1];
  }));
}

function lamp(add: Add, lens: Point3[][], reverse: boolean, rear: boolean, glaze?: Glaze) {
  const outward = rear ? -1 : 1;
  const surface = panels(lens, reverse);
  add("rubber", surface.clone().translate(0,0,-outward*.009), .5);
  add(rear ? "trimRed" : "wallWhite", paint(surface, (_x,y) => rear
    ? [1.9+Math.max(0,y-.7)*2,.56,.43] : 1.35 + Math.sin(y*66)**2*.65));
  if (glaze) glaze(surface.clone().translate(0,0,outward*.003));
}

export function car(add: Add, shape: CarShape, tint: Tint, far = false, glaze = darkGlass(add)): void {
  const spec = CAR_SPECS[shape];
  const {stations,belt,roof,doors,hip,radius,tyre,track} = spec;
  const [length,width,height,base] = spec.size, w = width/2, nose = length/2, tail = -nose;
  const [waist,,front,back] = belt;
  const axles: Axle[] = [-spec.rear,base-spec.rear].map(z => [z,radius,radius+.047]);
  const shell: BufferGeometry[] = [];
  lowerBody((surface,g,colour)=>{
    shell.push(g);
    add(surface,g,colour);
  }, stations, axles, far, tint, [], [back+.11,front-.06]);
  cabin(add, glaze, belt, roof, height, tint, [.963,.545,.508,.148]);
  add("rubber", box(width*.79,.065,length*.77,[0,.229,0]), .57);
  // A shoulder-high interior sill bridges the weather seal to the body at the base of each pane.
  const lower = cabinRing(belt,[.963,.545,.508,.148]);
  const skirt = lower.map(([x,y,z]): Point3 => [x,y-.09,z]);
  add("paint", panels([skirt,lower],true), tint);
  const bumper = (forward: number, y: number, chrome = false) => {
    const z = forward*nose;
    const ring: Point3[][] = [.0,.034,.106,.128].map((h,i) => [
      [-w*.87,y+h,z-forward*.11],[-w*.68,y+h,z+forward*(i===1||i===2?.013:-.021)],
      [0,y+h+.005,z+forward*(i===1||i===2?.027:.001)],
      [w*.68,y+h,z+forward*(i===1||i===2?.013:-.021)],[w*.87,y+h,z-forward*.11],
    ]);
    add(chrome ? "wallGrey" : "paint",panels(ring,forward<0),chrome?1.68:tint);
  };
  const van = shape === 'van', classic = shape === 'classic', mpv = shape === 'mpv';
  const [headY,headX,tailY] = spec.lamps;
  bumper(1,mpv?.427:.345,classic);
  bumper(-1,mpv?.459:.402,classic);
  const grilleY = headY - (van ? .024 : .106);
  const grilleWidth = width * (shape==='sedan' ? .52 : classic ? .43 : .39);
  const grilleHeight = shape==='sedan' ? .19 : classic ? .196 : .136;
  add("rubber", bevelBox(grilleWidth,grilleHeight,.037,[0,grilleY,nose+.012],.018), .68);
  add("rubber", bevelBox(width*(classic?.39:.57),.086,.033,[0,mpv?.523:.452,nose+.017],.014), .49);
  add("wallGrey", box(grilleWidth*.84,.012,.014,[0,grilleY+grilleHeight*.38,nose+.037]), 1.25);
  for (let i=0; i<(far?1:4); i++)
    add("metalDark", box(grilleWidth*.83,.007,.01,[0,grilleY-.045+i*.026,nose+.034]), 1.43);
  add("wallWhite", bevelBox(.045,.034,.009,[0,grilleY+.025,nose+.044],.009),1.4);
  if (!far) badge(add, spec.badge, grilleY-.013, nose+.05, 1, .055);
  numberPlate(add,mpv?.592:.526,nose+.037,1,spec.plate,far);
  numberPlate(add,van?.71:mpv?.787:.645,tail-.014,-1,spec.plate,far);
  for (const s of [-1,1]) {
    for (const [z,r] of axles) roadWheel(add,s*track,z,r,tyre,far,true,far?9:14);
    const mirrorZ = front-(van?.42:.28);
    add("rubber", box(.15,.047,.075,[s*(belt[1]+.038),waist+.085,mirrorZ]),.83);
    add("paint", bevelBox(.158,.093,.143,[s*(belt[1]+.10),waist+.106,mirrorZ],.033),tint);
    add("wallGrey", box(.112,.054,.009,[s*(belt[1]+.101),waist+.103,mirrorZ-.071]),1.33);
    if (classic) {
      const [cx,cy,cz]=fitLamp(shell,[[[s*(headX-.027),headY,nose]]],1)[0][0];
      const round=(rows: [number,number][])=>lathe(rows,far?9:16).rotateX(Math.PI/2).translate(cx,cy,cz);
      add("rubber",round([[0,-.07],[.104,-.07],[.104,.026],[.077,.033]]),.55);
      add("wallGrey",round([[.104,.023],[.097,.04],[.079,.04]]),1.75);
      add("wallWhite",round([[.079,.038],[.068,.051],[0,.054]]),1.43);
    } else {
      const spread = van ? [.108,.108] : [.148,.198];
      const head = [
        [[s*(headX-spread[0]),headY-.069,0],[s*headX,headY-.081,0],[s*(headX+spread[1]),headY+(van?-.067:.012),0]],
        [[s*(headX-spread[0]),headY+.044,0],[s*headX,headY+.059,0],[s*(headX+spread[1]),headY+(van?.054:.12),0]],
      ] satisfies Point3[][];
      lamp(add,fitLamp(shell,head,1,far?1:6),s>0,false,far?undefined:glaze);
      if (!far && (shape==='sedan'||mpv)) {
        const [[fog]]=fitLamp(shell,[[[s*w*.72,headY-.235,0]]],1);
        add("rubber",bevelBox(.184,.108,.035,fog,.02),.59);
        add("wallWhite",box(.052,.038,.02,[fog[0],fog[1],fog[2]+.021]),1.14);
      }
    }
    const lampHeight = van ? .085 : shape==='sedan' ? .068 : classic ? .10 : .105;
    const inner=w*(shape==='sedan'?.56:.65), outer=w*.91;
    const rear = [
      [[s*inner,Math.min(tailY,.94)-lampHeight,0],[s*outer,Math.min(tailY,.95)-lampHeight*.83,0]],
      [[s*inner,Math.min(tailY,.96)+lampHeight*.5,0],[s*outer,Math.min(tailY,.98)+lampHeight*.7,0]],
    ] satisfies Point3[][];
    lamp(add,fitLamp(shell,rear,-1,far?1:6),s<0,true,far?undefined:glaze);
    const markerY = Math.min(tailY,.96)-lampHeight*.45;
    const marker = fitLamp(shell,[[[s*inner,markerY,0],[s*outer,markerY,0]],[[s*inner,markerY+.019,0],[s*outer,markerY+.019,0]]],-1);
    add("wallWhite",panels(marker.map(row=>row.map(([x,y,z]):Point3=>[x,y,z-.012])),s<0),1.15);
    if (mpv) {
      const x=s*.766,z=back+.085;
      add("trimRed",bevelBox(.098,.305,.054,[x,1.11,z],.019),[1.63,.64,.56]);
    }
    if (far) continue;
    for (const [i,z] of doors.entries()) {
      const edge: Point3[] = [0,.36,.7,1].map(k=>{
        const d=z+(i===0?.07:i===2?-.07:0)*k;
        const [,span,sill,top] = profile(stations,d);
        const shoulder=top-.1, bottom=i===2?.65:sill+.023;
        return [s*(span*(.978+.022*k)+.004),bottom+(shoulder-bottom)*k,d];
      });
      for (let n=1;n<edge.length;n++) add("metalDark",bar(edge[n-1],edge[n],.0075),.65);
    }
    for (const z of doors.slice(1).map(z=>z+.14)) {
      const [,span,,top] = profile(stations,z);
      add("metalDark",box(.017,.028,.136,[s*span,top-.124,z]),.8);
      add("paint",box(.02,.013,.126,[s*(span+.008),top-.12,z]),tint);
    }
    add("rubber",bar([s*.14,waist+.026,front+.003],[s*.48,waist+.098,front-.094],.012),.64);
    add("rubber",box(.035,.29,radius*1.7,[s*(track-.113),radius,-spec.rear]),.41);
  }
  if (far) return;
  badge(add,spec.badge,van?.873:.742,tail-.039,-1,.126);
  if (van) for (const x of [-.38,.38]) add("metalDark",box(.019,.023,1.34,[Math.sign(x)*.707,.795,-.158]),.8);
  if (classic) for (const sign of [-1,1]) add("wallGrey",bar([sign*.775,.78,-1.676],[sign*.825,.78,.845],.016),1.42);
  add("rubber",bevelBox(width*.85,.148,.32,[0,waist-.02,front-.098],.043),1.49);
  add("rubber",bevelBox(.195,.16,.38,[0,hip[1]-.035,hip[2]+.14],.026),1.21);
  const wheelRadius=.161;
  add("metalDark",lathe([[wheelRadius,-.014],[wheelRadius+.012,0],[wheelRadius,.013],[wheelRadius-.012,0],[wheelRadius,-.014]],14)
    .rotateX(1.13).translate(hip[0],hip[1]+.345,hip[2]+.425),1.23);
  add("rubber",box(.228,.04,.025,[hip[0],hip[1]+.345,hip[2]+.425]),1.66);
  const rows = [hip[2]-.05,hip[2]-.80];
  for (const z of rows) for (const x of [hip[0],-hip[0]]) {
    add("rubber",bevelBox(.415,.096,.399,[x,hip[1]-.084,z],.028),1.48);
    add("rubber",bevelBox(.408,.464,.10,[x,hip[1]+.119,z-.214],.028).translate(0,0,.1)
      .rotateX(-.13).translate(0,0,-.067),1.42);
    add("rubber",bevelBox(.168,.128,.093,[x,hip[1]+.372,z-.282],.022),1.54);
  }
  add("wallGrey",panels([
    [[-roof[1]*.92,roof[0]-.035,roof[2]-.05],[0,height-.043,roof[2]-.05],[roof[1]*.92,roof[0]-.035,roof[2]-.05]],
    [[-roof[1]*.92,roof[0]-.035,roof[3]+.055],[0,height-.043,roof[3]+.055],[roof[1]*.92,roof[0]-.035,roof[3]+.055]],
  ]),.87);
}
