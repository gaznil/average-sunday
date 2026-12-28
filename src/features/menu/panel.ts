// Interactive character studio overlay: floating left-third grid, vertical spring mango rail,
// large round swatches & drawn SVG silhouettes, single large chosen value, Play + dice Random.
import {
  AVATAR_BODIES, BOTTOM_STYLES, CAP_STYLES, HAIR_TONES, HELMET_COLORS, MAX_NAME_LENGTH,
  SCARF_COLORS, SKIN_TONES, TOP_COLORS, TOP_STYLES, hasHeadscarf, type Avatar,
} from '../../core/avatar'
import {playerPurse} from '../hotel/purse'
import {MENU_STYLE} from './style'

const LIGHTS = [
  {id: 'sunny', label: 'Sunny', query: 'time=sunny'},
  {id: 'evening', label: 'Evening', query: 'time=evening'},
  {id: 'rain', label: 'Rain', query: 'time=overcast&rain=1'},
] as const

export type Category = 'body' | 'skin' | 'hair' | 'top' | 'bottom' | 'helmet'

export const CATEGORIES: readonly {readonly id: Category; readonly label: string; readonly portrait: boolean}[] = [
  {id: 'body', label: 'Body', portrait: false},
  {id: 'skin', label: 'Skin', portrait: true},
  {id: 'hair', label: 'Hair', portrait: true},
  {id: 'top', label: 'Top', portrait: false},
  {id: 'bottom', label: 'Bottom', portrait: false},
  {id: 'helmet', label: 'Helmet', portrait: true},
]

export interface PanelHooks {
  getAvatar(): Avatar
  onPatch(patch: Partial<Avatar>): void
  onRandom(): void
  onCategory(cat: Category): void
  onHelmetPreview(show: boolean): void
  onTurn(deltaRad: number): void
  onPlay(): void
}

// ---- Drawn inline SVG silhouettes (no text pills in boxes). ----

/** Eight clean bust silhouettes distinguishing builds, hairlines, and Meera's headscarf. */
const BODY_SVGS: readonly string[] = [
  // 0 Arjun — neat short crop, lean shoulders
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 13.5c0-3.3 2.4-5.8 5.5-5.8s5.5 2.5 5.5 5.8c0 3.2-2.4 5.7-5.5 5.7s-5.5-2.5-5.5-5.7Z" fill="currentColor" fill-opacity=".14"/><path d="M12.4 11.8c1-2.5 3.2-4.1 5.6-4.1 2.5 0 4.7 1.6 5.6 4.1-2-.9-3.9-1.2-5.6-1.2-1.7 0-3.6.3-5.6 1.2Z" fill="currentColor"/><path d="M7.5 31c1.2-5.4 5-8.2 10.5-8.2S27.3 25.6 28.5 31" fill="currentColor" fill-opacity=".16"/></svg>',
  // 1 Rajan — mature parted hair & collar
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="13.5" r="5.3" fill="currentColor" fill-opacity=".14"/><path d="M13 11.5c.8-2.6 2.8-3.8 5-3.8 2.4 0 4.3 1.4 5 3.8" stroke-width="2.2"/><path d="M14.5 13.8h2.5m2 0h2.5" stroke-width="1.3"/><path d="M7 31c1.3-5.6 5.2-8.4 11-8.4S27.7 25.4 29 31" fill="currentColor" fill-opacity=".16"/><path d="M14.5 22.8 18 26l3.5-3.2"/></svg>',
  // 2 Sujith — shorter build, tousled hair
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="14" r="5.2" fill="currentColor" fill-opacity=".14"/><path d="M12.8 12.2c.6-2.9 2.7-4.8 5.4-4.8 2.5 0 4.4 1.5 5 4.2l-2-.8-1.6.9-1.8-.9-2 .9Z" fill="currentColor"/><path d="M8.5 31c1.1-5.1 4.6-7.8 9.5-7.8s8.4 2.7 9.5 7.8" fill="currentColor" fill-opacity=".16"/></svg>',
  // 3 Nikhil — clean high forehead / minimal crown
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="18" cy="13.5" rx="5.2" ry="5.8" fill="currentColor" fill-opacity=".14"/><path d="M12.8 13.2v-1.8M23.2 13.2v-1.8" stroke-width="2.2"/><path d="M7 31c1.4-5.6 5.4-8.3 11-8.3s9.6 2.7 11 8.3" fill="currentColor" fill-opacity=".16"/></svg>',
  // 4 Biju — broad shoulders & beard
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="13" r="5.4" fill="currentColor" fill-opacity=".14"/><path d="M13 11c1-2.4 2.8-3.6 5-3.6s4 1.2 5 3.6Z" fill="currentColor"/><path d="M13.5 15.2c1 2.2 2.5 3.4 4.5 3.4s3.5-1.2 4.5-3.4" stroke-width="2.4"/><path d="M5.5 31c1.5-5.8 5.8-8.6 12.5-8.6S29 25.2 30.5 31" fill="currentColor" fill-opacity=".18"/></svg>',
  // 5 Meera — unmistakable headscarf / hijab drape
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 15c0-4.8 3.1-8 7-8s7 3.2 7 8c0 4.6 2 8.2 3.5 15.5H7.5C9 23.2 11 19.6 11 15Z" fill="currentColor" fill-opacity=".22"/><ellipse cx="18" cy="14.5" rx="4.1" ry="4.8" fill="#14110e" stroke="currentColor" stroke-width="1.5"/><path d="M11.6 20.5c2 1.8 4.2 2.6 6.4 2.6s4.4-.8 6.4-2.6"/></svg>',
  // 6 Ananya — long flowing hair past shoulders
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.5 14c0-4.2 2.8-7 6.5-7s6.5 2.8 6.5 7l1.2 10.5H10.3Z" fill="currentColor" fill-opacity=".20"/><circle cx="18" cy="13.8" r="4.5" fill="#14110e" stroke="currentColor" stroke-width="1.5"/><path d="M8.5 31c1.3-5.2 4.7-7.7 9.5-7.7s8.2 2.5 9.5 7.7" fill="currentColor" fill-opacity=".14"/></svg>',
  // 7 Devika — tied-back hair / bun silhouette
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="11.5" r="2.6" fill="currentColor" fill-opacity=".28"/><circle cx="17.2" cy="13.8" r="5" fill="currentColor" fill-opacity=".14"/><path d="M12.5 12.6c1-2.8 2.8-4.2 5-4.2 2 0 3.7 1.1 4.6 3.2" fill="currentColor"/><path d="M8.5 31c1.2-5.2 4.6-7.8 9.2-7.8s8 2.6 9.3 7.8" fill="currentColor" fill-opacity=".16"/></svg>',
]

