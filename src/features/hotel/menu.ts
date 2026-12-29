// UI for the walk-in tea shop: purse pill, 8 m hint, counter/table prompt, menu panel, seated bar, and Malayalam/English subtitles.
import { toBar } from '../../core/bar'
import { MENU_ITEMS, type Cart, type MenuItemId, type OrderStage } from './order'
import { SPEAKER_LABEL, type ShortLine } from './talk'
import { subtitles } from '../../core/settings'

export type PromptKind = '' | 'order' | 'help'

export interface HotelUIHandlers {
  onPrompt(): void
  onAdd(id: MenuItemId, delta: number): void
  onOrder(): void
  onConsume(): void
  onPay(): void
  onLeave(): void
}

export interface HotelUIState {
  hiddenAll: boolean
  stage: OrderStage
  prompt: PromptKind
  purse: number
  purseVisible: boolean
  purseDelta: number
  purseSeq: number
  hintVisible: boolean
  cart: Readonly<Cart>
  total: number
  bill: number
  hasDrink: boolean
  hasFood: boolean
  waitProgress: number
  bitesTaken: number
  totalBites: number
  subtitle: ShortLine | null
  shortLine: ShortLine | null
}

const STYLE = `
#hotel-ui{position:fixed;inset:0;pointer-events:none;z-index:12;color:#fff;font:600 15px/1.35 system-ui,-apple-system,'Segoe UI','Nirmala UI',sans-serif}
#hotel-ui[hidden],#hotel-ui [hidden]{display:none!important}
#hotel-ui button{font:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#hotel-ui button:focus-visible{outline:3px solid #ffb02e;outline-offset:2px}

#hotel-purse{height:44px;box-sizing:border-box;color:#fff;font:600 15px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif;
  padding:0 14px;border-radius:22px;background:#14110ee8;border:1px solid #ffb02e48;
  display:inline-flex;align-items:center;gap:6px;box-shadow:0 6px 20px #0006;pointer-events:none;
  transition:transform .2s ease,border-color .2s ease}
#hotel-purse.pop{border-color:#ffb02e;transform:scale(1.06)}
#hotel-purse .rs{color:#ffb02e;font-weight:800}
#hotel-purse .delta{margin-left:4px;font-size:12px;font-weight:700;padding:2px 7px;border-radius:10px}
#hotel-purse .delta.plus{background:#34c77b33;color:#7df2b2}
#hotel-purse .delta.minus{background:#ffb02e30;color:#ffd07a}

#hotel-hint{position:fixed;top:max(16px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);
  max-width:min(88vw,440px);padding:9px 16px;border-radius:22px;background:#14110ef0;border:1px solid #ffb02e58;
  color:#fff;font:600 14px/1.3 system-ui,-apple-system,'Nirmala UI',sans-serif;text-align:center;
  display:inline-flex;align-items:center;gap:8px;box-shadow:0 8px 24px #0008;pointer-events:none}
#hotel-hint .dot{width:8px;height:8px;border-radius:50%;background:#ffb02e;flex:none}

#hotel-prompt{position:fixed;left:50%;bottom:max(16%,104px);transform:translateX(-50%);
  pointer-events:auto;min-height:46px;padding:7px 18px 7px 8px;border:1.5px solid #ffb02e78;border-radius:24px;
  background:#14110ef0;color:#fff;display:inline-flex;align-items:center;gap:10px;white-space:nowrap;
  box-shadow:0 8px 26px #0008;transition:background .16s,color .16s,transform .12s}
#hotel-prompt:hover,#hotel-prompt:active{background:#ffb02e;color:#14110e;border-color:#ffb02e}
#hotel-prompt kbd{display:inline-grid;place-items:center;min-width:30px;height:30px;padding:0 9px;border-radius:15px;
  background:#ffb02e;color:#1d1303;font:800 14px/1 system-ui}
#hotel-prompt:hover kbd,#hotel-prompt:active kbd{background:#14110e;color:#ffb02e}
body.sunday-touch #hotel-prompt{bottom:max(22%,136px)}

#hotel-tap{position:fixed;inset:0;pointer-events:auto;z-index:13;background:transparent;border:0;padding:0}

#hotel-sub{position:fixed;left:50%;bottom:max(86px,10vh);transform:translateX(-50%);z-index:15;
  width:max-content;max-width:min(92vw,540px);box-sizing:border-box;padding:11px 18px;border-radius:22px;background:#14110ef2;border:1px solid #ffffff22;
  text-align:center;box-shadow:0 10px 30px #0009;pointer-events:none}
@media(min-width:860px) and (min-aspect-ratio:4/3){
  #hotel-sub{left:3vw;transform:none;max-width:34vw;text-align:left}
}
#hotel-sub .who{display:inline-block;margin-bottom:3px;font:700 11px/1 system-ui;letter-spacing:.08em;text-transform:uppercase;color:#ffb02e}
#hotel-sub .ml{display:block;font:600 16px/1.38 'Nirmala UI',system-ui,sans-serif;color:#fff}
#hotel-sub .en{display:block;margin-top:3px;font:500 13.5px/1.32 system-ui,sans-serif;color:#ffffffcc}

body.hotel-order #keys,body.hotel-order #map-hud,body.hotel-order #use{display:none}
@media(pointer:coarse){
  #hotel-bar #hotel-act kbd,#hotel-bar #hotel-leave kbd,#hotel-prompt kbd{display:none}
  #hotel-bar #hotel-wait-track{width:45px}
}
#hotel-bar{width:max-content;position:fixed;left:50%;bottom:max(22px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;
  display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;max-width:94vw;pointer-events:none}
#hotel-bar>*{pointer-events:auto}
#hotel-wait{display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:0 16px;border-radius:22px;
  background:#14110ef0;border:1px solid #ffffff22;color:#fff;font-size:14px;box-shadow:0 6px 20px #0008}
#hotel-wait-track{width:76px;height:6px;border-radius:4px;background:#ffffff22;overflow:hidden}
#hotel-wait-fill{height:100%;width:0%;border-radius:4px;background:#ffb02e;transition:width .1s linear}
#hotel-act{min-height:46px;padding:0 20px;border:0;border-radius:23px;background:#ffb02e;color:#1d1303;
  font:700 15px/1 system-ui;display:inline-flex;align-items:center;gap:9px;box-shadow:0 8px 24px #0008;
  transition:background .15s,transform .1s}
#hotel-act:hover{background:#ffc157}
#hotel-act:active{transform:scale(.96)}
#hotel-act kbd{display:inline-grid;place-items:center;min-width:24px;height:24px;padding:0 7px;border-radius:12px;
  background:#14110e;color:#ffb02e;font:800 12px/1 system-ui}
#hotel-leave{min-height:46px;padding:0 16px;border:1px solid #ffffff2b;border-radius:23px;background:#14110ef0;color:#fff;
  font:600 14px/1 system-ui;display:inline-flex;align-items:center;gap:7px;box-shadow:0 6px 20px #0008;transition:background .15s}
#hotel-leave:hover{background:#2b231bf5}
#hotel-leave kbd{color:#ffb02e;font:700 12px/1 system-ui}

#hotel-menu{position:fixed;inset:0;z-index:18;pointer-events:auto;display:grid;place-items:center;padding:14px;box-sizing:border-box;
  background:rgba(12,11,10,.54);backdrop-filter:blur(4px)}
#hotel-card{width:min(94vw,460px);max-height:88vh;display:flex;flex-direction:column;border-radius:26px;
  background:#14110ef7;border:1px solid #ffb02e4d;box-shadow:0 24px 64px #000c;overflow:hidden}
#hotel-head{flex:none;display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #ffffff1a}
#hotel-head .titles{margin-right:auto}
#hotel-head h2{margin:0;font:700 18px/1.15 system-ui;color:#fff}
#hotel-head .sub{display:block;margin-top:2px;font:600 12px/1.2 'Nirmala UI',system-ui;color:#ffb02e}
#hotel-head .bal{padding:5px 11px;border-radius:14px;background:#ffffff12;font:700 13px/1 system-ui;color:#ffb02e}
#hotel-close{min-height:40px;padding:0 13px;border:0;border-radius:20px;background:#ffffff16;color:#fff;font:600 13px/1 system-ui}
#hotel-close:hover{background:#ffffff28}

#hotel-list{flex:1;min-height:0;padding:10px 14px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}
.hotel-row{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:18px;background:#ffffff0c;border:1px solid #ffffff14;
  transition:border-color .15s,background .15s}
.hotel-row.picked{background:#ffb02e17;border-color:#ffb02e78}
.hotel-item-btn{flex:1;min-height:40px;border:0;background:transparent;color:inherit;text-align:left;padding:0;display:flex;flex-direction:column;gap:2px}
.hotel-item-ml{font:600 15.5px/1.25 'Nirmala UI',system-ui,sans-serif;color:#fff}
.hotel-item-en{font:500 12.5px/1.2 system-ui;color:#ffffffb0}
.hotel-price{font:700 14px/1 system-ui;color:#ffb02e;min-width:36px;text-align:right}
.hotel-qty{display:inline-flex;align-items:center;gap:6px}
.hotel-qty button{width:34px;height:34px;border:0;border-radius:50%;background:#ffffff18;color:#fff;font:700 17px/1 system-ui;
  display:grid;place-items:center;padding:0}
.hotel-qty button:hover{background:#ffb02e;color:#1d1303}
.hotel-qty button:disabled{opacity:.32;cursor:default}
.hotel-qty button:disabled:hover{background:#ffffff18;color:#fff}
.hotel-qty span{min-width:18px;text-align:center;font:700 14px/1 system-ui}

#hotel-short{margin:2px 14px 4px;padding:10px 13px;border-radius:16px;background:#ffb02e1f;border:1px solid #ffb02e66;text-align:left}
#hotel-short .ml{display:block;font:600 14px/1.35 'Nirmala UI',system-ui;color:#ffe6b0}
#hotel-short .en{display:block;margin-top:2px;font:500 12.5px/1.3 system-ui;color:#ffffffd6}

#hotel-foot{display:flex;align-items:center;gap:10px;padding:12px 16px;border-top:1px solid #ffffff1a;background:#100d0b}
#hotel-total{margin-right:auto;display:flex;flex-direction:column}
#hotel-total small{font:600 11px/1 system-ui;letter-spacing:.06em;text-transform:uppercase;color:#ffffff8c}
#hotel-total strong{font:800 19px/1.2 system-ui;color:#ffb02e}
#hotel-submit{min-height:44px;padding:0 22px;border:0;border-radius:22px;background:#ffb02e;color:#1d1303;font:700 15px/1 system-ui;
  transition:background .15s,opacity .15s}
#hotel-submit:hover{background:#ffc157}
#hotel-submit:disabled{opacity:.38;cursor:default}

@media (max-width:620px){
  #hotel-purse{padding:0 12px;font-size:14px}
  #hotel-card{border-radius:22px}
  #hotel-list{padding:8px 10px;gap:6px}
  .hotel-row{padding:7px 10px}
}
@media (prefers-reduced-motion:reduce){
  #hotel-purse,#hotel-prompt,#hotel-act,#hotel-leave,#hotel-wait-fill,.hotel-row,#hotel-submit{transition:none}
}
`

