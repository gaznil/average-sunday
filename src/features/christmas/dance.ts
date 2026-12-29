// The carol dance. Everything is worked out from one number, the beat of the song, so the five stay together and any
// moment can be looked at again. Bones are Rocketbox (Bip01_*). Feet stand where they are put and move only in the air.
import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Bone, type Object3D } from "three/webgpu";
import { solveLimb } from "../../people/feet.ts";

export type Role = "drummer" | "lantern" | "bell1" | "bell2" | "singer";

export interface Moment {
  /** Beats since the song began. */
  beat: number;
  /** 0 standing as the walk left him, 1 dancing. */
  weight: number;
  reduced: boolean;
  /** The one in front is in his turn of 32 beats and has room for it. */
  flip: boolean;
  /** Somebody else just landed. */
  cheer: number;
  /** The song's dance. */
  dance: Dance;
  /** 0 to 1: the song is over and they stand in their last pose. */
  end: number;
}

export const STEP_BEATS = 8;
export const FLIP_EVERY = 32;
/** In each 32 beats: run-up from here, feet leave the ground at TAKEOFF, land at LAND, arms up until the end. */
export const RUN = 24, TAKEOFF = 28, LAND = 29.5;
/** The chenda on its strap, from real proportions: the top head over the hips, how far in front, its size. */
export const CHENDA = { up: 0.2, ahead: 0.27, radius: 0.125, height: 0.6 };

/** Where each of the five stands: to the right, forward (metres), and how far he turns from the band's front (radians). */
export type Slots = readonly (readonly [number, number, number])[];
// The one in front, the fifth, stands furthest forward in every shape.
export const FORMATIONS = {
  arc: [[-0.75, -0.3, 0], [0.75, -0.3, 0], [-1.65, 0.1, 0], [1.65, 0.1, 0], [0, 0.7, 0]],
  arrow: [[-0.8, 0, 0], [0.8, 0, 0], [-1.6, -0.7, 0], [1.6, -0.7, 0], [0, 0.7, 0]],
  pairs: [[-0.7, -0.6, 1.2], [0.7, -0.6, -1.2], [-1.25, 0.35, 1.2], [1.25, 0.35, -1.2], [0, 0.8, 0]],
  row: [[-0.85, 0, 0], [0.85, 0, 0], [-1.7, 0, 0], [1.7, 0, 0], [0, 0.1, 0]],
  circle: [[-1.25, 0, 1.1], [1.25, 0, -1.1], [-0.75, -1.0, 0.45], [0.75, -1.0, -0.45], [0, 0.85, 0]],
  vee: [[-0.85, 0.15, 0.25], [0.85, 0.15, -0.25], [-1.6, 0.7, 0.45], [1.6, 0.7, -0.45], [0, -0.5, 0]],
  // The melam: all in one row, the cymbals at the two ends.
  melam: [[-0.8, 0, 0], [-1.6, 0, 0], [0, 0, 0], [0.8, 0, 0], [1.6, 0, 0]],
} as const satisfies Record<string, Slots>;
/** In the melam: who carries a chenda; the others play the elathalam. */
export const DRUMS = [true, false, true, true, false];

export interface Dance {
  /** Eight beats each. */
  readonly steps: readonly StepName[];
  readonly formation: keyof typeof FORMATIONS;
  /** How big he moves. */
  readonly amp: number;
  /** Beats to one bounce of the knees. */
  readonly bounce: number;
  /** How wide and how high the arms go. */
  readonly arms: readonly [number, number];
  /** Beats each of the five is ahead. */
  readonly late: readonly number[];
  /** The first run-up of the flip (a multiple of 8), then every 32 beats. */
  readonly flipAt: number | null;
  readonly melam?: boolean;
}

/** The six steps before anyone has asked. */
export const STREET: Dance = {
  steps: ["kneesUp", "lunge", "oneArm", "roll", "vDown", "clap"], formation: "arc", amp: 1, bounce: 1, arms: [1, 0],
  late: [0, 0.05, -0.04, 0.08, 0], flipAt: 24,
};
/** One dance for each song, by its file. */
export const DANCES: Readonly<Record<string, Dance>> = {
  "christmas-ratri.m4a": { steps: ["star", "kneesUp", "cradle", "oneArm"], formation: "arrow", amp: 1, bounce: 1, arms: [1, 0], late: [0, 0.04, -0.04, 0.06, 0], flipAt: 24 },
  "thullal.m4a": { steps: ["jump", "flick", "vDown", "jump", "kneesUp"], formation: "pairs", amp: 1.15, bounce: 0.5, arms: [0.9, 0.08], late: [0, 0.08, 0, 0.08, 0], flipAt: 40 },
  "pathukke.m4a": { steps: ["wave", "bow", "roll", "lunge"], formation: "row", amp: 0.75, bounce: 2, arms: [1.12, -0.06], late: [0.1, 0.3, -0.1, 0.45, 0], flipAt: 16 },
  "nakshatram.m4a": { steps: ["twist", "clap", "shimmy", "lunge"], formation: "circle", amp: 1.05, bounce: 1, arms: [0.85, 0], late: [0.06, -0.05, -0.06, 0.05, 0], flipAt: 56 },
  "aaghosham.m4a": { steps: ["punch", "windmill", "clap", "oneArm", "vDown"], formation: "vee", amp: 1.2, bounce: 1, arms: [1.15, 0.05], late: [0.05, 0.1, 0.12, 0.17, 0], flipAt: 32 },
};
/** Shinkari melam: two steps left and right, a half turn, over the drum and up, a circle and back. */
export const MELAM: Dance = {
  steps: ["march", "half", "swing", "ringOut", "ringBack"], formation: "melam", amp: 1, bounce: 1, arms: [1, 0],
  late: [0, 0.03, -0.02, 0.02, -0.03], flipAt: null, melam: true,
};

const { clamp, lerp, smoothstep } = MathUtils;
const smooth = (t: number, a: number, b: number) => smoothstep(t, a, b);
const frac = (t: number) => t - Math.floor(t);
const TAU = Math.PI * 2;

