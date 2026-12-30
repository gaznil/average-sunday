import {
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from "three/webgpu";
import { cue } from "../../audio/index.ts";
import type { Game } from "../../core/feature.ts";
import type { Collider, Look } from "../../core/types.ts";
import { offer } from "../../core/use.ts";
import { contact } from "../../world/street/kit.ts";

export const TURF_X = -336;
export const TURF_Z = -65;
export const TURF_YAW = 0.105;
export const TURF_Y = 0.11;
export const HALF_W = 21.4;
export const HALF_D = 29.2;

export const GOAL_Z = 28.6;
export const GOAL_W = 5.4;
export const GOAL_HALF_W = GOAL_W * 0.5;
export const GOAL_H = 2.25;
export const GOAL_D = 1.6;
export const BALL_RADIUS = 0.145;

const COS = Math.cos(TURF_YAW);
const SIN = Math.sin(TURF_YAW);

export function localToWorld(lx: number, lz: number, y = TURF_Y): [number, number, number] {
  return [TURF_X + lx * COS + lz * SIN, y, TURF_Z - lx * SIN + lz * COS];
}

export function worldToLocal(wx: number, wz: number): [number, number] {
  const dx = wx - TURF_X;
  const dz = wz - TURF_Z;
  return [dx * COS - dz * SIN, dx * SIN + dz * COS];
}

export function localDirToWorld(dlx: number, dlz: number): [number, number] {
  return [dlx * COS + dlz * SIN, -dlx * SIN + dlz * COS];
}

export function insideTurf(lx: number, lz: number, margin = 0.5): boolean {
  return Math.abs(lx) <= HALF_W + margin && Math.abs(lz) <= HALF_D + margin;
}

/** Solid colliders for goalposts and rear goal frames (goal mouths remain open). */
export function goalColliders(): Collider[] {
  const out: Collider[] = [];
  const y = TURF_Y + GOAL_H * 0.5;
  for (const sign of [-1, 1]) {
    const zMouth = sign * GOAL_Z;
    const zBack = sign * (GOAL_Z + GOAL_D);
    const zMid = sign * (GOAL_Z + GOAL_D * 0.5);
    out.push({ center: localToWorld(-GOAL_HALF_W, zMouth, y), half: [0.09, GOAL_H * 0.5, 0.09], yaw: TURF_YAW });
    out.push({ center: localToWorld(GOAL_HALF_W, zMouth, y), half: [0.09, GOAL_H * 0.5, 0.09], yaw: TURF_YAW });
    out.push({ center: localToWorld(0, zBack, y), half: [GOAL_HALF_W + 0.05, GOAL_H * 0.5, 0.08], yaw: TURF_YAW });
    out.push({ center: localToWorld(-GOAL_HALF_W, zMid, y), half: [0.08, GOAL_H * 0.5, GOAL_D * 0.5], yaw: TURF_YAW });
    out.push({ center: localToWorld(GOAL_HALF_W, zMid, y), half: [0.08, GOAL_H * 0.5, GOAL_D * 0.5], yaw: TURF_YAW });
  }
  return out;
}

function createFootballTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#f4f4ef";
  g.fillRect(0, 0, 512, 256);

  // Subtle panel seams
  g.strokeStyle = "#b8b8b0";
  g.lineWidth = 2;
  const cols = 8;
  const rows = 4;
  const cw = 512 / cols;
  const ch = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + (r % 2 ? 0.5 : 0)) * cw;
      const cy = (r + 0.5) * ch;
      // Draw alternating black pentagon patches
      if ((r + c) % 2 === 0) {
        g.fillStyle = "#1b1d21";
        g.beginPath();
        const rad = 17;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
          const px = cx + Math.cos(a) * rad;
          const py = cy + Math.sin(a) * rad;
          if (k === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.fill();
        g.stroke();
      } else {
        g.beginPath();
        const rad = 19;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = cx + Math.cos(a) * rad;
          const py = cy + Math.sin(a) * rad;
          if (k === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
      }
    }
  }

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNetTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const g = canvas.getContext("2d")!;
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = "rgba(245, 248, 250, 0.85)";
  g.lineWidth = 3;
  for (let i = -64; i <= 128; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 64, 64);
    g.stroke();
    g.beginPath();
    g.moveTo(i + 64, 0);
    g.lineTo(i, 64);
    g.stroke();
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildPitchMarkings(): Group {
  const group = new Group();
  group.name = "Turf markings";
  const lineMat = new MeshStandardNodeMaterial({ color: 0xf2f4ef, roughness: 0.85 });
  const y = 0.122;

  // Center circle (r = 5.5 m) & center spot
  const ring = new Mesh(new RingGeometry(5.38, 5.52, 48).rotateX(-Math.PI / 2), lineMat);
  ring.position.y = y;
  group.add(ring);

  const centerSpot = new Mesh(new CircleGeometry(0.22, 16).rotateX(-Math.PI / 2), lineMat);
  centerSpot.position.y = y;
  group.add(centerSpot);

  // Penalty boxes & penalty spots at both ends
  const boxW = 12.0;
  const boxD = 6.5;
  const lineT = 0.13;
  for (const sign of [-1, 1]) {
    const endZ = sign * 29.8;
    const frontZ = endZ - sign * boxD;

    const front = new Mesh(new PlaneGeometry(boxW, lineT).rotateX(-Math.PI / 2), lineMat);
    front.position.set(0, y, frontZ);
    group.add(front);

    for (const sx of [-boxW * 0.5, boxW * 0.5]) {
      const side = new Mesh(new PlaneGeometry(lineT, boxD).rotateX(-Math.PI / 2), lineMat);
      side.position.set(sx, y, (endZ + frontZ) * 0.5);
      group.add(side);
    }

    const pSpot = new Mesh(new CircleGeometry(0.16, 14).rotateX(-Math.PI / 2), lineMat);
    pSpot.position.set(0, y, sign * 23.6);
    group.add(pSpot);
  }
  return group;
}

