import {design} from '../../core/design'
import './credits.css'

let dialog: HTMLDialogElement | undefined
let opener: HTMLElement | undefined

function createCredits() {
  design()
  const view = document.createElement('dialog')
  view.id = 'credits'
  view.setAttribute('aria-labelledby', 'credits-title')
  view.innerHTML = `
    <div class="credits-sheet">
      <header><h1 id="credits-title">Credits</h1><form method="dialog"><button autofocus>Close</button></form></header>
      <div class="credits-list" role="region" aria-label="Credits list" tabindex="0"></div>
    </div>`
  view.addEventListener('close', () => opener?.focus({preventScroll: true}))
  document.body.append(view)
  return view
}

export async function openCredits(from: HTMLElement) {
  dialog ??= createCredits()
  if (dialog.open) return
  opener = from
  dialog.classList.toggle('credits-street', !document.body.classList.contains('sunday-menu'))
  dialog.showModal()
  const list = dialog.querySelector<HTMLElement>('.credits-list')!
  list.scrollTop = 0
  if (list.dataset.loaded) return
  list.textContent = 'Loading credits…'
  try {
    const response = await fetch('/credits-content.html')
    if (!response.ok) throw Error(String(response.status))
    list.innerHTML = await response.text()
    list.dataset.loaded = 'true'
  } catch {
    list.innerHTML = '<p>Credits could not load. <a href="/credits.txt">Read the text credits</a>.</p>'
  }
}