interface Body {
  /** Sideways, down, forward, in metres. */
  hip: Vector3;
  /** Forward lean, twist, sideways lean. */
  lean: number; twist: number; roll: number;
  /** Feet: added to the wide stance, y is the height off the ground. */
  feet: [Vector3, Vector3];
  stance: number;
  /** Wrists from the floor spot: left, right. */
  hands: [Vector3, Vector3];
  /** Which way each elbow points. */
  elbows: [Vector3, Vector3];
}

const body = (): Body => ({
  hip: new Vector3(), lean: 0, twist: 0, roll: 0, feet: [new Vector3(), new Vector3()], stance: 0.27,
  hands: [new Vector3(), new Vector3()], elbows: [new Vector3(), new Vector3()],
});

interface Place { turn: number; x: number; z: number }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const stepAt = (dance: Dance, n: number) => dance.steps[((n % dance.steps.length) + dance.steps.length) % dance.steps.length];
/** Where in its 32 beats the flip is, or -1 before the first. */
export const flipBeat = (dance: Dance, beat: number) => dance.flipAt === null || beat < dance.flipAt - 1 ? -1
  : (((beat - dance.flipAt + RUN) % FLIP_EVERY) + FLIP_EVERY) % FLIP_EVERY;

/** The melam's circle: each one's place on it, in the order of the row so that nobody crosses. */
const RING = [252, 324, 180, 108, 36].map((d) => d * Math.PI / 180);
function ring(t: number, index: number, out: Place) {
  // Five beats out to the circle, six beats one place further round it, five beats home.
  const onto = smooth(t, 0, 5) * (1 - smooth(t, 11, 16)), a = RING[index] + TAU / 5 * clamp((t - 5) / 6, 0, 1);
  const [right, fwd] = FORMATIONS.melam[index];
  out.x = (1.15 * Math.sin(a) - right) * onto;
  out.z = (1.15 * Math.cos(a) - 0.1 - fwd) * onto;
  out.turn = wrap(a + Math.PI / 2) * smooth(t, 0, 3) * (1 - smooth(t, 13, 16));
}

/** Which way he faces, and how far he has stepped from his place, as a function of the beat. */
function ground(beat: number, flip: boolean, dance: Dance, index: number, out: Place) {
  const inBlock = flipBeat(dance, beat);
  out.turn = 0;
  out.x = 0;
  out.z = 0;
  if (flip && inBlock >= RUN - 1) {
    out.z = inBlock < RUN + 2 ? -0.75 * smooth(inBlock, RUN - 0.2, RUN + 1.6)
      : inBlock < TAKEOFF ? -0.75 + 0.45 * smooth(inBlock, RUN + 2, TAKEOFF - 0.2)
      : -0.3 + 0.3 * smooth(inBlock, TAKEOFF, LAND);
    return out;
  }
  const step = stepAt(dance, Math.floor(beat / STEP_BEATS)), b = ((beat % STEP_BEATS) + STEP_BEATS) % STEP_BEATS;
  const there = Math.min(clamp(b / 4, 0, 1), clamp((8 - b) / 4, 0, 1));
  // Forearms rolling and the melam: half a turn and back. Clapping: once round.
  if (step === "roll" || step === "half") out.turn = Math.PI * there;
  else if (step === "clap") out.turn = TAU * clamp(b / 8, 0, 1);
  // Two steps to the left, two to the right.
  else if (step === "march") out.x = 0.25 * (clamp(b, 0, 2) - clamp(b - 4, 0, 2));
  else if (step === "ringOut") ring(b, index, out);
  else if (step === "ringBack") ring(b + STEP_BEATS, index, out);
  return out;
}

const was: Place = { turn: 0, x: 0, z: 0 }, will: Place = { turn: 0, x: 0, z: 0 };
/** One foot's place on the ground: it moves on every other beat and stands still in between. */
function footPlace(beat: number, foot: number, flip: boolean, dance: Dance, index: number, out: Place & { lift: number }) {
  const k = Math.floor(beat), mine = ((k % 2) + 2) % 2 === foot;
  ground(mine ? k - 1 : k, flip, dance, index, was);
  ground(mine ? k + 1 : k, flip, dance, index, will);
  // A full turn ends where it began.
  const change = wrap(will.turn - was.turn);
  const p = frac(beat), t = smooth(p, 0.15, 0.85);
  out.turn = was.turn + change * t;
  out.x = lerp(was.x, will.x, t);
  out.z = lerp(was.z, will.z, t);
  const moves = Math.abs(change) + Math.abs(will.x - was.x) + Math.abs(will.z - was.z) > 0.01;
  out.lift = mine && moves ? 0.09 * Math.sin(Math.PI * smooth(p, 0.05, 0.95)) : 0;
  return out;
}

type Set3 = (i: number, x: number, y: number, z: number) => void;
/** A step: the pose `b` beats into it. In `hand` and `elbow`, i is 0 for the left side and x counts outward. */
type Step = (b: number, amp: number, out: Body, hand: Set3, elbow: Set3, down: number, k: number, p: number) => void;

