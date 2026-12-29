// The scooter seen from its own seat: every part that the rider has half a metre in front of the eyes. Nose towards +Z, wheels on y = 0.
import { fitted } from '../../core/device.ts'
import { BufferGeometry, CanvasTexture, CircleGeometry, PlaneGeometry, Quaternion, SRGBColorSpace, TorusGeometry, Vector3 } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { SurfaceName } from "../../core/types.ts";
import { box, cylinder, lathe, move, paint, prepare, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { shell, wheel } from "./scooterShell.ts";
import { AXLE, DIAL, GRIPS } from "./scooterSpec.ts";

/** Turns a flat thing towards the rider, who looks along +Z and has +X on the left. */
export const LEAN_BACK = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), DIAL.tilt).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI));

type Painted = Map<SurfaceName, BufferGeometry[]>;
export interface FineScooter {
  /** By surface, for the shared vehicle paint. */
  body: Map<SurfaceName, BufferGeometry>;
  front: Map<SurfaceName, BufferGeometry>;
  wheel: Map<SurfaceName, BufferGeometry>;
  /** Bright metal: levers, mirrors, rings, exhaust. */
  chrome: { body: BufferGeometry; front: BufferGeometry; wheel: BufferGeometry };
  /** Printed things, all from one picture. */
  print: { body: BufferGeometry; front: BufferGeometry };
  needle: BufferGeometry;
  /** The two mirror glasses, bulging a little. */
  mirrors: BufferGeometry;
}

