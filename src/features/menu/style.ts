// Start menu and character screen in the one design (core/design.ts).
const HUD = ':is(#map-hud, #map-big, #settings-btn, #company, #nearby, .visitor, #use, #offers, #keys, #social, #touch-ui, #meter)'

export const MENU_STYLE = `
/* Hide gameplay HUD while the start screen is open, and softly fade every element in after Play. */
/* Not quite 0: a browser leaves out what is fully clear, and then paints map and buttons for the first time while the player arrives (a stop of 0.3 s). */
body.sunday-menu ${HUD} { opacity: .004 !important; pointer-events: none !important; }
body.sunday-menu-fade ${HUD} { transition: opacity .72s cubic-bezier(.22, 1, .36, 1) !important; }

#menu-drag { position: fixed; inset: 0; z-index: 18; cursor: grab; touch-action: none; user-select: none; }
#menu-drag.dragging { cursor: grabbing; }
#menu-drag[hidden] { display: none; }

#menu-root {
  --word: clamp(18px, min(1.25vw, 2.3vh), 25px);
  position: fixed;
  inset: 0;
  z-index: 19;
  pointer-events: none;
  color: var(--cream);
  font: 500 var(--word)/1.2 var(--face);
  transition: opacity var(--move), visibility .32s;
}
#menu-root.away { opacity: 0; visibility: hidden; }
#menu-root[hidden] { display: none; }
#menu-root ::selection { background: var(--mango); color: var(--ink); }
#menu-root button { appearance: none; margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; pointer-events: auto; }
#menu-root :is(button, a):focus-visible { outline: 2px solid var(--cream); outline-offset: 3px; border-radius: 4px; }

/* ---- Your character: groups, person, pictures ---- */
.menu-scrim { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(11, 15, 13, .66), rgba(11, 15, 13, .3) 18%, rgba(11, 15, 13, 0) 34%); }
.menu-stage { position: absolute; inset: 0; }
.menu-who { position: absolute; left: var(--edge); top: clamp(22px, 5.4vh, 60px); display: flex; align-items: flex-end; gap: clamp(20px, 2vw, 40px); text-shadow: var(--shade); }
.menu-as { display: flex; flex-direction: column; font-size: .82em; pointer-events: auto; cursor: text; }
#menu-name { appearance: none; box-sizing: content-box; width: 8em; min-width: 3em; max-width: 9.5em; padding: 0; border: 0; border-bottom: 2px solid rgba(255, 236, 186, .5); border-radius: 0; background: none; color: inherit; font: 800 clamp(28px, min(2.5vw, 4.7vh), 50px)/1.15 var(--face); caret-color: var(--mango); outline: 0; transition: border-color .18s ease; }
@supports (field-sizing: content) { #menu-name { field-sizing: content; width: auto; } }
#menu-name::placeholder { color: var(--cream); opacity: .5; font-weight: 500; }
.menu-as:hover #menu-name { border-color: var(--cream); }
#menu-name:focus { border-color: var(--mango); }
#menu-root .menu-quiet { min-height: 44px; font-weight: 600; white-space: nowrap; transition: color .16s ease; }
#menu-root .menu-quiet:hover { color: var(--mango); }

.menu-cats { position: absolute; left: var(--edge); top: 50%; transform: translateY(-46%); display: flex; flex-direction: column; text-shadow: var(--shade); }
#menu-root .menu-cat { min-height: clamp(44px, 5.6vh, 58px); padding-right: 24px; font-size: clamp(20px, min(1.5vw, 2.8vh), 30px); font-weight: 600; opacity: .78; transition: opacity .16s ease, color .16s ease; }
#menu-root .menu-cat:hover { opacity: 1; }
#menu-root .menu-cat[aria-selected='true'] { opacity: 1; color: var(--mango); font-weight: 800; }

.menu-options { position: absolute; right: var(--edge); top: clamp(22px, 5.4vh, 60px); bottom: calc(clamp(24px, 5.6vh, 64px) + clamp(54px, 7vh, 76px) + 20px); box-sizing: border-box; width: clamp(330px, 26vw, 500px); padding: clamp(14px, 1.2vw, 24px); display: flex; flex-direction: column; gap: 18px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255, 236, 186, .4) transparent; border-radius: var(--corner); background: var(--panel); pointer-events: auto; height: max-content; max-height: calc(100vh - 2 * clamp(22px, 5.4vh, 60px) - 100px); }
.menu-pictures { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
#menu-root .menu-picture { position: relative; display: flex; flex-direction: column; border-radius: 10px; font-size: clamp(14px, .92vw, 17px); line-height: 1.15; text-align: center; transition: color .16s ease; }
.menu-picture img { display: block; width: 100%; height: auto; aspect-ratio: 132 / 150; object-fit: cover; border-radius: 10px; background: rgba(255, 236, 186, .1); transition: transform var(--move); }
.menu-picture span { padding: 6px 2px 4px; }
#menu-root .menu-picture:hover img { transform: scale(1.03); }
#menu-root .menu-picture[aria-pressed='true'] { color: var(--mango); font-weight: 800; }
.menu-picture[aria-pressed='true'] img { box-shadow: 0 0 0 3px var(--mango); }
.menu-words { display: flex; flex-direction: column; }
#menu-root .menu-word { min-height: 48px; font-size: 1.1em; transition: color .16s ease; }
#menu-root .menu-word:hover { color: #fff; }
#menu-root .menu-word[aria-pressed='true'] { color: var(--mango); font-weight: 800; }
.menu-row { display: grid; grid-template-columns: repeat(4, 1fr); justify-items: center; gap: 14px 10px; padding: 6px 4px; }
#menu-root .menu-swatch { position: relative; width: clamp(44px, 3.4vw, 60px); aspect-ratio: 1; border-radius: 50%; overflow: hidden; background: var(--swatch, #555); box-shadow: inset 0 0 0 1px rgba(255, 236, 186, .36); transition: transform var(--move); }
#menu-root .menu-swatch:hover { transform: scale(1.07); }
#menu-root .menu-swatch[aria-pressed='true'] { outline: 3px solid var(--mango); outline-offset: 3px; border-radius: 50%; }
#menu-root .menu-swatch:focus-visible { outline: 3px solid #fff; outline-offset: 3px; border-radius: 50%; }
.menu-swatch-stripe { position: absolute; inset: 0 auto 0 50%; width: 8px; transform: translateX(-50%); background: var(--stripe, transparent); }

#menu-root #menu-done { position: absolute; isolation: isolate; right: var(--edge); bottom: clamp(24px, 5.6vh, 64px); height: clamp(54px, 7vh, 76px); padding: 4px clamp(40px, 3.2vw, 62px) 0; color: var(--ink); font-weight: 800; font-size: clamp(25px, min(2vw, 3.7vh), 40px); line-height: 1; }
#menu-done::before { content: ''; position: absolute; inset: 0; z-index: -1; background: var(--mango); clip-path: polygon(1.5% 9%, 98% 0, 100% 91%, 3.5% 100%); transition: clip-path var(--move), background .16s ease; }
#menu-done:hover::before { background: #ffc35c; clip-path: polygon(0 0, 100% 7%, 97.5% 100%, 1% 93%); }
.menu-turn { position: absolute; left: 50%; bottom: clamp(24px, 5.6vh, 64px); transform: translateX(-50%); display: flex; gap: 20px; text-shadow: var(--shade); }
/* More below: the list runs out into the dark. */
.menu-options::after { content: ''; position: sticky; bottom: calc(-1 * clamp(14px, 1.2vw, 24px)); flex: none; height: 44px; margin: -44px -24px 0; background: linear-gradient(0deg, rgba(11, 15, 13, .92), rgba(11, 15, 13, 0)); opacity: 0; pointer-events: none; transition: opacity .16s ease; }
.menu-options.more::after { opacity: 1; }
.menu-turn { transition: opacity .3s ease; }
.near .menu-turn:not(:focus-within) { opacity: 0; }
#menu-root .menu-turn-btn:not(:focus-visible) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

/* ---- Phone on its side ---- */
@media (max-height: 540px) {
  #menu-root { --word: 16px; }
  .menu-who { top: 12px; }
  .menu-as { font-size: 13px; }
  #menu-name { font-size: 25px; }
  .menu-cats { top: auto; bottom: 10px; transform: none; max-height: calc(100vh - 84px); overflow-y: auto; scrollbar-width: none; }
  #menu-root .menu-cat { min-height: clamp(40px, 11.2vh, 46px); font-size: 19px; }
  .menu-options { top: 12px; width: min(372px, 44vw); padding: 12px; gap: 12px; max-height: calc(100vh - 88px); }
  #menu-root .menu-picture { font-size: 13px; }
  .menu-pictures { gap: 8px; grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .menu-row { grid-template-columns: repeat(6, 44px); justify-content: start; }
  #menu-root .menu-swatch { width: 44px; }
  #menu-root #menu-done { bottom: 14px; height: 50px; font-size: 23px; padding: 3px 38px 0; }
  .menu-turn { bottom: 10px; font-size: 14px; }
}

/* ---- Phone upright: the person above, the words below ---- */
@media (max-width: 780px) and (orientation: portrait) {
  #menu-root { --word: 17px; }
  .menu-scrim { background: linear-gradient(180deg, rgba(11, 15, 13, .5), rgba(11, 15, 13, 0) 20%); }
  .menu-who { top: max(16px, env(safe-area-inset-top)); right: var(--edge); justify-content: space-between; }
  .menu-as { min-width: 0; }
  #menu-name { max-width: 7.4em; font-size: 26px; }
  .menu-studio { position: absolute; left: 0; right: 0; bottom: 0; background: var(--panel); border-radius: 18px 18px 0 0; padding-bottom: calc(76px + env(safe-area-inset-bottom)); }
  .menu-cats { position: static; transform: none; flex-direction: row; gap: 20px; padding: 6px var(--edge) 0; overflow-x: auto; scrollbar-width: none; }
  .menu-cats::-webkit-scrollbar { display: none; }
  #menu-root .menu-cat { flex: none; min-height: 46px; padding: 0; font-size: 18px; }
  .menu-options { position: static; width: auto; height: 208px; max-height: none; padding: 8px var(--edge); background: none; border-radius: 0; }
  .menu-pictures { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
  #menu-root .menu-picture { font-size: 13px; }
  .menu-row { grid-template-columns: repeat(auto-fill, 46px); justify-content: start; gap: 12px 14px; }
  #menu-root #menu-done { left: var(--edge); bottom: calc(14px + env(safe-area-inset-bottom)); height: 54px; font-size: 24px; text-align: center; }
  .menu-turn { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  body.sunday-menu-fade ${HUD}, #menu-root, #menu-root *, #menu-done::before { transition: none !important; animation: none !important; }
}
`
