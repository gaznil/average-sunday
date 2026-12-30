import { keptShadows } from "./shadow.ts";
import {
  Color, DataUtils, DirectionalLight, EquirectangularReflectionMapping, HemisphereLight, PCFShadowMap, PMREMGenerator, Vector3, type DataTexture, type Scene,
  type WebGPURenderer,
} from "three/webgpu";
import { cameraPosition, clamp, dot, exp, float, fog, mix, normalize, positionWorld, pow, renderGroup, uniform } from "three/tsl";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { clockNightUniform, type TownClock } from "../core/clock.ts";
import { light as small } from "../core/device.ts";
import type { TimeOfDay } from "../core/types.ts";

type Node = any;

interface Mood {
  sky: string;
  /** Colour correction for the sky picture. */
  skyTint: [number, number, number];
  /** A further correction for the visible sky only. */
  viewTint: [number, number, number];
  /** Above 1 makes cloud undersides darker and the glow at the horizon stronger. */
  skyContrast: number;
  /** The visible sky is held back above this many times the middle of the clouds, so that it keeps its clouds towards the sun. */
  shoulder: number;
  /** Brightness of the humid air at the horizon, against the middle of the clouds. */
  horizon: number;
  /** Where the sun sits in the sky picture, as a fraction of its width. */
  skySunU: number;
  /** Compass direction and height of the sun in degrees. */
  azimuth: number;
  elevation: number;
  sun: string;
  sunPower: number;
  /** Brightness of the sky you see. */
  skyPower: number;
  /** Brightness of the light the sky gives, kept lower so the sun can throw visible shadows. */
  fillPower: number;
  /** Cool light from above in the shade. */
  fill: string;
  bounce: string;
  bouncePower: number;
  hazeFar: string;
  hazeSun: string;
  /** Share of the view lost per metre. */
  haze: number;
  exposure: number;
}

/** Kannur's evening sun is in the west. In the main view, which looks south, that is on the right. */
export const MOODS: Record<TimeOfDay, Mood> = {
  // Half past three on a December Sunday, after a shower: clear sun from the south-west, long soft shadows, blue sky with big clouds.
  sunny: {
    sky: "kloofendal_48d_partly_cloudy_puresky", skyTint: [1, 1, 1], viewTint: [0.94, 1, 1.05], skyContrast: 1, shoulder: 9, horizon: 1.15, skySunU: 0.595, azimuth: 238, elevation: 33, sun: "#ffe2b8", sunPower: 5.2, skyPower: 0.62, fillPower: 0.5, fill: "#a9c4e8",
    bounce: "#a58a68", bouncePower: 0.26, hazeFar: "#a9bfd2", hazeSun: "#f0dcb8", haze: 0.0012, exposure: 1.05,
  },
  evening: {
    sky: "belfast_sunset_puresky", skyTint: [0.93, 1.0, 0.95], viewTint: [0.85, 1, 1.2], skyContrast: 1.45, shoulder: 1.1, horizon: 0.75, skySunU: 0.604, azimuth: 254, elevation: 13, sun: "#ffe0c0", sunPower: 2.05, skyPower: 0.34, fillPower: 0.5, fill: "#9a9da3",
    bounce: "#7d7266", bouncePower: 0.3, hazeFar: "#858d96", hazeSun: "#c9a884", haze: 0.0014, exposure: 1.3,
  },
  overcast: {
    sky: "kloofendal_overcast_puresky", skyTint: [1.03, 1, 0.9], viewTint: [1, 1, 1], skyContrast: 1, shoulder: 9, horizon: 1, skySunU: 0.581, azimuth: 230, elevation: 50, sun: "#fff4e6", sunPower: 0.9, skyPower: 0.95, fillPower: 0.95, fill: "#000000",
    bounce: "#7d776c", bouncePower: 0.25, hazeFar: "#b4bac2", hazeSun: "#c9cbcc", haze: 0.0024, exposure: 0.85,
  },
};

/** Layer for things the puddle mirror leaves out: flat ground, which it sees edge-on, and rain. */
export const NOT_MIRRORED = 1;
/** Layer for things that only throw a shadow: the rider's own head and back, when looking through the rider's eyes. */
export const SHADOW_ONLY = 2;

