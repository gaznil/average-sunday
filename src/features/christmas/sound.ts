// Spatial carol music & realistic acoustic percussion (Kerala drum + brass hand bells + owner songs).
// Plays from the carol group's 3D world position via PannerNode, follows #sound mute, and drives live beat motion.
import type { PerspectiveCamera } from "three/webgpu";

export const BEAT_STEP = 0.268; // ~112 BPM eighth-note grid (default street beat)
const MAX_HEAR_DISTANCE = 38;

export type CarolMode = "default" | "slow" | "fast" | "drums" | "song" | "stopped";

export interface CarolSong {
  readonly file: string;
  readonly title: string;
  readonly by: string;
  readonly licence: string;
}

interface BeatSpec {
  readonly stepSec: number;
  readonly swing: number;
  readonly bass: readonly number[];
  readonly rim: readonly number[];
  readonly bell: readonly number[];
}

const PATTERNS: Record<Exclude<CarolMode, "song" | "stopped">, BeatSpec> = {
  // Original street procession groove (~112 BPM): warm chenda/dhol pulse + gentle brass jingles.
  default: {
    stepSec: BEAT_STEP,
    swing: 0.012,
    bass: [1.0, 0, 0, 0.74, 0, 0.88, 0, 0],
    rim: [0, 0.24, 0.56, 0, 0.68, 0, 0.52, 0.72],
    bell: [0, 0.52, 0, 0.38, 0.92, 0, 0.58, 0.34],
  },
  // Slow warm swaying carol beat (~92 BPM).
  slow: {
    stepSec: 0.326,
    swing: 0.018,
    bass: [1.0, 0, 0, 0.58, 0, 0, 0.80, 0],
    rim: [0, 0, 0.44, 0, 0.62, 0, 0.36, 0.48],
    bell: [0.42, 0, 0.68, 0, 0.86, 0, 0.54, 0.36],
  },
  // Fast festive street-dance beat (~134 BPM).
  fast: {
    stepSec: 0.224,
    swing: 0.010,
    bass: [1.0, 0, 0.55, 0.82, 0, 0.94, 0.48, 0],
    rim: [0, 0.42, 0.74, 0.30, 0.84, 0.34, 0.70, 0.88],
    bell: [0.50, 0.64, 0.35, 0.62, 1.0, 0.44, 0.78, 0.58],
  },
  // Drums only (~116 BPM): punchy traditional Kerala drum call-and-response, zero bells.
  drums: {
    stepSec: 0.258,
    swing: 0.014,
    bass: [1.0, 0, 0.46, 0.84, 0, 0.92, 0.54, 0.32],
    rim: [0.22, 0.48, 0.76, 0.28, 0.88, 0.38, 0.74, 0.92],
    bell: [0, 0, 0, 0, 0, 0, 0, 0],
  },
};

export interface CarolSound {
  update(dt: number, groupX: number, groupZ: number, singing: boolean, camera: PerspectiveCamera): number;
  setMode(mode: Exclude<CarolMode, "song">): void;
  playSong(song: CarolSong): Promise<boolean>;
  stop(): void;
  getMode(): CarolMode;
  getSong(): CarolSong | null;
  getError(): string;
  read(): {
    unlocked: boolean;
    audible: boolean;
    step: number;
    mode: CarolMode;
    songTitle: string | null;
    beatEnergy: number;
  };
}

function makeSoftClipCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(512 * 4));
  for (let i = 0; i < 512; i++) {
    const x = (i / 255.5) - 1;
    curve[i] = Math.tanh(x * 1.45) / Math.tanh(1.45);
  }
  return curve;
}

