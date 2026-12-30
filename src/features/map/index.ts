// Bottom-left tilted minimap + full-screen M big map on one shared static canvas, plus the shared V view switch.
import { MathUtils } from 'three/webgpu'
import type { Feature, Game, Live } from '../../core/feature.ts'
import { loadMapModel, locationAt, type MapPlace, type PoiKind } from './data.ts'
import { drawStaticMap, MAP_CSS, MAP_EXTENT, PX_PER_M, worldToCanvasX, worldToCanvasY } from './render.ts'
import { createWest, EAST, WEST } from './west.ts'
import { knows, learn } from '../../core/settings.ts'
import { createView } from './view.ts'
import { walkIns } from '../../world/buildings/shells.ts'
import { SHOP_NAMES } from '../../world/buildings/names.ts'
import { map as streetMap } from '../../world/street/geo.ts'

const STYLE = `
#map-hud{position:fixed;left:max(22px,env(safe-area-inset-left));bottom:max(22px,env(safe-area-inset-bottom));z-index:10;display:flex;flex-direction:column;align-items:flex-start;gap:17px;
  pointer-events:none;font:500 13px/1.25 system-ui;--mini-size:clamp(150px,12vw,232px)}
#map-hud[hidden]{display:none}
#map-banner{max-width:calc(var(--mini-size) + 48px);padding:0 4px;display:flex;flex-direction:column;gap:2px;color:#fff;
  text-shadow:0 1px 4px rgba(0,0,0,.92),0 0 12px rgba(0,0,0,.62);opacity:1;transition:opacity .28s ease}
/* The name of a road comes when it changes, and goes. */
#map-banner.fade{animation:mapBannerIn .38s ease,mapBannerOut .9s ease 6s forwards}
@keyframes mapBannerOut{to{opacity:0}}
#map-expand.known{display:none}
@keyframes mapBannerIn{from{opacity:.15;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
#map-road{color:#ffb02e;font:700 13px/1.22 system-ui;letter-spacing:.015em}
#map-road:empty,#map-place:empty{display:none}
#map-place{color:#ffffffeb;font:500 12px/1.22 system-ui}
#minimap{position:relative;width:var(--mini-size);height:var(--mini-size);pointer-events:auto;cursor:pointer;user-select:none;
  border-radius:50%;background:#131c15;
  box-shadow:0 0 0 1.5px rgba(255,255,255,.32),0 0 0 3.5px rgba(20,17,14,.78),0 16px 38px rgba(0,0,0,.62),0 4px 12px rgba(0,0,0,.42)}
#minimap:focus-visible{outline:3px solid #ffb02e;outline-offset:4px}
#minimap-tilt{position:absolute;inset:0;border-radius:50%;clip-path:circle(50% at 50% 50%);overflow:hidden;
  background:#131c15}
#minimap-plane{position:absolute;inset:-24px;overflow:hidden}
#minimap-vignette{position:absolute;inset:0;border-radius:50%;pointer-events:none;z-index:5;
  background:radial-gradient(circle at 50% 50%,transparent 74%,rgba(10,16,12,.52) 100%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.18),inset 0 0 14px rgba(0,0,0,.32)}
#map-me-mini{position:absolute;left:50%;top:50%;width:68px;height:68px;transform:translate(-50%,-50%);pointer-events:none;z-index:4;
  filter:drop-shadow(0 2px 5px rgba(0,0,0,.78))}
#map-me-mini .map-facing{transform-origin:34px 33px;transform:rotate(var(--facing,0rad))}
#map-north{position:absolute;left:50%;top:0;width:22px;height:22px;transform:translate(-50%,-50%);border-radius:50%;background:#14110ef5;border:1.5px solid #ffb02e;
  color:#ffb02e;font:800 10.5px/1 system-ui;display:grid;place-items:center;pointer-events:none;z-index:6;
  box-shadow:0 2px 8px rgba(0,0,0,.65)}
#map-expand{position:absolute;top:-14px;right:-14px;z-index:7;width:30px;height:30px;border:1.5px solid rgba(255,176,46,.72);
  border-radius:50%;padding:0;background:#14110ef0;color:#fff;font:700 12px/1 system-ui;display:grid;place-items:center;cursor:pointer;
  box-shadow:0 3px 10px rgba(0,0,0,.55);transition:background .18s,transform .15s}
#map-expand:hover{background:#2a2219;transform:scale(1.06)}
#map-expand:focus-visible{outline:3px solid #ffb02e;outline-offset:2px}
#map-expand kbd{color:#ffb02e;font:700 12px/1 system-ui}

#map-world{position:absolute;left:0;top:0;width:${MAP_CSS}px;height:${MAP_CSS}px;transform-origin:0 0;will-change:transform;
  --unrot:0rad;--inv-zoom:1}
#map-canvas{display:block;position:absolute;left:0;top:0;width:${MAP_CSS}px;height:${MAP_CSS}px;pointer-events:none}
#map-me-point,#map-circle-point{position:absolute;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none}
.map-poi,.map-scooter,.map-other,#map-me-big{position:absolute;left:0;top:0;pointer-events:none;will-change:transform}
.map-poi{width:17px;height:17px;border-radius:50%;display:grid;place-items:center;border:1.5px solid #14110e;
  box-shadow:0 1px 4px #000a;transform:translate(-50%,-50%) rotate(var(--unrot)) scale(var(--inv-zoom))}
.map-poi svg{width:10px;height:10px;display:block}
.map-poi.fuel{background:#ff8c2e;color:#14110e}
.map-poi.food{background:#ffb02e;color:#14110e}
.map-poi.bus{background:#4db8e8;color:#0a1c26}
.map-poi.bank{background:#4ec98b;color:#0a2216}
.map-poi.tea{background:#ffb02e;color:#14110e;border:1.5px solid #fff;box-shadow:0 0 0 2px #ffb02e7a,0 1px 5px #000c;z-index:4}
.map-scooter{width:10px;height:10px;border-radius:50%;background:#ffb02e;border:2px solid #14110e;
  box-shadow:0 0 0 2px #ffb02e55,0 1px 4px #000b;z-index:2}
.map-other{width:11px;height:11px;border-radius:50%;background:#7ce4ff;border:2px solid #14110e;
  box-shadow:0 0 0 2px #7ce4ff44,0 1px 4px #000b;z-index:3}
.map-other.speaking{box-shadow:0 0 0 4px #ffb02e99,0 1px 4px #000b}
#map-me-big{width:28px;height:28px;z-index:5;display:none;filter:drop-shadow(0 2px 5px #000c)}
#map-world.big #map-me-big{display:block}
#map-world.big .map-poi{width:20px;height:20px;pointer-events:auto}
#map-world.big .map-poi svg{width:12px;height:12px}

#map-labels{position:absolute;inset:0;pointer-events:none;display:none}
#map-world.big #map-labels{display:block}
.map-lbl{position:absolute;left:0;top:0;white-space:nowrap;padding:2px 6px;border-radius:8px;background:#14110ed6;
  color:#ffffffeb;font:600 11px/1.2 system-ui;border:1px solid #ffffff1c;
  transform:translate(-50%,-125%) scale(var(--inv-zoom));transform-origin:50% 100%;text-shadow:0 1px 2px #000}
.map-lbl.major{background:#14110eed;color:#fff;font-weight:700;font-size:12px;border-color:#ffb02e44}
.map-lbl.tea{background:#14110ef5;color:#ffb02e;font-weight:700;font-size:12px;border-color:#ffb02e88}
.map-lbl.road{background:#14110ef0;color:#ffb02e;font:700 11px/1.2 system-ui;border:1px solid #ffb02e66;
  transform:translate(-50%,-50%) scale(var(--inv-zoom));transform-origin:50% 50%}

#map-big{position:fixed;inset:0;z-index:20;display:grid;place-items:center;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));box-sizing:border-box;
  background:rgba(12,11,10,.56);backdrop-filter:blur(4px);font:500 14px/1.3 system-ui;color:#fff;animation:mapOpen .2s ease}
#map-big[hidden]{display:none}
@keyframes mapOpen{from{opacity:0;transform:scale(.98)}to{opacity:1;transform:scale(1)}}
#map-big-card{width:min(92vw,86vh);height:min(86vh,92vw);display:flex;flex-direction:column;border-radius:26px;
  background:#14110ef5;border:1px solid #ffb02e48;box-shadow:0 24px 64px rgba(0,0,0,.78);overflow:hidden}
#map-big-head{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #ffffff18;flex-wrap:wrap}
#map-big-head h2{margin:0;font:700 17px/1.2 system-ui;color:#fff}
#map-big-loc{font:600 13px/1.2 system-ui;color:#ffb02e;margin-right:auto}
#map-big-controls{display:flex;align-items:center;gap:6px}
#map-big-controls button{height:36px;min-width:36px;border:0;border-radius:18px;padding:0 12px;background:#ffffff14;
  color:#fff;font:600 13px/1 system-ui;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}
#map-big-controls button:hover{background:#ffffff24}
#map-big-controls button:focus-visible{outline:3px solid #ffb02e;outline-offset:2px}
#map-big-controls .close{background:#ffb02e;color:#1d1303;font-weight:700}
#map-big-controls .close:hover{background:#ffc157}
#map-big-frame{position:relative;flex:1;overflow:hidden;background:#0f1711;cursor:grab;touch-action:none}
#map-big-frame:active{cursor:grabbing}
#map-big-compass{position:absolute;top:14px;right:14px;z-index:8;width:42px;height:42px;border-radius:50%;
  background:#14110ee8;border:1.5px solid #ffb02e88;display:flex;flex-direction:column;align-items:center;justify-content:center;
  pointer-events:none;color:#ffb02e;font:800 12px/1 system-ui;box-shadow:0 4px 14px #0008}
#map-big-compass svg{width:14px;height:14px;fill:#ffb02e;margin-bottom:1px}
#map-big-foot{display:flex;align-items:center;flex-wrap:wrap;gap:10px 14px;padding:10px 16px;border-top:1px solid #ffffff18;
  font:500 12px/1 system-ui;color:#ffffffcc}
#map-big-foot .item{display:inline-flex;align-items:center;gap:6px}
#map-big-foot .dot{width:10px;height:10px;border-radius:50%;display:inline-block}
@media (pointer:coarse){#map-big .key{display:none}}
#map-big-foot .credit{margin-left:auto;color:#ffffff80;font-size:11px}

@media (max-width:620px){
  #map-hud{left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));--mini-size:150px}
  #map-banner{max-width:196px}
}
/* On phones the bottom left corner belongs to the thumb stick. */
/* A finger opens the map by touching it. */
body.sunday-touch{-webkit-tap-highlight-color:transparent}
body.sunday-touch #map-expand{display:none}
body.sunday-touch #map-hud{top:calc(max(12px,env(safe-area-inset-top)) + 54px);bottom:auto;left:max(12px,env(safe-area-inset-left));flex-direction:column-reverse;gap:10px;--mini-size:clamp(94px,16dvh,118px)}
body.sunday-touch #map-banner{max-width:170px}
@media (orientation:landscape) and (max-height:520px){
  body.sunday-touch #map-hud{top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));flex-direction:row-reverse;align-items:flex-start;gap:10px;--mini-size:clamp(74px,25dvh,104px)}
  body.sunday-touch #map-north{width:18px;height:18px;font-size:9.5px}
  body.sunday-touch #map-banner{max-width:min(28vw,175px);padding-top:4px}
}
/* The large map takes the whole phone: two fingers make it larger, one moves it. */
@media (max-width:620px),(max-height:520px){
  #map-big{padding:0}
  #map-big-card{width:100%;height:100%;border:0;border-radius:0}
  #map-big-head{position:absolute;z-index:9;top:0;left:0;right:0;border:0;pointer-events:none;flex-wrap:nowrap;
    padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 10px max(12px,env(safe-area-inset-left));background:linear-gradient(#0f1711fa 64%,#0f171100)}
  #map-big-head h2,#map-big-foot .item,#map-big-compass{display:none}
  #map-big-loc{font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis}
  #map-big-controls{pointer-events:auto}
  #map-big-controls button{height:44px;min-width:44px;border-radius:22px;background:#14110eed;font-size:15px}
  #map-big-foot{position:absolute;z-index:9;bottom:env(safe-area-inset-bottom);right:0;border:0;padding:6px 12px;pointer-events:none}
}
/* Seen from far, only the large names; the others come closer up. */
#map-world.far .map-lbl:not(.major,.road,.tea){display:none}
@media (prefers-reduced-motion:reduce){
  #map-banner,#map-banner.fade,#map-big,#map-expand{animation:none;transition:none}
}`

