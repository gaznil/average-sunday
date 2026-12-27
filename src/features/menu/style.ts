// Open-world character select styles: calm large type, near-black glass, single mango accent, exact spacing, smooth springs.
export const MENU_STYLE = `
body.menu-open #keys,
body.menu-open #use,
body.menu-open #company,
body.menu-open #nearby,
body.menu-open #calm {
  opacity: 0 !important;
  pointer-events: none !important;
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
  transition: opacity .52s cubic-bezier(.22, 1, .36, 1);
}
#menu-root[hidden] { display: none; }
#menu-root.leaving {
  opacity: 0;
  pointer-events: none;
}
#menu-root.leaving .menu-stage {
  transform: translateX(-28px);
}
#menu-root.leaving .menu-turn {
  opacity: 0;
  transform: translateY(10px);
}

/* Soft atmospheric scrim: keeps the real 3D junction open while anchoring typography with depth. */
.menu-scrim {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 68% 72% at 64% 46%, rgba(255, 176, 46, .06) 0%, rgba(20, 17, 14, 0) 62%),
    linear-gradient(90deg, rgba(20, 17, 14, .84) 0%, rgba(20, 17, 14, .54) 30%, rgba(20, 17, 14, .12) 54%, rgba(20, 17, 14, 0) 72%),
    linear-gradient(0deg, rgba(20, 17, 14, .62) 0%, rgba(20, 17, 14, 0) 24%);
}

.menu-stage {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: clamp(26px, 4vh, 48px) clamp(24px, 3.8vw, 56px);
  box-sizing: border-box;
  max-width: 470px;
  transition: transform .52s cubic-bezier(.22, 1, .36, 1);
}

.menu-head {
  pointer-events: auto;
}
.menu-kicker {
  margin: 0 0 8px;
  font: 600 11px/1.2 system-ui, -apple-system, sans-serif;
  letter-spacing: .24em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, .52);
}
.menu-title {
  margin: 0;
  font: 300 clamp(32px, 3.8vw, 48px)/1.04 system-ui, -apple-system, sans-serif;
  letter-spacing: -.028em;
  color: #fff;
}

/* Calm inline character nameplate — never a white web form box. */
.menu-identity {
  margin-top: 18px;
  display: flex;
  align-items: center;
  gap: 10px;
}
.menu-name-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, .18);
  padding: 2px 2px 5px;
  transition: border-color .25s ease;
}
.menu-name-wrap:hover {
  border-bottom-color: rgba(255, 255, 255, .42);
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
  font: 500 20px/1.2 system-ui, -apple-system, sans-serif;
  letter-spacing: -.01em;
  width: 11.5ch;
  min-width: 7ch;
  max-width: 15ch;
  padding: 0;
  caret-color: #ffb02e;
}
#menu-name::placeholder {
  color: rgba(255, 255, 255, .36);
}
.menu-edit-mark {
  width: 14px;
  height: 14px;
  color: rgba(255, 255, 255, .38);
  flex: none;
  transition: color .2s ease;
}
.menu-name-wrap:focus-within .menu-edit-mark {
  color: #ffb02e;
}
.menu-summary {
  margin: 7px 0 0;
  font: 400 13px/1.35 system-ui, -apple-system, sans-serif;
  color: rgba(255, 255, 255, .52);
  letter-spacing: .01em;
}

/* Character Studio Rail */
.menu-studio {
  pointer-events: auto;
  margin: auto 0;
  padding: 18px 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.menu-cats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.menu-cat {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, .09);
  background: rgba(20, 17, 14, .68);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: rgba(255, 255, 255, .74);
  font: 500 13px/1 system-ui, -apple-system, sans-serif;
  letter-spacing: .02em;
  min-height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  cursor: pointer;
  transition: background .24s cubic-bezier(.22, 1, .36, 1),
    color .24s cubic-bezier(.22, 1, .36, 1),
    border-color .24s ease,
    transform .24s cubic-bezier(.22, 1, .36, 1);
}
.menu-cat:hover {
  color: #fff;
  background: rgba(42, 35, 29, .82);
  border-color: rgba(255, 255, 255, .2);
}
.menu-cat[aria-selected='true'] {
  background: #ffb02e;
  border-color: #ffb02e;
  color: #14110e;
  font-weight: 600;
}
.menu-cat:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 2px;
}

/* Option glass tray */
.menu-tray {
  background: rgba(20, 17, 14, .72);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  border: 1px solid rgba(255, 255, 255, .08);
  border-radius: 24px;
  padding: 18px 18px 20px;
  box-shadow: 0 22px 48px rgba(0, 0, 0, .36);
  display: flex;
  flex-direction: column;
  gap: 14px;
  animation: menuTrayIn .28s cubic-bezier(.22, 1, .36, 1);
}
@keyframes menuTrayIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.menu-group-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font: 600 11px/1 system-ui, -apple-system, sans-serif;
  letter-spacing: .16em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, .48);
}
.menu-group-val {
  color: rgba(255, 255, 255, .86);
  letter-spacing: .04em;
  text-transform: none;
  font-weight: 500;
  font-size: 13px;
}

.menu-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.menu-pill {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, .1);
  background: rgba(255, 255, 255, .05);
  color: rgba(255, 255, 255, .86);
  font: 500 14px/1 system-ui, -apple-system, sans-serif;
  min-height: 42px;
  padding: 0 15px;
  border-radius: 999px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: background .2s cubic-bezier(.22, 1, .36, 1),
    border-color .2s ease,
    color .2s ease,
    transform .2s cubic-bezier(.22, 1, .36, 1);
}
.menu-pill:hover {
  background: rgba(255, 255, 255, .12);
  border-color: rgba(255, 255, 255, .24);
  transform: translateY(-1px);
}
.menu-pill[aria-pressed='true'] {
  background: rgba(255, 176, 46, .16);
  border-color: #ffb02e;
  color: #fff;
}
.menu-pill:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 2px;
}
.menu-pill-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, .25);
  flex: none;
}

.menu-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 11px;
}
.menu-swatch {
  appearance: none;
  position: relative;
  width: 42px;
  height: 42px;
  padding: 0;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, .16);
  cursor: pointer;
  background: var(--swatch, #555);
  box-shadow: inset 0 2px 5px rgba(255, 255, 255, .22), inset 0 -3px 6px rgba(0, 0, 0, .34), 0 4px 12px rgba(0, 0, 0, .28);
  transition: transform .24s cubic-bezier(.22, 1, .36, 1), border-color .2s ease, box-shadow .24s ease;
}
.menu-swatch:hover {
  transform: scale(1.1);
  border-color: rgba(255, 255, 255, .52);
}
.menu-swatch[aria-pressed='true'] {
  transform: scale(1.12);
  border-color: #ffb02e;
  box-shadow: 0 0 0 3px rgba(255, 176, 46, .28), inset 0 2px 5px rgba(255, 255, 255, .26), 0 6px 16px rgba(0, 0, 0, .38);
}
.menu-swatch:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 3px;
}
.menu-swatch-stripe {
  position: absolute;
  left: 50%;
  top: 4px;
  bottom: 4px;
  width: 6px;
  transform: translateX(-50%);
  border-radius: 3px;
  background: var(--stripe, transparent);
  pointer-events: none;
  opacity: .92;
}

/* Primary Play Dock */
.menu-actions {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 12px;
}
#menu-play {
  appearance: none;
  border: 0;
  background: #ffb02e;
  color: #14110e;
  font: 700 16px/1 system-ui, -apple-system, sans-serif;
  letter-spacing: .01em;
  min-height: 52px;
  padding: 0 34px;
  border-radius: 999px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  box-shadow: 0 12px 32px rgba(255, 176, 46, .30);
  transition: transform .26s cubic-bezier(.22, 1, .36, 1),
    background .2s ease,
    box-shadow .26s ease;
}
#menu-play:hover {
  background: #ffc052;
  transform: translateY(-2px);
  box-shadow: 0 16px 38px rgba(255, 176, 46, .40);
}
#menu-play:active {
  transform: translateY(0) scale(.98);
}
#menu-play:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 3px;
}

.menu-ghost {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, .14);
  background: rgba(20, 17, 14, .72);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: rgba(255, 255, 255, .88);
  font: 500 14px/1 system-ui, -apple-system, sans-serif;
  min-height: 52px;
  padding: 0 18px;
  border-radius: 999px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: background .22s ease, border-color .22s ease, transform .22s cubic-bezier(.22, 1, .36, 1);
}
.menu-ghost:hover {
  background: rgba(42, 35, 29, .86);
  border-color: rgba(255, 255, 255, .3);
  transform: translateY(-1px);
}
.menu-ghost:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 2px;
}

/* Bottom-right turntable cue + accessible rotate buttons */
.menu-turn {
  position: fixed;
  right: clamp(20px, 3vw, 44px);
  bottom: clamp(24px, 3.6vh, 42px);
  z-index: 20;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px 6px 14px;
  border-radius: 999px;
  background: rgba(20, 17, 14, .68);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, .08);
  color: rgba(255, 255, 255, .64);
  font: 500 12px/1 system-ui, -apple-system, sans-serif;
  letter-spacing: .04em;
  transition: opacity .35s ease, transform .35s cubic-bezier(.22, 1, .36, 1);
}
.menu-turn-btn {
  appearance: none;
  border: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, .08);
  color: #fff;
  cursor: pointer;
  display: inline-grid;
  place-items: center;
  transition: background .2s ease, color .2s ease;
}
.menu-turn-btn:hover {
  background: #ffb02e;
  color: #14110e;
}
.menu-turn-btn:focus-visible {
  outline: 2px solid #ffb02e;
  outline-offset: 2px;
}

/* Portrait & phone layout: keep character clear in the upper half, studio controls cleanly docked below. */
@media (max-width: 780px) {
  .menu-scrim {
    background:
      linear-gradient(180deg, rgba(20, 17, 14, .68) 0%, rgba(20, 17, 14, 0) 24%, rgba(20, 17, 14, .18) 52%, rgba(20, 17, 14, .88) 76%, rgba(20, 17, 14, .95) 100%);
  }
  .menu-stage {
    max-width: none;
    padding: 18px 16px calc(18px + env(safe-area-inset-bottom, 0px));
  }
  .menu-title { font-size: 28px; }
  .menu-identity { margin-top: 8px; }
  #menu-name { font-size: 17px; }
  .menu-summary { display: none; }
  .menu-studio {
    margin: auto 0 12px;
    padding: 0;
    gap: 10px;
  }
  .menu-cats {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    padding-bottom: 2px;
  }
  .menu-cats::-webkit-scrollbar { display: none; }
  .menu-cat { flex: none; min-height: 40px; }
  .menu-tray {
    padding: 14px;
    border-radius: 20px;
    gap: 10px;
  }
  .menu-pill { min-height: 40px; padding: 0 13px; font-size: 13px; }
  .menu-swatch { width: 40px; height: 40px; }
  .menu-actions { width: 100%; }
  #menu-play { flex: 1; justify-content: center; }
  .menu-turn {
    right: 14px;
    top: 66px;
    bottom: auto;
    padding: 4px;
  }
  .menu-turn span { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  #menu-root,
  .menu-stage,
  .menu-cat,
  .menu-pill,
  .menu-swatch,
  #menu-play,
  .menu-ghost,
  .menu-turn,
  .menu-tray {
    transition: none !important;
    animation: none !important;
  }
}
`