export function fineScooter(): FineScooter {
  const lists = { body: new Map() as Painted, front: new Map() as Painted, wheel: new Map() as Painted };
  const metal = { body: [] as BufferGeometry[], front: [] as BufferGeometry[], wheel: [] as BufferGeometry[] };
  const glasses: BufferGeometry[] = [];
  let half: keyof typeof lists = "body";
  const add = (name: SurfaceName, g: BufferGeometry, tint: Tint = 1) => {
    const list = lists[half].get(name) ?? [];
    list.push(prepare(g, tint));
    lists[half].set(name, list);
  };
  const shine = (g: BufferGeometry, tint: Tint = 1) => void metal[half].push(prepare(g, tint));
  shell("fine", add, (...args) => {
    half = "front";
    add(...args);
    half = "body";
  });
  // Double seam, pleats in the mat and a recessed join under each side cover.
  for (const s of [-1, 1]) {
    for (const offset of [0,.005]) {
      const seam: Point3[] = [[.151*s,.642,-.27],[.166*s,.695,-.35],[.173*s,.728,-.412],
        [.177*s,.746,-.5],[.171*s,.756,-.622],[.153*s,.754,-.707],[.112*s,.751,-.766]];
      add("wallGrey",tube(seam,.0016,20,4).translate(0,offset,0),.8);
    }
    add("rubber",tube([[.143*s,.345,-.072],[.169*s,.35,-.147],[.184*s,.36,-.246],
      [.191*s,.381,-.36],[.191*s,.399,-.485],[.176*s,.418,-.615]],.004,14,5));
    for (let i=0;i<8;i++) add("rubber",box(.135,.003,.009).rotateY(s*.12).translate(s*.098,.269,-.04+i*.041),2.2);
    shine(cylinder(.011,.012,.013,10).rotateZ(-s*Math.PI/2).translate(s*.21,.547,-.626),.55);
  }
  shine(tube([[.132,.275,-.605],[.15,.473,-.531]],.016,1,8));
  for (let i=0;i<6;i++) add("metalDark",new TorusGeometry(.028,.005,4,10).rotateX(1.2).translate(.135,.307+i*.021,-.594+i*.008),2.5);
  shine(cylinder(.025,.024,.022,14).rotateX(-Math.PI/2).translate(-.145,.309,-.875),.45);
  add("rubber",cylinder(.018,.018,.003,14).rotateX(-Math.PI/2).translate(-.145,.309,-.896));
  add("metalDark",box(.236,.112,.04).rotateX(-.12).translate(0,.664,.395),1.7);
  add("rubber",box(.082,.014,.016,[0,.703,.37]));
  shine(cylinder(.016,.016,.022,12).rotateX(-Math.PI/2).translate(-.087,.802,.401));
  add("trimRed",box(.019,.049,.006,[-.087,.78,.373]));
  half = "front";
  const place = (g: BufferGeometry) => g.applyQuaternion(LEAN_BACK).translate(...DIAL.at.toArray());
  shine(place(new TorusGeometry(DIAL.radius+.005,.0065,6,32)));
  add("rubber",place(cylinder(.089,.092,.067,28).rotateX(Math.PI/2).translate(0,0,-.068)),.76);
  for (const [x,y,z] of GRIPS) {
    const s = Math.sign(x);
    for (const d of [-.055,-.047,.047,.055]) {
      shine(move(new TorusGeometry(.018,.0018,4,12),[x+s*d,y-d*.095,z-d*.6],s*2.11),.52);
    }
    add(s>0?"metalYellow":"trimRed",box(.021,.014,.012).rotateY(s*.54).translate(s*.18,1.036,.203),1.5);
    add("wallWhite",box(.022,.007,.009).rotateY(s*.54).translate(s*.18,1.017,.203));
    const turn = (g: BufferGeometry) => move(g,[s*.313,1.258,.336],s*.16,.12,s*.26);
    const lens = lathe([[.05,0],[.034,.003],[.017,.005],[0,.006]],22);
    glasses.push(prepare(turn(lens.scale(1.46,1,.85).rotateX(-Math.PI/2))));
    const back = lathe([[.05,-.002],[.054,0],[.053,.01],[.04,.026],[0,.036]],22);
    add("rubber",turn(back.scale(1.46,1,.85).rotateX(Math.PI/2)),.82);
  }
  // Reflector facets and two shallow flutes inside the headlight surround.
  for (const s of [-1,1]) {
    shine(tube([[s*.125,1.058,.554],[s*.091,1.085,.574],[0,1.096,.565]],.004,8,5));
    for (const y of [1.009,1.027]) {
      add("wallGrey",tube([[0,y,.581],[s*.055,y,.58],[s*.105,y+.011,.571]],.0025,6,4),1.65);
    }
  }
  half = "wheel";
  const radius = AXLE.frontRadius;
  wheel("fine",add,radius);
  for (let k=0;k<24;k++) for (const s of [-1,1]) {
    const tread = box(.032,.003,.012).rotateY(s*.6).rotateZ(-s*.4).translate(s*.017,radius-.005,0);
    add("rubber",tread.rotateX((k+s*.2)*Math.PI/12),.96);
  }
  shine(cylinder(.015,.015,.159,12,[0,-.0795,0]).rotateZ(Math.PI/2));
  for (const s of [-1,1]) shine(new TorusGeometry(radius-.091,.005,4,28).rotateY(Math.PI/2).translate(s*.018,0,0),.7);

  const join = (lists: Painted) => new Map([...lists].map(([name, list]) => [name, mergeGeometries(list)]));
  // The dial takes the left square of the picture, the plate the strip on the right.
  const dial = place(new CircleGeometry(DIAL.radius, 40)), plate = new PlaneGeometry(0.2, 0.1).rotateY(Math.PI).rotateX(.38).translate(0, .46, -.891);
  const window = (g: BufferGeometry, u0: number, v0: number, u1: number, v1: number) => {
    const at = g.getAttribute("uv");
    for (let i = 0; i < at.count; i++) at.setXY(i, u0 + at.getX(i) * (u1 - u0), v0 + at.getY(i) * (v1 - v0));
    return prepare(g);
  };
  const registration = new PlaneGeometry(.225,.056).rotateX(-.43).translate(0,.836,.618);
  const needle = mergeGeometries([prepare(box(0.0028, DIAL.radius * 0.94, 0.0012, [0, DIAL.radius * 0.31, 0.003])), prepare(cylinder(0.0075, 0.0065, 0.005, 16).rotateX(Math.PI / 2))]);
  return {
    body: join(lists.body), front: join(lists.front), wheel: join(lists.wheel),
    chrome: { body: mergeGeometries(metal.body), front: mergeGeometries(metal.front), wheel: mergeGeometries(metal.wheel) },
    print: { body: mergeGeometries([window(plate,.5,.75,1,1),window(registration,.5,.75,1,1)]), front: window(dial, 0, 0, 0.5, 1) },
    mirrors: mergeGeometries(glasses),
    needle: paint(needle, [1, 0.12, 0.04]),
  };
}

