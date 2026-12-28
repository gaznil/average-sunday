// Material and light preview on the real map: look.html?time=evening&rain=0&view=road|pillar|corner|stall|tree|top
import {
  Mesh, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGPURenderer, type BufferGeometry,
} from "three/webgpu";
import * as THREE from "three/webgpu";
import type { Params, SurfaceName } from "../core/types.ts";
import { buildMap, toSurfaceGeometries } from "../world/map/index.ts";
import mapUrl from "../../data/osm-caltex.json?url";
import { createTraffic } from "../world/traffic/index.ts";
import { createZebra } from "../world/traffic/zebra.ts";
import { createPeople } from "../people/index.ts";
import { createBuildings } from "../world/buildings/index.ts";
import { createStreet } from "../world/street/index.ts";
import { createLook } from "./index.ts";

const query = new URLSearchParams(location.search);
const params: Params = { time: (["sunny", "evening", "overcast"] as const).find((t) => t === query.get("time")) ?? "sunny", rain: query.get("rain") === "1", cam: null };
const renderer = new WebGPURenderer({ antialias: false, reversedDepthBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(1600, 900);
document.body.append(renderer.domElement);
await renderer.init();
const scene = new Scene();
const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 600);
const look = await createLook({ scene, camera, renderer, params });

const add = (geometry: BufferGeometry, name: SurfaceName, x = 0, y = 0, z = 0) => {
  const mesh = new Mesh(geometry, look.surface(name));
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
};
const map = buildMap(await (await fetch(mapUrl)).json());
for (const [name, geometry] of Object.entries(toSurfaceGeometries(map.surfaces, THREE))) add(geometry, name as SurfaceName);

const ground = add(new PlaneGeometry(800, 800).rotateX(-Math.PI / 2), "soil", 0, -0.025);
ground.castShadow = false;
const street = await createStreet({ scene, camera, renderer, params, look });
const buildings = createBuildings({ scene, camera, renderer, params, look }, map.buildings.filter((b) => !street.replacesBuildings.includes(b.buildingId)));
// Nobody walks in the preview: the player stands far away.
const zebra = createZebra();
const people = await createPeople({ scene, camera, renderer, params, look }, new Vector3(0, 0, -400), zebra);
const traffic = await createTraffic({ scene, camera, renderer, params, look }, () => [], zebra);
// ?drive=20 lets the traffic run for that many seconds before the picture.
for (let t = 0; t < Number(query.get("drive") ?? 0); t += 1 / 30) { people.update!(1 / 30, t); traffic.update!(1 / 30, t); }
const parts = [...street.parts, buildings, people, traffic];
for (const part of parts) {
  part.object.traverse((child) => {
    if ((child as Mesh).isMesh && part !== traffic) child.castShadow = child.receiveShadow = true;
  });
  scene.add(part.object);
}

const views: Record<string, [number[], number[], number?]> = {
  // Same place and lens as the 2022 photo and the approved picture.
  photo: [[-7, 1.6, -15], [-17.4, 9.3, 34], 38.5],
  road: [[-14, 1.6, -13], [-9, 2.6, 30]],
  pillar: [[-13, 1.6, -11], [0, 3, 0]],
  corner: [[-9, 1.6, 17], [-3, 4.5, 40]],
  stall: [[-1, 1.6, 30], [4, 1.3, 40]],
  tree: [[-14, 1.6, 14], [-21, 5, 26]],
  top: [[-45, 38, -45], [0, 0, 10]],
  statue: [[-13, 1.6, -9], [-3.5, 6.9, -1], 22],
  west: [[-14, 1.6, 3], [-60, 4, 8]],
  north: [[-3, 1.6, -14], [2, 4, -60]],
  traffic: [[13, 1.6, 24], [2, 1, 12]],
  people: [[-6, 1.6, 21], [2, 1.2, 36]],
  east: [[14, 1.6, 2], [60, 4, -4]],
};
const focus = new Vector3();
let frames = 0;
await look.prepare();
/** Moves to a view without loading the scene again. */
function show(name: string): void {
  // Also takes a free view: eyeX_eyeY_eyeZ_targetX_targetY_targetZ[_lens]
  const n = name.split("_").map(Number);
  const [from, to, lens = 50] = views[name] ?? [n.slice(0, 3), n.slice(3, 6), n[6]];
  camera.fov = lens;
  camera.updateProjectionMatrix();
  camera.position.fromArray(from);
  camera.lookAt(new Vector3().fromArray(to));
  focus.set(from[0], 0, from[2]).lerp(new Vector3(to[0], 0, to[2]), 0.5);
  (window as any).ready = false;
  frames = 0;
}
show(query.get("view") ?? "road");
// The light from the sky picture arrives some frames after the first one.
frames = -50;
(window as any).show = show;
renderer.setAnimationLoop(() => {
  for (const part of parts) part.update?.(1 / 60, performance.now() / 1000);
  look.update(1 / 60, focus);
  look.render();
  if (++frames === 12) (window as any).ready = true;
});
