import * as T from "three/webgpu";
import type {Context} from "../core/types.ts";
import {NOT_MIRRORED} from "../look/light.ts";
import {contact} from "../world/street/kit.ts";
import {createModels,makeLoader} from "./models.ts";
import {createPose} from "./pose.ts";
import {advance,angleDelta,createRoutines,touch,type Blocker,type Mover,type Walker} from "./routines.ts";
import {gesture} from "./social.ts";
import type {Zebra} from "../world/traffic/zebra.ts";

import {light as phone} from "../core/device.ts";
export const drawLimit=phone?15:26;
export const triangleLimit=90_000;
export const nearLOD=12;
let assets: ReturnType<typeof createModels> | undefined;
const loader=makeLoader().setPath("/assets/people/");

type Models = Awaited<ReturnType<typeof createModels>>;

export async function createPeople(ctx:Context,player:Mover,zebra?:Zebra) {
  // The game and look preview use the same model acquisition and the same simulation.
  assets??=createModels(name=>loader.loadAsync(name+".glb"),ctx.params.rain);
  return assemblePeople(ctx,player,await assets,zebra);
}

export function assemblePeople(ctx:Context,player:Mover,models:Models,zebra?:Zebra) {
  const object=new T.Group();
  object.name="Junction people";
  const people=createRoutines();
  function makeEntry(person:Walker){
    const actor=models.make(person);
    const pose=createPose(actor,person);
    actor.root.name=person.routine.id+" rig";
    actor.root.visible=false;
    // Only the skin is drawn. The eighty bones of each person stay outside the scene, which every pass walks through.
    actor.mesh.matrixAutoUpdate=false;
    actor.mesh.visible=false;
    object.add(actor.mesh);
    return {person,actor,pose,pending:0,travel:0,distance:0,range:0,on:false,turn:0};
  }
  const entries=people.map(makeEntry);
  const patches=new T.InstancedMesh(contact(.91,.83),ctx.look.surface("contact"),people.length);
  patches.name="Pedestrian contacts";
  patches.count=0;
  patches.frustumCulled=false;
  object.add(patches);
  const matrix=new T.Matrix4(), projection=new T.Matrix4(), frustum=new T.Frustum();
  const bounds=new T.Sphere(new T.Vector3(),1.28);
  const focus=ctx.camera;
  const candidates=entries.slice();
  // A spare adult rig shares the crowd atlas, LOD budget and contact batch.
  function makeDriver(){
    const person=createRoutines()[12];
    person.routine={...person.routine,id:"driver",body:3,garment:"blue"};
    person.index=people.length;
    const driver=makeEntry(person);
    candidates.push(driver);
    return driver;
  }
  /** Shared 3D rig factory for external crowd pools (e.g. Police Maidan), reusing already-loaded models and atlas. */
  function createCrowdActor(spec: { body: number; height: number; garment?: Walker["routine"]["garment"]; folded?: boolean; index: number; child?: boolean }) {
    const person = {
      routine: {
        id: `crowd-${spec.index}`,
        body: spec.body,
        height: spec.height,
        garment: spec.garment,
        folded: spec.folded,
        child: spec.child,
        activities: ["idle_breathe", "idle_look_around"] as const,
      },
      index: spec.index,
      length: 0,
      at: () => [0, 0] as const,
      s: 0,
      x: 0,
      z: 0,
      y: 0,
      gesture: gesture(),
      side: 0,
      direction: 1,
      avoid: 0,
      stepX: 0,
      stepZ: 0,
      stalled: 0,
      passSide: 0,
      yaw: 0,
      distance: 0,
      pause: 0,
      going: false,
      turns: 0,
      speed: 0,
      clock: ((spec.index * 0.618034) % 1) * Math.PI * 2,
    } as Walker;
    const actor = models.make(person);
    const pose = createPose(actor, person);
    actor.root.name = `maidan-crowd-${spec.index}`;
    actor.root.visible = false;
    actor.mesh.matrixAutoUpdate = false;
    actor.mesh.visible = false;
    return { person, actor, pose };
  }
  const contactTriangles=(patches.geometry.index?.count??patches.geometry.getAttribute("position").count)/3;
  let frame=0;
  /** Near people move in every picture, further ones in every second or third. */
  const often=(range:number,index:number)=>range<=(phone?12:22) || (frame+index)%(range<=45?2:3)===0;
  function update(dt:number,_time?:number) {
    frame++;
    // Split the movement at low frame rates so a large delta cannot cross a neighbour's space.
    const steps=Math.max(1,Math.ceil(dt/.0334));
    for(const e of entries) e.distance=0;
    for(let i=0;i<steps;i++) {
      advance(people,dt/steps,player,zebra,api.blocked);
      for(const e of entries) e.distance+=e.person.gesture.controlled?e.person.gesture.pace*dt/steps:e.person.distance;
    }
    focus.updateMatrixWorld();
    projection.multiplyMatrices(focus.projectionMatrix,focus.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection,focus.coordinateSystem,focus.reversedDepth);
    for(const entry of candidates) {
      const {actor,person}=entry;
      const g=person.gesture;
      if(person.index===people.length){
        entry.distance=person.distance;
        if(!g.turn){entry.on=false;entry.range=Infinity;actor.mesh.visible=false;continue;}
      }
      const dx=player.x-person.x,dz=player.z-person.z;
      const face=g.turn?angleDelta(Math.atan2(dx,dz),person.yaw):0;
      entry.turn+=angleDelta(face,entry.turn)*(1-Math.exp(-10*dt));
      const yaw=person.yaw+entry.turn;
      actor.root.position.set(person.x,person.y-actor.sole,person.z);
      actor.root.rotation.y=yaw;
      entry.range=focus.position.distanceTo(bounds.center.set(person.x,person.y+.9,person.z));
      entry.on=entry.range<(phone?48:80) && frustum.intersectsSphere(bounds);
      actor.root.visible=actor.mesh.visible=false;
    }
    candidates.sort((a,b)=>a.range-b.range);
    patches.count=0;
    let triangles=0;
    for(const entry of candidates) {
      const {person,actor,pose,range}=entry;
      if(range>=80) {pose.skip(dt,entry.distance);entry.pending=0;entry.travel=0;continue;}
      entry.pending+=dt;
      entry.travel+=entry.distance;
      if(!entry.on) {
        // Maintain gait phase while off screen without posing a skeleton that will not draw.
        if(often(range,person.index)) {
          pose.skip(entry.pending,entry.travel);
          entry.pending=0;
          entry.travel=0;
        }
        continue;
      }
      const lod=range<nearLOD?"mid":"low";
      const cost=actor.triangles[lod]+contactTriangles;
      if(patches.count>=drawLimit-1 || triangles+cost>triangleLimit) {
        pose.skip(entry.pending,entry.travel);
        entry.pending=0;
        entry.travel=0;
        continue;
      }
      actor.root.visible=actor.mesh.visible=true;
      actor.mesh.geometry=actor.geometries[lod];
      actor.mesh.castShadow=!!person.length && range<25;
      // Too far away to be found in the wet road.
      actor.mesh.layers.set(range<18?0:NOT_MIRRORED);
      if(often(range,person.index)) {
        pose.update(entry.pending,entry.travel,player);
        entry.pending=0;
        entry.travel=0;
      }
      actor.root.updateMatrixWorld();
      actor.mesh.matrix.copy(actor.root.matrixWorld);
      actor.mesh.matrixWorldNeedsUpdate=true;
      // Accumulate distance over skipped animation frames as well as their elapsed time.
      matrix.makeTranslation(actor.root.position.x,person.y+.012,actor.root.position.z);
      if(person.gesture.fall){
        // The dark patch lies under the body, not under the place where he stood.
        const e=pose.hips.matrixWorld.elements, low=Math.max(0,Math.min(1,1.6-(e[13]-person.y)*1.6));
        matrix.makeScale(1+.5*low,1,1+.5*low).setPosition(e[12],person.y+.012,e[14]);
      }
      patches.setMatrixAt(patches.count++,matrix);
      triangles+=cost;
    }
    patches.visible=patches.count>0;
    patches.instanceMatrix.needsUpdate=true;
  }
  const api={object,update,entries,makeDriver,createCrowdActor,touch,blocked:undefined as Blocker|undefined};
  return api;
}
