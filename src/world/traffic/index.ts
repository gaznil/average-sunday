import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, MeshPhysicalNodeMaterial, PlaneGeometry, Quaternion, Sphere, Vector3 } from "three/webgpu";
import type { Material } from "three/webgpu";
import { DoubleSide } from "three/webgpu";
import { attribute, float, mix, normalView, normalWorld, positionGeometry, positionViewDirection, pow, smoothstep, texture, uv, vec3, vec4, vertexColor } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { clockNightUniform } from "../../core/clock.ts";
import { NOT_MIRRORED } from "../../look/light.ts";
import { canopy } from "../../look/shade.ts";
import { light } from "../../core/device.ts";
import { car, CAR_SPECS, numberPlate } from "../street/car.ts";
import { busSignGeometry, busSignTexture, goods, privateBus, rows } from "../street/fleet.ts";
import { contact, lathe, matrix as atPlace, prepare, random } from "../street/kit.ts";
import type { Point3, Tint } from "../street/kit.ts";
import { seatedFigure } from "../street/seated.ts";
import type { SeatedPose } from "../street/seated.ts";
import { autoBody, BIKE_BASE, motorcycle, motorcycleWheel, scooterParts } from "../street/vehicles.ts";
import { createDrive, footprint, SIZE, type VehicleModel } from "./drive.ts";
import type { Zebra } from "./zebra.ts";
import type { Kind, Vehicle, Walker } from "./drive.ts";
import { loadRider } from "./rider.ts";
import { autorickshaw, autoStand, bus, carrier, cars, scooters } from "../street/placements.ts";
import type { Add, CarShape, Glaze } from "../street/car.ts";
import { AXLE } from "../street/scooterSpec.ts";
import { shell, wheel as scooterWheel } from "../street/scooterShell.ts";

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
  auto: { front: [[0, 0.824, 1.085]], rear: [[-0.468, 0.579, -1.331], [0.468, 0.579, -1.331]], reach: 6 },
  car: { front: [[-0.58, 0.706, 1.855], [0.58, 0.706, 1.855]], rear: [[-0.64, 0.933, -1.85], [0.64, 0.933, -1.85]], reach: 9 },
  scooter: { front: [[0, 1.01, 0.6]], rear: [[0, 0.62, -0.98]], reach: 5.5 },
  bus: { front: [[-0.84, 0.945, 5.21], [0.84, 0.945, 5.21]], rear: [[-0.98, 1.09, -5.24], [0.98, 1.09, -5.24]], reach: 11 },
  carrier: { front: [[-0.512, 0.797, 1.915], [0.512, 0.797, 1.915]], rear: [[-0.567, 0.56, -1.915], [0.567, 0.56, -1.915]], reach: 8 },
};

/** Flat glowing cards: dual-layer headlight beams, halos, lens flares, and ruby-red taillights. */
export function lights({ front, rear, reach }: Lamps, halo = 0.46): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const card = (g: BufferGeometry, r: number, gr: number, b: number) => {
    const ready = prepare(g, [r, gr, b]);
    ready.deleteAttribute("normal");
    parts.push(ready);
  };
  for (const [x, y, z] of front) {
    card(new PlaneGeometry(halo * 1.35, halo * 1.35).translate(x, y, z), 1.25, 0.96, 0.6);
    card(new PlaneGeometry(0.19, 0.19).translate(x, y, z + 0.01), 8.0, 7.0, 5.2);
    if (reach) {
      card(new PlaneGeometry(2.4 + reach * 0.24, reach * 1.35).rotateX(-Math.PI / 2).translate(x * 1.25, 0.032, z + reach * 0.66), 0.15, 0.12, 0.075);
      card(new PlaneGeometry(1.1 + reach * 0.1, reach * 0.92).rotateX(-Math.PI / 2).translate(x * 1.1, 0.038, z + reach * 0.46), 0.34, 0.28, 0.18);
    }
  }
  for (const [x, y, z] of rear) {
    card(new PlaneGeometry(0.42, 0.42).rotateY(Math.PI).translate(x, y, z), 0.75, 0.035, 0.022);
    card(new PlaneGeometry(0.14, 0.14).rotateY(Math.PI).translate(x, y, z - 0.01), 2.6, 0.12, 0.06);
    card(new PlaneGeometry(1.35, 2.1).rotateX(-Math.PI / 2).translate(x, 0.032, z - 0.95), 0.085, 0.006, 0.004);
  }
  return mergeGeometries(parts);
}

/** Half a ball with a rim: a scooter rider's helmet. */
const SHELL: [number, number][] = [[0.126, 0], [0.137, 0.02], [0.142, 0.08], [0.118, 0.15], [0.062, 0.195], [0, 0.205]];
export const helmet = ([x, y, z]: [number, number, number], sides = 14, profile = SHELL) => lathe(profile, sides).rotateX(-0.3).scale(0.95, 1, 1.12).translate(x, y, z);

const SCOOTER_COLOURS: Tint[] = [0.03, [0.3, 0.025, 0.04], [0.07, 0.14, 0.3], 0.8, 0.13];
const SILVER: Tint = [.58,.63,.68];
const WHITE: Tint = 1.18;
const CAR_COLOURS: Record<CarShape,Tint> = {
  hatch:[.69,.026,.037],sedan:[.26,.32,.39],van:WHITE,mpv:[.38,.25,.17],classic:[1.19,1.02,.71],
};

const CROWD: Kind[] = ["bus", "auto", "auto", "auto", "auto", "auto", "car", "car", "car", "car", "scooter", "scooter", "scooter", "scooter", "scooter", "carrier"];

