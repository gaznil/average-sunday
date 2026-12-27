import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, Sphere, SphereGeometry, Vector3 } from "three/webgpu";
import type { Material } from "three/webgpu";
import { attribute, float, mix, normalView, positionGeometry, positionViewDirection, pow, smoothstep, texture, uv, vec3, vec4, vertexColor } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Collider, Context, Part, SurfaceName } from "../../core/types.ts";
import { NOT_MIRRORED } from "../../look/light.ts";
import { car } from "../street/car.ts";
import { busSignGeometry, busSignTexture, goods, privateBus } from "../street/fleet.ts";
import { bar, box, contact, cylinder, lathe, matrix as atPlace, prepare, random } from "../street/kit.ts";
import type { Point3, Tint } from "../street/kit.ts";
import { autoBody, scooterParts } from "../street/vehicles.ts";
import { createDrive, SIZE } from "./drive.ts";
import type { Zebra } from "./zebra.ts";
import type { Kind, Vehicle, Walker } from "./drive.ts";
import { loadRider } from "./rider.ts";
import { autorickshaw, autoStand, bus, carrier, cars } from "../street/placements.ts";
import type { Add, Glaze } from "../street/car.ts";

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

const SCOOTER_COLOURS: Tint[] = [0.03, [0.3, 0.025, 0.04], [0.07, 0.14, 0.3], 0.8, 0.13];
const SILVER: Tint = [.58,.63,.68];
const WHITE: Tint = 1.18;
const SEDAN_LAMPS: Lamps = {
  front: [[-.62,.706,2.026],[.62,.706,2.026]], rear: [[-.684,.857,-2.022],[.684,.857,-2.022]], reach: 9,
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
  /** Start the cabin rendering after menu and riding cameras have moved. */
  startCabins(): { update(dt: number, time: number): void; read(): CabinStats };
}


// Moving and parked vehicles use the same paintwork batches. Only moving entries have headlight cards.
type Shape = "auto" | "bus" | "hatch" | "sedan" | "carrier";
type Pose = "rest" | "drive" | "hold";
type Seat = { at: Point3; pose: Pose; tint: Tint; turn?: number };
type FleetEntry = {
  shape: Shape; tint: Tint; seats: Seat[]; transform: Matrix4; close: boolean; hero?: boolean;
};
const SHAPES: Shape[] = ["auto","bus","hatch","sedan","carrier"];
const RANGE: Record<Shape,number> = {auto:15,bus:19,hatch:15,sedan:15,carrier:15};

const SHIRTS: Tint[] = [[.76,.39,.17],[.24,.5,.67],[.68,.77,.65],[.59,.23,.28],[.83,.81,.69],[.35,.43,.23]];
const HOLD: Point3 = [.153,.488,.172];
const shirt = (n: number) => SHIRTS[n % SHIRTS.length];
function seatsFor(shape: Shape, i: number, parked: boolean): Seat[] {
  if (shape === "auto") return [
    {at:[0,.708,.063],pose:parked?"rest":"drive",tint:shirt(parked?0:i+2),turn:parked?-.14:0},
    ...(parked ? [] : [
      {at:[.267,.705,-.873],pose:"rest",tint:shirt(i+3),turn:.11} satisfies Seat,
      ...(i % 2 ? [] : [{at:[-.265,.701,-.895],pose:"rest",tint:shirt(i+4),turn:-.17} satisfies Seat]),
    ]),
  ];
  if (shape === "bus") return [
    {at:[-.74,1.615,4.30],pose:parked?"rest":"drive",tint:[.48,.62,.76]},
    {at:[.84,1.56,-3.42],pose:"rest",tint:[.68,.56,.34],turn:-.62},
    {at:[1.056,1.612,2.88],pose:"hold",tint:shirt(3)},
    {at:[1.055,1.612,-1.32],pose:"hold",tint:shirt(1)},
    ...[[-.88,2.95],[.88,1.90],[-.86,.85],[.58,-.22],[-.88,-.22],[-.86,-2.36],[-.88,-3.42],[.55,-4.76],[-.48,-4.76]]
      .map(([x,z],n): Seat => ({at:[x,1.545,z],pose:"rest",tint:shirt(n+i),turn:(n%3-1)*.18})),
  ];
  return [{at:[-.364,shape === "carrier" ? 1.047 : .724,shape === "carrier" ? .907 : .065],
    pose:parked?"rest":"drive",tint:shirt(i+1),turn:parked?.17:0}];
}

