// Living birds of Caltex Junction, Kannur:
// - Batch 1 (InstancedMesh): Indian House Crows hopping, pecking, looking around and flushing with a call when approached within ~4 m.
// - Batch 2 (InstancedMesh): White Cattle Egrets & Rock Pigeons roosting in the big rain tree over the auto stand (x ~ 30, z ~ -20, y 5..14 m) and on wires, flying in & out.
// - Realistic asymmetric wing beat (fast power downstroke, slower wrist-folded upstroke, counter-moving body heave, glide before landing).
// - Dropping event under the big rain tree with splash, wet sound, look-up/wipe gesture (<= 1.2 s hold), and the people near react.
import {
  DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3,
} from "three/webgpu";
import { cue } from "../../audio/index.ts";
import type { Feature, Game } from "../../core/feature.ts";
import { NOT_MIRRORED } from "../../look/light.ts";
import { groundAt, inBuilding } from "../../world/street/geo.ts";
import { random } from "../../world/street/kit.ts";
import { buildDroppingVisuals, createDroppingController, type DroppingVisuals } from "./dropping.ts";
import { buildCrowGeometry, buildFlockGeometry, createBirdMaterial } from "./geometry.ts";
import {
  AUTO_TREE, buildCrowPerches, buildEgretPerches, buildPigeonPerches, type Perch,
} from "./perches.ts";

export { buildCrowGeometry, buildFlockGeometry } from "./geometry.ts";
export { AUTO_TREE } from "./perches.ts";

const COUNT_CROWS = 14;
const COUNT_EGRETS = 14;
const COUNT_PIGEONS = 12;
const COUNT_FLOCK = COUNT_EGRETS + COUNT_PIGEONS;

const SPOOK_DIST = 4.1;
const SPOOK_VERT = 2.9;

type BirdSpecies = "crow" | "egret" | "pigeon";
type BirdMode = "perch" | "hop" | "peck" | "fly";

interface BirdAgent {
  readonly id: number;
  readonly species: BirdSpecies;
  readonly scale: number;
  readonly beatHz: number;
  readonly cruiseSpeed: number;
  mode: BirdMode;
  perchIndex: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  bank: number;

  // Ground hop / peck / head-look timers
  stateTimer: number;
  flightDelay: number;
  spookDelay: number;
  hopStartX: number;
  hopStartZ: number;
  hopEndX: number;
  hopEndZ: number;
  hopT: number;
  hopDur: number;
  peckT: number;
  headYaw: number;
  headYawTarget: number;
  headPitch: number;
  headLookTimer: number;

  // Flight Bezier trajectory & wingbeat phase
  flyT: number;
  flyDur: number;
  p0x: number; p0y: number; p0z: number;
  p1x: number; p1y: number; p1z: number;
  p2x: number; p2y: number; p2z: number;
  p3x: number; p3y: number; p3z: number;
  wingPhase: number;
  spread: number;
  flapAngle: number;
  wristFold: number;
  tailSpread: number;
  legTuck: number;
  bodyHeave: number;
  glideStart: number;
  takeoffBoost: number;
}

interface WingSample {
  angle: number;
  wrist: number;
  heave: number;
}

/**
 * Real avian wingbeat kinematics:
 * - Downstroke (0..0.38): faster, stronger power sweep (+0.74 -> -0.58 rad), wings straight, body pushed UP.
 * - Upstroke (0.38..1.0): slower recovery sweep (-0.58 -> +0.74 rad), wrist bends inward to cut drag, body dips slightly.
 */
