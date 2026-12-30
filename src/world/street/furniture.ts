import { AdditiveBlending, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from "three/webgpu";
import { pow, uv, vec4, vertexColor } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clockNightUniform } from "../../core/clock.ts";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { groundAt } from "./geo.ts";
import { Batch, bar, bevelBox, box, cable, contact, cylinder, matrix, prepare, random, tube } from "./kit.ts";
import type { Point3, Tint } from "./kit.ts";
import { adBoard, busStop, dividers, lamps, poleRuns, railings, roadBoard, roadPoles, stalls } from "./placements.ts";
import type { Line, Placement } from "./placements.ts";
import { electricPole } from "./poles.ts";

type Add = (name: SurfaceName, g: BufferGeometry, tint?: Tint) => void;

/** Advertisements made of shapes only, three side by side: the lit box, the bus stop board, stall goods. */
function adverts(g: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = random(149);
  const cw = w / 4;
  const blob = (x: number, y: number, r: number, colour: string) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const bars = (x: number, y: number, wide: number, tall: number, rows: number, colour: string) => {
    g.fillStyle = colour;
    for (let i = 0; i < rows; i++) g.fillRect(x, y + i * tall * 1.7, wide * rand(0.55, 1), tall);
  };
  // 0: yellow box advert, as in c24.
  g.fillStyle = "#d9c23a";
  g.fillRect(0, 0, cw, h);
  bars(cw * 0.1, h * 0.05, cw * 0.8, h * 0.035, 3, "#a12a24");
  blob(cw * 0.5, h * 0.48, cw * 0.36, "#8a6a20");
  blob(cw * 0.5, h * 0.48, cw * 0.32, "#e4d568");
  bars(cw * 0.25, h * 0.43, cw * 0.5, h * 0.04, 2, "#1f6b3a");
  bars(cw * 0.12, h * 0.73, cw * 0.76, h * 0.03, 4, "#8d2b28");
  // 1: teal clinic-style board.
  g.fillStyle = "#2b8a8c";
  g.fillRect(cw, 0, cw, h);
  g.fillStyle = "#e8e6dc";
  g.fillRect(cw * 1.55, h * 0.06, cw * 0.4, h * 0.82);
  blob(cw * 1.4, h * 0.42, cw * 0.15, "#e8e6dc");
  bars(cw * 1.06, h * 0.12, cw * 0.44, h * 0.08, 2, "#f2f0e6");
  bars(cw * 1.6, h * 0.2, cw * 0.3, h * 0.04, 6, "#27545a");
  // 2: green direction board with white arrows.
  g.fillStyle = "#1d6b45";
  g.fillRect(cw * 2, 0, cw, h);
  g.strokeStyle = g.fillStyle = "#e6e8e0";
  g.lineWidth = cw * 0.05;
  for (const [a, b] of [[[0.5, 0.8], [0.5, 0.2]], [[0.5, 0.55], [0.18, 0.4]], [[0.5, 0.5], [0.82, 0.32]]]) {
    g.beginPath();
    g.moveTo(cw * (2 + a[0]), h * a[1]);
    g.lineTo(cw * (2 + b[0]), h * b[1]);
    g.stroke();
    blob(cw * (2 + b[0]), h * b[1], cw * 0.05, "#e6e8e0");
  }
  bars(cw * 2.08, h * 0.05, cw * 0.3, h * 0.035, 2, "#e6e8e0");
  bars(cw * 2.62, h * 0.05, cw * 0.3, h * 0.035, 2, "#e6e8e0");
  bars(cw * 2.2, h * 0.86, cw * 0.6, h * 0.05, 1, "#e6e8e0");
  // 3: rows of packets and bottles.
  g.fillStyle = "#2a221d";
  g.fillRect(cw * 3, 0, cw, h);
  const colours = ["#c23a30", "#e0b02c", "#2f7fb0", "#3f8c4a", "#ddd6c4", "#c56a22"];
  for (let row = 0; row < 5; row++) {
    for (let x = cw * 3 + 4; x < w - 12; x += rand(12, 22)) {
      g.fillStyle = colours[Math.floor(rand(0, colours.length))];
      const tall = h * rand(0.09, 0.16);
      g.fillRect(x, h * (row * 0.2 + 0.18) - tall, rand(9, 16), tall);
    }
    g.fillStyle = "#6b5138";
    g.fillRect(cw * 3, h * (row * 0.2 + 0.18), cw, h * 0.015);
  }
  // Weather.
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(${rand() < 0.5 ? "214,208,194" : "40,34,28"},${rand(0.05, 0.2)})`;
    g.fillRect(rand(0, w), rand(0, h), rand(2, 8), rand(4, 30));
  }
}

/** A card showing one quarter of the advert sheet. */
function panel(cell: number, w: number, h: number): BufferGeometry {
  const g = new PlaneGeometry(w, h);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + cell) / 4);
  return g;
}

export function createFurniture(ctx: Context): Part {
  const rand = random(139);
  const batch = new Batch();
  const colliders: Collider[] = [];
  const art = ctx.look.sign(adverts, 1024, 384);
  const place = (p: Placement) => matrix([p.x, p.y ?? groundAt(p.x, p.z), p.z], p.yaw);
  const into = (at: ReturnType<typeof matrix>): Add => (name, g, tint = 1) => batch.add(name, g, tint, at);
  const solid = (p: Placement, half: Point3) => colliders.push({ center: [p.x, half[1], p.z], half, yaw: p.yaw });

  // Poles, strung road by road, each line sagging its own amount.
  const tops = roadPoles.map((p) => electricPole(batch, colliders, p, rand, groundAt(p.x, p.z), 4));
  for (const run of poleRuns) {
    for (let i = 1; i < run.length; i++) {
      for (let k = 0; k < 4; k++) {
        // Arms may face either way; keep the four lines from crossing.
        const a = tops[run[i - 1]], b = tops[run[i]];
        const straight = Math.hypot(a[0][0] - b[0][0], a[0][2] - b[0][2]) < Math.hypot(a[0][0] - b[3][0], a[0][2] - b[3][2]);
        batch.add("wire", cable(a[k], b[straight ? k : 3 - k], rand(0.2, 1)));
      }
    }
  }
  // A few long spans crossing the sky between the runs.
  for (const [a, b] of [[0, 3], [6, 3], [0, 9], [6, 7]]) batch.add("wire", cable(tops[a][1], tops[b][2], rand(0.6, 1.8)));


  const glowParts: BufferGeometry[] = [];
  const addGlow = (g: BufferGeometry, tint: Tint, transform?: ReturnType<typeof matrix>) => {
    const ready = prepare(g, tint);
    if (transform) ready.applyMatrix4(transform);
    glowParts.push(ready);
  };

  for (const lamp of lamps) {
    const at = place(lamp);
    const add = into(at);
    add("concrete", cylinder(0.2, 0.18, 0.3, 8), 0.6);
    add("metalDark", cylinder(0.1, 0.06, 7.2, 8), 2.2);
    add("metalDark", tube([[0, 7.0, 0], [0, 7.7, 0.35], [0, 7.85, 1.5]], 0.04, 6, 5), 2.2);
    add("metalDark", bevelBox(0.24, 0.14, 0.62, [0, 7.82, 1.68], 0.05), 1.6);
    add("lampWarm", box(0.16, 0.03, 0.36, [0, 7.74, 1.7]));
    add("contact", contact(0.7, 0.7));
    solid(lamp, [0.14, 3.6, 0.14]);

    // Sodium-amber luminaire halo (1.6 m crossed quads), downward cone glow, and 11 m x 11 m road pool.
    for (const turn of [0, Math.PI / 2]) {
      addGlow(new PlaneGeometry(1.6, 1.6).rotateY(turn).translate(0, 7.65, 1.7), [1.35, 0.88, 0.42], at);
      addGlow(new PlaneGeometry(3.4, 5.5).rotateY(turn).translate(0, 5.0, 1.7), [0.42, 0.27, 0.12], at);
    }
    const headWorld = new Vector3(0, 0, 1.7).applyMatrix4(at);
    const poolY = groundAt(headWorld.x, headWorld.z) + 0.04;
    addGlow(new PlaneGeometry(11, 11).rotateX(-Math.PI / 2).translate(headWorld.x, poolY, headWorld.z), [0.36, 0.22, 0.095]);
  }

  // Bus stop: four posts, a tin roof with a board above, a back rail and a steel bench.
  {
    const at = place(busStop), add = into(at);
    add("concrete", box(5.6, 0.02, 1.9, [0, 0.01, 0]), 0.8);
    for (const x of [-2.6, -0.87, 0.87, 2.6]) add("metalBlue", box(0.09, 2.6, 0.09, [x, 1.3, -0.7]), 0.8);
    for (const x of [-2.6, 2.6]) add("metalBlue", bar([x, 2.0, -0.7], [x, 2.55, 0.75], 0.06), 0.8);
    add("shutter", bevelBox(5.7, 0.08, 2.1, [0, 2.65, 0.05], 0.02), 1.3);
    add("metalDark", box(5.6, 0.5, 0.04, [0, 1.25, -0.74]), 1.6);
    for (const x of [-1.8, 0, 1.8]) add("metalDark", box(0.07, 0.45, 0.35, [x, 0.3, -0.4]), 1.2);
    for (const z of [-0.54, -0.4, -0.26]) add("metalYellow", box(4.6, 0.04, 0.11, [0, 0.54, z]), 0.7);
    add("metalDark", box(5.3, 1.0, 0.08, [0, 3.25, 0.3]), 1.4);
    batch.add(art, panel(1, 5.15, 0.9).translate(0, 3.25, 0.346), 1, at);
    addGlow(new PlaneGeometry(5.3, 1.05).translate(0, 3.25, 0.358), [0.22, 0.28, 0.32], at);
    add("contact", contact(6, 2.3, [0, 0.03, 0]));
    solid({ ...busStop, z: busStop.z - 0.45 }, [2.7, 0.3, 0.35]);
  }

  // The lit box on its post (c24), and a direction board on two posts.
  {
    const at = place(adBoard), add = into(at);
    add("metalDark", box(0.2, 0.75, 0.2, [0, 0.37, 0]), 0.8);
    add("metalDark", bevelBox(1.0, 1.9, 0.18, [0, 1.65, 0], 0.03), 0.6);
    for (const turn of [0, Math.PI]) {
      batch.add(art, panel(0, 0.86, 1.76).rotateY(turn).translate(0, 1.65, turn ? -0.095 : 0.095), 1.1, at);
      addGlow(new PlaneGeometry(1.0, 1.9).rotateY(turn).translate(0, 1.65, turn ? -0.106 : 0.106), [0.38, 0.34, 0.2], at);
    }
    add("contact", contact(1.4, 0.8));
    solid(adBoard, [0.5, 1.3, 0.12]);
  }
  {
    const at = place(roadBoard), add = into(at);
    for (const x of [-0.8, 0.8]) add("metalDark", box(0.09, 3.4, 0.09, [x, 1.7, -0.05]), 1.8);
    add("metalDark", box(2.2, 1.5, 0.05, [0, 2.65, 0]), 1.8);
    batch.add(art, panel(2, 2.12, 1.42).translate(0, 2.65, 0.031), 1, at);
    batch.add(art, panel(1, 1.6, 0.6).translate(0, 1.4, 0.031), 0.9, at);
    add("contact", contact(2.3, 0.6));
    solid(roadBoard, [1, 1.7, 0.1]);
  }

  // Cuts a line into steps of about `length`.
  const along = (line: Line, length: number, each: (a: Point3, b: Point3) => void) => {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / length));
      const at = (k: number): Point3 => {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
        return [x, groundAt(x, z), z];
      };
      for (let k = 0; k < n; k++) each(at(k), at(k + 1));
    }
  };
  for (const line of railings) {
    along(line, 1.6, (a, b) => {
      const up = (p: Point3, y: number): Point3 => [p[0], p[1] + y, p[2]];
      batch.add("metalYellow", bar(a, up(a, 1.05), 0.07), 0.55);
      for (const y of [0.55, 1.0]) batch.add("metalDark", bar(up(a, y), up(b, y), 0.05), 2);
      batch.add("contact", contact(0.3, 0.3, a));
      colliders.push({ center: [(a[0] + b[0]) / 2, a[1] + 0.55, (a[2] + b[2]) / 2], half: [Math.hypot(b[0] - a[0], b[2] - a[2]) / 2, 0.55, 0.05], yaw: Math.atan2(-(b[2] - a[2]), b[0] - a[0]) });
    });
  }
  // Concrete blocks, black and white by turns.
  let block = 0;
  for (const line of dividers) {
    along(line, 1.7, (a, b) => {
      const d = new Vector3(b[0] - a[0], 0, b[2] - a[2]);
      const yaw = Math.atan2(-d.z, d.x);
      const at = matrix([(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2], yaw);
      batch.add("kerb", bevelBox(d.length() - 0.05, 0.22, 0.38, [0, 0.11, 0], 0.06), block % 2 ? 0.85 : 0.55, at);
      batch.add("kerbDark", bevelBox(d.length() - 0.08, 0.14, 0.22, [0, 0.27, 0], 0.05), block++ % 2 ? 1 : 2.2, at);
      batch.add("contact", contact(d.length(), 0.8), 1, at);
      colliders.push({ center: [(a[0] + b[0]) / 2, a[1] + 0.22, (a[2] + b[2]) / 2], half: [d.length() / 2, 0.22, 0.21], yaw });
    });
  }

  // Wayside stalls (bunk shops): a small closed box on legs, one shuttered open with goods, a sheet roof.
  for (const stall of stalls.slice(1)) {
    const at = place(stall), add = into(at);
    const roof: SurfaceName = stall.tint === "blue" ? "tarpBlue" : "shutter";
    const body: SurfaceName = stall.tint === "blue" ? "metalBlue" : "wood";
    for (const x of [-0.95, 0.95]) for (const z of [-0.55, 0.55]) add("metalDark", box(0.08, 0.3, 0.08, [x, 0.15, z]));
    add(body, box(2.1, 0.8, 1.3, [0, 0.7, 0]), 0.8);
    add(body, box(2.1, 1.15, 0.08, [0, 1.65, -0.61]), 0.7);
    for (const x of [-1.01, 1.01]) add(body, box(0.08, 1.15, 1.3, [x, 1.65, 0]), 0.75);
    batch.add(art, panel(3, 1.9, 1.0).translate(0, 1.62, -0.55), 0.9, at);
    add("wood", box(2.2, 0.07, 0.35, [0, 1.13, 0.72]), 1.1);
    for (let x = -0.8; x <= 0.8; x += 0.32) add("glass", cylinder(0.1, 0.1, rand(0.22, 0.32), 8, [x, 1.16, 0.72]), 3);
    add(roof, bevelBox(2.6, 0.06, 1.9, [0, 2.3, 0.2], 0.02), 1.1);
    // Awning sheet sloping down over the counter.
    add(roof, box(2.5, 0.04, 0.8, [0, 0, 0]).rotateX(0.35).translate(0, 2.14, 1.4), 0.9);
    for (const x of [-1.15, 1.15]) add("wood", bar([x, 0, 1.6], [x, 2.02, 1.6], 0.06));
    add("contact", contact(2.8, 2.3));
    solid(stall, [1.1, 1.15, 0.75]);
  }

  const group = batch.build(ctx.look, new Group());
  if (glowParts.length) {
    const glowMat = new MeshBasicNodeMaterial();
    glowMat.name = "street-lamp-glow";
    glowMat.transparent = true;
    glowMat.depthWrite = false;
    glowMat.blending = AdditiveBlending;
    glowMat.fog = false;
    glowMat.side = DoubleSide;
    const centre = uv().sub(0.5).mul(2);
    const radial = pow(centre.length().min(1).oneMinus(), 2.0);
    // deno-lint-ignore no-explicit-any
    glowMat.colorNode = vec4((vertexColor() as any).rgb.mul(radial).mul(clockNightUniform()), 1);
    const glowMesh = new Mesh(mergeGeometries(glowParts), glowMat);
    glowMesh.name = "street-lamp-glow";
    glowMesh.castShadow = glowMesh.receiveShadow = false;
    group.add(glowMesh);
  }
  return { object: group, colliders };
}