const STEPS = {
  kneesUp(b, amp, out, hand, elbow, down, k, p) {
    const { hip, feet } = out;
    // Knees up, left and right by turns, arms out.
    const up = k % 2, s = up ? -1 : 1, rise = Math.sin(Math.PI * p);
    feet[up].set(-s * 0.04 * rise, 0.38 * amp * rise, 0.16 * rise);
    hip.x = -s * 0.09 * rise; hip.y = 0.09 + 0.04 * down; out.roll = s * 0.08 * rise; out.stance = 0.23;
    for (let i = 0; i < 2; i++) {
      hand(i, 0.66, 1.22 + 0.13 * amp * Math.sin(Math.PI * b + i * Math.PI), 0.16);
      elbow(i, 0.4, -1, -0.5);
    }
  },
  lunge(b, amp, out, hand, elbow, down, k, p) {
    const { hip, feet } = out;
    // Long side step into a lunge, back, the other side.
    const four = b % 4, i = four < 2 ? 0 : 1, s = i ? -1 : 1, t = four % 2;
    const far = t < 1 ? smooth(t, 0.05, 0.6) : 1 - smooth(t, 1.4, 1.95);
    const lift = 0.1 * Math.sin(Math.PI * clamp(t < 1 ? (t - 0.05) / 0.55 : (t - 1.4) / 0.55, 0, 1));
    out.stance = 0.24;
    feet[i].set(s * 0.4 * far * amp, lift, 0);
    hip.x = s * 0.29 * far * amp; hip.y += 0.12 * far; out.lean = 0.2; out.roll = -s * 0.1 * far;
    hand(i, 0.24 + 0.5 * far, 1.15 + 0.2 * far, 0.18);
    hand(1 - i, 0.14 - 0.3 * far, 1.17, 0.34);
    elbow(i, 0.3, -1, -0.4); elbow(1 - i, 1, -0.6, -0.2);
  },
  oneArm(b, amp, out, hand, elbow, down, k, p) {
    const { hip, hands, elbows } = out;
    // One arm thrown up, the other hand on the hip, then changed.
    const up = Math.floor(b / 2) % 2, s = up ? -1 : 1, t = smooth(b % 2, 0, 0.45);
    hip.x = -s * 0.11 * t; out.roll = s * 0.13 * t; out.twist = -s * 0.2 * t; out.lean = 0.06;
    hand(up, lerp(0.25, 0.4, t), lerp(1.2, 1.98 + 0.07 * down, t), 0.1);
    elbow(up, 1, -0.2, -0.3);
    hands[1 - up].set(-s * 0.19 - s * 0.11 * t, 1.0 - hip.y, 0.03);
    elbows[1 - up].set(-s, 0.1, -0.5);
  },
  roll(b, amp, out, hand, elbow, down, k, p) {
    const { hip } = out;
    // Forearms rolling one round the other in front of the chest.
    out.lean = 0.2; out.stance = 0.25;
    for (let i = 0; i < 2; i++) {
      const a = TAU * b + i * Math.PI;
      hand(i, 0.06 + 0.04 * i, 1.32 - hip.y * 0.5 + 0.13 * amp * Math.sin(a), 0.36 + 0.11 * amp * Math.cos(a));
      elbow(i, 1, -0.45, 0);
    }
    out.twist = 0.12 * Math.sin(Math.PI * b);
  },
  vDown(b, amp, out, hand, elbow, down, k, p) {
    const { hip } = out;
    // Both arms up in a V, down to the knees, up.
    const t = smooth(b % 4, 1.6, 2.1) - smooth(b % 4, 3.6, 4);
    hip.y = lerp(0.09 + 0.05 * down, 0.3, t); hip.z = lerp(-0.02, -0.12, t); out.lean = lerp(0.02, 0.68, t); out.stance = 0.31;
    for (let i = 0; i < 2; i++) {
      hand(i, lerp(0.56, 0.27, t), lerp(1.95, 0.56, t), lerp(0.08, 0.36, t));
      elbow(i, 1, lerp(-0.2, 0.2, t), -0.5);
    }
  },
  clap(b, amp, out, hand, elbow, down, k, p) {
    const { hip } = out;
    // Clapping above the head, turning once.
    const open = Math.sin(Math.PI * p);
    out.lean = 0.02; out.stance = 0.22;
    for (let i = 0; i < 2; i++) {
      hand(i, 0.025 + 0.25 * open, 1.93 - 0.08 * open - hip.y * 0.3, 0.12);
      elbow(i, 1, 0, -0.2);
    }
    hip.x = 0.05 * Math.sin(Math.PI * b);
  },
  // Christmas ratri: pointing up to the star, one side then the other, a foot out to the same side.
  star(b, amp, out, hand, elbow, down) {
    const i = Math.floor(b / 2) % 2, s = i ? -1 : 1, t = smooth(b % 2, 0, 0.6), far = Math.sin(Math.PI * (b % 2) / 2);
    out.lean = 0.02; out.roll = -s * 0.12 * t; out.twist = s * 0.3 * t;
    out.feet[i].set(s * 0.22 * far * amp, 0.12 * far * amp, 0.12 * far);
    out.hip.x = -s * 0.07 * far;
    hand(i, 0.3 + 0.42 * t * amp, 1.25 + 0.72 * t, 0.16); elbow(i, 0.6, -0.4, -0.5);
    hand(1 - i, -0.12 - 0.12 * t, 1.55 + 0.25 * t + 0.04 * down, 0.2); elbow(1 - i, 0.8, -0.7, -0.2);
  },
  // Christmas ratri: rocking the child in both arms.
  cradle(b, amp, out, hand, elbow) {
    const s = Math.sin(Math.PI * b / 2);
    out.lean = 0.2; out.stance = 0.25; out.twist = 0.5 * s * amp; out.roll = 0.09 * s;
    out.hip.x = 0.12 * s * amp;
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1;
      hand(i, 0.07 + side * 0.26 * s, 1.08 + 0.1 * Math.abs(s) + 0.05 * i, 0.36);
      elbow(i, 1, -0.9, 0);
    }
  },
  // Thullal: jumping on every beat, the hands flung up.
  jump(b, amp, out, hand, elbow) {
    const j = Math.max(0, Math.sin(Math.PI * clamp((frac(b) - 0.25) / 0.6, 0, 1))), high = Math.floor(b) % 2;
    out.lean = 0.08; out.stance = 0.2;
    out.hip.y = 0.15 - 0.3 * j * amp;
    for (let i = 0; i < 2; i++) {
      out.feet[i].set(0, 0.2 * j * amp, -0.05 * j);
      hand(i, 0.34 + 0.2 * j, (i === high ? 1.5 : 1.25) + 0.5 * j, 0.2); elbow(i, 1, -0.5, -0.3);
    }
  },
  // Thullal: heels kicked out in front by turns, the arms pumping across.
  flick(b, amp, out, hand, elbow) {
    const k = Math.floor(b) % 2, kick = Math.sin(Math.PI * frac(b));
    out.lean = -0.04; out.stance = 0.17; out.twist = (k ? -0.3 : 0.3) * kick;
    out.feet[k].set(0, 0.24 * kick * amp, 0.42 * kick * amp);
    for (let i = 0; i < 2; i++) {
      const out1 = i === k ? 0 : kick;
      hand(i, 0.16 + 0.1 * out1, 1.12 + 0.25 * out1, 0.12 + 0.42 * out1); elbow(i, 0.5, -1, -0.6);
    }
  },
  // Pathukke: both arms high, swaying slowly like a lamp flame.
  wave(b, amp, out, hand, elbow) {
    const s = Math.sin(Math.PI * b / 2);
    out.lean = 0; out.stance = 0.3; out.roll = 0.16 * s;
    out.hip.x = 0.17 * s * amp; out.hip.y -= 0.03;
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1;
      hand(i, 0.3 + side * 0.34 * s, 1.95 - 0.08 * s * s, 0.1); elbow(i, 1, -0.3, -0.3);
    }
  },
  // Pathukke: hands together, a long bow, up, the arms opened wide.
  bow(b, amp, out, hand, elbow) {
    const low = smooth(b, 0.5, 2) - smooth(b, 3, 4.5), wide = smooth(b, 4.5, 6) - smooth(b, 7, 8);
    out.lean = 0.05 + 0.55 * low * amp - 0.08 * wide; out.stance = 0.2;
    out.hip.y += 0.06 * low; out.hip.z = -0.02 - 0.08 * low;
    for (let i = 0; i < 2; i++) {
      hand(i, lerp(0.03, 0.66, wide), lerp(1.3 - 0.28 * low, 1.55, wide), lerp(0.3 + 0.1 * low, 0.1, wide));
      elbow(i, 1, -0.7, -0.3);
    }
  },
  // Nakshatram: the twist, hips one way and arms the other.
  twist(b, amp, out, hand, elbow) {
    const s = Math.cos(Math.PI * b);
    out.lean = 0.1; out.stance = 0.22; out.twist = 0.6 * s * amp; out.roll = 0.05 * s;
    out.hip.x = -0.07 * s; out.hip.y += 0.05;
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1;
      hand(i, 0.34 - side * 0.2 * s, 1.22 + side * 0.06 * s, 0.26 + side * 0.14 * s); elbow(i, 1, -0.8, -0.2);
    }
  },
  // Nakshatram: hands on the hips, shoulders shaking, a toe tapped out in front.
  shimmy(b, amp, out, _hand, _elbow, _down, k, p) {
    const i = Math.floor(k / 2) % 2, tap = Math.sin(Math.PI * p);
    out.lean = 0.02 + 0.14 * Math.sin(Math.PI * b / 4); out.stance = 0.2;
    out.twist = 0.22 * Math.sin(TAU * b * 2) * amp;
    out.feet[i].set(0, 0.1 * tap * amp, 0.28 * tap);
    for (let j = 0; j < 2; j++) {
      out.hands[j].set((j ? -1 : 1) * 0.2, 1.0 - out.hip.y, 0.03);
      out.elbows[j].set(j ? -1 : 1, 0.1, -0.5);
    }
  },
  // Aaghosham: punching up and forward by turns, the other knee coming up.
  punch(b, amp, out, hand, elbow, down, k, p) {
    const i = k % 2, go = Math.sin(Math.PI * p);
    out.lean = 0.16; out.stance = 0.24; out.twist = (i ? 0.35 : -0.35) * go;
    out.feet[1 - i].set(0, 0.26 * go * amp, 0.12 * go);
    hand(i, 0.2, 1.3 + 0.6 * go * amp, 0.2 + 0.32 * go); elbow(i, 0.5, -1, -0.3);
    hand(1 - i, 0.24, 1.12 + 0.04 * down, 0.06); elbow(1 - i, 0.5, -0.6, -1);
  },
  // Aaghosham: both arms round in great circles.
  windmill(b, amp, out, hand, elbow) {
    out.lean = 0.08; out.stance = 0.33;
    out.hip.x = 0.14 * Math.sin(Math.PI * b / 2) * amp; out.roll = 0.14 * Math.sin(Math.PI * b / 2);
    for (let i = 0; i < 2; i++) {
      const a = Math.PI * b + i * Math.PI;
      hand(i, 0.28 + 0.36 * Math.abs(Math.sin(a)), 1.45 - 0.55 * amp * Math.cos(a) - out.hip.y * 0.3, 0.22); elbow(i, 1, -0.4, -0.4);
    }
  },
  // The melam, knees soft, leaning into the drum. The sticks and cymbals are worked out apart.
  march(b, _amp, out) {
    out.lean = 0.14; out.stance = 0.2; out.roll = 0.05 * Math.sin(Math.PI * b / 2);
  },
  half(_b, _amp, out) {
    out.lean = 0.2; out.stance = 0.22;
  },
  // Down over the drum, up, and the drum swung out to the side on the strong beat.
  swing(b, amp, out) {
    const over = smooth(b, 0, 1.6) - smooth(b, 2.4, 3.8);
    const side = smooth(b, 3.8, 4) * (1 - smooth(b, 5.3, 6)) - smooth(b, 5.8, 6) * (1 - smooth(b, 7.3, 8));
    out.lean = 0.08 + 0.45 * over; out.stance = 0.25;
    out.hip.y += 0.09 * over;
    out.twist = 0.55 * side * amp; out.roll = 0.1 * side; out.hip.x = 0.14 * side;
  },
  ringOut(_b, _amp, out) {
    out.lean = 0.12; out.stance = 0.18;
  },
  ringBack(_b, _amp, out) {
    out.lean = 0.12; out.stance = 0.18;
  },
} satisfies Record<string, Step>;
export type StepName = keyof typeof STEPS;

