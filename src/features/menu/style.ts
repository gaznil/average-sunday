// Start screen: words in the shop-sign typeface, the title's cream, mango only for what is chosen. No boxes, no icons.
const HUD = ':is(#map-hud, #map-big, #settings-btn, #company, #nearby, .visitor, #use, #keys, #social, #touch-ui, #meter)'

export const MENU_STYLE = `
/* Hide gameplay HUD while the start screen is open, and softly fade every element in after Play. */
/* Not quite 0: a browser leaves out what is fully clear, and then paints map and buttons for the first time while the player arrives (a stop of 0.3 s). */
body.sunday-menu ${HUD} { opacity: .004 !important; pointer-events: none !important; }
body.sunday-menu-fade ${HUD} { transition: opacity .72s cubic-bezier(.22, 1, .36, 1) !important; }

#menu-drag { position: fixed; inset: 0; z-index: 18; cursor: grab; touch-action: none; user-select: none; }
#menu-drag.dragging { cursor: grabbing; }
#menu-drag[hidden] { display: none; }

#menu-root {
  --cream: #ffecba;
  --mango: #ffb02e;
  --night: #0b0f0d;
  --edge: clamp(24px, 4vw, 80px);
  --word: clamp(19px, min(1.35vw, 2.5vh), 27px);
  position: fixed;
  inset: 0;
  z-index: 19;
  pointer-events: none;
  color: var(--cream);
  font: 500 var(--word)/1.2 Sunday, 'Baloo Chettan 2', system-ui, sans-serif;
  accent-color: var(--mango);
  transition: opacity .58s cubic-bezier(.22, 1, .36, 1);
}
#menu-root[hidden] { display: none; }
#menu-root.leaving { opacity: 0; }
#menu-root ::selection { background: var(--mango); color: var(--night); }

/* Shade for the words only: the street on the right keeps its own light. */
.menu-scrim {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(90deg, rgba(11, 15, 13, .86) 0%, rgba(11, 15, 13, .76) 22%, rgba(11, 15, 13, .4) 36%, rgba(11, 15, 13, 0) 50%),
    linear-gradient(200deg, rgba(11, 15, 13, .6) 0%, rgba(11, 15, 13, 0) 16%);
}

.menu-stage {
  position: relative;
  box-sizing: border-box;
  height: 100%;
  width: min(clamp(420px, 42vw, 820px), 100vw);
  padding: clamp(28px, 5.4vh, 64px) 0 clamp(28px, 6vh, 72px) var(--edge);
  display: flex;
  flex-direction: column;
  transition: transform .58s cubic-bezier(.22, 1, .36, 1);
}
#menu-root.leaving .menu-stage { transform: translateX(-36px); }

.menu-title { margin: 0; line-height: 0; }
.menu-title img { width: auto; height: clamp(104px, min(10vw, 19vh), 210px); margin-left: -6px; }

/* Every word button on this screen. */
#menu-root button {
  appearance: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  pointer-events: auto;
}
#menu-root button:focus-visible { outline: 2px solid var(--mango); outline-offset: 4px; border-radius: 4px; }

/* ---- What to change, and the choices beside it ---- */
.menu-studio {
  margin-top: auto;
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  column-gap: clamp(36px, 3.6vw, 72px);
  align-items: start;
}
.menu-cats { display: flex; flex-direction: column; }
#menu-root .menu-cat {
  min-height: clamp(36px, 4.7vh, 50px);
  font-weight: 600;
  opacity: .72;
  transition: opacity .18s ease, color .18s ease;
}
#menu-root .menu-cat:hover { opacity: 1; }
#menu-root .menu-cat[aria-selected='true'] { opacity: 1; color: var(--mango); font-weight: 800; }

.menu-options { display: flex; flex-direction: column; gap: clamp(12px, 2vh, 22px); }
.menu-words { display: grid; grid-template-columns: repeat(2, max-content); column-gap: clamp(28px, 2.6vw, 52px); }
#menu-root .menu-word {
  min-height: clamp(36px, 4.7vh, 50px);
  text-shadow: 0 1px 6px rgba(11, 15, 13, .8);
  transition: color .18s ease;
}
#menu-root .menu-word:hover { color: #fff; }
#menu-root .menu-word[aria-pressed='true'] { color: var(--mango); font-weight: 800; }

.menu-row { display: grid; grid-template-columns: repeat(var(--across), max-content); gap: clamp(12px, 1vw, 18px); padding: 4px; }
#menu-root .menu-swatch {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--swatch, #555);
  border: 1px solid rgba(255, 236, 186, .42);
  transition: transform .22s cubic-bezier(.22, 1, .36, 1);
}
#menu-root .menu-swatch:hover { transform: scale(1.08); }
#menu-root .menu-swatch[aria-pressed='true'] { outline: 3px solid var(--mango); outline-offset: 3px; border-radius: 50%; }
#menu-root .menu-swatch:focus-visible { outline: 3px solid #fff; outline-offset: 3px; border-radius: 50%; }
.menu-swatch-stripe { position: absolute; inset: 0 auto 0 50%; width: 8px; transform: translateX(-50%); background: var(--stripe, transparent); }

/* ---- Play as Kiran ---- */
.menu-actions {
  margin-top: clamp(24px, 5.4vh, 64px);
  display: flex;
  align-items: center;
  gap: clamp(14px, 1.2vw, 22px);
}
#menu-root #menu-play {
  position: relative;
  isolation: isolate;
  height: clamp(58px, 7.6vh, 80px);
  padding: 4px clamp(38px, 3.2vw, 60px) 0;
  color: #1a130a;
  font-weight: 800;
  font-size: clamp(28px, min(2.1vw, 3.9vh), 42px);
  line-height: 1;
}
/* Cut by hand with scissors, like the letters of the title. */
#menu-play::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--mango);
  clip-path: polygon(1.5% 9%, 98% 0, 100% 91%, 3.5% 100%);
  transition: clip-path .3s cubic-bezier(.22, 1, .36, 1), background .18s ease;
}
#menu-play:hover::before { background: #ffc35c; clip-path: polygon(0 0, 100% 7%, 97.5% 100%, 1% 93%); }
#menu-play:active::before { background: #f29f17; }
#menu-root #menu-play:focus-visible { outline-color: #fff; }

.menu-as { display: flex; align-items: baseline; gap: .4em; font-size: clamp(22px, min(1.7vw, 3.1vh), 34px); pointer-events: auto; cursor: text; }
#menu-name {
  appearance: none;
  box-sizing: content-box;
  width: 7em;
  min-width: 3em;
  max-width: 9em;
  padding: 0 .1em;
  border: 0;
  border-bottom: 2px solid rgba(255, 236, 186, .5);
  border-radius: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 800;
  caret-color: var(--mango);
  transition: border-color .18s ease;
}
/* The line under the name is as long as the name, where the browser can do it. */
@supports (field-sizing: content) { #menu-name { field-sizing: content; width: auto; } }
#menu-name::placeholder { color: var(--cream); opacity: .72; font-weight: 500; }
.menu-as:hover #menu-name { border-color: var(--cream); }
#menu-name:focus { outline: 0; border-color: var(--mango); }

#menu-root .menu-quiet { min-height: 44px; font-weight: 600; text-shadow: 0 1px 6px rgba(11, 15, 13, .8); transition: color .18s ease; }
#menu-root .menu-quiet:hover { color: var(--mango); }
#menu-random { margin-left: clamp(8px, 1.4vw, 28px) !important; white-space: nowrap; }

/* ---- ...on the public street, or with friends ---- */
.menu-where { margin-top: clamp(8px, 1.6vh, 18px); min-height: 44px; display: flex; align-items: center; flex-wrap: wrap; column-gap: clamp(18px, 1.8vw, 34px); font-size: clamp(17px, min(1.15vw, 2.2vh), 22px); text-shadow: 0 1px 6px rgba(11, 15, 13, .8); }
#menu-root .menu-where .menu-word { min-height: 44px; font-weight: 600; }
.menu-where strong { color: var(--mango); font-weight: 800; letter-spacing: .1em; }
.menu-where input { width: 6.4em; padding: 0 .1em; border: 0; border-bottom: 2px solid var(--mango); border-radius: 0; background: none; color: inherit; font: inherit; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; pointer-events: auto; outline: 0; }
.menu-where [role=status] { flex-basis: 100%; font-size: .86em; user-select: text; pointer-events: auto; overflow-wrap: anywhere; }

.menu-say { position: absolute; margin: 0; left: 50%; top: clamp(14px, 2.4vh, 26px); transform: translateX(-50%); width: max-content; max-width: min(60ch, 78vw); font-size: 16px; line-height: 1.3; text-align: center; text-shadow: 0 1px 6px rgba(11, 15, 13, .9); }
.menu-turn { position: absolute; right: var(--edge); bottom: clamp(36px, 6vh, 72px); display: flex; gap: 20px; text-shadow: 0 1px 6px rgba(11, 15, 13, .8); }
#menu-root .menu-turn-btn:not(:focus-visible) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

/* ---- Phone upright: the person stands above, the words below ---- */
@media (max-width: 780px) and (orientation: portrait) {
  #menu-root { --edge: 20px; --word: 18px; }
  .menu-scrim { background: linear-gradient(180deg, rgba(11, 15, 13, .66) 0%, rgba(11, 15, 13, 0) 22%, rgba(11, 15, 13, 0) 52%, rgba(11, 15, 13, .84) 70%, rgba(11, 15, 13, .94) 100%); }
  .menu-stage { width: 100vw; padding: max(18px, env(safe-area-inset-top)) 0 calc(14px + env(safe-area-inset-bottom, 0px)); }
  .menu-title { padding-left: var(--edge); }
  .menu-title img { height: clamp(72px, 21vw, 92px); }
  .menu-studio { display: block; }
  .menu-cats { flex-direction: row; gap: 22px; padding: 0 var(--edge); overflow-x: auto; scrollbar-width: none; }
  .menu-cats::-webkit-scrollbar { display: none; }
  #menu-root .menu-cat { flex: none; min-height: 44px; }
  .menu-options { min-height: 124px; padding: 4px var(--edge) 0; gap: 8px; box-sizing: border-box; }
  .menu-words { display: flex; flex-wrap: wrap; column-gap: 22px; }
  #menu-root .menu-word { min-height: 40px; }
  .menu-row { grid-template-columns: repeat(8, max-content); gap: 9px; padding: 4px 3px; }
  #menu-root .menu-swatch { width: 34px; height: 34px; }
  .menu-actions { margin-top: 10px; padding: 0 var(--edge); gap: 12px; }
  #menu-root #menu-play { height: 58px; padding: 4px 25px 0; }
  /* "Pablo Escobar" must fit. Not under 16 px: an iPhone enlarges the page for smaller fields. */
  .menu-as { font-size: 17px; min-width: 0; gap: .35em; }
  #menu-name { max-width: 7.6em; }
  #menu-random { margin-left: auto !important; white-space: normal; line-height: 1.05; max-width: 3.6em; font-size: 15px !important; }
  .menu-where { margin-top: 2px; padding: 0 var(--edge); column-gap: 18px; font-size: 16px; }
  #menu-root .menu-where .menu-word { min-height: 40px; }
  .menu-turn { display: none; }
}

@media (max-width: 374px) { .menu-as { font-size: 16px; } #menu-root #menu-play { padding: 4px 18px 0; } }

/* ---- Phone on its side ---- */
@media (max-height: 540px) {
  #menu-root { --edge: 24px; --word: 16px; }
  .menu-stage { width: min(460px, 60vw); padding-top: 12px; padding-bottom: 16px; }
  .menu-title img { height: clamp(46px, 16vh, 64px); }
  .menu-studio { column-gap: 26px; }
  #menu-root .menu-cat, #menu-root .menu-word { min-height: clamp(24px, 7.4vh, 34px); }
  .menu-options { gap: 6px; }
  .menu-row { gap: 9px; }
  #menu-root .menu-swatch { width: 34px; height: 34px; }
  .menu-actions { margin-top: 10px; }
  #menu-root #menu-play { height: 46px; padding: 3px 28px 0; font-size: 24px; }
  .menu-as { font-size: 19px; }
  .menu-where { margin-top: 0; min-height: 34px; font-size: 16px; column-gap: 16px; }
  #menu-root .menu-where .menu-word { min-height: 34px; }
  .menu-turn { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  body.sunday-menu-fade ${HUD}, #menu-root, #menu-root * , #menu-play::before { transition: none !important; }
}
`
