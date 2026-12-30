// No website may fill the screen of an iPhone by itself (docs/briefs/41). Said once, on the first start screen; after that it
// stands in the settings. It never waits for an answer: Play works with it open.
import {design} from '../../core/design'
import {cramped} from '../../core/device'

const KEY='sunday-fullscreen-told'
const SHARE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9.500H5.500v11h13v-11H16M12 15V3.500M8.300 7 12 3.300 15.700 7"/></svg>'
const STYLE=`
#roomier{position:fixed;z-index:21;left:max(26px,env(safe-area-inset-left));bottom:calc(max(18px,env(safe-area-inset-bottom)) + 34px);box-sizing:border-box;width:min(300px,calc(100vw - 40px));padding:12px 16px 2px;
  border-radius:var(--corner);background:rgba(11,15,13,.86);color:var(--cream);font:500 14.5px/1.32 var(--face)}
#roomier b{display:block;font-size:17px;font-weight:800;margin-bottom:4px}
#roomier p{margin:0 0 6px}
#roomier svg{width:19px;height:19px;vertical-align:-4px;fill:none;stroke:var(--mango);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#roomier button{display:block;margin-left:auto;min-height:44px;padding:0 4px;border:0;background:none;color:var(--mango);font:inherit;font-weight:800;font-size:17px;touch-action:manipulation}
@media (orientation:portrait){#roomier{left:20px;right:20px;width:auto;bottom:auto;top:calc(max(18px,env(safe-area-inset-top)) + 27vh)}}`

/** Returns what takes it away again. */
export function tellFullscreen():()=>void{
  try{
    if(!cramped||localStorage.getItem(KEY)) return ()=>{}
    localStorage.setItem(KEY,'1')
  }catch{return ()=>{}} // Private window: it could never be said only once.
  design()
  const style=document.createElement('style'),card=document.createElement('aside')
  style.textContent=STYLE
  card.id='roomier';card.setAttribute('role','note')
  card.innerHTML=`<b>Play on the whole screen</b><p>Tap Share ${SHARE} (newer iPhones: first the three dots), then Add to Home Screen. Open the game from there.</p><p>Or stay here and choose Hide Toolbar in the page menu beside the address.</p><button type="button">Got it</button>`
  const gone=()=>{card.remove();style.remove()}
  card.querySelector('button')!.addEventListener('click',gone)
  document.head.append(style);document.body.append(card)
  return gone
}
