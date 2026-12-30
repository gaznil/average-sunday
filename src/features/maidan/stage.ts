// Police Maidan Christmas Party & DJ Concert Stage: elevated deck, steel truss gantry, PA towers,
// animated LED backdrop, sweeping concert beams, floodlight wash pools, 3D performers, and spatial festival EDM.
import {
  AdditiveBlending, BoxGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial,
  PlaneGeometry, Vector3, type Object3D,
} from "three/webgpu";
import {
  abs, atan, float, floor, fract, mix, normalView, pow, sin, smoothstep, step, uniform, uv, vec2, vec3, vec4,
} from "three/tsl";
import { opened } from "../../audio/context.ts";
import { talk } from "../../audio/talk.ts";
import type { Game } from "../../core/feature.ts";
import type { Collider } from "../../core/types.ts";
import { fieldHeight } from "../../world/maidan/area.ts";
import { Batch, matrix } from "../../world/street/kit.ts";
import { songContext } from "../music/songs.ts";
import { clock, lit, veiled, type Node } from "./air.ts";
import type { Glow } from "./glow.ts";

export const STAGE = {
  x: -340,
  z: 46,
  yaw: -2.22,
  width: 28,
  depth: 12,
  deckH: 2.1,
  trussH: 14,
} as const;

const COS_YAW = Math.cos(STAGE.yaw);
const SIN_YAW = Math.sin(STAGE.yaw);

/** Transform stage-local (lx, lz) into world (x, z). */
export function stageWorldXZ(lx: number, lz: number): [number, number] {
  return [
    STAGE.x + lx * COS_YAW + lz * SIN_YAW,
    STAGE.z - lx * SIN_YAW + lz * COS_YAW,
  ];
}

/** Transform world (wx, wz) into stage-local (lx, lz). */
export function stageLocalXZ(wx: number, wz: number): [number, number] {
  const dx = wx - STAGE.x, dz = wz - STAGE.z;
  return [
    dx * COS_YAW - dz * SIN_YAW,
    dx * SIN_YAW + dz * COS_YAW,
  ];
}

/** True if world (x, z) lies inside the stage deck, PA towers, rear wing, or front barricade footprint. */
export function inStageFootprint(x: number, z: number, pad = 0.5): boolean {
  const [lx, lz] = stageLocalXZ(x, z);
  // Main stage deck
  if (Math.abs(lx) <= 14.2 + pad && Math.abs(lz) <= 6.2 + pad) return true;
  // Left & right PA towers
  if (Math.abs(Math.abs(lx) - 15.8) <= 1.6 + pad && Math.abs(lz - 1.5) <= 1.6 + pad) return true;
  // Rear generator / console wing
  if (Math.abs(lx) <= 5.0 + pad && Math.abs(lz + 8.2) <= 1.7 + pad) return true;
  // Front crowd safety barricade
  if (Math.abs(lx) <= 13.0 + pad && Math.abs(lz - 9.2) <= 0.25 + pad) return true;
  return false;
}

/** Solid colliders for the concert stage, PA towers, rear wing, and front crowd safety barricade (D44). */
export function stageSolids(): Collider[] {
  const at = (lx: number, ly: number, lz: number): [number, number, number] => {
    const [wx, wz] = stageWorldXZ(lx, lz);
    return [wx, ly, wz];
  };
  return [
    // Main stage deck (28.4 x 2.1 x 12.4)
    { center: at(0, 1.05, 0), half: [14.2, 1.05, 6.2], yaw: STAGE.yaw },
    // Left & right PA towers (3.2 x 9.5 x 3.2 at local [±15.8, 4.75, 1.5])
    { center: at(-15.8, 4.75, 1.5), half: [1.6, 4.75, 1.6], yaw: STAGE.yaw },
    { center: at(15.8, 4.75, 1.5), half: [1.6, 4.75, 1.6], yaw: STAGE.yaw },
    // Rear generator / console wing
    { center: at(0, 1.3, -8.2), half: [5.0, 1.3, 1.7], yaw: STAGE.yaw },
    // Front crowd safety barricade (26 x 1.15 x 0.4 at local [0, 0.575, 9.2], leaving side walkways open)
    { center: at(0, 0.575, 9.2), half: [13.0, 0.575, 0.2], yaw: STAGE.yaw },
  ];
}

