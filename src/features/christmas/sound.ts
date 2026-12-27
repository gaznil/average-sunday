// Original short synthesized carol percussion (drum and hand bells only — no known song or melody).
// Spatial attenuation and stereo panning follow the carol group; unlocks cleanly on user gesture and honours #sound mute.
import type { PerspectiveCamera } from "three/webgpu";

export const BEAT_STEP = 0.268; // ~112 BPM eighth-note grid (8 steps = ~2.14 s bar)
const MAX_HEAR_DISTANCE = 34;

// Original festive street-procession rhythm: low drum, rim tap, and metallic hand-bell jingles.
const BASS_PATTERN = [1.0, 0, 0, 0.72, 0, 0.88, 0, 0] as const;
const RIM_PATTERN = [0, 0, 0.52, 0, 0.64, 0, 0.48, 0.68] as const;
const BELL_PATTERN = [0, 0.55, 0, 0.42, 0.95, 0, 0.62, 0.38] as const;

export interface CarolSound {
  update(dt: number, groupX: number, groupZ: number, singing: boolean, camera: PerspectiveCamera): number;
  read(): { unlocked: boolean; audible: boolean; step: number };
}

export function createCarolSound(): CarolSound {
  let ctx: AudioContext | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let accum = 0;
  let step = 0;
  let lastAudible = false;

  const unlock = () => {
    if (!ctx) {
      ctx = new AudioContext();
      const len = Math.floor(ctx.sampleRate * 0.09);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let s = 1225;
      for (let i = 0; i < len; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        ch[i] = (s / 2147483648 - 1) * Math.exp(-i / (len * 0.28));
      }
      noiseBuffer = buf;
    }
    if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
  };

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });

  function muted(): boolean {
    return document.getElementById("sound")?.getAttribute("aria-label") === "Unmute sound";
  }

  function playDrum(ac: AudioContext, dest: AudioNode, now: number, level: number, rim: boolean) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = rim ? "triangle" : "sine";
    const startHz = rim ? 290 : 138;
    const endHz = rim ? 175 : 54;
    const dur = rim ? 0.095 : 0.19;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + dur * 0.65);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(level * (rim ? 0.55 : 0.95), now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.01);

    // Crisp leather skin slap using pre-built short noise buffer.
    if (noiseBuffer) {
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = rim ? 1350 : 620;
      filter.Q.value = rim ? 2.4 : 1.4;
      const nGain = ac.createGain();
      nGain.gain.setValueAtTime(level * (rim ? 0.32 : 0.24), now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + (rim ? 0.04 : 0.055));
      src.connect(filter).connect(nGain).connect(dest);
      src.start(now);
      src.stop(now + 0.08);
    }
  }

  function playHandBells(ac: AudioContext, dest: AudioNode, now: number, level: number) {
    // Inharmonic metallic bell cluster (percussive jingle shimmer, zero melody).
    const partials = [1840, 2790, 3740, 5190];
    for (let i = 0; i < partials.length; i++) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      const detune = ((step * 17 + i * 31) % 19) - 9;
      osc.frequency.setValueAtTime(partials[i] + detune * 3, now);
      const decay = 0.11 + (i % 2) * 0.06;
      const amp = level * (i === 0 ? 0.22 : i === 1 ? 0.18 : 0.12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.004 + i * 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(gain).connect(dest);
      osc.start(now + i * 0.003);
      osc.stop(now + decay + 0.02);
    }
  }

  return {
    update(dt: number, groupX: number, groupZ: number, singing: boolean, camera: PerspectiveCamera): number {
      accum += dt;
      let beatPulse = 0;
      if (accum < BEAT_STEP) {
        return Math.max(0, 1 - accum / (BEAT_STEP * 0.55));
      }
      accum %= BEAT_STEP;
      const currentStep = step;
      step = (step + 1) % 8;
      beatPulse = BASS_PATTERN[currentStep] > 0 ? 1 : BELL_PATTERN[currentStep] > 0 ? 0.5 : 0;

      const m = camera.matrixWorld.elements;
      const dx = groupX - m[12];
      const dz = groupZ - m[14];
      const dist = Math.hypot(dx, dz);
      const near = dist < MAX_HEAR_DISTANCE;
      lastAudible = near && !!ctx && ctx.state === "running" && !muted();
      if (!lastAudible || !ctx) return beatPulse;

      const falloff = Math.max(0, 1 - dist / MAX_HEAR_DISTANCE);
      const energy = falloff * falloff * (singing ? 0.115 : 0.072);
      if (energy < 0.002) return beatPulse;

      // Stereo pan using camera's right axis (first column of matrixWorld).
      const rightX = m[0], rightZ = m[2];
      const invD = dist > 0.01 ? 1 / dist : 0;
      const panVal = Math.max(-0.85, Math.min(0.85, (dx * rightX + dz * rightZ) * invD));

      const panner = ctx.createStereoPanner();
      panner.pan.value = panVal;
      panner.connect(ctx.destination);

      const now = ctx.currentTime + 0.005;
      const bass = BASS_PATTERN[currentStep];
      const rim = RIM_PATTERN[currentStep];
      const bell = BELL_PATTERN[currentStep] * (singing ? 1.15 : 0.7);
      if (bass > 0) playDrum(ctx, panner, now, energy * bass, false);
      if (rim > 0) playDrum(ctx, panner, now, energy * rim, true);
      if (bell > 0) playHandBells(ctx, panner, now, energy * bell);

      return beatPulse;
    },
    read() {
      return { unlocked: !!ctx && ctx.state === "running", audible: lastAudible, step };
    },
  };
}
