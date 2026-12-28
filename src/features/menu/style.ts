// Luxury floating character studio styles: monumental two-weight type, zero panel boxes,
// vertical spring-animated mango rail, large round swatches & drawn SVG silhouettes, responsive via clamp().
export const MENU_STYLE = `
/* Hide gameplay HUD while the start screen is open, and softly fade every element in after Play. */
body.sunday-menu :is(#map-hud, #map-big, #settings-btn, #company, #nearby, .visitor, #use, #keys, #social, #touch-ui, #meter) {
  opacity: 0 !important;
  pointer-events: none !important;
}
body.sunday-menu-fade :is(#map-hud, #map-big, #settings-btn, #company, #nearby, .visitor, #use, #keys, #social, #touch-ui, #meter) {
  transition: opacity .72s cubic-bezier(.22, 1, .36, 1) !important;
}

#menu-drag {
  position: fixed;
  inset: 0;
  z-index: 18;
  cursor: grab;
  touch-action: none;
  user-select: none;
}
#menu-drag.dragging { cursor: grabbing; }
#menu-drag[hidden] { display: none; }

#menu-root {
  position: fixed;
  inset: 0;
  z-index: 19;
  pointer-events: none;
  color: #fff;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  -webkit-font-smoothing: antialiased;
  opacity: 1;
  transition: opacity .58s cubic-bezier(.22, 1, .36, 1);
}
#menu-root[hidden] { display: none; }
#menu-root.leaving {
  opacity: 0;
  pointer-events: none;
}
#menu-root.leaving .menu-stage {
  transform: translateX(-36px);
}
#menu-root.leaving .menu-turn {
  opacity: 0;
  transform: translateY(12px);
}

/* Soft dark gradient on the left third + gentle optical lens vignette around the edges (no new GPU passes). */
.menu-scrim {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 62% 76% at 67% 48%, rgba(14, 11, 9, 0) 34%, rgba(14, 11, 9, .46) 100%),
    linear-gradient(90deg, rgba(14, 11, 9, .90) 0%, rgba(14, 11, 9, .74) 24%, rgba(14, 11, 9, .34) 41%, rgba(14, 11, 9, 0) 56%),
    linear-gradient(0deg, rgba(14, 11, 9, .58) 0%, rgba(14, 11, 9, 0) 22%);
}

/* Single floating left-third grid — no card or box anywhere. */
.menu-stage {
  position: relative;
  height: 100%;
  width: min(clamp(380px, 38vw, 680px), 100vw);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: clamp(26px, 4.4vh, 56px) clamp(24px, 3.6vw, 72px);
  box-sizing: border-box;
  transition: transform .58s cubic-bezier(.22, 1, .36, 1);
}

/* ---- Title & editable nameplate ---- */
.menu-head {
  pointer-events: auto;
}
.menu-kicker {
  margin: 0 0 clamp(6px, 1vh, 12px);
  font: 600 clamp(10px, .68vw, 13px)/1.1 system-ui, -apple-system, sans-serif;
  letter-spacing: .28em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, .48);
}
.menu-title {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  font-size: clamp(38px, min(4.38vw, 7.8vh), 84px);
  line-height: .93;
  letter-spacing: -.038em;
  color: #fff;
}
.menu-title-light {
  font-weight: 200;
  color: rgba(255, 255, 255, .86);
  display: block;
}
.menu-title-heavy {
  font-weight: 800;
  color: #fff;
  display: block;
}

.menu-identity {
  margin-top: clamp(14px, 2.2vh, 28px);
  display: flex;
  align-items: center;
}
.menu-name-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: clamp(8px, .7vw, 14px);
  padding: clamp(4px, .4vh, 6px) clamp(10px, .7vw, 14px) clamp(6px, .6vh, 9px) 0;
  border-bottom: 2px solid rgba(255, 255, 255, .26);
  cursor: text;
  transition: border-color .24s ease, background .24s ease;
}
.menu-name-wrap:hover {
  border-bottom-color: rgba(255, 255, 255, .62);
}
.menu-name-wrap:focus-within {
  border-bottom-color: #ffb02e;
}
#menu-name {
  appearance: none;
  background: transparent;
  border: 0;
  outline: 0;
  color: #fff;
  font: 500 clamp(22px, min(1.78vw, 3.2vh), 34px)/1.12 system-ui, -apple-system, sans-serif;
  letter-spacing: -.02em;
  width: 11ch;
  min-width: 6.5ch;
  max-width: 14.5ch;
  padding: 0;
  caret-color: #ffb02e;
}
#menu-name::placeholder {
  color: rgba(255, 255, 255, .36);
}
.menu-edit-mark {
  width: clamp(16px, 1.05vw, 21px);
  height: clamp(16px, 1.05vw, 21px);
  color: rgba(255, 255, 255, .44);
  flex: none;
  transition: color .22s ease, transform .22s ease;
}
.menu-name-wrap:hover .menu-edit-mark {
  color: rgba(255, 255, 255, .82);
}
.menu-name-wrap:focus-within .menu-edit-mark {
  color: #ffb02e;
  transform: scale(1.08);
}

/* ---- Floating two-column studio grid: vertical category rail + floating choices ---- */
.menu-studio {
  pointer-events: auto;
  margin: auto 0;
  padding: clamp(12px, 2vh, 24px) 0;
  display: grid;
  grid-template-columns: clamp(98px, 7.6vw, 146px) 1fr;
  gap: clamp(18px, 2.2vw, 42px);
  align-items: start;
}

.menu-cats {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: clamp(2px, .45vh, 6px);
  padding-left: clamp(16px, 1.15vw, 22px);
}
.menu-cats::before {
  content: '';
  position: absolute;
  left: 1px;
  top: 8px;
  bottom: 8px;
  width: 1px;
  background: rgba(255, 255, 255, .14);
}
.menu-cat-line {
  position: absolute;
  left: 0;
  top: 0;
  width: 3px;
  height: 30px;
  border-radius: 3px;
  background: #ffb02e;
  box-shadow: 0 0 14px rgba(255, 176, 46, .62);
  pointer-events: none;
  transition:
    transform .44s cubic-bezier(.34, 1.48, .64, 1),
    height .32s cubic-bezier(.22, 1, .36, 1),
    width .32s cubic-bezier(.22, 1, .36, 1);
}
.menu-cat {
  appearance: none;
  border: 0;
  background: transparent;
  text-align: left;
  color: rgba(255, 255, 255, .48);
  font: 500 clamp(15px, min(1.08vw, 2vh), 21px)/1.15 system-ui, -apple-system, sans-serif;
  letter-spacing: -.01em;
  min-height: clamp(36px, 4.3vh, 48px);
  padding: 0;
  cursor: pointer;
  transition: color .24s ease, transform .34s cubic-bezier(.22, 1, .36, 1);
}
.menu-cat:hover {
  color: rgba(255, 255, 255, .86);
  transform: translateX(3px);
}
.menu-cat[aria-selected='true'] {
  color: #fff;
  font-weight: 700;
  transform: translateX(6px);
}
.menu-cat:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 4px;
  border-radius: 6px;
}

/* ---- Floating option column (no box) ---- */
.menu-options {
  display: flex;
  flex-direction: column;
  gap: clamp(14px, 1.9vh, 22px);
  padding-top: clamp(2px, .35vh, 5px);
  animation: menuOptIn .28s cubic-bezier(.22, 1, .36, 1);
}
@keyframes menuOptIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.menu-chosen {
  margin: 0;
  font: 600 clamp(20px, min(1.62vw, 3vh), 31px)/1.08 system-ui, -apple-system, sans-serif;
  letter-spacing: -.022em;
  color: #fff;
  text-shadow: 0 2px 18px rgba(0, 0, 0, .45);
}

.menu-row {
  display: flex;
  flex-wrap: wrap;
  gap: clamp(10px, .82vw, 15px);
  align-items: center;
}

/* Large round colour swatches */
.menu-swatch {
  appearance: none;
  position: relative;
  width: clamp(42px, min(2.95vw, 5.2vh), 56px);
  height: clamp(42px, min(2.95vw, 5.2vh), 56px);
  padding: 0;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, .20);
  cursor: pointer;
  background: var(--swatch, #555);
  box-shadow:
    inset 0 2px 6px rgba(255, 255, 255, .22),
    inset 0 -4px 8px rgba(0, 0, 0, .38),
    0 6px 18px rgba(0, 0, 0, .36);
  transition: transform .26s cubic-bezier(.34, 1.4, .64, 1), border-color .2s ease, box-shadow .24s ease;
}
.menu-swatch:hover {
  transform: scale(1.1);
  border-color: rgba(255, 255, 255, .64);
}
.menu-swatch[aria-pressed='true'] {
  transform: scale(1.12);
  border-color: #ffb02e;
  box-shadow:
    0 0 0 3px rgba(255, 176, 46, .34),
    inset 0 2px 6px rgba(255, 255, 255, .28),
    0 8px 22px rgba(0, 0, 0, .46);
}
.menu-swatch:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 4px;
}
.menu-swatch-stripe {
  position: absolute;
  left: 50%;
  top: 5px;
  bottom: 5px;
  width: clamp(6px, .42vw, 8px);
  transform: translateX(-50%);
  border-radius: 4px;
  background: var(--stripe, transparent);
  pointer-events: none;
  opacity: .94;
}

/* Drawn inline SVG silhouette choices */
.menu-sil {
  appearance: none;
  position: relative;
  width: clamp(48px, min(3.35vw, 6vh), 64px);
  height: clamp(48px, min(3.35vw, 6vh), 64px);
  padding: 0;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, .18);
  background: rgba(18, 15, 12, .42);
  color: rgba(255, 255, 255, .78);
  cursor: pointer;
  display: inline-grid;
  place-items: center;
  box-shadow: 0 6px 18px rgba(0, 0, 0, .30);
  transition:
    transform .26s cubic-bezier(.34, 1.4, .64, 1),
    border-color .2s ease,
    background .2s ease,
    color .2s ease,
    box-shadow .24s ease;
}
.menu-sil svg {
  width: 64%;
  height: 64%;
  display: block;
}
.menu-sil:hover {
  transform: scale(1.08);
  color: #fff;
  background: rgba(34, 28, 22, .62);
  border-color: rgba(255, 255, 255, .48);
}
.menu-sil[aria-pressed='true'] {
  transform: scale(1.1);
  color: #fff;
  background: rgba(255, 176, 46, .20);
  border-color: #ffb02e;
  box-shadow: 0 0 0 3px rgba(255, 176, 46, .26), 0 8px 22px rgba(0, 0, 0, .42);
}
.menu-sil:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 4px;
}

/* ---- Lower-left Play + Random dice dock ---- */
.menu-actions {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: clamp(12px, 1vw, 18px);
}
#menu-play {
  appearance: none;
  border: 0;
  background: #ffb02e;
  color: #14110e;
  font: 700 clamp(18px, min(1.25vw, 2.3vh), 24px)/1 system-ui, -apple-system, sans-serif;
  letter-spacing: -.01em;
  height: clamp(54px, min(3.75vw, 6.8vh), 72px);
  min-width: clamp(176px, 13.5vw, 258px);
  padding: 0 clamp(22px, 1.75vw, 32px);
  border-radius: 999px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: clamp(14px, 1.2vw, 22px);
  box-shadow: 0 14px 36px rgba(255, 176, 46, .34), 0 4px 12px rgba(0, 0, 0, .35);
  transition: transform .26s cubic-bezier(.22, 1, .36, 1), background .2s ease, box-shadow .26s ease;
}
#menu-play:hover {
  background: #ffc052;
  transform: translateY(-2px);
  box-shadow: 0 18px 42px rgba(255, 176, 46, .44), 0 6px 16px rgba(0, 0, 0, .42);
}
#menu-play:active {
  transform: translateY(0) scale(.98);
}
#menu-play:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 3px;
}
.menu-enter {
  font: 600 clamp(11px, .72vw, 13px)/1 system-ui, -apple-system, sans-serif;
  letter-spacing: .06em;
  text-transform: uppercase;
  padding: clamp(5px, .45vh, 7px) clamp(9px, .65vw, 12px);
  border-radius: 999px;
  background: rgba(20, 17, 14, .16);
  color: rgba(20, 17, 14, .78);
}

#menu-random {
  appearance: none;
  width: clamp(54px, min(3.75vw, 6.8vh), 72px);
  height: clamp(54px, min(3.75vw, 6.8vh), 72px);
  padding: 0;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, .18);
  background: rgba(18, 15, 12, .52);
  color: rgba(255, 255, 255, .84);
  cursor: pointer;
  display: inline-grid;
  place-items: center;
  box-shadow: 0 10px 26px rgba(0, 0, 0, .34);
  transition: background .22s ease, border-color .22s ease, color .22s ease, transform .3s cubic-bezier(.34, 1.4, .64, 1);
}
#menu-random svg {
  width: 44%;
  height: 44%;
  transition: transform .36s cubic-bezier(.34, 1.4, .64, 1);
}
#menu-random:hover {
  background: rgba(38, 32, 26, .76);
  border-color: rgba(255, 255, 255, .44);
  color: #fff;
  transform: translateY(-2px);
}
#menu-random:hover svg {
  transform: rotate(18deg);
}
#menu-random:active svg {
  transform: rotate(120deg) scale(.92);
}
#menu-random:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 3px;
}

/* ---- Bottom-right quiet turntable hint ---- */
.menu-turn {
  position: fixed;
  right: clamp(20px, 3vw, 48px);
  bottom: clamp(28px, 4vh, 46px);
  z-index: 20;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  color: rgba(255, 255, 255, .58);
  font: 500 clamp(11px, .72vw, 13px)/1 system-ui, -apple-system, sans-serif;
  letter-spacing: .06em;
  transition: opacity .35s ease, transform .35s cubic-bezier(.22, 1, .36, 1);
}
.menu-turn-btn {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, .16);
  width: clamp(34px, 2.3vw, 42px);
  height: clamp(34px, 2.3vw, 42px);
  border-radius: 50%;
  background: rgba(18, 15, 12, .52);
  color: #fff;
  cursor: pointer;
  display: inline-grid;
  place-items: center;
  transition: background .2s ease, border-color .2s ease, color .2s ease;
}
.menu-turn-btn:hover {
  background: #ffb02e;
  border-color: #ffb02e;
  color: #14110e;
}
.menu-turn-btn:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 2px;
}

/* ---- Top right: purse, light, settings ---- */
.menu-side {
  position: fixed;
  top: clamp(26px, 4.4vh, 56px);
  right: clamp(20px, 3vw, 48px);
  z-index: 20;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  text-shadow: 0 1px 14px rgba(14, 11, 9, .85);
  transition: opacity .35s ease;
}
.menu-side::before {
  content: '';
  position: absolute;
  inset: -90px -80px -70px -130px;
  z-index: -1;
  pointer-events: none;
  background: radial-gradient(ellipse at 72% 38%, rgba(14, 11, 9, .74), rgba(14, 11, 9, 0) 70%);
}
#menu-root.leaving .menu-side { opacity: 0; }
.menu-purse {
  margin: 0 10px 6px 0;
  display: flex;
  align-items: baseline;
  gap: 9px;
}
.menu-purse strong { font-size: clamp(24px, min(1.9vw, 3.4vh), 36px); font-weight: 700; letter-spacing: -.02em; }
.menu-purse span { font-size: 14px; color: rgba(255, 255, 255, .78); }
.menu-light { display: flex; }
.menu-side button {
  appearance: none;
  position: relative;
  min-height: 44px;
  padding: 0 10px;
  border: 0;
  background: none;
  color: rgba(255, 255, 255, .78);
  font: 500 clamp(15px, min(1.02vw, 1.9vh), 18px)/1 system-ui, -apple-system, 'Segoe UI', sans-serif;
  text-shadow: inherit;
  cursor: pointer;
  transition: color .16s ease;
}
.menu-side button:hover { color: #fff; }
.menu-side button:focus-visible { outline: 2px solid #ffb02e; outline-offset: -2px; border-radius: 6px; }
.menu-light [aria-checked='true'] { color: #ffb02e; font-weight: 700; }
.menu-light [aria-checked='true']::after {
  content: '';
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 7px;
  height: 2.5px;
  border-radius: 2px;
  background: #ffb02e;
}

/* ---- Phone portrait: character clear above, floating controls on bottom gradient ---- */
@media (max-width: 780px) and (orientation: portrait) {
  .menu-scrim {
    background:
      linear-gradient(180deg, rgba(14, 11, 9, .72) 0%, rgba(14, 11, 9, 0) 24%, rgba(14, 11, 9, .14) 50%, rgba(14, 11, 9, .86) 72%, rgba(14, 11, 9, .95) 100%);
  }
  .menu-stage {
    width: 100vw;
    padding: max(18px, env(safe-area-inset-top)) 18px calc(18px + env(safe-area-inset-bottom, 0px));
  }
  .menu-title { font-size: clamp(34px, 9.2vw, 46px); }
  .menu-title-light, .menu-title-heavy { display: inline; }
  .menu-identity { margin-top: 8px; }
  #menu-name { font-size: clamp(20px, 5.4vw, 26px); }
  .menu-studio {
    margin: auto 0 14px;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .menu-cats {
    flex-direction: row;
    padding-left: 0;
    padding-bottom: 8px;
    gap: 18px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .menu-cats::-webkit-scrollbar { display: none; }
  .menu-cats::before {
    left: 0; right: 0; top: auto; bottom: 0;
    width: auto; height: 1px;
  }
  .menu-cat-line {
    top: auto;
    bottom: 0;
    height: 3px;
    width: 36px;
  }
  .menu-cat {
    flex: none;
    min-height: 36px;
    font-size: 16px;
    transform: none !important;
  }
  .menu-chosen { font-size: 20px; }
  .menu-options { gap: 10px; }
  .menu-swatch { width: 42px; height: 42px; }
  .menu-sil { width: 46px; height: 46px; }
  .menu-actions { width: 100%; }
  #menu-play { flex: 1; height: 54px; min-width: 0; justify-content: center; }
  .menu-enter { display: none; }
  #menu-random { width: 54px; height: 54px; }
  .menu-turn {
    right: 14px;
    top: max(68px, calc(env(safe-area-inset-top) + 56px));
    bottom: auto;
  }
  .menu-turn span { display: none; }
  .menu-side { top: max(112px, calc(env(safe-area-inset-top) + 100px)); right: 6px; }
  .menu-purse span { display: none; }
  .menu-light { flex-direction: column; align-items: flex-end; }
}

/* ---- Compact landscape phones ---- */
@media (max-height: 540px) {
  .menu-stage {
    width: min(clamp(320px, 46vw, 480px), 100vw);
    padding: 14px 20px;
  }
  .menu-kicker { display: none; }
  .menu-title { font-size: clamp(26px, 6.4vh, 36px); }
  .menu-title-light, .menu-title-heavy { display: inline; }
  .menu-identity { margin-top: 6px; }
  #menu-name { font-size: clamp(18px, 4.4vh, 22px); }
  .menu-studio {
    padding: 6px 0;
    grid-template-columns: 88px 1fr;
    gap: 14px;
  }
  .menu-cat { min-height: 28px; font-size: 14px; }
  .menu-chosen { font-size: 17px; }
  .menu-options { gap: 8px; }
  .menu-row { gap: 8px; }
  .menu-swatch { width: 34px; height: 34px; }
  .menu-sil { width: 38px; height: 38px; }
  #menu-play { height: 44px; min-width: 140px; font-size: 16px; }
  #menu-random { width: 44px; height: 44px; }
  .menu-side { top: 10px; right: 10px; }
  .menu-purse { margin-bottom: 0; }
  .menu-turn { bottom: 14px; right: 16px; }
  .menu-turn span { display: none; }
}

@media (hover: none) and (pointer: coarse) {
  .menu-enter { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  body.sunday-menu-fade :is(#map-hud, #map-big, #settings-btn, #company, #nearby, .visitor, #use, #keys, #social, #touch-ui, #meter),
  #menu-root,
  .menu-stage,
  .menu-cat,
  .menu-cat-line,
  .menu-options,
  .menu-swatch,
  .menu-sil,
  #menu-play,
  #menu-random,
  #menu-random svg,
  .menu-turn {
    transition: none !important;
    animation: none !important;
  }
}
`