const BPM = 128;
const BEAT_SEC = 60 / BPM;
const STEP_SEC = BEAT_SEC / 4; // 16th note

// Kerala festival EDM bassline notes (D minor / Phrygian-dominant flavor, Hz)
const BASS_PATTERN = [
  73.42, 0, 73.42, 87.31,
  73.42, 0, 98.0, 73.42,
  116.54, 0, 98.0, 87.31,
  73.42, 87.31, 98.0, 110.0,
];
const CHORD_VOICINGS = [
  [293.66, 349.23, 440.0, 587.33], // Dm7
  [293.66, 369.99, 440.0, 523.25], // D7 (festival bright lift)
  [233.08, 293.66, 349.23, 466.16], // Bbmaj7
  [261.63, 329.63, 392.0, 523.25], // C
];

function createFestivalAudio(stagePos: Vector3) {
  let ac: AudioContext | null = null;
  let master: GainNode | null = null;
  let filter: BiquadFilterNode | null = null;
  let panner: PannerNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let nextStepTime = 0;
  let stepIndex = 0;
  let currentEnergy = 0.7;

  const isMuted = () => document.documentElement.classList.contains("sunday-muted");

  function ensureInit() {
    if (ac) return true;
    if (!opened()) return false;
    ac = songContext();
    master = ac.createGain();
    master.gain.value = 0;

    filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 14000;
    filter.Q.value = 0.6;

    panner = ac.createPanner();
    panner.panningModel = "HRTF";
    panner.distanceModel = "inverse";
    panner.refDistance = 15;
    panner.maxDistance = 175;
    panner.rolloffFactor = 0.85;
    panner.positionX.value = stagePos.x;
    panner.positionY.value = 4.5;
    panner.positionZ.value = stagePos.z;

    master.connect(filter).connect(panner).connect(ac.destination);

    // Pre-build 0.4s white noise buffer for hats, claps, and chenda-inspired rim snaps
    const len = Math.floor(ac.sampleRate * 0.4);
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    nextStepTime = ac.currentTime + 0.05;
    return true;
  }

  function playKick(t: number, punch: number) {
    if (!ac || !master) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(142, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.09);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.55 * punch, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  function playBass(t: number, freq: number, level: number) {
    if (!ac || !master || freq <= 0) return;
    const osc = ac.createOscillator();
    const lp = ac.createBiquadFilter();
    const g = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(480, t);
    lp.frequency.exponentialRampToValueAtTime(160, t + STEP_SEC * 0.9);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.24 * level, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + STEP_SEC * 0.95);
    osc.connect(lp).connect(g).connect(master);
    osc.start(t);
    osc.stop(t + STEP_SEC);
  }

  function playChendaFill(t: number, accent: number) {
    if (!ac || !master || !noiseBuf) return;
    // Snappy chenda-inspired mid-drum transient + stick crack
    const osc = ac.createOscillator();
    const og = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(260 + accent * 90, t);
    osc.frequency.exponentialRampToValueAtTime(115, t + 0.065);
    og.gain.setValueAtTime(0.001, t);
    og.gain.linearRampToValueAtTime(0.22 * accent, t + 0.004);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(og).connect(master);
    osc.start(t);
    osc.stop(t + 0.09);

    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2400;
    bp.Q.value = 2.2;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.14 * accent, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    src.connect(bp).connect(ng).connect(master);
    src.start(t);
    src.stop(t + 0.06);
  }

  function playHat(t: number, open: boolean) {
    if (!ac || !master || !noiseBuf) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ac.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7200;
    const g = ac.createGain();
    const dur = open ? 0.12 : 0.04;
    g.gain.setValueAtTime(open ? 0.11 : 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(hp).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  function playStab(t: number, notes: readonly number[], energy: number) {
    if (!ac || !master) return;
    const g = ac.createGain();
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2200 * energy + 600, t);
    lp.frequency.exponentialRampToValueAtTime(520, t + 0.18);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.085 * energy, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    lp.connect(g).connect(master);
    for (const f of notes) {
      const osc = ac.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, t);
      osc.connect(lp);
      osc.start(t);
      osc.stop(t + 0.21);
    }
  }

  function scheduleStep(t: number, idx: number) {
    const step16 = idx % 16;
    const bar = Math.floor(idx / 16) % 16;
    // 16-bar festival energy curve: 12 bars full drop, 2 bars breakdown/riser, 2 bars build
    const isBreak = bar === 12 || bar === 13;
    const isBuild = bar === 14 || bar === 15;
    currentEnergy = isBreak ? 0.45 : isBuild ? 0.65 + (step16 / 16) * 0.3 : 0.95;

    if (!isBreak && step16 % 4 === 0) {
      playKick(t, currentEnergy);
    } else if (isBuild && step16 % 2 === 0) {
      playKick(t, 0.55);
    }

    if (!isBreak) {
      playBass(t, BASS_PATTERN[step16], currentEnergy);
    }

    // Offbeat hats
    if (step16 % 4 === 2) playHat(t, true);
    else if (step16 % 2 === 1) playHat(t, false);

    // Syncopated Kerala chenda-inspired percussion fills
    if (step16 === 3 || step16 === 6 || step16 === 10 || step16 === 14 || (isBuild && step16 % 2 === 1)) {
      playChendaFill(t, bar % 4 === 3 ? 1.0 : 0.68);
    }

    // Festive synth stabs on beat 1 & off-beat 11
    if (step16 === 0 || step16 === 10) {
      const chord = CHORD_VOICINGS[bar % CHORD_VOICINGS.length];
      playStab(t, chord, currentEnergy);
    }
  }

  function update(listenerPos: Vector3, hidden: boolean) {
    const dist = Math.hypot(listenerPos.x - stagePos.x, listenerPos.z - stagePos.z);
    if (hidden || dist > 175 || isMuted()) {
      if (master && ac) master.gain.setTargetAtTime(0, ac.currentTime, 0.08);
      return false;
    }
    if (!ensureInit() || !ac || !master || !filter) return false;
    if (ac.state !== "running") return false;

    const duck = talk.count > 0 ? 0.38 : 1.0;
    const distFade = Math.max(0, 1 - Math.max(0, dist - 140) / 35);
    master.gain.setTargetAtTime(0.42 * duck * distFade, ac.currentTime, 0.06);

    // Air absorption lowpass with distance
    const airHz = Math.max(900, 16000 * Math.exp(-dist * 0.018));
    filter.frequency.setTargetAtTime(airHz, ac.currentTime, 0.08);

    const ahead = ac.currentTime + 0.14;
    if (nextStepTime < ac.currentTime - 0.5) nextStepTime = ac.currentTime + 0.02;
    while (nextStepTime < ahead) {
      scheduleStep(nextStepTime, stepIndex++);
      nextStepTime += STEP_SEC;
    }
    return true;
  }

  return {
    update,
    energy: () => currentEnergy,
    isActive: () => Boolean(ac && ac.state === "running" && master && master.gain.value > 0.01),
  };
}

