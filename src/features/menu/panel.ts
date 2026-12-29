// Start screen: one column of words over the living street. What you can choose is written, colours are shown,
// and only the chosen thing is mango. Play reads as a sentence: Play as Kiran.
import {
  AVATAR_BODIES, BOTTOM_STYLES, CAP_STYLES, HAIR_TONES, HELMET_COLORS, MAX_NAME_LENGTH,
  PERSON_ORDER, SCARF_COLORS, SKIN_TONES, TOP_COLORS, TOP_STYLES, hasHeadscarf, isStockName, type Avatar,
} from '../../core/avatar'
import {knows, learn} from '../../core/settings'
import {MENU_STYLE} from './style'

const LIGHTS = [
  {id: 'sunny', label: 'Sunny', query: 'time=sunny'},
  {id: 'evening', label: 'Evening', query: 'time=evening'},
  {id: 'rain', label: 'Rain', query: 'time=overcast&rain=1'},
] as const

export type Category = 'body' | 'skin' | 'hair' | 'top' | 'bottom' | 'helmet' | 'weather'

export const CATEGORIES: readonly {readonly id: Category; readonly label: string; readonly portrait: boolean}[] = [
  {id: 'body', label: 'Person', portrait: false},
  {id: 'skin', label: 'Skin', portrait: true},
  {id: 'hair', label: 'Hair', portrait: true},
  {id: 'top', label: 'Top', portrait: false},
  {id: 'bottom', label: 'Bottom', portrait: false},
  {id: 'helmet', label: 'Helmet', portrait: true},
  {id: 'weather', label: 'Weather', portrait: false},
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

  const head = document.createElement('header')
  head.className = 'menu-head'
  head.innerHTML = '<h1 class="menu-title"><img src="/assets/menu/title.webp" alt="Average Sunday" width="1200" height="492"></h1>'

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

  const optionsCol = document.createElement('div')
  optionsCol.className = 'menu-options'
  optionsCol.setAttribute('role', 'tabpanel')
  studio.append(catBar, optionsCol)

  // ---- One sentence: Play as <name>. The name is written straight into it.
  const actions = document.createElement('div')
  actions.className = 'menu-actions'

  const playBtn = document.createElement('button')
  playBtn.id = 'menu-play'
  playBtn.type = 'button'
  playBtn.textContent = 'Play'
  playBtn.addEventListener('click', () => hooks.onPlay())

  const nameWrap = document.createElement('label')
  nameWrap.className = 'menu-as'
  nameWrap.textContent = 'as'
  const nameInput = document.createElement('input')
  nameInput.id = 'menu-name'
  nameInput.type = 'text'
  nameInput.maxLength = MAX_NAME_LENGTH
  nameInput.autocomplete = 'off'
  nameInput.spellcheck = false
  nameInput.placeholder = 'your name'
  nameInput.setAttribute('aria-label', 'Your name')
  nameWrap.append(nameInput)

  const randomBtn = document.createElement('button')
  randomBtn.id = 'menu-random'
  randomBtn.type = 'button'
  randomBtn.className = 'menu-quiet'
  randomBtn.textContent = 'Random look'
  randomBtn.addEventListener('click', () => hooks.onRandom())

  actions.append(playBtn, nameWrap, randomBtn)
  stage.append(head, studio, actions)

  // ---- Turning: drag the character. The hint goes for good after the first drag; the buttons show only for the keyboard.
  const turnBar = document.createElement('div')
  turnBar.className = 'menu-turn'
  const turnHint = document.createElement('span')
  turnHint.textContent = 'Drag to turn'
  turnHint.hidden = knows('turn', 1)
  drag.addEventListener('pointerup', () => { learn('turn'); turnHint.hidden = true })
  const turnButton = (label: string, by: number) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'menu-turn-btn'
    b.textContent = label
    b.addEventListener('click', () => hooks.onTurn(by))
    return b
  }
  turnBar.append(turnHint, turnButton('Turn left', -.65), turnButton('Turn right', .65))

  const settings = document.createElement('button')
  settings.type = 'button'
  settings.className = 'menu-settings menu-quiet'
  settings.textContent = 'Settings'
  settings.addEventListener('click', () => document.getElementById('settings-btn')?.click())

  // The light is built into the street, so another weather loads the street again.
  const query = new URLSearchParams(location.search)
  const weather = query.get('rain') === '1' ? 'rain' : query.get('time') === 'evening' ? 'evening' : 'sunny'
  function setWeather(i: number) {
    const choice = LIGHTS[i]
    if (choice.id === weather) return
    const next = new URLSearchParams(location.search)
    next.delete('rain')
    for (const [key, value] of new URLSearchParams(choice.query)) next.set(key, value)
    location.search = next.toString()
  }

  root.append(scrim, stage, settings, turnBar)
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

  /** A name the game gave changes with the person; a typed one stays. */
  function pickPerson(body: number) {
    hooks.onPatch(isStockName(hooks.getAvatar().name) ? {body, name: AVATAR_BODIES[body].label} : {body})
  }

  /** A costume settles some choices: their tabs are not offered. */
  function offered(cat: Category) {
    const fixed: Partial<Avatar> = AVATAR_BODIES[hooks.getAvatar().body].fixed ?? {}
    if (cat === 'hair') return fixed.hair === undefined
    if (cat === 'bottom') return fixed.bottom === undefined
    if (cat === 'top') return fixed.top === undefined || fixed.topColor === undefined
    return true
  }

  function addSwatches(
    items: readonly {readonly label: string; readonly color: string; readonly stripe?: string}[],
    selected: number,
    key: string,
    onPick: (i: number) => void,
  ) {
    const row = document.createElement('div')
    row.className = 'menu-row'
    row.style.setProperty('--across', String(items.length > 6 ? 4 : items.length))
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

  function addWords(labels: readonly string[], selected: number, key: string, onPick: (i: number) => void) {
    const row = document.createElement('div')
    row.className = 'menu-words'
    labels.forEach((label, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'menu-word'
      b.dataset.opt = `${key}-${i}`
      b.textContent = label
      b.setAttribute('aria-pressed', String(i === selected))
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

    if (!offered(activeCategory)) activeCategory = 'body'
    for (const [id, btn] of catButtons) {
      btn.setAttribute('aria-selected', String(id === activeCategory))
      btn.hidden = !offered(id)
    }

    optionsCol.replaceChildren()
    switch (activeCategory) {
      case 'body':
        addWords(PERSON_ORDER.map(i => AVATAR_BODIES[i].label), PERSON_ORDER.indexOf(a.body), 'body', i => pickPerson(PERSON_ORDER[i]))
        // The buttons keep the number of the person, not their place in the list.
        optionsCol.lastElementChild!.querySelectorAll<HTMLElement>('button').forEach((b, i) => { b.dataset.opt = `body-${PERSON_ORDER[i]}` })
        break
      case 'skin':
        addSwatches(SKIN_TONES, a.skin, 'skin', i => hooks.onPatch({skin: i}))
        break
      case 'hair':
        if (scarf) addSwatches(SCARF_COLORS, a.hair, 'hair', i => hooks.onPatch({hair: i, cap: 0}))
        else {
          addSwatches(HAIR_TONES, a.hair, 'hair', i => hooks.onPatch({hair: i}))
          addWords(CAP_STYLES.map(c => c.label), a.cap, 'cap', i => hooks.onPatch({cap: i}))
        }
        break
      case 'top':
        addSwatches(TOP_COLORS, a.topColor, 'topColor', i => hooks.onPatch({topColor: i}))
        if (AVATAR_BODIES[a.body].fixed?.top === undefined) addWords(TOP_STYLES.map(t => t.label), a.top, 'top', i => hooks.onPatch({top: i}))
        break
      case 'bottom':
        addWords(BOTTOM_STYLES.map(b => b.label), a.bottom, 'bottom', i => hooks.onPatch({bottom: i}))
        break
      case 'helmet':
        addSwatches(HELMET_COLORS, a.helmet, 'helmet', i => hooks.onPatch({helmet: i}))
        break
      case 'weather':
        addWords(LIGHTS.map(l => l.label), LIGHTS.findIndex(l => l.id === weather), 'weather', setWeather)
        break
    }
  }

  function stepOption(dir: -1 | 1) {
    const a = hooks.getAvatar()
    const cycle = (val: number, len: number) => (val + dir + len) % len
    switch (activeCategory) {
      case 'body': pickPerson(PERSON_ORDER[cycle(PERSON_ORDER.indexOf(a.body), PERSON_ORDER.length)]); break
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
    const list = CATEGORIES.filter(c => offered(c.id))
    const idx = list.findIndex(c => c.id === activeCategory)
    const next = list[(idx + dir + list.length) % list.length]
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