const POI_SVG: Record<PoiKind, string> = {
  fuel: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M3 2h6v12H3V2Zm1.5 2v3h3V4h-3ZM10.5 4.5l2 1.8V11a1.5 1.5 0 0 1-3 0V8.5h1.2V11a.3.3 0 0 0 .6 0V7l-.8-.7V4.5Z"/></svg>',
  food: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4.2 2v4.6a1.6 1.6 0 0 0 1 1.5V14h1.4V8.1a1.6 1.6 0 0 0 1-1.5V2H6.5v3.5h-.7V2H4.2Zm6.4 0c-1.2.4-2 1.9-2 3.8 0 1.4.5 2.4 1.2 2.8V14h1.5V2h-.7Z"/></svg>',
  bus: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2h8a2 2 0 0 1 2 2v7.5a1.5 1.5 0 0 1-1 1.4V14h-1.6v-1H4.6v1H3v-1.1A1.5 1.5 0 0 1 2 11.5V4a2 2 0 0 1 2-2Zm0 2v4h8V4H4Zm1.5 6a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm5 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>',
  bank: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 2 2 5.2V6.5h12V5.2L8 2ZM3.2 7.5V12H2v1.5h12V12h-1.2V7.5h-1.5V12H9.6V7.5H8.2V12H6.4V7.5H4.7V12H3.2V7.5Z"/></svg>',
}
const TEA_SVG = '<svg viewBox="0 0 16 16"><path fill="currentColor" d="M3 6h7.5v3.8a3.2 3.2 0 0 1-3.2 3.2H6.2A3.2 3.2 0 0 1 3 9.8V6Zm7.5 1h1.3a1.7 1.7 0 0 1 0 3.4h-1.3V9.1h1.2a.5.5 0 0 0 0-1h-1.2V7Z"/><path fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" d="M5.2 2.4c.5.7.5 1.4 0 2.1M8.2 2.4c.5.7.5 1.4 0 2.1"/></svg>'