/** Colour of the haze at the horizon: a soft grey with a hint of blue. */
const HUMID = [0.95, 1, 1.1];

const SHADOW_HALF = small ? 28 : 38;
const SHADOW_SIZE = small === 2 ? 512 : small ? 1024 : 2048;

/**
 * The picture's own clouds are burnt out around the sun. Rain clouds are drawn over that part: flat layers, so they crowd together
 * towards the horizon. Where the sky is already darker they fade out.
 */
function clouds(pixels: Uint16Array, width: number, last: number, height: number, from: number) {
  const hash = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const smooth = (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (hash(x0, y0) * (1 - u) + hash(x0 + 1, y0) * u) * (1 - v) + (hash(x0, y0 + 1) * (1 - u) + hash(x0 + 1, y0 + 1) * u) * v;
  };
  const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let row = 0; row <= last; row++) {
    const up = Math.PI * (0.5 - row / height), far = Math.cos(up) / (Math.sin(up) + 0.09);
    for (let x = 0; x < width; x++) {
      const i = (row * width + x) * 4, [r, g, b] = [0, 1, 2].map((c) => DataUtils.fromHalfFloat(pixels[i + c]));
      const share = step(0.55, 1.05, (0.2126 * r + 0.7152 * g + 0.0722 * b) / from);
      if (!share) continue;
      const turn = (x / width) * 2 * Math.PI, px = Math.cos(turn) * far * 1.5, pz = Math.sin(turn) * far * 1.5;
      let thick = 0;
      for (let k = 0, size = 1, weight = 0.5; k < 5; k++, size *= 2.1, weight *= 0.52) thick += smooth(px * size + 31 * k, pz * size + 17) * weight;
      const cloud = step(0.4, 0.66, thick), dark = share * cloud * 0.62;
      // Grey-violet bodies, and a warm bright seam where a cloud ends.
      const seam = 1 + share * 0.25 * step(0.25, 0.4, thick) * (1 - cloud);
      [r, g, b].forEach((value, c) => { pixels[i + c] = DataUtils.toHalfFloat(value * seam * (1 - dark * [1.03, 1, 0.94][c])); });
    }
  }
}

export interface Light {
  sun: DirectionalLight;
  direction: Vector3;
  color: Color;
  /** Soft light from the whole sky, for materials that do not read the sky picture. */
  shade: Color;
  /** Shadows of still things are kept, so that they may be updated for every picture. */
  kept: ReturnType<typeof keptShadows> | null;
  update(focus: Vector3): void;
  applyClock(clock: TownClock): void;
  setShadow(size: number, half: number): void;
}

