// The people round the tree: hybrid 3D near-pool up close, eight-sided cards further out, solid on foot and to vehicles.
import {
  BoxGeometry, BufferAttribute, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SRGBColorSpace, TextureLoader, Vector3, type Object3D,
} from "three/webgpu";
import { attribute, atan, cameraPosition, cameraViewMatrix, clamp, cos, dot, float, floor, fract, max, mix, normalize, positionGeometry, sin, smoothstep, step, texture, varying, vec2, vec3, vec4 } from "three/tsl";
import { AVATAR_BODIES } from "../../core/avatar.ts";
import { light as phone } from "../../core/device.ts";
import type { Game } from "../../core/feature.ts";
import { KNOCK, SCOOTER, type Scooter } from "../../core/ride.ts";
import { offer } from "../../core/use.ts";
import { cue } from "../../audio/index.ts";
import { talk } from "../../audio/talk.ts";
import { addressed } from "../../people/address.ts";
import { dialogue, type Mood, type Topic } from "../../people/dialogue.ts";
import { fallTime, gesture, type Gesture } from "../../people/social.ts";
import { solidsOf } from "../../people/solid.ts";
import { fieldHeight, GATE, onField, TREE } from "../../world/maidan/area.ts";
import { contact, random } from "../../world/street/kit.ts";
import { clock, day, lit, treeLight, veiled, type Node } from "./air.ts";
import { RING, STALLS } from "./place.ts";
import { inStageFootprint, STAGE, stageWorldXZ } from "./stage.ts";
import sheet from "./crowd.webp";

const SIDES = 8, WHO = 8;
/** From the tree to the gate. */
const LANE = Math.atan2(GATE.x - TREE.x, GATE.z - TREE.z);
const TEMPERS = ["scold", "fighter", "runner", "caller", "laugh"] as const;
export type CrowdTemper = (typeof TEMPERS)[number];
export type CrowdStage = "idle" | "nudge" | "dodge" | "fall" | "flee" | "chase" | "fight" | "call" | "talk" | "laugh" | "shove" | "return";

const NEUTRALS = ["#5b3e30", "#74523f", "#664636", "#846049", "#4d352a", "#6f4d3b", "#7b5743"];
const SHIRTS = ["#697a8b", "#6c333d", "#546850", "#735e50", "#3f4d5f", "#8e7358", "#60727a", "#817781", "#476565"];
const DYES = ["#2f5a5c", "#7a2f3c", "#8a6a2c", "#4b4a78", "#3f6146", "#8b4a35", "#6d3f63"];
const HAIR = ["#201b19", "#251d1b", "#302823", "#242022"];

export interface CrowdMember {
  index: number;
  homeX: number;
  homeZ: number;
  homeFace: number;
  x: number;
  y: number;
  z: number;
  face: number;
  who: number;
  size: number;
  seed: number;
  child: boolean;
  concert: boolean;
  filming: boolean;
  temper: CrowdTemper;
  stage: CrowdStage;
  vx: number;
  vz: number;
  age: number;
  hold: number;
  fall: number;
  fallDirX: number;
  fallDirZ: number;
  stepPhase: number;
  bobY: number;
  dodgeSpeed: number;
  targetX: number;
  targetZ: number;
  cooldown: number;
  nudgeTimer: number;
  windup: number;
  recoil: number;
  gesture: Gesture;
  routine: { child: boolean; crossing: boolean };
  dirty: boolean;
}

/** Where they stand: thick near the rope, in families further out, a few from the gate, and a dense concert crowd before the stage. */
export function places(count: number) {
  const rand = random(2512);
  const out: { x: number; z: number; face: number; who: number; size: number; concert: boolean; filming: boolean }[] = [];
  const treeTarget = count >= 350 ? Math.floor(count * 0.5) : count;
  const free = (x: number, z: number) => {
    if (!onField(x, z)) return false;
    const dist = Math.hypot(x - TREE.x, z - TREE.z);
    if (dist <= RING + 0.8 || (dist > 15.2 && dist < 18.8)) return false;
    if (inStageFootprint(x, z, 0.7)) return false;
    return !out.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.25) && !STALLS.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 2);
  };
  for (let tries = 0; out.length < treeTarget && tries < treeTarget * 30; tries++) {
    const a = rand(0, 6.283), near = rand() < 0.62, r = near ? 7.4 + rand(0, 1) ** 1.5 * 7.2 : 19.2 + rand(0, 1) ** 1.2 * 18;
    // Hardly anybody comes alone: twos to fives, close together, a child only beside its people.
    const family = rand() < 0.12 ? 1 : Math.floor(rand(2, 5.4)), cx = TREE.x + Math.sin(a) * r, cz = TREE.z + Math.cos(a) * r;
    // A lane stays open towards the gate, for scooters and for those who come after.
    const lane = Math.abs(Math.atan2(Math.sin(a - LANE), Math.cos(a - LANE)));
    if (lane * r < 3.4) continue;
    for (let k = 0; k < family && out.length < treeTarget; k++) {
      const turn = a + k * 2.1, x = cx + (k ? Math.sin(turn) * rand(0.52, 0.86) : 0), z = cz + (k ? Math.cos(turn) * rand(0.52, 0.86) : 0);
      if (!free(x, z)) continue;
      // Most look at the tree, some at each other.
      const home = Math.atan2(TREE.x - x, TREE.z - z), own = family > 2 && k > 0 && rand() < 0.4, child = k > 1 && rand() < 0.42;
      out.push({ x, z, who: Math.floor(rand(0, WHO)), size: rand(0.92, 1.06) * (child ? rand(0.58, 0.74) : 1), face: own ? Math.atan2(cx - x, cz - z) + rand(-0.3, 0.3) : home + rand(-0.45, 0.45), concert: false, filming: false });
    }
  }
  // One behind every stall, and two or three in front.
  STALLS.forEach(({ at: [x, z], yaw }, i) => {
    const s = Math.sin(yaw), c = Math.cos(yaw), put = (across: number, before: number, who: number, face: number, size = 1) => out.push({ x: x + s * before + c * across, z: z + c * before - s * across, who, size, face, concert: false, filming: false });
    put(rand(-0.4, 0.4), -0.95, (i * 3 + 1) % WHO, yaw);
    put(-0.7, 1.65, (i * 5 + 2) % WHO, yaw + Math.PI + 0.2); put(-0.05, 1.8, (i * 5 + 5) % WHO, yaw + Math.PI, i % 2 ? 0.66 : 1);
    if (i % 2) put(0.75, 1.6, (i + 4) % WHO, yaw + Math.PI - 0.3);
  });
  for (let k = 0; k < 26 && out.length < treeTarget; k++) {
    const t = rand(0.04, 0.6), x = GATE.x + (TREE.x - GATE.x) * t + (rand() < 0.5 ? -1 : 1) * rand(3.4, 9), z = GATE.z + (TREE.z - GATE.z) * t;
    if (!free(x, z)) continue;
    out.push({ x, z, who: k % WHO, size: rand(0.92, 1.06), face: Math.atan2(TREE.x - x, TREE.z - z) + rand(-0.5, 0.5), concert: false, filming: false });
  }
  // Dense concert dancefloor crowd in front of STAGE (local x in [-18, 18], z in [10.5, 42]), facing the stage.
  for (let tries = 0; out.length < count && tries < count * 40; tries++) {
    const lx = rand(-18, 18);
    const lz = 10.5 + Math.pow(rand(0, 1), 0.85) * 31.5;
    const groupSize = rand() < 0.25 ? 1 : Math.floor(rand(2, 4.4));
    for (let k = 0; k < groupSize && out.length < count; k++) {
      const gx = lx + (k ? rand(-0.95, 0.95) : 0);
      const gz = lz + (k ? rand(-0.85, 0.85) : 0);
      if (Math.abs(gx) > 18 || gz < 10.5 || gz > 42) continue;
      const [x, z] = stageWorldXZ(gx, gz);
      if (!free(x, z)) continue;
      const child = k > 1 && rand() < 0.14;
      const size = rand(0.92, 1.06) * (child ? rand(0.62, 0.75) : 1);
      const filming = !child && rand() < 0.30;
      const face = Math.atan2(STAGE.x - x, STAGE.z - z) + rand(-0.32, 0.32);
      out.push({ x, z, who: Math.floor(rand(0, WHO)), size, face, concert: true, filming });
    }
  }
  return out;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function activeVehicle(game: Game): Scooter | null {
  if (game.ride.phase === "riding" && game.ride.mine) return game.ride.mine;
  const borrowed = game.traffic.vehicles.find((v) => v.borrowed);
  return (borrowed?.wheels as Scooter | undefined) ?? null;
}