/** Four cap silhouettes: bare head, peaked cap, knit beanie, flat cap. */
const CAP_SVGS: readonly string[] = [
  // None
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="18" cy="18" r="9" opacity=".45"/><path d="M11.5 24.5 24.5 11.5"/></svg>',
  // Baseball / cricket cap
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21.5c0-6 4.2-10 10-10s10 4 10 10H8Z" fill="currentColor" fill-opacity=".22"/><path d="M18 11.5v-1.8"/><path d="M8 21.5h23c-.8 2-3.2 2.8-6.8 2.5l-6.2-.5H8Z" fill="currentColor" fill-opacity=".34"/></svg>',
  // Ribbed knit beanie
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21c0-6.2 4-10.8 9-10.8s9 4.6 9 10.8" fill="currentColor" fill-opacity=".22"/><rect x="7.5" y="20.5" width="21" height="5" rx="2.5" fill="currentColor" fill-opacity=".30"/><path d="M13.5 12v8.5M18 10.5v10M22.5 12v8.5" opacity=".7"/></svg>',
  // Flat cap
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 20.5c1.5-5.4 6.5-7.2 13-6.5 4.8.5 7.5 2.5 8 6.5l-13.5 2.2Z" fill="currentColor" fill-opacity=".24"/><path d="M18 22l11.5-1.5c-.6 2.1-3.2 3.2-7 3.2Z" fill="currentColor" fill-opacity=".38"/></svg>',
]

/** Two distinct top silhouettes: collared button shirt vs open-front zipped jacket over tee. */
const TOP_SVGS: readonly string[] = [
  // Shirt: collar + central button placket
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8.5 8 11.5 5 18l4.5 2 1.8-3.8V29h13.4V16.2l1.8 3.8 4.5-2-3-6.5-5-3-2.5 2.6h-5L13 8.5Z" fill="currentColor" fill-opacity=".18"/><path d="M13 8.5 16 13.5l2-2.4 2 2.4 3-5"/><path d="M18 12v17"/><circle cx="18" cy="16.5" r=".9" fill="currentColor"/><circle cx="18" cy="21" r=".9" fill="currentColor"/><circle cx="18" cy="25.5" r=".9" fill="currentColor"/></svg>',
  // Jacket: thicker shoulders, open front with zip teeth & crew-neck tee inside
  '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 8 6.5 11 4 21l4.8 1.5L10.5 17v12h5.2V11.2L12.5 8Z" fill="currentColor" fill-opacity=".26"/><path d="M23.5 8l6 3 2.5 10-4.8 1.5L25.5 17v12h-5.2V11.2L23.5 8Z" fill="currentColor" fill-opacity=".26"/><path d="M14.2 10.4c1.2 1.8 2.4 2.4 3.8 2.4s2.6-.6 3.8-2.4"/><path d="M15.7 13v15M20.3 13v15" stroke-dasharray="1.8 1.8"/><path d="M15.7 28.5h4.6" opacity=".45"/></svg>',
]

