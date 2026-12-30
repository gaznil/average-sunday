import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardNodeMaterial, RepeatWrapping, SRGBColorSpace,
} from "three/webgpu";
import {
  abs, cameraViewMatrix, clamp, dot, exp, float, floor, fract, mix, normalize, output, positionWorld, pow, smoothstep, step, texture, uv, vec2, vec3, vec4,
} from "three/tsl";
import { noiseTexture } from "../../look/textures.ts";
import type { Batch, Point3 } from "../../world/street/kit.ts";
import { bar, box, random } from "../../world/street/kit.ts";
import { groundAt, surfaceAt } from "../../world/street/geo.ts";
import { island } from "../../world/street/placements.ts";

type Node = any;

/** Weathered mid-grey Kerala interlocking blocks with world-space wear, wheel tracks, oil, repairs and aligned wet patches. */
export function ringPavers() {
  const W = 1024, H = 512, COLS = 16, ROWS = 16;
  const cellW = W / COLS, cellH = H / ROWS;
  const colCanvas = document.createElement("canvas");
  colCanvas.width = W;
  colCanvas.height = H;
  const g = colCanvas.getContext("2d")!;
  const hCanvas = document.createElement("canvas");
  hCanvas.width = W;
  hCanvas.height = H;
  const hg = hCanvas.getContext("2d")!;
  const rand = random(611);

  // Packed dirt and grit in the joints.
  g.fillStyle = "#4b453d";
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = i % 3 ? "#463d3455" : "#24201c66";
    g.fillRect(rand(0, W), rand(0, H), rand(1, 3), rand(1, 3));
  }
  hg.fillStyle = "#6a6a6a";
  hg.fillRect(0, 0, W, H);

  const traceBlock = (ctx: CanvasRenderingContext2D, ox: number, oy: number, jx: number, jy: number) => {
    ctx.beginPath();
    // The left side bulges out where the neighbour's right side steps in: they lock, and no hole is left between them.
    ctx.moveTo(ox + 1.1 + jx, oy + 1.1 + jy);
    ctx.lineTo(ox + 62.9 + jx, oy + 1.1 - jy);
    ctx.lineTo(ox + 62.9 - jx, oy + 8.2);
    ctx.lineTo(ox + 58.7 + jx, oy + 12.8);
    ctx.lineTo(ox + 58.7 - jx, oy + 19.2);
    ctx.lineTo(ox + 62.9 + jx, oy + 23.8);
    ctx.lineTo(ox + 62.9 - jx, oy + 30.9 + jy);
    ctx.lineTo(ox + 1.1 - jx, oy + 30.9 - jy);
    ctx.lineTo(ox + 1.1 + jx, oy + 23.8);
    ctx.lineTo(ox - 3.1 - jx, oy + 19.2);
    ctx.lineTo(ox - 3.1 + jx, oy + 12.8);
    ctx.lineTo(ox + 1.1 - jx, oy + 8.2);
    ctx.closePath();
  };

  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const x = col * cellW - (row % 2) * (cellW / 2), y = row * cellH;
    const grey = Math.round(rand(92, 114));
    const warm = Math.round(rand(-3, 4));
    const cool = Math.round(rand(-4, 2));
    const hVal = Math.round(rand(202, 240));
    const jx = rand(-0.55, 0.55), jy = rand(-0.45, 0.45);
    for (const shift of [0, W]) {
      const bx = x + shift;
      if (bx + cellW < 0 || bx - 4 > W) continue;
      traceBlock(g, bx, y, jx, jy);
      g.fillStyle = `rgb(${grey + warm},${grey},${grey + cool})`;
      g.fill();
      g.strokeStyle = "rgba(34,30,26,0.34)";
      g.lineWidth = 1.4;
      g.stroke();
      g.strokeStyle = "rgba(150,145,137,0.20)";
      g.lineWidth = 1;
      g.stroke();
      // Subtle centre wear on each paver face.
      g.fillStyle = `rgba(${grey + 12},${grey + 10},${grey + 7},0.16)`;
      g.fillRect(bx + 12, y + 8, 40, 16);

      traceBlock(hg, bx, y, jx, jy);
      hg.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hg.fill();
      hg.strokeStyle = "rgba(70,70,70,0.62)";
      hg.lineWidth = 3;
      hg.stroke();
    }
  }
  // Concrete grain, scuffs and chipped aggregate.
  for (let i = 0; i < 16000; i++) {
    g.fillStyle = i % 2 ? "#1e1b1834" : "#b8b1a522";
    g.fillRect(rand(0, W), rand(0, H), rand(1, 3.2), rand(1, 2.4));
  }
  for (let i = 0; i < 200; i++) {
    g.fillStyle = i % 3 ? "#221f1c1d" : "#7e797118";
    g.fillRect(rand(0, W), rand(0, H), rand(6, 22), rand(1.2, 3));
  }
  for (let i = 0; i < 5500; i++) {
    hg.fillStyle = i % 2 ? "rgba(65,65,65,0.22)" : "rgba(255,255,255,0.14)";
    hg.fillRect(rand(0, W), rand(0, H), rand(1, 3), rand(1, 3));
  }

  const colMap = new CanvasTexture(colCanvas);
  colMap.colorSpace = SRGBColorSpace;
  colMap.flipY = false;
  colMap.wrapS = colMap.wrapT = RepeatWrapping;
  colMap.anisotropy = 4;

  const heightMap = new CanvasTexture(hCanvas);
  heightMap.flipY = false;
  heightMap.wrapS = heightMap.wrapT = RepeatWrapping;
  heightMap.anisotropy = 4;

  const noise = noiseTexture(256);
  const wetRaw = Number(new URLSearchParams(globalThis.location?.search ?? "").get("wet") ?? 1);
  const wet: Node = float(Number.isFinite(wetRaw) ? Math.max(0, Math.min(1, wetRaw)) : 1);

  const material = new MeshStandardNodeMaterial();
  const metres: Node = vec2(positionWorld.x, positionWorld.z.negate());
  const wide: Node = texture(noise, metres.mul(1 / 11));
  const med: Node = texture(noise, metres.mul(1 / 4.7));
  const close: Node = texture(noise, metres.mul(1 / 2.3));

  // Per-block world hash so individual blocks differ across the whole ring with zero tiling.
  const blockRow: Node = floor(positionWorld.z.div(0.11));
  const blockOdd: Node = blockRow.sub(floor(blockRow.mul(0.5)).mul(2));
  const blockCol: Node = floor(positionWorld.x.div(0.22).add(blockOdd.mul(0.5)));
  const blockHash: Node = texture(noise, vec2(blockCol, blockRow).mul(vec2(0.137, 0.251)));

  // Repaired and slightly tilted block groups.
  const turned: Node = vec2(
    metres.x.mul(0.84).add(metres.y.mul(0.54)),
    metres.y.mul(0.84).sub(metres.x.mul(0.54)),
  ).div(vec2(2.4, 1.7));
  const pHash: Node = texture(noise, floor(turned).mul(vec2(0.193, 0.317)));
  const repaired: Node = step(0.76, pHash.w);
  const rim: Node = vec2(0.5).sub(abs(fract(turned).sub(0.5))).mul(vec2(2.4, 1.7)).add(close.zw.sub(0.5).mul(0.22));
  const patchIn: Node = smoothstep(0.08, 0.14, rim.x.min(rim.y)).mul(repaired);
  const patchSeam: Node = smoothstep(0.03, 0.08, rim.x.min(rim.y)).mul(patchIn.oneMinus()).mul(repaired);

  let color: Node = texture(colMap, uv()).rgb;
  const blockWarm: Node = mix(vec3(0.96, 0.98, 1.02), vec3(1.04, 1.0, 0.94), blockHash.y);
  color = color.mul(blockHash.x.sub(0.5).mul(0.28).add(1)).mul(blockWarm);
  color = color.mul(mix(float(1), pHash.x.mul(0.32).add(0.84), patchIn)).mul(patchSeam.mul(0.26).oneMinus());
  color = color.mul(wide.x.sub(0.5).mul(0.26).add(1)).mul(med.y.sub(0.5).mul(0.18).add(1)).mul(close.y.sub(0.5).mul(0.14).add(1));

  // Darker wheel tracks around 14.6 m from the centre, plus oil drips in the driving band.
  const r: Node = positionWorld.xz.length();
  const rShift: Node = wide.x.sub(0.5).mul(0.5).add(close.y.sub(0.5).mul(0.2));
  const trackIn: Node = exp(pow(r.add(rShift).sub(13.85).div(0.65), 2).negate());
  const trackOut: Node = exp(pow(r.add(rShift).sub(15.35).div(0.72), 2).negate());
  const tracks: Node = clamp(trackIn.add(trackOut), 0, 1);
  const laneWear: Node = exp(pow(r.sub(14.6).div(2.3), 2).negate());
  color = color.mul(tracks.mul(0.22).add(laneWear.mul(0.08)).oneMinus());

  const oilNoise: Node = texture(noise, metres.mul(0.68)).w.mul(0.58).add(texture(noise, metres.mul(1.85)).x.mul(0.42));
  const oilBand: Node = exp(pow(r.sub(14.6).div(1.25), 2).negate());
  const oil: Node = smoothstep(0.72, 0.82, oilNoise).mul(oilBand.mul(0.85).add(0.15));
  color = color.mul(oil.mul(0.56).oneMinus());

  // Packed dirt in joints, red laterite grit near the island kerb, dark grit near the outer seam.
  const hCenter: Node = texture(heightMap, uv()).r;
  const joint: Node = smoothstep(0.26, 0.60, hCenter);
  const dust: Node = smoothstep(11.8, 10.2, r).mul(wide.z.mul(0.5).add(0.5));
  const outerEdge: Node = smoothstep(18.0, 19.3, r).mul(close.x.mul(0.4).add(0.6));
  const dirtCol: Node = mix(vec3(0.040, 0.035, 0.030), vec3(0.075, 0.044, 0.026), dust);
  color = mix(dirtCol, color, joint);
  color = mix(color, vec3(0.095, 0.062, 0.040), dust.mul(0.32));
  color = color.mul(outerEdge.mul(0.18).oneMinus());

  // Wet porous darkening and puddles aligned with the asphalt shader's noise field.
  color = color.mul(mix(float(1), float(0.62), wet));
  const low: Node = wide.y.mul(0.72).add(close.z.mul(0.28));
  const puddle: Node = smoothstep(0.64, 0.72, low).mul(wet);
  color = color.mul(mix(float(1), float(0.64), puddle));

  let rough: Node = mix(float(0.96), clamp(float(0.86).sub(tracks.mul(0.12)).add(close.w.sub(0.5).mul(0.12)), 0.65, 0.96), joint);
  rough = mix(rough, rough.mul(mix(float(0.78), float(0.58), close.w)), wet);
  rough = mix(rough, float(0.26), oil);
  rough = mix(rough, float(0.14), puddle);

  const du = 1 / W, dv = 1 / H;
  const hX: Node = texture(heightMap, uv().add(vec2(du, 0))).r.sub(texture(heightMap, uv().sub(vec2(du, 0))).r);
  const hZ: Node = texture(heightMap, uv().add(vec2(0, dv))).r.sub(texture(heightMap, uv().sub(vec2(0, dv))).r);
  const tilt: Node = pHash.xy.sub(0.5).mul(0.20).mul(patchIn).add(blockHash.zw.sub(0.5).mul(0.045));
  const slope: Node = vec2(hX.mul(-1.35).add(tilt.x), hZ.mul(-1.35).add(tilt.y)).mul(mix(float(1), float(0.08), puddle));
  const worldN: Node = normalize(vec3(slope.x, float(1), slope.y));

  material.normalNode = normalize(cameraViewMatrix.mul(vec4(worldN, 0)).xyz);
  material.colorNode = vec4(clamp(color, vec3(0), vec3(1)), 1);
  material.roughnessNode = rough;
  material.metalnessNode = float(0);
  material.aoNode = mix(float(0.58), float(1), joint).mul(mix(float(1), float(0.82), wet));

  const lit: Node = (output as Node).rgb;
  const light: Node = dot(lit, vec3(0.2126, 0.7152, 0.0722)).max(1e-4);
  const over: Node = light.sub(0.11).max(0);
  const room: Node = float(0.15).mul(wide.z.mul(0.4).add(close.w.mul(0.4)).add(0.45));
  (material as Node).outputNode = vec4(lit.mul(light.min(0.11).add(exp(over.div(room.negate())).oneMinus().mul(room)).div(light)), (output as Node).a);

  // Subdivided ring with slight wheel-rut and settled-group relief (2,400 triangles).
  const p: number[] = [], uvData: number[] = [];
  const SEGS = 120, RINGS = 10;
  const angle = (i: number) => i * (2 * Math.PI) / SEGS;
  const outer = Array.from({ length: SEGS }, (_, i) =>
    19.25 + 0.37 * Math.sin(7 * angle(i)) + 0.19 * Math.cos(11 * angle(i) + 1.3) + rand(-0.22, 0.22));
  const inner = island.kerbOut - 0.1;
  const point = (i: number, j: number): Point3 => {
    const k = i % SEGS, a = angle(k), f = j / RINGS;
    const rad = inner + (outer[k] - inner) * f;
    const x = rad * Math.cos(a), z = rad * Math.sin(a);
    const fade = Math.sin(f * Math.PI);
    const settle = 0.003 * Math.sin(x * 0.47 + z * 0.31) * Math.cos(z * 0.53 - x * 0.29);
    const rut = -0.0022 * Math.exp(-(((rad - 14.6) / 1.4) ** 2));
    return [x, Math.max(0.0018, 0.0042 + fade * (settle + rut)), z];
  };
  for (let i = 0; i < SEGS; i++) {
    for (let j = 0; j < RINGS; j++) {
      const u = point(i, j), v = point(i + 1, j), m = point(i, j + 1), n = point(i + 1, j + 1);
      for (const q of [u, v, m, m, v, n]) {
        p.push(...q);
        uvData.push(q[0] / 3.52, q[2] / 1.76);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(p, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvData, 2));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.layers.set(1);
  mesh.name = "caltex-interlocking-blocks";
  return mesh;
}

export function addRoadEdges(batch: Batch, material: Parameters<Batch["add"]>[0]) {
  const rand = random(927);
  const rust: Point3 = [0.19, 0.17, 0.13], ochre: Point3 = [0.8, 0.53, 0.058];
  for (const [ax, az, bx, bz] of [[-28.8, 10, -27.8, 23], [16.5, -43, 24, -52], [-30, -13, -40, -21]]) {
    const n = Math.floor(Math.hypot(bx - ax, bz - az) / 2.2);
    const yaw = Math.atan2(az - bz, bx - ax);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f;
      const y = groundAt(x, z);
      const add = (w: number, h: number, d: number, u: number, v: number, tint: Point3) => {
        batch.add(material, box(w, h, d).translate(u, v, 0).rotateY(yaw + rand(-0.016, 0.016)).translate(x, y, z), tint);
      };
      for (const side of [-0.83, 0.83]) {
        add(0.07, 0.95, 0.08, side, 0.47, ochre);
        add(0.13, 0.047, 0.55, side, 0.034, rust);
      }
      for (const height of [0.24, 0.83]) add(1.74, 0.06, 0.06, 0, height, ochre);
      for (const u of [-0.54, 0, 0.54]) add(0.033, 0.61, 0.036, u, 0.53, ochre);
      add(0.76, 0.24, 0.054, 0, 0.57, ochre);
      add(0.55, 0.095, 0.061, 0, 0.57, rust);
    }
  }
  // Broken footpath fragments and laterite chips at the western shoulder.
  for (let i = 0; i < 100; i++) {
    const x = rand(-49, -30), z = rand(-14, 3);
    if (surfaceAt(x, z) || ![[-0.8, 0], [0, -0.8], [0.8, 0], [0, 0.8]].some(([dx, dz]) => surfaceAt(x+dx,z+dz) === "asphalt")) continue;
    const y = groundAt(x, z), w = rand(0.11, 0.49), d = rand(0.13, 0.51);
    batch.add(material, box(w, 0.034, d).rotateY(rand(-0.5, 0.5)).translate(x, y - 0.006, z), [0.26, 0.2, 0.16]);
  }
  // Gravel in the sloping strip and little spalls on the tops of the painted kerb blocks.
  for (let i = 0; i < 210; i++) {
    const angle = rand(0, 2 * Math.PI), gravel = i < 155;
    const r = gravel ? rand(8.16, 9.84) : rand(9.96, 10.18);
    const h = gravel ? r > 9 ? 0.13 - 0.06 * (r - 9) / 0.92 : 0.13 + 0.09 * (9 - r) / 1.05 : 0.2;
    const size = rand(0.022, 0.076);
    batch.add(material, box(size, rand(0.003, 0.014), size * 0.62).rotateY(angle).translate(r * Math.cos(angle), h + 0.004, r * Math.sin(angle)),
      gravel ? [rand(0.19, 0.28), 0.14, 0.09] : [0.29, 0.27, 0.23]);
  }
  const rail: Point3 = [0.32, 0.33, 0.32];
  for (let i = 0; i < 7; i++) {
    const x = -26 + 1.35 * i, z = -18.8 + 0.22 * i, y = groundAt(x, z);
    batch.add(material, box(0.055, 0.92, 0.055, [x, y + 0.46, z]), rail);
    if (i > 0) for (const h of [0.39, 0.88]) {
      batch.add(material, bar([x - 1.35, groundAt(x - 1.35, z - 0.22) + h, z - 0.22], [x, y + h, z], 0.046), rail);
    }
  }
}


