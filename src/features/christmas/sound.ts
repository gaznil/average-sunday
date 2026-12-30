// Spatial carol music & realistic acoustic percussion (Kerala drum + brass hand bells + owner songs).
// Plays from the carol group's 3D world position via PannerNode, follows the sound setting, and keeps the beat the dance follows.
import type { PerspectiveCamera } from "three/webgpu";
import { talk } from "../../audio/talk.ts";
import { opened } from "../../audio/context.ts";
import { songBuffer, songContext, startSong, type Playing, type Song } from "../music/songs.ts";

export const BEAT_STEP = 0.268; // ~112 BPM eighth-note grid (default street beat)
const MAX_HEAR_DISTANCE = 38;

export type CarolMode = "default" | "song" | "stopped";
/** An asked song plays its loop this often, fades on its last beat and ends. */
const ROUNDS = 2;

export type CarolSong = Song;

/** Where the band is heard from, for the music in a car: theirs wins near them. */
export const band = { x: 0, z: 0, playing: false };

interface BeatSpec {
  readonly stepSec: number;
  readonly swing: number;
  readonly bass: readonly number[];
  readonly rim: readonly number[];
  readonly bell: readonly number[];
}

/** The soft procession beat of their walk, before anyone has asked. */
const WALKING: BeatSpec = {
  // ~112 BPM: warm chenda/dhol pulse + gentle brass jingles.
  stepSec: BEAT_STEP,
  swing: 0.012,
  bass: [1.0, 0, 0, 0.74, 0, 0.88, 0, 0],
  rim: [0, 0.24, 0.56, 0, 0.68, 0, 0.52, 0.72],
  bell: [0, 0.52, 0, 0.38, 0.92, 0, 0.58, 0.34],
};