const ARROW_MINI = '<svg viewBox="0 0 68 68" aria-hidden="true"><defs><radialGradient id="map-cone-grad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff" stop-opacity=".42"/><stop offset="65%" stop-color="#fff" stop-opacity=".14"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><path d="M34 34 15 6a34 34 0 0 1 38 0Z" fill="url(#map-cone-grad)"/><path class="map-facing" d="M34 22 42 40 34 36.2 26 40Z" fill="#ffffff" stroke="#14110e" stroke-width="2.1" stroke-linejoin="round"/></svg>'
const ARROW_BIG = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4 25 26 16 21.4 7 26Z" fill="#ffffff" stroke="#14110e" stroke-width="2.4" stroke-linejoin="round"/></svg>'

const MAX_OTHERS = 8

function selectBigLabels(places: readonly MapPlace[], reserved: readonly { x: number; z: number; text: string }[]): MapPlace[] {
  const placed: { x: number; y: number; w: number; h: number }[] = reserved.map(r => ({
    x: worldToCanvasX(r.x),
    y: worldToCanvasY(r.z),
    w: Math.min(180, 20 + r.text.length * 5.8),
    h: 20,
  }))
  const chosen: MapPlace[] = []
  for (const p of places) {
    if (Math.hypot(p.x, p.z) > MAP_EXTENT - 14) continue
    const x = worldToCanvasX(p.x), y = worldToCanvasY(p.z)
    const w = Math.min(130, 18 + p.name.length * 5.6), h = 18
    const collides = placed.some(o => Math.abs(o.x - x) < (o.w + w) * 0.44 && Math.abs(o.y - y) < (o.h + h) * 0.68)
    if (collides) continue
    placed.push({ x, y, w, h })
    chosen.push(p)
  }
  return chosen
}

