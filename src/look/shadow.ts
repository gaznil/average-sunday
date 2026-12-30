// The sun's shadows, without drawing the whole street again for every picture.
// Houses, trees and poles stand still, so their shadows are drawn once into a kept copy. Each picture starts from that copy
// and only adds what moves. When the player gets away from the middle of the copy, the next one is drawn ahead of him in a few
// slices, one a picture, so that no single picture takes longer than its neighbours.
import {
  type BufferAttribute, DepthTexture, type DirectionalLight, type InstancedMesh, type Mesh, type Object3D, type OrthographicCamera, RenderTarget, type Scene, Vector3, type WebGPURenderer,
} from "three/webgpu";
import { shadow } from "three/tsl";

const SLICES = 4;
/** How far the player gets from the middle before the next copy is begun, and how far ahead of him that one lies. */
const REACH = 5, LEAD = 3;
/** Pictures without any change after which a thing counts as standing still. */
const QUIET = 90;
/** The layer by which one slice is drawn. No other camera looks at it. */
const SLICE = 20;

interface Caster { mesh: Mesh; quiet: number; state: number[]; casts: boolean }
interface Copy { target: RenderTarget; centre: Vector3; members: Set<Mesh> }
interface ShadowPass { shadowMap: RenderTarget; renderShadow(frame: { renderer: WebGPURenderer; scene: Scene }): void }

const shown = (object: Object3D) => {
  for (let o: Object3D | null = object; o; o = o.parent) if (!o.visible) return false;
  return true;
};

