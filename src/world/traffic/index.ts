import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, Vector3 } from "three/webgpu";
import type { Material } from "three/webgpu";
import { attribute, float, mix, positionGeometry, pow, smoothstep, uv, vec3, vec4, vertexColor } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { NOT_MIRRORED } from "../../look/light.ts";
import { car } from "../street/car.ts";
import { goods, privateBus } from "../street/fleet.ts";
import { contact, lathe, prepare, random } from "../street/kit.ts";
import type { Batch, Tint } from "../street/kit.ts";
import { autoBody, scooterParts } from "../street/vehicles.ts";
import { createDrive, SIZE } from "./drive.ts";
import type { Zebra } from "./zebra.ts";
import type { Kind, Vehicle, Walker } from "./drive.ts";
import { loadRider } from "./rider.ts";
import type { Rider } from "./rider.ts";

// deno-lint-ignore no-explicit-any
type Node = any;

/** Colour and roughness of each surface once it is on a vehicle. The shared surfaces are pinned to the world and would slide over it. */
const ON_WHEELS: Partial<Record<SurfaceName, [string, number]>> = {
  paint: ["#d0cdc8", 0.3], glass: ["#141a1c", 0.07], rubber: ["#1f1e1e", 0.85], metalDark: ["#35322f", 0.5], trimRed: ["#7c2320", 0.35],
  wallWhite: ["#c9c6be", 0.7], wallGrey: ["#8f8b84", 0.6], metalYellow: ["#b88a2c", 0.6],
};
/** Marks paint that takes the colour of the single vehicle. */
export const OWN: Tint = [9, 9, 9];

export function dress(name: SurfaceName, g: BufferGeometry, tint: Tint): BufferGeometry {
  const own = tint === OWN, ready = prepare(g, own ? 1 : tint), [hex, rough] = ON_WHEELS[name]!, base = new Color(hex);
  const color = ready.getAttribute("color"), coat = new Float32Array(color.count * 2);
  for (let i = 0; i < color.count; i++) {
    color.setXYZ(i, Math.min(1, color.getX(i) * base.r), Math.min(1, color.getY(i) * base.g), Math.min(1, color.getZ(i) * base.b));
    coat[i * 2] = rough;
    coat[i * 2 + 1] = own ? 1 : 0;
  }
  ready.setAttribute("uv", new BufferAttribute(coat, 2));
  return ready;
}

type Lamps = { front: [number, number, number][]; rear: [number, number, number][]; reach: number };
export const LAMPS: Record<Kind, Lamps> = {
  auto: { front: [[0, 0.89, 1.33]], rear: [[-0.5, 0.55, -1.36], [0.5, 0.55, -1.36]], reach: 6 },
  car: { front: [[-0.52, 0.69, 1.96], [0.52, 0.69, 1.96]], rear: [[-0.61, 0.82, -1.8], [0.61, 0.82, -1.8]], reach: 9 },
  scooter: { front: [[0, 1.01, 0.6]], rear: [[0, 0.62, -0.98]], reach: 5.5 },
  bus: { front: [[-0.92, 0.88, 5.3], [0.92, 0.88, 5.3]], rear: [[-0.92, 1, -5.32], [0.92, 1, -5.32]], reach: 11 },
  carrier: { front: [[-0.5, 0.82, 1.95], [0.5, 0.82, 1.95]], rear: [[-0.6, 0.7, -1.82], [0.6, 0.7, -1.82]], reach: 8 },
};

/** Flat glowing cards: a halo at every lamp and a pool of light on the road. */
export function lights({ front, rear, reach }: Lamps, halo = 0.46): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const card = (g: BufferGeometry, r: number, gr: number, b: number) => {
    const ready = prepare(g, [r, gr, b]);
    ready.deleteAttribute("normal");
    parts.push(ready);
  };
  for (const [x, y, z] of front) {
    card(new PlaneGeometry(halo, halo).translate(x, y, z), 1.1, 0.85, 0.52);
    card(new PlaneGeometry(0.17, 0.17).translate(x, y, z + 0.01), 7, 5.8, 4);
    if (reach) card(new PlaneGeometry(1.5 + reach * 0.16, reach).rotateX(-Math.PI / 2).translate(x * 1.3, 0.035, z + reach * 0.52), 0.17, 0.125, 0.07);
  }
  for (const [x, y, z] of rear) {
    card(new PlaneGeometry(0.36, 0.36).rotateY(Math.PI).translate(x, y, z), 0.5, 0.028, 0.016);
    card(new PlaneGeometry(1, 1.6).rotateX(-Math.PI / 2).translate(x, 0.035, z - 0.7), 0.05, 0.004, 0.003);
  }
  return mergeGeometries(parts);
}

