// The scooter seen from its own seat: every part that the rider has half a metre in front of the eyes. Nose towards +Z, wheels on y = 0.
import { BufferGeometry, CanvasTexture, CircleGeometry, PlaneGeometry, Quaternion, SRGBColorSpace, TorusGeometry, Vector3 } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { SurfaceName } from "../../core/types.ts";
import { bevelBox, box, cylinder, lathe, move, paint, prepare, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { apronShield, pod } from "./vehicles.ts";

export const AXLE = { front: 0.65, rear: -0.63, y: 0.215 };
/** Middle of the dial, and how far it leans back towards the rider. */
export const DIAL = { at: new Vector3(0, 1.124, 0.318), tilt: 0.75, radius: 0.076 };
/** Where the hands close, left first. */
export const GRIPS: [Point3, Point3] = [[0.3, 1.03, 0.225], [-0.3, 1.03, 0.225]];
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

const RED: Tint = [1.6, 0.7, 0.7];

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
  const round = (profile: [number, number][], y: number, w: number, h: number, sides = 30) => pod(profile, y, w, h, sides);

  // ---- Body.
  add("paint", round([[-0.95, 0], [-0.93, 0.3], [-0.84, 0.62], [-0.7, 0.84], [-0.52, 0.97], [-0.34, 1], [-0.18, 0.9], [-0.08, 0.66], [-0.02, 0.36], [0, 0]], 0.57, 0.215, 0.195));
  // A crease along each side panel, and the dark skirt under it.
  for (const x of [-1, 1]) {
    shine(tube([[x * 0.2, 0.6, -0.2], [x * 0.219, 0.62, -0.42], [x * 0.192, 0.65, -0.68], [x * 0.12, 0.67, -0.86]], 0.0055, 18, 6));
    for (let k = 0; k < 4; k++) add("rubber", move(bevelBox(0.012, 0.012, 0.1, [0, 0, 0], 0.004), [x * 0.207, 0.5 - k * 0.022, -0.3], x * -0.06), 0.6);
  }
  add("metalDark", round([[-0.62, 0], [-0.54, 0.8], [-0.25, 1], [-0.1, 0.75], [-0.04, 0]], 0.33, 0.135, 0.115));
  // Flat footboard with its rubber ribs.
  add("rubber", bevelBox(0.39, 0.032, 0.47, [0, 0.29, 0.12], 0.012), 1.3);
  for (let k = 0; k < 9; k++) add("rubber", bevelBox(0.3, 0.008, 0.016, [0, 0.309, -0.06 + k * 0.042], 0.003), 2);
  add("paint", round([[-0.14, 0], [-0.1, 0.9], [0.1, 1], [0.36, 0.85], [0.42, 0]], 0.235, 0.185, 0.055));
  apronShield(add);
  // The side of the apron towards the knees: grey, with a glove box and the ignition.
  add("metalDark", bevelBox(0.26, 0.16, 0.025, [0, 0.68, 0.44], 0.012), 1.5);
  add("rubber", bevelBox(0.09, 0.02, 0.016, [0, 0.72, 0.425], 0.006), 1.4);
  shine(cylinder(0.017, 0.017, 0.014, 18).rotateX(-Math.PI / 2).translate(-0.1, 0.83, 0.415));
  shine(bevelBox(0.006, 0.026, 0.024, [-0.1, 0.83, 0.392], 0.002));
  add("trimRed", move(bevelBox(0.022, 0.05, 0.004, [0, 0, 0], 0.002), [-0.1, 0.79, 0.385], 0.3), RED);
  // Seat in two steps with a piped edge.
  add("rubber", round([[-0.8, 0], [-0.78, 0.55], [-0.68, 0.86], [-0.5, 0.96], [-0.36, 0.97], [-0.2, 0.92], [-0.06, 0.74], [0.02, 0.4], [0.04, 0]], 0.775, 0.162, 0.062), 0.62);
  add("rubber", round([[-0.78, 0], [-0.75, 0.7], [-0.62, 0.95], [-0.46, 0.9], [-0.4, 0]], 0.808, 0.145, 0.052), 0.7);
  for (const x of [-1, 1]) add("rubber", tube([[x * 0.07, 0.775, 0.02], [x * 0.145, 0.782, -0.18], [x * 0.162, 0.785, -0.42], [x * 0.12, 0.79, -0.7]], 0.006, 16, 6), 2.6);
  shine(tube([[-0.165, 0.74, -0.6], [-0.165, 0.8, -0.76], [-0.13, 0.815, -0.94], [0, 0.818, -0.97], [0.13, 0.815, -0.94], [0.165, 0.8, -0.76], [0.165, 0.74, -0.6]], 0.012, 34, 8));
  // Tail: wide red lamp, two amber ones, mudflap, plate holder.
  add("trimRed", bevelBox(0.2, 0.062, 0.05, [0, 0.635, -0.925], 0.02), RED);
  shine(bevelBox(0.222, 0.078, 0.03, [0, 0.635, -0.912], 0.012), 0.6);
  for (const x of [-1, 1]) add("metalYellow", bevelBox(0.062, 0.044, 0.05, [x * 0.142, 0.63, -0.893], 0.016), [1.5, 0.85, 0.3]);
  add("rubber", move(bevelBox(0.2, 0.3, 0.012, [0, 0, 0], 0.004), [0, 0.4, -0.88], 0, 0.25), 0.9);
  // Exhaust with a bright heat shield.
  add("metalDark", tube([[-0.1, 0.2, -0.1], [-0.17, 0.2, -0.3], [-0.2, 0.25, -0.5], [-0.2, 0.3, -0.9]], 0.032, 20, 12), 1.1);
  add("metalDark", tube([[-0.2, 0.25, -0.5], [-0.2, 0.3, -0.9]], 0.05, 6, 16), 0.9);
  shine(tube([[-0.217, 0.262, -0.54], [-0.217, 0.292, -0.8]], 0.043, 6, 14));
  shine(cylinder(0.024, 0.024, 0.03, 14).rotateX(-Math.PI / 2).translate(-0.2, 0.301, -0.9), 0.5);
  // Rear shock and the folded stand.
  shine(tube([[0.14, 0.3, -0.62], [0.13, 0.52, -0.55]], 0.012, 4, 8));
  for (let k = 0; k < 7; k++) add("trimRed", move(new TorusGeometry(0.025, 0.006, 6, 12), [0.139 - k * 0.0014, 0.33 + k * 0.026, -0.61 + k * 0.0082], 0, Math.PI / 2 - 0.3), RED);
  add("metalDark", tube([[0.12, 0.24, -0.08], [0.15, 0.2, -0.24], [0.17, 0.19, -0.4]], 0.012, 6, 7));

  // ---- Front: turns with the bar.
  half = "front";
  add("paint", new TorusGeometry(0.255, 0.052, 12, 30, 2.15).rotateZ((Math.PI - 2.15) / 2).scale(1, 1, 1.5).rotateY(-Math.PI / 2).translate(0, AXLE.y, AXLE.front));
  for (const x of [-0.078, 0.078]) {
    shine(tube([[x, 0.215, 0.65], [x, 0.52, 0.565]], 0.014, 4, 10));
    add("metalDark", tube([[x, 0.46, 0.58], [x, 0.92, 0.455]], 0.021, 4, 10), 1.6);
  }
  // Cowl: painted shell in front, black inside with the dial on top.
  add("paint", round([[0.255, 0], [0.265, 0.6], [0.32, 0.9], [0.4, 1], [0.49, 0.86], [0.545, 0.5], [0.565, 0]], 1.005, 0.19, 0.092));
  add("rubber", move(round([[-0.085, 0], [-0.08, 0.86], [-0.03, 1], [0.04, 1], [0.085, 0.8], [0.095, 0]], 0, 0.118, 0.024), [0, 1.074, 0.335], 0, -0.1), 0.8);
  shine(new TorusGeometry(0.08, 0.009, 10, 34).translate(0, 1.0, 0.543));
  add("wallWhite", lathe([[0.078, 0], [0.05, 0.014], [0, 0.02]], 26).rotateX(Math.PI / 2).translate(0, 1.0, 0.545), 1.2);
  for (const x of [-1, 1]) add("metalYellow", bevelBox(0.05, 0.04, 0.05, [x * 0.165, 0.985, 0.47], 0.016), [1.5, 0.85, 0.3]);
  // Ring round the dial, standing on the cowl.
  const place = (g: BufferGeometry) => g.applyQuaternion(LEAN_BACK).translate(DIAL.at.x, DIAL.at.y, DIAL.at.z);
  shine(place(new TorusGeometry(DIAL.radius + 0.005, 0.0065, 12, 44)));
  add("rubber", place(cylinder(DIAL.radius + 0.004, DIAL.radius + 0.004, 0.035, 34).rotateX(Math.PI / 2).translate(0, 0, -0.038)), 0.7);
  for (const x of [-1, 1]) {
    // Bar, grip with rings, weight at its end.
    shine(tube([[x * 0.1, 1.035, 0.335], [x * 0.17, 1.04, 0.31], [x * 0.24, 1.035, 0.262]], 0.0125, 10, 12));
    add("rubber", tube([[x * 0.235, 1.034, 0.264], [x * 0.3, 1.03, 0.225], [x * 0.365, 1.024, 0.186]], 0.0175, 8, 14), 0.75);
    for (let k = 0; k < 7; k++) add("rubber", move(new TorusGeometry(0.0178, 0.0022, 6, 16), [x * (0.252 + k * 0.0165), 1.033 - k * 0.0014, 0.2535 - k * 0.0099], x * 0.99), 1.4);
    shine(lathe([[0, 0], [0.018, 0], [0.013, 0.012], [0, 0.016]], 16).rotateX(Math.PI / 2).rotateY(x * 2.11).translate(x * 0.368, 1.0235, 0.184));
    // Switch box: thumb side towards the rider.
    add("rubber", move(bevelBox(0.058, 0.046, 0.05, [0, 0, 0], 0.011), [x * 0.207, 1.036, 0.28], x * 0.55), 0.8);
    add(x > 0 ? "metalYellow" : "trimRed", move(bevelBox(0.018, 0.013, 0.01, [0, 0, 0], 0.003), [x * 0.2, 1.05, 0.254], x * 0.55), x > 0 ? 1.7 : RED);
    add("wallWhite", move(bevelBox(0.02, 0.007, 0.008, [0, 0, 0], 0.002), [x * 0.2, 1.031, 0.252], x * 0.55), 0.8);
    // Lever, its clamp and cable.
    shine(tube([[x * 0.2, 1.036, 0.318], [x * 0.25, 1.037, 0.312], [x * 0.31, 1.03, 0.275], [x * 0.372, 1.022, 0.242]], 0.0072, 18, 8));
    shine(lathe([[0, -0.009], [0.0085, -0.006], [0.0105, 0], [0.0085, 0.006], [0, 0.009]], 12).translate(x * 0.374, 1.0218, 0.241));
    add("metalDark", bevelBox(0.036, 0.024, 0.036, [x * 0.196, 1.037, 0.315], 0.007), 1.8);
    add("rubber", tube([[x * 0.19, 1.04, 0.33], [x * 0.15, 1.085, 0.4], [x * 0.09, 1.075, 0.44], [x * 0.06, 1.0, 0.47]], 0.0042, 18, 6), 0.7);
    // Mirror on its stalk, turned in towards the rider.
    shine(tube([[x * 0.19, 1.05, 0.32], [x * 0.2, 1.13, 0.335], [x * 0.25, 1.2, 0.345], [x * 0.3, 1.225, 0.345]], 0.0058, 16, 8));
    const lens = lathe([0.054, 0.044, 0.033, 0.021, 0.01, 0].map((r): [number, number] => [r, 0.0062 * (1 - (r / 0.054) ** 2)]), 32), back = lathe([[0.056, 0], [0.056, 0.006], [0.046, 0.02], [0.02, 0.029], [0, 0.031]], 32);
    for (const g of [lens, back]) g.scale(1.3, 1, 0.86);
    const turn = (g: BufferGeometry) => move(g, [x * 0.325, 1.25, 0.345], x * 0.16, 0.15);
    glasses.push(prepare(turn(lens.rotateX(-Math.PI / 2))));
    add("rubber", turn(back.rotateX(Math.PI / 2)), 0.8);
  }

  // ---- A wheel round the origin, axle along X.
  half = "wheel";
  const tyre = 0.0475, turnUp = (g: BufferGeometry) => g.rotateY(Math.PI / 2);
  add("rubber", turnUp(new TorusGeometry(AXLE.y - tyre, tyre, 14, 40)), 0.62);
  // Tread blocks, so that the turning shows.
  for (let k = 0; k < 26; k++) for (const x of [-1, 1]) {
    add("rubber", move(bevelBox(0.026, 0.006, 0.019, [0, 0, 0], 0.002).rotateY(x * 0.5).translate(x * 0.017, AXLE.y - 0.0025, 0), [0, 0, 0], 0, (k + (x > 0 ? 0.5 : 0)) * (Math.PI * 2 / 26)), 0.9);
  }
  shine(turnUp(new TorusGeometry(0.121, 0.0085, 8, 40)), 0.8);
  for (let k = 0; k < 5; k++) add("metalDark", bevelBox(0.03, 0.1, 0.026, [0, 0.07, 0], 0.008).rotateX((k * Math.PI * 2) / 5), 2.4);
  add("metalDark", cylinder(0.04, 0.04, 0.09, 20, [0, -0.045, 0]).rotateZ(Math.PI / 2), 1.6);
  shine(cylinder(0.013, 0.013, 0.13, 12, [0, -0.065, 0]).rotateZ(Math.PI / 2));

  const join = (lists: Painted) => new Map([...lists].map(([name, list]) => [name, mergeGeometries(list)]));
  // The dial takes the left square of the picture, the plate the strip on the right.
  const dial = place(new CircleGeometry(DIAL.radius, 40)), plate = new PlaneGeometry(0.2, 0.1).rotateY(Math.PI).rotateX(0.12).translate(0, 0.475, -0.915);
  const window = (g: BufferGeometry, u0: number, v0: number, u1: number, v1: number) => {
    const at = g.getAttribute("uv");
    for (let i = 0; i < at.count; i++) at.setXY(i, u0 + at.getX(i) * (u1 - u0), v0 + at.getY(i) * (v1 - v0));
    return prepare(g);
  };
  const needle = mergeGeometries([prepare(box(0.0028, DIAL.radius * 0.94, 0.0012, [0, DIAL.radius * 0.31, 0.003])), prepare(cylinder(0.0075, 0.0065, 0.005, 16).rotateX(Math.PI / 2))]);
  return {
    body: join(lists.body), front: join(lists.front), wheel: join(lists.wheel),
    chrome: { body: mergeGeometries(metal.body), front: mergeGeometries(metal.front), wheel: mergeGeometries(metal.wheel) },
    print: { body: window(plate, 0.5, 0.75, 1, 1), front: window(dial, 0, 0, 0.5, 1) },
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
  const made = new CanvasTexture(canvas);
  made.colorSpace = SRGBColorSpace;
  made.anisotropy = 8;
  return made;
}
