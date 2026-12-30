import { Color, type Scene } from "three/webgpu";
import { renderGroup, uniform } from "three/tsl";
import type { Params } from "./types.ts";

// deno-lint-ignore no-explicit-any
type Node = any;

export const DAY_MS = 48 * 60 * 1000;

export type ClockMode = "auto" | "morning" | "afternoon" | "dusk" | "night";

export interface Atmosphere {
  sunColor: Color;
  sunPower: number;
  skyPower: number;
  fillPower: number;
  fillColor: Color;
  bounceColor: Color;
  bouncePower: number;
  hazeFar: Color;
  hazeSun: Color;
  haze: number;
  exposure: number;
}

export interface TownClock {
  hour: number;
  night: number;
  dusk: number;
  daylight: number;
  sunElev: number;
  frozen: boolean;
  mode: ClockMode;
  format(): string;
  setHour(h: number): void;
  setMode(m: ClockMode): void;
  update(dt: number, serverMs: number | null): void;
  atmosphere(): Atmosphere;
}

interface Keyframe {
  hour: number;
  sunColor: Color;
  sunPower: number;
  skyPower: number;
  fillPower: number;
  fillColor: Color;
  bounceColor: Color;
  bouncePower: number;
  hazeFar: Color;
  hazeSun: Color;
  haze: number;
  exposure: number;
}

function key(
  hour: number,
  sunColor: string,
  sunPower: number,
  skyPower: number,
  fillPower: number,
  fillColor: string,
  bounceColor: string,
  bouncePower: number,
  hazeFar: string,
  hazeSun: string,
  haze: number,
  exposure: number,
): Keyframe {
  return {
    hour,
    sunColor: new Color(sunColor),
    sunPower,
    skyPower,
    fillPower,
    fillColor: new Color(fillColor),
    bounceColor: new Color(bounceColor),
    bouncePower,
    hazeFar: new Color(hazeFar),
    hazeSun: new Color(hazeSun),
    haze,
    exposure,
  };
}

// 6-keyframe Kannur 24-hour curve: 06:00 dawn, 09:00 morning, 13:00 noon, 15:30 afternoon, 18:15 dusk, 19:15..05:15 night.
const NIGHT_SPEC = ["#9ab8ea", 0.42, 0.085, 0.22, "#1d3154", "#281e15", 0.28, "#0b1324", "#16243d", 0.0014, 1.24] as const;

const KEYFRAMES: Keyframe[] = [
  key(5.25, ...NIGHT_SPEC),
  key(6.0, "#ffd1a3", 1.5, 0.32, 0.38, "#89a4c8", "#6e5c4a", 0.24, "#7c8b9e", "#d6b290", 0.0016, 1.18),
  key(9.0, "#ffecd2", 4.4, 0.58, 0.52, "#b2cce8", "#9e886c", 0.26, "#b0c4d6", "#ebd9be", 0.0013, 1.05),
  key(13.0, "#fff3e0", 5.6, 0.68, 0.56, "#b8d2f0", "#ad9472", 0.28, "#b6cadc", "#f2e4cc", 0.0011, 1.0),
  key(15.5, "#ffe2b8", 5.2, 0.62, 0.5, "#a9c4e8", "#a58a68", 0.26, "#a9bfd2", "#f0dcb8", 0.0012, 1.05),
  key(18.25, "#ffb878", 2.05, 0.34, 0.42, "#8b8ea8", "#7d6854", 0.28, "#6e7482", "#c99870", 0.0014, 1.25),
  key(19.25, ...NIGHT_SPEC),
];

const MODE_HOURS: Record<Exclude<ClockMode, "auto">, number> = {
  morning: 9.0,
  afternoon: 15.5,
  dusk: 18.25,
  night: 21.0,
};

const smoothstep = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const wrapHour = (h: number) => ((h % 24) + 24) % 24;

let nightUniform: Node | null = null;
export function clockNightUniform(): Node {
  return (nightUniform ??= uniform(0).setGroup(renderGroup));
}

const sceneClocks = new WeakMap<Scene, TownClock>();

export function bindClock(scene: Scene, clock: TownClock): void {
  sceneClocks.set(scene, clock);
}

export function getClock(scene: Scene): TownClock | null {
  return sceneClocks.get(scene) ?? null;
}