export interface CarolSound {
  update(dt: number, groupX: number, groupZ: number, singing: boolean, camera: PerspectiveCamera): void;
  /** Beats of the music that plays now: whole numbers fall on the beat. */
  beat(): number;
  playSong(song: CarolSong): Promise<boolean>;
  stop(fade?: number): void;
  /** Set once when a song has played out: how many beats it had. */
  finished(): number | null;
  getMode(): CarolMode;
  getSong(): CarolSong | null;
  getError(): string;
  read(): {
    unlocked: boolean;
    audible: boolean;
    step: number;
    mode: CarolMode;
    songTitle: string | null;
    beat: number;
    /** Beats in the whole song as asked. */
    total: number;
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

  let skinNoise: AudioBuffer | null = null;
  let stickNoise: AudioBuffer | null = null;
  let clapperNoise: AudioBuffer | null = null;

  let playing: Playing | null = null;
  let loadSeq = 0;
  let total = 0, ending = false, over: number | null = null;

  let mode: CarolMode = "default";
  let currentSong: CarolSong | null = null;
  let lastError = "";
  let accum = 0;
  let step = 0;
  let lastAudible = false;
  /** Eighth notes of the drum beat since it was chosen. */
  let eighths = -1;

  // Deterministic seeded PRNG for subtle humanised velocity, pitch and timing.
  let seed = 24122026;
  const rand = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const isMuted = (): boolean =>
    document.documentElement.classList.contains("sunday-muted");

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
      ctx = songContext();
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

      // Chain: voices -> drive -> airFilter -> panner -> master -> destination
      drive.connect(airFilter);
      airFilter.connect(panner);
      panner.connect(master);
      master.connect(ctx.destination);
    }
    return songContext();
  }

  const unlock = () => {
    ensureAudio();
  };

  function syncMuteImmediate() {
    if (!ctx || !master) return;
    master.gain.setTargetAtTime(isMuted() ? 0 : 1, ctx.currentTime, 0.03);
  }

  // Play has opened the output already (audio/context.ts): the drums of the walking band sound at once.
  if (opened()) unlock();
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
  window.addEventListener("click", () => {
    // Let the settings switch the sound first.
    queueMicrotask(syncMuteImmediate);
  }, { passive: true });
  function stopSongNode(fade = 0.08) {
    if (!ending) playing?.stop(fade);
    playing = null;
    ending = false;
    over = null;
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
    // The band steps back while somebody speaks.
    master.gain.setTargetAtTime(isMuted() ? 0 : talk.count ? 0.45 : 1, ctx.currentTime, 0.12);
    return dist;
  }

  return {
    async playSong(song: CarolSong): Promise<boolean> {
      const seq = ++loadSeq;
      lastError = "";
      const ac = ensureAudio();
      if (!drive) return false;
      try {
        const buffer = await songBuffer(song);
        if (seq !== loadSeq) return false;
        stopSongNode();
        playing = startSong(buffer, song, drive);
        const length = song.loopLength ?? buffer.duration - (song.loopStart ?? 0);
        total = Math.floor(ROUNDS * length * (song.bpm ?? 110) / 60);
        playing.gain.gain.setValueAtTime(0.0001, ac.currentTime);
        playing.gain.gain.linearRampToValueAtTime(0.75, ac.currentTime + 0.35);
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

    stop(fade = 0.3) {
      loadSeq++;
      stopSongNode(fade);
      currentSong = null;
      lastError = "";
      mode = "stopped";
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

    beat() {
      if (mode === "song" && playing) return playing.beat();
      if (mode === "song" || mode === "stopped") return 0;
      return (eighths + accum / WALKING.stepSec) / 2;
    },

    finished() {
      const n = over;
      over = null;
      return n;
    },

    update(dt: number, groupX: number, groupZ: number, singing: boolean, camera: PerspectiveCamera) {
      const dist = updateSpatial(groupX, groupZ, camera)
        ?? Math.hypot(groupX - camera.matrixWorld.elements[12], groupZ - camera.matrixWorld.elements[14]);
      const near = dist < MAX_HEAR_DISTANCE;
      const running = !!ctx && ctx.state === "running" && !isMuted();
      band.x = groupX;
      band.z = groupZ;
      band.playing = mode !== "stopped" && running;

      if (mode === "stopped" || mode === "song") {
        lastAudible = mode === "song" && near && running && !!playing;
        if (mode === "song" && playing && currentSong) {
          const b = playing.beat();
          // The fade is the song's last beat.
          if (!ending && b >= total - 1) {
            ending = true;
            playing.stop((total - b) * 60 / (currentSong.bpm ?? 110));
          }
          if (b >= total) {
            playing = null;
            ending = false;
            currentSong = null;
            mode = "stopped";
            over = total;
          }
        }
        return;
      }

      const spec = WALKING;
      accum += dt;
      if (accum < spec.stepSec) return;
      accum %= spec.stepSec;
      eighths++;
      const currentStep = step;
      step = (step + 1) % 8;

      const bass = spec.bass[currentStep];
      const rim = spec.rim[currentStep];
      const bell = spec.bell[currentStep] * (singing ? 1.12 : 0.72);

      lastAudible = near && running;
      if (!lastAudible || !ctx || !drive) return;

      const level = singing ? 0.34 : 0.22;
      const swingOffset = (currentStep % 2 === 1 ? spec.swing : 0) + (rand() - 0.5) * 0.008;
      const now = ctx.currentTime + 0.008 + Math.max(0, swingOffset);

      if (bass > 0) playDrum(ctx, drive, now, level * bass, false);
      if (rim > 0) playDrum(ctx, drive, now, level * rim, true);
      if (bell > 0) playHandBells(ctx, drive, now, level * bell);
    },

    read() {
      return {
        unlocked: !!ctx && ctx.state === "running",
        audible: lastAudible,
        step,
        mode,
        songTitle: currentSong?.title ?? null,
        beat: Number(this.beat().toFixed(2)),
        total,
      };
    },
  };
}
