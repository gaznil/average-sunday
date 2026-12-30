// The menu: five plain words, one of them marked. Friends only and the code are pages in the same place, with the same list.
import {design} from '../../core/design'
import {state} from '../../core/stage'
import {room} from '../../online/room'

export type Line = 'play' | 'friends' | 'code' | 'character' | 'settings'
export interface HomeHooks {
  onPlay(): void
  onCharacter(): void
  onSettings(): void
  /** The marked line, or the page that is open. The scene answers it. */
  onFocus(line: Line): void
  /** Name of the person, for the words under the list. */
  name(): string
}
interface Item {id: string, line?: Line, label: string, hint: string, go(): void}
interface Page {title?: string, big?: string, field?: boolean, items: Item[]}

export function createHome(hooks: HomeHooks) {
  design()
  const root = document.querySelector<HTMLElement>('#menu-home')!
  const $ = <E extends HTMLElement>(s: string) => root.querySelector<E>(s)!
  const head = $('.menu-head'), big = $('.menu-big'), field = $<HTMLInputElement>('.menu-code'), list = $('.menu-list'), band = $('.menu-band'), hint = $('.menu-hint')
  let where: 'home' | 'friends' | 'code' = 'home', busy = false, said = '', at = 0, items: Item[] = []

  const home = (): Page => ({items: [
    room.code
      ? {id: 'menu-play', line: 'play', label: 'Join your friends', hint: `Their street, ${room.spoken}.`, go: hooks.onPlay}
      : {id: 'menu-play', line: 'play', label: 'Play', hint: 'The public street. Everybody can come.', go: hooks.onPlay},
    room.code
      ? {id: 'menu-public', line: 'friends', label: 'Public street', hint: 'Leave the street of your friends, play with everybody.', go() { room.choose(''); hooks.onPlay() }}
      : {id: 'menu-friends', line: 'friends', label: 'Friends only', hint: 'A street of your own. Who has the code gets in.', go: () => void make()},
    {id: 'menu-code', line: 'code', label: 'I have a code', hint: 'Six letters from a friend.', go: () => open('code')},
    {id: 'menu-character', line: 'character', label: 'Your character', hint: `${hooks.name()}. Face, clothes, name, weather.`, go: hooks.onCharacter},
    {id: 'menu-settings', line: 'settings', label: 'Settings', hint: 'Picture, sound, steering.', go: hooks.onSettings},
  ]})
  const friends = (): Page => room.code && !busy
    ? {title: 'Your friends come in with', big: room.spoken, items: [
        {id: 'menu-invite', label: 'Send invite', hint: 'Sends the code and a link.', go: () => void invite()},
        {id: 'menu-play', label: 'Play', hint: 'You can invite more friends from the street too.', go: hooks.onPlay},
        {id: 'menu-back', label: 'Back', hint: '', go: () => open('home')},
      ]}
    : {title: busy ? 'Opening your street' : 'No line just now', items: [
        ...busy ? [] : [{id: 'menu-again', label: 'Try again', hint: 'The street for friends needs the internet.', go: () => void make()}],
        {id: 'menu-back', label: 'Back', hint: '', go: () => open('home')},
      ]}
  const code = (): Page => ({title: 'The code of your friends', field: true, items: [
    {id: 'menu-join', label: 'Join', hint: 'Six letters.', go: () => void enter()},
    {id: 'menu-back', label: 'Back', hint: '', go: () => open('home')},
  ]})

  async function make() {
    where = 'friends'
    hooks.onFocus('friends')
    if (room.code) return render()
    busy = true; render()
    await room.create()
    busy = false
    if (where === 'friends') render()
  }
  async function invite() {
    const how = await room.invite()
    say(how === 'copied' ? 'Link copied. Paste it to your friends.' : how === 'failed' ? room.link : 'Sent.')
  }
  async function enter() {
    const text = room.clean(field.value)
    if (!room.valid(text)) return say('A code has six letters.')
    if (busy) return
    busy = true; say('Looking for the street')
    const found = await room.look(text)
    busy = false
    if (found !== 'open') return say(found === 'unknown' ? 'No street has this code.' : found === 'full' ? 'That street is full, 16 people.' : 'No line just now. Try again.')
    room.choose(text)
    hooks.onPlay()
  }

  function say(text: string) { said = text; hint.textContent = said || items[at]?.hint || '' }
  /** The band glides to the marked line and is as long as its word. */
  function mark(next: number, glide = true) {
    at = Math.max(0, Math.min(items.length - 1, next))
    const buttons = [...list.querySelectorAll('button')], b = buttons[at]
    buttons.forEach((o, i) => o.classList.toggle('on', i === at))
    if (!b) return
    if (!glide) band.style.transition = 'none'
    band.style.top = `${b.offsetTop}px`; band.style.height = `${b.offsetHeight}px`
    band.style.width = `${b.offsetWidth}px`
    if (!glide) { void band.offsetWidth; band.style.transition = '' }
    if (!said) hint.textContent = items[at].hint
    hooks.onFocus(where === 'home' ? items[at].line! : where)
  }
  function render(keep = 0) {
    const page = where === 'home' ? home() : where === 'friends' ? friends() : code()
    items = page.items; said = ''
    head.hidden = !page.title; head.textContent = page.title ?? ''
    big.hidden = !page.big; big.textContent = page.big ?? ''
    field.hidden = !page.field
    list.querySelectorAll('button').forEach(b => b.remove())
    items.forEach((item, i) => {
      const b = document.createElement('button')
      b.type = 'button'; b.id = item.id; b.textContent = item.label
      b.style.setProperty('--n', String(i))
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && at !== i) { said = ''; mark(i) } })
      b.addEventListener('focus', () => { if (at !== i) { said = ''; mark(i) } })
      b.addEventListener('click', () => { mark(i); item.go() })
      list.append(b)
    })
    root.dataset.page = where
    mark(keep, false)
  }
  function open(next: typeof where, keep = 0) {
    where = next
    render(keep)
    if (next === 'code') { field.value = ''; field.focus({preventScroll: true}) }
  }
  field.addEventListener('keydown', e => {
    if (e.code === 'Enter') { e.preventDefault(); void enter() }
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); open('home', 2) }
  })
  field.addEventListener('input', () => {
    const text = room.clean(field.value)
    field.value = text.length > 3 ? text.slice(0, 3) + ' ' + text.slice(3) : text
    say('')
  })
  // The letters may arrive after the first look: measure the band again.
  void document.fonts?.ready.then(() => mark(at, false))
  const again = () => mark(at, false)
  window.addEventListener('resize', again)
  render()
  // Came by a link: is the street still there?
  if (room.code && !import.meta.env.DEV) void room.look(room.code).then(found => {
    if (found === 'unknown') { room.choose(''); render(); say('That street is closed. The public one is open.') }
    else if (found === 'full') say('That street is full, 16 people.')
  })

  return {
    root, say,
    get page() { return where },
    get line() { return items[at]?.line ?? where },
    typing: () => document.activeElement === field,
    step(by: number) { said = ''; mark((at + by + items.length) % items.length) },
    press() { items[at]?.go() },
    /** False: nothing to go back from. */
    back() { if (where === 'home') return false; open('home', where === 'friends' ? 1 : 2); return true },
    show(on: boolean, keep = at) { root.classList.toggle('away', !on); root.inert = !on || !state.lobby; if (on) render(keep) },
    remove() { window.removeEventListener('resize', again); root.remove() },
  }
}
