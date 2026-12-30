// The one place for what the player can do now (docs/BLUEPRINT.md, D9). A feature hands in its offer; this file decides
// where it stands, which of two on the same key is shown, and that only the one shown acts.
// Computer: a stack at the bottom right, words first and the key at the edge, as in big open-world games: never over the player.
// Phone: what has a button under the right thumb is never drawn a second time (features/touch reads `top`); the rest stands right above those buttons.
import {design} from './design.ts'
import {knows} from './settings.ts'

export interface Offer{
  /** What stands on the key: E, F, G, H, 1, 2, Esc. */
  key:string
  /** Who wins when two want the same key: the smaller number. */
  order:number
  act():void
  /** One word for the round button of a phone, when the label has more. */
  short?:string
  /** The hint goes away on a computer once this was done twice (core/settings.ts, `learn`). */
  teach?:string
}
interface Entry extends Offer{name:string;label:string;held:boolean;on:boolean;button:HTMLButtonElement;words:HTMLElement}

const STYLE=`
#offers{position:fixed;right:max(26px,env(safe-area-inset-right));bottom:max(34px,env(safe-area-inset-bottom));z-index:12;max-width:31vw;pointer-events:none;
  display:flex;flex-direction:column;align-items:flex-end;gap:6px;color:var(--cream);font:700 18px/1.2 var(--face);text-align:right}
body:not(.sunday-touch):has(#meter:not(.off)) #offers{bottom:calc(max(34px,env(safe-area-inset-bottom)) + 166px)}
#offers button{pointer-events:auto;display:flex;align-items:center;justify-content:flex-end;gap:11px;min-height:44px;padding:4px 0 4px 14px;border:0;background:none;color:inherit;font:inherit;
  text-align:right;text-shadow:0 1px 2px #0b0f0de6,0 0 12px #0b0f0dcc,0 0 3px #0b0f0d;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#offers button:is(:hover,:focus-visible){color:var(--mango)}
#offers button:focus-visible{outline:3px solid var(--mango);outline-offset:3px;border-radius:var(--corner)}
#offers kbd{flex:none;display:inline-grid;place-items:center;min-width:32px;height:32px;box-sizing:border-box;padding:0 9px;border-radius:9px;background:var(--mango);color:var(--ink);
  font:800 15px/1 var(--face);text-shadow:none;box-shadow:0 2px 10px #0b0f0d66}
#offers p{margin:0;padding:5px 0;text-shadow:0 1px 2px #0b0f0de6,0 0 12px #0b0f0dcc,0 0 3px #0b0f0d;font-size:16px;font-weight:600}
#offers [hidden],html:not(.finger) #offers .known,body:is(.sunday-menu,.sunday-menu-fade,.settings-open,.hotel-order) #offers{display:none}
.finger #offers{max-width:calc(33.3vw - max(16px,env(safe-area-inset-right)));font-size:15px;right:max(16px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom))}
.finger #offers button{padding:0 16px;border-radius:22px;background:rgba(11,15,13,.78)}
.finger #offers kbd{display:none}
.finger #offers p{font-size:14px}
body.sunday-touch #offers{bottom:calc(max(22px,env(safe-area-inset-bottom)) + 130px)}
body.sunday-touch #offers :is([data-key=E],[data-key=F],[data-key=G],[data-key=H]){display:none}
body.touch-pedals #offers{bottom:calc(max(20px,env(safe-area-inset-bottom)) + 176px)}
@media (orientation:landscape) and (max-height:520px){
  .finger #offers{right:max(20px,env(safe-area-inset-right))}
  body.sunday-touch #offers{bottom:calc(max(16px,env(safe-area-inset-bottom)) + 120px)}
  body.touch-pedals #offers{bottom:calc(max(12px,env(safe-area-inset-bottom)) + clamp(74px,26dvh,100px) + 58px)}
}
@media (orientation:portrait) and (max-width:520px){
  .finger #offers{max-width:24vw}
  .finger #offers button{padding:0 11px}
  .finger #offers p{max-width:22vw}
  body.sunday-touch #offers{bottom:calc(max(22px,env(safe-area-inset-bottom)) + 184px)}
  body.touch-pedals #offers{bottom:calc(max(20px,env(safe-area-inset-bottom)) + 234px)}
}`

const all:Entry[]=[],notes=new Map<string,HTMLElement>()
const typing=(e:Event)=>e.target instanceof HTMLElement&&!!e.target.closest('input,textarea,[contenteditable=true]')
let box:HTMLElement|null=null

function build(){
  design()
  const style=document.createElement('style')
  style.textContent=STYLE
  document.head.append(style)
  box=document.createElement('section')
  box.id='offers';box.setAttribute('aria-label','What you can do here')
  document.body.append(box)
  // Offer keys belong to the winning offer shown, and to nobody else. Without an offer the key goes on to whoever listens.
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||typing(e)||document.body.matches('.settings-open,.hotel-order')) return
    const key=e.code==='KeyE'?'E':e.code==='KeyF'?'F':e.code==='KeyG'?'G':null
    if(!key) return
    const first=winner(key)
    if(!first) return
    e.preventDefault();e.stopImmediatePropagation()
    first.act()
  },true)
  return box
}
const winner=(key:string)=>all.find(o=>o.on&&o.key===key)
function sync(){
  for(const o of all){
    const shown=o.on&&!o.held&&winner(o.key)===o
    if(o.button.hidden===shown) o.button.hidden=!shown
  }
}

/** What stands on this key now, for the round buttons of a phone. */
export function top(key:string){
  const o=winner(key)
  return o?{name:o.name,label:o.label,short:o.short??o.label,held:o.held}:null
}
/** Hints that have been learnt go away. */
export function taught(){for(const o of all) if(o.teach) o.button.classList.toggle('known',knows(o.teach))}

/** Registers an offer once. `show` as often as you like, also every frame: null takes it away. */
export function offer(name:string,spec:Offer){
  const home=box??build(),button=document.createElement('button'),words=document.createElement('span'),cap=document.createElement('kbd')
  button.type='button';button.hidden=true
  button.dataset.offer=name;button.dataset.key=spec.key
  cap.textContent=spec.key
  button.append(words,cap)
  const made:Entry=Object.assign({...spec},{name,label:'',held:false,on:false,button,words})
  button.addEventListener('click',e=>{e.stopPropagation();button.blur();made.act()})
  all.push(made)
  all.sort((a,b)=>a.order-b.order)
  // On the screen the most important one stands lowest, nearest to the thumb and to the corner.
  home.append(...[...all].reverse().map(o=>o.button))
  if(spec.teach) button.classList.toggle('known',knows(spec.teach))
  return {
    /** `held`: this one has the key but cannot be done yet, so nobody else gets the key and nothing is drawn. Say why with `remark`. */
    show(label:string|null,held=false,short?:string){
      const on=label!==null
      if(on===made.on&&(!on||label===made.label&&held===made.held)) return
      made.on=on;made.held=held
      if(on&&label!==made.label){
        made.label=label;words.textContent=label
        button.setAttribute('aria-label',`${label} (${spec.key})`)
      }
      if(on) made.short=short??spec.short
      sync()
    },
    get shown(){return !button.hidden},
  }
}
/** A short remark above the offers, for example why a door does not open. Empty takes it away. */
export function remark(name:string,text:string){
  let line=notes.get(name)
  if(!line){
    if(!text) return
    line=document.createElement('p')
    line.setAttribute('role','status')
    notes.set(name,line);(box??build()).prepend(line)
  }
  if(line.textContent!==text) line.textContent=text
  if(line.hidden===!!text) line.hidden=!text
}
