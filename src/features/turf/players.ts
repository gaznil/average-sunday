import { Color, Group, InstancedMesh, Matrix4 } from "three/webgpu";
import { talk } from "../../audio/talk.ts";
import type { Game } from "../../core/feature.ts";
import type { Mood } from "../../people/dialogue.ts";
import { solidsOf } from "../../people/solid.ts";
import { contact } from "../../world/street/kit.ts";
import {
  GOAL_Z,
  HALF_D,
  HALF_W,
  localDirToWorld,
  localToWorld,
  TURF_X,
  TURF_Y,
  TURF_Z,
  type TurfBall,
} from "./ball.ts";

type Team = "red" | "blue";
type Role = "gk" | "left" | "center" | "right";

interface TurfPlayer {
  index: number;
  id: string;
  team: Team;
  role: Role;
  lx: number;
  lz: number;
  homeLx: number;
  homeLz: number;
  wx: number;
  y: number;
  wz: number;
  vx: number;
  vz: number;
  face: number;
  kickCooldown: number;
  entry: ReturnType<Game["people"]["createCrowdActor"]>;
  worldPoint: { x: number; y: number; z: number };
}

const CALLS_ATTACK: readonly [string, Mood][] = [
  ["Pass cheyyada!", "joking"],
  ["Adikkeda!", "joking"],
  ["Ivide tha!", "kind"],
  ["Munnottu keru!", "joking"],
];

const CALLS_GOAL: readonly [string, Mood][] = [
  ["Goal! Adipoli!", "joking"],
  ["Nalla shot!", "kind"],
  ["Super goal!", "joking"],
];

const CALLS_SAVE: readonly [string, Mood][] = [
  ["Super save!", "kind"],
  ["Nalla block!", "kind"],
];

const SKIN_TONES = ["#5b3e30", "#74523f", "#664636", "#846049", "#4d352a", "#6f4d3b", "#7b5743", "#583c2e"];
const HAIR_TONES = ["#1e1a18", "#251d1b", "#2d2520", "#221e20"];

export interface TurfPlayers {
  root: Group;
  update(dt: number, time: number, game: Game, ball: TurfBall): void;
  onGoal(scoringTeam: Team, game: Game, time: number): void;
}

