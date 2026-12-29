// The second half of the sentence on the start screen: Play as Kiran, on the public street, or only with friends who have the code.
import {room} from '../../online/room'

export function createWhere() {
  const root = document.createElement('div')
  root.className = 'menu-where'
  root.setAttribute('role', 'group')
  root.setAttribute('aria-label', 'Which street')
  let typing = false, busy = false, said = '', typed = ''
  let field: HTMLInputElement | null = null

  function word(text: string, on: boolean | null, go: () => void) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'menu-word'
    b.textContent = text
    b.disabled = busy
    if (on !== null) b.setAttribute('aria-pressed', String(on))
    b.addEventListener('click', go)
    root.append(b)
    return b
  }
  const say = (text: string) => { said = text; render() }

  async function make() {
    busy = true; say('One moment')
    const made = await room.create()
    busy = false; typing = false
    say(made ? '' : 'No line just now. Try again.')
  }
  async function enter() {
    const code = room.clean(typed)
    if (!room.valid(code)) return say('A code has six letters')
    const found = await room.look(code)
    if (found !== 'open') return say(found === 'unknown' ? 'No street has this code' : found === 'full' ? 'That street is full' : 'No line just now. Try again.')
    typing = false; typed = ''; room.choose(code); say('')
  }

  function render() {
    root.replaceChildren()
    field = null
    word('Public street', !room.code && !typing, () => { typing = false; room.choose(''); say('') })
    word('Friends only', !!room.code, () => { if (!room.code) void make() })
    if (room.code) {
      const code = document.createElement('strong')
      code.textContent = room.spoken
      root.append(code)
      word('Send invite', null, async () => {
        const how = await room.invite()
        say(how === 'copied' ? 'Link copied' : how === 'failed' ? room.link : '')
      })
    } else if (typing) {
      field = document.createElement('input')
      field.maxLength = 8
      field.autocomplete = 'off'
      field.spellcheck = false
      field.placeholder = 'CODE'
      field.value = typed
      field.setAttribute('aria-label', 'Code of your friends')
      field.addEventListener('input', () => { typed = field!.value })
      field.addEventListener('keydown', e => {
        if (e.code === 'Enter') { e.preventDefault(); void enter() }
        if (e.code === 'Escape') { typing = false; say('') }
      })
      root.append(field)
      word('Go', null, () => void enter())
      field.focus()
    } else word('I have a code', null, () => { typing = true; say('') })
    if (said) {
      const p = document.createElement('span')
      p.setAttribute('role', 'status')
      p.textContent = said
      root.append(p)
    }
  }
  render()
  // Came by a link: is the street still there?
  if (room.code && !import.meta.env.DEV) void room.look(room.code).then(found => {
    if (found === 'unknown') { room.choose(''); say('That street is closed') }
    else if (found === 'full') say('That street is full, 16 people')
  })
  return {root, get typing() { return !!field && document.activeElement === field }}
}
