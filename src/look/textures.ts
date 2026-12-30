import {
  Color, DataTexture, RepeatWrapping, RGBAFormat, SRGBColorSpace, TextureLoader, type Texture,
} from "three/webgpu";

import { light } from "../core/device.ts";

const loader = new TextureLoader(), folder = light ? "/assets/phone/tex" : "/assets/tex";

export interface SurfaceMaps {
  col: Texture;
  nor: Texture;
  arm: Texture;
  /** Average colour in linear light, so a surface can be steered to a measured colour. */
  mean: Color;
}

function meanColor(image: CanvasImageSource): Color {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(image, 0, 0, 16, 16);
  const data = g.getImageData(0, 0, 16, 16).data;
  const sum = new Color(0, 0, 0);
  const one = new Color();
  for (let i = 0; i < data.length; i += 4) {
    sum.add(one.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, SRGBColorSpace));
  }
  return sum.multiplyScalar(4 / data.length);
}

export async function loadMaps(name: string): Promise<SurfaceMaps> {
  const [col, nor, arm] = await Promise.all(
    ["col", "nor", "arm"].map((kind) => loader.loadAsync(`${folder}/${name}_${kind}.${light?'webp':'jpg'}`)),
  );
  for (const map of [col, nor, arm]) {
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = 4;
  }
  col.colorSpace = SRGBColorSpace;
  return { col, nor, arm, mean: meanColor(col.image as CanvasImageSource) };
}

/** Tiling smooth noise, four independent channels. Sampling this is far cheaper than computing noise per pixel. */
export function noiseTexture(size = 256): Texture {
  let seed = 71;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const data = new Uint8Array(size * size * 4);
  for (let channel = 0; channel < 4; channel++) {
    const field = new Float32Array(size * size);
    let total = 0;
    for (let cells = 4, weight = 1; cells <= 64; cells *= 2, weight *= 0.55) {
      const grid = Float32Array.from({ length: cells * cells }, random);
      total += weight;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const u = (x / size) * cells, v = (y / size) * cells;
          const x0 = Math.floor(u), y0 = Math.floor(v);
          const fx = u - x0, fy = v - y0;
          const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
          const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)];
          const top = at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx;
          const low = at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx;
          field[y * size + x] += weight * (top * (1 - sy) + low * sy);
        }
      }
    }
    // Stretch the contrast so that a threshold of 0.5 splits the area roughly in half.
    for (let i = 0; i < field.length; i++) {
      const value = (field[i] / total - 0.5) * 1.9 + 0.5;
      data[i * 4 + channel] = Math.max(0, Math.min(255, value * 255));
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = 1008; // LinearMipmapLinearFilter
  texture.magFilter = 1006; // LinearFilter
  texture.needsUpdate = true;
  return texture;
}

/** Rain tree leaves: twigs carrying feathers of many small leaflets, 3 to 4 cm each on a card of 1.5 m, with sky between them. */
export function leafTexture(): Texture {
  const size = 1024, canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  let seed = 9;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const feathers: { x: number; y: number; angle: number; long: number; depth: number }[] = [];
  g.lineCap = "round";
  for (let twig = 0; twig < 40; twig++) {
    // Twigs start near the middle and end inside the picture, so the card never shows its edge.
    const turn = twig * 2.39996 + random() * 0.5, start = Math.sqrt(random()) * 270, bend = (random() - 0.5) * 0.9;
    let x = size / 2 + Math.cos(turn) * start, y = size / 2 + Math.sin(turn) * start, angle = turn + (random() - 0.5) * 1.3;
    g.strokeStyle = "hsl(38 25% 13%)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, y);
    const steps = 6;
    for (let k = 0; k < steps; k++) {
      x += Math.cos(angle) * 31;
      y += Math.sin(angle) * 31;
      angle += bend / steps;
      g.lineTo(x, y);
      for (const side of [-1, 1]) feathers.push({ x, y, angle: angle + side * (1.05 - k * 0.07) + (random() - 0.5) * 0.3, long: 62 + random() * 26 - k * 4, depth: twig / 40 });
    }
    g.stroke();
  }
  feathers.sort((a, b) => a.depth - b.depth);
  for (const { x, y, angle, long, depth } of feathers) {
    // A few feathers have turned yellow, as on every rain tree.
    const old = random() < 0.045, hue = old ? 52 : 74 + random() * 22, light = 9 + depth * 17 + random() * 6 + (old ? 14 : 0);
    for (let d = 8; d < long; d += 7.4) {
      const leaf = 10.5 * Math.sin(Math.PI * (0.2 + (d / long) * 0.62));
      for (const side of [-1, 1]) {
        g.save();
        g.translate(x + Math.cos(angle) * d, y + Math.sin(angle) * d);
        g.rotate(angle + side * 1.12);
        g.fillStyle = `hsl(${hue + random() * 6} ${30 + random() * 16}% ${light + side * 1.5 + random() * 4}%)`;
        g.beginPath();
        g.ellipse(leaf * 0.62, 0, leaf * 0.72, leaf * 0.3, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
  }
  // Give the empty places the colour of the leaves: otherwise every leaf far away gets a black rim.
  const { data } = g.getImageData(0, 0, size, size);
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 128) {
    data[i] = 48;
    data[i + 1] = 55;
    data[i + 2] = 26;
  }
  const texture = new DataTexture(new Uint8Array(data.buffer), size, size, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = 1008; // LinearMipmapLinearFilter
  texture.magFilter = 1006; // LinearFilter
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