/** `place` puts the light and its target over a centre. Gives back what tells it where the player is. */
export function keptShadows(sun: DirectionalLight, place: (centre: Vector3) => void, middle: (focus: Vector3, out: Vector3) => Vector3) {
  const pass = shadow(sun) as unknown as ShadowPass;
  (sun.shadow as unknown as { shadowNode: ShadowPass }).shadowNode = pass;
  const casters = new Map<Mesh, Caster>();
  const focus = new Vector3(), before = new Vector3(), way = new Vector3(), next = new Vector3(), scratch: number[] = [];
  let front: Copy | null = null, back: Copy | null = null, slices: Mesh[][] = [], at = -1, frame = 0, stale = false, half = 0;

  function look(caster: Caster): boolean {
    const { mesh, state } = caster, m = mesh.matrixWorld.elements, many = mesh as InstancedMesh;
    scratch.length = 0;
    scratch.push(shown(mesh) ? 1 : 0, m[0], m[2], m[5], m[10], m[12], m[13], m[14], many.isInstancedMesh ? many.instanceMatrix.version : 0, many.isInstancedMesh ? many.count : 0,
      mesh.geometry.id, (mesh.geometry.attributes.position as BufferAttribute | undefined)?.version ?? 0);
    let same = state.length === scratch.length;
    for (let i = 0; same && i < scratch.length; i++) same = state[i] === scratch[i];
    if (!same) { state.length = 0; state.push(...scratch); }
    return same;
  }

  /** Who moved since the last picture. What stands still is also marked for the renderer, which then skips most of its work for it.
   * Values that change inside a material of such a thing must be in the render group, or they freeze. */
  function watch(scene: Scene) {
    if (frame % 30 === 1) {
      const found = new Set<Mesh>();
      scene.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.isMesh || (mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh) return;
        found.add(mesh);
        // What is there from the start mostly stands still. Anything that comes later has to show it first.
        if (!casters.has(mesh)) casters.set(mesh, { mesh, quiet: frame < 10 ? QUIET : 0, state: [], casts: false });
        casters.get(mesh)!.casts = mesh.castShadow;
      });
      for (const mesh of casters.keys()) if (!found.has(mesh)) { casters.delete(mesh); if (front?.members.delete(mesh)) stale = true; }
    }
    for (const caster of casters.values()) {
      const fresh = !caster.state.length;
      if (look(caster) || fresh) { caster.mesh.static = ++caster.quiet >= QUIET; continue; }
      caster.mesh.static = false;
      caster.quiet = 0;
      if (front?.members.delete(caster.mesh)) stale = true;
      if (back?.members.delete(caster.mesh)) stale = true;
    }
  }

  function copy(size: number): Copy {
    const target = new RenderTarget(size, size, { type: pass.shadowMap.texture.type });
    target.depthTexture = new DepthTexture(size, size);
    target.depthTexture.compareFunction = pass.shadowMap.depthTexture!.compareFunction;
    target.texture.name = "KeptShadows";
    return { target, centre: new Vector3(), members: new Set() };
  }

  /** Begins the next copy: shares the still things out so that every slice is about as heavy. */
  function begin() {
    if (!back) return;
    at = 0;
    stale = false;
    const load = Array.from({ length: SLICES }, () => 0);
    slices = load.map(() => []);
    back.members.clear();
    const heavy = (m: Mesh) => (m.geometry.index?.count ?? m.geometry.attributes.position.count) * ((m as InstancedMesh).isInstancedMesh ? (m as InstancedMesh).count : 1) + 6000;
    for (const { mesh } of [...casters.values()].filter((c) => c.casts && c.quiet >= QUIET && c.state[0]).sort((a, b) => heavy(b.mesh) - heavy(a.mesh))) {
      const i = load.indexOf(Math.min(...load));
      load[i] += heavy(mesh);
      slices[i].push(mesh);
      back.members.add(mesh);
    }
  }

  function slice(renderer: WebGPURenderer, scene: Scene) {
    if (!back) return;
    const camera = sun.shadow.camera as OrthographicCamera, seen = camera.layers.mask;
    place(back.centre);
    sun.shadow.updateMatrices(sun);
    for (const mesh of slices[at]) mesh.layers.enable(SLICE);
    camera.layers.set(SLICE);
    renderer.autoClear = at === 0;
    renderer.setRenderTarget(back.target);
    renderer.render(scene, camera);
    renderer.autoClear = true;
    camera.layers.mask = seen;
    for (const mesh of slices[at]) mesh.layers.disable(SLICE);
    if (++at < SLICES) return;
    at = -1;
    [front, back] = [back, front];
  }

  pass.renderShadow = ({ renderer, scene }) => {
    frame++;
    const map = pass.shadowMap, size = sun.shadow.mapSize.width, camera = sun.shadow.camera as OrthographicCamera, name = scene.name;
    scene.name = "Shadows";
    map.setSize(size, size);
    watch(scene);
    // At the start, after another quality was chosen, and after a jump to another place: all at once.
    middle(focus, next);
    if (!front || !back || front.target.width !== size || half !== camera.right || front.centre.distanceTo(next) > camera.right * 0.6) {
      if (!front || !back || front.target.width !== size) {
        front?.target.dispose();
        back?.target.dispose();
        front = copy(size);
        back = copy(size);
        for (const target of [map, front.target, back.target]) renderer.initRenderTarget(target);
      }
      half = camera.right;
      back.centre.copy(next);
      begin();
      for (let i = 0; i < SLICES; i++) slice(renderer, scene);
    } else if (at < 0 && (stale || front.centre.distanceTo(next) > REACH)) {
      middle(way.subVectors(focus, before).setY(0).normalize().multiplyScalar(LEAD).add(focus), back.centre);
      begin();
    }
    if (at >= 0) slice(renderer, scene);
    before.lerp(focus, 0.05);

    place(front.centre);
    sun.shadow.updateMatrices(sun);
    renderer.copyTextureToTexture(front.target.depthTexture!, map.depthTexture!);
    const masks: [Mesh, number][] = [];
    for (const mesh of front.members) { masks.push([mesh, mesh.layers.mask]); mesh.layers.mask = 0; }
    renderer.autoClear = false;
    renderer.setRenderTarget(map);
    renderer.render(scene, camera);
    renderer.autoClear = true;
    for (const [mesh, mask] of masks) mesh.layers.mask = mask;
    scene.name = name;
  };

  return {
    follow(where: Vector3) { focus.copy(where); },
    /** For tests: how many things are kept, and how many are drawn for every picture. */
    read: () => ({ kept: front?.members.size ?? 0, casters: casters.size, frame }),
  };
}