/** Half a ball with a rim: a scooter rider's helmet. */
const SHELL: [number, number][] = [[0.126, 0], [0.137, 0.02], [0.142, 0.08], [0.118, 0.15], [0.062, 0.195], [0, 0.205]];
export const helmet = ([x, y, z]: [number, number, number], sides = 14, profile = SHELL) => lathe(profile, sides).rotateX(-0.3).scale(0.95, 1, 1.12).translate(x, y, z);

/** Real heights, so that the camera stays out of a bus too. */
const TALL: Record<Kind, number> = { auto: 1.7, car: 1.5, scooter: 1.6, bus: 3.1, carrier: 2 };

const COLOURS: Record<Kind, Tint[]> = {
  auto: [1], bus: [1], carrier: [1],
  car: [1.05, [0.42, 0.45, 0.48], [0.3, 0.02, 0.025], [0.06, 0.09, 0.16], 0.9],
  scooter: [0.03, [0.3, 0.025, 0.04], [0.07, 0.14, 0.3], 0.8, 0.13],
};
const CROWD: Kind[] = ["bus", "auto", "auto", "auto", "auto", "auto", "car", "car", "car", "car", "scooter", "scooter", "scooter", "scooter", "scooter", "carrier"];

/** Paint for things on wheels, and the additive glow of their lamps. */
export function paintwork(evening: boolean): { coat: MeshStandardNodeMaterial; shine: MeshBasicNodeMaterial } {
  const coat = new MeshStandardNodeMaterial();
  const base: Node = vertexColor(), own: Node = attribute("own", "vec3"), kind: Node = uv();
  const mud: Node = smoothstep(0.75, 0.15, (positionGeometry as Node).y).mul(0.45);
  coat.colorNode = vec4(mix(base.rgb.mul(mix(vec3(1), own, kind.y)), vec3(0.06, 0.045, 0.032), mud), 1);
  coat.roughnessNode = mix(kind.x, float(0.9), mud);
  coat.metalnessNode = float(0);

  const shine = new MeshBasicNodeMaterial();
  shine.transparent = true;
  shine.depthWrite = false;
  shine.blending = AdditiveBlending;
  shine.fog = false;
  const centre: Node = uv().sub(0.5).mul(2);
  shine.colorNode = vec4((vertexColor() as Node).rgb.mul(pow(centre.length().min(1).oneMinus(), 1.8)).mul(evening ? 1 : 0.25), 1);
  return { coat, shine };
}

export interface Traffic extends Part {
  /** For the scooters of the player. */
  coat: Material;
  shine: Material;
  vehicles: readonly Vehicle[];
  /** Solid shapes to move with the vehicles, in the same order. */
  solids: Collider[];
}