function vehicleGeometry(shape: Shape, far: boolean) {
  const parts: BufferGeometry[] = [], panes: BufferGeometry[] = [];
  const add: Add = (surface,g,tint = 1) => void parts.push(dress(surface,g,tint));
  const glaze: Glaze | undefined = far ? undefined : (g) => void panes.push(prepare(g));
  if (shape === "auto") autoBody(add,far,glaze);
  else if (shape === "bus") privateBus(add,far,glaze);
  else if (shape === "carrier") goods(add,far,glaze);
  else car(add,shape === "sedan",OWN,far,glaze);
  const body = mergeGeometries(parts);
  const glass = panes.length ? mergeGeometries(panes) : null;
  body.computeBoundingBox();
  return {body,glass};
}

/** One seated adult built around the hip, with interchangeable arm poses. */
export function cabinFigure(pose: Pose): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const add: Add = (surface,g,tint=1) => void parts.push(dress(surface,g,tint));
  const skin: Tint = [1.04,.51,.30];
  const limb = (a: Point3,b: Point3,w: number) => bar(a,b,w);
  add("paint", lathe([[.118,0],[.151,.037],[.149,.23],[.137,.345],[.077,.377]],7)
    .scale(1,1,.69).rotateX(-.058), OWN);
  add("rubber", box(.247,.14,.213,[0,-.022,.03]), 1.78);
  for(const s of [-1,1]){
    const elbow: Point3 = [s*.169,.213,.108];
    const hand: Point3 = pose === "drive" ? [s*.188,.268,.37] :
      pose === "hold" && s>0 ? HOLD : [s*.096,.035,.245];
    add("paint", limb([s*.121,.315,.001],elbow,.112), OWN);
    add("wallGrey", limb(elbow,hand,.066), skin);
    add("wallGrey", box(.069,.048,.085,hand), skin);
    add("rubber", limb([s*.077,-.032,.008],[s*.109,-.112,.292],.125), 1.52);
    add("rubber", limb([s*.109,-.115,.281],[s*.117,-.31,.339],.096), 1.35);
    add("metalDark", box(.095,.075,.157,[s*.117,-.303,.389]), .76);
  }
  add("wallGrey",cylinder(.046,.051,.089,7,[0,.355,.019]),skin);
  add("wallGrey",new SphereGeometry(1,8,5).scale(.09,.114,.088).translate(0,.496,.027),skin);
  add("rubber",new SphereGeometry(1,6,3,0,Math.PI*2,0,1.38).scale(.096,.121,.094).translate(0,.515,.017),.6);
  add("wallGrey",box(.038,.045,.029,[0,.491,.114]),skin);
  return mergeGeometries(parts);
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

/** Thin real glazing in a single draw. Normals rotate with the vehicle, so grazing angles reflect more sky. */
function glazing(object: Group, capacity: number) {
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(capacity*3),3).setUsage(DynamicDrawUsage);
  const normal = new BufferAttribute(new Float32Array(capacity*3),3).setUsage(DynamicDrawUsage);
  geometry.setAttribute("position",position);
  geometry.setAttribute("normal",normal);
  const material = new MeshBasicNodeMaterial({color:new Color("#a6bfcc"),transparent:true,depthWrite:false});
  material.opacityNode = pow(float(1).sub(normalView.dot(positionViewDirection).abs()),2).mul(.45).add(.205);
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
function busSignMaterial(evening: boolean): MeshStandardNodeMaterial {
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
  material.emissiveNode = sample.rgb.mul(sample.a).mul(isBoard).mul(evening ? 1.55 : 0.45);
  material.roughnessNode = float(0.42);
  material.metalnessNode = float(0);
  return material;
}

