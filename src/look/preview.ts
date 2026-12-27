// Material and light preview on the real map: look.html?time=evening&rain=0&view=road|pillar|wall
import {
  BoxGeometry, CylinderGeometry, Mesh, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGPURenderer, type BufferGeometry,
} from "three/webgpu";
import * as THREE from "three/webgpu";
import type { Params, SurfaceName } from "../core/types.ts";
import { buildMap, toBufferGeometry, toSurfaceGeometries } from "../world/map/index.ts";
import mapUrl from "../../data/osm-caltex.json?url";
import { createLook } from "./index.ts";

const query = new URLSearchParams(location.search);
const params: Params = { time: query.get("time") === "overcast" ? "overcast" : "evening", rain: query.get("rain") === "1", cam: null };
const renderer = new WebGPURenderer({ antialias: false });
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
const walls: SurfaceName[] = ["wallWhite", "wallGrey", "concrete"];
map.buildings.forEach((building, i) => add(toBufferGeometry(building.geometry, THREE), walls[i % 3]));

const pillar = new CylinderGeometry(1.3, 1.3, 6, 48, 1);
const at = pillar.getAttribute("uv");
for (let i = 0; i < at.count; i++) at.setXY(i, at.getX(i) * 2.6 * Math.PI, at.getY(i) * 6);
add(pillar, "laterite", 0, 3.6, 0);
(["trimRed", "shutter", "metalYellow", "tarpBlue", "glass", "statue", "roofTile", "wood"] as SurfaceName[]).forEach((name, i) =>
  add(new BoxGeometry(1.2, 2.2, 0.3), name, -14 - i * 1.5, 1.1, 24));
const leaves = new PlaneGeometry(1.6, 1.6);
for (let i = 0; i < 60; i++) {
  const leaf = add(leaves, "leaves", -8 + Math.sin(i * 7.1) * 2.5, 4.5 + Math.sin(i * 3.3) * 1.2, 26 + Math.cos(i * 5.7) * 2.5);
  leaf.rotation.set(i * 1.3, i * 2.1, i);
}

const views: Record<string, [number[], number[]]> = {
  road: [[-14, 1.6, -13], [-9, 2.6, 30]],
  pillar: [[-13, 1.6, -11], [0, 3, 0]],
  wall: [[-16, 1.6, 18], [-19, 1.3, 24]],
};
const [from, to] = views[query.get("view") ?? "road"];
camera.position.fromArray(from);
camera.lookAt(new Vector3().fromArray(to));
const focus = new Vector3(from[0], 0, from[2]).lerp(new Vector3(to[0], 0, to[2]), 0.5);
let frames = 0;
renderer.setAnimationLoop(() => {
  look.update(1 / 60, focus);
  look.render();
  if (++frames === 40) (window as any).ready = true;
});
