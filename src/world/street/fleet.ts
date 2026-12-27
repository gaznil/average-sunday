import { Group } from "three/webgpu";
import type { Matrix4 } from "three/webgpu";
import type { Collider, Context, Part } from "../../core/types.ts";
import { Batch, bar, bevelBox, box, contact, lathe, matrix, quad, random } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { autoStand, bus, carrier, cars, scooterRows } from "./placements.ts";
import type { Placement } from "./placements.ts";
import { cabin, darkGlass, line, lowerBody, panels, roadWheel } from "./car.ts";
import type { Add } from "./car.ts";
import { skin } from "./scooterShell.ts";

const BUS_BLUE: Tint = [.042,.227,.68];
const BUS_PINK: Tint = [.81,.041,.243];
const CREAM: Tint = [1.27,1.21,1.09];
const YELLOW: Tint = [1.23,.72,.123];

function destination(add: Add) {
  // Small block lettering on the painted destination board, cut from single quads.
  const letters = [
    ["1001","1010","1100","1010","1001"],["0110","1001","1111","1001","1001"],
    ["1001","1101","1011","1001","1001"],["1001","1101","1011","1001","1001"],
    ["1001","1001","1001","1001","0110"],["1110","1001","1110","1010","1001"],
  ];
  const size = .041;
  for (const [i, letter] of letters.entries()) for (const [j, row] of letter.entries()) {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === "0") continue;
      const left = -.592 + (i * 5 + x) * size, bottom = 2.708 + (4 - j) * size;
      add("wallWhite", quad([left,bottom,4.928],[left+size,bottom,4.928],
        [left+size,bottom+size,4.928],[left,bottom+size,4.928]), [1.36,1.2,.93]);
    }
  }
}