/** The pose of a step, `b` beats into it. */
function stepPose(name: StepName, b: number, dance: Dance, amp: number, out: Body) {
  const { hip, feet, hands, elbows } = out;
  const down = 0.5 + 0.5 * Math.cos(TAU * b / dance.bounce);
  hip.set(0, 0.11 + 0.065 * amp * down, -0.02);
  out.lean = 0.14; out.twist = 0; out.roll = 0; out.stance = 0.29;
  for (let i = 0; i < 2; i++) {
    feet[i].set(0, 0, 0);
    hands[i].set((i ? -1 : 1) * 0.3, 1.1, 0.2);
    elbows[i].set(i ? -1 : 1, -0.6, -0.4);
  }
  const hand: Set3 = (i, x, y, z) => hands[i].set((i ? -1 : 1) * x, y, z);
  const elbow: Set3 = (i, x, y, z) => elbows[i].set((i ? -1 : 1) * x, y, z);
  (STEPS[name] as Step)(b, amp, out, hand, elbow, down, Math.floor(b), frac(b));
  // The song's own way with the arms.
  for (let i = 0; i < 2; i++) {
    hands[i].x *= dance.arms[0];
    if (hands[i].y > 1.2) hands[i].y += dance.arms[1];
  }
  return out;
}

const v = new Vector3();