export function createTurfPlayers(game: Game): TurfPlayers {
  const root = new Group();
  root.name = "Turf players";

  const specs: Array<{ team: Team; role: Role; homeLx: number; homeLz: number }> = [
    // Team Red defends -GOAL_Z, attacks +GOAL_Z
    { team: "red", role: "gk", homeLx: 0, homeLz: -26.8 },
    { team: "red", role: "left", homeLx: -10.5, homeLz: -10.0 },
    { team: "red", role: "center", homeLx: 0, homeLz: -4.5 },
    { team: "red", role: "right", homeLx: 10.5, homeLz: -10.0 },
    // Team Blue defends +GOAL_Z, attacks -GOAL_Z
    { team: "blue", role: "gk", homeLx: 0, homeLz: 26.8 },
    { team: "blue", role: "left", homeLx: -10.5, homeLz: 10.0 },
    { team: "blue", role: "center", homeLx: 0, homeLz: 4.5 },
    { team: "blue", role: "right", homeLx: 10.5, homeLz: 10.0 },
  ];

  const players: TurfPlayer[] = specs.map((spec, index) => {
    const entry = game.people.createCrowdActor({
      body: index % 7,
      height: 1.68 + (index % 3) * 0.03,
      folded: false,
      index: 2000 + index,
      child: false,
    });
    const ud = entry.actor.mesh.userData;
    (ud.skin as Color).set(SKIN_TONES[index % SKIN_TONES.length]);
    (ud.hair as Color).set(HAIR_TONES[index % HAIR_TONES.length]);
    if (spec.team === "red") {
      (ud.shirt as Color).set(spec.role === "gk" ? "#f29f05" : "#d93228");
      (ud.detail as Color).set(spec.role === "gk" ? "#22252a" : "#f2b705");
    } else {
      (ud.shirt as Color).set(spec.role === "gk" ? "#19a974" : "#1f6feb");
      (ud.detail as Color).set(spec.role === "gk" ? "#1d232a" : "#f0f4f8");
    }
    entry.actor.root.name = `turf-player-${spec.team}-${spec.role}`;
    root.add(entry.actor.mesh);

    const [wx, y, wz] = localToWorld(spec.homeLx, spec.homeLz, TURF_Y);
    const [, fz] = localDirToWorld(0, spec.team === "red" ? 1 : -1);
    const [fx] = localDirToWorld(0, spec.team === "red" ? 1 : -1);
    return {
      index,
      id: `maidan-${200 + index}`,
      team: spec.team,
      role: spec.role,
      lx: spec.homeLx,
      lz: spec.homeLz,
      homeLx: spec.homeLx,
      homeLz: spec.homeLz,
      wx,
      y,
      wz,
      vx: 0,
      vz: 0,
      face: Math.atan2(fx, fz),
      kickCooldown: 0,
      entry,
      worldPoint: { x: wx, y, z: wz },
    };
  });

  const shades = new InstancedMesh(contact(0.85, 0.7), game.look.surface("contact"), players.length);
  shades.name = "Turf player contacts";
  shades.frustumCulled = false;
  shades.renderOrder = 6;
  const shadeMat = new Matrix4();
  root.add(shades);

  // Register turf players as solid on foot when player is near turf
  solidsOf(game.world)?.source(function* () {
    const px = game.player.p.x;
    const pz = game.player.p.z;
    if (Math.hypot(px - TURF_X, pz - TURF_Z) > 48) return;
    for (const p of players) {
      if (Math.abs(p.wx - px) > 8 || Math.abs(p.wz - pz) > 8) continue;
      yield { id: `turf-p-${p.index}`, point: p.worldPoint };
    }
  });

  let celebrateTimer = 0;
  let celebratingTeam: Team | null = null;
  let lastCallTime = -10;

  function maybeCall(player: TurfPlayer, pool: readonly [string, Mood][], time: number, gameRef: Game, minGap = 7.5) {
    if (time - lastCallTime < minGap) return;
    const d = Math.hypot(gameRef.player.p.x - player.wx, gameRef.player.p.z - player.wz);
    if (d > 35) return;
    lastCallTime = time;
    const [line, mood] = pool[Math.floor(Math.random() * pool.length)];
    void talk.say(player.id, line, mood, {
      x: player.wx,
      y: player.y,
      z: player.wz,
      height: player.entry.person.routine.height,
    });
  }

  function onGoal(scoringTeam: Team, gameRef: Game, time: number) {
    celebrateTimer = 2.2;
    celebratingTeam = scoringTeam;
    const scorer = players.find((p) => p.team === scoringTeam && p.role === "center") ?? players[0];
    maybeCall(scorer, CALLS_GOAL, time, gameRef, 2.0);
  }

  function nearestOutfielder(team: Team, ball: TurfBall): TurfPlayer | null {
    let best: TurfPlayer | null = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team || p.role === "gk") continue;
      const d = Math.hypot(p.lx - ball.lx, p.lz - ball.lz);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function update(dt: number, time: number, gameRef: Game, ball: TurfBall) {
    const stepDt = Math.min(dt, 0.05);
    if (celebrateTimer > 0) celebrateTimer = Math.max(0, celebrateTimer - stepDt);

    const redChaser = nearestOutfielder("red", ball);
    const blueChaser = nearestOutfielder("blue", ball);
    const cam = gameRef.camera.position;

    for (const p of players) {
      p.kickCooldown = Math.max(0, p.kickCooldown - stepDt);

      let targetLx = p.homeLx;
      let targetLz = p.homeLz;
      let maxSpeed = 3.8;

      if (ball.resetTimer > 0) {
        // After a goal, jog back to kickoff formation
        targetLx = p.homeLx;
        targetLz = p.homeLz;
        maxSpeed = p.team === celebratingTeam && celebrateTimer > 0 ? 2.4 : 3.2;
      } else if (p.role === "gk") {
        // Goalkeeper tracks ball X across goal mouth
        targetLx = Math.max(-2.4, Math.min(2.4, ball.lx * 0.75));
        targetLz = p.homeLz;
        maxSpeed = 4.2;

        const distBall = Math.hypot(p.lx - ball.lx, p.lz - ball.lz);
        if (distBall < 2.1 && ball.y < TURF_Y + 1.65 && p.kickCooldown <= 0) {
          p.kickCooldown = 0.75;
          const clearDirZ = p.team === "red" ? 1 : -1;
          const sideAim = (Math.random() - 0.5) * 0.7;
          const len = Math.hypot(sideAim, clearDirZ);
          ball.kickLocal((sideAim / len) * 11.5, 3.4, (clearDirZ / len) * 11.5, 0.85);
          maybeCall(p, CALLS_SAVE, time, gameRef, 6.0);
        }
      } else {
        const isChaser = p === redChaser || p === blueChaser;
        if (isChaser) {
          targetLx = ball.lx;
          targetLz = ball.lz;
          maxSpeed = 5.4;
        } else {
          // Formation shifts dynamically with ball position
          const attackSign = p.team === "red" ? 1 : -1;
          const shiftZ = ball.lz * 0.45 + attackSign * 2.5;
          targetLx = Math.max(-HALF_W + 2.5, Math.min(HALF_W - 2.5, p.homeLx + ball.lx * 0.2));
          targetLz = Math.max(-HALF_D + 3.5, Math.min(HALF_D - 3.5, p.homeLz + shiftZ));
          maxSpeed = 3.9;
        }

        // Kick / shoot / pass / dribble when reaching ball
        const distBall = Math.hypot(p.lx - ball.lx, p.lz - ball.lz);
        if (distBall < 0.95 && ball.y < TURF_Y + 1.15 && p.kickCooldown <= 0) {
          p.kickCooldown = 0.65;
          const targetGoalZ = p.team === "red" ? GOAL_Z : -GOAL_Z;
          const distToGoal = Math.hypot(ball.lx, targetGoalZ - ball.lz);

          if (distToGoal < 18) {
            // Shoot at opponent goal
            const aimX = (Math.random() - 0.5) * 3.8;
            const dx = aimX - ball.lx;
            const dz = targetGoalZ - ball.lz;
            const d = Math.hypot(dx, dz) || 1;
            const shotSpeed = 11.5 + Math.random() * 2.5;
            ball.kickLocal((dx / d) * shotSpeed, 1.4 + Math.random() * 1.8, (dz / d) * shotSpeed, 0.9);
            maybeCall(p, CALLS_ATTACK, time, gameRef, 7.5);
          } else {
            // Look for an open forward teammate
            const attackDir = p.team === "red" ? 1 : -1;
            const mate = players.find(
              (o) => o !== p && o.team === p.team && o.role !== "gk" && (o.lz - p.lz) * attackDir > 3.5,
            );
            if (mate && Math.random() < 0.55) {
              const dx = mate.lx - ball.lx;
              const dz = mate.lz - ball.lz;
              const d = Math.hypot(dx, dz) || 1;
              const passSpeed = Math.min(11, Math.max(6.5, d * 0.72));
              ball.kickLocal((dx / d) * passSpeed, 0.7, (dz / d) * passSpeed, 0.65);
              maybeCall(p, CALLS_ATTACK, time, gameRef, 8.0);
            } else {
              // Dribble forward toward opponent goal
              const dx = -ball.lx * 0.25 + (Math.random() - 0.5) * 1.8;
              const dz = targetGoalZ - ball.lz;
              const d = Math.hypot(dx, dz) || 1;
              ball.kickLocal((dx / d) * 6.2, 0.4, (dz / d) * 6.2, 0.5);
            }
          }
        }
      }

      // Separation from other players
      let sepX = 0;
      let sepZ = 0;
      for (const o of players) {
        if (o === p) continue;
        const dx = p.lx - o.lx;
        const dz = p.lz - o.lz;
        const d2 = dx * dx + dz * dz;
        if (d2 < 2.25 && d2 > 1e-5) {
          const d = Math.sqrt(d2);
          const push = (1.5 - d) * 3.0;
          sepX += (dx / d) * push;
          sepZ += (dz / d) * push;
        }
      }

      const toX = targetLx - p.lx;
      const toZ = targetLz - p.lz;
      const dist = Math.hypot(toX, toZ);
      let desiredVx = sepX;
      let desiredVz = sepZ;
      if (dist > 0.35) {
        const s = Math.min(maxSpeed, dist * 3.2);
        desiredVx += (toX / dist) * s;
        desiredVz += (toZ / dist) * s;
      }

      const blend = 1 - Math.exp(-8 * stepDt);
      p.vx += (desiredVx - p.vx) * blend;
      p.vz += (desiredVz - p.vz) * blend;

      const prevWx = p.wx;
      const prevWz = p.wz;
      p.lx = Math.max(-HALF_W + 0.6, Math.min(HALF_W - 0.6, p.lx + p.vx * stepDt));
      p.lz = Math.max(-HALF_D + 0.6, Math.min(HALF_D - 0.6, p.lz + p.vz * stepDt));

      const [wx, wy, wz] = localToWorld(p.lx, p.lz, TURF_Y);
      p.wx = wx;
      p.y = wy;
      p.wz = wz;
      p.worldPoint.x = wx;
      p.worldPoint.y = wy;
      p.worldPoint.z = wz;

      // Face movement direction or ball
      const speed = Math.hypot(p.vx, p.vz);
      let faceLx = ball.lx - p.lx;
      let faceLz = ball.lz - p.lz;
      if (speed > 0.8) {
        faceLx = p.vx;
        faceLz = p.vz;
      }
      const [fwx, fwz] = localDirToWorld(faceLx, faceLz);
      if (Math.hypot(fwx, fwz) > 1e-4) {
        p.face = Math.atan2(fwx, fwz);
      }

      // Update 3D rigged actor
      const movedDist = Math.hypot(wx - prevWx, wz - prevWz);
      const range = Math.hypot(wx - cam.x, wz - cam.z);
      const { actor, pose, person } = p.entry;
      person.x = wx;
      person.y = wy;
      person.z = wz;
      person.yaw = p.face;
      person.clock += stepDt;
      actor.root.visible = actor.mesh.visible = true;
      actor.root.position.set(wx, wy - actor.sole, wz);
      actor.root.rotation.y = p.face;
      actor.mesh.geometry = range < 12 ? actor.geometries.mid : actor.geometries.low;
      actor.mesh.castShadow = range < 18;
      pose.update(stepDt, movedDist, gameRef.player.p);
      actor.root.updateMatrixWorld();
      actor.mesh.matrix.copy(actor.root.matrixWorld);
      actor.mesh.matrixWorldNeedsUpdate = true;

      shadeMat.makeTranslation(wx, wy + 0.012, wz);
      shades.setMatrixAt(p.index, shadeMat);
    }

    shades.instanceMatrix.needsUpdate = true;
  }

  return {
    root,
    update,
    onGoal,
  };
}