/** The dial goes from 0 to 100 km/h over 260 degrees. Radians for the needle, 0 pointing up. */
export const swing = (kmh: number) => (130 - (Math.min(104, Math.max(0, kmh)) / 100) * 260) * (Math.PI / 180);

/** Dial on the left, number plate top right. Drawn here so that no real maker or owner is copied. */
export function scooterPrint(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#0b0c0e";
  g.fillRect(0, 0, 1024, 512);
  g.save();
  g.translate(256, 256);
  const face = g.createRadialGradient(0, 0, 40, 0, 0, 256);
  face.addColorStop(0, "#1b1d21");
  face.addColorStop(1, "#08090a");
  g.fillStyle = face;
  g.beginPath(); g.arc(0, 0, 256, 0, 7); g.fill();
  g.textAlign = "center"; g.textBaseline = "middle";
  for (let v = 0; v <= 100; v += 5) {
    const a = -swing(v), long = v % 20 === 0;
    g.save(); g.rotate(a);
    g.fillStyle = v >= 80 ? "#ff5a3c" : "#f4efe2";
    g.fillRect(long ? -5 : -2.5, -238, long ? 10 : 5, long ? 40 : v % 10 ? 18 : 28);
    g.restore();
    if (long) {
      g.fillStyle = v >= 80 ? "#ff5a3c" : "#f4efe2";
      g.font = "700 50px system-ui";
      g.fillText(String(v), Math.sin(a) * 158, -Math.cos(a) * 158);
    }
  }
  g.fillStyle = "#b9b3a5"; g.font = "600 27px system-ui"; g.fillText("km/h", 0, 62);
  g.fillStyle = "#ffb02e"; g.font = "700 22px system-ui"; g.fillText("AVERAGE SUNDAY", 0, 178);
  // The glass sits deep in its ring: the rim throws a shadow from above, and the glass shows a sliver of sky.
  const rim = g.createRadialGradient(0, 26, 168, 0, 14, 268);
  rim.addColorStop(0, "rgba(0,0,0,0)"); rim.addColorStop(1, "rgba(0,0,0,.88)");
  g.fillStyle = rim; g.beginPath(); g.arc(0, 0, 256, 0, 7); g.fill();
  const sky = g.createLinearGradient(-150, -210, -40, -20);
  sky.addColorStop(0, "rgba(190,205,225,.30)"); sky.addColorStop(1, "rgba(190,205,225,0)");
  g.fillStyle = sky; g.beginPath(); g.ellipse(-62, -120, 150, 84, -0.5, 0, 7); g.fill();
  // Fuel: always enough for a Sunday.
  g.strokeStyle = "#6f6a60"; g.lineWidth = 7;
  g.beginPath(); g.arc(0, 0, 100, Math.PI * 0.32, Math.PI * 0.68); g.stroke();
  g.strokeStyle = "#7fd06a"; g.beginPath(); g.arc(0, 0, 100, Math.PI * 0.4, Math.PI * 0.68); g.stroke();
  g.restore();
  g.fillStyle = "#e9e7df"; g.fillRect(512, 0, 512, 128);
  g.strokeStyle = "#15151a"; g.lineWidth = 7; g.strokeRect(520, 8, 496, 112);
  g.fillStyle = "#15151a"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 72px system-ui";
  g.fillText("KL 13 SUNDAY", 768, 68, 460);
  const made = new CanvasTexture(fitted(canvas));
  made.colorSpace = SRGBColorSpace;
  made.anisotropy = 8;
  return made;
}