function sampleWingBeat(phase: number, species: BirdSpecies, out: WingSample): void {
  const u = ((phase % 1) + 1) % 1;
  const downFrac = 0.38;
  const ampUp = species === "egret" ? 0.68 : species === "pigeon" ? 0.78 : 0.74;
  const ampDown = species === "egret" ? -0.56 : species === "pigeon" ? -0.60 : -0.58;
  const heaveScale = species === "egret" ? 0.052 : species === "pigeon" ? 0.024 : 0.040;

  if (u < downFrac) {
    const t = u / downFrac;
    const ease = t * t * (3 - 2 * t);
    out.angle = ampUp + (ampDown - ampUp) * ease;
    out.wrist = 0.02 * Math.sin(t * Math.PI);
    // Body rises against the downward wing thrust.
    out.heave = Math.sin(t * Math.PI) * heaveScale;
  } else {
    const t = (u - downFrac) / (1 - downFrac);
    const ease = t * t * (3 - 2 * t);
    out.angle = ampDown + (ampUp - ampDown) * ease;
    // Wrist flexes inward on recovery stroke to minimise upward air resistance.
    out.wrist = Math.sin(t * Math.PI) * (species === "egret" ? 0.42 : 0.56);
    out.heave = -Math.sin(t * Math.PI) * heaveScale * 0.58;
  }
}

function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function cubic(a: number, b: number, c: number, d: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * a + 3 * mt * mt * t * b + 3 * mt * t * t * c + t * t * t * d;
}

function cubicDeriv(a: number, b: number, c: number, d: number, t: number): number {
  const mt = 1 - t;
  return 3 * mt * mt * (b - a) + 6 * mt * t * (c - b) + 3 * t * t * (d - c);
}

interface BuiltBirds {
  group: Group;
  crowMesh: InstancedMesh;
  crowAnim: InstancedBufferAttribute;
  crowAnim2: InstancedBufferAttribute;
  flockMesh: InstancedMesh;
  flockAnim: InstancedBufferAttribute;
  flockAnim2: InstancedBufferAttribute;
  droppingVisuals: DroppingVisuals;
}

let built: BuiltBirds | null = null;

/** Builds the 2 instanced bird batches + hidden dropping visuals (usable offline by checks too). */
export function buildBirdMeshes(): BuiltBirds {
  const group = new Group();
  group.name = "Birds";

  const crowGeo = buildCrowGeometry();
  const crowAnim = new InstancedBufferAttribute(new Float32Array(COUNT_CROWS * 4), 4);
  const crowAnim2 = new InstancedBufferAttribute(new Float32Array(COUNT_CROWS * 4), 4);
  crowAnim.setUsage(DynamicDrawUsage);
  crowAnim2.setUsage(DynamicDrawUsage);
  crowGeo.setAttribute("aAnim", crowAnim);
  crowGeo.setAttribute("aAnim2", crowAnim2);

  const crowMesh = new InstancedMesh(crowGeo, createBirdMaterial(false), COUNT_CROWS);
  crowMesh.name = "BirdsCrows";
  crowMesh.castShadow = false;
  crowMesh.receiveShadow = true;
  crowMesh.frustumCulled = false;
  crowMesh.layers.set(NOT_MIRRORED);
  crowMesh.instanceMatrix.setUsage(DynamicDrawUsage);

  const flockGeo = buildFlockGeometry();
  const flockAnim = new InstancedBufferAttribute(new Float32Array(COUNT_FLOCK * 4), 4);
  const flockAnim2 = new InstancedBufferAttribute(new Float32Array(COUNT_FLOCK * 4), 4);
  flockAnim.setUsage(DynamicDrawUsage);
  flockAnim2.setUsage(DynamicDrawUsage);
  flockGeo.setAttribute("aAnim", flockAnim);
  flockGeo.setAttribute("aAnim2", flockAnim2);

  const flockMesh = new InstancedMesh(flockGeo, createBirdMaterial(true), COUNT_FLOCK);
  flockMesh.name = "BirdsTreeFlock";
  flockMesh.castShadow = false;
  flockMesh.receiveShadow = true;
  flockMesh.frustumCulled = false;
  flockMesh.layers.set(NOT_MIRRORED);
  flockMesh.instanceMatrix.setUsage(DynamicDrawUsage);

  const droppingVisuals = buildDroppingVisuals();
  group.add(crowMesh, flockMesh, droppingVisuals.group);

  return { group, crowMesh, crowAnim, crowAnim2, flockMesh, flockAnim, flockAnim2, droppingVisuals };
}