/** Paint for things on wheels, and the additive glow of their lamps. */
export function paintwork(_evening = false): { coat: MeshStandardNodeMaterial; shine: MeshBasicNodeMaterial } {
  const coat = new MeshStandardNodeMaterial();
  const base: Node = vertexColor(), own: Node = attribute("own", "vec3"), kind: Node = uv();
  const mud: Node = smoothstep(0.75, 0.15, (positionGeometry as Node).y).mul(0.45);
  coat.colorNode = vec4(mix(base.rgb.mul(mix(vec3(1), own, kind.y)), vec3(0.06, 0.045, 0.032), mud).mul(canopy()), 1);
  coat.roughnessNode = mix(kind.x, float(0.9), mud);
  coat.metalnessNode = float(0);

  const shine = new MeshBasicNodeMaterial();
  shine.transparent = true;
  shine.depthWrite = false;
  shine.blending = AdditiveBlending;
  shine.fog = false;
  const centre: Node = uv().sub(0.5).mul(2);
  shine.colorNode = vec4((vertexColor() as Node).rgb.mul(pow(centre.length().min(1).oneMinus(), 1.85)).mul(mix(float(0.20), float(1.95), clockNightUniform())), 1);
  return { coat, shine };
}

export interface Traffic extends Part {
  /** For the scooters of the player. */
  coat: Material;
  shine: Material;
  vehicles: readonly Vehicle[];
  /** Solid shapes to move with the vehicles, in the same order. */
  solids: Collider[];
  /** Move the street's fixed parking colliders into the live fleet. */
  joinParking(parts: Part[]): void;
  /** Start the cabin rendering after menu and riding cameras have moved. */
  startCabins(): { update(dt: number, time: number): void; read(): CabinStats };
}


// Moving and parked vehicles use the same paintwork batches. Only moving entries have headlight cards.
export type Shape = "auto" | "bus" | "carrier" | CarShape;
type LegacyPose = "rest" | "drive" | "hold";
type Seat = {
  at: Point3;
  pose: SeatedPose;
  seed: number;
  khaki?: boolean;
  mirror?: boolean;
  turn?: number;
  sway?: boolean;
  driver?: boolean;
};
type FleetEntry = {
  shape: Shape;
  tint: Tint;
  seats: Seat[];
  transform: Matrix4;
  close: boolean;
  hero?: boolean;
  parked?: boolean;
  vehicle: Vehicle;
};
const CAR_SHAPES = Object.keys(CAR_SPECS) as CarShape[];
const SHAPES: Shape[] = ["auto","bus","carrier",...CAR_SHAPES];
const isCar = (shape: Shape): shape is CarShape => Object.hasOwn(CAR_SPECS,shape);
/** Close enough to see the glass and exterior detail. */
const RANGE = {auto:36,bus:48,carrier:32,car:34};
/** Faces and fingers of the people inside are smaller than a pixel beyond this. */
const FACES = 18;

export const MODELS: Record<Shape | "scooter" | "motorcycle",VehicleModel> = {
  auto: {height:1.7,door:.15,eye:[0,1.30,.15],drive:{half:{x:.65,y:.52,z:1.315},base:2,rear:.916,top:11,gas:3.6,brake:6,reverse:2,lock:.53,grip:4,slide:.42}},
  bus: {height:3.1,door:3.55,eye:[-.74,2.34,4.12],drive:{half:{x:1.25,y:.56,z:5.25},base:6.3,rear:3.1,top:12,gas:2.6,brake:5,reverse:1.7,lock:.49,grip:3,slide:.16}},
  carrier: {height:1.845,door:.95,eye:[-.364,1.53,.73],drive:{half:{x:.75,y:.52,z:1.92},base:2.1,rear:.965,top:12,gas:3.2,brake:6.6,reverse:2.3,lock:.51,grip:3.8,slide:.4}},
  scooter: {height:1.16,door:-.18,eye:[0,1.52,-.27],drive:{half:{x:.36,y:.45,z:.94},base:AXLE.front-AXLE.rear,rear:-AXLE.rear,top:19.5,gas:5.2,brake:8.5,reverse:2.8,lock:.62,grip:5.8,slide:.38}},
  motorcycle: {height:1.052,door:-.20,eye:[0,1.49,-.26],drive:{half:{x:.36,y:.45,z:1},base:BIKE_BASE,rear:.619,top:19.5,gas:5.2,brake:8.5,reverse:1.2,lock:.62,grip:5.8,slide:.38}},
  ...Object.fromEntries(CAR_SHAPES.map(shape=>{
    const {size:[length,width,height,base],hip,rear}=CAR_SPECS[shape];
    return [shape,{height,door:hip[2]+.15,eye:[hip[0],hip[1]+.57,hip[2]-.1],
      drive:{half:{x:width/2,y:.52,z:length/2},base,rear,top:15,gas:4.5,brake:8,reverse:2.7,lock:.51,grip:5.4,slide:.72}}];
  })) as Record<CarShape,VehicleModel>,
};

const HOLD: Point3 = [.153,.488,.172];
const BUS_SEATS: readonly [number, number, SeatedPose, number, boolean][] = [
  [-.88, 2.95, "grab", 4, false],
  [.88, 1.90, "doze", 0, false],
  [-.86, .85, "phone", 5, false],
  [.58, -.22, "grab", 1, true],
  [-.88, -.22, "doze", 3, true],
  [-.86, -2.36, "phone", 2, false],
  [-.88, -3.42, "grab", 4, true],
  [.55, -4.76, "phone", 1, false],
  [-.48, -4.76, "doze", 5, true],
];

