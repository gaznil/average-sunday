// A phone plays sideways unless its owner wants it otherwise. Android turns the page by itself in full screen; an iPhone lets
// no page do that, so there a card asks to turn the phone, with a way to play upright all the same.
import {choice} from './settings'

const KEY='sunday-screen',FS_KEY='sunday-fullscreen',coarse=matchMedia('(pointer:coarse)'),upright=matchMedia('(orientation:portrait)')
const small=()=>coarse.matches&&Math.min(screen.width,screen.height)<=600
type Way='side'|'free'
type FS='on'|'off'
let way:Way='side',fsWanted:FS='on'
try{
  if(localStorage.getItem(KEY)==='free') way='free'
  if(localStorage.getItem(FS_KEY)==='off') fsWanted='off'
}catch{/* Private window. */}
type Lock=ScreenOrientation&{lock?:(way:string)=>Promise<void>}
type WebkitFS=HTMLElement&{webkitRequestFullscreen?:()=>Promise<void>|void}
type WebkitDoc=Document&{webkitFullscreenElement?:Element|null;webkitExitFullscreen?:()=>Promise<void>|void}

const fsElement=()=>document.fullscreenElement||(document as WebkitDoc).webkitFullscreenElement

/** Enters full screen on any touch device, trying standard options, plain call, and webkit fallback. */
export async function enterFullscreen(){
  if(fsElement()) return
  const el=document.documentElement as WebkitFS
  try{
    if(el.requestFullscreen){
      try{await el.requestFullscreen({navigationUI:'hide'});return}
      catch{await el.requestFullscreen();return}
    }
  }catch{/* Fallback below. */}
  try{await el.webkitRequestFullscreen?.()}catch{/* Browser denied or unsupported. */}
}

async function exitFullscreen(){
  if(!fsElement()) return
  const doc=document as WebkitDoc
  try{
    if(document.exitFullscreen){await document.exitFullscreen();return}
  }catch{/* Fallback below. */}
  try{await doc.webkitExitFullscreen?.()}catch{/* Ignore. */}
}

/** Only straight after a touch: browsers allow full screen and turning at no other moment. */
export async function turn(){
  if(!coarse.matches) return
  if(fsWanted!=='off'&&!fsElement()) await enterFullscreen()
  const turning=screen.orientation as Lock|undefined
  try{
    if(way==='free'){turning?.unlock?.();return}
    if(small()) await turning?.lock?.('landscape')
  }catch{/* This phone does not let a page turn it: the card asks. */}
}
function set(next:Way){
  way=next
  try{localStorage.setItem(KEY,next)}catch{/* It holds until the page closes. */}
}
function setFs(next:FS){
  fsWanted=next
  try{localStorage.setItem(FS_KEY,next)}catch{/* It holds until the page closes. */}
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
  const el=document.documentElement as WebkitFS
  const canFS=!!(el.requestFullscreen||el.webkitRequestFullscreen)
  if(canFS){
    const renderFs=choice(
      'fullscreen' as Parameters<typeof choice>[0],
      'Full screen',
      '',
      [['on','On'],['off','Off']],
      ()=>coarse.matches?fsWanted:(fsElement()?'on':'off'),
      next=>{
        setFs(next)
        if(next==='on') void enterFullscreen()
        else void exitFullscreen()
      },
    )
    document.addEventListener('fullscreenchange',renderFs)
    document.addEventListener('webkitfullscreenchange',renderFs)
    if(coarse.matches){
      let lastTry=0
      document.addEventListener('pointerup',e=>{
        if(fsWanted==='off'||fsElement()) return
        const now=Date.now()
        if(now-lastTry<3000) return
        const t=e.target as Element|null
        if(t?.closest('#settings,#touch-stick,#touch-actions,#touch-pedals,input,button,a,select,textarea')) return
        lastTry=now
        void enterFullscreen()
      },{passive:true})
    }
  }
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
