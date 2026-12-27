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

/** A dense cluster of small twigs with paired leaflets, like a rain tree, drawn once. */
export function leafTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d")!;
  let seed = 9;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let twig = 0; twig < 46; twig++) {
    // Twigs start near the middle and end inside the picture, so the card never shows its edge.
    const turn = random() * Math.PI * 2, start = Math.sqrt(random()) * 150;
    const x0 = 256 + Math.cos(turn) * start, y0 = 256 + Math.sin(turn) * start;
    const angle = turn + (random() - 0.5) * 1.6, reach = 70 + random() * 40;
    const depth = twig / 46;
    for (let d = 6; d < reach; d += 9) {
      for (const side of [-1, 1]) {
        g.save();
        g.translate(x0 + Math.cos(angle) * d, y0 + Math.sin(angle) * d);
        g.rotate(angle + side * 1.05);
        g.fillStyle = `hsl(${76 + random() * 26} ${26 + random() * 18}% ${10 + depth * 11 + random() * 7}%)`;
        g.beginPath();
        g.ellipse(9, 0, 10 + random() * 3, 4.6, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