export function createHotelUI(name: string, handlers: HotelUIHandlers) {
  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)

  const root = document.createElement('div')
  root.id = 'hotel-ui'

  // Purse pill
  const purseEl = document.createElement('div')
  purseEl.id = 'hotel-purse'
  purseEl.hidden = true
  purseEl.setAttribute('aria-live', 'polite')
  purseEl.innerHTML = '<span class="rs">₹</span><span class="val">250</span><span class="delta" hidden></span>'
  const purseVal = purseEl.querySelector<HTMLSpanElement>('.val')!
  const purseDeltaEl = purseEl.querySelector<HTMLSpanElement>('.delta')!

  // One-time 8 m hint
  const hintEl = document.createElement('div')
  hintEl.id = 'hotel-hint'
  hintEl.hidden = true
  hintEl.setAttribute('role', 'status')
  hintEl.innerHTML = '<span class="dot" aria-hidden="true"></span><span></span>'
  hintEl.lastElementChild!.textContent = `${name} · Walk in for chaya`

  // Context prompt (Order / Carry glasses)
  const promptBtn = document.createElement('button')
  promptBtn.id = 'hotel-prompt'
  promptBtn.type = 'button'
  promptBtn.hidden = true
  promptBtn.innerHTML = '<kbd>E</kbd><span>Order</span>'
  const promptLabel = promptBtn.querySelector('span')!
  promptBtn.addEventListener('click', e => {
    e.stopPropagation()
    promptBtn.blur()
    handlers.onPrompt()
  })

  // Tap-anywhere catcher during eating
  const tapArea = document.createElement('button')
  tapArea.id = 'hotel-tap'
  tapArea.type = 'button'
  tapArea.hidden = true
  tapArea.setAttribute('aria-label', 'Take a sip or bite')
  tapArea.addEventListener('click', e => {
    e.stopPropagation()
    tapArea.blur()
    handlers.onConsume()
  })

  // Subtitles (Malayalam first, English below)
  const subEl = document.createElement('div')
  subEl.id = 'hotel-sub'
  subEl.hidden = true
  subEl.setAttribute('role', 'status')
  subEl.setAttribute('aria-live', 'polite')
  subEl.innerHTML = '<span class="who"></span><span class="ml"></span><span class="en"></span>'
  const subWho = subEl.querySelector<HTMLSpanElement>('.who')!
  const subMl = subEl.querySelector<HTMLSpanElement>('.ml')!
  const subEn = subEl.querySelector<HTMLSpanElement>('.en')!

  // Seated action bar (waiting / eating / paying + Leave)
  const barEl = document.createElement('div')
  barEl.id = 'hotel-bar'
  barEl.hidden = true

  const waitEl = document.createElement('div')
  waitEl.id = 'hotel-wait'
  waitEl.hidden = true
  waitEl.innerHTML = '<span>Pulling your tea…</span><span id="hotel-wait-track"><span id="hotel-wait-fill"></span></span>'
  const waitFill = waitEl.querySelector<HTMLSpanElement>('#hotel-wait-fill')!

  const actBtn = document.createElement('button')
  actBtn.id = 'hotel-act'
  actBtn.type = 'button'
  actBtn.hidden = true
  actBtn.innerHTML = '<kbd>E</kbd><span>Sip</span>'
  const actLabel = actBtn.querySelector('span')!
  actBtn.addEventListener('click', e => {
    e.stopPropagation()
    actBtn.blur()
    if (lastStage === 'eating') handlers.onConsume()
    else if (lastStage === 'paying') handlers.onPay()
  })

  const leaveBtn = document.createElement('button')
  leaveBtn.id = 'hotel-leave'
  leaveBtn.type = 'button'
  leaveBtn.innerHTML = '<kbd>Esc</kbd><span>Leave</span>'
  leaveBtn.addEventListener('click', e => {
    e.stopPropagation()
    leaveBtn.blur()
    handlers.onLeave()
  })

  barEl.append(waitEl, actBtn, leaveBtn)

  // Menu dialog
  const menuEl = document.createElement('section')
  menuEl.id = 'hotel-menu'
  menuEl.hidden = true
  menuEl.setAttribute('role', 'dialog')
  menuEl.setAttribute('aria-modal', 'true')
  menuEl.setAttribute('aria-label', 'Tea shop menu')
  menuEl.innerHTML = `
    <div id="hotel-card">
      <div id="hotel-head">
        <div class="titles">
          <h2></h2>
          <span class="sub">ചായക്കട · Tea Shop</span>
        </div>
        <span class="bal" id="hotel-menu-bal">₹250</span>
        <button type="button" id="hotel-close" aria-label="Close menu (Escape)">Close · Esc</button>
      </div>
      <div id="hotel-list"></div>
      <div id="hotel-short" hidden role="alert">
        <span class="ml"></span>
        <span class="en"></span>
      </div>
      <div id="hotel-foot">
        <div id="hotel-total"><small>Total</small><strong id="hotel-total-val">₹0</strong></div>
        <button type="button" id="hotel-submit" disabled>Order</button>
      </div>
    </div>`

  menuEl.querySelector('h2')!.textContent = name
  menuEl.addEventListener('click', e => {
    if (e.target === menuEl) handlers.onLeave()
  })

  const menuBal = menuEl.querySelector<HTMLSpanElement>('#hotel-menu-bal')!
  const closeBtn = menuEl.querySelector<HTMLButtonElement>('#hotel-close')!
  const listEl = menuEl.querySelector<HTMLDivElement>('#hotel-list')!
  const shortEl = menuEl.querySelector<HTMLDivElement>('#hotel-short')!
  const shortMl = shortEl.querySelector<HTMLSpanElement>('.ml')!
  const shortEn = shortEl.querySelector<HTMLSpanElement>('.en')!
  const totalVal = menuEl.querySelector<HTMLElement>('#hotel-total-val')!
  const submitBtn = menuEl.querySelector<HTMLButtonElement>('#hotel-submit')!

  closeBtn.addEventListener('click', e => {
    e.stopPropagation()
    closeBtn.blur()
    handlers.onLeave()
  })
  submitBtn.addEventListener('click', e => {
    e.stopPropagation()
    submitBtn.blur()
    handlers.onOrder()
  })

  const rows = new Map<MenuItemId, { row: HTMLDivElement; minus: HTMLButtonElement; qty: HTMLSpanElement }>()
  for (const item of MENU_ITEMS) {
    const row = document.createElement('div')
    row.className = 'hotel-row'
    row.dataset.item = item.id

    const pickBtn = document.createElement('button')
    pickBtn.type = 'button'
    pickBtn.className = 'hotel-item-btn'
    pickBtn.dataset.pick = item.id
    pickBtn.innerHTML = `<span class="hotel-item-ml">${item.ml}</span><span class="hotel-item-en">${item.en}</span>`
    pickBtn.addEventListener('click', e => {
      e.stopPropagation()
      pickBtn.blur()
      handlers.onAdd(item.id, 1)
    })

    const price = document.createElement('span')
    price.className = 'hotel-price'
    price.textContent = `₹${item.price}`

    const qtyWrap = document.createElement('div')
    qtyWrap.className = 'hotel-qty'

    const minus = document.createElement('button')
    minus.type = 'button'
    minus.dataset.minus = item.id
    minus.textContent = '−'
    minus.setAttribute('aria-label', `Remove ${item.en}`)
    minus.disabled = true
    minus.addEventListener('click', e => {
      e.stopPropagation()
      minus.blur()
      handlers.onAdd(item.id, -1)
    })

    const qty = document.createElement('span')
    qty.textContent = '0'

    const plus = document.createElement('button')
    plus.type = 'button'
    plus.dataset.plus = item.id
    plus.textContent = '+'
    plus.setAttribute('aria-label', `Add ${item.en}`)
    plus.addEventListener('click', e => {
      e.stopPropagation()
      plus.blur()
      handlers.onAdd(item.id, 1)
    })

    qtyWrap.append(minus, qty, plus)
    row.append(pickBtn, price, qtyWrap)
    listEl.append(row)
    rows.set(item.id, { row, minus, qty })
  }

  toBar('purse', purseEl)
  if (document.documentElement.classList.contains('finger')) {
    const close = menuEl.querySelector('#hotel-close')!
    close.textContent = 'Close'
    close.setAttribute('aria-label', 'Close menu')
  }
  root.append(hintEl, promptBtn, tapArea, subEl, barEl, menuEl)
  document.body.append(root)

  // Cached DOM state so update() does zero redundant DOM writes.
  let lastHiddenAll = false
  let lastStage: OrderStage = 'idle'
  let lastPrompt: PromptKind = ''
  let lastPurse = -1
  let lastPurseVisible = false
  let lastPurseSeq = -1
  let lastHintVisible = false
  let lastTotal = -1
  let lastBill = -1
  let lastBites = -1
  let lastTotalBites = -1
  let lastSubKey = ''
  let lastShortKey = ''
  let lastWaitPct = -1
  let popTimer = 0
  const lastQty: Record<MenuItemId, number> = {
    chaya: 0,
    kattan: 0,
    pazhampori: 0,
    parippuvada: 0,
    porotta: 0,
    sulaimani: 0,
  }

  function render(state: HotelUIState, dt: number): void {
    if (state.hiddenAll !== lastHiddenAll) {
      lastHiddenAll = state.hiddenAll
      root.hidden = state.hiddenAll
      purseEl.hidden = state.hiddenAll || !state.purseVisible
      if (state.hiddenAll) document.body.classList.remove('hotel-order')
    }
    if (state.hiddenAll) {
      if (document.body.dataset.hotelAction) delete document.body.dataset.hotelAction
      return
    }

    // Touch primary button sync (only on foot idle when prompt is shown)
    const touchAction = state.stage === 'idle' ? state.prompt : ''
    if ((document.body.dataset.hotelAction ?? '') !== touchAction) {
      if (touchAction) document.body.dataset.hotelAction = touchAction
      else delete document.body.dataset.hotelAction
    }

    // Purse pill
    if (state.purseVisible !== lastPurseVisible) {
      lastPurseVisible = state.purseVisible
      purseEl.hidden = !state.purseVisible
    }
    if (state.purse !== lastPurse) {
      lastPurse = state.purse
      purseVal.textContent = String(state.purse)
      menuBal.textContent = `₹${state.purse}`
    }
    if (state.purseSeq !== lastPurseSeq) {
      lastPurseSeq = state.purseSeq
      if (state.purseDelta !== 0) {
        popTimer = 1.8
        purseEl.classList.add('pop')
        purseDeltaEl.hidden = false
        purseDeltaEl.className = state.purseDelta > 0 ? 'delta plus' : 'delta minus'
        purseDeltaEl.textContent = state.purseDelta > 0 ? `+₹${state.purseDelta}` : `-₹${Math.abs(state.purseDelta)}`
      }
    }
    if (popTimer > 0) {
      popTimer -= dt
      if (popTimer <= 0) {
        popTimer = 0
        purseEl.classList.remove('pop')
        purseDeltaEl.hidden = true
      }
    }

    // One-time 8 m hint
    const showHint = state.hintVisible && state.stage === 'idle'
    if (showHint !== lastHintVisible) {
      lastHintVisible = showHint
      hintEl.hidden = !showHint
    }

    // Counter / table prompt
    const showPrompt: PromptKind = state.stage === 'idle' ? state.prompt : ''
    if (showPrompt !== lastPrompt) {
      lastPrompt = showPrompt
      promptBtn.hidden = !showPrompt
      if (showPrompt === 'order') {
        promptLabel.textContent = 'Order'
        promptBtn.setAttribute('aria-label', 'Order at tea shop (E)')
      } else if (showPrompt === 'help') {
        promptLabel.textContent = 'Carry glasses · +₹40'
        promptBtn.setAttribute('aria-label', 'Help carry glasses for 40 rupees (E)')
      }
    }

    // Stage panels
    const stageChanged = state.stage !== lastStage
    if (stageChanged) {
      document.body.classList.toggle('hotel-order', state.stage !== 'idle')
      lastStage = state.stage
      menuEl.hidden = state.stage !== 'menu'
      barEl.hidden = state.stage === 'idle' || state.stage === 'menu'
      waitEl.firstElementChild!.textContent = state.hasDrink ? 'Pulling your tea…' : 'Getting your plate…'
      waitEl.hidden = state.stage !== 'waiting'
      actBtn.hidden = state.stage !== 'eating' && state.stage !== 'paying'
      tapArea.hidden = state.stage !== 'eating'
    }

    if (state.stage === 'menu') {
      for (const item of MENU_ITEMS) {
        const q = state.cart[item.id]
        if (q !== lastQty[item.id] || stageChanged) {
          lastQty[item.id] = q
          const r = rows.get(item.id)!
          r.qty.textContent = String(q)
          r.minus.disabled = q <= 0
          r.row.classList.toggle('picked', q > 0)
        }
      }
      if (state.total !== lastTotal || stageChanged) {
        lastTotal = state.total
        totalVal.textContent = `₹${state.total}`
        submitBtn.disabled = state.total <= 0
        submitBtn.textContent = state.total > 0 ? `Order · ₹${state.total}` : 'Order'
      }
      const shortKey = state.shortLine ? `${state.shortLine.ml}|${state.shortLine.en}` : ''
      if (shortKey !== lastShortKey || stageChanged) {
        lastShortKey = shortKey
        shortEl.hidden = !state.shortLine
        if (state.shortLine) {
          shortMl.textContent = state.shortLine.ml
          shortEn.textContent = state.shortLine.en
        }
      }
    }

    if (state.stage === 'waiting') {
      const pct = Math.round(state.waitProgress * 100)
      if (pct !== lastWaitPct) {
        lastWaitPct = pct
        waitFill.style.width = `${pct}%`
      }
    }

    if (state.stage === 'eating' && (stageChanged || state.bitesTaken !== lastBites || state.totalBites !== lastTotalBites)) {
      lastBites = state.bitesTaken
      lastTotalBites = state.totalBites
      const verb = state.hasDrink && state.hasFood ? 'Sip & bite' : state.hasFood ? 'Take a bite' : 'Take a sip'
      actLabel.textContent = `${verb} (${state.bitesTaken}/${state.totalBites})`
      actBtn.setAttribute('aria-label', `${verb} (E or tap)`)
    } else if (state.stage === 'paying' && (stageChanged || state.bill !== lastBill)) {
      lastBill = state.bill
      actLabel.textContent = `Pay ₹${state.bill}`
      actBtn.setAttribute('aria-label', `Pay ${state.bill} rupees (E)`)
    }

    // Subtitles (Malayalam first, English below)
    const subKey = state.subtitle ? `${state.subtitle.speaker}|${state.subtitle.ml}|${state.subtitle.en}` : ''
    if (subKey !== lastSubKey) {
      lastSubKey = subKey
      subEl.hidden = !state.subtitle || !subtitles()
      if (state.subtitle) {
        subWho.textContent = SPEAKER_LABEL[state.subtitle.speaker]
        subMl.textContent = state.subtitle.ml
        subEn.textContent = state.subtitle.en
      }
    }
  }

  return {
    render,
    get purseVisible(): boolean { return !lastHiddenAll && lastPurseVisible },
    get hintVisible(): boolean { return !lastHiddenAll && lastHintVisible },
  }
}