/** `into` beats after a change: from the pose before into the new one. */
function blend(from: Body, to: Body, into: number) {
  const t = smooth(into, 0, 0.6);
  to.hip.lerpVectors(from.hip, to.hip, t);
  to.lean = lerp(from.lean, to.lean, t); to.twist = lerp(from.twist, to.twist, t);
  to.roll = lerp(from.roll, to.roll, t);
  // The feet change their places by a little hop of each, not by sliding.
  const moves = Math.abs(from.stance - to.stance) > 0.005 || from.feet.some((f, i) => Math.hypot(f.x - to.feet[i].x, f.z - to.feet[i].z) > 0.01);
  const hop = moves ? Math.sin(Math.PI * smooth(into, 0, 0.6)) : 0;
  to.stance = lerp(from.stance, to.stance, smooth(into, 0.05, 0.55));
  for (let i = 0; i < 2; i++) {
    to.hands[i].lerpVectors(from.hands[i], to.hands[i], t);
    to.elbows[i].lerpVectors(from.elbows[i], to.elbows[i], t);
    to.feet[i].lerpVectors(from.feet[i], to.feet[i], smooth(into, 0.05, 0.55));
    to.feet[i].y += 0.05 * hop;
  }
}
/** The one in front: run-up, over, landing with bent knees and both arms up. `t` is the beat in the block of 32. */
function flipPose(t: number, out: Body) {
  const { hip, feet, hands, elbows } = out;
  const p = clamp((t - TAKEOFF) / (LAND - TAKEOFF), 0, 1), air = t >= TAKEOFF && t < LAND;
  const run = smooth(t, RUN, RUN + 0.4) * (1 - smooth(t, TAKEOFF - 1, TAKEOFF - 0.6));
  const crouch = smooth(t, TAKEOFF - 0.9, TAKEOFF - 0.35) * (1 - smooth(t, TAKEOFF - 0.2, TAKEOFF + 0.05));
  const landed = smooth(t, LAND - 0.15, LAND) * (1 - smooth(t, LAND + 0.3, LAND + 1.1));
  const tuck = air ? Math.sin(Math.PI * p) : 0;
  hip.set(0, 0.07 + 0.3 * crouch + 0.34 * landed + 0.05 * run * Math.abs(Math.sin(Math.PI * t)), 0);
  out.lean = 0.12 + 0.2 * run + 0.55 * crouch + 0.3 * landed + 0.7 * tuck;
  out.twist = 0; out.roll = 0; out.stance = 0.17;
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1;
    feet[i].set(0, 0.55 * tuck, 0.2 * tuck);
    // Arms: pumping on the run, swung back for the jump, round the knees in the air, up after landing.
    const swing = Math.sin(Math.PI * t + i * Math.PI);
    hands[i].set(s * 0.3, 1.05 + 0.1 * swing * run, 0.1 + 0.3 * swing * run);
    hands[i].lerp(v.set(s * 0.3, 0.8, -0.42), crouch);
    if (air) hands[i].lerp(v.set(s * 0.22, 0.85, 0.42), tuck);
    hands[i].lerp(v.set(s * 0.45, 2.0, 0.1), smooth(t, LAND - 0.1, LAND + 0.25));
    elbows[i].set(s, -0.4, -0.6);
  }
  return out;
}

const NAMES = ["Pelvis", "Spine", "Spine1", "Spine2", "Neck",
  "L_Clavicle", "R_Clavicle", "L_UpperArm", "R_UpperArm", "L_Forearm", "R_Forearm", "L_Hand", "R_Hand",
  "L_Thigh", "R_Thigh", "L_Calf", "R_Calf", "L_Foot", "R_Foot"] as const;