export async function createLight(scene: Scene, renderer: WebGPURenderer, time: TimeOfDay): Promise<Light> {
  const mood = MOODS[time];
  const azimuth = (mood.azimuth * Math.PI) / 180, elevation = (mood.elevation * Math.PI) / 180;
  const direction = new Vector3(
    Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation),
  );

  const sky: DataTexture = await new HDRLoader().loadAsync(`/assets/sky/${mood.sky}.hdr`);
  const pixels = sky.image.data as unknown as Uint16Array;
  // Typical cloud brightness, measured over the upper half. The log keeps the sun from deciding it.
  let sum = 0, count = 0;
  for (let i = 0; i < pixels.length / 2; i += 404, count++) sum += Math.log(DataUtils.fromHalfFloat(pixels[i + 1]) + 1e-4);
  const middle = Math.exp(sum / count);
  for (let i = 0; i < pixels.length; i += 4) {
    // The picture has sky below the horizon too. Real ground is dark, or everything glows from underneath.
    const row = Math.floor(i / 4 / sky.image.width) / sky.image.height;
    const above = row < 0.5 ? 1 : 0.2;
    const [r, g, b] = [0, 1, 2].map((c) => DataUtils.fromHalfFloat(pixels[i + c]));
    const relative = (0.2126 * r + 0.7152 * g + 0.0722 * b) / middle;
    // Clouds get the cool tint. The bright glow around the sun keeps its own warm colour.
    const glow = Math.min(1, Math.max(0, (relative - 1.6) / 3));
    const gain = Math.min(Math.max(relative ** (mood.skyContrast - 1), 0.62), 2.2);
    [r, g, b].forEach((value, c) => {
      pixels[i + c] = DataUtils.toHalfFloat(Math.min(value * gain * above * (mood.skyTint[c] * (1 - glow) + glow), 65000));
    });
  }
  sky.mapping = EquirectangularReflectionMapping;
  const turn = (mood.skySunU - 0.5) * 2 * Math.PI - Math.atan2(direction.z, direction.x);
  scene.background = sky;
  // Prepared now, or the first frames are dark and every material is built twice.
  const prefilter = new PMREMGenerator(renderer);
  scene.environment = prefilter.fromEquirectangular(sky).texture;
  prefilter.dispose();
  // The light on the ground stays near neutral. Only the sky you see gets the full colour correction.
  // Humid air also greys and lifts the last degrees above the horizon, and hides the picture's dark lower half.
  const width = sky.image.width, last = Math.floor(sky.image.height * 0.494);
  for (let i = 0; i < pixels.length; i += 4) {
    const row = Math.floor(i / 4 / width);
    if (row > last) break;
    const seen = [0, 1, 2].map((c) => DataUtils.fromHalfFloat(pixels[i + c]) * mood.viewTint[c]);
    const full = 0.2126 * seen[0] + 0.7152 * seen[1] + 0.0722 * seen[2], from = middle * mood.shoulder;
    const luma = full > from ? from * (1 + 0.42 * Math.log(full / from)) : full;
    const [r, g, b] = seen.map((value) => (value * luma) / (full + 1e-6));
    const degrees = 90 - (row / sky.image.height) * 180;
    const low = Math.min(1, Math.max(0, (24 - degrees) / 22));
    const cool = Math.min(1, Math.max(0.25, 0.6 + (2 * (b - r)) / (luma + 1e-4)));
    const grey = 0.55 * low * cool, veil = 0.75 * low * low * Math.min(1, Math.max(0, 2.2 - (1.2 * luma) / (middle * mood.horizon)));
    [r, g, b].forEach((value, c) => {
      const calm = value + (luma - value) * grey;
      pixels[i + c] = DataUtils.toHalfFloat(calm + (middle * mood.horizon * HUMID[c] - calm) * veil);
    });
  }
  if (mood.shoulder < 5) clouds(pixels, width, last, sky.image.height, middle * mood.shoulder);
  // The lowest visible row, blurred sideways, fills everything below it and fades in over the last degrees above.
  const reach = Math.round(width / 20), base = last * width * 4;
  const row = Float32Array.from({ length: width * 3 }, (_, k) => DataUtils.fromHalfFloat(pixels[base + Math.floor(k / 3) * 4 + (k % 3)]));
  const blurred = row.slice();
  for (let c = 0; c < 3; c++) {
    let total = 0;
    for (let x = -reach; x <= reach; x++) total += row[((x + width) % width) * 3 + c];
    for (let x = 0; x < width; x++) {
      blurred[x * 3 + c] = total / (2 * reach + 1);
      total += row[((x + reach + 1) % width) * 3 + c] - row[((x - reach + width) % width) * 3 + c];
    }
  }
  const fade = Math.round(sky.image.height / 60);
  for (let y = last - fade; y < sky.image.height; y++) {
    const part = Math.min(1, (y - last + fade) / fade), share = part * part * (3 - 2 * part);
    for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) {
      const i = (y * width + x) * 4 + c;
      pixels[i] = DataUtils.toHalfFloat(DataUtils.fromHalfFloat(pixels[i]) * (1 - share) + blurred[x * 3 + c] * share);
    }
  }
  sky.needsUpdate = true;
  scene.backgroundRotation.y = scene.environmentRotation.y = turn;
  scene.backgroundIntensity = mood.skyPower;
  scene.environmentIntensity = mood.fillPower;

  const color = new Color(mood.sun);
  const sun = new DirectionalLight(color, mood.sunPower);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 1, far: 190,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 3;
  // The puddle mirror is a second camera, and shadows redraw per camera. Redraw once per frame instead.
  sun.shadow.autoUpdate = false;
  sun.shadow.camera.layers.enable(NOT_MIRRORED);
  sun.shadow.camera.layers.enable(SHADOW_ONLY);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  scene.add(sun, sun.target);

  // Warm light coming back up from the ground, which keeps shaded shop fronts from going grey.
  const hemi = new HemisphereLight(mood.fill, mood.bounce, mood.bouncePower * 3);
  scene.add(hemi);

  const uHazeFar = uniform(new Color(mood.hazeFar)).setGroup(renderGroup);
  const uHazeSun = uniform(new Color(mood.hazeSun)).setGroup(renderGroup);
  const uHaze = uniform(mood.haze).setGroup(renderGroup);
  const uSkyPower = uniform(mood.skyPower).setGroup(renderGroup);
  const uNight = clockNightUniform();
  const ray: Node = positionWorld.sub(cameraPosition);
  const distance: Node = ray.length();
  const toSun: Node = pow(clamp(dot(normalize(ray), uniform(direction)), 0, 1), 4);
  const low: Node = exp(positionWorld.y.max(0).mul(-0.022));
  const amount: Node = float(1).sub(exp(distance.mul(uHaze.negate()))).mul(low.mul(0.75).add(0.25));
  scene.fogNode = fog(mix(uHazeFar, uHazeSun, toSun).mul(uSkyPower.add(mix(float(0.2), float(0.015), uNight))), amount);

  renderer.toneMappingExposure = mood.exposure;

  // Move the shadow area in whole shadow pixels, so edges do not crawl while walking.
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), direction).normalize();
  const up = new Vector3().crossVectors(direction, right);
  let shadowSize = SHADOW_SIZE, shadowHalf = SHADOW_HALF, texel = (2 * shadowHalf) / shadowSize;
  const centre = new Vector3();
  /** The middle of the shadow area for somebody standing at `focus`, on a whole shadow pixel. */
  const over = (focus: Vector3, out: Vector3) => {
    const x = Math.round(focus.dot(right) / texel) * texel, y = Math.round(focus.dot(up) / texel) * texel, along = focus.dot(direction);
    return out.copy(right).multiplyScalar(x).addScaledVector(up, y).addScaledVector(direction, along);
  };
  const place = (at: Vector3) => {
    sun.target.position.copy(at);
    sun.position.copy(at).addScaledVector(direction, 95);
    sun.updateMatrixWorld();
    sun.target.updateMatrixWorld();
  };
  // The older way of drawing (WebGL) cannot copy a shadow map: there the whole street is drawn again, every second picture.
  const kept = (renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend && new URLSearchParams(location.search).get("kept") !== "0"
    ? keptShadows(sun, place, over) : null;
  const shade = new Color(0.9, 0.98, 1).multiplyScalar(mood.fillPower);
  return {
    kept,
    sun, direction, color, shade,
    update(focus) {
      sun.shadow.needsUpdate = true;
      if (kept) kept.follow(focus);
      else place(over(focus, centre));
    },
    applyClock(clock) {
      const a = clock.atmosphere();
      sun.color.copy(a.sunColor);
      color.copy(a.sunColor);
      sun.intensity = a.sunPower;
      hemi.color.copy(a.fillColor);
      hemi.groundColor.copy(a.bounceColor);
      hemi.intensity = a.bouncePower * 3;
      scene.backgroundIntensity = a.skyPower;
      scene.environmentIntensity = a.fillPower;
      shade.setRGB(0.9, 0.98, 1).multiplyScalar(a.fillPower);
      renderer.toneMappingExposure = a.exposure;
      uHazeFar.value.copy(a.hazeFar);
      uHazeSun.value.copy(a.hazeSun);
      uHaze.value = a.haze;
      uSkyPower.value = a.skyPower;
    },
    setShadow(size, half) {
      if (size === shadowSize && half === shadowHalf) return;
      shadowSize = size;
      shadowHalf = half;
      texel = (2 * half) / Math.max(1, size);
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.setSize(size, size);
      sun.shadow.camera.left = -half;
      sun.shadow.camera.right = half;
      sun.shadow.camera.top = half;
      sun.shadow.camera.bottom = -half;
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.needsUpdate = true;
    },
  };
}
