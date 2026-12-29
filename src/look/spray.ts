// Water thrown up by wheels on the wet road: drops that fly in arcs, and the fine mist behind them. One draw call for everybody.
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import { attribute, cameraViewMatrix, float, mix, positionGeometry, smoothstep, uniform, uv, vec3, vec4, renderGroup } from "three/tsl";
import { NOT_MIRRORED } from "./light.ts";

type Node = any;
const COUNT = 420;

export function createSpray() {
  // Place and birth time; speed and size (above 0.1 it is mist).
  const from = new InstancedBufferAttribute(new Float32Array(COUNT * 4).fill(-99), 4), go = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);
  from.setUsage(DynamicDrawUsage); go.setUsage(DynamicDrawUsage);
  const g = new PlaneGeometry(1, 1);
  g.setAttribute("dropStart", from); g.setAttribute("dropSpeed", go);
  const clock = uniform(0).setGroup(renderGroup), material = new MeshBasicNodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  const start: Node = attribute("dropStart", "vec4"), speed: Node = attribute("dropSpeed", "vec4");
  const age: Node = (clock as Node).sub(start.w), mist: Node = smoothstep(0.09, 0.11, speed.w), life: Node = mix(float(0.55), float(0.9), mist);
  const t: Node = age.div(life).clamp(0, 1), alive: Node = age.lessThan(life).select(float(1), float(0));
  const fall: Node = mix(float(-4.9), float(-0.25), mist), slow: Node = mix(float(1), t.mul(0.45).oneMinus(), mist);
  const centre: Node = start.xyz.add(speed.xyz.mul(age).mul(slow)).add(vec3(0, fall.mul(age).mul(age), 0));
  const size: Node = speed.w.mul(mix(float(1), t.mul(2.2).add(0.6), mist)).mul(alive);
  // Drops draw out along their way, as on film.
  const way: Node = cameraViewMatrix.mul(vec4(speed.xyz.add(vec3(0, fall.mul(age).mul(2), 0)), 0)).xy, along: Node = way.div(way.length().max(0.01));
  const stretch: Node = mix(way.length().mul(0.35).add(1).min(3.2), float(1), mist);
  const corner: Node = along.mul(positionGeometry.y.mul(stretch)).add(vec3(along.y, along.x.negate(), 0).xy.mul(positionGeometry.x));
  material.positionNode = cameraViewMatrix.transpose().mul(vec4(corner.mul(size), 0, 0)).xyz.add(vec3(centre.x, centre.y.max(0.012), centre.z));
  const r: Node = (uv() as Node).sub(0.5).length().mul(2);
  material.colorNode = vec3(0.62, 0.66, 0.72);
  material.opacityNode = smoothstep(1, mix(float(0.45), float(0), mist), r).mul(t.oneMinus()).mul(mix(float(0.62), float(0.085), mist)).mul(alive);
  const mesh = new InstancedMesh(g, material, COUNT);
  mesh.name = "spray";
  mesh.frustumCulled = false;
  mesh.layers.set(NOT_MIRRORED);
  let next = 0, now = 0, dirty = false;
  const owed = new Map<number, number>();
  function drop(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number) {
    from.setXYZW(next, x, y, z, now);
    go.setXYZW(next, vx, vy, vz, size);
    next = (next + 1) % COUNT;
    dirty = true;
  }
  return {
    mesh,
    /** One wheel on the road. `id` keeps the fractions of drops between frames; `amount` 1 is a scooter. */
    wheel(id: number, x: number, z: number, yaw: number, v: number, dt: number, amount = 1) {
      const fast = Math.min(1, Math.max(0, (Math.abs(v) - 2.5) / 12));
      if (!fast) return;
      let n = (owed.get(id) ?? 0) + dt * (26 + fast * 95) * amount;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (; n >= 1; n--) {
        const side = Math.random() < 0.5 ? -1 : 1, out = side * (0.35 + Math.random() * 1.5) * (0.5 + fast), back = v * (0.15 + Math.random() * 0.4);
        const foggy = Math.random() < 0.3;
        drop(x + fz * side * 0.05, 0.05 + Math.random() * 0.06, z - fx * side * 0.05, fx * back + fz * out, (foggy ? 0.5 : 1.1) + Math.random() * 1.7 * fast, fz * back - fx * out,
          foggy ? 0.2 + Math.random() * 0.22 * amount : 0.009 + Math.random() * 0.016);
      }
      owed.set(id, n);
    },
    /** Tyre smoke: slow puffs that stay behind where the wheel slides. */
    smoke(id: number, x: number, z: number, dt: number, amount: number) {
      let n = (owed.get(id) ?? 0) + dt * 34 * amount;
      for (; n >= 1; n--) drop(x + (Math.random() - .5) * .3, .08 + Math.random() * .12, z + (Math.random() - .5) * .3,
        (Math.random() - .5) * .9, .45 + Math.random() * .6, (Math.random() - .5) * .9, .3 + Math.random() * .4);
      owed.set(id, n);
    },
    /** Through a puddle or a hard bump: a sheet of water to both sides. */
    splash(x: number, z: number, yaw: number, v: number) {
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (let i = 0; i < 46; i++) {
        const out = (i % 2 ? 1 : -1) * (1 + Math.random() * 2.4), back = v * (0.4 + Math.random() * 0.4);
        drop(x, 0.05, z, fx * back + fz * out, 1 + Math.random() * 2.2, fz * back - fx * out, i % 5 ? 0.012 + Math.random() * 0.022 : 0.3);
      }
    },
    update(dt: number) {
      now += dt;
      (clock as Node).value = now;
      if (dirty) { from.needsUpdate = go.needsUpdate = true; dirty = false; }
    },
  };
}
