import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from "three/webgpu";
import type { Batch, Point3 } from "../../world/street/kit.ts";
import { bar, box, random } from "../../world/street/kit.ts";
import { groundAt, surfaceAt } from "../../world/street/geo.ts";
import { island } from "../../world/street/placements.ts";

/** A seamless brick relief, painted here and tiled in world metres. */
export function ringPavers() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  const rand = random(611);
  g.fillStyle = "#54504c";
  g.fillRect(0, 0, 512, 256);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const x = col * 64 - (row % 2) * 32, y = row * 32;
    const grey = Math.round(rand(129, 154));
    for (const shift of [0, 512]) {
      g.save();
      g.translate(x + shift, y);
      g.beginPath();
      g.moveTo(2, 1); g.lineTo(62, 1); g.lineTo(62, 8); g.lineTo(58, 13);
      g.lineTo(58, 19); g.lineTo(62, 24); g.lineTo(62, 31); g.lineTo(2, 31);
      g.lineTo(2, 24); g.lineTo(6, 19); g.lineTo(6, 13); g.lineTo(2, 8);
      g.closePath();
      g.fillStyle = `rgb(${grey},${grey - 2},${grey - 4})`;
      g.fill();
      g.strokeStyle = "#99938c";
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }
  }
  for (let i = 0; i < 8500; i++) {
    g.fillStyle = i % 2 ? "#211d1a28" : "#ece5d831";
    g.fillRect(rand(0, 512), rand(0, 256), rand(1, 4), rand(1, 3));
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  const material = new MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.009, roughness: 0.85 });
  const p: number[] = [], uv: number[] = [];
  const angle = (i: number) => i * Math.PI / 110;
  const outer = Array.from({ length: 220 }, (_, i) => 19.25 + 0.37 * Math.sin(7 * angle(i)) + rand(-0.24, 0.24));
  const point = (r: number, a: number): Point3 => [r * Math.cos(a), 0.0018, r * Math.sin(a)];
  for (let i = 0; i < outer.length; i++) {
    const a = angle(i), b = angle(i + 1), inner = island.kerbOut - 0.1;
    const u = point(inner, a), v = point(inner, b), m = point(outer[i], a), n = point(outer[(i + 1) % outer.length], b);
    for (const q of [u, v, m, m, v, n]) {
      p.push(...q);
      uv.push(q[0] / 1.56, q[2] / 0.92);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(p, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, material);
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


