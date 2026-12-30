import type {Order} from './people'

export const prices: Record<Order, number> = {tea: 12, smoke: 18, both: 30}
export const names: Record<Order, string> = {tea: 'Tea', smoke: 'Cigarette', both: 'Tea and cigarette'}
export type Stage = 'idle' | 'order' | 'pay' | 'ready' | 'using'

export function makeMenu(actions: {
  prompt(): void; select(order: Order): void; pay(cash: boolean): void; close(): void
}) {
  const root = document.createElement('div')
  root.id = 'milma-ui'
  const sheet = document.createElement('style')
  sheet.textContent = `
    #milma-ui{position:fixed;inset:0;z-index:17;pointer-events:none;color:#fff6e2;font:600 15px/1.45 system-ui,'Nirmala UI',sans-serif}
    #milma-ui [hidden]{display:none!important}
    #milma-ui button{pointer-events:auto;cursor:pointer;font:inherit;color:inherit;background:#2d2820;border:1px solid #655848;border-radius:9px;padding:9px 14px}
    #milma-ui button:hover,#milma-ui button:focus-visible{background:#473929;border-color:#c29b66}
    #milma-ui .prompt,#milma-ui .subtitle{position:absolute;left:50%;transform:translateX(-50%);text-align:center;width:max-content;max-width:90vw}
    #milma-ui .prompt{bottom:max(16%,104px);background:#17140fed;border-color:#90724a}
    #milma-ui .subtitle{bottom:max(7%,40px);padding:6px 13px;background:#17140fe8;border-radius:6px}
    #milma-ui .subtitle small{display:block;color:#e1d5c1;font-weight:400}
    #milma-ui .scrim{position:absolute;inset:0;display:grid;place-items:center;background:#160f0960;pointer-events:auto}
    #milma-ui .panel{box-sizing:border-box;width:min(400px,94vw);padding:22px;background:#201b15;border:1px solid #74624a;border-radius:14px;box-shadow:0 12px 52px #0008}
    #milma-ui header{display:flex;justify-content:space-between;align-items:center;margin-bottom:15px}
    #milma-ui h2{font:700 27px Georgia,serif;margin:0}
    #milma-ui .balance{color:#e8bd82}
    #milma-ui .choices{display:grid;gap:7px}
    #milma-ui .choices button{display:flex;justify-content:space-between;gap:12px}
    #milma-ui footer{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:14px}
    #milma-ui .note{color:#e6b692}
  `
  function button(label: string, act: () => void) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.onclick = act
    return b
  }
  const prompt = button('', actions.prompt)
  prompt.className = 'prompt'
  const sub = document.createElement('div')
  sub.className = 'subtitle'
  const Malayalam = document.createTextNode('')
  const english = document.createElement('small')
  sub.append(Malayalam, english)

  const scrim = document.createElement('div')
  scrim.className = 'scrim'
  const panel = document.createElement('section')
  panel.className = 'panel'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-label', 'Milma')
  const header = document.createElement('header')
  const title = document.createElement('h2')
  title.textContent = 'Milma'
  const balance = document.createElement('span')
  balance.className = 'balance'
  header.append(title, balance)
  const choices = document.createElement('div')
  choices.className = 'choices'
  const paying = document.createElement('div')
  paying.className = 'choices'
  for (const order of ['tea', 'smoke', 'both'] as const) {
    const b = button(names[order], () => actions.select(order))
    const price = document.createElement('span')
    price.textContent = '₹' + prices[order]
    b.append(price)
    choices.append(b)
  }
  const total = document.createElement('div')
  paying.append(total, button('GPay', () => actions.pay(false)), button('Cash', () => actions.pay(true)))
  const footer = document.createElement('footer')
  const note = document.createElement('span')
  note.className = 'note'
  note.setAttribute('role', 'status')
  footer.append(note, button('Close', actions.close))
  panel.append(header, choices, paying, footer)
  scrim.append(panel)
  root.append(sheet, prompt, scrim, sub)
  document.body.append(root)
  prompt.hidden = scrim.hidden = sub.hidden = true
  let previousStage: Stage = 'idle', previousHint = '', previousLine = ''
  return {
    show(stage: Stage, order: Order | null, rupees: number, hint: string, message: string, line: string) {
      if (hint !== previousHint) {
        previousHint = hint
        prompt.hidden = !hint
        prompt.textContent = document.documentElement.classList.contains('finger') ? hint.replace(/^E \u00b7 /, '') : hint
      }
      if (stage !== previousStage) {
        scrim.hidden = stage !== 'order' && stage !== 'pay'
        choices.hidden = stage !== 'order'
        paying.hidden = stage !== 'pay'
        if (!scrim.hidden) (stage === 'order' ? choices : paying).querySelector('button')?.focus()
        else if (document.activeElement instanceof HTMLElement && root.contains(document.activeElement)) document.activeElement.blur()
        previousStage = stage
      }
      if (!scrim.hidden) {
        balance.textContent = '₹' + rupees
        total.textContent = order ? names[order] + ' · ₹' + prices[order] : ''
        note.textContent = message
      }
      if (line !== previousLine) {
        previousLine = line
        const [ml, en] = line.split(' · ')
        Malayalam.textContent = ml
        english.textContent = en ?? ''
        sub.hidden = !line
      }
    },
  }
}