export function createDancer(root: Object3D, bones: readonly Bone[], inverses: readonly Matrix4[], role: Role, sole: number, index: number) {
  const scale = root.scale.y;
  const find = (name: string) => bones.findIndex((b) => b.name === "Bip01_" + name);
  const driven = NAMES.map((n) => find(n)).filter((i) => i >= 0);
  const bone = (name: string) => bones[find(name)];
  // Each bone as it was when the body was made: standing straight, hands and feet flat.
  const bindWorld = bones.map((_, i) => new Matrix4().copy(inverses[i]).invert());
  const bindTurn = bindWorld.map((m) => new Quaternion().setFromRotationMatrix(m));
  const bindAt = bindWorld.map((m) => new Vector3().setFromMatrixPosition(m));
  const bindLocal = bones.map((b, i) => {
    const parent = bones.indexOf(b.parent as Bone);
    return parent < 0 ? b.quaternion.clone() : bindTurn[parent].clone().invert().multiply(bindTurn[i]);
  });
  const metres = (name: string) => bindAt[find(name)].clone().multiplyScalar(scale).setY(bindAt[find(name)].y * scale - sole);
  const sides = ["L", "R"] as const;
  const ankle = metres("L_Foot").y;
  const hipsAt = metres("Pelvis");
  const size = clamp(hipsAt.y / 0.98, 0.85, 1.1);
  // Which side of the body is the left one in the root's own numbers.
  const leftX = Math.sign(metres("L_Foot").x) || 1;
  const hips = bone("Pelvis"), thighs = sides.map((s) => bone(s + "_Thigh")), feet = sides.map((s) => bone(s + "_Foot"));
  const uppers = sides.map((s) => bone(s + "_UpperArm")), hands = sides.map((s) => bone(s + "_Hand"));
  // Everybody a little different in time and size.
  const own = [0.95, 0.85, 1.1, 1.0, 1.08][index % 5];

  const clean = driven.map(() => new Quaternion()), cleanHips = new Vector3();
  let held = false;
  const pose = body(), other = body();
  const place = [{ turn: 0, x: 0, z: 0, lift: 0 }, { turn: 0, x: 0, z: 0, lift: 0 }];
  const q = new Quaternion(), r = new Quaternion(), yawQ = new Quaternion(), face = new Quaternion(), kept = new Quaternion();
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), axis = new Vector3(), target = new Vector3(), pole = new Vector3();
  const e = new Euler();
  const spineAt = bindAt[find("Spine1")];
  /** What the drummer's sticks hit, in the numbers of the upper back bone: it goes where his back goes. */
  const drumLocal = new Vector3();
  const drum = (side: number, stroke: number) => drumLocal.set(
    spineAt.x + side * leftX * (0.19 + 0.06 * stroke), spineAt.y - 0.06 + 0.07 * stroke, spineAt.z + 0.17,
  ).applyMatrix4(inverses[find("Spine1")]);
  const pelvisAt = bindAt[find("Pelvis")];
  /** Where the wrist is over the chenda, in the numbers of the hips, which carry it. */
  const chenda = (side: number, raise: number) => drumLocal.set(
    pelvisAt.x + side * leftX * (0.1 + 0.07 * raise), pelvisAt.y + CHENDA.up + 0.09 + 0.3 * raise, pelvisAt.z + CHENDA.ahead - 0.22 - 0.04 * raise,
  ).applyMatrix4(inverses[find("Pelvis")]);

  /** For the check: how far a standing foot moved from where it was put down, and how far off the ground it was. */
  let slip = 0, sink = 0, slipAt = 0;
  // He turns in a step only if he was dancing fully when it began: a turn that fades in would drag the feet.
  let stepNo = -1, turns = false;
  // The check measures each dance by itself, and only while its beats run on.
  let measured: Dance | null = null, last = 0;
  const anchor = [new Vector3(), new Vector3()], stood = [false, false];

  function turnBone(boneNow: Bone, x: number, y: number, z: number, angle: number) {
    // About an axis of the whole body, whatever way the bone itself lies.
    axis.set(x, y, z).applyQuaternion(face).applyQuaternion(boneNow.parent!.getWorldQuaternion(q).invert());
    boneNow.quaternion.premultiply(r.setFromAxisAngle(axis, angle));
  }
  /** Points a two-bone limb so that its middle joint goes toward `toward`, then puts its end on `goal`. */
  function reach(upper: Bone, end: Bone, goal: Vector3, toward: Vector3) {
    const lower = end.parent as Bone;
    upper.getWorldPosition(a);
    lower.getWorldPosition(b);
    b.sub(a).normalize();
    c.copy(goal).sub(a).normalize().addScaledVector(toward, 0.8).normalize();
    upper.parent!.getWorldQuaternion(q).invert();
    b.applyQuaternion(q); c.applyQuaternion(q);
    upper.quaternion.premultiply(r.setFromUnitVectors(b, c));
    // A limb held quite straight has no bend to keep: give it one.
    lower.getWorldPosition(b);
    end.getWorldPosition(c);
    c.sub(b).normalize();
    b.sub(a).normalize();
    if (c.dot(b) > 0.995) {
      axis.copy(toward).negate().addScaledVector(b, toward.dot(b)).normalize();
      c.copy(b).lerp(axis, 0.12).normalize();
      lower.parent!.getWorldQuaternion(q).invert();
      b.applyQuaternion(q); c.applyQuaternion(q);
      lower.quaternion.premultiply(r.setFromUnitVectors(b, c));
    }
    solveLimb(end, goal, 1);
  }
  /** Gives a hand or foot the turn it had when the body was made, turned by `turn`: flat feet, things held upright. */
  function level(boneNow: Bone, turn: Quaternion) {
    const i = bones.indexOf(boneNow);
    boneNow.quaternion.copy(boneNow.parent!.getWorldQuaternion(q).invert()).multiply(turn).multiply(bindTurn[i]);
  }

  return {
    slip: () => slip,
    slipAt: () => slipAt,
    sink: () => sink,
    /** Before the walking pose is worked out again: undo the dance, the mixer leaves still bones alone. */
    restore() {
      if (!held) return;
      held = false;
      driven.forEach((i, n) => bones[i].quaternion.copy(clean[n]));
      hips.position.copy(cleanHips);
    },
    /**
     * After the walking pose. The root is already where the man stands, turned `yaw`; a flip and a run-up move it on from there.
     * `floor` is the height of the pavement under him.
     */
    apply(moment: Moment, yaw: number, floor: number) {
      const { weight, reduced, flip, dance, end } = moment;
      const amp = own * dance.amp, drums = dance.melam && DRUMS[index], cymbals = dance.melam && !DRUMS[index];
      if (weight <= 0.001) { stood[0] = stood[1] = false; return; }
      held = true;
      driven.forEach((i, n) => clean[n].copy(bones[i].quaternion));
      cleanHips.copy(hips.position);
      const beat = moment.beat + (reduced ? 0 : dance.late[index]);
      if (dance !== measured) { measured = dance; slip = sink = 0; stood[0] = stood[1] = false; }
      else if (Math.abs(beat - last) > 0.5) stood[0] = stood[1] = false;
      last = beat;
      const inBlock = flipBeat(dance, beat);
      const flying = flip && !reduced && inBlock >= RUN;
      const n = Math.floor(beat / STEP_BEATS), into = ((beat % STEP_BEATS) + STEP_BEATS) % STEP_BEATS;

      if (reduced) {
        stepPose("roll", 0, STREET, 0, pose);
        pose.hip.set(0, 0.015 + 0.035 * (0.5 + 0.5 * Math.cos(TAU * beat / dance.bounce)), 0);
        pose.lean = 0;
      } else if (flying) {
        flipPose(inBlock, pose);
        if (inBlock < RUN + 0.6) {
          stepPose(stepAt(dance, n - 1), STEP_BEATS + inBlock - RUN, dance, amp, other);
          blend(other, pose, inBlock - RUN);
        }
      } else {
        stepPose(stepAt(dance, n), into, dance, amp, pose);
        // Half a beat from the last step, or from the landing, into the next: no jump.
        if (into < 0.6 && beat > 1) {
          if (flip && inBlock >= 0 && inBlock < 1) flipPose(FLIP_EVERY + into, other);
          else stepPose(stepAt(dance, n - 1), STEP_BEATS + into, dance, amp, other);
          blend(other, pose, into);
        }
      }
      if (end > 0) {
        // The last pose: down on the strong beat, one arm to the sky, the other out.
        pose.hip.lerp(v.set(0, 0.24, -0.02), end);
        pose.lean = lerp(pose.lean, 0.06, end); pose.twist *= 1 - end; pose.roll *= 1 - end;
        pose.stance = lerp(pose.stance, 0.34, end);
        for (let i = 0; i < 2; i++) {
          pose.feet[i].multiplyScalar(1 - end);
          const high = i === index % 2;
          pose.hands[i].lerp(v.set((i ? -1 : 1) * (high ? 0.36 : 0.72), high ? 2.02 : 1.2, 0.14), end);
          pose.elbows[i].lerp(v.set(i ? -1 : 1, -0.4, -0.4), end);
        }
      }
      if (moment.cheer > 0 && role !== "drummer" && !dance.melam) {
        for (let i = 0; i < 2; i++) {
          if (role === "lantern" && i === 1) continue;
          pose.hands[i].lerp(v.set((i ? -1 : 1) * 0.42, 1.98 + 0.08 * Math.cos(TAU * beat), 0.1), moment.cheer);
        }
      }

      for (let i = 0; i < 2; i++) {
        if (reduced || end >= 1) { place[i].turn = 0; place[i].x = 0; place[i].z = 0; place[i].lift = 0; }
        else footPlace(beat, i, flip, dance, index, place[i]);
      }
      if (n !== stepNo) { stepNo = n; turns = weight >= 1; }
      if (!turns) for (const p of place) p.turn = p.x = p.z = 0;
      const t0 = place[0].turn;
      const t1 = t0 + Math.atan2(Math.sin(place[1].turn - t0), Math.cos(place[1].turn - t0));
      const turn = (t0 + t1) / 2, ahead = (place[0].z + place[1].z) / 2, aside = (place[0].x + place[1].x) / 2;

      // Over once, round the middle of the body.
      const p = clamp((inBlock - TAKEOFF) / (LAND - TAKEOFF), 0, 1);
      const inAir = flying && inBlock >= TAKEOFF && inBlock < LAND;
      const over = inAir ? TAU * lerp(p, smooth(p, 0, 1), 0.35) : 0;
      const jump = inAir ? 2.3 * p * (1 - p) : 0;
      const standing = yaw + turn;
      face.setFromEuler(e.set(0, standing, 0));
      const forwardX = Math.sin(yaw), forwardZ = Math.cos(yaw);
      const baseX = root.position.x, baseZ = root.position.z;
      const spotX = baseX + (forwardX * ahead + forwardZ * aside) * weight, spotZ = baseZ + (forwardZ * ahead - forwardX * aside) * weight;
      const middle = 0.92 * size;
      root.quaternion.setFromEuler(e.set(over, standing, 0, "YXZ"));
      a.set(0, -(middle + sole), 0).applyQuaternion(root.quaternion);
      root.position.set(spotX + a.x, floor + middle + jump + a.y, spotZ + a.z);
      root.updateMatrixWorld(true);
      face.copy(root.quaternion);

      // The whole body from the straight stand, then bent.
      for (const i of driven) bones[i].quaternion.slerp(bindLocal[i], weight);
      const world = (x: number, y: number, z: number, into: Vector3) => into.set(x * leftX / scale, (y + sole) / scale, z / scale).applyMatrix4(root.matrixWorld);
      hips.updateWorldMatrix(true, false);
      hips.getWorldPosition(c);
      world(hipsAt.x * leftX + pose.hip.x * size, hipsAt.y - pose.hip.y * size, hipsAt.z + pose.hip.z, target);
      c.lerp(target, weight);
      hips.position.copy(hips.parent!.worldToLocal(c));
      const spine = bone("Spine"), chest = bone("Spine1"), neck = bone("Neck");
      turnBone(hips, 0, 0, 1, -pose.roll * leftX * 0.6 * weight);
      turnBone(hips, 0, 1, 0, pose.twist * 0.4 * weight);
      turnBone(hips, 1, 0, 0, pose.lean * 0.35 * weight);
      turnBone(spine, 1, 0, 0, pose.lean * 0.4 * weight);
      turnBone(chest, 1, 0, 0, pose.lean * 0.3 * weight);
      turnBone(chest, 0, 1, 0, pose.twist * weight);
      turnBone(chest, 0, 0, 1, pose.roll * leftX * 1.1 * weight);
      turnBone(neck, 1, 0, 0, (-pose.lean * 0.5 + (inAir ? 0 : 0.09 * Math.cos(TAU * beat))) * weight);

      // Feet: a wide stand, knees out over the toes. In the numbers of `pose`, +x is the left side.
      for (let i = 0; i < 2; i++) {
        const s = i ? -1 : 1, f = pose.feet[i], fp = place[i];
        const stance = reduced ? 0.14 : pose.stance;
        // Each foot keeps the turn and the place it last landed with.
        const faces = yaw + (i ? t1 : t0);
        const x = (s * stance * size + f.x) * leftX, z = f.z + 0.02;
        const fx = baseX + (forwardX * fp.z + forwardZ * fp.x) * weight + Math.cos(faces) * x + Math.sin(faces) * z;
        const fz = baseZ + (forwardZ * fp.z - forwardX * fp.x) * weight - Math.sin(faces) * x + Math.cos(faces) * z;
        // Into the stand one foot after the other, each through the air.
        const stepIn = smooth(weight, i ? 0.45 : 0, i ? 1 : 0.55);
        const lift = f.y + fp.lift + 0.07 * Math.sin(Math.PI * stepIn);
        feet[i].updateWorldMatrix(true, false);
        feet[i].getWorldPosition(c);
        target.set(fx, floor + ankle + lift, fz);
        if (inAir) world(s * stance * size + f.x, ankle + f.y, f.z, target);
        else target.lerpVectors(c.setY(floor + ankle + lift), target, stepIn);
        yawQ.setFromEuler(e.set(inAir ? over : 0, faces + s * leftX * 0.28 * stepIn, 0, "YXZ"));
        pole.set(s * leftX * 0.45, 0, 1).applyQuaternion(face).normalize();
        reach(thighs[i], feet[i], target, pole);
        level(feet[i], yawQ);
        const still = !inAir && stepIn >= 1 && lift < 0.002;
        if (still) {
          feet[i].updateWorldMatrix(false, false);
          feet[i].getWorldPosition(c);
          sink = Math.max(sink, Math.abs(c.y - floor - ankle));
          // Against the same spot as long as it has not been lifted.
          if (stood[i]) {
            const moved = Math.hypot(c.x - anchor[i].x, c.z - anchor[i].z);
            if (moved > slip) { slip = moved; slipAt = beat; }
          }
          else anchor[i].copy(c);
        }
        stood[i] = still;
      }

      // Hands.
      for (let i = 0; i < 2; i++) {
        const s = i ? -1 : 1, h = pose.hands[i];
        hands[i].updateWorldMatrix(true, false);
        hands[i].getWorldPosition(c);
        world(h.x * size, h.y * size, h.z, target);
        pole.set(pose.elbows[i].x * leftX, pose.elbows[i].y, pose.elbows[i].z).normalize().applyQuaternion(face);
        const lantern = role === "lantern" && i === 1 && !dance.melam;
        // Two strokes a beat, one hand after the other; every fourth beat the stick goes up high.
        const hit = beat - i * 0.5;
        const big = ((Math.floor(hit) + 1) % 4 + 4) % 4 === 0 ? 1 : 0.4;
        const raise = end > 0 ? lerp(0.3, 1.6, end) : reduced ? 0.2 : Math.sin(Math.PI * frac(hit)) * big;
        if (drums) {
          hips.updateWorldMatrix(true, false);
          hips.localToWorld(target.copy(chenda(s, raise)));
          pole.set(s * leftX, -0.6, -0.4).normalize().applyQuaternion(face);
        } else if (cymbals) {
          // Closed on the beat, opened wide between.
          const open = reduced ? 0.5 : end > 0 ? 1 - end : Math.sin(Math.PI * frac(beat)) ** 2;
          world(s * (0.035 + 0.17 * open), (1.28 + 0.7 * end - pose.hip.y * 0.6) * size, 0.34 + pose.lean * 0.15, target);
          pole.set(s * leftX, -0.8, -0.2).normalize().applyQuaternion(face);
        } else if (role === "drummer") {
          const stroke = reduced ? 0.3 : Math.max(0, Math.sin(TAU * beat * (i ? 1 : 2) + i * Math.PI));
          chest.updateWorldMatrix(true, false);
          chest.localToWorld(target.copy(drum(s, stroke)));
          pole.set(s * leftX, -0.6, -0.4).normalize().applyQuaternion(face);
        } else if (lantern) {
          const sway = reduced ? 0 : Math.sin(Math.PI * beat);
          world(-(0.36 + 0.05 * sway), (1.06 + 0.1 * (0.5 + 0.5 * Math.cos(TAU * beat)) + 0.45 * moment.cheer) * size - pose.hip.y * 0.5, 0.3 - pose.hip.y * 0.3, target);
          pole.set(-leftX, -1, -0.3).normalize().applyQuaternion(face);
        }
        // reach() works with c itself: the goal goes in target.
        target.lerpVectors(c, target, weight);
        reach(uppers[i], hands[i], target, pole);
        if (lantern || drums || cymbals) {
          // Fingers forward: the pole stands upright, the stick points down at the drum head, the cymbals face each other.
          const pitch = lantern ? 0.08 : drums ? 0.55 - 1.25 * Math.min(1, raise) : 0;
          const rock = lantern && !reduced ? 0.14 * Math.sin(Math.PI * beat) : 0;
          yawQ.copy(face).multiply(r.setFromEuler(e.set(pitch, -s * leftX * 1.57, rock, "YXZ")));
          kept.copy(hands[i].quaternion);
          level(hands[i], yawQ);
          hands[i].quaternion.slerp(kept, 1 - weight);
        } else if (i === 1 && role !== "drummer") {
          // The bell is shaken from the wrist.
          hands[i].quaternion.multiply(r.setFromEuler(e.set(0, 0, reduced ? 0 : 0.45 * Math.sin(TAU * beat * 2) * weight)));
        }
      }
    },
  };
}
export type Dancer = ReturnType<typeof createDancer>;
