import {
  Color, DataUtils, DirectionalLight, EquirectangularReflectionMapping, HemisphereLight, PCFShadowMap, Vector3, type DataTexture, type Scene,
  type WebGPURenderer,
} from "three/webgpu";
import { cameraPosition, clamp, dot, exp, float, fog, mix, normalize, positionWorld, pow, uniform, vec3 } from "three/tsl";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import type { TimeOfDay } from "../core/types.ts";

type Node = any;

interface Mood {
  sky: string;
  /** Colour correction for the sky picture. */
  skyTint: [number, number, number];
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
  evening: {
    sky: "belfast_sunset_puresky", skyTint: [1, 1.09, 0.88], skySunU: 0.604, azimuth: 254, elevation: 13, sun: "#ffbe80", sunPower: 11, skyPower: 0.62, fillPower: 0.36, fill: "#8ea6cc",
    bounce: "#8c6a4e", bouncePower: 0.35, hazeFar: "#8d9092", hazeSun: "#e8b584", haze: 0.003, exposure: 1.3,
  },
  overcast: {
    sky: "kloofendal_overcast_puresky", skyTint: [1.03, 1, 0.9], skySunU: 0.581, azimuth: 230, elevation: 50, sun: "#fff4e6", sunPower: 0.9, skyPower: 0.95, fillPower: 0.95, fill: "#000000",
    bounce: "#7d776c", bouncePower: 0.25, hazeFar: "#b4bac2", hazeSun: "#c9cbcc", haze: 0.0055, exposure: 0.85,
  },
};

const SHADOW_HALF = 38;
const SHADOW_SIZE = 2048;

export interface Light {
  sun: DirectionalLight;
  direction: Vector3;
  color: Color;
  update(focus: Vector3): void;
}

export async function createLight(scene: Scene, renderer: WebGPURenderer, time: TimeOfDay): Promise<Light> {
  const mood = MOODS[time];
  const azimuth = (mood.azimuth * Math.PI) / 180, elevation = (mood.elevation * Math.PI) / 180;
  const direction = new Vector3(
    Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation),
  );

  const sky: DataTexture = await new HDRLoader().loadAsync(`/assets/sky/${mood.sky}.hdr`);
  const pixels = sky.image.data as unknown as Uint16Array;
  for (let i = 0; i < pixels.length; i++) {
    const tint = mood.skyTint[i % 4];
    if (tint) pixels[i] = DataUtils.toHalfFloat(DataUtils.fromHalfFloat(pixels[i]) * tint);
  }
  sky.mapping = EquirectangularReflectionMapping;
  const turn = (mood.skySunU - 0.5) * 2 * Math.PI - Math.atan2(direction.z, direction.x);
  scene.background = sky;
  scene.environment = sky;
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  scene.add(sun, sun.target);

  // Warm light coming back up from the ground, which keeps shaded shop fronts from going grey.
  scene.add(new HemisphereLight(mood.fill, mood.bounce, mood.bouncePower * 3));

  const far = new Color(mood.hazeFar), near = new Color(mood.hazeSun);
  const ray: Node = positionWorld.sub(cameraPosition);
  const distance: Node = ray.length();
  const toSun: Node = pow(clamp(dot(normalize(ray), uniform(direction)), 0, 1), 4);
  const low: Node = exp(positionWorld.y.max(0).mul(-0.022));
  const amount: Node = float(1).sub(exp(distance.mul(-mood.haze))).mul(low.mul(0.75).add(0.25));
  scene.fogNode = fog(mix(vec3(far.r, far.g, far.b), vec3(near.r, near.g, near.b), toSun).mul(mood.skyPower + 0.2), amount);

  renderer.toneMappingExposure = mood.exposure;

  // Move the shadow area in whole shadow pixels, so edges do not crawl while walking.
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), direction).normalize();
  const up = new Vector3().crossVectors(direction, right);
  const texel = (2 * SHADOW_HALF) / SHADOW_SIZE;
  const centre = new Vector3();
  return {
    sun, direction, color,
    update(focus) {
      const x = Math.round(focus.dot(right) / texel) * texel, y = Math.round(focus.dot(up) / texel) * texel;
      centre.copy(right).multiplyScalar(x).addScaledVector(up, y).addScaledVector(direction, focus.dot(direction));
      sun.target.position.copy(centre);
      sun.position.copy(centre).addScaledVector(direction, 95);
    },
  };
}