/** Six bottom silhouettes with subtle garment tint: trousers, chinos, mundu, folded mundu, lungi, kasavu. */
function bottomSvg(idx: number, tint: string): string {
  switch (idx) {
    case 0: // Trousers
      return `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 7h14l1.5 22h-5.8L18 16.5 15.3 29H9.5Z" fill="${tint}" fill-opacity=".75"/><path d="M11 10.5h14"/></svg>`
    case 1: // Chinos
      return `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.5 7h13l1.2 22h-5.2L18 16.8 15.5 29h-5.2Z" fill="${tint}" fill-opacity=".78"/><path d="M11.5 10h13M11.5 13l2.2 2M24.5 13l-2.2 2"/></svg>`
    case 2: // Full mundu with coloured kara border
      return `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 7.5h15l1.6 21.5H8.9Z" fill="${tint}" fill-opacity=".82"/><path d="M9.4 25.5h17.2" stroke="#5e6343" stroke-width="2.2"/><path d="M18 7.5V29" opacity=".35"/></svg>`
    case 3: // Folded knee-high mundu
      return `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 7.5h15l1.4 12.5H9.1Z" fill="${tint}" fill-opacity=".85"/><path d="M9.6 17.4h16.8" stroke="#5e6343" stroke-width="2"/><path d="M13.5 20v9M22.5 20v9" opacity=".65"/></svg>`
    case 4: // Checked lungi
      return `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 7.5h15l1.6 21.5H8.9Z" fill="${tint}" fill-opacity=".82"/><path d="M10 13.5h16M9.6 19.5h16.8M9.3 25h17.4M14.5 7.5v21.5M21.5 7.5v21.5" stroke="#d5dde2" stroke-width="1" opacity=".65"/></svg>`
    default: // Kasavu border / golden sari drape
      return `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 7.5h15l2 21.5H8.5Z" fill="${tint}" fill-opacity=".82"/><path d="M9.2 25.2h17.6" stroke="#e5b94c" stroke-width="2.6"/><path d="M11.5 7.5 24 22" stroke="#e5b94c" stroke-width="1.8"/></svg>`
  }
}

const HELMET_TRY_SVG = '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 21.5c0-6.8 4.4-11.5 10-11.5 5.6 0 9.5 4.4 9.5 10.5 0 2.6-1.4 5-4 6l-5-1.2v-5h8.8" fill="currentColor" fill-opacity=".18"/><path d="M19 16.5h8.6c.4 1.6.2 3.2-.6 4.4H19Z" fill="currentColor" fill-opacity=".35"/></svg>'

const DICE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/></svg>'

