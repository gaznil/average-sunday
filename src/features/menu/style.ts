// Start menu and character screen in the one design (core/design.ts).
const HUD = ':is(#map-hud, #map-big, #settings-btn, #company, #nearby, .visitor, #use, #keys, #social, #touch-ui, #meter)'

export const MENU_STYLE = `
/* Hide gameplay HUD while the start screen is open, and softly fade every element in after Play. */
/* Not quite 0: a browser leaves out what is fully clear, and then paints map and buttons for the first time while the player arrives (a stop of 0.3 s). */
body.sunday-menu ${HUD} { opacity: .004 !important; pointer-events: none !important; }
body.sunday-menu-fade ${HUD} { transition: opacity .72s cubic-bezier(.22, 1, .36, 1) !important; }

#menu-drag { position: fixed; inset: 0; z-index: 18; cursor: grab; touch-action: none; user-select: none; }
#menu-drag.dragging { cursor: grabbing; }
#menu-drag[hidden] { display: none; }

#menu-home, #menu-root {
  --word: clamp(18px, min(1.25vw, 2.3vh), 25px);
  position: fixed;
  inset: 0;
  z-index: 19;
  pointer-events: none;
  color: var(--cream);
  font: 500 var(--word)/1.2 var(--face);
  transition: opacity var(--move), visibility .32s;
}
#menu-home.away, #menu-root.away, body.settings-open #menu-home { opacity: 0; visibility: hidden; }
#menu-root[hidden] { display: none; }
:is(#menu-home, #menu-root) ::selection { background: var(--mango); color: var(--ink); }
:is(#menu-home, #menu-root) button { appearance: none; margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; pointer-events: auto; }
:is(#menu-home, #menu-root) :is(button, a):focus-visible { outline: 2px solid var(--cream); outline-offset: 3px; border-radius: 4px; }

/* ---- The menu: title at the top left, five words at the bottom right, over the scene ---- */
#menu-home { background: linear-gradient(270deg, rgba(11, 15, 13, .5), rgba(11, 15, 13, .16) 30%, rgba(11, 15, 13, 0) 48%), linear-gradient(0deg, rgba(11, 15, 13, .62), rgba(11, 15, 13, 0) 24%); }
.menu-title { position: absolute; margin: 0; line-height: 0; left: calc(var(--edge) - 6px); top: clamp(26px, 6vh, 74px); }
.menu-title img { width: auto; height: clamp(120px, 25vh, 290px); filter: drop-shadow(0 3px 18px rgba(11, 15, 13, .35)); }
.menu-page { position: absolute; right: 0; bottom: clamp(56px, 10.5vh, 124px); display: flex; flex-direction: column; align-items: flex-end; }
.menu-list { position: relative; display: flex; flex-direction: column; align-items: flex-end; }
#menu-home .menu-list button {
  position: relative;
  min-height: clamp(48px, 6.7vh, 74px);
  padding: 3px var(--edge) 0 64px;
  font-size: clamp(25px, min(2.15vw, 4vh), 44px);
  line-height: 1;
  text-align: right;
  white-space: nowrap;
  text-shadow: var(--shade);
  animation: menuIn .5s cubic-bezier(.22, 1, .36, 1) calc(var(--n) * 38ms) backwards;
  transition: color .14s ease;
}
@keyframes menuIn { from { opacity: 0; transform: translateX(26px); } }
#menu-home .menu-list button.on { color: var(--ink); font-weight: 800; text-shadow: none; }
#menu-home .menu-list button:focus-visible { outline: 0; }
/* The mark: a strip of kite paper that runs off the edge of the screen, with the kite at its head. */
.menu-band { position: absolute; right: 0; top: 0; background: var(--mango); clip-path: polygon(0 12%, 100% 0, 100% 94%, 14px 100%); transition: top var(--move), width var(--move); }
.menu-band svg { position: absolute; left: 24px; top: 50%; width: 21px; height: 28px; margin-top: -13px; transform-origin: 50% 40%; animation: menuKite 2.4s ease-in-out infinite alternate; }
@keyframes menuKite { from { transform: rotate(-13deg); } to { transform: rotate(15deg) translateY(-1px); } }
.menu-hint { box-sizing: border-box; margin: clamp(8px, 1.5vh, 16px) var(--edge) 0 0; min-height: 1.25em; max-width: min(31em, 90vw); text-align: right; font-size: clamp(16px, min(1.05vw, 2vh), 21px); text-shadow: var(--shade); overflow-wrap: anywhere; user-select: text; pointer-events: auto; }
.menu-head { margin: 0 var(--edge) 2px 0; text-shadow: var(--shade); }
.menu-big { margin: 0 var(--edge) clamp(6px, 1.4vh, 16px) 0; font-weight: 800; font-size: clamp(46px, min(5vw, 9.4vh), 104px); line-height: 1; letter-spacing: .06em; margin-right: calc(var(--edge) - .06em); text-shadow: var(--shade); user-select: all; pointer-events: auto; }
.menu-code { box-sizing: border-box; width: 6.3em; margin: 0 var(--edge) clamp(10px, 2vh, 22px) 0; padding: 0; border: 0; border-bottom: 3px solid var(--mango); border-radius: 0; background: none; color: var(--cream); font: 800 clamp(42px, min(4.6vw, 8.6vh), 92px)/1.1 var(--face); letter-spacing: .06em; text-align: right; text-transform: uppercase; caret-color: var(--mango); outline: 0; pointer-events: auto; }
.menu-code::placeholder { color: var(--cream); opacity: .34; }
:is(.menu-code, .menu-head, .menu-big)[hidden] { display: none; }
.menu-foot { position: absolute; left: var(--edge); bottom: clamp(14px, 4.4vh, 48px); display: flex; align-items: center; column-gap: clamp(16px, 1.7vw, 32px); font-size: clamp(14px, min(.95vw, 1.8vh), 18px); text-shadow: var(--shade); }
.menu-foot span { font-weight: 700; }
.menu-foot a { display: inline-flex; align-items: center; min-height: 44px; color: inherit; text-decoration: none; pointer-events: auto; transition: color .16s ease; }
.menu-foot a:hover { color: var(--mango); }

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
  #menu-home, #menu-root { --word: 16px; }
  .menu-title { top: 16px; }
  .menu-title img { height: clamp(96px, 31vh, 132px); }
  .menu-page { bottom: 26px; }
  #menu-home .menu-list button { min-height: 44px; font-size: 25px; padding-left: 54px; }
  .menu-band svg { left: 20px; width: 18px; height: 24px; margin-top: -11px; }
  .menu-hint { font-size: 15px; margin-top: 6px; }
  .menu-foot { bottom: 4px; font-size: 14px; column-gap: 18px; }
  .menu-big, .menu-code { font-size: 54px; }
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
  #menu-home, #menu-root { --word: 17px; }
  #menu-home { background: linear-gradient(0deg, rgba(11, 15, 13, .74), rgba(11, 15, 13, .4) 38%, rgba(11, 15, 13, 0) 62%); }
  .menu-title { left: 50%; top: max(5vh, env(safe-area-inset-top)); transform: translateX(-50%); }
  .menu-title img { height: auto; width: min(80vw, 420px); }
  .menu-page { bottom: calc(96px + env(safe-area-inset-bottom)); }
  #menu-home .menu-list button { min-height: 52px; font-size: 29px; }
  .menu-hint { font-size: 16px; }
  .menu-foot { left: var(--edge); right: var(--edge); bottom: max(10px, env(safe-area-inset-bottom)); flex-wrap: wrap; column-gap: 18px; font-size: 15px; }
  .menu-foot span { flex: 1 0 100%; }
  .menu-foot a { min-height: 40px; }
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
  body.sunday-menu-fade ${HUD}, #menu-home, #menu-home *, #menu-root, #menu-root *, #menu-done::before { transition: none !important; animation: none !important; }
}
`
