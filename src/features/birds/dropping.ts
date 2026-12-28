// Bird dropping under the big rain tree over the auto stand (x ~ 30, z ~ -20).
// Triggers seldom on foot (first after 6..12 s under it, then at most every 90 s):
// falling drop -> small white splash on head & shoulder (40 s or washed off by rain) -> wet splat sound ->
// player stops briefly (hold <= 1.2 s), looks up & wipes head -> dispatches CustomEvent 'poop' {x,y,z} on game.events.
import {
  BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3,
  type Bone,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cue } from "../../audio/index.ts";
import type { Game } from "../../core/feature.ts";
import { NOT_MIRRORED, SHADOW_ONLY } from "../../look/light.ts";
import { solveLimb } from "../../people/feet.ts";
import { AUTO_TREE } from "./perches.ts";

const FIRST_MIN_S = 6;
const FIRST_MAX_S = 12;
const COOLDOWN_S = 90;
const REPEAT_MIN_S = 8;
const REPEAT_MAX_S = 20;
const SPLASH_STAY_S = 40;
const REACT_HOLD_S = 1.10; // Strictly <= 1.2 s!

function coloredSphere(
  radius: number,
  sx: number, sy: number, sz: number,
  tx: number, ty: number, tz: number,
  hex: string,
): BufferGeometry {
  const g = new SphereGeometry(radius, 9, 7).scale(sx, sy, sz).translate(tx, ty, tz);
  const non = g.index ? g.toNonIndexed() : g;
  const n = non.getAttribute("position").count;
  const c = new Color(hex);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  non.setAttribute("color", new BufferAttribute(col, 3));
  non.deleteAttribute("uv");
  non.clearGroups();
  return non;
}

/** Organic irregular white-and-olive-grey bird-dropping splash cluster. */
function buildSplashGeometry(scale: number): BufferGeometry {
  const pieces = [
    coloredSphere(0.036 * scale, 1.25, 0.24, 1.05, 0, 0, 0, "#f2f1e8"),
    coloredSphere(0.022 * scale, 1.15, 0.26, 0.90, 0.026 * scale, 0.002, 0.018 * scale, "#ece9db"),
    coloredSphere(0.018 * scale, 0.95, 0.24, 1.15, -0.024 * scale, 0.001, 0.012 * scale, "#f4f3ec"),
    coloredSphere(0.016 * scale, 0.85, 0.28, 0.85, 0.006 * scale, 0.004, -0.006 * scale, "#6b6e56"), // dark olive centre speck
    coloredSphere(0.011 * scale, 1.0, 0.22, 1.0, 0.034 * scale, 0, -0.022 * scale, "#f0efe6"),
  ];
  const merged = mergeGeometries(pieces);
  if (!merged) throw new Error("Failed to merge bird splash geometry");
  return merged;
}

export interface DroppingVisuals {
  readonly group: Group;
  readonly dropMesh: Mesh;
  readonly headSplash: Mesh;
  readonly shoulderSplash: Mesh;
}

export function buildDroppingVisuals(): DroppingVisuals {
  const group = new Group();
  group.name = "BirdsDropping";

  const mat = new MeshStandardMaterial({
    name: "Bird dropping",
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.02,
  });

  const dropGeo = coloredSphere(0.022, 0.82, 1.75, 0.82, 0, 0, 0, "#f3f2ea");
  const dropMesh = new Mesh(dropGeo, mat);
  dropMesh.name = "BirdDroppingFall";
  dropMesh.visible = false;
  dropMesh.castShadow = false;
  dropMesh.receiveShadow = false;
  dropMesh.layers.set(NOT_MIRRORED);

  const headSplash = new Mesh(buildSplashGeometry(1.15), mat);
  headSplash.name = "BirdSplashHead";
  headSplash.visible = false;
  headSplash.castShadow = false;
  headSplash.receiveShadow = false;
  headSplash.layers.set(NOT_MIRRORED);

  const shoulderSplash = new Mesh(buildSplashGeometry(0.85), mat);
  shoulderSplash.name = "BirdSplashShoulder";
  shoulderSplash.visible = false;
  shoulderSplash.castShadow = false;
  shoulderSplash.receiveShadow = false;
  shoulderSplash.layers.set(NOT_MIRRORED);

  group.add(dropMesh, headSplash, shoulderSplash);
  return { group, dropMesh, headSplash, shoulderSplash };
}