export function createPanel(hooks: PanelHooks) {
  const style = document.createElement('style')
  style.textContent = MENU_STYLE
  document.head.append(style)

  const drag = document.createElement('div')
  drag.id = 'menu-drag'
  drag.setAttribute('aria-hidden', 'true')

  const root = document.createElement('section')
  root.id = 'menu-root'
  root.setAttribute('aria-label', 'Character select')

  const scrim = document.createElement('div')
  scrim.className = 'menu-scrim'

  const stage = document.createElement('div')
  stage.className = 'menu-stage'

  // ---- Header: monumental two-weight title + large editable nameplate.
  const head = document.createElement('header')
  head.className = 'menu-head'
  head.innerHTML = `<p class="menu-kicker">Caltex Junction · Kannur</p><h1 class="menu-title"><img src="/assets/menu/title.webp" alt="Average Sunday" width="1200" height="492"></h1>`

  const identity = document.createElement('div')
  identity.className = 'menu-identity'

  const nameWrap = document.createElement('label')
  nameWrap.className = 'menu-name-wrap'
  const nameInput = document.createElement('input')
  nameInput.id = 'menu-name'
  nameInput.type = 'text'
  nameInput.maxLength = MAX_NAME_LENGTH
  nameInput.autocomplete = 'off'
  nameInput.spellcheck = false
  nameInput.placeholder = 'Your name'
  nameInput.setAttribute('aria-label', 'Character name')
  nameWrap.append(nameInput)
  nameWrap.insertAdjacentHTML(
    'beforeend',
    '<svg class="menu-edit-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  )
  identity.append(nameWrap)
  head.append(identity)

  // ---- Floating studio grid: vertical category rail with spring mango line + floating options.
  const studio = document.createElement('div')
  studio.className = 'menu-studio'

  const catBar = document.createElement('div')
  catBar.className = 'menu-cats'
  catBar.setAttribute('role', 'tablist')
  catBar.setAttribute('aria-label', 'Customize character')

  const catLine = document.createElement('span')
  catLine.className = 'menu-cat-line'
  catLine.setAttribute('aria-hidden', 'true')
  catBar.append(catLine)

  const catButtons = new Map<Category, HTMLButtonElement>()
  for (const cat of CATEGORIES) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'menu-cat'
    b.dataset.cat = cat.id
    b.textContent = cat.label
    b.setAttribute('role', 'tab')
    b.addEventListener('click', () => selectCategory(cat.id))
    catButtons.set(cat.id, b)
    catBar.append(b)
  }

  const optionsCol = document.createElement('div')
  optionsCol.className = 'menu-options'
  optionsCol.setAttribute('role', 'tabpanel')
  studio.append(catBar, optionsCol)

  // ---- Lower-left primary dock: big mango Play with Enter hint + quiet round dice Random.
  const actions = document.createElement('div')
  actions.className = 'menu-actions'

  const playBtn = document.createElement('button')
  playBtn.id = 'menu-play'
  playBtn.type = 'button'
  playBtn.innerHTML = '<span>Play</span><kbd class="menu-enter">Enter</kbd>'
  playBtn.addEventListener('click', () => hooks.onPlay())

  const randomBtn = document.createElement('button')
  randomBtn.id = 'menu-random'
  randomBtn.type = 'button'
  randomBtn.setAttribute('aria-label', 'Random character')
  randomBtn.title = 'Random character (R)'
  randomBtn.innerHTML = DICE_SVG
  randomBtn.addEventListener('click', () => hooks.onRandom())

  actions.append(playBtn, randomBtn)
  stage.append(head, studio, actions)

  // ---- Bottom-right quiet turntable cue + accessible rotate buttons.
  const turnBar = document.createElement('div')
  turnBar.className = 'menu-turn'
  const turnLabel = document.createElement('span')
  turnLabel.textContent = 'Drag to turn'
  const turnLeft = document.createElement('button')
  turnLeft.type = 'button'
  turnLeft.className = 'menu-turn-btn'
  turnLeft.setAttribute('aria-label', 'Turn character left')
  turnLeft.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>'
  turnLeft.addEventListener('click', () => hooks.onTurn(-.65))
  const turnRight = document.createElement('button')
  turnRight.type = 'button'
  turnRight.className = 'menu-turn-btn'
  turnRight.setAttribute('aria-label', 'Turn character right')
  turnRight.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>'
  turnRight.addEventListener('click', () => hooks.onTurn(.65))
  turnBar.append(turnLabel, turnLeft, turnRight)

  // ---- Top right: the purse, the light and the settings in one place.
  const side = document.createElement('div')
  side.className = 'menu-side'
  const purse = document.createElement('p')
  purse.className = 'menu-purse'
  purse.innerHTML = `<strong>\u20b9${playerPurse().balance}</strong><span>in your purse</span>`
  const light = document.createElement('div')
  light.className = 'menu-light'
  light.setAttribute('role', 'radiogroup')
  light.setAttribute('aria-label', 'Light')
  const query = new URLSearchParams(location.search)
  const now = query.get('rain') === '1' ? 'rain' : query.get('time') === 'evening' ? 'evening' : 'sunny'
  for (const choice of LIGHTS) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = choice.label
    b.setAttribute('role', 'radio')
    b.setAttribute('aria-checked', String(choice.id === now))
    // The light is built into the street, so another light loads the street again.
    b.addEventListener('click', () => {
      if (choice.id === now) return
      const next = new URLSearchParams(location.search)
      next.delete('rain')
      for (const [key, value] of new URLSearchParams(choice.query)) next.set(key, value)
      location.search = next.toString()
    })
    light.append(b)
  }
  const settings = document.createElement('button')
  settings.type = 'button'
  settings.className = 'menu-settings'
  settings.innerHTML = 'Settings<span> and sound</span>'
  settings.addEventListener('click', () => document.getElementById('settings-btn')?.click())
  side.append(purse, light, settings)

  root.append(scrim, stage, side, turnBar)
  document.body.append(drag, root)

  let activeCategory: Category = 'body'
  let helmetPreview = false

  nameInput.addEventListener('input', () => {
    hooks.onPatch({name: nameInput.value})
  })
  nameInput.addEventListener('keydown', e => {
    if (e.code === 'Enter' || e.code === 'Escape') {
      nameInput.blur()
      e.preventDefault()
    }
  })

  function syncCatLine() {
    const activeBtn = catButtons.get(activeCategory)
    if (!activeBtn) return
    const portraitPhone = innerWidth <= 780 && innerHeight > innerWidth
    if (portraitPhone) {
      catLine.style.width = `${Math.max(20, activeBtn.offsetWidth)}px`
      catLine.style.height = '3px'
      catLine.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`
    } else {
      const h = Math.max(18, activeBtn.offsetHeight - 14)
      catLine.style.width = '3px'
      catLine.style.height = `${h}px`
      catLine.style.transform = `translate3d(0, ${activeBtn.offsetTop + 7}px, 0)`
    }
  }
  window.addEventListener('resize', syncCatLine)

  function selectCategory(cat: Category) {
    activeCategory = cat
    helmetPreview = cat === 'helmet'
    hooks.onHelmetPreview(helmetPreview)
    hooks.onCategory(cat)
    render()
  }

  function addChosen(text: string) {
    const h = document.createElement('p')
    h.className = 'menu-chosen'
    h.textContent = text
    optionsCol.append(h)
  }

  function addSwatches(
    items: readonly {readonly label: string; readonly color: string; readonly stripe?: string}[],
    selected: number,
    key: string,
    onPick: (i: number) => void,
  ) {
    const row = document.createElement('div')
    row.className = 'menu-row'
    items.forEach((item, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'menu-swatch'
      b.dataset.opt = `${key}-${i}`
      b.style.setProperty('--swatch', item.color)
      b.setAttribute('aria-label', item.label)
      b.setAttribute('aria-pressed', String(i === selected))
      b.title = item.label
      if (item.stripe) {
        const stripe = document.createElement('span')
        stripe.className = 'menu-swatch-stripe'
        stripe.style.setProperty('--stripe', item.stripe)
        b.append(stripe)
      }
      b.addEventListener('click', () => onPick(i))
      row.append(b)
    })
    optionsCol.append(row)
  }

  function addSilhouettes(
    items: readonly {readonly label: string; readonly svg: string}[],
    selected: number,
    key: string,
    onPick: (i: number) => void,
  ) {
    const row = document.createElement('div')
    row.className = 'menu-row'
    items.forEach((item, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'menu-sil'
      b.dataset.opt = `${key}-${i}`
      b.setAttribute('aria-label', item.label)
      b.setAttribute('aria-pressed', String(i === selected))
      b.title = item.label
      b.innerHTML = item.svg
      b.addEventListener('click', () => onPick(i))
      row.append(b)
    })
    optionsCol.append(row)
  }

  function render() {
    const a = hooks.getAvatar()
    const scarf = hasHeadscarf(a.body)
    if (document.activeElement !== nameInput) nameInput.value = a.name

    // Update Hair category label to Scarf for headscarf-wearing bodies.
    const hairTab = catButtons.get('hair')
    if (hairTab) hairTab.textContent = scarf ? 'Scarf' : 'Hair'

    for (const [id, btn] of catButtons) {
      btn.setAttribute('aria-selected', String(id === activeCategory))
    }

    optionsCol.replaceChildren()
    switch (activeCategory) {
      case 'body':
        addChosen(AVATAR_BODIES[a.body].label)
        addSilhouettes(
          AVATAR_BODIES.map((b, i) => ({label: b.label, svg: BODY_SVGS[i] ?? BODY_SVGS[0]})),
          a.body,
          'body',
          i => hooks.onPatch({body: i}),
        )
        break
      case 'skin':
        addChosen(SKIN_TONES[a.skin].label)
        addSwatches(SKIN_TONES, a.skin, 'skin', i => hooks.onPatch({skin: i}))
        break
      case 'hair':
        if (scarf) {
          addChosen(`${SCARF_COLORS[a.hair].label} scarf`)
          addSwatches(SCARF_COLORS, a.hair, 'hair', i => hooks.onPatch({hair: i, cap: 0}))
        } else {
          const capLabel = a.cap > 0 ? ` · ${CAP_STYLES[a.cap].label}` : ''
          addChosen(`${HAIR_TONES[a.hair].label}${capLabel}`)
          addSwatches(HAIR_TONES, a.hair, 'hair', i => hooks.onPatch({hair: i}))
          addSilhouettes(
            CAP_STYLES.map((c, i) => ({label: c.label, svg: CAP_SVGS[i] ?? CAP_SVGS[0]})),
            a.cap,
            'cap',
            i => hooks.onPatch({cap: i}),
          )
        }
        break
      case 'top':
        addChosen(`${TOP_COLORS[a.topColor].label} ${TOP_STYLES[a.top].label.toLowerCase()}`)
        addSilhouettes(
          TOP_STYLES.map((t, i) => ({label: t.label, svg: TOP_SVGS[i] ?? TOP_SVGS[0]})),
          a.top,
          'top',
          i => hooks.onPatch({top: i}),
        )
        addSwatches(TOP_COLORS, a.topColor, 'topColor', i => hooks.onPatch({topColor: i}))
        break
      case 'bottom':
        addChosen(BOTTOM_STYLES[a.bottom].label)
        addSilhouettes(
          BOTTOM_STYLES.map((b, i) => ({label: b.label, svg: bottomSvg(i, b.color)})),
          a.bottom,
          'bottom',
          i => hooks.onPatch({bottom: i}),
        )
        break
      case 'helmet': {
        addChosen(HELMET_COLORS[a.helmet].label)
        addSwatches(HELMET_COLORS, a.helmet, 'helmet', i => {
          helmetPreview = true
          hooks.onHelmetPreview(true)
          hooks.onPatch({helmet: i})
        })
        const row = document.createElement('div')
        row.className = 'menu-row'
        const toggle = document.createElement('button')
        toggle.type = 'button'
        toggle.className = 'menu-sil'
        toggle.dataset.opt = 'helmet-toggle'
        toggle.setAttribute('aria-pressed', String(helmetPreview))
        toggle.setAttribute('aria-label', helmetPreview ? 'Remove helmet preview' : 'Try on helmet')
        toggle.title = helmetPreview ? 'Wearing helmet' : 'Try on helmet'
        toggle.innerHTML = HELMET_TRY_SVG
        toggle.addEventListener('click', () => {
          helmetPreview = !helmetPreview
          hooks.onHelmetPreview(helmetPreview)
          render()
        })
        row.append(toggle)
        optionsCol.append(row)
        break
      }
    }
    requestAnimationFrame(syncCatLine)
  }

  function stepOption(dir: -1 | 1) {
    const a = hooks.getAvatar()
    const cycle = (val: number, len: number) => (val + dir + len) % len
    switch (activeCategory) {
      case 'body': hooks.onPatch({body: cycle(a.body, AVATAR_BODIES.length)}); break
      case 'skin': hooks.onPatch({skin: cycle(a.skin, SKIN_TONES.length)}); break
      case 'hair':
        if (hasHeadscarf(a.body)) hooks.onPatch({hair: cycle(a.hair, SCARF_COLORS.length), cap: 0})
        else hooks.onPatch({cap: cycle(a.cap, CAP_STYLES.length)})
        break
      case 'top': hooks.onPatch({topColor: cycle(a.topColor, TOP_COLORS.length)}); break
      case 'bottom': hooks.onPatch({bottom: cycle(a.bottom, BOTTOM_STYLES.length)}); break
      case 'helmet': hooks.onPatch({helmet: cycle(a.helmet, HELMET_COLORS.length)}); break
    }
  }

  function stepCategory(dir: -1 | 1) {
    const idx = CATEGORIES.findIndex(c => c.id === activeCategory)
    const next = CATEGORIES[(idx + dir + CATEGORIES.length) % CATEGORIES.length]
    selectCategory(next.id)
  }

  render()

  return {
    root,
    drag,
    render,
    selectCategory,
    stepCategory,
    stepOption,
    get category() { return activeCategory },
    get helmetPreview() { return helmetPreview },
    isTyping: () => document.activeElement === nameInput,
    leave() {
      drag.hidden = true
      root.classList.add('leaving')
    },
    hide() {
      drag.hidden = true
      root.hidden = true
    },
  }
}
