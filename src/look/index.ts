import { AgXToneMapping, InstancedMesh, Matrix4, NoToneMapping, RenderPipeline, Sphere, Vector3, type Material, type Mesh, type Object3D } from "three/webgpu";
import { dot, float, mix, mx_noise_float, pass, renderOutput, screenCoordinate, screenSize, screenUV, smoothstep, uniform, vec2, vec3, vec4 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { sharpen } from "three/addons/tsl/display/SharpenNode.js";
import type { Context, Look } from "../core/types.ts";
import { createLight, NOT_MIRRORED, SHADOW_ONLY, type Light } from "./light.ts";
import { createMaterials } from "./materials.ts";
import { createMotion } from "./motion.ts";
import { createFlecks, createRain } from "./rain.ts";

type Node = any;

/** One warm, humid grade for the whole game: cool soft shade, warm lights, gentle corners. */
function grade(input: Node): Node {
  const luma: Node = dot(input, vec3(0.2126, 0.7152, 0.0722));
  const tinted: Node = input.mul(mix(vec3(0.98, 1.0, 1.02), vec3(1.04, 1.0, 0.95), smoothstep(0.08, 0.7, luma)));
  const contrast: Node = mix(tinted, smoothstep(0, 1, tinted), 1);
  const saturated: Node = mix(vec3(dot(contrast, vec3(0.2126, 0.7152, 0.0722))), contrast, 1.28);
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

// Moving batches can't use Three's cached bounding sphere. Test the current
// transforms against each pass separately, including the sun and the reflection.
function cullVehicles(mesh: InstancedMesh) {
  const local = new Matrix4(), bounds = new Sphere();
  mesh.frustumCulled = true;
  mesh.intersectsFrustum = (frustum) => {
    const geometry = mesh.geometry;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, local);
      bounds.copy(geometry.boundingSphere!).applyMatrix4(local).applyMatrix4(mesh.matrixWorld);
      if (frustum.intersectsSphere(bounds)) return true;
    }
    return false;
  };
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
  const allowMirror = query.get("mirror") !== "0";
  const allowBlur = query.get("blur") !== "0";
  let mirrorOn = allowMirror, blurOn = allowBlur;
  const light = await createLight(scene, renderer, params.time);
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
  const culled: Object3D[] = [], vehicles: InstancedMesh[] = [];
  const traffic: { mesh: InstancedMesh; count: number }[] = [];
  let frame = 0, elapsed = 0;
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
      scene.traverse((object) => {
        const material = (object as Mesh).material as Material | undefined;
        if (material && (flat.has(material.name) || object.name === "rain" || small.has(object.parent?.name ?? "") || small.has(object.name) || (thin.has(material.name) && !moving.test(object.parent?.name ?? "")))) object.layers.set(NOT_MIRRORED);
        if (material?.name === "contact" || material?.name === "spill") object.castShadow = object.receiveShadow = false;
        if (material && !object.renderOrder && under[material.name]) object.renderOrder = under[material.name];
        // Things behind the camera must be prepared too, or the game stutters when the player turns round.
        if (object.frustumCulled) culled.push(object);
        else if (object instanceof InstancedMesh && /^(traffic-|Fleet |Driven |Free scooters)/.test(object.name || object.parent?.name || "")) {
          vehicles.push(object);
          if (object.name.startsWith("traffic-")) traffic.push({ mesh: object, count: 0 });
        }
        object.frustumCulled = false;
      });
      if (materials.mirror) {
        const base = materials.mirror.reflector, seen = base.getVirtualCamera(camera);
        renderer.setRenderTarget(base.getRenderTarget(seen));
        await renderer.compileAsync(scene, seen);
        renderer.setRenderTarget(null);
      }
      await view.compileAsync(renderer);
    },
    update(dt: number, focus: Vector3) {
      elapsed = dt;
      // Shadows and the puddle mirror take turns, so no frame has to draw the street three times.
      frame++;
      if (light.kept || frame % 2 || !alternate || frame < 4) light.update(focus);
    },
    render: () => {
      // Once for all passes. The renderer would otherwise repeat it for the shadows, the mirror and the picture.
      scene.updateMatrixWorld();
      if (!blurOn) motion.state.blur = 0;
      motion.update(elapsed);
      rain?.follow(motion.state.velocity);
      flecks.follow(motion.state.velocity);
      // Traffic hides unoccupied riders below the street. Skip trailing hidden
      // slots in every pass without changing the indices of paints or drivers.
      for (const batch of traffic) {
        const mesh = batch.mesh;
        batch.count = mesh.count;
        while (mesh.count && mesh.instanceMatrix.array[(mesh.count - 1) * 16 + 13] < -100) mesh.count--;
      }
      try {
        pipeline.render();
      } finally {
        for (const batch of traffic) batch.mesh.count = batch.count;
      }
      // compileAsync builds shaders but the buffers are uploaded on the first
      // actual draw. Do that while the loading screen still covers the street.
      if (frame === 1) {
        for (const object of culled) object.frustumCulled = true;
        for (const mesh of vehicles) cullVehicles(mesh);
        culled.length = vehicles.length = 0;
      }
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