export function createCarolSound(): CarolSound {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let panner: PannerNode | null = null;
  let airFilter: BiquadFilterNode | null = null;
  let drive: WaveShaperNode | null = null;
  let analyser: AnalyserNode | null = null;
  let freqBins: Uint8Array<ArrayBuffer> | null = null;

  let skinNoise: AudioBuffer | null = null;
  let stickNoise: AudioBuffer | null = null;
  let clapperNoise: AudioBuffer | null = null;

  let songSource: AudioBufferSourceNode | null = null;
  let songGain: GainNode | null = null;
  const songCache = new Map<string, AudioBuffer>();
  let loadSeq = 0;

  let mode: CarolMode = "default";
  let currentSong: CarolSong | null = null;
  let lastError = "";
  let accum = 0;
  let step = 0;
  let lastAudible = false;
  let beatEnergy = 0;
  let avgBass = 0.18;

  // Deterministic seeded PRNG for subtle humanised velocity, pitch and timing.
  let seed = 24122026;
  const rand = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const isMuted = (): boolean =>
    document.getElementById("sound")?.getAttribute("aria-label") === "Unmute sound";

  function buildNoiseBuffers(ac: AudioContext) {
    const mk = (sec: number, decayFrac: number, pink: boolean) => {
      const len = Math.max(64, Math.floor(ac.sampleRate * sec));
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const ch = buf.getChannelData(0);
      let s = 1225 + len * 17;
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        const w = (s / 2147483648) - 1;
        let sample = w;
        if (pink) {
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.950 * b2 + w * 0.048;
          sample = (b0 + b1 + b2 + w * 0.14) * 1.8;
        }
        ch[i] = sample * Math.exp(-i / (len * decayFrac));
      }
      return buf;
    };
    skinNoise = mk(0.11, 0.24, true);
    stickNoise = mk(0.055, 0.20, false);
    clapperNoise = mk(0.035, 0.18, false);
  }

  function ensureAudio(): AudioContext {
    if (!ctx) {
      ctx = new AudioContext();
      buildNoiseBuffers(ctx);

      master = ctx.createGain();
      master.gain.value = isMuted() ? 0 : 1;

      panner = ctx.createPanner();
      panner.panningModel = "equalpower";
      panner.distanceModel = "inverse";
      panner.refDistance = 3.2;
      panner.maxDistance = MAX_HEAR_DISTANCE;
      panner.rolloffFactor = 1.15;

      airFilter = ctx.createBiquadFilter();
      airFilter.type = "lowpass";
      airFilter.frequency.value = 11000;

      drive = ctx.createWaveShaper();
      drive.curve = makeSoftClipCurve();

      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

      // Chain: voices -> drive -> airFilter -> analyser -> panner -> master -> destination
      drive.connect(airFilter);
      airFilter.connect(analyser);
      analyser.connect(panner);
      panner.connect(master);
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
    return ctx;
  }

  const unlock = () => {
    ensureAudio();
  };

  function syncMuteImmediate() {
    if (!ctx || !master) return;
    master.gain.setTargetAtTime(isMuted() ? 0 : 1, ctx.currentTime, 0.03);
  }

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
  window.addEventListener("click", () => {
    // Allow #sound button click handler to toggle aria-label first.
    queueMicrotask(syncMuteImmediate);
  }, { passive: true });
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      queueMicrotask(syncMuteImmediate);
    }
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });

  function stopSongNode() {
    if (songSource) {
      try {
        songSource.onended = null;
        songSource.stop();
        songSource.disconnect();
      } catch {
        // Already stopped
      }
      songSource = null;
    }
    if (songGain) {
      songGain.disconnect();
      songGain = null;
    }
  }

  /**
   * Layered acoustic Kerala drum (chenda / dholak):
   * Bass head: stretched hide pitch drop + Bessel 1.59x overtone + resonant wooden barrel cavity + felt/palm slap.
   * Rim/stick: crisp twin treble membrane modes + dual-band wooden rim crack.
   */
  function playDrum(ac: AudioContext, dest: AudioNode, now: number, level: number, rim: boolean) {
    const jitter = 0.97 + rand() * 0.06;
    const amp = level * (0.9 + rand() * 0.2);

    if (!rim) {
      // 1. Primary stretched-skin fundamental (122 -> 56 Hz) + resonant wooden shell cavity.
      const bodyOsc = ac.createOscillator();
      const bodyGain = ac.createGain();
      bodyOsc.type = "triangle";
      bodyOsc.frequency.setValueAtTime(124 * jitter, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(58 * jitter, now + 0.055);
      bodyOsc.frequency.exponentialRampToValueAtTime(51 * jitter, now + 0.25);

      const bodyLP = ac.createBiquadFilter();
      bodyLP.type = "lowpass";
      bodyLP.frequency.value = 340;

      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(amp * 0.95, now + 0.005);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
      bodyOsc.connect(bodyLP).connect(bodyGain).connect(dest);
      bodyOsc.start(now);
      bodyOsc.stop(now + 0.29);

      // 2. Second circular membrane mode (1.593x Bessel ratio) + wooden barrel body resonance.
      const overOsc = ac.createOscillator();
      const overGain = ac.createGain();
      overOsc.type = "sine";
      overOsc.frequency.setValueAtTime(198 * jitter, now);
      overOsc.frequency.exponentialRampToValueAtTime(118 * jitter, now + 0.09);
      overGain.gain.setValueAtTime(0.0001, now);
      overGain.gain.linearRampToValueAtTime(amp * 0.36, now + 0.004);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      overOsc.connect(overGain).connect(dest);
      overOsc.start(now);
      overOsc.stop(now + 0.16);

      // 3. Layered palm/mallet thump & hollow barrel air resonance excited by shaped pink noise.
      if (skinNoise) {
        const src = ac.createBufferSource();
        src.buffer = skinNoise;

        const cavity = ac.createBiquadFilter();
        cavity.type = "bandpass";
        cavity.frequency.value = 136 * jitter;
        cavity.Q.value = 5.2;
        const cavGain = ac.createGain();
        cavGain.gain.setValueAtTime(amp * 0.85, now);
        cavGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        src.connect(cavity).connect(cavGain).connect(dest);

        const slap = ac.createBiquadFilter();
        slap.type = "bandpass";
        slap.frequency.value = 540 * jitter;
        slap.Q.value = 1.4;
        const slapGain = ac.createGain();
        slapGain.gain.setValueAtTime(amp * 0.34, now);
        slapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
        src.connect(slap).connect(slapGain).connect(dest);

        src.start(now);
        src.stop(now + 0.11);
      }
      return;
    }

    // Treble stick / rim stroke: twin tensioned membrane modes (ratio ~1.59) + crisp dual-band wood crack.
    const f1 = 278 * jitter;
    const f2 = 442 * jitter;
    for (const [fStart, fEnd, gScale, dur] of [[f1, f1 * 0.78, 0.44, 0.085], [f2, f2 * 0.82, 0.24, 0.06]] as const) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(fStart, now);
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + dur * 0.7);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp * gScale, now + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }

    if (stickNoise) {
      const src = ac.createBufferSource();
      src.buffer = stickNoise;

      const wood = ac.createBiquadFilter();
      wood.type = "bandpass";
      wood.frequency.value = 1620 * jitter;
      wood.Q.value = 3.0;
      const wGain = ac.createGain();
      wGain.gain.setValueAtTime(amp * 0.56, now);
      wGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
      src.connect(wood).connect(wGain).connect(dest);

      const snap = ac.createBiquadFilter();
      snap.type = "bandpass";
      snap.frequency.value = 3250 * jitter;
      snap.Q.value = 2.0;
      const sGain = ac.createGain();
      sGain.gain.setValueAtTime(amp * 0.26, now);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      src.connect(snap).connect(sGain).connect(dest);

      src.start(now);
      src.stop(now + 0.055);
    }
  }

  /**
   * Realistic brass hand-bells / jingle shake:
   * 3 staggered micro-strikes over 26 ms with clapper click + true cast-brass modal ratios (1, 2.0, 2.756, 3.94).
   */
  function playHandBells(ac: AudioContext, dest: AudioNode, now: number, level: number) {
    const warmBus = ac.createBiquadFilter();
    warmBus.type = "bandpass";
    warmBus.frequency.value = 3100;
    warmBus.Q.value = 0.7;
    warmBus.connect(dest);

    const bases = [1320, 1590, 1890];
    const ratios = [1.0, 2.01, 2.756, 3.94];
    for (let b = 0; b < 3; b++) {
      const t0 = now + b * (0.009 + rand() * 0.006);
      const baseHz = bases[b] * (0.97 + rand() * 0.06);
      const bAmp = level * (b === 1 ? 0.34 : 0.24);

      for (let r = 0; r < ratios.length; r++) {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(baseHz * ratios[r], t0);
        const decay = (0.14 - r * 0.022) * (0.9 + rand() * 0.25);
        const pAmp = bAmp * (r === 0 ? 0.42 : r === 1 ? 0.30 : r === 2 ? 0.18 : 0.10);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(pAmp, t0 + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
        osc.connect(g).connect(warmBus);
        osc.start(t0);
        osc.stop(t0 + decay + 0.015);
      }

      if (clapperNoise) {
        const click = ac.createBufferSource();
        click.buffer = clapperNoise;
        const hp = ac.createBiquadFilter();
        hp.type = "bandpass";
        hp.frequency.value = 4600 + b * 600;
        hp.Q.value = 2.4;
        const cg = ac.createGain();
        cg.gain.setValueAtTime(bAmp * 0.45, t0);
        cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018);
        click.connect(hp).connect(cg).connect(warmBus);
        click.start(t0);
        click.stop(t0 + 0.032);
      }
    }

    // Disconnect shared warm filter after bells decay.
    window.setTimeout(() => warmBus.disconnect(), 260);
  }

  function updateSpatial(groupX: number, groupZ: number, camera: PerspectiveCamera) {
    if (!ctx || !panner || !airFilter || !master) return;
    const m = camera.matrixWorld.elements;
    const l = ctx.listener;
    if (l.positionX) {
      l.positionX.value = m[12];
      l.positionY.value = m[13];
      l.positionZ.value = m[14];
      l.forwardX.value = -m[8];
      l.forwardY.value = -m[9];
      l.forwardZ.value = -m[10];
      l.upX.value = m[4];
      l.upY.value = m[5];
      l.upZ.value = m[6];
    } else {
      l.setPosition(m[12], m[13], m[14]);
      l.setOrientation(-m[8], -m[9], -m[10], m[4], m[5], m[6]);
    }

    if (panner.positionX) {
      panner.positionX.value = groupX;
      panner.positionY.value = 1.35;
      panner.positionZ.value = groupZ;
    } else {
      panner.setPosition(groupX, 1.35, groupZ);
    }

    const dist = Math.hypot(groupX - m[12], groupZ - m[14]);
    const cut = Math.max(1500, 12500 / (1 + dist / 10));
    airFilter.frequency.setTargetAtTime(cut, ctx.currentTime, 0.08);
    master.gain.setTargetAtTime(isMuted() ? 0 : 1, ctx.currentTime, 0.04);
    return dist;
  }

  function sampleSongBeat(dt: number): number {
    if (!analyser || !freqBins) return 0;
    analyser.getByteFrequencyData(freqBins);
    // Low-end kick/bass bins (bins 1..8 ≈ 170..1400 Hz) carry the groove pulse.
    let low = 0;
    for (let i = 1; i <= 8 && i < freqBins.length; i++) low += freqBins[i] / 255;
    low /= 8;
    avgBass += (low - avgBass) * Math.min(1, dt * 3.2);
    const onset = Math.max(0, Math.min(1, (low - avgBass * 0.85) * 3.4 + low * 0.45));
    beatEnergy = Math.max(onset, beatEnergy * Math.exp(-dt * 7.5));
    return beatEnergy;
  }

  return {
    setMode(nextMode: Exclude<CarolMode, "song">) {
      loadSeq++;
      stopSongNode();
      currentSong = null;
      lastError = "";
      mode = nextMode;
      accum = 0;
      if (nextMode !== "stopped") ensureAudio();
    },

    async playSong(song: CarolSong): Promise<boolean> {
      const seq = ++loadSeq;
      lastError = "";
      const ac = ensureAudio();
      if (!drive) return false;
      try {
        let buf = songCache.get(song.file);
        if (!buf) {
          const url = `/assets/music/${encodeURIComponent(song.file)}`;
          const res = await fetch(url);
          if (!res.ok) throw new Error(`Could not load ${song.file} (${res.status})`);
          const data = await res.arrayBuffer();
          buf = await ac.decodeAudioData(data);
          songCache.set(song.file, buf);
        }
        if (seq !== loadSeq) return false;
        stopSongNode();
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, ac.currentTime);
        g.gain.linearRampToValueAtTime(0.46, ac.currentTime + 0.35);
        src.connect(g).connect(drive);
        src.start(ac.currentTime + 0.02);
        songSource = src;
        songGain = g;
        currentSong = song;
        mode = "song";
        return true;
      } catch {
        if (seq === loadSeq) {
          lastError = `Could not play "${song.title}" — check the file in public/assets/music/`;
        }
        return false;
      }
    },

    stop() {
      loadSeq++;
      stopSongNode();
      currentSong = null;
      lastError = "";
      mode = "stopped";
      beatEnergy = 0;
    },

    getMode() {
      return mode;
    },
    getSong() {
      return currentSong;
    },
    getError() {
      return lastError;
    },

    update(dt: number, groupX: number, groupZ: number, singing: boolean, camera: PerspectiveCamera): number {
      const dist = updateSpatial(groupX, groupZ, camera)
        ?? Math.hypot(groupX - camera.matrixWorld.elements[12], groupZ - camera.matrixWorld.elements[14]);
      const near = dist < MAX_HEAR_DISTANCE;
      const running = !!ctx && ctx.state === "running" && !isMuted();

      if (mode === "stopped") {
        lastAudible = false;
        beatEnergy *= Math.exp(-dt * 8);
        return beatEnergy;
      }

      if (mode === "song") {
        lastAudible = near && running && !!songSource;
        return sampleSongBeat(dt);
      }

      const spec = PATTERNS[mode];
      accum += dt;
      if (accum < spec.stepSec) {
        beatEnergy = Math.max(0, beatEnergy * Math.exp(-dt * 6.5));
        return Math.max(beatEnergy, Math.max(0, 1 - accum / (spec.stepSec * 0.55)) * 0.65);
      }
      accum %= spec.stepSec;
      const currentStep = step;
      step = (step + 1) % 8;

      const bass = spec.bass[currentStep];
      const rim = spec.rim[currentStep];
      const bell = spec.bell[currentStep] * (singing ? 1.12 : 0.72);
      beatEnergy = bass > 0 ? Math.max(0.7, bass) : rim > 0.5 ? 0.55 : bell > 0 ? 0.45 : 0.15;

      lastAudible = near && running;
      if (!lastAudible || !ctx || !drive) return beatEnergy;

      const level = singing ? 0.34 : 0.22;
      const swingOffset = (currentStep % 2 === 1 ? spec.swing : 0) + (rand() - 0.5) * 0.008;
      const now = ctx.currentTime + 0.008 + Math.max(0, swingOffset);

      if (bass > 0) playDrum(ctx, drive, now, level * bass, false);
      if (rim > 0) playDrum(ctx, drive, now, level * rim, true);
      if (bell > 0) playHandBells(ctx, drive, now, level * bell);

      return beatEnergy;
    },

    read() {
      return {
        unlocked: !!ctx && ctx.state === "running",
        audible: lastAudible,
        step,
        mode,
        songTitle: currentSong?.title ?? null,
        beatEnergy: Number(beatEnergy.toFixed(2)),
      };
    },
  };
}