/** Everything that drives. `walkers` lists who must not be run over, the player first. */
export async function createTraffic(ctx: Context, walkers: () => Iterable<Walker>, zebra?: Zebra): Promise<Traffic> {
  const object = new Group();
  const { all, step } = createDrive(CROWD, random(5), zebra);
  const { coat, shine } = paintwork(ctx.params.time === "evening");

  const seats = {
    auto: loadRider("Business_Male_07", { hips: [0, 0.83, -0.02], left: [0.33, 0.98, 0.39], right: [-0.33, 0.98, 0.39], lean: 0.08 }, [0.62, 0.47, 0.38]),
    scooter: loadRider("Male_Adult_11", { hips: [0, 0.93, -0.32], left: [0.29, 1.02, 0.385], right: [-0.29, 1.02, 0.385], lean: 0.12 }, [0.6, 0.45, 0.36]),
  };
  const riders: Partial<Record<Kind, Rider>> = { auto: await seats.auto, scooter: await seats.scooter };

  const groups = new Map<Kind, { list: Vehicle[]; meshes: InstancedMesh[] }>();
  for (const name of new Set(CROWD)) {
    const list = all.filter((v) => v.kind === name), parts: BufferGeometry[] = [];
    const add = (surface: SurfaceName, g: BufferGeometry, tint: Tint = 1) => void parts.push(dress(surface, g, tint));
    if (name === "car") car(add, false, OWN);
    if (name === "bus") privateBus(add);
    if (name === "carrier") goods(add);
    if (name === "scooter") for (const [surface, g] of scooterParts(true)) add(surface, g, surface === "paint" ? OWN : 1);
    // autoBody only calls add() on its batch.
    if (name === "auto") autoBody({ add: (surface: SurfaceName, g: BufferGeometry, tint: Tint) => add(surface, g, tint) } as unknown as Batch, new Matrix4(), 9);
    const rider = riders[name];
    if (name === "scooter") add("paint", helmet(rider!.head.clone().add(new Vector3(0, 0.075, 0.02)).toArray()), OWN);

    const colours = new Float32Array(list.length * 3);
    list.forEach((_, i) => {
      const c = COLOURS[name][i % COLOURS[name].length];
      colours.set(typeof c === "number" ? [c, c, c] : c, i * 3);
    });
    const body = mergeGeometries(parts);
    body.setAttribute("own", new InstancedBufferAttribute(colours, 3));
    const { length, half } = SIZE[name];
    const make = (g: BufferGeometry, material: Material, shadow: boolean) => {
      const mesh = new InstancedMesh(g, material, list.length);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      // The instances roam, so the box around their first places says nothing.
      mesh.frustumCulled = false;
      mesh.name = `traffic-${name}`;
      object.add(mesh);
      return mesh;
    };
    groups.set(name, {
      list,
      meshes: [
        make(body, coat, true),
        ...(rider?.meshes ?? []).map((m) => {
          const mesh = make(m.geometry, m.material, true);
          mesh.layers.set(NOT_MIRRORED);
          return mesh;
        }),
        make(prepare(contact(half * 2 + 0.5, length + 0.5)), ctx.look.surface("contact") as Material, false),
        make(lights(LAMPS[name]), shine, false),
      ],
    });
  }

  const solids: Collider[] = all.map((v) => {
    const { length, half } = SIZE[v.kind];
    return { center: [v.x, TALL[v.kind] / 2, v.z], half: [half, TALL[v.kind] / 2, length / 2], yaw: v.yaw };
  });

  const matrix = new Matrix4(), at = new Vector3(), turn = new Quaternion(), euler = new Euler(), one = new Vector3(1, 1, 1);
  function draw(time: number): void {
    for (const { list, meshes } of groups.values()) {
      list.forEach((v, i) => {
        // Springs: the nose dips when braking, and the road is never flat.
        const shake = Math.min(1, v.v / 6) * (v.kind === "bus" ? 0.5 : 1);
        const dip = Math.max(-0.03, Math.min(0.03, -v.push * 0.006)) + Math.sin(time * 7 + v.id * 3) * 0.0025 * shake;
        turn.setFromEuler(euler.set(dip, v.yaw, Math.sin(time * 4.3 + v.id * 5) * 0.005 * shake, "YXZ"));
        matrix.compose(at.set(v.x, 0, v.z), turn, one);
        for (const mesh of meshes) mesh.setMatrixAt(i, matrix);
      });
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    }
    all.forEach((v, i) => {
      solids[i].center[0] = v.x;
      solids[i].center[2] = v.z;
      solids[i].yaw = v.yaw;
    });
  }
  draw(0);
  return {
    object, vehicles: all, solids, coat, shine,
    update(dt, time) {
      // Two short steps when the frame was long, so nobody jumps through a queue.
      const steps = Math.ceil(dt / 0.034);
      for (let i = 0; i < steps; i++) step(dt / steps, walkers());
      draw(time);
    },
  };
}