export function createClock(params: Params, query: URLSearchParams): TownClock {
  let startHour = 15.5;
  let frozen = Boolean(params.cam) || query.get("clock") === "0";

  if (query.has("hour")) {
    const parsed = Number(query.get("hour"));
    if (Number.isFinite(parsed)) startHour = wrapHour(parsed);
    if (query.get("run") !== "1") frozen = true;
  } else if (params.time === "evening") {
    startHour = 19.25;
  } else if (params.time === "overcast") {
    startHour = 13.5;
  } else {
    startHour = 15.5;
  }

  const atmo: Atmosphere = {
    sunColor: new Color(),
    sunPower: 5.2,
    skyPower: 0.62,
    fillPower: 0.5,
    fillColor: new Color(),
    bounceColor: new Color(),
    bouncePower: 0.26,
    hazeFar: new Color(),
    hazeSun: new Color(),
    haze: 0.0012,
    exposure: 1.05,
  };

  const clock: TownClock = {
    hour: startHour,
    night: 0,
    dusk: 0,
    daylight: 1,
    sunElev: 33,
    frozen,
    mode: "auto",
    format() {
      const totalMin = Math.floor(wrapHour(clock.hour) * 60);
      const h24 = Math.floor(totalMin / 60) % 24;
      const min = totalMin % 60;
      const ampm = h24 >= 12 ? "PM" : "AM";
      const h12 = h24 % 12 || 12;
      return `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
    },
    setHour(h: number) {
      clock.hour = wrapHour(h);
      syncDerived();
    },
    setMode(m: ClockMode) {
      clock.mode = m;
      if (m !== "auto") {
        clock.hour = MODE_HOURS[m];
      }
      syncDerived();
    },
    update(dt: number, serverMs: number | null) {
      if (clock.mode !== "auto") {
        clock.hour = MODE_HOURS[clock.mode];
      } else if (!clock.frozen) {
        if (serverMs !== null) {
          clock.hour = wrapHour(((((serverMs % DAY_MS) + DAY_MS) % DAY_MS) / DAY_MS) * 24);
        } else {
          clock.hour = wrapHour(clock.hour + (dt * 24) / (DAY_MS / 1000));
        }
      }
      syncDerived();
    },
    atmosphere() {
      const h = wrapHour(clock.hour);
      let a = KEYFRAMES[KEYFRAMES.length - 1];
      let b = KEYFRAMES[0];
      let t = 0;

      if (h >= KEYFRAMES[KEYFRAMES.length - 1].hour || h < KEYFRAMES[0].hour) {
        // 19:15..05:15 night hold
        a = KEYFRAMES[KEYFRAMES.length - 1];
        b = KEYFRAMES[0];
        t = 0;
      } else {
        for (let i = 0; i < KEYFRAMES.length - 1; i++) {
          if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
            a = KEYFRAMES[i];
            b = KEYFRAMES[i + 1];
            const span = b.hour - a.hour;
            t = span > 0 ? smoothstep((h - a.hour) / span) : 0;
            break;
          }
        }
      }

      atmo.sunColor.copy(a.sunColor).lerp(b.sunColor, t);
      atmo.sunPower = lerp(a.sunPower, b.sunPower, t);
      atmo.skyPower = lerp(a.skyPower, b.skyPower, t);
      atmo.fillPower = lerp(a.fillPower, b.fillPower, t);
      atmo.fillColor.copy(a.fillColor).lerp(b.fillColor, t);
      atmo.bounceColor.copy(a.bounceColor).lerp(b.bounceColor, t);
      atmo.bouncePower = lerp(a.bouncePower, b.bouncePower, t);
      atmo.hazeFar.copy(a.hazeFar).lerp(b.hazeFar, t);
      atmo.hazeSun.copy(a.hazeSun).lerp(b.hazeSun, t);
      atmo.haze = lerp(a.haze, b.haze, t);
      atmo.exposure = lerp(a.exposure, b.exposure, t);
      return atmo;
    },
  };

  function syncDerived() {
    const h = wrapHour(clock.hour);
    let n = 0;
    if (h >= 17.5 && h < 19.25) {
      n = smoothstep((h - 17.5) / (19.25 - 17.5));
    } else if (h >= 19.25 || h < 5.25) {
      n = 1;
    } else if (h >= 5.25 && h < 7.0) {
      n = 1 - smoothstep((h - 5.25) / (7.0 - 5.25));
    }
    clock.night = n;
    clock.daylight = 1 - n * 0.88;
    const eveBell = Math.exp(-(((h - 18.25) / 0.75) ** 2));
    const dawnBell = Math.exp(-(((h - 6.25) / 0.75) ** 2));
    clock.dusk = Math.min(1, Math.max(eveBell, dawnBell));
    clock.sunElev = h >= 6 && h <= 18 ? Math.sin(((h - 6) / 12) * Math.PI) * 55 : 0;
  }

  syncDerived();
  return clock;
}
