import { Group } from "three/webgpu";
import type { BufferGeometry } from "three/webgpu";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { contact, Batch, bar, bevelBox, box, cylinder, instances, lathe, matrix, paint, prepare, random, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { autorickshaw, scooters } from "./placements.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { AXLE } from "./scooterSpec.ts";
import { shell, skin, wheel as scooterWheel } from "./scooterShell.ts";

import { darkGlass, line, lowerBody, numberPlate, panels, roadWheel } from "./car.ts";
import type { Add } from "./car.ts";

/** Parked scooters and the shadow/traffic version share the ride's sections. */
export function scooterParts(lite = false, plate = false): Map<SurfaceName, BufferGeometry> {
  const level = lite ? "far" : "parked";
  const parts = new Map<SurfaceName, BufferGeometry[]>();
  const add: Add = (name, g, tint = 1) => {
    // Bake the light trim into one instanced surface.
    if (name === "wallGrey") {
      name = "wallWhite";
      tint = Number(tint) * .46;
    } else if (name === "metalYellow") {
      name = "wallWhite";
      tint = [1.5,.37,.016];
    }
    const list = parts.get(name) ?? [];
    list.push(prepare(g, tint));
    parts.set(name, list);
  };
  shell(level, add, add);
  for (const [z,r] of [[AXLE.front,AXLE.frontRadius],[AXLE.rear,AXLE.rearRadius]]) {
    scooterWheel(level, (name,g,tint) => add(name,g.translate(0,r,z),tint),r);
  }
  if (plate) numberPlate(add,.536,-.922,-1,"5831",lite,.205);
  return new Map([...parts].map(([name, list]) => [name, mergeGeometries(list)]));
}

/** Black and yellow three-wheeler. The axles are 2 m apart and the hood is 1.7 m high. */
export function autoBody(add: Add, far = false, glaze = darkGlass(add)): void {
  const black: Tint = [.032, .027, .022], yellow: Tint = [1.38, .72, .042];
  const canvas: Tint = [.84, .78, .70], seamTint: Tint = [1.62, 1.50, 1.34];
  const chrome: Tint = [.74, .78, .82];
  const front = 1.084, rear = -.916;
  // 24-segment smooth tyres with 4 lug nuts near; lightweight 10-segment wheels far.
  roadWheel(add, 0, front, .231, .110, far, false, far ? 10 : 24, far ? 0 : 4);
  for (const x of [-.574, .574]) roadWheel(add, x, rear, .231, .120, far, false, far ? 10 : 24, far ? 0 : 4);

  // Rounded black lower rear body with swept rear wheel arches.
  lowerBody(add, [
    [-1.305, .51, .34, .73], [-1.284, .59, .32, .82], [-1.18, .632, .30, .835],
    [-.96, .65, .27, .826], [-.66, .64, .26, .813], [-.387, .593, .25, .766],
    [-.32, .552, .25, .704], [-.27, .52, .25, .585],
  ], [[rear, .231, .283]], far, black);
  // Floorboard, recessed dark wheelhouse liners, rear bumper, plate & combination tail lamps.
  add("rubber", far ? box(1.16, .10, 1.10, [0, .304, .21]) : bevelBox(1.17, .104, 1.12, [0, .304, .21], .032), .82);
  add("metalDark", box(.96, .037, .575, [0, .363, .031]), .85);
  add("metalDark", far ? box(.97, .14, .17, [0, .38, -1.22]) : bevelBox(.97, .152, .182, [0, .38, -1.22], .032), 1.25);
  numberPlate(add,.427,-1.315,-1,"7908",far,.245,true);
  for (const x of [-.468, .468]) {
    add("rubber", box(.175, .155, .056, [x, .606, -1.282]), .62);
    add("trimRed", box(.145, .086, .036, [x, .579, -1.302]), [2.1, .70, .54]);
    add("metalYellow", box(.128, .042, .016, [x, .648, -1.312]), [1.55, .95, .35]);
    if (!far) {
      // Dark rear wheelhouse inner liner + rubber mudflap + bumper corner guard.
      add("rubber", box(.024, .30, .46, [Math.sign(x) * .45, .40, rear]), .36);
      add("rubber", box(.17, .20, .022, [Math.sign(x) * .57, .24, rear - .28]), .48);
      add("rubber", box(.085, .145, .07, [Math.sign(x) * .47, .38, -1.27]), .46);
    }
  }
  // Rear engine-bay cooling louvres & classic red/white reflective bumper strip.
  for (let i = 0; i < (far ? 3 : 6); i++) add("rubber", box(.418, .014, .017, [0, .636 + i * .027, -1.308]), .43);
  if (!far) {
    add("trimRed", box(.16, .032, .012, [-.22, .385, -1.312]), [2.2, .5, .4]);
    add("trimRed", box(.16, .032, .012, [.22, .385, -1.312]), [2.2, .5, .4]);
    add("wallWhite", box(.10, .032, .012, [-.35, .385, -1.312]), 1.35);
    add("wallWhite", box(.10, .032, .012, [.35, .385, -1.312]), 1.35);
  }

  const level = far ? "far" : "parked";
  // Pressed rounded front nose apron: glossy black below y=0.685, Kerala auto yellow above.
  const apron = skin(level, [
    [345, -845, -619, 342, -696, 298], [423, -939, -702, 391, -766, 329],
    [539, -1022, -701, 445, -796, 383], [676, -1062, -692, 496, -812, 434],
    [694, -1060, -693, 502, -813, 442], [775, -1036, -697, 524, -812, 476],
    [873, -954, -700, 543, -800, 495], [958, -841, -681, 540, -747, 510],
    [977, -794, -663, 522, -717, 496],
  ]).rotateX(-Math.PI / 2);
  add("paint", paint(apron, (_x, y) => y > .685 ? [1, .97, .90] : [.025, .042, .24]), yellow);
  // Crisp curved chrome/rubber beading along the yellow-to-black apron split + front plate & guard bar.
  if (!far) {
    add("paint", tube([
      [-.495, .685, .83], [-.41, .685, .96], [-.22, .685, 1.045], [0, .685, 1.068],
      [.22, .685, 1.045], [.41, .685, .96], [.495, .685, .83],
    ], .009, 10, 4), chrome);
    add("metalDark", tube([
      [-.41, .47, .92], [-.28, .47, 1.07], [0, .47, 1.11], [.28, .47, 1.07], [.41, .47, .92],
    ], .014, 8, 5), 2.1);
    numberPlate(add,.575,1.067,1,"7908",false,.21,true);
  }
  // Rounded black front mudguard over front wheel + trailing-link front fork & shock spring.
  add("paint", skin(level, [
    [814, 391, 466, 64, 421, 45], [899, 419, 500, 105, 458, 88], [1020, 425, 514, 127, 468, 106],
    [1131, 406, 493, 128, 440, 103], [1231, 343, 425, 113, 381, 91], [1300, 304, 365, 83, 337, 70],
    [1315, 311, 347, 58, 330, 50],
  ]), black);
  for (const x of [-.077, .077]) add("metalDark", line([[x, .24, front], [x, .52, .975]], .036, far), 2.15);
  if (!far) {
    add("paint", tube([[0, .512, .96], [0, .518, 1.06], [0, .475, 1.18], [0, .385, 1.28]], .012, 6, 4), yellow);
    add("metalDark", bar([-.077, .24, front], [-.077, .26, .98], .032), 1.8);
    add("metalDark", cylinder(.024, .024, .16, 8).rotateX(-.22).translate(.077, .27, 1.03), 2.4);
  }

  // Curved windscreen, rubber gasket, yellow A-pillars, sun-strip, wiper, mirrors, indicators & round lamp.
  const bottom: Point3[] = [
    [-.544, .95, .727], [-.46, .967, .794], [-.26, .971, .827], [0, .974, .836],
    [.26, .971, .827], [.46, .967, .794], [.544, .95, .727],
  ];
  const top: Point3[] = [
    [-.477, 1.504, .495], [-.41, 1.554, .543], [-.24, 1.568, .578], [0, 1.571, .588],
    [.24, 1.568, .578], [.41, 1.554, .543], [.477, 1.504, .495],
  ];
  const mid = bottom.map(([x, y, z], i): Point3 => [(x + top[i][0]) * .502, (y + top[i][1]) * .5, (z + top[i][2]) * .5 + .02]);
  glaze(panels(far ? [bottom, top] : [bottom, mid, top], true));
  for (const edge of [bottom, top]) {
    const rim = far ? [edge[0], edge[3], edge[6]] : edge;
    for (let i = 1; i < rim.length; i++) add("rubber", bar(rim[i - 1], rim[i], .032), .68);
  }
  if (!far) {
    // Tinted upper sun-visor band + small interior rear-view mirror on top header.
    const visorLow = top.map(([x, y, z], i): Point3 => [
      x + (bottom[i][0] - x) * .14, y - .072, z + (bottom[i][2] - z) * .14 + .004,
    ]);
    add("paint", panels([visorLow, top.map(([x, y, z]): Point3 => [x, y, z + .004])], true), [.03, .08, .06]);
    add("rubber", box(.145, .048, .024, [0, 1.495, .565]), .55);
  }
  for (const s of [-1, 1]) {
    const post: Point3[] = [[s * .543, .948, .728], [s * .519, 1.232, .637], [s * .477, 1.516, .506]];
    add("paint", line(post, .048, far), yellow);
    if (!far) add("rubber", line(post.map(([x, y, z]): Point3 => [x - s * .023, y, z + .007]), .024, false), .55);
    const arm: Point3[] = [[s * .52, .967, .72], [s * .609, 1.063, .735], [s * .623, 1.191, .719]];
    add("metalDark", line(arm, .020, far), 1.25);
    add("rubber", far ? box(.11, .145, .045, [s * .63, 1.217, .723]) : bevelBox(.112, .148, .047, [s * .63, 1.217, .723], .022), .92);
    add("wallGrey", box(.088, .118, .012, [s * .63, 1.217, .695]), 1.32);
    add("rubber", box(.143, .076, .058, [s * .407, .79, .902]), .62);
    add("metalYellow", box(.122, .058, .052, [s * .407, .79, .932]), [1.72, .85, .22]);
  }
  // Prominent central round headlamp with black bucket, chrome bezel ring & bright glass lens.
  const lampSegs = far ? 9 : 18;
  const lamp = (rows: [number, number][]) => lathe(rows, lampSegs).rotateX(Math.PI / 2).translate(0, .824, 1.018);
  add("rubber", lamp([[0, 0], [.118, 0], [.110, .036], [.095, .044]]), .55);
  add("paint", lamp([[.088, .028], [.106, .028], [.103, .058], [.086, .058]]), chrome);
  add("wallWhite", lamp([[0, .064], [.074, .058], [.089, .040]]), 1.72);
  // Articulated windscreen wiper (pivot boot + metal arm + rubber blade).
  if (!far) add("rubber", cylinder(.016, .016, .024, 8).rotateX(1.2).translate(-.026, .975, .845), .48);
  add("metalDark", bar([-.024, .978, .853], [.195, 1.245, .742], .013), 1.15);
  add("rubber", bar([.125, 1.165, .778], [.275, 1.345, .685], .018), .42);

  // Folded canvas hood with rounded brow, bow ridges, raised stitched seams & rear plastic window.
  const hood = skin(level, [
    [-1292, 1482, 1542, 479, 1512, 469], [-1241, 1468, 1631, 573, 1548, 559],
    [-1143, 1465, 1681, 624, 1559, 617], [-935, 1458, 1684, 631, 1561, 622],
    [-714, 1454, 1697, 626, 1560, 622], [-483, 1450, 1691, 625, 1551, 615],
    [-239, 1444, 1700, 614, 1559, 612], [-27, 1452, 1689, 598, 1548, 595],
    [167, 1467, 1684, 567, 1541, 560], [365, 1492, 1655, 534, 1545, 523],
    [508, 1510, 1610, 489, 1546, 475], [580, 1552, 1587, 244, 1562, 229],
  ]);
  add("rubber", paint(hood, (x, y, z) => .92 + .18 * Math.sin(z * 23 + x * 6) * Math.sin(z * 11 - y * 4)), canvas);

  // Rear canvas curtain panel with clear plastic rear window & stitched rubber border.
  const backLow: Point3[] = [[-.57, .809, -1.272], [-.389, .819, -1.309], [.389, .819, -1.309], [.57, .809, -1.272]];
  const backTop: Point3[] = [[-.588, 1.49, -1.183], [-.39, 1.552, -1.249], [.39, 1.552, -1.249], [.588, 1.49, -1.183]];
  const rearRow = (y: number) => backLow.map(([x, b, z], i): Point3 => [x + (backTop[i][0] - x) * y, b + (backTop[i][1] - b) * y, z + (backTop[i][2] - z) * y]);
  const rearPanel = [backLow, rearRow(.45), rearRow(.825), backTop];
  add("rubber", panels(rearPanel, false, (r, c) => r !== 1 || c !== 1), canvas);
  glaze(panels(rearPanel, false, (r, c) => r === 1 && c === 1));
  if (!far) {
    // Stitched border seam framing the rear plastic window.
    const w0 = rearPanel[1][1], w1 = rearPanel[1][2], w2 = rearPanel[2][2], w3 = rearPanel[2][1];
    for (const [a, b] of [[w0, w1], [w1, w2], [w2, w3], [w3, w0]] as const) {
      add("rubber", bar([a[0], a[1], a[2] - .008], [b[0], b[1], b[2] - .008], .018), seamTint);
    }
  }

  for (const s of [-1, 1]) {
    // Folded side rear-quarter canvas flaps with stitched hem, waist rail & structural frame tubes.
    const side = [
      [[s * .572, .82, -1.277], [s * .629, 1.445, -1.166], [s * .622, 1.514, -1.165]],
      [[s * .64, .822, -.95], [s * .626, 1.419, -.95], [s * .631, 1.527, -.935]],
      [[s * .639, .81, -.708], [s * .622, 1.414, -.726], [s * .628, 1.529, -.714]],
      [[s * .61, .77, -.57], [s * .616, 1.408, -.605], [s * .625, 1.53, -.592]],
    ] satisfies Point3[][];
    add("rubber", panels(side, s > 0), canvas);
    add("paint", line([[s * .563, .787, -1.275], [s * .621, .798, -1.143], [s * .627, .793, -.916], [s * .623, .774, -.61], [s * .592, .728, -.362]], .046, far), yellow);
    add("metalDark", bar([s * .615, .326, -.364], [s * .524, .335, .707], .052), 1.35);
    add("metalDark", bar([s * .581, .354, -.304], [s * .583, 1.465, -.381], .033), .95);
    // Rolled-up monsoon side tarpaulin curtains tied along both roof eaves with straps & buckles!
    const rollPts: Point3[] = [
      [s * .626, 1.448, -.65], [s * .619, 1.454, -.41], [s * .603, 1.456, -.13],
      [s * .575, 1.468, .13], [s * .546, 1.494, .36],
    ];
    add("rubber", far ? bar(rollPts[0], rollPts[4], .084) : tube(rollPts, .044, 10, 6), 1.12);
    if (!far) {
      // Canvas roll fold seam + 4 dark buckle straps securing each tarpaulin roll.
      add("rubber", tube(rollPts.map(([x, y, z]): Point3 => [x + s * .02, y + .022, z]), .008, 8, 4), seamTint);
      for (const [x, y, z] of [[.622, 1.452, -.52], [.611, 1.456, -.25], [.588, 1.464, .02], [.558, 1.486, .27]]) {
        add("rubber", box(.098, .016, .032, [s * x, y + .044, z]), .42);
        add("rubber", box(.016, .096, .032, [s * (x + .042), y, z]), .42);
      }
      // Stitched longitudinal roof-edge piping welt, quarter-flap bottom hem & fold crease.
      add("rubber", tube([
        [s * .58, 1.54, -1.16], [s * .625, 1.56, -.78], [s * .615, 1.56, -.24], [s * .56, 1.55, .24], [s * .48, 1.54, .48],
      ], .009, 8, 4), seamTint);
      add("rubber", tube(side.map(([p]): Point3 => [p[0] + s * .01, p[1] + .02, p[2]]), .011, 6, 4), seamTint);
      add("rubber", bar([s * .628, .85, -.95], [s * .625, 1.41, -.86], .012), seamTint);
    }
    add("metalDark", bar([s * .43, .837, -.572], [s * .49, 1.08, -.692], .024), 1.5);
  }
  // Raised transverse canvas roof bow seams + inner steel bow tubes.
  if (!far) {
    for (const [z, w, y] of [[-.923, .616, 1.692], [-.23, .608, 1.698], [.319, .534, 1.664]] as const) {
      const bow: Point3[] = [
        [-w, 1.552, z], [-w * .78, y - .028, z], [-w * .42, y - .004, z], [0, y + .008, z],
        [w * .42, y - .004, z], [w * .78, y - .028, z], [w, 1.552, z],
      ];
      add("rubber", tube(bow, .009, 8, 4), seamTint);
      add("metalDark", bar([-w * .88, 1.53, z], [w * .88, 1.53, z], .022), 1.55);
    }
  }

  // Interior: pleated rear passenger bench, driver seat, partition rail, handlebar, floor mat & fare meter!
  add("rubber", far ? box(1.08, .10, .43, [0, .664, -.904]) : bevelBox(1.084, .106, .435, [0, .664, -.904], .042), [1.34, .84, .54]);
  add("rubber", far ? box(1.04, .34, .11, [0, .863, -1.083]) : bevelBox(1.044, .35, .118, [0, .865, -1.083], .044), [1.18, .76, .50]);
  add("metalDark", box(.962, .263, .33, [0, .482, -.9]), 1.02);
  add("rubber", far ? box(.43, .09, .34, [0, .673, .108]) : bevelBox(.432, .094, .342, [0, .673, .108], .030), 1.24);
  add("rubber", far ? box(.44, .16, .08, [0, .738, -.056]) : bevelBox(.447, .17, .084, [0, .745, -.056], .026), 1.18);
  // Tubular steel partition frame behind driver with passenger grab bar.
  if (!far) {
    for (const px of [-.24, .24]) add("metalDark", bar([px, .38, -.09], [px, 1.02, -.09], .022), 1.55);
    add("metalDark", bar([-.34, 1.02, -.09], [.34, 1.02, -.09], .024), 1.65);
    // Vertical stitching pleats on the passenger bench backrest.
    for (const bx of [-.28, 0, .28]) add("rubber", box(.014, .31, .016, [bx, .865, -1.02]), .62);
  }
  // Steering column, handlebar, rubber grips, speedo pod & brake lever.
  add("metalDark", bar([0, .371, .639], [0, .959, .508], .044), 1.24);
  add("metalDark", line([[-.275, .953, .417], [0, .977, .534], [.275, .953, .417]], .030, far), 1.54);
  if (!far) {
    add("rubber", box(.11, .058, .085, [0, .992, .535]), .62);
    for (const s of [-1, 1]) {
      add("rubber", bar([s * .17, .962, .462], [s * .275, .953, .417], .038), .45);
    }
    add("metalDark", bar([-.22, .942, .455], [-.27, .938, .475], .010), 2.4);
  }
  // Kerb-side Kerala fare meter with glowing red display & iconic upright red "FOR HIRE" flag!
  add("rubber", far ? box(.115, .10, .10, [.325, 1.032, .612]) : bevelBox(.118, .104, .104, [.325, 1.032, .612], .012), .80);
  add("trimRed", box(.076, .028, .014, [.325, 1.055, .556]), 2.8);
  if (!far) {
    add("metalDark", bar([.325, .96, .63], [.325, 1.01, .615], .018), 1.4);
    add("wallWhite", box(.092, .036, .012, [.325, 1.010, .555]), .62);
    // Upright chrome rod + bright red "FOR HIRE" flag arm on top of the meter.
    add("metalDark", bar([.362, 1.08, .612], [.362, 1.195, .612], .010), 2.4);
    add("trimRed", box(.058, .042, .010, [.385, 1.175, .612]), [2.4, .45, .35]);
    for (const x of [-.376, -.283, -.19, .19, .283, .376]) {
      add("rubber", box(.011, .014, .65, [x, .383, .145]), .52);
    }
  }
}
export function createVehicles(ctx: Context): Part {
  const rand = random(61);
  const object = new Group();
  const colliders: Collider[] = [];

  const batch = new Batch();
  batch.add("contact", contact(2, 3.3), 1, matrix([autorickshaw.x, autorickshaw.y ?? 0, autorickshaw.z], autorickshaw.yaw));
  for (const s of scooters) batch.add("contact", contact(0.95, 2.3), 1, matrix([s.x, s.y ?? 0, s.z], s.yaw));
  // Tight and dark where each tyre meets the ground.
  for (const s of scooters) for (const z of [AXLE.rear, AXLE.front]) batch.add("contact", contact(0.3, 0.55, [0, 0.002, z]), 1, matrix([s.x, s.y ?? 0, s.z], s.yaw));
  batch.build(ctx.look, object);
  colliders.push({ center: [autorickshaw.x, 0.85, autorickshaw.z], half: [0.65, 0.85, 1.32], yaw: autorickshaw.yaw });

  const places = scooters.map((s) => {
    const yaw = s.yaw + rand(-0.12, 0.12);
    const x = s.x + rand(-0.05, 0.05), z = s.z + rand(-0.05, 0.05);
    colliders.push({ center: [x, 0.7, z], half: [0.25, 0.55, 0.9], yaw });
    // Leaning on the side stand.
    return matrix([x, s.y ?? 0, z], yaw, 0, rand(0.07, 0.13), 1);
  });
  // Dark grey, black, white, maroon, black, dull blue, dark grey.
  const paints: Tint[] = [0.13, 0.025, 1.1, [0.3, 0.025, 0.04], 0.03, [0.07, 0.14, 0.3], 0.16];
  for (const [name, g] of scooterParts()) {
    object.add(instances(g, ctx.look.surface(name), places, name === "paint" ? paints : undefined));
  }
  return { object, colliders };
}




export const BIKE_BASE = 1.236;

/** Lightweight 100 cc commuter. Shallow tank, long bench, drum hubs and twin rear shocks. */
export function motorcycle(add: Add, far = false, wheels = true): void {
  const rear=-.619, front=rear+BIKE_BASE, radius=.309;
  const paintTint: Tint=[.26,.032,.042];
  const mould=(w:number,h:number,d:number,at:Point3,bevel:number)=>far?box(w,h,d,at):bevelBox(w,h,d,at,bevel);
  if(wheels) for(const z of [front,rear]) motorcycleWheel(add,z,radius,far);
  const tank=skin(far?"far":"parked",[
    [-186,564,713,93,685,83],[-97,565,763,135,701,107],[34,572,815,151,732,124],
    [186,600,839,147,762,116],[317,644,804,108,754,80],[365,679,756,72,725,60],
  ]);
  add("paint",tank,paintTint);
  add("rubber",mould(.235,.097,.652,[0,.729,-.437],.043),1.44);
  add("paint",mould(.24,.117,.436,[0,.636,-.577],.028),paintTint);
  add("metalDark",mould(.258,.251,.23,[0,.433,.122],.031),1.25);
  for(const side of [-1,1]){
    add("metalDark",bar([side*.111,.396,rear],[side*.11,.402,.012],.041),1.26);
    add("wallGrey",bar([side*.101,.31,front],[side*.105,.836,.398],.043),1.28);
    add("wallGrey",bar([side*.14,.345,-.587],[side*.116,.662,-.411],.043),1.19);
    if(!far) {
      for(let i=0;i<5;i++) add("wallGrey",box(.232,.008,.155,[0,.43+i*.023,.122]),.91);
      add("paint",bar([side*.123,.776,.04],[side*.103,.74,.281],.011),[1.24,1.15,.78]);
    }
  }
  add("wallGrey",bar([.166,.327,.235],[.178,.298,-.8],.064),1.58);
  add("rubber",bar([-.36,1.035,.375],[.36,1.035,.375],.035),.82);
  add("rubber",mould(.238,.172,.139,[0,.918,.493],.021),.82);
  add("wallWhite",mould(.181,.107,.024,[0,.92,.569],.012),1.54);
  add("metalYellow",box(.058,.049,.031,[-.171,.879,.516]),[1.42,.96,.34]);
  add("metalYellow",box(.058,.049,.031,[.171,.879,.516]),[1.42,.96,.34]);
  add("trimRed",mould(.151,.055,.039,[0,.646,-.903],.011),[2,.58,.55]);
  for(const z of [front,rear]) add("paint",mould(.107,.048,.358,[0,.634,z],.018),paintTint);
  add("rubber",box(.142,.129,.042,[0,.506,-.979]),.73);
  numberPlate(add,.542,-1.0,-1,"2496",far,.154);
}

export function motorcycleWheel(add: Add, z: number, radius: number, far: boolean): void {
  roadWheel(add,0,z,radius,.084,far,true,far?9:14);
  if (far) return;
  // Recessed black drum, thin silver spokes and a dark industrial tyre shoulder.
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    add("wallGrey",box(.008,.123,.007,[.039,.106,0]).rotateX(angle).translate(0,radius,z),1.36);
    add("wallGrey",box(.008,.123,.007,[-.039,.106,0]).rotateX(angle).translate(0,radius,z),1.36);
  }
}