function seatsFor(shape: Shape, i: number, parked: boolean): Seat[] {
  if (shape === "auto") return [
    {at:[0,.708,.063],pose:"handlebar",seed:parked?0:i*7+1,khaki:true,driver:true},
    ...(parked ? [] : [
      {at:[.267,.705,-.873],pose:i%3===0?"phone":i%3===1?"doze":"grab",seed:i*11+3,turn:.08} satisfies Seat,
      ...(i % 2 ? [] : [{at:[-.265,.701,-.895],pose:i%4===0?"doze":"phone",seed:i*13+5,mirror:true,turn:-.09} satisfies Seat]),
    ]),
  ];
  if (shape === "bus") return [
    {at:[-.74,1.615,4.30],pose:"wheel",seed:i*6+0,driver:true},
    {at:[.84,1.56,-3.42],pose:"phone",seed:i*6+2,khaki:true,turn:-.58},
    {at:[1.056,1.612,2.88],pose:"window",seed:i*6+3,sway:true},
    {at:[1.055,1.612,-1.32],pose:"window",seed:i*6+1,sway:true},
    ...BUS_SEATS.map(([x,z,pose,arch,mirror],n): Seat => ({
      at:[x,1.545,z],pose,seed:arch+(i+n+1)*6,mirror,turn:((n%3)-1)*.10,
    })),
  ];
  return [{
    at:shape === "carrier" ? [-.364,.91,.907] : CAR_SPECS[shape].hip,
    pose:parked?"phone":"wheel",
    seed:shape==="carrier"?2:i*5+(shape==="sedan"?1:3),
    khaki:shape==="carrier",
    turn:parked?.08:0,
    driver:true,
  }];
}

type Wheel = {at: Point3; radius: number; width: number; front: boolean};
function wheelLayout(shape: Shape): Wheel[] {
  const {drive:{base,rear,half}}=MODELS[shape];
  const [radius,track,width] = isCar(shape)
    ? [CAR_SPECS[shape].radius,CAR_SPECS[shape].track,CAR_SPECS[shape].tyre]
    : {auto:[.231,.574,.12],bus:[.488,1.061,.37],carrier:[.273,.635,.174]}[shape];
  return [false,true].flatMap(front=>(front&&shape==="auto"?[0]:[-track,track]).map(x=>({
    at:[x,radius,front?base-rear:-rear],radius,width:Math.min(width,half.x),front,
  })));
}

export function vehicleGeometry(shape: Shape, far: boolean, splitWheels = false) {
  const parts: BufferGeometry[] = [], panes: BufferGeometry[] = [];
  const wheels=splitWheels?wheelLayout(shape).map(w=>({...w,parts:[] as BufferGeometry[]})):[];
  const add: Add = (surface,g,tint = 1) => {
    const part=dress(surface,g,tint);
    if(wheels.length && ["rubber","metalDark","wallGrey"].includes(surface)){
      g.computeBoundingBox();
      const {min,max}=g.boundingBox!;
      const w=wheels.find(({at:[x,y,z],radius,width})=>
        Math.max(x-min.x,max.x-x)<width*.63 && Math.max(y-min.y,max.y-y)<radius+.001 &&
        Math.max(z-min.z,max.z-z)<radius+.001);
      if(w){w.parts.push(part.translate(-w.at[0],-w.at[1],-w.at[2]));return;}
    }
    parts.push(part);
  };
  const glaze: Glaze | undefined = far ? undefined : (g) => void panes.push(prepare(g));
  if (shape === "auto") autoBody(add,far,glaze);
  else if (shape === "bus") privateBus(add,far,glaze);
  else if (shape === "carrier") goods(add,far,glaze);
  else car(add,shape,OWN,far,glaze);
  const body = mergeGeometries(parts);
  const glass = panes.length ? mergeGeometries(panes) : null;
  body.computeBoundingBox();
  return {body,glass,wheels:wheels.map(w=>({...w,geometry:mergeGeometries(w.parts)}))};
}