export function createStage(game: Game, glows: Glow[]) {
  const groundY = fieldHeight(STAGE.x, STAGE.z);
  const root = new Group();
  root.name = "Maidan concert stage";
  root.position.set(STAGE.x, groundY, STAGE.z);
  root.rotation.y = STAGE.yaw;

  const uBeat = uniform(0) as unknown as Node;
  const uEnergy = uniform(0.85) as unknown as Node;

  const batch = new Batch();
  const { width, depth, deckH, trussH } = STAGE;

  // 1. Elevated Stage Deck & Skirting
  batch.add("metalDark", new BoxGeometry(width, 0.28, depth), 0.32, matrix([0, deckH - 0.14, 0]));
  batch.add("wood", new BoxGeometry(width - 0.3, 0.08, depth - 0.3), 0.22, matrix([0, deckH - 0.01, 0]));
  batch.add("rubber", new BoxGeometry(width - 0.2, deckH - 0.28, depth - 0.2), 0.14, matrix([0, (deckH - 0.28) / 2, 0]));
  // Front fascia trim
  batch.add("trimRed", new BoxGeometry(width + 0.1, 0.18, 0.14), 0.8, matrix([0, deckH - 0.12, depth / 2 + 0.02]));

  // Front wing stairs (left & right)
  for (const side of [-1, 1]) {
    for (let s = 0; s < 4; s++) {
      const sy = (s + 1) * (deckH / 4);
      const sz = depth / 2 + 1.6 - s * 0.42;
      batch.add("metalDark", new BoxGeometry(2.4, sy, 0.44), 0.28, matrix([side * 11.6, sy / 2, sz]));
    }
  }

  // Rear generator / console wing
  batch.add("metalDark", new BoxGeometry(9.6, 2.3, 3.0), 0.25, matrix([0, 1.15, -8.2]));
  batch.add("metalYellow", new BoxGeometry(1.4, 1.4, 0.12), 0.75, matrix([-2.8, 1.2, -6.68]));

  // 2. Front Crowd Safety Barricade (26 m + angled side returns)
  batch.add("metalDark", new BoxGeometry(26, 0.08, 0.12), 0.35, matrix([0, 1.12, 9.2]));
  batch.add("metalDark", new BoxGeometry(26, 0.06, 0.06), 0.28, matrix([0, 0.58, 9.2]));
  for (let bx = -12.5; bx <= 12.5; bx += 2.5) {
    batch.add("metalDark", new BoxGeometry(0.1, 1.15, 0.24), 0.32, matrix([bx, 0.575, 9.2]));
  }

  // 3. 14 m Steel Box-Truss Gantry (4 corner towers, overhead bridge, outriggers, canopy)
  const addTrussSpan = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, size: number) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2;
    const yaw = Math.atan2(dx, dz);
    const horiz = Math.hypot(dx, dz);
    const pitch = Math.atan2(-dy, horiz);
    // 4 chords
    const off = size * 0.42;
    for (const cx of [-off, off]) {
      for (const cy of [-off, off]) {
        const g = new BoxGeometry(0.08, 0.08, len);
        g.translate(cx, cy, 0);
        batch.add("wallGrey", g, 0.55, matrix([mx, my, mz], yaw, pitch, 0));
      }
    }
    // Cross-braces every ~1.3 m
    const steps = Math.max(2, Math.floor(len / 1.3));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps - 0.5;
      const g = new BoxGeometry(size * 0.9, size * 0.9, 0.06);
      g.translate(0, 0, t * len);
      batch.add("wallGrey", g, 0.48, matrix([mx, my, mz], yaw, pitch, 0));
    }
  };

  // 4 vertical towers
  for (const tx of [-13.2, 13.2]) {
    for (const tz of [-5.4, 5.4]) {
      addTrussSpan(tx, deckH, tz, tx, trussH, tz, 0.65);
      batch.add("metalDark", new BoxGeometry(1.1, 0.3, 1.1), 0.3, matrix([tx, deckH + 0.15, tz]));
    }
  }
  // Overhead front & rear bridges + side trusses + mid cross beams
  addTrussSpan(-14.2, trussH - 0.35, 5.4, 14.2, trussH - 0.35, 5.4, 0.72);
  addTrussSpan(-14.2, trussH - 0.35, -5.4, 14.2, trussH - 0.35, -5.4, 0.72);
  addTrussSpan(-13.2, trussH - 0.35, -5.4, -13.2, trussH - 0.35, 5.4, 0.65);
  addTrussSpan(13.2, trussH - 0.35, -5.4, 13.2, trussH - 0.35, 5.4, 0.65);
  addTrussSpan(0, trussH - 0.35, -5.4, 0, trussH - 0.35, 5.4, 0.55);

  // Side wing PA outriggers
  for (const side of [-1, 1]) {
    addTrussSpan(side * 13.2, 11.8, 1.5, side * 16.4, 11.8, 1.5, 0.55);
    addTrussSpan(side * 15.8, 0, 1.5, side * 15.8, 11.8, 1.5, 0.5);
  }

  // Rooftop weather canopy
  batch.add("tarpBlue", new BoxGeometry(28.8, 0.16, 12.6), 0.18, matrix([0, trussH + 0.15, 0]));

  // 4. Dual Massive Stacked Subwoofer + Suspended Line-Array PA Speaker Towers
  for (const side of [-1, 1]) {
    const px = side * 15.8;
    const toeIn = -side * 0.16;
    // Stacked subwoofers
    batch.add("rubber", new BoxGeometry(3.0, 3.6, 2.8), 0.16, matrix([px, 1.8, 1.5], toeIn));
    batch.add("metalDark", new BoxGeometry(2.7, 3.2, 0.1), 0.25, matrix([px, 1.8, 2.9], toeIn));
    // Suspended curved line-array cabinets
    for (let k = 0; k < 6; k++) {
      const cy = 10.6 - k * 0.68;
      const cz = 1.6 + k * 0.08;
      const tilt = k * 0.075;
      batch.add("metalDark", new BoxGeometry(2.1, 0.56, 1.25), 0.22, matrix([px, cy, cz], toeIn, tilt, 0));
    }
  }

  // 5. Elevated Center DJ Booth & Console
  const boothY = deckH;
  batch.add("metalDark", new BoxGeometry(4.6, 1.15, 2.2), 0.22, matrix([0, boothY + 0.575, 2.6]));
  // Dual turntables / CDJs + mixer
  batch.add("metalDark", new BoxGeometry(3.6, 0.12, 1.1), 0.35, matrix([0, boothY + 1.21, 2.4]));
  for (const dx of [-1.1, 1.1]) {
    batch.add("wallGrey", new CylinderGeometry(0.24, 0.24, 0.05, 16), 0.85, matrix([dx, boothY + 1.29, 2.4]));
    // Booth monitor speakers
    batch.add("rubber", new BoxGeometry(0.55, 0.72, 0.45), 0.2, matrix([dx * 2.1, boothY + 1.5, 2.5], -Math.sign(dx) * 0.4));
  }
  // Mini DJ truss arch over the booth
  addTrussSpan(-2.6, boothY, 2.6, -2.6, boothY + 3.8, 2.6, 0.32);
  addTrussSpan(2.6, boothY, 2.6, 2.6, boothY + 3.8, 2.6, 0.32);
  addTrussSpan(-2.8, boothY + 3.8, 2.6, 2.8, boothY + 3.8, 2.6, 0.32);

  // 6. Overhead Truss Floodlight Pods + 2 Flanking Concert Plaza Floodlight Towers
  for (let fx = -11; fx <= 11; fx += 4.4) {
    batch.add("metalDark", new BoxGeometry(0.75, 0.45, 0.45), 0.28, matrix([fx, trussH - 0.8, 5.5], 0, 0.45, 0));
  }
  for (const side of [-1, 1]) {
    const tx = side * 21, tz = 22;
    addTrussSpan(tx, 0, tz, tx, 11.2, tz, 0.48);
    batch.add("metalDark", new BoxGeometry(1.4, 0.55, 0.55), 0.3, matrix([tx, 11.4, tz], -side * 0.65, 0.4, 0));
  }

  const staticGroup = batch.build(game.look, new Group());
  root.add(staticGroup);

  // Glowing DJ Booth Front LED Fascia
  const fasciaMat = new MeshBasicNodeMaterial({ name: "Maidan DJ fascia" });
  fasciaMat.fog = false;
  const fUv = uv();
  const fWave = sin(fUv.x.mul(18).sub(clock.mul(5.5))).mul(0.5).add(0.5);
  const fCol = mix(vec3(1.0, 0.12, 0.62), vec3(0.1, 0.92, 1.0), fWave);
  const fPulse = uBeat.mul(0.6).add(0.65).mul(mix(float(0.35), float(1.4), lit));
  fasciaMat.colorNode = vec4(fCol.mul(fPulse), 1);
  const fasciaMesh = new Mesh(new PlaneGeometry(4.2, 0.85), fasciaMat);
  fasciaMesh.position.set(0, boothY + 0.58, 3.72);
  root.add(fasciaMesh);

  // 7. 18 m x 7.5 m Giant Animated LED Concert Backdrop Screen
  const ledMat = new MeshBasicNodeMaterial({ name: "Maidan LED backdrop" });
  ledMat.fog = false;
  const su = uv();
  const centered = su.sub(0.5).mul(vec2(2.4, 1.0));
  const dist = centered.length();
  // Audio-reactive equalizer bars (24 bands)
  const barId = floor(su.x.mul(24));
  const barPhase = fract(sin(barId.mul(12.9898)).mul(43758.5453));
  const barH = sin(clock.mul(barPhase.mul(6).add(3)).add(barId)).mul(0.22).add(0.38).add(uBeat.mul(0.32));
  const inBar = step(su.y, barH).mul(step(0.18, fract(su.x.mul(24))));
  // Neon geometric pulse rings & festival mandala rays
  const ringWave = sin(dist.mul(22).sub(clock.mul(4.5))).mul(0.5).add(0.5);
  const rays = sin((atan as Node)(centered.y, centered.x).mul(8).add(clock.mul(1.8))).mul(0.5).add(0.5);
  const stars = pow(sin(su.x.mul(36).add(clock.mul(1.5))).mul(sin(su.y.mul(18).sub(clock.mul(1.1)))).max(0), 6.0);

  const magenta = vec3(1.0, 0.14, 0.65);
  const cyan = vec3(0.08, 0.92, 1.0);
  const gold = vec3(1.0, 0.78, 0.22);
  const bg = mix(magenta.mul(0.35), cyan.mul(0.35), ringWave).mul(rays.mul(0.6).add(0.4));
  const barCol = mix(cyan, gold, su.y).mul(inBar).mul(uBeat.mul(0.5).add(0.85));
  const ledCol = bg.add(barCol).add(gold.mul(stars).mul(1.5)).mul(mix(float(0.85), float(2.1), lit)).mul(uEnergy.mul(0.3).add(0.75));
  ledMat.colorNode = vec4(ledCol, 1);
  ledMat.outputNode = veiled(0.0012);

  const ledScreen = new Mesh(new PlaneGeometry(18, 7.5), ledMat);
  ledScreen.position.set(0, deckH + 5.2, -4.6);
  root.add(ledScreen);

  // 8. 12 Volumetric Animated Sweeping Concert Light Beams
  const beamGeo = new CylinderGeometry(0.14, 2.7, 22, 14, 1, true);
  beamGeo.translate(0, -11, 0); // Pivot at apex
  const beamPalette: [number, number, number][] = [
    [1.0, 0.18, 0.72], // Magenta
    [0.12, 0.92, 1.0], // Cyan
    [1.0, 0.78, 0.24], // Gold
    [0.25, 0.52, 1.0], // Electric blue
  ];

  interface BeamEntry {
    mesh: Mesh;
    basePitch: number;
    baseYaw: number;
    phase: number;
    speed: number;
  }
  const beams: BeamEntry[] = [];
  const beamSpecs: { x: number; y: number; z: number; yaw: number; pitch: number; colIdx: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const bx = -10.5 + i * 3.0;
    beamSpecs.push({ x: bx, y: trussH - 0.85, z: 5.3, yaw: (i - 3.5) * 0.08, pitch: 0.42, colIdx: i % 4 });
  }
  for (const side of [-1, 1]) {
    beamSpecs.push({ x: side * 14.8, y: 11.4, z: 1.8, yaw: -side * 0.45, pitch: 0.48, colIdx: side < 0 ? 0 : 1 });
    beamSpecs.push({ x: side * 16.0, y: 11.4, z: 1.8, yaw: -side * 0.28, pitch: 0.36, colIdx: side < 0 ? 2 : 3 });
  }

  beamSpecs.forEach((spec, i) => {
    const [r, g, b] = beamPalette[spec.colIdx];
    const bMat = new MeshBasicNodeMaterial({
      name: `Maidan concert beam ${i}`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      fog: false,
    });
    const bUv = uv();
    const along = smoothstep(0.0, 0.92, bUv.y).pow(1.4);
    const rim = pow(abs(normalView.z), 1.6);
    const alpha: Node = along.mul(rim).mul(mix(float(0.16), float(1.0), lit)).mul(uBeat.mul(0.35).add(0.8)).mul(0.42);
    bMat.colorNode = vec4(r, g, b, alpha);
    const bm = new Mesh(beamGeo, bMat);
    bm.position.set(spec.x, spec.y, spec.z);
    bm.frustumCulled = false;
    bm.renderOrder = 22;
    root.add(bm);
    beams.push({ mesh: bm, basePitch: spec.pitch, baseYaw: spec.yaw, phase: i * 0.78, speed: 0.9 + (i % 3) * 0.28 });
  });

  // 9. Animated 3D DJ + 2 Wing Hype Dancers/MCs
  const performers = [
    { lx: 0, lz: 1.35, body: 2, garment: "blue" as const, isDj: true },
    { lx: -7.5, lz: 3.8, body: 4, garment: "maroon" as const, isDj: false },
    { lx: 7.5, lz: 3.8, body: 7, garment: "kameez" as const, isDj: false },
  ].map((spec, i) => {
    const entry = game.people.createCrowdActor({
      body: spec.body,
      height: spec.isDj ? 1.74 : 1.68,
      garment: spec.garment,
      index: 1200 + i,
    });
    entry.actor.root.position.set(spec.lx, deckH - entry.actor.sole, spec.lz);
    entry.actor.root.rotation.y = 0;
    entry.actor.root.visible = entry.actor.mesh.visible = true;
    entry.actor.mesh.castShadow = false;
    root.add(entry.actor.mesh);
    const rArm = entry.actor.skeleton.getBoneByName("Bip01_R_UpperArm");
    const lArm = entry.actor.skeleton.getBoneByName("Bip01_L_UpperArm");
    return { ...spec, entry, rArm, lArm, baseY: deckH - entry.actor.sole };
  });

  // 10. Floodlight Halos + Wide Concert Dancefloor Ground Wash Pools
  // Overhead truss halos
  for (let fx = -10; fx <= 10; fx += 5) {
    const [wx, wz] = stageWorldXZ(fx, 5.5);
    const col: [number, number, number] = fx < -2 ? [0.85, 0.2, 0.65] : fx > 2 ? [0.15, 0.8, 0.95] : [0.95, 0.72, 0.3];
    glows.push({ at: [wx, groundY + trussH - 0.6, wz], size: 6.5, colour: col, near: 4 });
  }
  // Flanking tower halos
  for (const side of [-1, 1]) {
    const [wx, wz] = stageWorldXZ(side * 21, 22);
    glows.push({ at: [wx, groundY + 11.4, wz], size: 7.5, colour: side < 0 ? [0.85, 0.25, 0.7] : [0.18, 0.82, 0.95], near: 4 });
  }
  // Wide magenta/cyan/amber flat ground wash pools over the concert dancefloor
  const washSpecs: { lx: number; lz: number; size: number; col: [number, number, number] }[] = [
    { lx: -9, lz: 18, size: 18, col: [0.22, 0.05, 0.18] },
    { lx: 0, lz: 22, size: 22, col: [0.24, 0.15, 0.06] },
    { lx: 9, lz: 18, size: 18, col: [0.04, 0.19, 0.24] },
    { lx: -6, lz: 32, size: 20, col: [0.04, 0.16, 0.22] },
    { lx: 6, lz: 32, size: 20, col: [0.2, 0.05, 0.16] },
  ];
  for (const w of washSpecs) {
    const [wx, wz] = stageWorldXZ(w.lx, w.lz);
    glows.push({ at: [wx, fieldHeight(wx, wz) + 0.12, wz], size: w.size, colour: w.col, flat: true });
  }

  // 11. Spatial Procedural Festival DJ Audio
  const audio = createFestivalAudio(new Vector3(STAGE.x, groundY, STAGE.z));
  let curBeat = 0;
  let curEnergy = 0.85;
  let isHidden = false;
  let audioActive = false;

  root.traverse((o: Object3D) => {
    o.layers.set(1);
    const m = o as Mesh;
    if (m.isMesh) m.castShadow = false;
  });

  return {
    root,
    beat: () => curBeat,
    energy: () => curEnergy,
    far(hidden: boolean) {
      isHidden = hidden;
      root.visible = !hidden;
    },
    update(dt: number, time: number, _night: number) {
      if (isHidden) {
        audioActive = audio.update(game.camera.position, true);
        return;
      }
      // 128 BPM beat pulse (peaks sharply at 1.0 on each beat, decays smoothly)
      const beatFrac = (time * (BPM / 60)) % 1;
      curBeat = Math.pow(1 - beatFrac, 2.2);
      uBeat.value = curBeat;
      curEnergy = audio.energy();
      uEnergy.value = curEnergy;

      // Sweep volumetric concert beams
      for (const b of beams) {
        const sweep = Math.sin(time * b.speed + b.phase);
        const tilt = Math.cos(time * (b.speed * 0.7) + b.phase) * 0.22;
        b.mesh.rotation.set(b.basePitch + tilt, b.baseYaw + sweep * 0.42, 0, "YXZ");
      }

      // Animate DJ + wing hype dancers on the beat
      for (const p of performers) {
        const { actor, pose, person } = p.entry;
        person.clock += dt;
        const bounce = Math.abs(Math.sin(time * Math.PI * (BPM / 60))) * 0.065;
        actor.root.position.y = p.baseY + bounce;
        pose.update(dt, 0, { x: 0, z: 20 });
        if (p.rArm && p.lArm) {
          const pump = Math.sin(time * Math.PI * (BPM / 60) + (p.isDj ? 0 : 0.8)) * 0.35;
          if (p.isDj) {
            p.rArm.rotation.x -= 0.55 + pump * 0.4;
            p.lArm.rotation.x -= 0.45 - pump * 0.3;
          } else {
            p.rArm.rotation.z += 1.45 + pump * 0.5;
            p.lArm.rotation.z -= 1.45 + pump * 0.5;
          }
        }
        actor.root.updateMatrixWorld();
        actor.mesh.matrix.copy(actor.root.matrix);
        actor.mesh.matrixWorldNeedsUpdate = true;
      }

      audioActive = audio.update(game.camera.position, false);
    },
    read() {
      return {
        x: STAGE.x,
        z: STAGE.z,
        yaw: STAGE.yaw,
        beat: +curBeat.toFixed(3),
        energy: +curEnergy.toFixed(3),
        audioActive,
        actors: performers.length,
        beams: beams.length,
      };
    },
  };
}