export async function createCrowd(game: Game, count: number) {
  const { look, world, player, ride, person } = game;
  const list = places(count), map = await new TextureLoader().loadAsync(sheet);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 4; map.flipY = false;

  const members: CrowdMember[] = list.map(({ x, z, face, who, size, concert, filming }, index) => ({
    index,
    homeX: x,
    homeZ: z,
    homeFace: face,
    x,
    y: fieldHeight(x, z),
    z,
    face,
    who,
    size,
    seed: (index * 0.61803) % 1,
    child: size < 0.8,
    concert,
    filming,
    temper: TEMPERS[index % TEMPERS.length],
    stage: "idle",
    vx: 0,
    vz: 0,
    age: 0,
    hold: 0,
    fall: 0,
    fallDirX: 0,
    fallDirZ: 1,
    stepPhase: index * 1.3,
    bobY: 0,
    dodgeSpeed: 0,
    targetX: x,
    targetZ: z,
    cooldown: 0,
    nudgeTimer: 0,
    windup: 0,
    recoil: 0,
    gesture: gesture(),
    routine: { child: size < 0.8, crossing: false },
    dirty: false,
  }));

  const g = new InstancedBufferGeometry();
  // One card a metre wide and two high; x and y also say where in the picture.
  g.setAttribute("position", new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);

  const at = new Float32Array(members.length * 4);
  const about = new Float32Array(members.length * 3);
  const poseData = new Float32Array(members.length * 4);
  const partyData = new Float32Array(members.length * 2);
  members.forEach((m, i) => {
    at.set([m.x, m.y, m.z, m.face], i * 4);
    about.set([m.who, m.size, m.seed], i * 3);
    poseData.set([0, 0, 1, 0], i * 4);
    partyData.set([m.concert ? 1 : 0, m.filming ? 1 : 0], i * 2);
  });

  const atAttr = new InstancedBufferAttribute(at, 4);
  atAttr.setUsage(35048); // DynamicDrawUsage
  const poseAttr = new InstancedBufferAttribute(poseData, 4);
  poseAttr.setUsage(35048); // DynamicDrawUsage

  g.setAttribute("iAt", atAttr);
  g.setAttribute("iAbout", new InstancedBufferAttribute(about, 3));
  g.setAttribute("iPose", poseAttr);
  g.setAttribute("iParty", new InstancedBufferAttribute(partyData, 2));
  g.instanceCount = members.length;

  const m = new MeshStandardNodeMaterial({ name: "Maidan crowd", side: DoubleSide });
  m.fog = false; m.roughnessNode = float(1); m.metalnessNode = float(0);
  const place: Node = attribute("iAt", "vec4"), self: Node = attribute("iAbout", "vec3"), pose: Node = attribute("iPose", "vec4"), party: Node = attribute("iParty", "vec2"), p: Node = positionGeometry;
  const spot: Node = place.xz, eye: Node = cameraPosition.xz.sub(spot), look2: Node = normalize(eye), right: Node = vec2(look2.y, look2.x.negate());
  const sway: Node = sin(clock.mul(self.z.mul(0.7).add(0.8)).add(self.z.mul(60))).mul(0.022).mul(p.y).mul(pose.x.oneMinus());
  const tall: Node = self.y.mul(2), wide: Node = self.y;
  // Nobody stands in the lens, and promoted 3D rig members hide their billboard card completely.
  const there: Node = smoothstep(0.15, 0.30, eye.length()).mul(step(-50, pose.w));
  const theta: Node = pose.x.mul(1.48);
  const upAxis: Node = vec3(pose.y.mul(sin(theta)), cos(theta), pose.z.mul(sin(theta)));
  const sideAxis: Node = normalize(mix(vec3(right.x, 0, right.y), vec3(pose.z.negate(), 0, pose.y), pose.x));
  const beatBounce: Node = sin(clock.mul(6.702).add(self.z.mul(12))).abs().mul(0.065).mul(party.x).mul(pose.x.oneMinus());
  const baseY: Node = place.y.sub(tall.mul(0.03).mul(pose.x.oneMinus())).add(pose.x.mul(0.11)).add(pose.w.max(0)).add(beatBounce);
  m.positionNode = vec3(spot.x, baseY, spot.y).add(sideAxis.mul(p.x.mul(wide).add(sway))).add(upAxis.mul(p.y.mul(tall).mul(there)));

  const turn: Node = (atan as Node)(eye.x, eye.y).sub(place.w).div(2 * Math.PI), side: Node = varying(floor(fract(turn).mul(SIDES).add(0.5)).mod(SIDES));
  const row: Node = varying(self.x), u: Node = varying(p.x.add(0.5)), v: Node = varying(p.y);
  const picture: Node = texture(map, vec2(floor(side.add(0.5)).add(clamp(u, 0.01, 0.99)).div(SIDES), floor(row.add(0.5)).add(clamp(v.oneMinus(), 0.004, 0.996)).div(WHO)));
  const phoneMask: Node = step(0.60, u).mul(step(u, 0.71)).mul(step(0.68, v)).mul(step(v, 0.79)).mul(party.y).mul(step(pose.x, 0.2));
  m.maskNode = picture.a.greaterThan(0.45).or(phoneMask.greaterThan(0.5)).and(pose.w.greaterThan(-50));
  const screen: Node = smoothstep(0.9, 0.97, picture.r.min(picture.g).min(picture.b));
  // Everybody's shirt a little different, though only eight people were painted.
  const seed: Node = varying(self.z), dye: Node = vec3(sin(seed.mul(41)), sin(seed.mul(67).add(2)), sin(seed.mul(93).add(4))).mul(0.17).add(0.93);
  const albedo: Node = picture.rgb.div(max(picture.a, 0.2)).mul(dye).mul(0.62);
  m.colorNode = vec4(mix(albedo, vec3(0.02), screen), 1);
  const across: Node = varying((vec3 as Node)(right.x, 0, right.y)), towards: Node = varying((vec3 as Node)(look2.x, 0, look2.y));
  const round: Node = normalize(across.mul(u.sub(0.5).mul(2.6)).add(towards.mul(0.75)).add(vec3(0, 0.35, 0)));
  m.normalNode = normalize((cameraViewMatrix as Node).mul(vec4(round, 0)).xyz);
  const worldPos: Node = varying(vec3(spot.x, baseY, spot.y).add(sideAxis.mul(p.x.mul(wide))).add(upAxis.mul(p.y.mul(tall))));
  const home: Node = normalize(vec3(TREE.x, 9, TREE.z).sub(worldPos));
  const lamp: Node = treeLight(worldPos).mul(clamp(dot(round, home).mul(0.65).add(0.42), 0.06, 1)).mul(2.7);
  // By day the open sky lights everybody's shaded side too; follows the 24-hour clock uniforms.
  const sky: Node = albedo.mul(vec3(0.42, 0.46, 0.54)).mul(round.y.mul(0.5).add(0.75)).mul(day).mul(lit.oneMinus());
  m.emissiveNode = albedo.mul(lamp).add(sky).add(vec3(0.75, 0.9, 1.25).mul(screen).mul(lit.mul(1.9).add(0.25))).add(vec3(0.45, 0.88, 1.35).mul(phoneMask).mul(lit.mul(1.6).add(0.45)));
  m.outputNode = veiled(0.0022);
  const mesh = new Mesh(g, m) as Object3D as Mesh;
  mesh.name = "Maidan crowd"; mesh.frustumCulled = false;

  // ---- Real 3D Near-Pool (zero paper cutouts up close) ----
  const adultPoolSize = phone ? 9 : 16;
  const childPoolSize = phone ? 2 : 3;
  const rigGroup = new Group();
  rigGroup.name = "Maidan crowd rigs";

  type RigEntry = ReturnType<typeof game.people.createCrowdActor>;
  interface PoolSlot {
    entry: RigEntry;
    garment: "white" | "cream" | "blue" | "green" | "maroon" | "kameez" | "drape" | undefined;
    isChild: boolean;
    memberIndex: number;
    lastX: number;
    lastZ: number;
    phoneMesh?: Mesh;
    rArm?: Object3D;
    lArm?: Object3D;
    rHand?: Object3D;
  }

  const phoneGeo = new BoxGeometry(0.08, 0.15, 0.015);
  const phoneMat = new MeshBasicNodeMaterial({ name: "Maidan crowd phone" });
  phoneMat.fog = false;
  phoneMat.colorNode = vec4(0.55, 0.92, 1.35, 1);

  const adultGarments = ["white", "cream", "blue", "green", "maroon", undefined] as const;
  const pool: PoolSlot[] = [];

  for (let i = 0; i < adultPoolSize; i++) {
    const body = i % 9;
    const isFemale = body >= 7;
    const garment = isFemale ? (i % 2 ? "drape" : "kameez") : adultGarments[i % adultGarments.length];
    const height = isFemale ? 1.58 + (i % 3) * 0.03 : 1.66 + (i % 4) * 0.03;
    const entry = game.people.createCrowdActor({
      body,
      height,
      garment,
      folded: !isFemale && i % 3 === 0,
      index: 1000 + i,
      child: false,
    });
    const phoneMesh = new Mesh(phoneGeo, phoneMat);
    phoneMesh.visible = false;
    rigGroup.add(entry.actor.mesh, phoneMesh);
    pool.push({
      entry,
      garment,
      isChild: false,
      memberIndex: -1,
      lastX: 0,
      lastZ: 0,
      phoneMesh,
      rArm: entry.actor.skeleton.getBoneByName("Bip01_R_UpperArm") ?? undefined,
      lArm: entry.actor.skeleton.getBoneByName("Bip01_L_UpperArm") ?? undefined,
      rHand: entry.actor.skeleton.getBoneByName("Bip01_R_Hand") ?? undefined,
    });
  }

  for (let i = 0; i < childPoolSize; i++) {
    const garment = i % 2 ? "kameez" : "blue";
    const entry = game.people.createCrowdActor({
      body: i % 2 ? 9 : 7,
      height: 1.12 + i * 0.06,
      garment,
      index: 1100 + i,
      child: true,
    });
    rigGroup.add(entry.actor.mesh);
    pool.push({ entry, garment, isChild: true, memberIndex: -1, lastX: 0, lastZ: 0 });
  }

  const adultSlots = pool.filter((s) => !s.isChild);
  const childSlots = pool.filter((s) => s.isChild);

  function tintSlot(slot: PoolSlot, memberIndex: number) {
    const ud = slot.entry.actor.mesh.userData;
    const dyed = slot.garment === "kameez" || slot.garment === "drape";
    const dyeHex = DYES[(memberIndex * 3) % DYES.length];
    (ud.skin as Color).set(NEUTRALS[memberIndex % NEUTRALS.length]);
    if (dyed) {
      (ud.shirt as Color).set(dyeHex).multiplyScalar(slot.garment === "drape" ? 0.62 : 0.95);
      (ud.detail as Color).set(dyeHex);
    } else {
      (ud.shirt as Color).set(SHIRTS[memberIndex % SHIRTS.length]);
      (ud.detail as Color).setScalar(0.89 + ((memberIndex * 7) % 15) / 100);
    }
    (ud.hair as Color).set(HAIR[memberIndex % HAIR.length]);
  }

  const shades = new InstancedMesh(contact(0.95, 0.75), look.surface("contact"), members.length), t = new Matrix4();
  shades.instanceMatrix.setUsage(35048); // DynamicDrawUsage
  const setShadow = (member: CrowdMember) => {
    const tallVal = member.size * 2;
    const evening = (lit.value as number) > 0.35 || (day.value as number) < 0.75;
    const out = member.fall > 0.05 ? Math.atan2(member.fallDirX, member.fallDirZ) : Math.atan2(member.x - TREE.x, member.z - TREE.z);
    const baseLong = evening ? 2.3 : 1;
    const long = baseLong * (1 + 1.15 * member.fall);
    const off = evening && member.fall <= 0.05 ? 0.6 * member.size : 0;
    t.makeRotationY(out)
      .scale(new Vector3(member.size * (evening ? 0.8 : 1), 1, member.size * long))
      .setPosition(member.x + Math.sin(out) * off + member.fallDirX * (0.5 * tallVal * member.fall), member.y + 0.012, member.z + Math.cos(out) * off + member.fallDirZ * (0.5 * tallVal * member.fall));
    shades.setMatrixAt(member.index, t);
  };
  members.forEach(setShadow);
  shades.name = "Maidan crowd contacts"; shades.frustumCulled = false; shades.renderOrder = 6;

  const sayLine = dialogue();
  let hits = 0, nudges = 0, now = 0, lastSpeech = -10;
  let prevVeh: Scooter | null = null, prevVehX = 0, prevVehZ = 0;

  function canStand(x: number, z: number, ignoreIndex = -1, clearance = 0.50): boolean {
    if (!onField(x, z)) return false;
    if (Math.hypot(x - TREE.x, z - TREE.z) <= RING + 0.55) return false;
    if (inStageFootprint(x, z, 0.55)) return false;
    if (STALLS.some(({ at: [sx, sz] }) => Math.hypot(sx - x, sz - z) <= 1.9)) return false;
    for (const o of members) {
      if (o.index === ignoreIndex || o.stage === "fall") continue;
      if (Math.hypot(o.x - x, o.z - z) < clearance) return false;
    }
    return true;
  }

  interface VehicleBox {
    x: number;
    z: number;
    fx: number;
    fz: number;
    latX: number;
    latZ: number;
    halfX: number;
    halfZ: number;
  }

  function outsideVehBox(x: number, z: number, v?: VehicleBox) {
    if (!v) return true;
    const dx = x - v.x, dz = z - v.z;
    const ahead = dx * v.fx + dz * v.fz;
    const aside = Math.abs(dx * v.latX + dz * v.latZ);
    return aside > v.halfX + 0.55 || ahead < -v.halfZ - 0.5 || ahead > v.halfZ + 1.2;
  }

  function speak(speaker: CrowdMember, topic: Topic, mood: Mood, force = false) {
    if (!force && now - lastSpeech < 1.5) return;
    const line = sayLine(topic, mood, now);
    if (!line) return;
    lastSpeech = now;
    const female = AVATAR_BODIES[person.avatar.body].female;
    const words = addressed(line.text, female);
    speaker.gesture.speech = 0.001;
    speaker.gesture.mood = line.mood;
    speaker.gesture.lasts = 2.6;
    speaker.gesture.turn = 1;
    void talk.say(`maidan-${speaker.index}`, words, line.mood, { x: speaker.x, y: speaker.y, z: speaker.z, height: speaker.size * 1.65 });
  }

  function startDodge(
    member: CrowdMember,
    latX: number,
    latZ: number,
    sideSign: number,
    clearDist: number,
    holdTime: number,
    vehBox?: VehicleBox,
    speed = 0,
  ) {
    const fwdX = -latZ, fwdZ = latX;
    const dists = [clearDist, clearDist + 0.8, clearDist + 1.6, clearDist + 2.6, clearDist + 3.8];
    const fwds = [0, 0.8, -0.8, 1.6, -1.6];
    const commit = (tx: number, tz: number) => {
      member.targetX = tx;
      member.targetZ = tz;
      member.stage = "dodge";
      member.age = 0;
      member.hold = holdTime;
      member.dodgeSpeed = speed;
      member.dirty = true;
      return true;
    };
    // Pass 1: strict clearance
    for (const dist of dists) {
      for (const fwd of fwds) {
        for (const s of [sideSign, -sideSign]) {
          const tx = member.x + latX * s * dist + fwdX * fwd;
          const tz = member.z + latZ * s * dist + fwdZ * fwd;
          if (canStand(tx, tz, member.index) && outsideVehBox(tx, tz, vehBox)) {
            return commit(tx, tz);
          }
        }
      }
    }
    // Pass 2: relaxed crowd-spacing fallback so nobody freezes like a statue beside a stall or bus
    for (const dist of dists) {
      for (const fwd of fwds) {
        for (const s of [sideSign, -sideSign]) {
          const tx = member.x + latX * s * dist + fwdX * fwd;
          const tz = member.z + latZ * s * dist + fwdZ * fwd;
          if (canStand(tx, tz, member.index, 0.22) && outsideVehBox(tx, tz, vehBox)) {
            return commit(tx, tz);
          }
        }
      }
    }
    // Pass 3: radial escape fan
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const tx = member.x + Math.sin(a) * (clearDist + 1.8);
      const tz = member.z + Math.cos(a) * (clearDist + 1.8);
      if (canStand(tx, tz, member.index, 0.22) && outsideVehBox(tx, tz, vehBox)) {
        return commit(tx, tz);
      }
    }
    return false;
  }

  function startFlee(m: CrowdMember, awayX: number, awayZ: number) {
    const len = Math.hypot(awayX, awayZ) || 1;
    const nx = awayX / len, nz = awayZ / len;
    let bestX = m.x, bestZ = m.z;
    for (const d of [14, 10, 6]) {
      const tx = m.x + nx * d, tz = m.z + nz * d;
      if (onField(tx, tz) && Math.hypot(tx - TREE.x, tz - TREE.z) > RING + 0.7) {
        bestX = tx; bestZ = tz;
        break;
      }
    }
    m.targetX = bestX;
    m.targetZ = bestZ;
    m.stage = "flee";
    m.age = 0;
    m.hold = 4.5;
    speak(m, "flee", "worried", true);
  }

  // ---- Foot Interaction in Maidan (F Talk & G Push / Fight) ----
  let nearAdult: CrowdMember | null = null;
  const talkOffer = offer("maidan-talk", {
    key: "F",
    order: 10,
    act() {
      const m = nearAdult;
      if (!m || m.child || m.stage === "fall" || player.down) return;
      m.face = Math.atan2(player.p.x - m.x, player.p.z - m.z);
      m.stage = "talk";
      m.age = 0;
      m.hold = 2.6;
      m.dirty = true;
      speak(m, "talk", "kind", true);
    },
  });
  const pushOffer = offer("maidan-push", {
    key: "G",
    order: 10,
    act() {
      const m = nearAdult;
      if (!m || m.child || m.stage === "fall" || player.down) return;
      player.swing();
      m.face = Math.atan2(player.p.x - m.x, player.p.z - m.z);
      m.recoil = 1;
      m.stage = "shove";
      m.age = 0;
      m.hold = 0.44;
      m.dirty = true;
      if (m.temper === "laugh") speak(m, "laugh", "joking", true);
      else if (m.temper === "fighter") speak(m, "dare", "annoyed", true);
      else speak(m, "shove", "annoyed", true);
    },
  });

  // Solid on foot: yield standing members within 6 m of the player.
  solidsOf(world)?.source(function* () {
    const px = player.p.x, pz = player.p.z;
    if (px > -250) return;
    for (const m of members) {
      if (m.stage === "fall") continue;
      if (Math.abs(m.x - px) > 6 || Math.abs(m.z - pz) > 6) continue;
      if (Math.hypot(m.x - px, m.z - pz) > 6) continue;
      yield {
        id: `maidan-${m.index}`,
        point: m,
        touch(from) {
          m.face = Math.atan2(from.x - m.x, from.z - m.z);
          m.dirty = true;
          if (m.cooldown > 0 || m.stage === "fall") return;
          m.cooldown = 0.55;
          nudges++;
          const dx = m.x - from.x, dz = m.z - from.z, len = Math.hypot(dx, dz) || 1;
          const nx = dx / len, nz = dz / len;
          for (const d of [0.28, 0.18, 0.10]) {
            const rx = m.x + nx * d, rz = m.z + nz * d;
            if (canStand(rx, rz, m.index)) {
              m.targetX = rx;
              m.targetZ = rz;
              m.stage = "nudge";
              m.age = 0;
              m.hold = 0.65;
              break;
            }
          }
        },
      };
    }
  });

  // Solid to vehicles: yield members within 30 m of active vehicle or player.
  ride.addBystanders(function* () {
    const veh = activeVehicle(game);
    const rx = veh ? veh.x : player.p.x;
    const rz = veh ? veh.z : player.p.z;
    if (rx > -250) return;
    for (const m of members) {
      if (Math.abs(m.x - rx) <= 30 && Math.abs(m.z - rz) <= 30) yield m;
    }
  });

  function horn() {
    const veh = activeVehicle(game);
    if (!veh || veh.x > -250) return;
    const way = veh.yaw - (veh.slip ?? 0);
    const fx = Math.sin(way), fz = Math.cos(way);
    const latX = fz, latZ = -fx;
    const half = veh.shape?.half ?? SCOOTER.half;
    const vehBox: VehicleBox = { x: veh.x, z: veh.z, fx, fz, latX, latZ, halfX: half.x, halfZ: half.z };
    let spoke = false;
    for (const m of members) {
      if (m.stage === "fall") continue;
      const dx = m.x - veh.x, dz = m.z - veh.z;
      const ahead = dx * fx + dz * fz;
      const inFront = ahead >= -0.2 && ahead <= half.z + 14;
      const inBack = ahead < -0.2 && ahead >= -half.z - 6;
      if (!inFront && !inBack) continue;
      const signedAside = dx * latX + dz * latZ;
      const aside = Math.abs(signedAside);
      const maxAside = inFront ? half.x + 2.6 : half.x + 2.0;
      if (aside >= maxAside) continue;
      m.face = Math.atan2(veh.x - m.x, veh.z - m.z);
      m.dirty = true;
      const sideSign = Math.abs(signedAside) > 0.08 ? Math.sign(signedAside) : (m.seed < 0.5 ? 1 : -1);
      const need = Math.max(1.1, half.x + 2.1 - aside);
      startDodge(m, latX, latZ, sideSign, need, 1.8, vehBox, 2.8);
      if (!spoke && !m.child && Math.abs(ahead) < half.z + 11) {
        speak(m, "horn", "annoyed", true);
        spoke = true;
      }
    }
  }

  function stepToward(m: CrowdMember, tx: number, tz: number, speed: number, dt: number, bobFreq: number, squeeze = false) {
    const dx = tx - m.x, dz = tz - m.z, dist = Math.hypot(dx, dz);
    if (dist <= 0.02) return true;
    const stepLen = Math.min(dist, speed * dt);
    const nx = m.x + (dx / dist) * stepLen, nz = m.z + (dz / dist) * stepLen;
    const ok = squeeze
      ? (onField(nx, nz) && Math.hypot(nx - TREE.x, nz - TREE.z) > RING + 0.45 && STALLS.every(({ at: [sx, sz] }) => Math.hypot(sx - nx, sz - nz) > 1.75) && canStand(nx, nz, m.index, 0.28))
      : canStand(nx, nz, m.index);
    if (ok) {
      m.x = nx;
      m.z = nz;
      m.y = fieldHeight(nx, nz);
    }
    m.stepPhase += dt * bobFreq;
    m.bobY = Math.abs(Math.sin(m.stepPhase)) * 0.055;
    m.dirty = true;
    return dist <= speed * dt + 0.05;
  }

  function triggerPostRiseReaction(m: CrowdMember, veh: Scooter | null) {
    const awayX = m.x - (veh ? veh.x : player.p.x);
    const awayZ = m.z - (veh ? veh.z : player.p.z);
    if (m.temper === "runner") {
      startFlee(m, awayX, awayZ);
      return;
    }
    if (m.temper === "fighter") {
      m.stage = "chase";
      m.age = 0;
      m.hold = 8.0;
      m.windup = 0;
      speak(m, veh ? "struck" : "dare", "annoyed", true);
      return;
    }
    // caller / scold / laugh
    m.stage = "call";
    m.age = 0;
    m.hold = 3.2;
    m.face = Math.atan2(-awayX, -awayZ);
    speak(m, m.temper === "caller" ? "call" : "struck", "annoyed", true);
    if (m.temper === "caller" || m.temper === "scold") {
      let calledWitness = false;
      for (const w of members) {
        if (w !== m && !w.child && w.stage === "idle" && Math.hypot(w.x - m.x, w.z - m.z) < 8) {
          w.face = Math.atan2(m.x - w.x, m.z - w.z);
          w.dirty = true;
          if (!calledWitness) {
            speak(w, "crash", "worried");
            calledWitness = true;
          }
        }
      }
    }
  }

  const assignedMembers = new Set<number>();

  function updateNearPool(dt: number, nearMaidanCam: boolean) {
    const cam = game.camera.position;
    if (!nearMaidanCam) {
      let changed = false;
      for (const slot of pool) {
        if (slot.memberIndex >= 0) {
          const prevM = members[slot.memberIndex];
          if (prevM) {
            poseData[prevM.index * 4 + 3] = prevM.bobY;
            changed = true;
          }
          slot.memberIndex = -1;
        }
        slot.entry.actor.root.visible = false;
        slot.entry.actor.mesh.visible = false;
        if (slot.phoneMesh) slot.phoneMesh.visible = false;
      }
      if (changed) poseAttr.needsUpdate = true;
      return;
    }

    const assignGroup = (slots: PoolSlot[], wantChild: boolean) => {
      const prevAssigned = new Set<number>();
      for (const s of slots) if (s.memberIndex >= 0) prevAssigned.add(s.memberIndex);

      const candidates: { m: CrowdMember; d: number; active: boolean }[] = [];
      for (const m of members) {
        if (m.child !== wantChild) continue;
        const d = Math.hypot(m.x - cam.x, m.z - cam.z);
        if (d <= 24 || (m.stage !== "idle" && prevAssigned.has(m.index) && d <= 26)) {
          candidates.push({ m, d, active: m.stage !== "idle" });
        }
      }
      candidates.sort((a, b) => (a.active === b.active ? a.d - b.d : a.active ? -1 : 1));
      const wanted = candidates.slice(0, slots.length);
      const wantedSet = new Set(wanted.map((c) => c.m.index));

      // Keep pinned active members and already-assigned members still in top N.
      const assignedThisPass = new Set<number>();
      const freeSlots: PoolSlot[] = [];
      for (const s of slots) {
        const cur = s.memberIndex >= 0 ? members[s.memberIndex] : null;
        if (cur && ((cur.stage !== "idle" && Math.hypot(cur.x - cam.x, cur.z - cam.z) <= 26) || wantedSet.has(cur.index))) {
          assignedThisPass.add(cur.index);
        } else {
          if (cur) {
            poseData[cur.index * 4 + 3] = cur.bobY;
            poseAttr.needsUpdate = true;
          }
          s.memberIndex = -1;
          freeSlots.push(s);
        }
      }

      // Fill free slots with unassigned wanted candidates.
      for (const c of wanted) {
        if (assignedThisPass.has(c.m.index)) continue;
        const slot = freeSlots.shift();
        if (!slot) break;
        slot.memberIndex = c.m.index;
        slot.lastX = c.m.x;
        slot.lastZ = c.m.z;
        slot.entry.person.clock = ((c.m.index * 0.618034) % 1) * Math.PI * 2;
        tintSlot(slot, c.m.index);
        assignedThisPass.add(c.m.index);
      }

      for (const s of freeSlots) {
        s.entry.actor.root.visible = false;
        s.entry.actor.mesh.visible = false;
        if (s.phoneMesh) s.phoneMesh.visible = false;
      }

      const handPos = new Vector3();
      for (const s of slots) {
        if (s.memberIndex < 0) continue;
        const m = members[s.memberIndex];
        assignedMembers.add(m.index);
        if (poseData[m.index * 4 + 3] !== -99) {
          poseData[m.index * 4 + 3] = -99;
          poseAttr.needsUpdate = true;
        }
        const range = Math.hypot(m.x - cam.x, m.z - cam.z);
        const movedDist = Math.hypot(m.x - s.lastX, m.z - s.lastZ);
        s.lastX = m.x;
        s.lastZ = m.z;
        const { actor, pose, person: p } = s.entry;
        p.x = m.x;
        p.y = m.y;
        p.z = m.z;
        p.yaw = m.face;
        p.clock += dt;
        Object.assign(p.gesture, m.gesture);
        actor.root.visible = actor.mesh.visible = true;
        const danceBounce = m.concert && m.stage === "idle" ? Math.abs(Math.sin(now * Math.PI * (128 / 60) + m.seed * 6)) * 0.06 : 0;
        actor.root.position.set(m.x, m.y - actor.sole + danceBounce, m.z);
        actor.root.rotation.y = m.face;
        actor.mesh.geometry = range < 12 ? actor.geometries.mid : actor.geometries.low;
        actor.mesh.castShadow = range < 18;
        pose.update(dt, movedDist, player.p);
        if (m.concert && m.stage === "idle") {
          if (m.filming && s.rArm) {
            s.rArm.rotation.x -= 1.05;
          } else if (s.rArm && s.lArm) {
            const pump = Math.sin(now * Math.PI * (128 / 60) + m.seed * 9) * 0.32;
            s.rArm.rotation.z += 1.2 + pump;
            s.lArm.rotation.z -= 1.2 + pump;
          }
        }
        actor.root.updateMatrixWorld();
        actor.mesh.matrix.copy(actor.root.matrixWorld);
        actor.mesh.matrixWorldNeedsUpdate = true;

        if (s.phoneMesh) {
          if (m.filming && m.stage === "idle" && s.rHand) {
            s.rHand.getWorldPosition(handPos);
            s.phoneMesh.position.copy(handPos).add(new Vector3(0, 0.08, 0));
            s.phoneMesh.rotation.y = m.face;
            s.phoneMesh.visible = true;
          } else {
            s.phoneMesh.visible = false;
          }
        }

        if (m.gesture.fall > 0) {
          const e = pose.hips.matrixWorld.elements;
          const low = Math.max(0, Math.min(1, 1.6 - (e[13] - m.y) * 1.6));
          t.makeScale(1 + 0.5 * low, 1, 1 + 0.5 * low).setPosition(e[12], m.y + 0.012, e[14]);
          shades.setMatrixAt(m.index, t);
          shades.instanceMatrix.needsUpdate = true;
        }
      }
    };

    assignedMembers.clear();
    assignGroup(adultSlots, false);
    assignGroup(childSlots, true);
  }

  function update(dt: number) {
    if (dt <= 0) return;
    now += dt;
    const veh = activeVehicle(game);
    const camX = game.camera.position.x, camZ = game.camera.position.z;
    const nearMaidanCam = Math.hypot(TREE.x - camX, TREE.z - camZ) < 120 || Math.hypot(STAGE.x - camX, STAGE.z - camZ) < 90;
    const nearMaidan = (veh ? veh.x : player.p.x) <= -250 || nearMaidanCam;

    if (!nearMaidan) {
      prevVeh = null;
      nearAdult = null;
      talkOffer.show(null);
      pushOffer.show(null);
      updateNearPool(dt, false);
      return;
    }

    const vehSpeed = veh ? Math.abs(veh.v) : 0;
    const pressingDrive = veh ? Math.abs(game.input.forward) > 0.15 : false;
    const intentDir = veh ? (veh.v < -0.05 ? -1 : veh.v > 0.05 ? 1 : (game.input.forward < -0.1 ? -1 : 1)) : 1;
    const way = veh ? veh.yaw - (veh.slip ?? 0) : 0;
    const fx = Math.sin(way) * intentDir, fz = Math.cos(way) * intentDir;
    const latX = fz, latZ = -fx;
    const half = veh?.shape?.half ?? SCOOTER.half;
    const travelWay = Math.atan2(fx, fz);
    const vehBox: VehicleBox | undefined = veh ? { x: veh.x, z: veh.z, fx, fz, latX, latZ, halfX: half.x, halfZ: half.z } : undefined;

    // Swept continuous vehicle segment tracking.
    const vx0 = veh && prevVeh === veh ? prevVehX : (veh?.x ?? 0);
    const vz0 = veh && prevVeh === veh ? prevVehZ : (veh?.z ?? 0);
    const vehMove = veh ? Math.hypot(veh.x - vx0, veh.z - vz0) : 0;
    const sweepSteps = veh && vehSpeed > KNOCK ? Math.max(1, Math.min(8, Math.ceil(vehMove / 0.35))) : 1;
    if (veh) {
      prevVeh = veh;
      prevVehX = veh.x;
      prevVehZ = veh.z;
    } else {
      prevVeh = null;
    }

    // Foot interaction detection (F Talk, G Push).
    const onFootHere = player.p.x <= -250 && ride.phase === "foot" && player.body.isEnabled() && !player.down && !game.params.cam;
    nearAdult = null;
    let nearDist = 2.35;
    if (onFootHere) {
      for (const m of members) {
        if (m.child || m.stage === "fall" || m.stage === "flee" || m.stage === "chase" || m.stage === "fight") continue;
        const d = Math.hypot(player.p.x - m.x, player.p.z - m.z);
        if (d < nearDist) {
          nearDist = d;
          nearAdult = m;
        }
      }
    }
    talkOffer.show(nearAdult ? "Talk" : null);
    pushOffer.show(nearAdult && nearDist <= 1.55 ? "Push" : null);

    let anyDirty = false;
    for (const m of members) {
      if (m.cooldown > 0) m.cooldown = Math.max(0, m.cooldown - dt);
      if (m.gesture.speech > 0) {
        m.gesture.speech += dt;
        if (m.gesture.speech >= m.gesture.lasts) {
          m.gesture.speech = 0;
          if (m.stage === "idle") m.gesture.turn = 0;
        }
      }

      if (veh && m.stage !== "fall") {
        const dx = m.x - veh.x, dz = m.z - veh.z;
        const ahead = dx * fx + dz * fz;
        const gap = ahead - half.z;
        const signedAside = dx * latX + dz * latZ;
        const aside = Math.abs(signedAside);
        const sideSign = Math.abs(signedAside) > 0.08 ? Math.sign(signedAside) : (m.seed < 0.5 ? 1 : -1);

        if (m.child) {
          // Children spot moving/revving vehicles early in BOTH forward & reverse and dart clear (D50).
          if ((vehSpeed > 0.25 || pressingDrive) && gap > -0.8 && gap < vehSpeed * 0.8 + 4.8 && aside < half.x + 1.5) {
            m.face = Math.atan2(veh.x - m.x, veh.z - m.z);
            const need = Math.max(0.95, half.x + 1.9 - aside);
            startDodge(m, latX, latZ, sideSign, need, 1.4, vehBox, 2.8);
          }
        } else {
          // Swept continuous vehicle impact & low-speed bus/car push-knockdown check.
          let struck = false;
          const pushKnock = (half.z >= 1.2 && pressingDrive && (vehSpeed > 0.35 || m.nudgeTimer > 0.18)) || (pressingDrive && m.nudgeTimer > 0.55);
          if (vehSpeed > KNOCK || pushKnock) {
            const steps = vehSpeed > KNOCK ? sweepSteps : 1;
            for (let k = 1; k <= steps; k++) {
              const frac = k / steps;
              const cx = vx0 + (veh.x - vx0) * frac;
              const cz = vz0 + (veh.z - vz0) * frac;
              const sdx = m.x - cx, sdz = m.z - cz;
              const sAhead = sdx * fx + sdz * fz;
              const sGap = sAhead - half.z;
              const sAside = Math.abs(sdx * latX + sdz * latZ);
              if (sAhead > -half.z * 0.5 && sGap <= 0.18 && sAside < half.x + 0.32) {
                cue("bump", { x: m.x, y: m.y, z: m.z }, 1);
                veh.v *= half.z > 2.6 ? 0.86 : half.z >= 1.2 ? 0.62 : 0.38;
                const throwWay = travelWay + sideSign * 0.72;
                const baseSpeed = half.z < 1.2
                  ? Math.min(11.5, 2.5 + vehSpeed * 1.05)
                  : half.z <= 2.6
                    ? Math.min(13.5, 3.2 + vehSpeed * 1.2)
                    : Math.min(15.0, 4.0 + vehSpeed * 1.3);
                // Guarantee strong lateral clearance (>= 3.2 m/s sideways) so heavy vehicles never trap adults under the bumper.
                const fwdSpeed = Math.max(2.0, baseSpeed * Math.cos(0.72));
                const latSpeed = Math.max(3.2, baseSpeed * Math.sin(0.72));
                m.vx = fx * fwdSpeed + latX * sideSign * latSpeed;
                m.vz = fz * fwdSpeed + latZ * sideSign * latSpeed;
                const throwLen = Math.hypot(m.vx, m.vz) || 1;
                m.stage = "fall";
                m.age = 0;
                m.nudgeTimer = 0;
                m.fall = 0.001;
                m.gesture.fall = 0.001;
                m.gesture.controlled = true;
                m.gesture.pace = 0;
                m.gesture.guard = 0;
                m.gesture.swing = 0;
                m.gesture.recoil = 0;
                m.hold = Math.min(1.15, Math.max(0.45, vehSpeed * 0.08));
                m.fallDirX = m.vx / throwLen;
                m.fallDirZ = m.vz / throwLen;
                m.face = wrap(throwWay + Math.PI);
                m.bobY = 0;
                m.dirty = true;
                hits++;
                struck = true;

                // Nearby idle witnesses turn toward the impact spot.
                for (const w of members) {
                  if (w !== m && w.stage === "idle" && Math.hypot(w.x - m.x, w.z - m.z) < 8) {
                    w.face = Math.atan2(m.x - w.x, m.z - w.z);
                    w.dirty = true;
                  }
                }
                speak(m, m.seed < 0.5 ? "hurt" : "struck", "worried", true);
                break;
              }
            }
          }
          if (!struck && vehSpeed > KNOCK && gap > 0.12 && gap < vehSpeed * 0.55 + 1.4 && aside < half.x + 0.9 && m.stage === "idle") {
            m.face = Math.atan2(veh.x - m.x, veh.z - m.z);
            m.dirty = true;
            if (m.seed < 0.55 || half.z >= 1.2) {
              startDodge(m, latX, latZ, sideSign, Math.max(1.0, half.x + 1.3 - aside), 1.2, vehBox, 2.4);
            }
          } else if (!struck && half.z >= 1.2 && (vehSpeed > 0.25 || pressingDrive) && gap > -0.8 && gap < vehSpeed * 0.8 + 4.8 && aside < half.x + 1.35) {
            // Proactive human instinct around heavy/moving buses and cars.
            m.nudgeTimer += dt;
            if (m.nudgeTimer > 0.10 && (m.stage === "idle" || m.stage === "return" || m.stage === "nudge")) {
              m.nudgeTimer = 0;
              m.face = Math.atan2(veh.x - m.x, veh.z - m.z);
              startDodge(m, latX, latZ, sideSign, Math.max(1.05, half.x + 1.5 - aside), 1.5, vehBox, 2.6);
            }
          } else if (!struck && (vehSpeed > 0.1 || pressingDrive) && vehSpeed <= KNOCK && gap > -0.2 && gap < 2.6 && aside < half.x + 0.55) {
            // Brief courtesy pause for slow scooters.
            m.nudgeTimer += dt;
            if (m.nudgeTimer > 0.45 && (m.stage === "idle" || m.stage === "return" || m.stage === "nudge")) {
              m.nudgeTimer = 0;
              m.face = Math.atan2(veh.x - m.x, veh.z - m.z);
              startDodge(m, latX, latZ, sideSign, Math.max(0.85, half.x + 1.1 - aside), 1.3, vehBox, 1.8);
            }
          } else if (!struck) {
            m.nudgeTimer = Math.max(0, m.nudgeTimer - dt);
          }
        }
      }

      // Lifecycle state machine.
      if (m.stage === "fall") {
        m.age += dt;
        const speedSq = m.vx * m.vx + m.vz * m.vz;
        if (speedSq > 0.001 && m.gesture.fall <= 0.75) {
          const nx = m.x + m.vx * dt, nz = m.z + m.vz * dt;
          if (onField(nx, nz) && Math.hypot(nx - TREE.x, nz - TREE.z) > RING + 0.4 && STALLS.every(({ at: [sx, sz] }) => Math.hypot(sx - nx, sz - nz) > 1.7)) {
            m.x = nx;
            m.z = nz;
            m.y = fieldHeight(nx, nz);
          } else {
            m.vx *= 0.2;
            m.vz *= 0.2;
          }
          const drag = Math.exp(-2.6 * dt);
          m.vx *= drag;
          m.vz *= drag;
        } else {
          m.vx = m.vz = 0;
        }
        if (m.gesture.fall > 0.88 && m.hold > 0) {
          m.hold = Math.max(0, m.hold - dt);
        } else {
          m.gesture.fall = Math.min(fallTime, m.gesture.fall + dt);
        }
        const gf = m.gesture.fall;
        m.fall = gf < 0.42 ? Math.min(1, gf / 0.42) : gf < 1.28 ? 1 : Math.max(0, 1 - (gf - 1.28) / (fallTime - 1.28));
        m.dirty = true;
        if (m.gesture.fall >= fallTime) {
          m.gesture.fall = 0;
          m.fall = 0;
          m.vx = m.vz = 0;
          triggerPostRiseReaction(m, veh);
        }
      } else if (m.stage === "shove") {
        m.age += dt;
        m.recoil = Math.max(0, 1 - m.age / 0.44);
        m.gesture.controlled = true;
        m.gesture.recoil = m.recoil;
        const backYaw = m.face + Math.PI;
        const stepBack = dt * (0.55 + m.recoil * 2.4);
        const nx = m.x + Math.sin(backYaw) * stepBack, nz = m.z + Math.cos(backYaw) * stepBack;
        if (canStand(nx, nz, m.index, 0.35)) {
          m.x = nx;
          m.z = nz;
          m.y = fieldHeight(nx, nz);
        }
        m.dirty = true;
        if (m.age >= 0.44) {
          m.recoil = 0;
          m.gesture.recoil = 0;
          if (m.temper === "runner") startFlee(m, m.x - player.p.x, m.z - player.p.z);
          else if (m.temper === "fighter") {
            m.stage = "chase";
            m.age = 0;
            m.hold = 8.0;
            m.windup = 0;
            speak(m, "chase", "annoyed", true);
          } else if (m.temper === "laugh") {
            m.stage = "laugh";
            m.age = 0;
            m.hold = 2.0;
          } else {
            m.stage = "call";
            m.age = 0;
            m.hold = 2.8;
            speak(m, "call", "worried", true);
          }
        }
      } else if (m.stage === "talk" || m.stage === "laugh" || m.stage === "call") {
        m.age += dt;
        m.gesture.controlled = m.stage === "call";
        m.gesture.guard = m.stage === "call" ? 0.75 : 0;
        m.gesture.pace = 0;
        m.face = Math.atan2(player.p.x - m.x, player.p.z - m.z);
        m.dirty = true;
        if (m.age >= m.hold || Math.hypot(player.p.x - m.x, player.p.z - m.z) > 12) {
          m.gesture.guard = 0;
          m.stage = "return";
          m.age = 0;
        }
      } else if (m.stage === "flee") {
        m.age += dt;
        m.gesture.controlled = true;
        m.gesture.pace = 3.65;
        m.face = Math.atan2(m.targetX - m.x, m.targetZ - m.z);
        const done = stepToward(m, m.targetX, m.targetZ, 3.65, dt, 13, true);
        if (done || m.age >= m.hold) {
          m.gesture.pace = 0;
          m.stage = "return";
          m.age = 0;
        }
      } else if (m.stage === "chase") {
        m.age += dt;
        const px = veh ? veh.x : player.p.x, pz = veh ? veh.z : player.p.z;
        const dist = Math.hypot(px - m.x, pz - m.z);
        m.face = Math.atan2(px - m.x, pz - m.z);
        m.gesture.controlled = true;
        if (veh && dist <= 2.8) {
          // Player is in a vehicle: stand at the window and shout!
          m.gesture.pace = 0;
          m.stage = "call";
          m.age = 0;
          m.hold = 3.0;
          speak(m, "dare", "annoyed", true);
        } else if (!veh && dist <= 1.35) {
          m.gesture.pace = 0;
          m.stage = "fight";
          m.windup = 0.001;
        } else if (m.age >= m.hold || dist > 26) {
          m.gesture.pace = 0;
          m.stage = "return";
          m.age = 0;
        } else {
          m.gesture.pace = 3.95;
          stepToward(m, px, pz, 3.95, dt, 14, true);
        }
      } else if (m.stage === "fight") {
        const px = player.p.x, pz = player.p.z;
        const dist = Math.hypot(px - m.x, pz - m.z);
        m.face = Math.atan2(px - m.x, pz - m.z);
        m.gesture.controlled = true;
        m.gesture.guard = 1;
        m.gesture.pace = 0;
        if (veh || player.down || dist > 2.2) {
          m.gesture.guard = 0;
          m.gesture.swing = 0;
          m.windup = 0;
          m.stage = veh || player.down ? "call" : "chase";
          m.age = 0;
          m.hold = veh || player.down ? 2.2 : 6.0;
          if (player.down) speak(m, "won", "annoyed", true);
        } else {
          const prevW = m.windup;
          m.windup += dt;
          m.gesture.swing = Math.max(0, m.windup);
          if (prevW < 0.32 && m.windup >= 0.32 && dist < 1.45) {
            const res = player.hit(m.x, m.z);
            speak(m, res === "down" ? "won" : "hit", "annoyed", true);
            if (res === "down") {
              m.gesture.guard = 0;
              m.gesture.swing = 0;
              m.stage = "return";
              m.age = 0;
            }
          }
          if (m.windup > 0.62) {
            m.windup = -0.65;
            m.gesture.swing = 0;
          }
        }
        m.dirty = true;
      } else if (m.stage === "nudge") {
        m.age += dt;
        m.gesture.controlled = true;
        m.gesture.pace = 1.6;
        stepToward(m, m.targetX, m.targetZ, 1.6, dt, 8, true);
        if (m.age >= m.hold) {
          m.gesture.pace = 0;
          m.stage = "return";
          m.age = 0;
        }
      } else if (m.stage === "dodge") {
        m.age += dt;
        const speed = m.dodgeSpeed || (m.child ? 2.8 : 1.8);
        m.gesture.controlled = true;
        m.gesture.pace = speed;
        stepToward(m, m.targetX, m.targetZ, speed, dt, 11, true);
        const vehicleStillNear = veh && Math.hypot(m.x - veh.x, m.z - veh.z) < 5.0;
        if (m.age >= m.hold && !vehicleStillNear) {
          m.dodgeSpeed = 0;
          m.gesture.pace = 0;
          m.stage = "return";
          m.age = 0;
        }
      } else if (m.stage === "return") {
        m.gesture.controlled = true;
        m.gesture.guard = 0;
        m.gesture.swing = 0;
        m.gesture.recoil = 0;
        m.gesture.pace = 1.35;
        const arrived = stepToward(m, m.homeX, m.homeZ, 1.35, dt, 9);
        if (arrived) {
          m.stage = "idle";
          m.gesture.controlled = false;
          m.gesture.pace = 0;
          m.gesture.turn = 0;
          m.bobY = 0;
          m.face = m.homeFace;
          m.dirty = true;
        } else {
          m.face = Math.atan2(m.homeX - m.x, m.homeZ - m.z);
        }
      }

      if (m.dirty) {
        anyDirty = true;
        at.set([m.x, m.y, m.z, m.face], m.index * 4);
        const bobOrHidden = assignedMembers.has(m.index) ? -99 : m.bobY;
        poseData.set([m.fall, m.fallDirX, m.fallDirZ, bobOrHidden], m.index * 4);
        setShadow(m);
        m.dirty = false;
      }
    }

    if (anyDirty) {
      atAttr.needsUpdate = true;
      poseAttr.needsUpdate = true;
      shades.instanceMatrix.needsUpdate = true;
    }

    updateNearPool(dt, nearMaidanCam);
  }

  function read() {
    let active = 0, fallen = 0, dodging = 0;
    const sample: { index: number; x: number; y: number; z: number; homeX: number; homeZ: number; child: boolean; stage: CrowdStage; fall: number }[] = [];
    const seen = new Set<number>();
    let adults = 0, children = 0;
    for (const m of members) {
      if (m.stage !== "idle") active++;
      if (m.stage === "fall") fallen++;
      if (m.stage === "dodge") dodging++;
      const want = m.stage !== "idle" || (m.child ? children < 6 : adults < 12);
      if (want && sample.length < 30 && !seen.has(m.index)) {
        seen.add(m.index);
        if (m.child) children++;
        else adults++;
        sample.push({ index: m.index, x: +m.x.toFixed(3), y: +m.y.toFixed(3), z: +m.z.toFixed(3), homeX: +m.homeX.toFixed(3), homeZ: +m.homeZ.toFixed(3), child: m.child, stage: m.stage, fall: +m.fall.toFixed(3) });
      }
    }
    const rigCount = pool.reduce((n, s) => n + (s.memberIndex >= 0 ? 1 : 0), 0);
    return { count: members.length, active, fallen, dodging, hits, childHits: 0, nudges, rigCount, sample };
  }

  return { mesh, rigGroup, shades, count: members.length, update, horn, read };
}
