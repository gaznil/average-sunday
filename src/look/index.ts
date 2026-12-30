import { AgXToneMapping, FloatType, NoToneMapping, RenderPipeline, Vector3, type Material, type Mesh, type Object3D } from "three/webgpu";
import { dot, float, mix, mx_noise_float, pass, renderOutput, screenCoordinate, screenSize, screenUV, smoothstep, uniform, vec2, vec3, vec4 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { sharpen } from "three/addons/tsl/display/SharpenNode.js";
import { light as phone } from "../core/device.ts";
import { clockNightUniform, getClock } from "../core/clock.ts";
import type { Context, Look } from "../core/types.ts";
import { createLight, NOT_MIRRORED, SHADOW_ONLY, type Light } from "./light.ts";
import { createMaterials } from "./materials.ts";
import { createMotion } from "./motion.ts";
import { createFlecks, createRain } from "./rain.ts";

type Node = any;

/** One warm, humid grade for the whole game: cool soft shade, warm lights, gentle corners. */
function grade(input: Node): Node {
  const night: Node = clockNightUniform();
  const luma: Node = dot(input, vec3(0.2126, 0.7152, 0.0722));
  const shadowTint: Node = mix(vec3(0.98, 1.0, 1.02), vec3(0.92, 0.96, 1.05), night);
  const highlightTint: Node = mix(vec3(1.04, 1.0, 0.95), vec3(1.07, 1.01, 0.92), night);
  const tinted: Node = input.mul(mix(shadowTint, highlightTint, smoothstep(0.08, 0.7, luma)));
  const contrast: Node = mix(tinted, smoothstep(0, 1, tinted), 1);
  const saturated: Node = mix(vec3(dot(contrast, vec3(0.2126, 0.7152, 0.0722))), contrast, mix(float(1.28), float(1.34), night));
  const corner: Node = screenUV.sub(0.5).length();
  return saturated.mul(mix(float(1), float(0.82), smoothstep(0.35, 0.8, corner)));
}

/**
 * A fault in three 0.187: when a texture is made again (another quality, another picture size), still things write their place
 * anew, but the step that works out that place is skipped for them. They then get the place of whatever was drawn before.
 * Such a thing counts as moving until it has been written once, also when it comes into view much later.
 */
function repairStill(renderer: unknown) {
  const { _nodes: nodes, backend } = renderer as {
    _nodes: { isSettled(object: unknown): boolean };
    backend: { has(key: object): boolean; get(key: object): { forceUpdate?: boolean } };
  };
  const settled = nodes.isSettled.bind(nodes);
  nodes.isSettled = (object) => settled(object) && !(object as { getBindings(): object[] }).getBindings().some((group) => backend.has(group) && backend.get(group).forceUpdate === true);
}

export interface LookQuality {
  shadowSize?: number;
  shadowHalf?: number;
  mirror?: boolean;
  blur?: boolean;
}

export async function createLook(ctx: Omit<Context, "look">): Promise<Look & { setQuality(q: LookQuality): void; shadows: Light["kept"] }> {
  const { scene, camera, renderer, params } = ctx;
  const query = new URLSearchParams(location.search);
  const allowMirror = query.get("mirror") !== "0" && !phone;
  const allowBlur = !phone && query.get("blur") !== "0";
  let mirrorOn = allowMirror, blurOn = allowBlur;
  const light = await createLight(scene, renderer, params.time);
  const initialClock = getClock(scene);
  if (initialClock) {
    clockNightUniform().value = initialClock.night;
    light.applyClock(initialClock);
  }
  const materials = await createMaterials(
    { wet: uniform(Number(query.get("wet") ?? (params.time === "sunny" && !params.rain ? 0.22 : 1))), rain: uniform(params.rain ? 1 : 0), sunDirection: light.direction, sunColor: light.color, shade: light.shade, evening: params.time === "evening" },
    allowMirror,
  );
  if (materials.mirror) {
    materials.mirror.target.rotateX(-Math.PI / 2);
    scene.add(materials.mirror.target);
    materials.mirror.reflector.getVirtualCamera(camera).layers.disable(NOT_MIRRORED);
    // The road shows the whole rider, also when the picture leaves out head and back.
    materials.mirror.reflector.getVirtualCamera(camera).layers.enable(SHADOW_ONLY);
  }
  camera.layers.enable(NOT_MIRRORED);
  const flat = new Set(["asphalt", "marking", "footpath", "soil", "grass", "contact", "kerb", "spill"]);
  /** Ground is drawn after everything that stands on it, the lowest last: then nothing is painted that is covered anyway. */
  const under: Record<string, number> = { kerb: 1, footpath: 2, asphalt: 3, grass: 4, soil: 5 };
  // Leaves, crows, posters and hoses: too small to find in a puddle.
  const small = new Set(["details", "furniture", "lots", "Rows of scooters, far", "Rows of scooters, near"]);
  // Railings, grilles and cables: thinner than a pixel of the mirror.
  const thin = new Set(["wire", "metalDark"]), moving = /vehicle|scooter|traffic|player/i;
  const rain = params.rain ? createRain() : null;
  if (rain) scene.add(rain.mesh);
  const flecks = createFlecks();
  scene.add(flecks.mesh);

  renderer.toneMapping = NoToneMapping;
  const pipeline = new RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  const view: Node = pass(scene, camera);
  // Three changes the depth picture to this format only at the first change of size, and then builds every material again: the
  // game stood still for over a second in the middle of play. In this format from the start there is nothing to change.
  if (renderer.reversedDepthBuffer) view.renderTarget.depthTexture.type = FloatType;
  const motion = createMotion(camera, view.getTextureNode(), view.getTextureNode("depth"));
  const plain = !allowBlur;
  let lit: Node = plain ? view.getTextureNode() : motion.node;
  if (query.get("ao") === "1") {
    // Soft dark where things meet: below cars, in corners, under sills. Half size, then smoothed over its own grain.
    const touch: Node = ao(view.getTextureNode("depth"), null as never, camera);
    touch.resolutionScale = 0.5;
    touch.radius.value = 0.9;
    touch.samples.value = 8;
    const from: Node = touch.getTextureNode(), step2: Node = vec2(2).div(screenSize);
    const sum: Node = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => from.sample(screenUV.add(step2.mul(vec2(x, y)))).r as Node).reduce((a, b) => a.add(b)).mul(0.25);
    // The sun shines into corners too, so bright places lose less.
    const light: Node = dot(lit.rgb, vec3(0.2126, 0.7152, 0.0722));
    lit = vec4(lit.rgb.mul(mix(float(1), sum, smoothstep(0.35, 1.6, light).mul(-0.5).add(0.9))), 1);
  }
  if (query.get("bloom") === "1") lit = vec4(lit.rgb.add((bloom(lit, 0.16, 0.45, 1.1) as Node).rgb), 1);
  const shown: Node = renderOutput(lit, AgXToneMapping, renderer.outputColorSpace);
  // The picture is drawn a little smaller than the window. This brings the edges back before the browser enlarges it. 0 is strongest, 2 is off.
  const strength = Number(query.get("sharpen") ?? 0.35);
  const smooth: Node = strength < 2 ? sharpen(fxaa(shown) as Node, float(strength)) : fxaa(shown);
  const grain: Node = mx_noise_float(screenCoordinate.xy.mul(0.9)).mul(0.008);
  pipeline.outputNode = vec4(grade(smooth.rgb).add(grain), 1);

  repairStill(renderer);
  scene.matrixWorldAutoUpdate = false;
  let frame = 0, elapsed = 0, preparing = 0;
  const toWindow = () => { renderer.setRenderTarget(null); renderer.setMRT(null); };
  const shadowFocus = new Vector3();
  const alternate = query.get("alternate") !== "0";
  if (materials.mirror) {
    const base = materials.mirror.reflector as unknown as { updateBefore(frame: unknown): unknown }, draw = base.updateBefore.bind(base);
    base.updateBefore = (state) => (!mirrorOn || (frame % 2 && alternate && frame > 4) ? undefined : draw(state));
  }

  return {
    surface: materials.surface,
    sign: materials.sign,
    glow: materials.glow,
    motion: motion.state,
    shadows: light.kept,
    async prepare() {
      scene.updateMatrixWorld();
      const hidden: Object3D[] = [];
      scene.traverse((object) => {
        const material = (object as Mesh).material as Material | undefined;
        if (material && (flat.has(material.name) || object.name === "rain" || small.has(object.parent?.name ?? "") || small.has(object.name) || (thin.has(material.name) && !moving.test(object.parent?.name ?? "")))) object.layers.set(NOT_MIRRORED);
        if (material?.name === "contact" || material?.name === "spill") object.castShadow = object.receiveShadow = false;
        if (material && !object.renderOrder && under[material.name]) object.renderOrder = under[material.name];
        // Things behind the camera must be prepared too, or the game stutters when the player turns round.
        if (object.frustumCulled) hidden.push(object);
        object.frustumCulled = false;
      });
      if (materials.mirror) {
        const base = materials.mirror.reflector, seen = base.getVirtualCamera(camera);
        renderer.setRenderTarget(base.getRenderTarget(seen));
        await renderer.compileAsync(scene, seen);
        renderer.setRenderTarget(null);
      }
      await view.compileAsync(renderer);
      for (const object of hidden) object.frustumCulled = true;
    },
    async late(object) {
      object.updateMatrixWorld(true);
      const culled: Object3D[] = [];
      object.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
      // The programs must fit the picture they are drawn into. The renderer then works on between the pictures and each time
      // leaves its hand on that picture, so render() takes it back to the window as long as this goes on.
      preparing++;
      try {
        renderer.setRenderTarget(view.renderTarget);
        renderer.setMRT(view._mrt);
        await renderer.compileAsync(object, camera, scene);
      } finally {
        preparing--;
        toWindow();
      }
      for (const o of culled) o.frustumCulled = true;
    },
    update(dt: number, focus: Vector3) {
      elapsed = dt;
      const clock = getClock(scene);
      if (clock) {
        clockNightUniform().value = clock.night;
        light.applyClock(clock);
      }
      if (preparing) toWindow();
      // Shadows and the puddle mirror take turns, so no frame has to draw the street three times.
      frame++;
      // With the mirror active, reuse the preceding shadow on its frames, even with cached scenery.
      // A camera cut must move the shadow map immediately.
      if ((!phone && !mirrorOn) || frame % 2 || !alternate || frame < 4 || shadowFocus.distanceToSquared(focus) > 4) {
        light.update(focus);
        shadowFocus.copy(focus);
      }
    },
    render: () => {
      // Once for all passes. The renderer would otherwise repeat it for the shadows, the mirror and the picture.
      scene.updateMatrixWorld();
      if (!blurOn) motion.state.blur = 0;
      motion.update(elapsed);
      rain?.follow(motion.state.velocity);
      flecks.follow(motion.state.velocity);
      if (preparing) toWindow();
      pipeline.render();
    },
    setQuality(q) {
      if (q.shadowSize !== undefined && q.shadowHalf !== undefined) light.setShadow(q.shadowSize, q.shadowHalf);
      if (q.mirror !== undefined) {
        mirrorOn = allowMirror && q.mirror;
        materials.setMirror(mirrorOn);
      }
      if (q.blur !== undefined) blurOn = allowBlur && q.blur;
    },
    resize: () => {},
  };
}