/** Seated adult figure geometry (exported for offline vehicle checks; defaults to far LOD). */
export function cabinFigure(pose: LegacyPose, far = true): BufferGeometry {
  const mapped: SeatedPose = pose === "drive" ? "handlebar" : pose === "hold" ? "window" : "doze";
  const g = seatedFigure({
    pose: mapped,
    seed: pose === "drive" ? 0 : pose === "hold" ? 3 : 1,
    far,
    khaki: pose === "drive",
  }).toNonIndexed();
  const count = g.getAttribute("position").count;
  g.setAttribute("own", new BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  return g;
}

/**
 * Single-draw-call indexed mesh holding all seated people for one LOD (near or far).
 * Colours, roughness UVs and own-mask are written once at startup; static parked seats
 * transform once, and only moving or swaying figures update per frame.
 */
function seatedBatch(object: Group, coat: Material, templates: BufferGeometry[], name: string) {
  let totalVerts = 0;
  let totalIndices = 0;
  const slots = templates.map((g) => {
    const pos = g.getAttribute("position").array as Float32Array;
    const nrm = g.getAttribute("normal").array as Float32Array;
    const col = g.getAttribute("color").array as Float32Array;
    const uvArr = g.getAttribute("uv").array as Float32Array;
    const idx = g.index!.array;
    const vOff = totalVerts;
    totalVerts += pos.length / 3;
    totalIndices += idx.length;
    return { pos, nrm, col, uv: uvArr, idx, vOff, baked: false };
  });

  const posArr = new Float32Array(totalVerts * 3);
  const nrmArr = new Float32Array(totalVerts * 3);
  const colArr = new Float32Array(totalVerts * 3);
  const uvOut = new Float32Array(totalVerts * 2);
  const ownArr = new Float32Array(totalVerts * 3).fill(1);
  const idxArr = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  for (const s of slots) {
    colArr.set(s.col, s.vOff * 3);
    uvOut.set(s.uv, s.vOff * 2);
    posArr.set(s.pos, s.vOff * 3);
    nrmArr.set(s.nrm, s.vOff * 3);
  }

  const geometry = new BufferGeometry();
  const posAttr = new BufferAttribute(posArr, 3).setUsage(DynamicDrawUsage);
  const nrmAttr = new BufferAttribute(nrmArr, 3).setUsage(DynamicDrawUsage);
  const idxAttr = new BufferAttribute(idxArr, 1).setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", posAttr);
  geometry.setAttribute("normal", nrmAttr);
  geometry.setAttribute("color", new BufferAttribute(colArr, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvOut, 2));
  geometry.setAttribute("own", new BufferAttribute(ownArr, 3));
  geometry.setIndex(idxAttr);
  geometry.setDrawRange(0, 0);

  const mesh = new Mesh(geometry, coat);
  mesh.name = name;
  // Lift geometry +1 m locally and shift mesh -1 m so paintwork's low-Y road-mud blend stays 0 on people.
  mesh.position.y = -1;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.layers.set(NOT_MIRRORED);
  object.add(mesh);

  const activeOrder = new Int32Array(slots.length).fill(-1);
  let prevCount = 0;
  let cursor = 0;
  let geoDirty = false;
  let idxDirty = false;

  return {
    begin() {
      cursor = 0;
      geoDirty = false;
      idxDirty = false;
    },
    put(slotIndex: number, at: Matrix4, dynamic: boolean) {
      const slot = slots[slotIndex];
      if (dynamic || !slot.baked) {
        slot.baked = true;
        geoDirty = true;
        const e = at.elements;
        const e0 = e[0], e1 = e[1], e2 = e[2];
        const e4 = e[4], e5 = e[5], e6 = e[6];
        const e8 = e[8], e9 = e[9], e10 = e[10];
        const e12 = e[12], e13 = e[13] + 1, e14 = e[14];
        const sp = slot.pos, sn = slot.nrm;
        let o = slot.vOff * 3;
        for (let i = 0; i < sp.length; i += 3) {
          const x = sp[i], y = sp[i + 1], z = sp[i + 2];
          posArr[o] = e0 * x + e4 * y + e8 * z + e12;
          posArr[o + 1] = e1 * x + e5 * y + e9 * z + e13;
          posArr[o + 2] = e2 * x + e6 * y + e10 * z + e14;
          const nx = sn[i], ny = sn[i + 1], nz = sn[i + 2];
          nrmArr[o] = e0 * nx + e4 * ny + e8 * nz;
          nrmArr[o + 1] = e1 * nx + e5 * ny + e9 * nz;
          nrmArr[o + 2] = e2 * nx + e6 * ny + e10 * nz;
          o += 3;
        }
      }
      if (activeOrder[cursor] !== slotIndex) {
        activeOrder[cursor] = slotIndex;
        idxDirty = true;
      }
      cursor++;
    },
    end() {
      if (cursor !== prevCount) {
        prevCount = cursor;
        idxDirty = true;
      }
      if (idxDirty) {
        let n = 0;
        for (let k = 0; k < cursor; k++) {
          const slot = slots[activeOrder[k]];
          const src = slot.idx, base = slot.vOff;
          for (let j = 0; j < src.length; j++) idxArr[n++] = src[j] + base;
        }
        geometry.setDrawRange(0, n);
        idxAttr.needsUpdate = true;
      }
      if (geoDirty) {
        posAttr.needsUpdate = true;
        nrmAttr.needsUpdate = true;
      }
    },
  };
}

type CabinStats = {near:number; far:number; people:number; holding:number; glassTriangles:number; hero:"near"|"far"; hullTriangles:number};

function batchMesh(object: Group,g: BufferGeometry,m: Material,capacity: number,name: string,shadows = false) {
  const mesh = new InstancedMesh(g,m,capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = shadows;
  mesh.name = name;
  object.add(mesh);
  return mesh;
}

function colourBatch(object: Group,g: BufferGeometry,m: Material,capacity: number,name: string,shadows: boolean) {
  const own = new InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(DynamicDrawUsage);
  g.setAttribute("own",own);
  const mesh = batchMesh(object,g,m,capacity,name,shadows);
  let count = 0;
  return {
    mesh,
    begin() {count=0;},
    put(at: Matrix4,tint: Tint) {
      mesh.setMatrixAt(count,at);
      if(typeof tint==="number") own.setXYZ(count,tint,tint,tint);
      else own.setXYZ(count,...tint);
      count++;
    },
    end() {
      mesh.count=count;
      if(count) mesh.instanceMatrix.needsUpdate=own.needsUpdate=true;
    },
  };
}

function animatedBody(object: Group, coat: Material, name: string, capacity: number, body: BufferGeometry,
  wheels: (Pick<Wheel,"at"|"radius"|"front"> & {geometry:BufferGeometry})[]) {
  const hull=colourBatch(object,body,coat,capacity,`${name} body`,true);
  const rolling=wheels.map(w=>({...w,batch:colourBatch(object,w.geometry,coat,capacity,`${name} wheel`,true)}));
  const turn=new Matrix4(), spin=new Matrix4(), world=new Matrix4();
  return {
    begin(){hull.begin();for(const w of rolling) w.batch.begin();},
    put(at:Matrix4,tint:Tint,v:Vehicle){
      hull.put(at,tint);
      for(const w of rolling){
        const angle=w.front?v.wheels?.spin:v.wheels?.rearSpin;
        turn.makeRotationY(w.front?v.wheels?.steer??0:0)
          .multiply(spin.makeRotationX((angle??0)/w.radius)).setPosition(...w.at);
        w.batch.put(world.multiplyMatrices(at,turn),tint);
      }
    },
    end(){hull.end();for(const w of rolling) w.batch.end();},
  };
}

/** Thin real glazing in a single draw. Normals rotate with the vehicle, so grazing angles reflect more sky. */
function glazing(object: Group, capacity: number) {
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(capacity*3),3).setUsage(DynamicDrawUsage);
  const normal = new BufferAttribute(new Float32Array(capacity*3),3).setUsage(DynamicDrawUsage);
  geometry.setAttribute("position",position);
  geometry.setAttribute("normal",normal);
  const material = new MeshBasicNodeMaterial({color:new Color("#657d86"),transparent:true,depthWrite:false});
  const grazing = pow(float(1).sub(normalView.dot(positionViewDirection).abs()),2);
  const sky = smoothstep(-.18,.52,(normalWorld as Node).y);
  material.colorNode=vec4(mix(vec3(.12,.19,.21),vec3(.48,.67,.83),sky.mul(.68).add(grazing.mul(.28))),1);
  material.opacityNode=grazing.mul(.43).add(.22);
  const mesh = new Mesh(geometry,material);
  mesh.name = "Cabin glazing";
  mesh.frustumCulled = false;
  mesh.layers.set(NOT_MIRRORED);
  object.add(mesh);
  let n = 0;
  return {
    begin() {n=0;},
    put(g: BufferGeometry, at: Matrix4) {
      const e=at.elements, p=g.getAttribute("position").array, v=g.getAttribute("normal").array;
      for(let i=0;i<p.length;i+=3){
        const x=p[i], y=p[i+1], z=p[i+2], nx=v[i], ny=v[i+1], nz=v[i+2];
        position.setXYZ(n,e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]);
        normal.setXYZ(n++,e[0]*nx+e[4]*ny+e[8]*nz,e[1]*nx+e[5]*ny+e[9]*nz,e[2]*nx+e[6]*ny+e[10]*nz);
      }
    },
    end() {
      geometry.setDrawRange(0,n);
      if(n) position.needsUpdate=normal.needsUpdate=true;
      return n/3;
    },
  };
}

