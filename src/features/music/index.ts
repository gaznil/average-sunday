// Music while driving (docs/BLUEPRINT.md, D23): songs of its own, marked "drive" in the list, never the band's carols. It starts by itself when the player
// drives, N switches it and that is remembered, Shift+N is the next song. Without a song there is nothing: no button, no row.
import { talk } from "../../audio/talk.ts";
import { toBar } from "../../core/bar.ts";
import { design } from "../../core/design.ts";
import type { Feature, Game } from "../../core/feature.ts";
import { choice } from "../../core/settings.ts";
import { band } from "../christmas/sound.ts";
import { loadSongs, songBuffer, songContext, startSong, type Playing, type Song } from "./songs.ts";

const STYLE = `
#car-music{display:flex;align-items:center;height:44px;border-radius:22px;background:var(--panel);color:var(--cream);font-family:var(--face)}
#car-music[hidden],body:not(.sunday-touch) #car-music{display:none}
#car-music button{appearance:none;background:none;border:0;color:inherit;min-width:44px;height:44px;padding:0;cursor:pointer;font:700 15px/1 var(--face)}
#car-music [data-music=toggle]{font-size:20px}
#car-music [data-music=toggle][aria-pressed=true]{color:var(--mango)}
#car-music [data-music=next]{max-width:min(34vw,170px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-right:14px;text-align:left}
#car-music button:focus-visible{outline:2px solid var(--mango);border-radius:22px}`;

type Level = "off" | "soft" | "normal" | "loud";
const LEVELS: Record<Level, number> = { off: 0, soft: 0.28, normal: 0.5, loud: 0.8 };
/** How it sounds from where the driver sits: how loud, and up to which pitch. */
const HEARD: Record<string, readonly [number, number]> = {
  auto: [1, 12000], scooter: [0.6, 7000], car: [0.85, 1100], bus: [0.85, 1100], carrier: [0.85, 1100],
};
/** Near the carol band theirs is the music. */
const BAND_NEAR = 15;

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Private window: it holds until the page closes. */ } };

function start(game: Game, songs: Song[]) {
  design();
  const saved = read("sunday-carmusic");
  let level: Level = saved && saved in LEVELS ? saved as Level : "normal";
  let loud: Level = level === "off" ? "normal" : level;
  let at = Math.max(0, songs.findIndex((s) => s.file === read("sunday-carsong")));
  let place = 0, playing: Playing | null = null, loading = false, driving = false, kind = "car", wanted = 0;
  let filter: BiquadFilterNode | null = null, out: GainNode | null = null;

  const row = choice("music", "Car music", "While you drive. N: on and off.",
    [["off", "Off"], ["soft", "Soft"], ["normal", "Normal"], ["loud", "Loud"]], () => level, set);
  function set(value: Level) {
    level = value;
    if (value !== "off") loud = value;
    write("sunday-carmusic", value);
    paint();
  }

  const style = document.createElement("style");
  style.textContent = STYLE;
  document.head.append(style);
  const note = document.createElement("div");
  note.id = "car-music";
  note.hidden = true;
  note.innerHTML = '<button type="button" data-music="toggle" aria-label="Music on or off (N)">♫</button><button type="button" data-music="next" aria-label="Next song (Shift and N)"></button>';
  const [toggle, name] = note.querySelectorAll("button");
  toBar("music", note);
  const flip = () => { set(level === "off" ? loud : "off"); row(); };
  const next = () => {
    at = (at + 1) % songs.length;
    place = 0;
    write("sunday-carsong", songs[at].file);
    playing?.stop(0.2);
    playing = null;
    if (level === "off") flip();
    paint();
  };
  toggle.addEventListener("click", () => { toggle.blur(); flip(); });
  name.addEventListener("click", () => { name.blur(); next(); });
  function paint() {
    toggle.setAttribute("aria-pressed", String(level !== "off"));
    name.textContent = songs[at].title;
  }
  paint();

  window.addEventListener("keydown", (e) => {
    if (e.code !== "KeyN" || !driving || e.repeat || e.altKey || e.ctrlKey || e.metaKey || game.input.holds.size) return;
    if (e.target instanceof HTMLElement && e.target.closest("input,textarea,[contenteditable=true]")) return;
    if (e.shiftKey) next(); else flip();
  });

  function begin() {
    const context = songContext();
    if (!out) {
      filter = context.createBiquadFilter();
      filter.type = "lowpass";
      out = context.createGain();
      out.gain.value = 0;
      filter.connect(out).connect(context.destination);
    }
    if (context.state !== "running") return;
    loading = true;
    const song = songs[at];
    void songBuffer(song).then((buffer) => {
      // He may have got off, switched off or gone to the next song while it loaded.
      if (driving && level !== "off" && songs[at] === song && !playing) playing = startSong(buffer, song, filter!, place);
    }).catch(() => { /* A song that is not there stays silent. */ }).finally(() => { loading = false; });
  }

  return {
    update() {
      const phase = game.state.phase;
      const now = game.ride.phase === "riding" || (game.ride.phase === "foot" && phase !== "foot" && phase !== "aboard");
      if (now) kind = game.ride.phase === "riding" ? "scooter" : phase;
      if (now !== driving) {
        driving = now;
        note.hidden = !now;
      }
      if (driving && level !== "off") {
        if (!playing && !loading) begin();
      } else if (playing) {
        // Off the vehicle: gone in half a second, and it goes on there next time.
        place = playing.place();
        playing.stop(0.5);
        playing = null;
      }
      if (!out || !filter || !playing) return;
      const [gain, pitch] = HEARD[kind] ?? HEARD.car;
      const muted = document.documentElement.classList.contains("sunday-muted");
      const near = band.playing && Math.hypot(game.player.p.x - band.x, game.player.p.z - band.z) < BAND_NEAR;
      wanted = muted || near ? 0 : LEVELS[level] * gain * (talk.count ? 0.3 : 1);
      const time = songContext().currentTime;
      out.gain.setTargetAtTime(wanted, time, 0.2);
      filter.frequency.setTargetAtTime(pitch, time, 0.1);
    },
    read: () => ({ driving, level, song: songs[at].title, playing: !!playing, kind, gain: Number(wanted.toFixed(2)) }),
  };
}

export default {
  start(game) {
    // The test drives with all of them: ?carsongs=all
    const all = new URLSearchParams(location.search).get("carsongs") === "all";
    // Nothing of the music is fetched until the player first drives.
    let car: ReturnType<typeof start> | null = null, asked = false;
    return {
      update() {
        const phase = game.state.phase;
        if (!asked && (game.ride.phase === "riding" || (game.ride.phase === "foot" && phase !== "foot" && phase !== "aboard"))) {
          asked = true;
          void loadSongs().then((list) => {
            const songs = list.filter((s) => !s.melam && (all || s.drive));
            if (songs.length) car = start(game, songs);
          });
        }
        car?.update();
      },
      read: () => car?.read() ?? { driving: false, playing: false },
    };
  },
} satisfies Feature;
