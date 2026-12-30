// A phone plays sideways unless its owner wants it otherwise. Android turns the page by itself in full screen; an iPhone lets
// no page do that, so there a card asks to turn the phone, with a way to play upright all the same.
import {choice} from './settings'

const KEY='sunday-screen',coarse=matchMedia('(pointer:coarse)'),upright=matchMedia('(orientation:portrait)')
const small=()=>coarse.matches&&Math.min(screen.width,screen.height)<=600
type Way='side'|'free'
let way:Way='side'
try{if(localStorage.getItem(KEY)==='free') way='free'}catch{/* Private window. */}
type Lock=ScreenOrientation&{lock?:(way:string)=>Promise<void>}

/** Only straight after a touch: browsers allow full screen and turning at no other moment. */
export async function turn(){
  if(!small()) return
  const turning=screen.orientation as Lock|undefined
  try{
    if(way==='free'){turning?.unlock?.();return}
    if(!document.fullscreenElement) await document.documentElement.requestFullscreen?.({navigationUI:'hide'})
    await turning?.lock?.('landscape')
  }catch{/* This phone does not let a page turn it: the card asks. */}
}
function set(next:Way){
  way=next
  try{localStorage.setItem(KEY,next)}catch{/* It holds until the page closes. */}
}

const STYLE=`
#turn{position:fixed;inset:0;z-index:30;display:grid;place-content:center;justify-items:center;gap:22px;padding:28px;text-align:center;
  background:rgba(11,15,13,.9);color:#ffecba;font:600 21px/1.3 Sunday,'Baloo Chettan 2',system-ui,sans-serif}
#turn[hidden]{display:none}
#turn svg{width:92px;height:92px;fill:none;stroke:#ffb02e;stroke-width:2.4;stroke-linejoin:round;animation:turn-phone 2.6s cubic-bezier(.6,0,.2,1) infinite}
#turn p{margin:0;max-width:17em}#turn small{display:block;margin-top:8px;font-size:15px;font-weight:500;opacity:.8}
#turn button{border:0;background:none;color:#ffb02e;font:inherit;min-height:48px;padding:0 18px;text-decoration:underline;text-underline-offset:5px}
@keyframes turn-phone{0%,20%{transform:rotate(0)}55%,85%{transform:rotate(-90deg)}100%{transform:rotate(-90deg);opacity:0}}
@media (prefers-reduced-motion:reduce){#turn svg{animation:none;transform:rotate(-90deg)}}`

/** In the street: the line in the settings, and the card while a phone is held upright. `hold` keeps the player still meanwhile. */
export function screenChoice(hold:(on:boolean)=>void){
  if(!small()) return
  const style=document.createElement('style'),card=document.createElement('div')
  style.textContent=STYLE
  card.id='turn';card.hidden=true;card.setAttribute('role','dialog');card.setAttribute('aria-label','Turn your phone')
  card.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="14" y="5" width="20" height="38" rx="4"/><path d="M21 38.500h6"/></svg><p>Turn your phone sideways<small>If the picture does not turn, switch off the rotation lock of your phone.</small></p><button type="button">Play upright</button>'
  document.head.append(style);document.body.append(card)
  const show=()=>{
    const on=way==='side'&&upright.matches
    if(card.hidden!==on) return
    card.hidden=!on;hold(on)
  }
  const render=choice('screen','Screen','',[['side','Sideways'],['free','As I hold it']],()=>way,next=>{set(next);void turn();show()})
  card.querySelector('button')!.onclick=()=>{set('free');render();void turn();show()}
  // A touch on the card is one of the moments a phone may be turned at.
  card.addEventListener('click',e=>{if(e.target===card||!(e.target as Element).closest('button')) void turn()})
  upright.addEventListener('change',show)
  show()
}