function createMapFeature(game: Game): Live {
  const viewSwitch = createView(game)
  const model = loadMapModel()

  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)

  // ---- Shared map world (ONE canvas drawn once per DPR + dynamic markers) ----
  const worldEl = document.createElement('div')
  worldEl.id = 'map-world'
  const canvas = document.createElement('canvas')
  canvas.id = 'map-canvas'
  worldEl.append(canvas)

  let drawnDpr = 0
  let draws = 0
  function ensureCanvas(): void {
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1))
    if (dpr === drawnDpr) return
    drawnDpr = dpr
    draws++
    drawStaticMap(canvas, model, dpr)
  }
  ensureCanvas()

  // Walk-in tea shop markers from registered walk-ins (zero per-frame work).
  const walkInShops: { id: number; name: string; x: number; z: number }[] = []
  for (const [buildingId, wallIdx] of walkIns) {
    const shop = SHOP_NAMES.find(s => s.wall[0] === buildingId)
    const bld = streetMap.buildings.find(b => b.buildingId === buildingId)
    const w = bld?.walls[wallIdx]
    if (!w) continue
    walkInShops.push({
      id: buildingId,
      name: shop?.name ?? 'Tea Shop',
      x: (w.a.x + w.b.x) * 0.5,
      z: (w.a.z + w.b.z) * 0.5,
    })
  }

  // Static POI icons positioned in world canvas pixels (upright via CSS variable --unrot)
  const poisLayer = document.createElement('div')
  poisLayer.id = 'map-pois'
  for (const poi of model.pois) {
    if (poi.kind === 'food' && walkInShops.some(s => Math.hypot(s.x - poi.x, s.z - poi.z) < 6)) continue
    const el = document.createElement('span')
    el.className = `map-poi ${poi.kind}`
    el.style.left = `${worldToCanvasX(poi.x).toFixed(2)}px`
    el.style.top = `${worldToCanvasY(poi.z).toFixed(2)}px`
    el.innerHTML = POI_SVG[poi.kind]
    el.title = poi.name
    el.setAttribute('aria-label', poi.name)
    poisLayer.append(el)
  }
  walkInShops.forEach(shop => {
    const el = document.createElement('span')
    if (shop.id === 1130886743) el.id = 'map-hotel'
    el.className = 'map-poi tea'
    el.dataset.walkin = String(shop.id)
    el.style.left = `${worldToCanvasX(shop.x).toFixed(2)}px`
    el.style.top = `${worldToCanvasY(shop.z).toFixed(2)}px`
    el.innerHTML = TEA_SVG
    el.title = `${shop.name} · Tea shop`
    el.setAttribute('aria-label', `${shop.name} · Tea shop`)
    poisLayer.append(el)
  })
  worldEl.append(poisLayer)

  // Free scooter markers (created once, updated only when moved)
  const scooterEls = game.ride.scooters.map((_, i) => {
    const el = document.createElement('span')
    el.className = 'map-scooter'
    el.title = `Free scooter ${i + 1}`
    worldEl.append(el)
    return { el, x: NaN, z: NaN, hidden: false }
  })

  // Pooled markers for up to 8 online players (zero per-frame DOM allocations)
  const otherEls = Array.from({ length: MAX_OTHERS }, () => {
    const el = document.createElement('span')
    el.className = 'map-other'
    el.hidden = true
    worldEl.append(el)
    return { el, x: NaN, z: NaN, hidden: true, speaking: false, name: '' }
  })

  // Player arrow on the big map + lightweight point markers for real DOM position verification
  const meBig = document.createElement('span')
  meBig.id = 'map-me-big'
  meBig.innerHTML = ARROW_BIG
  const mePoint = document.createElement('span')
  mePoint.id = 'map-me-point'
  const circlePoint = document.createElement('span')
  circlePoint.id = 'map-circle-point'
  circlePoint.style.transform = `translate(${(worldToCanvasX(0) - 1).toFixed(2)}px,${(worldToCanvasY(0) - 1).toFixed(2)}px)`
  worldEl.append(meBig, mePoint, circlePoint)

  // Big map label layer (all OSM road names + place names, hidden in minimap)
  const labelsLayer = document.createElement('div')
  labelsLayer.id = 'map-labels'
  const reservedLabels: { x: number; z: number; text: string }[] = []
  if (model.circle?.name) {
    const cLbl = document.createElement('span')
    cLbl.className = 'map-lbl road'
    cLbl.style.left = `${worldToCanvasX(0).toFixed(2)}px`
    cLbl.style.top = `${worldToCanvasY(0).toFixed(2)}px`
    cLbl.textContent = model.circle.name
    labelsLayer.append(cLbl)
    reservedLabels.push({ x: 0, z: 0, text: model.circle.name })
  }
  for (const rl of model.roadLabels) {
    const el = document.createElement('span')
    el.className = 'map-lbl road'
    el.style.left = `${worldToCanvasX(rl.x).toFixed(2)}px`
    el.style.top = `${worldToCanvasY(rl.z).toFixed(2)}px`
    el.textContent = rl.text
    labelsLayer.append(el)
    reservedLabels.push({ x: rl.x, z: rl.z, text: rl.text })
  }
  for (const shop of walkInShops) {
    const text = `${shop.name} · Tea`
    const el = document.createElement('span')
    el.className = 'map-lbl tea'
    el.style.left = `${worldToCanvasX(shop.x).toFixed(2)}px`
    el.style.top = `${worldToCanvasY(shop.z).toFixed(2)}px`
    el.textContent = text
    labelsLayer.append(el)
    reservedLabels.push({ x: shop.x, z: shop.z, text })
  }
  const bigPlaceLabels = selectBigLabels(model.places, reservedLabels)
  for (const pl of bigPlaceLabels) {
    const el = document.createElement('span')
    el.className = pl.priority >= 4 ? 'map-lbl major' : 'map-lbl'
    el.style.left = `${worldToCanvasX(pl.x).toFixed(2)}px`
    el.style.top = `${worldToCanvasY(pl.z).toFixed(2)}px`
    el.textContent = pl.name
    labelsLayer.append(el)
  }
  const west = createWest()
  worldEl.prepend(west.picture)
  labelsLayer.append(west.label)
  worldEl.append(labelsLayer)

  // ---- Bottom-left minimap HUD ----
  const hud = document.createElement('div')
  hud.id = 'map-hud'
  const banner = document.createElement('div')
  banner.id = 'map-banner'
  banner.setAttribute('aria-live', 'polite')
  const roadEl = document.createElement('div')
  roadEl.id = 'map-road'
  const placeEl = document.createElement('div')
  placeEl.id = 'map-place'
  banner.append(roadEl, placeEl)

  const mini = document.createElement('div')
  mini.id = 'minimap'
  mini.setAttribute('role', 'button')
  mini.tabIndex = 0
  mini.setAttribute('aria-label', 'Open full map (M)')
  const tilt = document.createElement('div')
  tilt.id = 'minimap-tilt'
  const plane = document.createElement('div')
  plane.id = 'minimap-plane'
  plane.append(worldEl)
  const vignette = document.createElement('div')
  vignette.id = 'minimap-vignette'
  const meMini = document.createElement('span')
  meMini.id = 'map-me-mini'
  meMini.innerHTML = ARROW_MINI
  tilt.append(plane, meMini, vignette)

  const northEl = document.createElement('span')
  northEl.id = 'map-north'
  northEl.textContent = 'N'
  northEl.setAttribute('aria-hidden', 'true')

  const expandBtn = document.createElement('button')
  expandBtn.id = 'map-expand'
  expandBtn.type = 'button'
  expandBtn.title = 'Open map (M)'
  expandBtn.setAttribute('aria-label', 'Open full map (M)')
  expandBtn.innerHTML = '<kbd>M</kbd>'
  expandBtn.classList.toggle('known', knows('M'))

  mini.append(tilt, northEl, expandBtn)
  hud.append(banner, mini)

  // ---- Full-screen Big Map overlay ----
  const big = document.createElement('section')
  big.id = 'map-big'
  big.hidden = true
  big.setAttribute('role', 'dialog')
  big.setAttribute('aria-modal', 'true')
  big.setAttribute('aria-label', 'Caltex junction map')
  big.innerHTML = `
    <div id="map-big-card">
      <div id="map-big-head">
        <h2>Caltex, Kannur</h2>
        <span id="map-big-loc"></span>
        <div id="map-big-controls">
          <button type="button" data-act="out" aria-label="Zoom out">−</button>
          <button type="button" data-act="in" aria-label="Zoom in">+</button>
          <button type="button" data-act="me" aria-label="Center on player">Me</button>
          <button type="button" class="close" data-act="close" aria-label="Close map (M)">Close<span class="key"> · M</span></button>
        </div>
      </div>
      <div id="map-big-frame">
        <div id="map-big-compass" aria-hidden="true">
          <svg viewBox="0 0 16 16"><path d="M8 1 13 14 8 11 3 14Z"/></svg>N
        </div>
      </div>
      <div id="map-big-foot">
        <span class="item"><span class="dot" style="background:#ffffff;border:1px solid #14110e"></span>You</span>
        <span class="item"><span class="dot" style="background:#ffb02e"></span>Scooter</span>
        <span class="item"><span class="dot" style="background:#ff8c2e"></span>Fuel</span>
        <span class="item"><span class="dot" style="background:#ffb02e"></span>Food</span>
        <span class="item"><span class="dot" style="background:#4db8e8"></span>Bus</span>
        <span class="item"><span class="dot" style="background:#4ec98b"></span>Bank</span>
        <span class="credit">© OpenStreetMap contributors</span>
      </div>
    </div>`

  document.body.append(hud, big)

  const bigFrame = big.querySelector<HTMLDivElement>('#map-big-frame')!
  const bigLoc = big.querySelector<HTMLSpanElement>('#map-big-loc')!

  // ---- State (no allocations per frame) ----
  let open = false
  let miniZoom = 1.16
  let bigZoom = 1.0
  let bigPanX = 0 // world x at center of big map
  let bigPanZ = 0 // world z at center of big map
  let miniDirty = true
  let lastMiniX = NaN, lastMiniZ = NaN, lastHeading = NaN, lastZoom = NaN
  let lastTurned = NaN
  let lastBigKey = ''
  let locClock = 1
  let lastLocX = NaN, lastLocZ = NaN
  let shownRoad = ''
  let shownPlace = ''
  const locBuf = { road: '', place: '' }
  let miniW = 0, miniH = 0

  function measureMini(): void {
    if (plane.clientWidth > 0 && plane.clientHeight > 0) {
      miniW = plane.clientWidth
      miniH = plane.clientHeight
      miniDirty = true
    }
  }

  function applyMiniTransform(px: number, pz: number, heading: number, zoom: number): void {
    if (miniW <= 0 || miniH <= 0) measureMini()
    const w = miniW > 0 ? miniW : 278
    const h = miniH > 0 ? miniH : 278
    const cx = worldToCanvasX(px), cy = worldToCanvasY(pz)
    // screen = centre + R(-heading) * zoom * (canvasPoint - playerPoint), as one CSS matrix() with transform-origin 0 0.
    const cos = Math.cos(heading), sin = Math.sin(heading)
    const a = zoom * cos
    const b = -zoom * sin
    const c = zoom * sin
    const d = zoom * cos
    const tx = w * 0.5 - (a * cx + c * cy)
    const ty = h * 0.5 - (b * cx + d * cy)
    worldEl.style.transform = `matrix(${a.toFixed(6)},${b.toFixed(6)},${c.toFixed(6)},${d.toFixed(6)},${tx.toFixed(2)},${ty.toFixed(2)})`
    worldEl.style.setProperty('--unrot', `${heading.toFixed(4)}rad`)
    worldEl.style.setProperty('--inv-zoom', (1 / zoom).toFixed(4))
    mePoint.style.transform = `translate(${(cx - 1).toFixed(2)}px,${(cy - 1).toFixed(2)}px)`

    // North mark rides directly on the circular ring.
    const ux = -sin, uy = -cos
    // In shares of the map, so that it stays on the ring when the screen turns or changes size.
    northEl.style.left = `${(50 + ux * 50).toFixed(1)}%`
    northEl.style.top = `${(50 + uy * 50).toFixed(1)}%`
  }

  /** Where the body or the vehicle points, on the compass. The map turns with the eyes, the arrow with this. */
  function facing(): number {
    const mine = game.ride.phase === 'foot' ? null : game.ride.mine
    return Math.PI - (mine ? mine.yaw : game.person.root.rotation.y)
  }

  function applyBigTransform(force = false): void {
    const fw = bigFrame.clientWidth || 680
    const fh = bigFrame.clientHeight || 580
    const fit = Math.min(fw, fh) / (MAP_CSS * 0.94)
    const z = fit * bigZoom
    const cx = worldToCanvasX(bigPanX)
    const cy = worldToCanvasY(bigPanZ)
    const tx = fw * 0.5 - z * cx
    const ty = fh * 0.5 - z * cy
    const key = `${fw}|${fh}|${z.toFixed(5)}|${tx.toFixed(2)}|${ty.toFixed(2)}`
    if (!force && key === lastBigKey) return
    lastBigKey = key
    worldEl.style.transform = `matrix(${z.toFixed(6)},0,0,${z.toFixed(6)},${tx.toFixed(2)},${ty.toFixed(2)})`
    worldEl.style.setProperty('--unrot', '0rad')
    worldEl.style.setProperty('--inv-zoom', (1 / z).toFixed(4))
    worldEl.classList.toggle('far', z < .72)
  }
  const pixels = () => (Math.min(bigFrame.clientWidth || 680, bigFrame.clientHeight || 580) / (MAP_CSS * 0.94)) * bigZoom * PX_PER_M
  function pan(dx: number, dy: number): void {
    const k = pixels()
    bigPanX = MathUtils.clamp(bigPanX - dx / k, WEST, EAST)
    bigPanZ = MathUtils.clamp(bigPanZ - dy / k, -145, 145)
  }
  /** Larger or smaller around one point of the screen: what lies there stays there. */
  function zoomAt(by: number, x: number, y: number): void {
    const r = bigFrame.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2
    pan(-dx, -dy)
    bigZoom = MathUtils.clamp(bigZoom * by, 0.7, 6)
    pan(dx, dy)
  }

  function setOpen(next: boolean): void {
    if (next === open) return
    open = next
    big.hidden = !open
    worldEl.classList.toggle('big', open)
    if (open) {
      game.input.holds.add('map')
      // On a phone it opens where the player is, close enough to read.
      const phone = matchMedia('(max-width:620px),(max-height:520px)').matches
      bigZoom = phone ? 2.4 : 1.0
      bigPanX = phone || game.player.p.x < -150 ? MathUtils.clamp(game.player.p.x, WEST, EAST) : 0
      bigPanZ = phone || game.player.p.x < -150 ? MathUtils.clamp(game.player.p.z, -145, 145) : 0
      bigFrame.append(worldEl)
      applyBigTransform(true)
      updatePlayerMarkerBig(true)
    } else {
      game.input.holds.delete('map')
      fingers.clear()
      plane.append(worldEl)
      measureMini()
      applyMiniTransform(game.player.p.x, game.player.p.z, game.input.look.heading, miniZoom)
      miniDirty = true
    }
  }

  let lastBigMeX = NaN, lastBigMeZ = NaN, lastBigMeH = NaN
  function updatePlayerMarkerBig(force = false): void {
    const px = game.player.p.x, pz = game.player.p.z, h = facing()
    if (!force && Math.abs(px - lastBigMeX) < 1e-3 && Math.abs(pz - lastBigMeZ) < 1e-3 && Math.abs(h - lastBigMeH) < 1e-3) return
    lastBigMeX = px; lastBigMeZ = pz; lastBigMeH = h
    const cx = worldToCanvasX(px), cy = worldToCanvasY(pz)
    meBig.style.transform = `translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px) translate(-50%,-50%) rotate(${h.toFixed(4)}rad) scale(var(--inv-zoom))`
    mePoint.style.transform = `translate(${(cx - 1).toFixed(2)}px,${(cy - 1).toFixed(2)}px)`
  }

  // ---- Interaction: minimap click, big map pan/zoom/buttons, M & Escape ----
  mini.addEventListener('click', () => { setOpen(true); mini.blur() })
  mini.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); setOpen(true) } })
  expandBtn.addEventListener('click', e => { e.stopPropagation(); setOpen(true); expandBtn.blur() })

  big.addEventListener('click', e => { if (e.target === big) setOpen(false) })
  big.querySelector<HTMLDivElement>('#map-big-controls')!.addEventListener('click', e => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-act]')
    if (!btn) return
    const act = btn.dataset.act
    if (act === 'close') setOpen(false)
    else if (act === 'in') { bigZoom = MathUtils.clamp(bigZoom * 1.32, 0.7, 6); applyBigTransform() }
    else if (act === 'out') { bigZoom = MathUtils.clamp(bigZoom / 1.32, 0.7, 6); applyBigTransform() }
    else if (act === 'me') { bigPanX = game.player.p.x; bigPanZ = game.player.p.z; bigZoom = Math.max(bigZoom, 1.5); applyBigTransform() }
    btn.blur()
  })

  // One finger or the mouse moves the big map, two fingers or the wheel change its size, two quick taps go closer.
  const fingers = new Map<number, [number, number]>()
  let tapAt = 0, moved = 0
  const middle = () => {
    const [a, b = a] = [...fingers.values()]
    return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, apart: Math.hypot(a[0] - b[0], a[1] - b[1]) }
  }
  bigFrame.addEventListener('pointerdown', e => {
    if (fingers.size >= 2) return
    fingers.set(e.pointerId, [e.clientX, e.clientY])
    if (fingers.size === 1) moved = 0
    else moved = 99
    try { bigFrame.setPointerCapture(e.pointerId) } catch { /* a made-up pointer in a test */ }
  })
  bigFrame.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return
    const was = middle()
    fingers.set(e.pointerId, [e.clientX, e.clientY])
    const now = middle()
    moved += Math.hypot(now.x - was.x, now.y - was.y)
    pan(now.x - was.x, now.y - was.y)
    if (was.apart > 8 && now.apart > 8) zoomAt(now.apart / was.apart, now.x, now.y)
    applyBigTransform()
  })
  bigFrame.addEventListener('pointerup', e => {
    if (!fingers.delete(e.pointerId) || moved > 9) return
    const t = performance.now()
    if (t - tapAt < 320) { zoomAt(1.8, e.clientX, e.clientY); applyBigTransform(); tapAt = 0 } else tapAt = t
  })
  bigFrame.addEventListener('pointercancel', e => { fingers.delete(e.pointerId) })
  bigFrame.addEventListener('wheel', e => {
    e.preventDefault()
    zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY)
    applyBigTransform()
  }, { passive: false })

  // M opens and closes the map, nothing else (blueprint, D11).
  window.addEventListener('keydown', e => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
    if (e.target instanceof HTMLElement && e.target.isContentEditable) return
    if (e.code === 'Escape' && open) {
      e.preventDefault(); e.stopPropagation()
      setOpen(false)
      return
    }
    if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || game.params.cam) return
    for (const h of game.input.holds) if (h !== 'map') return
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation()
    learn('M')
    expandBtn.classList.toggle('known', knows('M'))
    setOpen(!open)
  }, { capture: true })

  const onResize = (): void => {
    ensureCanvas()
    measureMini()
    if (open) applyBigTransform(true)
    else miniDirty = true
  }
  window.addEventListener('resize', onResize)
  window.visualViewport?.addEventListener('resize', onResize)

  measureMini()
  applyMiniTransform(game.player.p.x, game.player.p.z, game.input.look.heading, miniZoom)

  function updateLocation(x: number, z: number): void {
    locationAt(model, x, z, locBuf)
    if (locBuf.road === shownRoad && locBuf.place === shownPlace) return
    shownRoad = locBuf.road
    shownPlace = locBuf.place
    roadEl.textContent = shownRoad
    const sameAsRoad = !!shownRoad && !!shownPlace && shownRoad.startsWith(shownPlace)
    placeEl.textContent = sameAsRoad ? 'Caltex, Kannur' : shownPlace
    bigLoc.textContent = shownRoad && !sameAsRoad && shownPlace ? `${shownRoad} · ${shownPlace}` : (shownRoad || shownPlace)
    // Re-trigger gentle fade-in on change (respecting prefers-reduced-motion via CSS)
    banner.classList.remove('fade')
    void banner.offsetWidth
    banner.classList.add('fade')
  }

  return {
    update(dt: number) {
      viewSwitch.update()
      const hide = !!game.params.cam
      if (hud.hidden !== hide) {
        hud.hidden = hide
        if (hide && open) setOpen(false)
      }
      if (hide) return

      const px = game.player.p.x, pz = game.player.p.z
      const heading = game.input.look.heading
      const speed = Math.abs(game.state.speed)

      // Update free scooter markers only when they move or change ridden state
      const mine = game.ride.mine
      for (let i = 0; i < game.ride.scooters.length; i++) {
        const s = game.ride.scooters[i], m = scooterEls[i]
        const hideBike = s === mine
        if (hideBike !== m.hidden) { m.el.hidden = hideBike; m.hidden = hideBike }
        if (!hideBike && (!(Math.abs(s.x - m.x) <= 0.04) || !(Math.abs(s.z - m.z) <= 0.04))) {
          m.x = s.x; m.z = s.z
          m.el.style.transform = `translate(${worldToCanvasX(s.x).toFixed(2)}px,${worldToCanvasY(s.z).toFixed(2)}px) translate(-50%,-50%) scale(var(--inv-zoom))`
        }
      }

      // Update other online players (up to 8 pooled DOM markers)
      const others = game.network?.read().others
      const count = others ? Math.min(MAX_OTHERS, others.length) : 0
      for (let i = 0; i < MAX_OTHERS; i++) {
        const slot = otherEls[i]
        if (i >= count) {
          if (!slot.hidden) { slot.el.hidden = true; slot.hidden = true }
          continue
        }
        const o = others![i]
        if (slot.hidden) { slot.el.hidden = false; slot.hidden = false }
        if (o.speaking !== slot.speaking) { slot.el.classList.toggle('speaking', o.speaking); slot.speaking = o.speaking }
        if (o.name !== slot.name) { slot.el.title = o.name; slot.name = o.name }
        if (!(Math.abs(o.x - slot.x) <= 0.04) || !(Math.abs(o.z - slot.z) <= 0.04)) {
          slot.x = o.x; slot.z = o.z
          slot.el.style.transform = `translate(${worldToCanvasX(o.x).toFixed(2)}px,${worldToCanvasY(o.z).toFixed(2)}px) translate(-50%,-50%) scale(var(--inv-zoom))`
        }
      }

      // Road & place name readout (throttled to every 0.2 s or 1.5 m of travel)
      locClock += dt
      if (locClock >= 0.2 || !(Math.hypot(px - lastLocX, pz - lastLocZ) <= 1.5)) {
        locClock = 0
        lastLocX = px; lastLocZ = pz
        updateLocation(px, pz)
      }

      if (open) {
        updatePlayerMarkerBig()
        return
      }

      // Speed-based zoom: close on foot, smoothly zooms out at riding speeds
      const fast = MathUtils.clamp((speed - 3.5) / 16, 0, 1)
      const walkZoom = MathUtils.lerp(1.16, 1.02, MathUtils.clamp(speed / 4.2, 0, 1))
      const targetZoom = MathUtils.lerp(walkZoom, 0.62, fast)
      miniZoom = MathUtils.damp(miniZoom, targetZoom, 2.8, dt)

      if (miniDirty || !(Math.abs(px - lastMiniX) <= 1e-3) || !(Math.abs(pz - lastMiniZ) <= 1e-3) || !(Math.abs(heading - lastHeading) <= 5e-4) || !(Math.abs(miniZoom - lastZoom) <= 5e-4)) {
        miniDirty = false
        lastMiniX = px; lastMiniZ = pz; lastHeading = heading; lastZoom = miniZoom
        applyMiniTransform(px, pz, heading, miniZoom)
      }
      const turned = facing() - heading
      if (!(Math.abs(turned - lastTurned) <= 5e-3)) {
        lastTurned = turned
        meMini.style.setProperty('--facing', `${turned.toFixed(3)}rad`)
      }
    },
    read() {
      const px = game.player.p.x, pz = game.player.p.z
      return {
        open,
        big: { zoom: Number(bigZoom.toFixed(3)), x: Number(bigPanX.toFixed(2)), z: Number(bigPanZ.toFixed(2)) },
        draws,
        view: viewSwitch.read(),
        road: shownRoad,
        place: shownPlace,
        zoom: Number(miniZoom.toFixed(4)),
        scale: PX_PER_M,
        canvasSize: MAP_CSS,
        origin: [MAP_CSS * 0.5, MAP_CSS * 0.5],
        player: {
          x: Number(px.toFixed(3)),
          z: Number(pz.toFixed(3)),
          heading: Number(game.input.look.heading.toFixed(4)),
          eyeY: Number(game.camera.position.y.toFixed(4)),
          cx: Number(worldToCanvasX(px).toFixed(3)),
          cy: Number(worldToCanvasY(pz).toFixed(3)),
        },
        poisCount: model.pois.length,
        labelsCount: bigPlaceLabels.length + model.roadLabels.length + (model.circle?.label ? 1 : 0),
        scooters: game.ride.scooters.map(s => ({
          x: Number(s.x.toFixed(2)),
          z: Number(s.z.toFixed(2)),
          cx: Number(worldToCanvasX(s.x).toFixed(2)),
          cy: Number(worldToCanvasY(s.z).toFixed(2)),
        })),
      }
    },
  }
}

export default {
  start: createMapFeature,
} satisfies Feature
