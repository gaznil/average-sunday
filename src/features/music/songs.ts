// The owner's songs, for the carol band and for the car: one list, one decoder, one loop.
// A song is cut on the beat and repeats between loopStart and loopStart+loopLength without a joint:
// its file holds a little of the loop again before and after, so a decoder's own delay does not matter.

export interface Song {
  readonly file: string;
  readonly title: string;
  readonly by: string;
  readonly licence: string;
  /** Beats a minute, and the moment of a beat in the file (seconds). */
  readonly bpm?: number;
  readonly firstBeat?: number;
  readonly loopStart?: number;
  readonly loopLength?: number;
  /** Only a cleared song goes into the public build (vite.config.ts). */
  readonly cleared?: boolean;
  /** For the car. The band's carols are not (docs/BLUEPRINT.md, D23). */
  readonly drive?: boolean;
  /** A chenda melam: the band plays it with drums and cymbals, not as a carol. */
  readonly melam?: boolean;
  /** Where a recording under an open licence came from. */
  readonly source?: string;
}

function isSong(v: unknown): v is Song {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return typeof o.file === "string" && o.file.trim().length > 0
    && typeof o.title === "string" && o.title.trim().length > 0;
}

let list: Promise<Song[]> | null = null;
export function loadSongs(): Promise<Song[]> {
  list ??= fetch("/assets/music/songs.json", { cache: "no-store" })
    .then(async (res) => {
      const json: unknown = res.ok ? await res.json() : [];
      return Array.isArray(json) ? json.filter(isSong).map((s) => ({ ...s, by: s.by ?? "", licence: s.licence ?? "" })) : [];
    })
    .catch(() => []);
  return list;
}

let context: AudioContext | null = null;
/** One context for all songs. Browsers let it sound only after a key or a touch. */
export function songContext(): AudioContext {
  if (!context) {
    context = new AudioContext();
    document.addEventListener("visibilitychange", () => void (document.hidden ? context!.suspend() : context!.resume()));
  }
  if (context.state === "suspended" && !document.hidden) void context.resume();
  return context;
}

const buffers = new Map<string, Promise<AudioBuffer>>();
export function songBuffer(song: Song): Promise<AudioBuffer> {
  let found = buffers.get(song.file);
  if (!found) {
    found = fetch(`/assets/music/${encodeURIComponent(song.file)}`).then(async (res) => {
      if (!res.ok) throw new Error(`Could not load ${song.file} (${res.status})`);
      return songContext().decodeAudioData(await res.arrayBuffer());
    });
    buffers.set(song.file, found);
    found.catch(() => buffers.delete(song.file));
  }
  return found;
}

export interface Playing {
  readonly gain: GainNode;
  /** Beats since the start, as heard now. Whole numbers fall on the beat. */
  beat(): number;
  /** Where in the loop it is, to go on there next time. */
  place(): number;
  stop(fade?: number): void;
}

export function startSong(buffer: AudioBuffer, song: Song, into: AudioNode, from = 0): Playing {
  const ac = songContext();
  const source = ac.createBufferSource(), gain = ac.createGain();
  const loopStart = song.loopStart ?? 0, length = song.loopLength ?? buffer.duration - loopStart;
  const offset = loopStart + (from % length);
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = loopStart;
  source.loopEnd = loopStart + length;
  source.connect(gain).connect(into);
  const at = ac.currentTime + 0.02;
  source.start(at, offset);
  const played = () => Math.max(0, ac.currentTime - at - (ac.outputLatency || 0)) + offset - loopStart;
  const first = (song.firstBeat ?? loopStart) - loopStart;
  return {
    gain,
    beat: () => (played() - first) * (song.bpm ?? 110) / 60,
    place: () => played() % length,
    stop(fade = 0) {
      const now = ac.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + Math.max(0.01, fade));
      source.stop(now + Math.max(0.01, fade) + 0.02);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
    },
  };
}