function buildGoal(sign: -1 | 1, frameMat: MeshStandardNodeMaterial, netMat: MeshStandardNodeMaterial): Group {
  const g = new Group();
  const zFront = sign * GOAL_Z;
  const zBack = sign * (GOAL_Z + GOAL_D);
  const r = 0.048;

  // Front posts
  const postGeo = new CylinderGeometry(r, r, GOAL_H, 10);
  for (const sx of [-GOAL_HALF_W, GOAL_HALF_W]) {
    const post = new Mesh(postGeo, frameMat);
    post.position.set(sx, TURF_Y + GOAL_H * 0.5, zFront);
    post.castShadow = true;
    g.add(post);
  }

  // Crossbar
  const crossbar = new Mesh(new CylinderGeometry(r, r, GOAL_W + r * 2, 10).rotateZ(Math.PI / 2), frameMat);
  crossbar.position.set(0, TURF_Y + GOAL_H, zFront);
  crossbar.castShadow = true;
  g.add(crossbar);

  // Rear ground bar & top-back bar
  const rearBar = new Mesh(new CylinderGeometry(r * 0.75, r * 0.75, GOAL_W, 8).rotateZ(Math.PI / 2), frameMat);
  rearBar.position.set(0, TURF_Y + 0.04, zBack);
  g.add(rearBar);

  const topBackBar = new Mesh(new CylinderGeometry(r * 0.7, r * 0.7, GOAL_W, 8).rotateZ(Math.PI / 2), frameMat);
  topBackBar.position.set(0, TURF_Y + GOAL_H, zBack);
  g.add(topBackBar);

  // Rear diagonal stanchions & side base bars
  const diagLen = Math.hypot(GOAL_H, GOAL_D);
  const diagAngle = Math.atan2(GOAL_D, GOAL_H) * sign;
  const diagGeo = new CylinderGeometry(r * 0.7, r * 0.7, diagLen, 8);
  const baseSideGeo = new CylinderGeometry(r * 0.7, r * 0.7, GOAL_D, 8).rotateX(Math.PI / 2);
  const topSideGeo = new CylinderGeometry(r * 0.7, r * 0.7, GOAL_D, 8).rotateX(Math.PI / 2);

  for (const sx of [-GOAL_HALF_W, GOAL_HALF_W]) {
    const diag = new Mesh(diagGeo, frameMat);
    diag.position.set(sx, TURF_Y + GOAL_H * 0.5, (zFront + zBack) * 0.5);
    diag.rotation.x = diagAngle;
    g.add(diag);

    const baseSide = new Mesh(baseSideGeo, frameMat);
    baseSide.position.set(sx, TURF_Y + 0.04, (zFront + zBack) * 0.5);
    g.add(baseSide);

    const topSide = new Mesh(topSideGeo, frameMat);
    topSide.position.set(sx, TURF_Y + GOAL_H, (zFront + zBack) * 0.5);
    g.add(topSide);
  }

  // Semi-transparent mesh nets (back, left, right, top)
  const backNet = new Mesh(new PlaneGeometry(GOAL_W, GOAL_H), netMat);
  backNet.position.set(0, TURF_Y + GOAL_H * 0.5, zBack);
  g.add(backNet);

  const topNet = new Mesh(new PlaneGeometry(GOAL_W, GOAL_D).rotateX(-Math.PI / 2), netMat);
  topNet.position.set(0, TURF_Y + GOAL_H, (zFront + zBack) * 0.5);
  g.add(topNet);

  const sideNetGeo = new PlaneGeometry(GOAL_D, GOAL_H).rotateY(Math.PI / 2);
  for (const sx of [-GOAL_HALF_W, GOAL_HALF_W]) {
    const sideNet = new Mesh(sideNetGeo, netMat);
    sideNet.position.set(sx, TURF_Y + GOAL_H * 0.5, (zFront + zBack) * 0.5);
    g.add(sideNet);
  }

  return g;
}