/** One shared material for all bus lettering, with a backlit Malayalam/English destination board. */
function busSignMaterial(_evening = false): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -12,
  });
  const map = busSignTexture();
  const sample: Node = texture(map, uv());
  const isBoard: Node = smoothstep(0.74, 0.76, (uv() as Node).y);
  material.colorNode = vec4(sample.rgb, 1);
  material.opacityNode = sample.a;
  material.emissiveNode = sample.rgb.mul(sample.a).mul(isBoard).mul(mix(float(0.45), float(1.7), clockNightUniform()));
  material.roughnessNode = float(0.42);
  material.metalnessNode = float(0);
  return material;
}

function buildCabins(object: Group, coat: Material, entries: FleetEntry[], camera: Context["camera"], evening: boolean) {
  // The detailed hull can also be seen from the driver's seat.
  const cabinCoat = new MeshPhysicalNodeMaterial({side:DoubleSide});
  const shared = coat as MeshStandardNodeMaterial;
  cabinCoat.colorNode=shared.colorNode;
  cabinCoat.roughnessNode=shared.roughnessNode;
  cabinCoat.metalnessNode=shared.metalnessNode;
  cabinCoat.clearcoatNode=(uv() as Node).y.mul(.42);
  cabinCoat.clearcoatRoughness=.25;
  const variants = SHAPES.map(shape => {
    const list = entries.filter(e => e.shape === shape);
    const near = vehicleGeometry(shape,false), far = vehicleGeometry(shape,true);
    const driven = vehicleGeometry(shape,false,true);
    return {shape,list,glass:near.glass!,
      near:colourBatch(object,near.body,cabinCoat,list.length,`Fleet ${shape} near`,true),
      far:colourBatch(object,far.body,coat,list.length,`Fleet ${shape} far`,true),
      driven:animatedBody(object,cabinCoat,`Driven ${shape}`,list.length,driven.body,driven.wheels),
    };
  });
  const busCount = entries.filter(e => e.shape === "bus").length;
  const busSigns = busCount && typeof document !== "undefined"
    ? batchMesh(object, busSignGeometry(), busSignMaterial(evening), busCount, "Fleet bus signs", false)
    : null;
  // Build every seated figure's near and far geometry once, packed into 2 draw calls total.
  const seatSlots = new Map<Seat, number>();
  const nearTemplates: BufferGeometry[] = [];
  const farTemplates: BufferGeometry[] = [];
  for (const entry of entries) {
    for (const seat of entry.seats) {
      seatSlots.set(seat, nearTemplates.length);
      const opts = { pose: seat.pose, seed: seat.seed, khaki: seat.khaki, mirror: seat.mirror };
      nearTemplates.push(seatedFigure({ ...opts, far: false }));
      farTemplates.push(seatedFigure({ ...opts, far: true }));
    }
  }
  const nearPeople = seatedBatch(object, coat, nearTemplates, "Cabin people near");
  const farPeople = seatedBatch(object, coat, farTemplates, "Cabin people far");

  const glass = glazing(object,variants.reduce((sum,v)=>sum+v.list.length*v.glass.getAttribute("position").count,0));
  const frustum = new Frustum(), projection = new Matrix4(), local = new Matrix4(), world = new Matrix4(), sphere = new Sphere();
  const stats: CabinStats = {near:0,far:0,people:0,holding:0,glassTriangles:0,hero:"far",hullTriangles:0};
  return {
    // Initialise all batches before the renderer compiles their shaders, including zero-count ones.
    draw(time: number, detail: boolean) {
      stats.near=stats.far=stats.people=stats.holding=stats.hullTriangles=0;
      stats.hero="far";
      if(detail) {
        camera.updateMatrixWorld();
        frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
          camera.coordinateSystem,camera.reversedDepth);
      }
      glass.begin();
      nearPeople.begin();
      farPeople.begin();
      let signCount = 0;
      for(const variant of variants){
        const {shape,list,near,far,driven}=variant;
        near.begin();
        far.begin();
        driven.begin();
        for(let i=0;i<list.length;i++){
          const entry=list[i];
          const m=entry.transform.elements;
          // The menu lowers the original moving instance matrix to clear its portrait corridor.
          if(m[13] < -100) continue;
          const dx=m[12]-camera.position.x, dz=m[14]-camera.position.z;
          const distSq=dx*dx+dz*dz;
          const threshold=RANGE[isCar(shape)?"car":shape]+(entry.close?3:0);
          sphere.radius=shape==="bus"?5.58:shape==="mpv"?2.65:2.42;
          sphere.center.set(m[12],m[13]+(shape==="bus"?1.55:.85),m[14]);
          const inView=!detail || frustum.intersectsSphere(sphere);
          if(light && detail && (!inView && distSq>28*28 || distSq>115*115)) continue;
          entry.close=detail && inView && (entry.vehicle.borrowed || !light && distSq<threshold*threshold);
          if(entry.hero && entry.close) stats.hero="near";
          const batch=entry.close?near:far;
          if(entry.close&&entry.vehicle.borrowed) driven.put(entry.transform,entry.tint,entry.vehicle);
          else batch.put(entry.transform,entry.tint);
          stats.hullTriangles+=batch.mesh.geometry.getAttribute("position").count/3;
          if(entry.vehicle.borrowed||entry.vehicle.struck||entry.vehicle.left!==undefined) entry.parked=false;
          const withoutDriver=!entry.vehicle.occupied||!!entry.vehicle.wheels&&!entry.vehicle.guest;
          if(!entry.close){
            stats.far++;
            // Far vehicles render far figures (~250 tris each) when in view and within 95 m.
            if(inView && distSq < 42*42 && (shape==="auto" || shape==="bus")){
              for(const [n,seat] of entry.seats.entries()){
                if(seat.driver && withoutDriver || entry.vehicle.seated?.includes(n)) continue;
                const [x,y,z]=seat.at;
                local.makeRotationY(seat.turn??0).setPosition(x,y,z);
                farPeople.put(seatSlots.get(seat)!,world.multiplyMatrices(entry.transform,local),!entry.parked);
              }
            }
            continue;
          }
          if(shape==="bus" && busSigns) busSigns.setMatrixAt(signCount++,entry.transform);
          stats.near++;
          glass.put(variant.glass,entry.transform);
          const people=distSq<FACES*FACES?nearPeople:farPeople;
          for(const [n,seat] of entry.seats.entries()){
            if(seat.driver && withoutDriver || entry.vehicle.seated?.includes(n)) continue;
            const [x,y,z]=seat.at;
            if(seat.sway){
              const sway=Math.sin(time*2.05+i*.73+z)*.057;
              local.makeRotationZ(sway);
              const c=local.elements[0], s=local.elements[1];
              local.setPosition(x+HOLD[0]*(1-c)+HOLD[1]*s,y+HOLD[1]*(1-c)-HOLD[0]*s,z);
              stats.holding++;
            }else local.makeRotationY(seat.turn??0).setPosition(x,y,z);
            people.put(seatSlots.get(seat)!,world.multiplyMatrices(entry.transform,local),!entry.parked || !!seat.sway);
            stats.people++;
          }
        }
        near.end();
        far.end();
        driven.end();
      }
      if(busSigns){
        busSigns.count=signCount;
        if(signCount) busSigns.instanceMatrix.needsUpdate=true;
      }
      stats.glassTriangles=glass.end();
      nearPeople.end();
      farPeople.end();
    },
    read:()=>({...stats}),
  };
}

