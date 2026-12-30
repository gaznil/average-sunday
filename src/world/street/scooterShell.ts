import { BufferGeometry, Float32BufferAttribute, TorusGeometry } from "three/webgpu";
import type { SurfaceName } from "../../core/types.ts";
import { bar, box, cylinder, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { AXLE, BOARD, GRIPS, SEAT } from "./scooterSpec.ts";

export type Level = "fine" | "parked" | "far";
export type Add = (surface: SurfaceName, geometry: BufferGeometry, tint?: Tint) => void;
// Millimetres: station, underside, crown, shoulder half-width, shoulder height, lower waist half-width.
type Section = [number, number, number, number, number, number];
export function skin(level: Level, stations: Section[]): BufferGeometry {
  const far = level === "far", vertices: number[] = [], faces: number[] = [];
  const rows = far ? stations.filter((_, i) => !(i % 2) || i === stations.length - 1) : stations;
  let stride = 0;
  for (const [z, bottom, top, w, h, waist] of rows) {
    const a = top - h, b = h - bottom;
    const right = [[0, top], [.56*w, top-.06*a], [.84*w, top-.24*a], [.96*w, h+.4*a],
      [w,h], [.98*w+.02*waist,h-.17*b], [waist,bottom+.14*b], [.88*waist,bottom+.025*b], [0,bottom]];
    const half = far ? [right[0],right[4],right[6],right[8]] : right;
    const ring = [...half, ...half.slice(1,-1).reverse().map(([x,y]) => [-x,y])];
    stride = ring.length;
    const start = vertices.length / 3;
    ring.forEach(([x,y],i) => {
      vertices.push(x,y,z);
      const u = start+i, v = start+(i+1)%stride;
      if (start) faces.push(u-stride,u,v, u-stride,v,v-stride);
    });
  }
  // Separate end caps preserve the panel breaks.
  for (const start of [0, vertices.length/3-stride]) {
    const base = vertices.length/3;
    vertices.push(...vertices.slice(start*3,(start+stride)*3));
    for (let i=1;i<stride-1;i++) faces.push(base,base+i+(start?1:0),base+i+(start?0:1));
  }
  const g = new BufferGeometry();
  g.setAttribute("position",new Float32BufferAttribute(vertices,3));
  g.setIndex(faces);
  g.scale(.001,.001,.001);
  g.computeVertexNormals();
  return g;
}

export function shell(level: Level, body: Add, front: Add) {
  const far = level === "far";
  const form = (rows: Section[]) => skin(level,rows);
  // The side cover rises at the tail and cuts in under the rider's knees.
  body("paint",form([
    [-905,545,634,89,590,77],[-863,493,683,144,607,109],[-798,451,709,181,605,138],
    [-715,420,713,204,598,159],[-615,399,697,217,576,177],[-485,372,666,222,542,184],
    [-360,351,631,215,506,184],[-246,338,590,200,463,179],[-147,330,535,176,419,164],
    [-72,327,453,149,385,138],[-26,326,365,115,345,104]
  ]));
  body("rubber",form([
    [-485,321,436,157,385,113],[-345,264,586,175,392,117],[-237,196,617,167,349,121],
    [-146,177,627,154,341,139],[-73,186,626,137,398,130],[-31,219,610,114,507,116],
    [-12,247,561,89,511,98]
  ]),1.25);
  const seat = SEAT*1000;
  body("rubber",form([
    [-791,707,756,56,733,48],[-766,697,789,112,752,95],[-707,686,810,153,755,139],
    [-622,662,811,171,747,157],[-500,627,798,177,728,163],[-412,602,778,173,708,154],
    [-350,584,seat,166,695,145],[-266,570,759,155,688,137],[-156,567,760,139,693,125],
    [-76,578,764,124,695,111],[-25,592,758,92,696,77],[4,610,742,52,690,44],[14,642,715,15,684,13]
  ]),.72);
  body("paint",form([
    [-353,269,329,147,303,118],[-232,190,308,172,264,135],[-131,162,251,190,227,159],
    [80,162,250,196,226,168],[303,167,252,185,225,162],[367,191,294,181,258,148],[419,255,327,164,292,144]
  ]));
  body("rubber",box(.365,.022,.446,[0,BOARD-.011,.122]),1.4);
  // Vertical stations, nose at -Y before rotation.
  const upright = (rows: Section[]) => form(rows).rotateX(-Math.PI/2);
  body("paint",upright([
    [201,-379,-324,157,-346,144],[256,-441,-329,185,-374,163],[360,-517,-378,202,-433,181],
    [473,-590,-418,215,-477,186],[562,-662,-441,224,-506,191],[646,-673,-447,222,-524,190],
    [738,-643,-438,209,-512,172],[831,-598,-421,187,-483,146],[905,-548,-402,147,-453,101],
    [937,-507,-383,95,-442,73]
  ]));
  body("rubber",upright([
    [248,-389,-288,171,-329,159],[307,-422,-319,185,-366,168],[466,-487,-384,206,-434,179],
    [603,-525,-406,217,-462,188],[757,-516,-398,196,-444,155],[883,-479,-372,150,-423,126],[925,-469,-360,91,-404,81]
  ]),1.45);
  front("paint",form([
    [238,1005,1077,99,1044,82],[278,982,1113,159,1035,123],[329,951,1148,196,1025,151],
    [395,927,1165,200,1024,151],[470,922,1150,180,1039,134],[535,943,1115,137,1041,102],
    [565,974,1081,88,1033,67]
  ]));
  front("paint",form([
    [411,306,394,65,344,58],[472,345,462,85,394,80],[554,377,507,94,431,91],
    [632,392,515,95,439,92],[717,377,496,92,425,87],[799,343,455,84,393,79],
    [857,318,408,70,361,66],[884,319,367,46,341,41],[890,328,348,21,338,18]
  ]));
  body("metalDark",form([[-736,185,301,75,245,61],[-641,166,349,96,244,87],[-399,188,341,74,263,68],[-249,223,305,54,259,49]]).translate(.087,0,0));
  body("rubber",box(.155,.26,.019).rotateX(.38).translate(0,.424,-.859)); 
  if (!far) {
    body("rubber",box(.233,.065,.014).rotateX(-.43).translate(0,.831,.608));
    if (level === "parked") body("wallWhite",box(.225,.056,.006).rotateX(-.43).translate(0,.836,.618));
    // Dark perimeter gasket separates the knee shield from the colour panel.
    for (const s of [-1,1]) {
      body("rubber",tube([[s*.179,.253,.345],[s*.199,.365,.414],[s*.214,.479,.46],
        [s*.223,.566,.491],[s*.221,.648,.509],[s*.207,.739,.495],[s*.186,.831,.473],[s*.147,.902,.445]],.006,18,5));
    }
  }
  if (far) {
    front("wallWhite",box(.236,.109,.047,[0,1.033,.553]),1.4);
    body("trimRed",box(.241,.087,.063,[0,.6,-.91]));
    body("metalDark",bar([-.095,.212,-.31],[-.151,.31,-.853],.095));
    body("wallWhite",box(.195,.098,.012,[0,.448,-.885]));
  } else {
    // Tapered lenses wrap over the edges of the cowl and rear panel.
    front("metalDark",form([[487,941,1125,138,1059,97],[537,945,1117,141,1055,93],[562,960,1100,125,1056,87]]),3);
    front("wallWhite",form([[533,953,1110,134,1053,89],[563,961,1097,120,1050,83],[577,979,1081,92,1042,59],[581,1002,1062,48,1040,32]]),1.5);
    body("rubber",form([[-925,553,646,117,613,87],[-885,531,671,152,616,116],[-825,520,668,166,612,131]]));
    body("trimRed",form([[-943,579,626,68,608,56],[-933,555,648,108,615,86],[-899,545,661,129,616,99],[-862,545,652,139,618,107]]),[1.65,.6,.45]);
    body("rubber",box(.214,.114,.018).rotateX(.38).translate(0,.454,-.875));
    if (level === "parked") body("wallWhite",box(.2,.1,.006).rotateX(.38).translate(0,.46,-.891));
    body("metalDark",tube([[-.09,.213,-.27],[-.137,.218,-.4],[-.154,.267,-.57]],.023,6,7));
    body("metalDark",form([[-879,265,350,41,313,34],[-849,242,367,59,307,53],[-561,201,321,61,274,54],[-445,209,277,35,246,27]]).translate(-.145,0,0));
    body("wallGrey",form([[-844,278,354,15,316,12],[-808,260,358,23,318,19],[-565,223,313,21,275,19],[-519,245,287,14,264,11]]).translate(-.191,0,0),1.35);
    body("wallGrey",tube([[-.17,.659,-.55],[-.174,.722,-.717],[-.134,.824,-.829],[0,.838,-.854],
      [.134,.824,-.829],[.174,.722,-.717],[.17,.659,-.55]],.018,24,7),1.9);
    body("metalDark",bar([.12,.223,-.107],level === "parked" ? [.243,-.022,-.184] : [.16,.18,-.359],.022));
    front("rubber",cylinder(.08,.075,.108,14,[0,.877,.441]));
  }
  for (const s of [-1,1]) {
    if (!far) {
      body("metalYellow",form([[-919,580,634,17,615,14],[-875,562,653,28,617,23],[-823,568,641,28,621,22]]).translate(.139*s,0,0),[1.8,.78,.32]);
      // Swept turn signals follow the apron as it narrows towards the bar.
      const lens = form([[615,-653,-611,12,-637,6],[683,-655,-603,34,-628,26],[745,-631,-571,38,-607,31],[810,-594,-546,24,-572,18],[838,-574,-551,6,-564,4]]);
      body("wallWhite",lens.rotateX(-Math.PI/2).translate(s*.143,0,.025),.85);
      body("metalYellow",tube([[s*.138,.653,.679],[s*.143,.708,.669],[s*.143,.768,.643]],.012,6,6),[2,.78,.24]);
      front("wallGrey",tube([[s*.073,.37,.593],[s*.073,.516,.554]],.021,1,10),1.7);
      front("metalDark",tube([[s*.18,1.025,.315],[s*.226,1.02,.304],[s*.325,.994,.216]],.006,7,6),3);
      front("rubber",box(.056,.056,.061).rotateY(.54*s).translate(.195*s,1.026,.232));
    }
    const rod = (a: Point3,b: Point3,r: number) => far ? bar(a,b,2*r) : tube([a,b],r,1,10);
    front("metalDark",rod([s*.073,AXLE.frontRadius,AXLE.front],[s*.073,.585,.536],.019),2);
    const [,y,z] = GRIPS[0];
    front("rubber",rod([s*.148,y+.012,z+.115],[s*.331,y-.005,z-.032],.018));
    front("metalDark",rod([s*.155,1.06,.334],[s*.278,1.25,.352],.006));
    if (level !== "fine") front("rubber",far ? box(.132,.078,.033,[s*.313,1.254,.336]) :
      form([[319,1211,1298,66,1254,56],[333,1207,1302,72,1254,60],[351,1218,1294,61,1254,52],[363,1244,1270,26,1256,22]]).translate(s*.313,0,0));
  }
}

export function wheel(level: Level, add: Add, radius: number) {
  const far = level === "far", n = far ? 12 : level === "fine" ? 32 : 20;
  add("rubber",far ? cylinder(radius,radius,.09,n,[0,-.045,0]).rotateZ(Math.PI/2) :
    new TorusGeometry(radius-.045,.045,10,n).rotateY(Math.PI/2),.58);
  add("metalDark",cylinder(far ? radius*.58 : .059,far ? radius*.58 : .059,.103,n,[0,-.0515,0]).rotateZ(Math.PI/2),2);
  if (!far) {
    add("metalDark",new TorusGeometry(radius-.09,.012,6,n).rotateY(Math.PI/2),3);
    for(let i=0;i<5;i++) add("metalDark",box(.038,radius-.123,.025,[0,(radius-.05)/2,0]).rotateX(i*Math.PI*.4),2.3);
  }
}