export interface TurfBall {
  root: Group;
  lx: number;
  y: number;
  lz: number;
  vx: number;
  vy: number;
  vz: number;
  readonly wx: number;
  readonly wz: number;
  readonly resetTimer: number;
  kickLocal(dlx: number, dy: number, dlz: number, strength?: number): void;
  update(dt: number, game: Game, onGoal: (team: "red" | "blue") => void): void;
}

export function createTurfPitchAndBall(look: Look): TurfBall {
  const root = new Group();
  root.name = "Turf pitch and ball";
  root.position.set(TURF_X, 0, TURF_Z);
  root.rotation.y = TURF_YAW;

  root.add(buildPitchMarkings());

  const frameMat = new MeshStandardNodeMaterial({ color: 0xf4f6f8, roughness: 0.35, metalness: 0.5 });
  const netTex = createNetTexture();
  const netMat = new MeshStandardNodeMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.48,
    side: DoubleSide,
    roughness: 0.8,
    depthWrite: false,
  });

  root.add(buildGoal(-1, frameMat, netMat));
  root.add(buildGoal(1, frameMat, netMat));

  const ballMat = new MeshStandardNodeMaterial({ map: createFootballTexture(), roughness: 0.55 });
  const ballMesh = new Mesh(new SphereGeometry(BALL_RADIUS, 20, 14), ballMat);
  ballMesh.castShadow = true;
  ballMesh.position.set(0, TURF_Y + BALL_RADIUS, 0);
  root.add(ballMesh);

  const shadowMesh = new Mesh(contact(0.45, 0.45), look.surface("contact"));
  shadowMesh.position.set(0, TURF_Y + 0.012, 0);
  shadowMesh.renderOrder = 6;
  root.add(shadowMesh);

  let lx = 0;
  let y = TURF_Y + BALL_RADIUS;
  let lz = 0;
  let vx = 0;
  let vy = 0;
  let vz = 0;
  let resetTimer = 0;
  let playerBumpCooldown = 0;

  const rollAxis = new Vector3();
  const rollQuat = new Quaternion();
  const camDir = new Vector3();

  let activeGame: Game | null = null;

  const kickOffer = offer("turf-kick", {
    key: "E",
    order: 12,
    short: "Kick",
    act() {
      if (!activeGame || resetTimer > 0) return;
      const g = activeGame;
      if (g.ride.phase !== "foot" || g.player.down) return;
      g.camera.getWorldDirection(camDir);
      camDir.y = 0;
      if (camDir.lengthSq() < 1e-5) {
        camDir.set(-Math.sin(g.player.course), 0, Math.cos(g.player.course));
      } else {
        camDir.normalize();
      }
      // Convert world direction to turf local
      const dlx = camDir.x * COS - camDir.z * SIN;
      const dlz = camDir.x * SIN + camDir.z * COS;
      const len = Math.hypot(dlx, dlz) || 1;
      vx = (dlx / len) * 13.5;
      vz = (dlz / len) * 13.5;
      vy = 4.2;
      const [wx, wy, wz] = localToWorld(lx, lz, y);
      cue("bump", { x: wx, y: wy, z: wz }, 0.95);
    },
  });

  function kickLocal(dlx: number, dy: number, dlz: number, strength = 0.7) {
    if (resetTimer > 0) return;
    vx = dlx;
    vy = dy;
    vz = dlz;
    const [wx, wy, wz] = localToWorld(lx, lz, y);
    cue("bump", { x: wx, y: wy, z: wz }, strength);
  }

  function collidePost(px: number, pz: number) {
    if (y > TURF_Y + GOAL_H + BALL_RADIUS) return;
    const dx = lx - px;
    const dz = lz - pz;
    const minDist = BALL_RADIUS + 0.055;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minDist * minDist || d2 < 1e-9) return;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const nz = dz / d;
    lx = px + nx * minDist;
    lz = pz + nz * minDist;
    const vn = vx * nx + vz * nz;
    if (vn < 0) {
      vx -= 1.72 * vn * nx;
      vz -= 1.72 * vn * nz;
      const [wx, wy, wz] = localToWorld(lx, lz, y);
      cue("bump", { x: wx, y: wy, z: wz }, Math.min(1, Math.abs(vn) / 8 + 0.35));
    }
  }

  function collideCrossbar(pz: number) {
    if (Math.abs(lx) > GOAL_HALF_W + BALL_RADIUS) return;
    const dy = y - (TURF_Y + GOAL_H);
    const dz = lz - pz;
    const minDist = BALL_RADIUS + 0.055;
    const d2 = dy * dy + dz * dz;
    if (d2 >= minDist * minDist || d2 < 1e-9) return;
    const d = Math.sqrt(d2);
    const ny = dy / d;
    const nz = dz / d;
    y = TURF_Y + GOAL_H + ny * minDist;
    lz = pz + nz * minDist;
    const vn = vy * ny + vz * nz;
    if (vn < 0) {
      vy -= 1.72 * vn * ny;
      vz -= 1.72 * vn * nz;
      const [wx, wy, wz] = localToWorld(lx, lz, y);
      cue("bump", { x: wx, y: wy, z: wz }, Math.min(1, Math.abs(vn) / 8 + 0.35));
    }
  }

  function update(dt: number, game: Game, onGoal: (team: "red" | "blue") => void) {
    activeGame = game;
    const stepDt = Math.min(dt, 0.05);
    playerBumpCooldown = Math.max(0, playerBumpCooldown - stepDt);

    if (resetTimer > 0) {
      resetTimer -= stepDt;
      if (resetTimer <= 0) {
        resetTimer = 0;
        lx = 0;
        y = TURF_Y + BALL_RADIUS;
        lz = 0;
        vx = 0;
        vy = 0;
        vz = 0;
      }
    }

    // Gravity & vertical integration
    const onGround = y <= TURF_Y + BALL_RADIUS + 0.002 && Math.abs(vy) < 0.1;
    if (!onGround) {
      vy -= 18 * stepDt;
    }

    lx += vx * stepDt;
    y += vy * stepDt;
    lz += vz * stepDt;

    if (y <= TURF_Y + BALL_RADIUS) {
      y = TURF_Y + BALL_RADIUS;
      if (vy < -0.65) {
        if (vy < -2.4) {
          const [wx, wy, wz] = localToWorld(lx, lz, y);
          cue("bump", { x: wx, y: wy, z: wz }, Math.min(0.65, -vy / 14));
        }
        vy = -vy * 0.58;
      } else {
        vy = 0;
      }
      const drag = Math.exp(-1.65 * stepDt);
      vx *= drag;
      vz *= drag;
    } else {
      const airDrag = Math.exp(-0.22 * stepDt);
      vx *= airDrag;
      vz *= airDrag;
    }

    if (Math.hypot(vx, vz) < 0.03) {
      vx = 0;
      vz = 0;
    }

    // Goalposts & crossbars
    for (const sign of [-1, 1]) {
      const gz = sign * GOAL_Z;
      collidePost(-GOAL_HALF_W, gz);
      collidePost(GOAL_HALF_W, gz);
      collideCrossbar(gz);
    }

    // Goal detection & net containment
    const inGoalMouthX = Math.abs(lx) < GOAL_HALF_W - 0.05;
    const underCrossbar = y < TURF_Y + GOAL_H - 0.05;

    if (resetTimer <= 0 && inGoalMouthX && underCrossbar && Math.abs(lz) > GOAL_Z) {
      const scorer = lz < -GOAL_Z ? "blue" : "red";
      resetTimer = 2.2;
      onGoal(scorer);
    }

    // Net-cage wall rebounds so ball never escapes the turf
    if (lx > HALF_W - BALL_RADIUS) {
      lx = HALF_W - BALL_RADIUS;
      vx = -Math.abs(vx) * 0.55;
    } else if (lx < -HALF_W + BALL_RADIUS) {
      lx = -HALF_W + BALL_RADIUS;
      vx = Math.abs(vx) * 0.55;
    }

    const inGoalPocket = Math.abs(lx) < GOAL_HALF_W - BALL_RADIUS && y < TURF_Y + GOAL_H;
    const maxZ = inGoalPocket ? GOAL_Z + GOAL_D - BALL_RADIUS : HALF_D - BALL_RADIUS;
    if (lz > maxZ) {
      lz = maxZ;
      vz = -Math.abs(vz) * (inGoalPocket ? 0.3 : 0.55);
    } else if (lz < -maxZ) {
      lz = -maxZ;
      vz = Math.abs(vz) * (inGoalPocket ? 0.3 : 0.55);
    }

    if (inGoalPocket && Math.abs(lz) > GOAL_Z) {
      if (y > TURF_Y + GOAL_H - BALL_RADIUS) {
        y = TURF_Y + GOAL_H - BALL_RADIUS;
        vy = -Math.abs(vy) * 0.35;
      }
    }

    // Player foot dribble & E-key power kick offer
    const [plx, plz] = worldToLocal(game.player.p.x, game.player.p.z);
    const onFoot = game.ride.phase === "foot" && !game.player.down;
    const distToPlayer = Math.hypot(plx - lx, plz - lz);

    if (onFoot && resetTimer <= 0 && playerBumpCooldown <= 0 && distToPlayer < 0.72 && y < TURF_Y + 1.2 && game.player.p.y < TURF_Y + 0.8) {
      playerBumpCooldown = 0.22;
      let dlx = lx - plx;
      let dlz = lz - plz;
      const d = Math.hypot(dlx, dlz) || 1;
      dlx /= d;
      dlz /= d;
      const kickSpeed = game.player.speed * 1.45 + 2.4;
      vx = dlx * kickSpeed;
      vz = dlz * kickSpeed;
      vy = Math.max(vy, game.player.speed > 4.2 ? 1.85 : 0.5);
      const [wx, wy, wz] = localToWorld(lx, lz, y);
      cue("bump", { x: wx, y: wy, z: wz }, Math.min(0.85, kickSpeed / 12));
    }

    if (onFoot && resetTimer <= 0 && insideTurf(plx, plz, 0.8) && distToPlayer <= 2.4) {
      kickOffer.show("Kick", false, "Kick");
    } else {
      kickOffer.show(null);
    }

    // Roll rotation from linear travel
    const horizSpeed = Math.hypot(vx, vz);
    if (horizSpeed > 0.04) {
      const angle = (horizSpeed * stepDt) / BALL_RADIUS;
      rollAxis.set(vz / horizSpeed, 0, -vx / horizSpeed).normalize();
      rollQuat.setFromAxisAngle(rollAxis, angle);
      ballMesh.quaternion.premultiply(rollQuat);
    }

    ballMesh.position.set(lx, y, lz);
    const heightAboveTurf = Math.max(0, y - (TURF_Y + BALL_RADIUS));
    const shadowScale = Math.max(0.45, 1 - heightAboveTurf * 0.18);
    shadowMesh.position.set(lx, TURF_Y + 0.012, lz);
    shadowMesh.scale.set(shadowScale, 1, shadowScale);
  }

  return {
    root,
    get lx() {
      return lx;
    },
    get y() {
      return y;
    },
    get lz() {
      return lz;
    },
    get vx() {
      return vx;
    },
    get vy() {
      return vy;
    },
    get vz() {
      return vz;
    },
    get wx() {
      return localToWorld(lx, lz, y)[0];
    },
    get wz() {
      return localToWorld(lx, lz, y)[2];
    },
    get resetTimer() {
      return resetTimer;
    },
    kickLocal,
    update,
  };
}