/** 10.5 m private town bus, coachbuilt around square steel window bays. */
export function privateBus(add: Add, far = false, glaze = darkGlass(add), blue: Tint = BUS_BLUE) {
  for (const z of [-3.1,3.2]) for (const x of [-1.061,1.061]) {
    roadWheel(add,x,z,.488,.335,far);
    add("rubber", box(.42,.538,.046,[x,.52,z-.54]), .68);
  }
  lowerBody(add, [
    [-5.235,1.038,.57,1.61],[-5.182,1.163,.503,1.633],[-4.93,1.229,.454,1.641],
    [-3.93,1.245,.417,1.642],[-2.4,1.241,.435,1.645],[-.66,1.25,.436,1.654],
    [1.32,1.244,.438,1.657],[3.95,1.245,.426,1.659],[4.93,1.217,.488,1.665],
    [5.176,1.105,.546,1.668],[5.235,.973,.617,1.665],
  ], [[-3.1,.488,.565],[3.2,.488,.565]], far, blue, [
    {y:1.427,width:.101,tint:CREAM},{y:1.292,width:.069,tint:BUS_PINK},
    {y:1.155,width:.063,tint:CREAM},
  ]);
  add("paint", skin(far ? "far" : "parked", [
    [-5210,2523,2762,1051,2661,1015],[-5140,2517,2927,1163,2710,1136],
    [-4960,2527,3045,1223,2768,1186],[-4480,2540,3088,1235,2780,1218],
    [-2990,2544,3098,1238,2785,1223],[-1020,2540,3100,1238,2787,1224],
    [1020,2543,3099,1237,2786,1224],[3130,2547,3095,1237,2785,1223],
    [4220,2549,3080,1228,2760,1214],[4620,2553,3004,1205,2726,1187],
    [4870,2559,2877,1159,2680,1124],[4932,2590,2783,1040,2700,1015],
  ]), blue);

  add("metalDark", box(2.35,.051,9.48,[0,1.143,-.128]), 1.46);
  const pillars = [-4.97,-3.86,-2.81,-1.76,-.71,.34,1.39,2.44,3.51,4.5];
  for (const s of [-1,1]) {
    const rail = (y: number, w: number, tint: Tint) => add("paint", bar([s*1.238,y,-4.972],[s*1.238,y,4.583],w), tint);
    rail(1.655,.074,blue);
    rail(2.562,.092,blue);
    rail(2.655,.061,CREAM);
    for (const z of pillars) {
      const width = z === 3.51 && s === 1 ? .118 : .074;
      add("paint", bar([s*1.239,1.617,z],[s*1.214,2.607,z],width), blue);
    }
    for (const y of [1.876,2.109]) {
      add("metalDark", box(.027,.036,s === 1 ? 8.475 : 8.902,[s*1.213,y,s === 1 ? -.745 : -.523]), 2.16);
    }
    const post: Point3[] = [[s*1.198,1.646,4.6],[s*1.177,2.012,4.585],[s*1.124,2.583,4.5]];
    add("paint", line(post,.103,far), blue);
    add("paint", bar([s*1.171,1.621,-4.971],[s*1.135,2.601,-5.074],.151), blue);
    for (const z of [-4.39,-3.32,-2.26,-1.21,-.17,.89,1.94,2.96]) {
      add("rubber", box(.757,.094,.408,[s*.688,1.476,z]), 1.48);
      add("rubber", box(.769,.431,.086,[s*.688,1.71,z-.21]), [1.52,1.32,1.23]);
    }
    if (far) continue;
    // Thin trim at the hinges and uneven short scuffs along the pressed luggage panels.
    for (const z of [-4.272,-1.922,.022,1.916,4.286]) {
      add("metalDark", box(.011,.302,.017,[s*1.237,1.339,z]), 1.34);
      add("metalDark", box(.017,.02,.101,[s*1.242,1.385,z+.207]), 2.18);
    }
    for (let i=0;i<18;i++) {
      const z = -4.8+i*.43 + .13*Math.sin(i*13.3);
      if (Math.abs(z+3.1)<.61 || Math.abs(z-3.2)<.61) continue;
      const y = .59 + .45*Math.sin(i*8.12)**2, d = .03+.11*Math.sin(i*10.6)**2;
      add("paint", box(.004,.007,d,[s*1.232,y,z]), [.121,.076,.048]);
    }
  }
  // Kerb-side folding entrance with tread plate and contrasting grab rail.
  const door = (x: number, y: number, z: number): Point3 => [x,y,z];
  const entrance = [
    [door(1.248,1.662,4.46),door(1.248,2.526,4.42)],
    [door(1.248,1.662,3.59),door(1.248,2.526,3.59)],
  ];
  glaze(panels(entrance));
  for (const z of [3.58,4.022,4.465]) add("metalDark", bar([1.258,.613,z],[1.248,2.556,z],.048), 1.26);
  add("metalDark", box(.162,.061,.887,[1.167,.605,4.036]), 1.09);
  add("metalYellow", bar([1.147,.846,3.722],[1.147,2.334,3.722],.034), 1.1);
  add("rubber", bevelBox(.46,.407,.129,[-.732,1.825,4.157],.042), 1.19);
  add("metalDark", lathe([[.197,-.019],[.211,0],[.197,.02],[.178,0],[.197,-.019]],far ? 9 : 16)
    .rotateX(1.66).translate(-.738,1.973,4.676), 1.18);

  const sill: Point3[] = [[-1.209,1.644,4.638],[-1.072,1.653,4.904],[-.772,1.659,5.111],
    [-.387,1.661,5.19],[0,1.664,5.224],[.387,1.661,5.19],[.772,1.659,5.111],[1.072,1.653,4.904],[1.209,1.644,4.638]];
  const header: Point3[] = sill.map(([x,y,z]) => [x*.941,2.561+(y-1.64)*.72,z-.315]);
  const midpoint: Point3[] = sill.map(([x,y,z],i) => [(x+header[i][0])*.5,(y+header[i][1])*.5,(z+header[i][2])*.5+.024]);
  glaze(panels(far ? [sill,header] : [sill,midpoint,header],true));
  add("rubber", bevelBox(2.178,.143,.392,[0,1.632,4.885],.045), 1.2);
  add("rubber", line(sill,.052,far), .92);
  add("rubber", line(header,.061,far), .98);
  add("paint", bar([0,1.648,5.226],[0,2.594,4.914],.034), blue);
  add("metalDark", bevelBox(1.609,.347,.09,[0,2.797,4.879],.03), .69);
  if (!far) destination(add);
  else add("wallWhite", box(1.134,.125,.013,[0,2.802,4.926]), .79);
  add("paint", bevelBox(2.039,.243,.168,[0,1.423,5.088],.065), CREAM);
  add("paint", bevelBox(1.926,.066,.123,[0,1.293,5.136],.024), BUS_PINK);
  add("metalDark", bevelBox(1.129,.185,.074,[0,.913,5.192],.024), .64);
  for (const y of [.865,.914,.963]) add("wallGrey", box(.984,.014,.022,[0,y,5.232]), .91);
  add("metalDark", bevelBox(2.338,.172,.195,[0,.637,5.14],.072), .98);
  add("metalDark", bevelBox(2.324,.167,.189,[0,.59,-5.152],.068), .91);
  add("wallWhite", box(.43,.126,.016,[0,.647,5.247]), 1.18);
  add("wallWhite", box(.43,.121,.016,[0,.825,-5.245]), .87);
  glaze(panels([
    [[-.925,1.777,-5.201],[-.884,2.456,-5.161]],
    [[.925,1.777,-5.201],[.884,2.456,-5.161]],
  ], true));
  add("paint", box(2.026,.135,.092,[0,1.692,-5.138]), blue);
  for (const s of [-1,1]) {
    add("paint", bar([s*1.049,1.594,-5.169],[s*.985,2.589,-5.168],.22), blue);
    add("wallWhite", bevelBox(.276,.155,.067,[s*.869,.97,5.17],.025), 1.66);
    add("metalYellow", box(.172,.059,.033,[s*.969,.823,5.124]), [1.55,.97,.46]);
    add("trimRed", bevelBox(.142,.212,.037,[s*.956,1.027,-5.208],.018), [2.1,.78,.61]);
    add("metalDark", line([[s*1.115,2.419,4.648],[s*1.391,2.412,4.736],[s*1.467,2.191,4.933]],.041,far), 1.15);
    add("rubber", bevelBox(.16,.293,.104,[s*1.465,2.158,4.949],.026), .84);
    add("wallGrey", box(.114,.241,.017,[s*1.465,2.154,4.89]), .86);
    if (!far) add("rubber", bar([s*.241,1.685,5.226],[s*.446,2.089,4.982],.026), .59);
  }
  add("paint", bevelBox(.883,.083,.659,[0,3.109,-.385],.024), CREAM);
  add("paint", bevelBox(.815,.06,.596,[0,3.153,-.389],.017), blue);
  for (const x of [.616,.958]) {
    add("metalDark", line([[x,.795,-5.272],[x,2.711,-5.262],[x,2.984,-4.982],[x,3.086,-4.798]],.031,far), 2.4);
  }
  for (let y=.952;y<2.72;y+=far?.4:.24) add("metalDark",bar([.617,y,-5.269],[.956,y,-5.269],.029),2.4);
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
  ], [axles[1]], far, YELLOW);
  cabin(add,glaze,[1.081,.715,1.818,.303],[1.748,.632,1.434,.37],1.845,YELLOW,[.933,.805,.77,.13]);
  add("rubber", bevelBox(1.284,.154,.238,[0,1.051,1.648],.037), 1.1);
  add("metalDark", lathe([[.157,-.019],[.169,.003],[.154,.014],[.137,0],[.157,-.019]],far?9:13)
    .rotateX(1.35).translate(-.352,1.135,1.396), 1.22);
  for (const s of [-1,1]) {
    add("rubber", bevelBox(.371,.318,.107,[s*.357,1.176,.53],.042), 1.49);
    add("wallWhite", bevelBox(.235,.135,.085,[s*.512,.797,1.864],.022), 1.52);
    add("metalYellow", box(.088,.111,.016,[s*.646,.795,1.848]), [1.32,.96,.29]);
    add("metalDark", bar([s*.641,1.211,1.612],[s*.809,1.373,1.648],.026), 1.38);
    add("rubber", bevelBox(.107,.214,.11,[s*.808,1.429,1.674],.024), .96);
    add("wallGrey", box(.076,.152,.015,[s*.812,1.424,1.61]), .95);
    add("trimRed", box(.149,.076,.037,[s*.567,.56,-1.884]), [2.1,.75,.55]);
    if (!far) {
      add("rubber", line([[s*.735,.532,.59],[s*.748,.758,.52],[s*.733,1.05,.516]],.013,false), .58);
      add("rubber", line([[s*.734,.602,1.538],[s*.742,.867,1.577],[s*.721,1.069,1.665]],.013,false), .58);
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