/** The simulation and its physical footprint keep the original routes, counts and spacing. */
export async function createTraffic(ctx: Context, walkers: () => Iterable<Walker>, zebra?: Zebra): Promise<Traffic> {
  const object = new Group();
  const { all, step } = createDrive(CROWD, random(5), zebra);
  const { coat, shine } = paintwork(ctx.params.time === "evening");
  const rider = await loadRider("Male_Adult_11", {
    hips:[0,.93,-.32],left:[.29,1.02,.385],right:[-.29,1.02,.385],lean:.12,
  }, [.6,.45,.36]);
  const entries: FleetEntry[] = [];
  const parking: {x:number;z:number}[]=[];
  const scooterTints=new Map<Vehicle,Tint>();
  let parkedBike: Vehicle | undefined;
  function park(kind:Kind, p:typeof autorickshaw, model:VehicleModel, occupied:boolean){
    const {x,z,y=0,yaw}=p;
    const v:Vehicle={id:all.length,kind,x,z,y,yaw,model,parked:true,occupied,
      route:all[0].route,s:0,v:0,push:0,mood:0,waited:0,behind:-1,
      spots:Array.from({length:Math.ceil(model.drive.half.z/model.drive.half.x)},()=>({x,z}))};
    footprint(v);
    all.push(v);
    parking.push(p);
    return v;
  }
  const addParked = (shape: Shape, p: typeof autorickshaw, tint: Tint, occupied: boolean, hero = false) => {
    const v=park(isCar(shape)?"car":shape,p,MODELS[shape],occupied);
    entries.push({shape,tint,seats:seatsFor(shape,0,true).filter(seat=>occupied||seat.driver),hero,parked:true,
      transform:atPlace([p.x,p.y??0,p.z],p.yaw),close:false,vehicle:v});
  };
  addParked("auto",autorickshaw,1,true,true);
  for(const p of autoStand) addParked("auto",p,1,false);
  addParked("bus",bus,1,true);
  addParked("carrier",carrier,1,false);
  for(const [i,p] of cars.entries()) addParked(i===0?"classic":"hatch",p,i===0?[1.19,1.02,.71]:SILVER,i===1);
  for(const {at,colour} of rows){
    const x=at.elements[12],y=at.elements[13],z=at.elements[14],yaw=Math.atan2(at.elements[8],at.elements[10]);
    scooterTints.set(park("scooter",{x,y,z,yaw},MODELS.scooter,false),colour);
  }
  const rand=random(61), cornerTints:Tint[]=[.13,.025,1.1,[.3,.025,.04],.08,.06];
  for(const [i,p] of scooters.entries()){
    const yaw=p.yaw+rand(-.12,.12),x=p.x+rand(-.05,.05),z=p.z+rand(-.05,.05);
    rand(.07,.13); // Keep the same positions as the original parked row.
    const parked=park("scooter",{...p,x,z,yaw},i===scooters.length-1?MODELS.motorcycle:MODELS.scooter,false);
    if (i===scooters.length-1) parkedBike=parked;
    scooterTints.set(parked,cornerTints[i]);
  }

  const groups = [...new Set(CROWD)].map(name => {
    const list=all.filter(v=>v.kind===name);
    const street = name === "scooter" ? null : list.map((v,i) => {
      if(v.parked) return entries.find(e=>e.vehicle===v)!;
      const shape: Shape = name === "car" ? CAR_SHAPES[i] : name;
      v.model=MODELS[shape];v.occupied=true;footprint(v);
      const entry: FleetEntry = {shape,tint:isCar(shape)?CAR_COLOURS[shape]:WHITE,seats:seatsFor(shape,i,false),
        transform:new Matrix4(),close:false,vehicle:v};
      entries.push(entry);
      return entry;
    });
    const meshes: InstancedMesh[] = [], riderMeshes:InstancedMesh[]=[];
    let scooterBody:ReturnType<typeof colourBatch>|undefined, scooterFar:ReturnType<typeof colourBatch>|undefined;
    let scooterDrive:ReturnType<typeof animatedBody>|undefined, bikeDrive:ReturnType<typeof animatedBody>|undefined;
    const make = (g: BufferGeometry,m: Material,shadow = false) =>
      batchMesh(object,g,m,list.length,`traffic-${name}`,shadow);
    if (name === "scooter") {
      for(const v of list) if(!v.model){v.model=MODELS.scooter;v.occupied=true;footprint(v);}
      const parts = [...scooterParts(false,true)].map(([surface,g])=>dress(surface,g,surface==="paint"?OWN:1));
      scooterBody=colourBatch(object,mergeGeometries(parts),coat,list.length,"Scooter near",true);
      const lite=mergeGeometries([...scooterParts(true,true)].map(([surface,g])=>dress(surface,g,surface==="paint"?OWN:1)));
      scooterFar=colourBatch(object,lite,coat,list.length,"Scooter far",true);
      const bike:BufferGeometry[]=[];
      motorcycle((surface,g,tint)=>void bike.push(dress(surface,g,tint??1)),!!light,false);
      const bikeWheels=[false,true].map(front=>{
        const parts:BufferGeometry[]=[];
        motorcycleWheel((surface,g,tint)=>void parts.push(dress(surface,g,tint??1)),0,.309,!!light);
        return {at:[0,.309,front?.617:-.619] as Point3,radius:.309,front,geometry:mergeGeometries(parts)};
      });
      bikeDrive=animatedBody(object,coat,"Commuter motorcycle",1,mergeGeometries(bike),bikeWheels);
      const looseBody:BufferGeometry[]=[];
      const add:Add=(surface,g,tint=1)=>void looseBody.push(dress(surface,g,surface==="paint"?OWN:tint));
      shell(light?"far":"parked",add,add);
      numberPlate(add,.536,-.922,-1,"5831",!!light,.205);
      const wheels=[false,true].map(front=>{
        const radius=front?AXLE.frontRadius:AXLE.rearRadius,parts:BufferGeometry[]=[];
        scooterWheel(light?"far":"parked",(surface,g,tint=1)=>void parts.push(dress(surface,g,tint)),radius);
        return {at:[0,radius,front?AXLE.front:AXLE.rear] as Point3,radius,front,geometry:mergeGeometries(parts)};
      });
      scooterDrive=animatedBody(object,coat,"Driven scooter",list.length,mergeGeometries(looseBody),wheels);
      const helmets=dress("paint",helmet(rider.head.clone().add(new Vector3(0,.075,.02)).toArray()),OWN);
      const paints = new Float32Array(list.length*3);
      for(const [i,v] of list.entries()){
        const tint=scooterTints.get(v)??SCOOTER_COLOURS[i%SCOOTER_COLOURS.length];
        paints.set(typeof tint==="number"?[tint,tint,tint]:tint,i*3);
      }
      helmets.setAttribute("own",new InstancedBufferAttribute(paints,3));
      const headgear=make(helmets,coat,true);
      meshes.push(headgear);riderMeshes.push(headgear);
      for (const m of rider.meshes) {
        const mesh=make(m.geometry,m.material,true);
        mesh.layers.set(NOT_MIRRORED);
        meshes.push(mesh);
        riderMeshes.push(mesh);
      }
    }
    const { length, half } = SIZE[name];
    const patch=make(prepare(contact(half*2+.5,length+.5)),ctx.look.surface("contact"));
    const lamps = name === "car"
      ? CAR_SHAPES.filter(shape=>street?.some(entry=>entry.shape===shape)).map(shape=>{
          const spec=CAR_SPECS[shape], nose=spec.size[0]/2;
          const [headY,headX,tailY]=spec.lamps;
          return {shape,mesh:make(lights({
            front:[[-headX,headY,nose+.032],[headX,headY,nose+.032]],
            rear:[[-spec.size[1]*.36,tailY,-nose-.027],[spec.size[1]*.36,tailY,-nose-.027]],reach:9,
          }),shine)};
        })
      : [{shape:name,mesh:make(lights(LAMPS[name]),shine)}];
    meshes.push(patch,...lamps.map(lamp=>lamp.mesh));
    return {list,meshes,patch,lamps,street,scooterBody,scooterFar,scooterDrive,bikeDrive,riderMeshes};
  });

  const solids: Collider[] = all.map(v => {
    const {height,drive:{half}}=v.model!;
    return {center:[v.x,(v.y??0)+(height+.21)/2,v.z],half:[half.x,(height-.21)/2,half.z],yaw:v.yaw};
  });
  const matrix=new Matrix4(), hidden=new Matrix4().makeTranslation(0,-200,0);
  const at=new Vector3(), turn=new Quaternion(), euler=new Euler(), one=new Vector3(1,1,1);
  const cabins=buildCabins(object,coat,entries,ctx.camera,ctx.params.time==="evening");
  // Keep all variants for shader preparation. Once driving, skip submissions for empty
  // batches (especially the spare wheels and bodies reserved for borrowed vehicles).
  const batches=object.children.filter((o):o is InstancedMesh=>o instanceof InstancedMesh);
  let live=false;
  function draw(time: number): void {
    for(const {list,meshes,lamps,street,scooterBody,scooterFar,scooterDrive,bikeDrive,riderMeshes} of groups){
      scooterBody?.begin();
      scooterFar?.begin();
      scooterDrive?.begin();
      bikeDrive?.begin();
      for(let i=0;i<list.length;i++){
        const v=list[i], shake=Math.min(1,Math.abs(v.v)/6)*(v.kind==="bus"?.5:1);
        const dip=Math.max(-.03,Math.min(.03,-v.push*.006))+Math.sin(time*7+v.id*3)*.0025*shake;
        const suspension=v.wheels;
        const parkedLean=v.kind==="scooter"&&!v.occupied&&!v.borrowed;
        const roll=suspension?suspension.lean*(v.kind==="scooter"?1:.16)
          :parkedLean?.08:Math.sin(time*4.3+v.id*5)*.005*shake;
        turn.setFromEuler(euler.set(suspension?.pitch??dip,v.yaw,roll,"YXZ"));
        matrix.compose(at.set(v.x,v.y??0,v.z),turn,one);
        const bike=v===parkedBike;
        const farScooter=light || Math.hypot(v.x-ctx.camera.position.x,v.z-ctx.camera.position.z)>27;
        if (scooterBody && scooterFar) {
          const tint=scooterTints.get(v)??SCOOTER_COLOURS[i%SCOOTER_COLOURS.length];
          if(bike) bikeDrive?.put(matrix,1,v);
          else if(v.borrowed) scooterDrive?.put(matrix,tint,v);
          else (farScooter?scooterFar:scooterBody).put(matrix,tint);
        }
        for(const mesh of meshes){
          const isLamp=lamps.find(lamp=>lamp.mesh===mesh);
          const wrongCar=isLamp && v.kind==="car" && street?.[i].shape!==isLamp.shape;
          const hide=wrongCar||isLamp&&(v.parked||v.left!==undefined)&&!v.borrowed||
            riderMeshes.includes(mesh)&&!v.occupied;
          mesh.setMatrixAt(i,hide?hidden:matrix);
        }
        street?.[i].transform.copy(matrix);
      }
      for(const mesh of meshes) mesh.instanceMatrix.needsUpdate=true;
      scooterBody?.end();
      scooterFar?.end();
      scooterDrive?.end();
      bikeDrive?.end();
    }
    for(let i=0;i<all.length;i++){
      solids[i].center[0]=all[i].x;
      solids[i].center[1]=(all[i].y??0)+(all[i].wheels&&all[i].borrowed&&!all[i].guest ? .8 : (all[i].model!.height+.21)/2);
      solids[i].center[2]=all[i].z;
      solids[i].yaw=all[i].yaw;
    }
    if(!live) cabins.draw(time,false);
  }
  draw(0);
  return {
    object,vehicles:all,solids,coat,shine,
    joinParking(parts){
      for(const part of parts){
        if(part.object.name!=="fleet"&&part.object.name!=="vehicles") continue;
        part.colliders=part.colliders?.filter(({center:[x,,z]})=>!parking.some(p=>Math.hypot(p.x-x,p.z-z)<.002));
        for(const child of [...part.object.children]){
          if(child.name==="contact"||part.object.name==="vehicles"&&child instanceof InstancedMesh) part.object.remove(child);
        }
      }
      // These transforms now belong to the same moving body batches as the traffic scooters.
      rows.length=0;
    },
    startCabins() {
      live=true;
      cabins.draw(0,true);
      return {
        update(_dt,time) {
          if(all.some((v,i)=>v.wheels&&(v.x!==solids[i].center[0]||v.z!==solids[i].center[2]||v.yaw!==solids[i].yaw)))
            draw(time);
          for(const {patch,street} of groups){
            if(street) for(let i=0;i<street.length;i++) patch.getMatrixAt(i,street[i].transform);
          }
          cabins.draw(time,true);
          for(const mesh of batches) mesh.visible=mesh.count>0;
        },
        read:cabins.read,
      };
    },
    update(dt,time) {
      const steps=Math.ceil(dt/.034);
      for(let i=0;i<steps;i++) step(dt/steps,walkers());
      draw(time);
    },
  };
}