export function createDroppingController(
  game: Game,
  visuals: DroppingVisuals,
  rand: (low?: number, high?: number) => number,
  onTrigger?: () => void,
) {
  let underTree = false;
  let underTimer = 0;
  let threshold = rand(FIRST_MIN_S, FIRST_MAX_S);
  let cooldown = 0;
  let dropCount = 0;

  let falling = false;
  let dropY = 0;
  let dropVy = 0;
  let dropOffX = 0;
  let dropOffZ = 0;

  let splashTimer = 0;
  let reacting = false;
  let reactAge = 0;
  let maxHoldObserved = 0;

  // Scratch math objects (zero per-frame allocations).
  const headPos = new Vector3();
  const headQuat = new Quaternion();
  const shoulderPos = new Vector3();
  const rootQuat = new Quaternion();
  const parentInv = new Quaternion();
  const axisVec = new Vector3();
  const rotQ = new Quaternion();
  const wipeTarget = new Vector3();
  const tmpRight = new Vector3();
  const tmpFwd = new Vector3();
  const tmpUp = new Vector3();

  function releaseHold() {
    if (reacting) {
      maxHoldObserved = Math.max(maxHoldObserved, reactAge);
      reacting = false;
      reactAge = 0;
    }
    game.input.holds.delete("birds");
  }

  window.addEventListener("keydown", (e) => {
    if (reacting && e.code === "Escape") releaseHold();
  }, true);
  window.addEventListener("pagehide", releaseHold);
  window.addEventListener("beforeunload", releaseHold);

  function rotateBone(bone: Bone, ax: number, ay: number, az: number, angle: number) {
    if (Math.abs(angle) < 1e-4 || !bone.parent) return;
    bone.parent.getWorldQuaternion(parentInv).invert();
    game.person.root.getWorldQuaternion(rootQuat);
    axisVec.set(ax, ay, az).applyQuaternion(rootQuat).applyQuaternion(parentInv);
    bone.quaternion.premultiply(rotQ.setFromAxisAngle(axisVec, angle));
    bone.updateMatrixWorld(true);
  }

  function impact() {
    falling = false;
    visuals.dropMesh.visible = false;
    dropCount++;
    cooldown = COOLDOWN_S;
    underTimer = 0;
    threshold = rand(REPEAT_MIN_S, REPEAT_MAX_S);
    splashTimer = SPLASH_STAY_S;

    // Small wet sound routed through the game's audio engine (follows the sound setting).
    const p = game.player.p;
    cue("splat", p, 0.95);

    // Stop the player briefly (strictly <= 1.2 s), trigger built-in gesture + look up & wipe head.
    const onFoot = game.ride.phase === "foot" && game.player.body.isEnabled();
    if (onFoot && !game.params.cam && game.input.holds.size === 0) {
      game.player.place(p.x, p.y, p.z);
      game.input.holds.add("birds");
      game.person.react("top");
      reacting = true;
      reactAge = 0;
    }

    // Notify nearby people (handled by another builder listening for 'poop').
    game.events.dispatchEvent(new CustomEvent("poop", {
      detail: { x: p.x, y: p.y, z: p.z },
    }));
  }

  function update(dt: number) {
    if (cooldown > 0) cooldown = Math.max(0, cooldown - dt);

    const p = game.player.p;
    const distToTree = Math.hypot(p.x - AUTO_TREE.x, p.z - AUTO_TREE.z);
    const onFoot = game.ride.phase === "foot" && game.player.body.isEnabled();
    const canDrop = onFoot
      && game.state.ready
      && !game.params.cam
      && !game.input.holds.has("menu")
      && !game.input.holds.has("hotel")
      && !game.input.holds.has("carol");

    underTree = onFoot && distToTree <= AUTO_TREE.radius;

    // 1. Accumulate time spent walking/standing under the big rain tree.
    if (underTree && canDrop && !falling && cooldown <= 0) {
      underTimer += dt;
      if (underTimer >= threshold) {
        falling = true;
        dropY = rand(8.2, 10.8);
        dropVy = -1.2;
        dropOffX = rand(-0.04, 0.04);
        dropOffZ = rand(-0.04, 0.04);
        visuals.dropMesh.visible = true;
        onTrigger?.();
      }
    } else if (!underTree && underTimer > 0) {
      // Gently decay partial timer when the player leaves the shade so returning feels natural.
      underTimer = Math.max(0, underTimer - dt * 0.35);
    }

    // 2. Animate falling dropping toward player's head.
    if (falling) {
      if (!onFoot || game.params.cam) {
        falling = false;
        visuals.dropMesh.visible = false;
      } else {
        dropVy -= 18.0 * dt;
        dropY += dropVy * dt;
        game.person.head.getWorldPosition(headPos);
        const targetY = headPos.y + 0.17;
        visuals.dropMesh.position.set(headPos.x + dropOffX, Math.max(targetY, dropY), headPos.z + dropOffZ);
        if (dropY <= targetY) impact();
      }
    }

    // 3. Player look-up and head-wipe reaction (strictly <= 1.2 s hold, auto-releases cleanly).
    if (reacting) {
      reactAge += dt;
      if (reactAge >= REACT_HOLD_S || !onFoot || game.params.cam !== null) {
        releaseHold();
      } else {
        const u = reactAge / REACT_HOLD_S;
        const neck = game.person.root.getObjectByName("Bip01_Neck") as Bone | undefined;
        const rHand = game.person.root.getObjectByName("Bip01_R_Hand") as Bone | undefined;
        // Phase A (0..0.52): startle and tilt head up toward the canopy.
        const lookUp = Math.sin(Math.min(1, u / 0.62) * Math.PI) * 0.42;
        if (neck) rotateBone(neck, 1, 0, 0, -lookUp * 0.55);
        rotateBone(game.person.head, 1, 0, 0, -lookUp * 0.45);

        // Phase B (0.34..1.0): bring right hand up to wipe top/side of head.
        if (rHand && u > 0.30) {
          const w = (u - 0.30) / 0.70;
          const weight = Math.sin(Math.min(1, w) * Math.PI) * 0.92;
          game.person.head.getWorldPosition(headPos);
          game.person.root.getWorldQuaternion(rootQuat);
          tmpRight.set(1, 0, 0).applyQuaternion(rootQuat);
          tmpFwd.set(0, 0, 1).applyQuaternion(rootQuat);
          tmpUp.set(0, 1, 0).applyQuaternion(rootQuat);
          const sweep = Math.sin(w * Math.PI * 3) * 0.055;
          wipeTarget
            .copy(headPos)
            .addScaledVector(tmpUp, 0.14)
            .addScaledVector(tmpRight, -0.05 + sweep)
            .addScaledVector(tmpFwd, 0.05);
          solveLimb(rHand, wipeTarget, weight);
        }
      }
    }

    // 4. White splash patch on head and shoulder (stays ~40 s, or washes off quickly in rain).
    if (splashTimer > 0) {
      splashTimer = Math.max(0, splashTimer - dt * (game.params.rain ? 8.5 : 1));
    }

    const showSplash = splashTimer > 0 && game.person.root.visible;
    if (showSplash) {
      const fadeScale = Math.min(1, splashTimer / 2.5);
      const inFirstPerson = game.player.through > 0.5;

      // Head patch follows Bip01_Head cleanly (shifted to SHADOW_ONLY in first person so lens stays 100% clear).
      game.person.head.getWorldPosition(headPos);
      game.person.head.getWorldQuaternion(headQuat);
      tmpUp.set(0, 0.175, 0.015).applyQuaternion(headQuat);
      visuals.headSplash.position.copy(headPos).add(tmpUp);
      visuals.headSplash.quaternion.copy(headQuat);
      visuals.headSplash.scale.setScalar(fadeScale);
      visuals.headSplash.layers.set(inFirstPerson ? SHADOW_ONLY : NOT_MIRRORED);
      visuals.headSplash.visible = true;

      // Secondary shoulder speck follows Bip01_R_Clavicle / Bip01_Spine2.
      const shoulder = (game.person.root.getObjectByName("Bip01_R_Clavicle")
        ?? game.person.root.getObjectByName("Bip01_Spine2")
        ?? game.person.head) as Bone;
      shoulder.getWorldPosition(shoulderPos);
      game.person.root.getWorldQuaternion(rootQuat);
      tmpRight.set(-0.12, 0.07, 0.01).applyQuaternion(rootQuat);
      visuals.shoulderSplash.position.copy(shoulderPos).add(tmpRight);
      visuals.shoulderSplash.quaternion.copy(rootQuat);
      visuals.shoulderSplash.scale.setScalar(fadeScale);
      visuals.shoulderSplash.layers.set(inFirstPerson ? SHADOW_ONLY : NOT_MIRRORED);
      visuals.shoulderSplash.visible = true;
    } else {
      visuals.headSplash.visible = false;
      visuals.shoulderSplash.visible = false;
    }
  }

  return {
    update,
    read() {
      return {
        underTree,
        underTimer: Number(underTimer.toFixed(2)),
        threshold: Number(threshold.toFixed(2)),
        cooldown: Number(cooldown.toFixed(1)),
        falling,
        dropCount,
        splashRemaining: Number(splashTimer.toFixed(1)),
        reacting,
        holding: game.input.holds.has("birds"),
        maxHoldObserved: Number(maxHoldObserved.toFixed(2)),
      };
    },
  };
}