export default {
  build(_ctx, parts) {
    built = buildBirdMeshes();
    parts.push({ object: built.group });
  },

  start(game: Game) {
    if (!built) return;
    const { crowMesh, crowAnim, crowAnim2, flockMesh, flockAnim, flockAnim2, droppingVisuals } = built;
    const rand = random(20261228);

    const crowPerches = buildCrowPerches();
    const egretPerches = buildEgretPerches();
    const pigeonPerches = buildPigeonPerches();

    const crowBusy = new Uint8Array(crowPerches.length);
    const egretBusy = new Uint8Array(egretPerches.length);
    const pigeonBusy = new Uint8Array(pigeonPerches.length);

    function makeAgent(
      id: number,
      species: BirdSpecies,
      perches: readonly Perch[],
      busy: Uint8Array,
      perchIdx: number,
    ): BirdAgent {
      const p = perches[perchIdx];
      busy[perchIdx] = 1;
      const scale = species === "crow"
        ? rand(0.92, 1.08)
        : species === "egret"
          ? rand(0.94, 1.08)
          : rand(0.92, 1.06);
      const beatHz = species === "egret" ? rand(2.25, 2.65) : species === "pigeon" ? rand(5.2, 6.1) : rand(3.3, 3.8);
      const cruiseSpeed = species === "egret" ? rand(7.8, 9.6) : species === "pigeon" ? rand(10.2, 12.6) : rand(8.6, 10.6);
      return {
        id,
        species,
        scale,
        beatHz,
        cruiseSpeed,
        mode: "perch",
        perchIndex: perchIdx,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw + rand(-0.35, 0.35),
        pitch: 0,
        bank: 0,
        stateTimer: rand(0.6, 2.8),
        flightDelay: species === "crow" ? rand(18, 55) : rand(8, 28),
        spookDelay: -1,
        hopStartX: p.x,
        hopStartZ: p.z,
        hopEndX: p.x,
        hopEndZ: p.z,
        hopT: 0,
        hopDur: 0.28,
        peckT: 0,
        headYaw: rand(-0.35, 0.35),
        headYawTarget: 0,
        headPitch: 0,
        headLookTimer: rand(0.3, 1.4),
        flyT: 0,
        flyDur: 4,
        p0x: p.x, p0y: p.y, p0z: p.z,
        p1x: p.x, p1y: p.y, p1z: p.z,
        p2x: p.x, p2y: p.y, p2z: p.z,
        p3x: p.x, p3y: p.y, p3z: p.z,
        wingPhase: rand(0, 1),
        spread: 0,
        flapAngle: 0,
        wristFold: 0,
        tailSpread: 0,
        legTuck: 0,
        bodyHeave: 0,
        glideStart: 0.72,
        takeoffBoost: 0,
      };
    }

    // Spawn 14 House Crows: first 7 on ground/apron/road, next 7 across walls, wires, hoardings & roofs.
    const crowStarts = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 14, 15, 18, 20];
    const crows: BirdAgent[] = crowStarts.slice(0, COUNT_CROWS).map((pi, i) =>
      makeAgent(i, "crow", crowPerches, crowBusy, pi),
    );

    // Spawn 14 White Cattle Egrets (12 in the big rain tree at (30,-20), 2 on west tree / flying in & out).
    const egrets: BirdAgent[] = Array.from({ length: COUNT_EGRETS }, (_, i) =>
      makeAgent(i, "egret", egretPerches, egretBusy, i % egretPerches.length),
    );

    // Spawn 12 Rock Pigeons (6 in the big rain tree, 6 on overhead wires).
    const pigeons: BirdAgent[] = Array.from({ length: COUNT_PIGEONS }, (_, i) =>
      makeAgent(COUNT_EGRETS + i, "pigeon", pigeonPerches, pigeonBusy, i % pigeonPerches.length),
    );

    let spookedTotal = 0;
    let lastCrowCallAt = -10;
    let simTime = 0;

    function pickPerch(
      perches: readonly Perch[],
      busy: Uint8Array,
      current: number,
      avoidX: number,
      avoidZ: number,
      minAvoidDist: number,
    ): number {
      const candidates: number[] = [];
      for (let i = 0; i < perches.length; i++) {
        if (i === current || busy[i]) continue;
        const p = perches[i];
        if (Math.hypot(p.x - avoidX, p.z - avoidZ) < minAvoidDist) continue;
        candidates.push(i);
      }
      if (candidates.length === 0) {
        for (let i = 0; i < perches.length; i++) {
          if (i !== current && !busy[i]) candidates.push(i);
        }
      }
      if (candidates.length === 0) return current;
      return candidates[Math.floor(rand(0, candidates.length))];
    }

    function launchFlight(
      b: BirdAgent,
      perches: readonly Perch[],
      busy: Uint8Array,
      targetIdx: number,
      awayX: number,
      awayZ: number,
      wideLoop: boolean,
    ) {
      if (b.perchIndex >= 0 && b.perchIndex < busy.length) busy[b.perchIndex] = 0;
      busy[targetIdx] = 1;
      b.perchIndex = targetIdx;

      const dst = perches[targetIdx];
      b.p0x = b.x;
      b.p0y = b.y;
      b.p0z = b.z;
      b.p3x = dst.x;
      b.p3y = dst.y;
      b.p3z = dst.z;

      const dx = dst.x - b.x;
      const dz = dst.z - b.z;
      const dist = Math.hypot(dx, dz);

      // Compute launch direction away from threat (or outward from tree for circling flocks).
      let dirX = b.x - awayX;
      let dirZ = b.z - awayZ;
      const awayLen = Math.hypot(dirX, dirZ);
      if (awayLen > 0.1) {
        dirX /= awayLen;
        dirZ /= awayLen;
      } else {
        dirX = Math.sin(b.yaw);
        dirZ = Math.cos(b.yaw);
      }

      if (wideLoop || dist < 5) {
        // Wide graceful loop over the auto stand / junction before returning to roost.
        const side = (b.id % 2 === 0 ? 1 : -1) * rand(14, 24);
        const outAngle = rand(0, Math.PI * 2);
        const loopR = b.species === "egret" ? rand(18, 30) : rand(12, 22);
        const apexY = Math.max(b.y, dst.y) + (b.species === "egret" ? rand(5.5, 10.5) : rand(4.0, 7.5));
        b.p1x = b.x + Math.sin(outAngle) * loopR;
        b.p1y = apexY;
        b.p1z = b.z + Math.cos(outAngle) * loopR;
        b.p2x = dst.x + Math.sin(outAngle + 1.45) * Math.abs(side);
        b.p2y = apexY - rand(1.0, 2.5);
        b.p2z = dst.z + Math.cos(outAngle + 1.45) * Math.abs(side);
        b.flyDur = Math.max(4.5, (loopR * 2.5) / b.cruiseSpeed);
      } else {
        const apexY = Math.max(b.y, dst.y) + Math.min(9.5, 3.2 + dist * 0.14);
        const perpX = -dz / dist;
        const perpZ = dx / dist;
        const bow = (b.id % 2 === 0 ? 1 : -1) * Math.min(8.5, dist * rand(0.14, 0.30));
        b.p1x = b.x + dirX * 3.8 + dx * 0.28 + perpX * bow;
        b.p1y = apexY;
        b.p1z = b.z + dirZ * 3.8 + dz * 0.28 + perpZ * bow;
        b.p2x = dst.x - dx * 0.26 + perpX * bow * 0.55;
        b.p2y = Math.max(dst.y + 1.8, apexY - rand(0.8, 2.2));
        b.p2z = dst.z - dz * 0.26 + perpZ * bow * 0.55;
        b.flyDur = Math.max(2.2, (dist + 6) / b.cruiseSpeed);
      }

      b.mode = "fly";
      b.flyT = 0;
      b.spookDelay = -1;
      b.takeoffBoost = 0.85;
      b.glideStart = b.species === "pigeon" ? rand(0.68, 0.78) : rand(0.70, 0.80);
      b.headYaw = 0;
      b.headPitch = -0.08;
    }

    function spookCrow(b: BirdAgent, threatX: number, threatZ: number, callAllowed: boolean) {
      if (b.mode === "fly") return;
      const target = pickPerch(crowPerches, crowBusy, b.perchIndex, threatX, threatZ, 12);
      if (callAllowed && simTime - lastCrowCallAt > 0.65 && !game.params.rain) {
        cue("crow", { x: b.x, y: b.y + 0.3, z: b.z }, 0.85);
        lastCrowCallAt = simTime;
      }
      spookedTotal++;
      launchFlight(b, crowPerches, crowBusy, target, threatX, threatZ, false);
      // Flock contagion: startle other nearby perched/ground crows a fraction of a second later.
      for (const other of crows) {
        if (other !== b && other.mode !== "fly" && other.spookDelay < 0) {
          if (Math.hypot(other.x - b.x, other.z - b.z) < 3.6 && Math.abs(other.y - b.y) < 2.2) {
            other.spookDelay = rand(0.14, 0.34);
          }
        }
      }
    }

    // Start 3 egrets and 2 pigeons already cruising in the air so the sky over the auto stand feels immediately alive!
    for (const idx of [2, 7, 11]) {
      const eg = egrets[idx];
      const nextP = pickPerch(egretPerches, egretBusy, eg.perchIndex, eg.x, eg.z, 3);
      launchFlight(eg, egretPerches, egretBusy, nextP, AUTO_TREE.x, AUTO_TREE.z, true);
      eg.flyT = rand(0.15, 0.65);
    }
    for (const idx of [1, 8]) {
      const pg = pigeons[idx];
      const nextP = pickPerch(pigeonPerches, pigeonBusy, pg.perchIndex, pg.x, pg.z, 3);
      launchFlight(pg, pigeonPerches, pigeonBusy, nextP, AUTO_TREE.x, AUTO_TREE.z, true);
      pg.flyT = rand(0.15, 0.65);
    }

    // Dropping controller under the big rain tree at (30, -20).
    const dropping = createDroppingController(game, droppingVisuals, rand, () => {
      // One perched egret/pigeon overhead flutters off when a dropping falls!
      for (const eg of egrets) {
        if (eg.mode === "perch" && Math.hypot(eg.x - AUTO_TREE.x, eg.z - AUTO_TREE.z) < AUTO_TREE.radius + 1) {
          const nextP = pickPerch(egretPerches, egretBusy, eg.perchIndex, eg.x, eg.z, 4);
          launchFlight(eg, egretPerches, egretBusy, nextP, game.player.p.x, game.player.p.z, true);
          break;
        }
      }
    });

    // Scratch objects for zero per-frame allocations.
    const wingOut: WingSample = { angle: 0, wrist: 0, heave: 0 };
    const mat = new Matrix4();
    const pos = new Vector3();
    const quat = new Quaternion();
    const euler = new Euler(0, 0, 0, "YXZ");
    const scl = new Vector3();

    function checkThreatForCrow(b: BirdAgent): { x: number; z: number } | null {
      // 1. Player (walking or riding)
      const pp = game.player.p;
      if (Math.abs(pp.y - b.y) < SPOOK_VERT && Math.hypot(pp.x - b.x, pp.z - b.z) < SPOOK_DIST) {
        return { x: pp.x, z: pp.z };
      }
      // 2. Moving traffic vehicles (autos, cars, buses, scooters)
      const vehicles = game.traffic.vehicles;
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (Math.abs(v.v) < 0.6) continue;
        const vy = v.y ?? 0;
        if (Math.abs(vy - b.y) < SPOOK_VERT + 1.0 && Math.hypot(v.x - b.x, v.z - b.z) < SPOOK_DIST + 1.1) {
          return { x: v.x, z: v.z };
        }
      }
      // 3. Nearby walking pedestrians
      const people = game.people.entries;
      for (let i = 0; i < people.length; i++) {
        const w = people[i].person;
        if (Math.abs(w.y - b.y) < SPOOK_VERT && Math.hypot(w.x - b.x, w.z - b.z) < SPOOK_DIST - 0.5) {
          return { x: w.x, z: w.z };
        }
      }
      return null;
    }

    function updateBird(
      b: BirdAgent,
      perches: readonly Perch[],
      busy: Uint8Array,
      dt: number,
      allowSpook: boolean,
    ) {
      const perch = perches[b.perchIndex];

      // Delayed contagion spook check
      if (b.spookDelay >= 0) {
        b.spookDelay -= dt;
        if (b.spookDelay <= 0 && b.mode !== "fly") {
          spookCrow(b, game.player.p.x, game.player.p.z, false);
          return;
        }
      }

      if (allowSpook && b.mode !== "fly" && perch.y < 3.2) {
        const threat = checkThreatForCrow(b);
        if (threat) {
          spookCrow(b, threat.x, threat.z, true);
          return;
        }
      }

      if (b.mode === "fly") {
        b.flyT += dt / b.flyDur;
        if (b.flyT >= 1) {
          b.flyT = 1;
          b.mode = "perch";
          b.x = perch.x;
          b.y = perch.y;
          b.z = perch.z;
          b.yaw = perch.yaw + rand(-0.4, 0.4);
          b.pitch = 0;
          b.bank = 0;
          b.spread = 0;
          b.flapAngle = 0;
          b.wristFold = 0;
          b.tailSpread = 0;
          b.legTuck = 0;
          b.bodyHeave = 0;
          b.stateTimer = rand(1.2, 3.4);
          b.flightDelay = b.species === "crow" ? rand(24, 62) : rand(10, 32);
          return;
        }

        const t = b.flyT;
        const nx = cubic(b.p0x, b.p1x, b.p2x, b.p3x, t);
        const ny = cubic(b.p0y, b.p1y, b.p2y, b.p3y, t);
        const nz = cubic(b.p0z, b.p1z, b.p2z, b.p3z, t);
        const vx = cubicDeriv(b.p0x, b.p1x, b.p2x, b.p3x, t) / b.flyDur;
        const vy = cubicDeriv(b.p0y, b.p1y, b.p2y, b.p3y, t) / b.flyDur;
        const vz = cubicDeriv(b.p0z, b.p1z, b.p2z, b.p3z, t) / b.flyDur;

        const targetYaw = Math.atan2(vx, vz);
        const turnRate = wrapAngle(targetYaw - b.yaw);
        b.yaw = wrapAngle(b.yaw + turnRate * Math.min(1, dt * 8));
        b.bank += (Math.max(-0.55, Math.min(0.55, -turnRate * 1.4)) - b.bank) * Math.min(1, dt * 6);

        const horiz = Math.max(0.5, Math.hypot(vx, vz));
        const timeLeft = (1 - t) * b.flyDur;
        const flaring = timeLeft < 0.46;
        const gliding = !flaring && t >= b.glideStart;

        const climbPitch = Math.atan2(-vy, horiz) * 0.65;
        const targetPitch = flaring ? -0.38 : climbPitch;
        b.pitch += (targetPitch - b.pitch) * Math.min(1, dt * 7);

        b.takeoffBoost = Math.max(0, b.takeoffBoost - dt);
        const rateMul = b.takeoffBoost > 0 ? 1.38 : flaring ? 1.25 : 1.0;

        b.spread += (1 - b.spread) * Math.min(1, dt * 14);
        b.legTuck += ((flaring ? 0 : 1) - b.legTuck) * Math.min(1, dt * 8);
        b.tailSpread += ((flaring ? 1.0 : gliding ? 0.35 : 0.08) - b.tailSpread) * Math.min(1, dt * 8);

        if (gliding) {
          // Smooth glide before landing: wings held steady with slight arch (or V-dihedral on pigeons).
          const glideAngle = b.species === "pigeon" ? 0.28 : b.species === "egret" ? 0.10 : 0.08;
          b.flapAngle += (glideAngle - b.flapAngle) * Math.min(1, dt * 7);
          b.wristFold += (0.06 - b.wristFold) * Math.min(1, dt * 7);
          b.bodyHeave += (0 - b.bodyHeave) * Math.min(1, dt * 7);
        } else {
          b.wingPhase = (b.wingPhase + dt * b.beatHz * rateMul) % 1;
          sampleWingBeat(b.wingPhase, b.species, wingOut);
          b.flapAngle = wingOut.angle;
          b.wristFold = wingOut.wrist;
          b.bodyHeave = wingOut.heave;
        }

        b.x = nx;
        b.y = ny + b.bodyHeave;
        b.z = nz;
        b.headYaw *= Math.exp(-dt * 10);
        b.headPitch += (-0.06 - b.headPitch) * Math.min(1, dt * 8);
        return;
      }

      // ---- Ground / Perch life ----
      b.spread += (0 - b.spread) * Math.min(1, dt * 12);
      b.flapAngle *= Math.exp(-dt * 10);
      b.wristFold *= Math.exp(-dt * 10);
      b.legTuck *= Math.exp(-dt * 12);
      b.bodyHeave *= Math.exp(-dt * 12);
      b.bank *= Math.exp(-dt * 10);

      // Discrete saccadic head turns (birds snap their heads and hold, never wobbling smoothly).
      b.headLookTimer -= dt;
      if (b.headLookTimer <= 0 && b.mode !== "peck") {
        b.headLookTimer = rand(0.45, 1.55);
        b.headYawTarget = rand(-0.75, 0.75);
      }
      b.headYaw += (b.headYawTarget - b.headYaw) * Math.min(1, dt * 15);

      if (b.mode === "hop") {
        b.hopT += dt / b.hopDur;
        if (b.hopT >= 1) {
          b.hopT = 1;
          b.x = b.hopEndX;
          b.z = b.hopEndZ;
          b.y = groundAt(b.x, b.z);
          b.mode = "perch";
          b.pitch = 0;
          b.stateTimer = rand(0.4, 1.5);
        } else {
          const u = b.hopT;
          b.x = b.hopStartX + (b.hopEndX - b.hopStartX) * u;
          b.z = b.hopStartZ + (b.hopEndZ - b.hopStartZ) * u;
          const baseGround = groundAt(b.x, b.z);
          b.y = baseGround + Math.sin(u * Math.PI) * 0.14;
          b.pitch = (0.5 - u) * 0.25;
          b.spread = Math.sin(u * Math.PI) * 0.16;
        }
        return;
      }

      if (b.mode === "peck") {
        b.peckT += dt;
        const dur = 0.68;
        if (b.peckT >= dur) {
          b.mode = "perch";
          b.pitch = 0;
          b.headPitch = 0;
          b.tailSpread = 0;
          b.stateTimer = rand(0.6, 2.0);
        } else {
          // Crisp double-peck at ground litter with tail tilting upward to counterbalance.
          const u = b.peckT / dur;
          const tap = Math.sin(u * Math.PI * 2);
          const dip = Math.max(0, Math.abs(tap));
          b.pitch = dip * 0.58;
          b.headPitch = dip * 0.65;
          b.tailSpread = -dip * 0.35;
        }
        return;
      }

      // Resting / watching on ground or perch
      b.pitch *= Math.exp(-dt * 10);
      b.headPitch += (0 - b.headPitch) * Math.min(1, dt * 10);
      b.tailSpread *= Math.exp(-dt * 8);

      b.flightDelay -= dt;
      if (b.flightDelay <= 0) {
        const loop = b.species !== "crow" && rand() < 0.45;
        const nextP = pickPerch(perches, busy, b.perchIndex, b.x, b.z, b.species === "crow" ? 8 : 3);
        launchFlight(b, perches, busy, nextP, b.x, b.z, loop);
        return;
      }

      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        if (perch.kind === "ground" && perch.roamRadius > 0) {
          const roll = rand();
          if (roll < 0.48) {
            // Quick side/forward hop within safe roam radius
            const ang = rand(0, Math.PI * 2);
            const hopDist = rand(0.28, 0.55);
            let tx = b.x + Math.sin(ang) * hopDist;
            let tz = b.z + Math.cos(ang) * hopDist;
            if (Math.hypot(tx - perch.x, tz - perch.z) > perch.roamRadius) {
              const back = Math.atan2(perch.x - b.x, perch.z - b.z) + rand(-0.4, 0.4);
              tx = b.x + Math.sin(back) * hopDist;
              tz = b.z + Math.cos(back) * hopDist;
            }
            if (!inBuilding(tx, tz, 0.55)) {
              b.hopStartX = b.x;
              b.hopStartZ = b.z;
              b.hopEndX = tx;
              b.hopEndZ = tz;
              b.yaw = Math.atan2(tx - b.x, tz - b.z);
              b.hopT = 0;
              b.hopDur = rand(0.24, 0.34);
              b.mode = "hop";
              return;
            }
          } else if (roll < 0.82) {
            // Double peck at ground crumbs
            b.mode = "peck";
            b.peckT = 0;
            return;
          }
        }
        // Subtle perch turn / alert pause
        b.yaw = wrapAngle(b.yaw + rand(-0.6, 0.6));
        b.stateTimer = rand(1.1, 3.2);
      }
    }

    function writeBatch(
      agents: readonly BirdAgent[],
      mesh: InstancedMesh,
      animA: InstancedBufferAttribute,
      animB: InstancedBufferAttribute,
      isFlock: boolean,
    ) {
      for (let i = 0; i < agents.length; i++) {
        const b = agents[i];
        pos.set(b.x, b.y, b.z);
        euler.set(b.pitch, b.yaw, b.bank, "YXZ");
        quat.setFromEuler(euler);
        scl.setScalar(b.scale);
        mat.compose(pos, quat, scl);
        mesh.setMatrixAt(i, mat);

        animA.setXYZW(i, b.flapAngle, b.spread, b.headYaw, b.headPitch);
        const speciesBlend = isFlock ? (b.species === "pigeon" ? 1 : 0) : 0;
        animB.setXYZW(i, b.wristFold, b.tailSpread, speciesBlend, b.legTuck);
      }
      mesh.instanceMatrix.needsUpdate = true;
      animA.needsUpdate = true;
      animB.needsUpdate = true;
    }

    const flockAgents: BirdAgent[] = [...egrets, ...pigeons];

    // Seed initial GPU matrices before first draw.
    writeBatch(crows, crowMesh, crowAnim, crowAnim2, false);
    writeBatch(flockAgents, flockMesh, flockAnim, flockAnim2, true);

    return {
      update(dt: number, time: number) {
        simTime = time;
        const stepDt = Math.min(0.05, dt);

        for (let i = 0; i < crows.length; i++) {
          updateBird(crows[i], crowPerches, crowBusy, stepDt, true);
        }
        for (let i = 0; i < egrets.length; i++) {
          updateBird(egrets[i], egretPerches, egretBusy, stepDt, false);
        }
        for (let i = 0; i < pigeons.length; i++) {
          updateBird(pigeons[i], pigeonPerches, pigeonBusy, stepDt, false);
        }

        writeBatch(crows, crowMesh, crowAnim, crowAnim2, false);
        writeBatch(flockAgents, flockMesh, flockAnim, flockAnim2, true);

        dropping.update(stepDt);
      },

      read() {
        const crowsFlying = crows.filter((b) => b.mode === "fly").length;
        const egretsFlying = egrets.filter((b) => b.mode === "fly").length;
        const pigeonsFlying = pigeons.filter((b) => b.mode === "fly").length;
        const groundCrows = crows
          .filter((b) => b.mode !== "fly" && crowPerches[b.perchIndex].kind === "ground")
          .map((b) => ({ id: b.id, x: Number(b.x.toFixed(2)), y: Number(b.y.toFixed(2)), z: Number(b.z.toFixed(2)), mode: b.mode }));
        return {
          batches: 2,
          crows: COUNT_CROWS,
          egrets: COUNT_EGRETS,
          pigeons: COUNT_PIGEONS,
          flying: crowsFlying + egretsFlying + pigeonsFlying,
          crowsFlying,
          egretsFlying,
          pigeonsFlying,
          spookedTotal,
          groundCrows,
          autoTree: AUTO_TREE,
          dropping: dropping.read(),
        };
      },
    };
  },
} satisfies Feature;
