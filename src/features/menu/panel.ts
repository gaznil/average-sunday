// Interactive character select overlay: 6 categories, keyboard + touch, live 3D callbacks, zero web-form clutter.
import {
  AVATAR_BODIES, BOTTOM_STYLES, CAP_STYLES, HAIR_TONES, HELMET_COLORS, MAX_NAME_LENGTH,
  SKIN_TONES, TOP_COLORS, TOP_STYLES, type Avatar,
} from '../../core/avatar'
import {MENU_STYLE} from './style'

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

  // ---- Header: calm monumental title + borderless inline nameplate.
  const head = document.createElement('header')
  head.className = 'menu-head'
  head.innerHTML = `<p class="menu-kicker">Caltex Junction · Kannur</p><h1 class="menu-title">Average Sunday</h1>`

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
    '<svg class="menu-edit-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  )
  identity.append(nameWrap)

  const summary = document.createElement('p')
  summary.className = 'menu-summary'
  head.append(identity, summary)

  // ---- Studio selector: 6 calm category pills + focused frosted tray.
  const studio = document.createElement('div')
  studio.className = 'menu-studio'

  const catBar = document.createElement('div')
  catBar.className = 'menu-cats'
  catBar.setAttribute('role', 'tablist')
  catBar.setAttribute('aria-label', 'Customize character')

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

  const tray = document.createElement('div')
  tray.className = 'menu-tray'
  tray.setAttribute('role', 'tabpanel')
  studio.append(catBar, tray)

  // ---- Bottom primary actions: Play + Random.
  const actions = document.createElement('div')
  actions.className = 'menu-actions'

  const playBtn = document.createElement('button')
  playBtn.id = 'menu-play'
  playBtn.type = 'button'
  playBtn.innerHTML = '<span>Play</span><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>'
  playBtn.addEventListener('click', () => hooks.onPlay())

  const randomBtn = document.createElement('button')
  randomBtn.id = 'menu-random'
  randomBtn.type = 'button'
  randomBtn.className = 'menu-ghost'
  randomBtn.setAttribute('aria-label', 'Random character')
  randomBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg><span>Random</span>'
  randomBtn.addEventListener('click', () => hooks.onRandom())

  actions.append(playBtn, randomBtn)
  stage.append(head, studio, actions)

  // ---- Bottom-right turntable cue + accessible rotate buttons for touch/keyboard parity.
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

  root.append(scrim, stage, turnBar)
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

  function selectCategory(cat: Category) {
    activeCategory = cat
    helmetPreview = cat === 'helmet'
    hooks.onHelmetPreview(helmetPreview)
    hooks.onCategory(cat)
    render()
  }

  function makeGroup(label: string, value: string) {
    const header = document.createElement('div')
    header.className = 'menu-group-label'
    const l = document.createElement('span')
    l.textContent = label
    const v = document.createElement('span')
    v.className = 'menu-group-val'
    v.textContent = value
    header.append(l, v)
    tray.append(header)
  }

  function addPills(
    items: readonly {readonly label: string; readonly color?: string}[],
    selected: number,
    key: string,
    onPick: (i: number) => void,
  ) {
    const row = document.createElement('div')
    row.className = 'menu-pills'
    items.forEach((item, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'menu-pill'
      b.dataset.opt = `${key}-${i}`
      b.setAttribute('aria-pressed', String(i === selected))
      if (item.color) {
        const dot = document.createElement('span')
        dot.className = 'menu-pill-dot'
        dot.style.background = item.color
        b.append(dot)
      }
      const txt = document.createElement('span')
      txt.textContent = item.label
      b.append(txt)
      b.addEventListener('click', () => onPick(i))
      row.append(b)
    })
    tray.append(row)
  }

  function addSwatches(
    items: readonly {readonly label: string; readonly color: string; readonly stripe?: string}[],
    selected: number,
    key: string,
    onPick: (i: number) => void,
  ) {
    const row = document.createElement('div')
    row.className = 'menu-swatches'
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
    tray.append(row)
  }

  function render() {
    const a = hooks.getAvatar()
    if (document.activeElement !== nameInput) nameInput.value = a.name
    const topLabel = `${TOP_COLORS[a.topColor].label} ${TOP_STYLES[a.top].label.toLowerCase()}`
    const botLabel = BOTTOM_STYLES[a.bottom].label.toLowerCase()
    summary.textContent = `${AVATAR_BODIES[a.body].label} · ${topLabel} · ${botLabel}`

    for (const [id, btn] of catButtons) {
      btn.setAttribute('aria-selected', String(id === activeCategory))
    }

    tray.replaceChildren()
    switch (activeCategory) {
      case 'body':
        makeGroup('Character', AVATAR_BODIES[a.body].label)
        addPills(AVATAR_BODIES, a.body, 'body', i => hooks.onPatch({body: i}))
        break
      case 'skin':
        makeGroup('Skin tone', SKIN_TONES[a.skin].label)
        addSwatches(SKIN_TONES, a.skin, 'skin', i => hooks.onPatch({skin: i}))
        break
      case 'hair':
        makeGroup('Hair', HAIR_TONES[a.hair].label)
        addSwatches(HAIR_TONES, a.hair, 'hair', i => hooks.onPatch({hair: i}))
        makeGroup('Cap', CAP_STYLES[a.cap].label)
        addPills(CAP_STYLES, a.cap, 'cap', i => hooks.onPatch({cap: i}))
        break
      case 'top':
        makeGroup('Style', TOP_STYLES[a.top].label)
        addPills(TOP_STYLES, a.top, 'top', i => hooks.onPatch({top: i}))
        makeGroup('Colour', TOP_COLORS[a.topColor].label)
        addSwatches(TOP_COLORS, a.topColor, 'topColor', i => hooks.onPatch({topColor: i}))
        break
      case 'bottom':
        makeGroup('Bottom', BOTTOM_STYLES[a.bottom].label)
        addPills(BOTTOM_STYLES, a.bottom, 'bottom', i => hooks.onPatch({bottom: i}))
        break
      case 'helmet': {
        makeGroup('Helmet colour', HELMET_COLORS[a.helmet].label)
        addSwatches(HELMET_COLORS, a.helmet, 'helmet', i => {
          helmetPreview = true
          hooks.onHelmetPreview(true)
          hooks.onPatch({helmet: i})
        })
        const row = document.createElement('div')
        row.className = 'menu-pills'
        const toggle = document.createElement('button')
        toggle.type = 'button'
        toggle.className = 'menu-pill'
        toggle.dataset.opt = 'helmet-toggle'
        toggle.setAttribute('aria-pressed', String(helmetPreview))
        toggle.textContent = helmetPreview ? 'Try on: Wearing' : 'Try on: Off'
        toggle.addEventListener('click', () => {
          helmetPreview = !helmetPreview
          hooks.onHelmetPreview(helmetPreview)
          render()
        })
        row.append(toggle)
        tray.append(row)
        break
      }
    }
  }

  function stepOption(dir: -1 | 1) {
    const a = hooks.getAvatar()
    const cycle = (val: number, len: number) => (val + dir + len) % len
    switch (activeCategory) {
      case 'body': hooks.onPatch({body: cycle(a.body, AVATAR_BODIES.length)}); break
      case 'skin': hooks.onPatch({skin: cycle(a.skin, SKIN_TONES.length)}); break
      case 'hair': hooks.onPatch({cap: cycle(a.cap, CAP_STYLES.length)}); break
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
