import { Group } from "three/webgpu";
import type { BufferGeometry } from "three/webgpu";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { contact, Batch, bar, bevelBox, box, instances, lathe, matrix, paint, prepare, random } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { autorickshaw, scooters } from "./placements.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { AXLE } from "./scooterSpec.ts";
import { shell, skin, wheel as scooterWheel } from "./scooterShell.ts";

import { darkGlass, line, lowerBody, panels, roadWheel } from "./car.ts";
import type { Add } from "./car.ts";

/** Parked scooters and the shadow/traffic version share the ride's sections. */
export function scooterParts(lite = false): Map<SurfaceName, BufferGeometry> {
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
  return new Map([...parts].map(([name, list]) => [name, mergeGeometries(list)]));
}

/** Black and yellow three-wheeler. The axles are 2 m apart and the hood is 1.7 m high. */
export function autoBody(add: Add, far = false, glaze = darkGlass(add)): void {
  const black: Tint = [.035,.029,.023], yellow: Tint = [1.36,.71,.044];
  const canvas: Tint = [.79,.72,.64];
  const front = 1.084, rear = -.916;
  roadWheel(add, 0, front, .231, .108, far);
  for (const x of [-.574,.574]) roadWheel(add, x, rear, .231, .117, far);

  lowerBody(add, [
    [-1.305,.51,.34,.73],[-1.284,.59,.32,.82],[-1.18,.632,.30,.835],
    [-.96,.65,.27,.826],[-.66,.64,.26,.813],[-.387,.593,.25,.766],
    [-.32,.552,.25,.704],[-.27,.52,.25,.585],
  ], [[rear,.231,.283]], far, black);
  add("rubber", bevelBox(1.17,.104,1.12,[0,.304,.21],.034), .85);
  add("metalDark", box(.96,.037,.575,[0,.363,.031]), .85);
  add("metalDark", bevelBox(.97,.152,.182,[0,.38,-1.22],.032), 1.25);
  add("wallGrey", box(.244,.099,.012,[0,.427,-1.31]), 1.15);
  for (const x of [-.468,.468]) {
    add("rubber", bevelBox(.177,.159,.06,[x,.606,-1.282],.028), .71);
    add("trimRed", bevelBox(.145,.093,.042,[x,.579,-1.304],.018), [2,.7,.54]);
    add("metalYellow", box(.128,.039,.013,[x,.649,-1.314]), [1.3,1,.6]);
  }
  for (let i = 0; i < (far ? 3 : 6); i++) add("rubber", box(.418,.014,.017,[0,.636+i*.027,-1.308]), .43);

  const level = far ? "far" : "parked";
  // The pressed front shield uses horizontal cross-sections turned upright.
  const apron = skin(level, [
    [345,-845,-619,342,-696,298],[423,-939,-702,391,-766,329],
    [539,-1022,-701,445,-796,383],[672,-1064,-691,494,-811,430],
    [759,-1042,-696,519,-814,471],[873,-954,-700,543,-800,495],
    [958,-841,-681,540,-747,510],[977,-794,-663,522,-717,496],
  ]).rotateX(-Math.PI / 2);
  add("paint", paint(apron, (_x,y) => y > .685 ? [1,.96,.89] : [.03,.055,.3]), yellow);
  add("paint", skin(level, [
    [814,391,466,64,421,45],[899,419,500,105,458,88],[1020,425,514,127,468,106],
    [1131,406,493,128,440,103],[1231,343,425,113,381,91],[1300,304,365,83,337,70],
    [1315,311,347,58,330,50],
  ]), black);
  for (const x of [-.077,.077]) add("metalDark", line([[x,.251,front],[x,.53,.977]],.042,far), 2.25);

  // Curvature is across the vehicle as well as from sill to the sloped header.
  const bottom: Point3[] = [[-.544,.95,.727],[-.46,.967,.794],[-.26,.971,.827],[0,.974,.836],[.26,.971,.827],[.46,.967,.794],[.544,.95,.727]];
  const top: Point3[] = [[-.477,1.504,.495],[-.41,1.554,.543],[-.24,1.568,.578],[0,1.571,.588],[.24,1.568,.578],[.41,1.554,.543],[.477,1.504,.495]];
  const mid = bottom.map(([x,y,z],i): Point3 => [(x+top[i][0])*.502,(y+top[i][1])*.5,(z+top[i][2])*.5+.02]);
  glaze(panels(far ? [bottom,top] : [bottom,mid,top], true));
  for (const edge of [bottom, top]) {
    const rim = far ? [edge[0],edge[3],edge[6]] : edge;
    for (let i = 1; i < rim.length; i++) add("rubber", bar(rim[i-1],rim[i],.032), .75);
  }
  for (const s of [-1,1]) {
    const post: Point3[] = [[s*.543,.948,.728],[s*.519,1.232,.637],[s*.477,1.516,.506]];
    add("paint", line(post,.047,far), yellow);
    add("rubber", line(post.map(([x,y,z]) => [x-s*.023,y,z+.007]),.025,far), .58);
    const arm: Point3[] = [[s*.52,.967,.72],[s*.609,1.063,.735],[s*.623,1.191,.719]];
    add("metalDark", line(arm,.021,far), 1.14);
    add("rubber", bevelBox(.112,.148,.047,[s*.63,1.217,.723],.024), 1.2);
    add("wallGrey", bevelBox(.09,.12,.012,[s*.63,1.217,.695],.008), 1.28);
    add("rubber", box(.143,.076,.06,[s*.407,.79,.902]), .7);
    add("metalYellow", bevelBox(.122,.061,.065,[s*.407,.79,.929],.011), [1.7,.84,.26]);
  }
  const lamp = (r: number,d: number) => lathe([[0,0],[r,0],[r*.93,d*.55],[r*.6,d],[0,d]],far ? 9 : 18)
    .rotateX(Math.PI / 2).translate(0,.824,1.018);
  add("rubber", lamp(.116,.034), .7);
  add("wallGrey", lamp(.104,.055), 2.6);
  add("wallWhite", lamp(.089,.064), 1.55);
  add("rubber", bar([-.024,.976,.853],[.211,1.261,.733],.014), .52);
  add("rubber", bar([.153,1.192,.765],[.277,1.338,.687],.018), .49);

  // Stretched hood with a rounded brow and shallow low points between the steel bows.
  const hood = skin(level, [
    [-1292,1482,1542,479,1512,469],[-1241,1468,1631,573,1548,559],
    [-1143,1465,1681,624,1559,617],[-935,1458,1684,631,1561,622],
    [-714,1454,1697,626,1560,622],[-483,1450,1691,625,1551,615],
    [-239,1444,1700,614,1559,612],[-27,1452,1689,598,1548,595],
    [167,1467,1684,567,1541,560],[365,1492,1655,534,1545,523],
    [508,1510,1610,489,1546,475],[580,1552,1587,244,1562,229],
  ]);
  add("rubber", paint(hood,(x,y,z) => .96 + .12*Math.sin(z*25+x*8)*Math.sin(z*10-y*4)), canvas);
  const backLow: Point3[] = [[-.57,.809,-1.272],[-.389,.819,-1.309],[.389,.819,-1.309],[.57,.809,-1.272]];
  const backTop: Point3[] = [[-.588,1.49,-1.183],[-.39,1.552,-1.249],[.39,1.552,-1.249],[.588,1.49,-1.183]];
  const rearRow = (y: number) => backLow.map(([x,b,z],i): Point3 => [x+(backTop[i][0]-x)*y,b+(backTop[i][1]-b)*y,z+(backTop[i][2]-z)*y]);
  const rearPanel = [backLow,rearRow(.45),rearRow(.825),backTop];
  add("rubber", panels(rearPanel, false, (r,c) => r !== 1 || c !== 1), canvas);
  glaze(panels(rearPanel, false, (r,c) => r === 1 && c === 1));
  for (const s of [-1,1]) {
    const side = [
      [[s*.572,.82,-1.277],[s*.629,1.445,-1.166],[s*.622,1.514,-1.165]],
      [[s*.64,.822,-.95],[s*.626,1.419,-.95],[s*.631,1.527,-.935]],
      [[s*.639,.81,-.708],[s*.622,1.414,-.726],[s*.628,1.529,-.714]],
      [[s*.61,.77,-.57],[s*.616,1.408,-.605],[s*.625,1.53,-.592]],
    ] satisfies Point3[][];
    add("rubber", panels(side,s>0), canvas);
    add("paint", line([[s*.563,.787,-1.275],[s*.621,.798,-1.143],[s*.627,.793,-.916],[s*.623,.774,-.61],[s*.592,.728,-.362]],.045,far), yellow);
    add("metalDark", bar([s*.615,.326,-.364],[s*.524,.335,.707],.052), 1.35);
    add("metalDark", bar([s*.581,.354,-.304],[s*.583,1.465,-.381],.033), .95);
    add("rubber", line([[s*.626,1.445,-.641],[s*.619,1.454,-.431],[s*.603,1.454,-.132],[s*.575,1.467,.13],[s*.548,1.491,.339]], .078, far), 1.04);
    if (!far) {
      add("wallGrey", line([[s*.626,1.469,-.657],[s*.621,1.47,-.432],[s*.608,1.472,-.132],[s*.58,1.484,.13],[s*.549,1.513,.348]],.009,false), .61);
      for (const [x,z] of [[.617,-.492],[.591,.035],[.554,.277]]) {
        add("rubber", box(.086,.015,.038,[s*x,1.495,z]), .62);
        add("rubber", box(.016,.089,.038,[s*(x+.029),1.452,z]), .55);
      }
      const hem = side.map(([p]) => [p[0] + s*.01,p[1]+.02,p[2]] as Point3);
      add("rubber", line(hem,.017,false), 1.4);
    }
    add("metalDark", bar([s*.43,.837,-.572],[s*.49,1.08,-.692],.023), 1.5);
  }
  if (!far) for (const z of [-.923,-.23,.319]) {
    const w = z < 0 ? .614 : .53, y = z < 0 ? 1.689 : 1.662;
    add("rubber", line([[-w,1.548,z],[-w*.82,y-.033,z],[-w*.45,y-.005,z],[0,y+.006,z],
      [w*.45,y-.005,z],[w*.82,y-.033,z],[w,1.548,z]],.011,false),1.24);
  }
  add("rubber", bevelBox(1.084,.102,.43,[0,.664,-.904],.042), [1.26,.82,.56]);
  add("rubber", bevelBox(1.044,.341,.115,[0,.863,-1.083],.044), [1.1,.74,.51]);
  add("metalDark", box(.962,.263,.33,[0,.482,-.9]), 1.02);
  add("rubber", bevelBox(.429,.089,.34,[0,.673,.108],.031), 1.21);
  add("rubber", bevelBox(.447,.159,.083,[0,.738,-.056],.026), 1.15);
  add("metalDark", bar([0,.371,.639],[0,.959,.508],.044), 1.24);
  add("metalDark", line([[-.275,.953,.417],[0,.977,.534],[.275,.953,.417]],.031,far), 1.54);
  add("rubber", bevelBox(.118,.104,.104,[-.312,1.038,.615],.012), .84);
  add("trimRed", box(.074,.027,.012,[-.312,1.063,.554]), 2.8);
  if (!far) {
    add("wallWhite", box(.095,.037,.011,[-.312,1.017,.553]), .48);
    for (const x of [-.376,-.283,-.19,.19,.283,.376]) {
      add("rubber", box(.011,.014,.65,[x,.383,.145]), .55);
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



