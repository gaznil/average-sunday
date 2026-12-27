import {
  CanvasTexture, Color, DataTexture, RepeatWrapping, RGBAFormat, SRGBColorSpace, TextureLoader, type Texture,
} from "three/webgpu";

const loader = new TextureLoader();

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
    ["col", "nor", "arm"].map((kind) => loader.loadAsync(`/assets/tex/${name}_${kind}.jpg`)),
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

/** A spray of paired leaflets, like a rain tree, drawn once. */
export function leafTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d")!;
  let seed = 9;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const leaflet = (x: number, y: number, angle: number, length: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    const light = 26 + random() * 14;
    g.fillStyle = `hsl(${82 + random() * 22} ${28 + random() * 16}% ${light}%)`;
    g.beginPath();
    g.ellipse(length / 2, 0, length / 2, length * 0.24, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = `hsl(80 25% ${light + 12}%)`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(length, 0);
    g.stroke();
    g.restore();
  };
  for (let stem = 0; stem < 9; stem++) {
    const angle = -Math.PI / 2 + (stem - 4) * 0.36 + (random() - 0.5) * 0.15;
    const reach = 300 + random() * 170 - Math.abs(stem - 4) * 22;
    g.strokeStyle = "#4a4a30";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(256, 508);
    g.lineTo(256 + Math.cos(angle) * reach, 508 + Math.sin(angle) * reach);
    g.stroke();
    for (let d = 70; d < reach; d += 22) {
      const x = 256 + Math.cos(angle) * d, y = 508 + Math.sin(angle) * d;
      const length = 44 + random() * 16;
      leaflet(x, y, angle - 0.95, length);
      leaflet(x, y, angle + 0.95, length);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