function buildCabins(object: Group, coat: Material, entries: FleetEntry[], camera: Context["camera"], evening: boolean) {
  const variants = SHAPES.map(shape => {
    const list = entries.filter(e => e.shape === shape);
    const near = vehicleGeometry(shape,false), far = vehicleGeometry(shape,true);
    return {shape,list,glass:near.glass!,
      near:colourBatch(object,near.body,coat,list.length,`Fleet ${shape} near`,true),
      far:colourBatch(object,far.body,coat,list.length,`Fleet ${shape} far`,true),
    };
  });
  const busCount = entries.filter(e => e.shape === "bus").length;
  const busSigns = busCount && typeof document !== "undefined"
    ? batchMesh(object, busSignGeometry(), busSignMaterial(evening), busCount, "Fleet bus signs", false)
    : null;
  const groups = new Map<Pose, ReturnType<typeof colourBatch>>();
  for (const pose of ["rest","drive","hold"] as const) {
    const capacity = entries.reduce((sum,e)=>sum+e.seats.filter(s=>s.pose===pose).length,0);
    const group = colourBatch(object,cabinFigure(pose),coat,capacity,`Cabin ${pose}`,false);
    group.mesh.layers.set(NOT_MIRRORED);
    groups.set(pose,group);
  }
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
      let signCount = 0;
      for(const batch of groups.values()) batch.begin();
      for(const variant of variants){
        const {shape,list,near,far}=variant;
        near.begin();
        far.begin();
        for(let i=0;i<list.length;i++){
          const entry=list[i];
          const m=entry.transform.elements;
          // The menu lowers the original moving instance matrix to clear its portrait corridor.
          if(m[13] < -100) continue;
          if(shape==="bus" && busSigns) busSigns.setMatrixAt(signCount++,entry.transform);
          const dx=m[12]-camera.position.x, dz=m[14]-camera.position.z;
          const threshold=RANGE[shape]+(entry.close?1:0);
          sphere.radius=shape==="bus"?5.58:2.38;
          sphere.center.set(m[12],shape==="bus"?1.55:.85,m[14]);
          entry.close=detail && dx*dx+dz*dz<threshold*threshold && frustum.intersectsSphere(sphere);
          if(entry.hero && entry.close) stats.hero="near";
          const batch=entry.close?near:far;
          batch.put(entry.transform,entry.tint);
          stats.hullTriangles+=batch.mesh.geometry.getAttribute("position").count/3;
          if(!entry.close){stats.far++;continue;}
          stats.near++;
          glass.put(variant.glass,entry.transform);
          for(const seat of entry.seats){
            const [x,y,z]=seat.at;
            if(seat.pose==="hold"){
              const sway=Math.sin(time*2.05+i*.73+z)*.057;
              local.makeRotationZ(sway);
              const c=local.elements[0], s=local.elements[1];
              local.setPosition(x+HOLD[0]*(1-c)+HOLD[1]*s,y+HOLD[1]*(1-c)-HOLD[0]*s,z);
              stats.holding++;
            }else local.makeRotationY(seat.turn??0).setPosition(x,y,z);
            groups.get(seat.pose)!.put(world.multiplyMatrices(entry.transform,local),seat.tint);
            stats.people++;
          }
        }
        near.end();
        far.end();
      }
      if(busSigns){
        busSigns.count=signCount;
        if(signCount) busSigns.instanceMatrix.needsUpdate=true;
      }
      stats.glassTriangles=glass.end();
      for(const batch of groups.values()) batch.end();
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
  const addParked = (shape: Shape, p: typeof autorickshaw, tint: Tint, occupied: boolean, hero = false) => {
    entries.push({shape,tint,seats:occupied?seatsFor(shape,0,true):[],hero,
      transform:atPlace([p.x,p.y??0,p.z],p.yaw),close:false});
  };
  addParked("auto",autorickshaw,1,true,true);
  for(const p of autoStand) addParked("auto",p,1,false);
  addParked("bus",bus,1,true);
  addParked("carrier",carrier,1,false);
  for(const [i,p] of cars.entries()) addParked(i===0?"sedan":"hatch",p,p.colour==="silver"?SILVER:WHITE,false);

  const groups = [...new Set(CROWD)].map(name => {
    const list=all.filter(v=>v.kind===name);
    const street = name === "scooter" ? null : list.map((_,i) => {
      const shape: Shape = name === "car" ? i%2 ? "sedan" : "hatch" : name;
      const entry: FleetEntry = {shape,tint:i%3===1?SILVER:WHITE,seats:seatsFor(shape,i,false),
        transform:new Matrix4(),close:false};
      entries.push(entry);
      return entry;
    });
    const meshes: InstancedMesh[] = [];
    const make = (g: BufferGeometry,m: Material,shadow = false) =>
      batchMesh(object,g,m,list.length,`traffic-${name}`,shadow);
    if (name === "scooter") {
      const parts = [...scooterParts()].map(([surface,g])=>dress(surface,g,surface==="paint"?OWN:1));
      parts.push(dress("paint",helmet(rider.head.clone().add(new Vector3(0,.075,.02)).toArray()),OWN));
      const body = mergeGeometries(parts), paints = new Float32Array(list.length*3);
      for(let i=0;i<list.length;i++){
        const tint=SCOOTER_COLOURS[i%SCOOTER_COLOURS.length];
        paints.set(typeof tint==="number"?[tint,tint,tint]:tint,i*3);
      }
      body.setAttribute("own",new InstancedBufferAttribute(paints,3));
      meshes.push(make(body,coat,true));
      for (const m of rider.meshes) {
        const mesh=make(m.geometry,m.material,true);
        mesh.layers.set(NOT_MIRRORED);
        meshes.push(mesh);
      }
    }
    const { length, half } = SIZE[name];
    const patch=make(prepare(contact(half*2+.5,length+.5)),ctx.look.surface("contact"));
    const lamps=make(lights(LAMPS[name]),shine);
    const sedanLamps=name==="car"?make(lights(SEDAN_LAMPS),shine):null;
    meshes.push(patch,lamps);
    if(sedanLamps) meshes.push(sedanLamps);
    return {list,meshes,patch,lamps,sedanLamps,street};
  });

  const solids: Collider[] = all.map(v => {
    const { length, half } = SIZE[v.kind];
    return {center:[v.x,TALL[v.kind]/2,v.z],half:[half,TALL[v.kind]/2,length/2],yaw:v.yaw};
  });
  const matrix=new Matrix4(), hidden=new Matrix4().makeTranslation(0,-200,0);
  const at=new Vector3(), turn=new Quaternion(), euler=new Euler(), one=new Vector3(1,1,1);
  const cabins=buildCabins(object,coat,entries,ctx.camera,ctx.params.time==="evening");
  let live=false;
  function draw(time: number): void {
    for(const {list,meshes,lamps,sedanLamps,street} of groups){
      for(let i=0;i<list.length;i++){
        const v=list[i], shake=Math.min(1,v.v/6)*(v.kind==="bus"?.5:1);
        const dip=Math.max(-.03,Math.min(.03,-v.push*.006))+Math.sin(time*7+v.id*3)*.0025*shake;
        turn.setFromEuler(euler.set(dip,v.yaw,Math.sin(time*4.3+v.id*5)*.005*shake,"YXZ"));
        matrix.compose(at.set(v.x,0,v.z),turn,one);
        for(const mesh of meshes){
          const wrongCar=sedanLamps && (mesh===lamps && i%2===1 || mesh===sedanLamps && i%2===0);
          mesh.setMatrixAt(i,wrongCar?hidden:matrix);
        }
        street?.[i].transform.copy(matrix);
      }
      for(const mesh of meshes) mesh.instanceMatrix.needsUpdate=true;
    }
    for(let i=0;i<all.length;i++){
      solids[i].center[0]=all[i].x;
      solids[i].center[2]=all[i].z;
      solids[i].yaw=all[i].yaw;
    }
    if(!live) cabins.draw(time,false);
  }
  draw(0);
  return {
    object,vehicles:all,solids,coat,shine,
    startCabins() {
      live=true;
      cabins.draw(0,true);
      return {
        update(_dt,time) {
          for(const {patch,street} of groups){
            if(street) for(let i=0;i<street.length;i++) patch.getMatrixAt(i,street[i].transform);
          }
          cabins.draw(time,true);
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


