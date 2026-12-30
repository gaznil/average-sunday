import {CUT,design} from '../../core/design'
import {subtitles} from '../../core/settings'
import {AVATAR_BODIES} from '../../core/avatar'
import {offer} from '../../core/use'
import type {Game} from '../../core/feature'
import {addressed} from '../../people/address'
import {talk} from '../../audio/talk'
import {cue} from '../../audio'
import {createOrderMachine} from '../hotel/order'
import {playerPurse} from '../hotel/purse'
import {ALL_LINES,WAIT_LINE} from '../hotel/talk'

const menu=[['Coffee',15],['Cutlet with beetroot sauce',40],['Masala dosa',60]] as const
const style=`
body:has(#coffee:not([hidden])) :is(#keys,#map-hud,#offers){display:none}
#coffee{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));
  color:var(--cream);font:600 16px/1.25 var(--face);z-index:18;width:min(334px,90vw);text-align:right}
#coffee [hidden],#coffee[hidden],.finger #coffee kbd{display:none}
#coffee section,#coffee aside,#coffee footer{background:rgba(11,15,13,.91);border-radius:var(--corner);padding:10px;margin-top:5px}
#coffee aside,#coffee section{text-align:left}
#coffee header,#coffee button,#coffee footer{display:flex;align-items:center;justify-content:space-between;gap:8px}
#coffee header{padding:7px 8px 12px}
#coffee button{color:inherit;cursor:pointer;background:none;font:inherit;border:0;padding:5px 10px;min-height:44px;touch-action:manipulation}
#coffee section button{width:100%;border-top:1px solid #ffecba30;text-align:left}
#coffee button[aria-pressed=true],#coffee b,#coffee kbd{color:var(--mango)}
#coffee kbd{font:inherit;opacity:.8}
#coffee footer{width:fit-content;margin-left:auto;padding:5px 7px}
#coffee footer button:last-child{background:var(--mango);color:var(--ink);clip-path:${CUT};padding:6px 18px}
#coffee footer button:last-child kbd{color:inherit}
#coffee small{display:block}
@media(max-height:340px){#coffee{max-height:92dvh;overflow:auto}}
`

export function service(game:Game,mouth:{x:number,y:number,z:number,height:number},sip:()=>void){
  design()
  const css=document.createElement('style')
  css.textContent=style
  document.head.append(css)
  const panel=document.createElement('div')
  panel.id='coffee'
  panel.hidden=true
  panel.innerHTML=`<section><header>Indian Coffee House <b></b></header>
    ${menu.map(([name,price],i)=>`<button><span><kbd>${i+1}</kbd> ${name}</span>₹${price}</button>`).join('')}
    <small role="alert" hidden>Not enough in your purse</small></section>
    <aside role="status" hidden></aside>
    <footer><button><kbd>Esc</kbd> Leave</button><button><kbd>E</kbd><span></span></button></footer>`
  document.body.append(panel)
  const card=panel.querySelector('section')!,line=panel.querySelector('aside')!
  const short=card.querySelector('small')!,rows=card.querySelectorAll('button')
  const [back,next]=panel.querySelectorAll<HTMLButtonElement>('footer button')
  const machine=createOrderMachine({biteCooldown:.71}),purse=playerPurse()
  const {holds,look}=game.input
  let selected=0,heading=0,pitch=0,near=false,thumb=false
  const allowed=()=>game.state.ready&&!game.params.cam&&game.ride.phase==='foot'&&game.player.body.isEnabled()
  const order=offer('coffee',{key:'E',order:3,act(){
    if(!near||!allowed()||holds.size||!machine.openMenu())return
    order.show(null)
    const {x,y,z}=game.player.p
    game.player.place(x,y,z)
    heading=look.heading;pitch=look.pitch
    holds.add('coffee')
    line.hidden=true
    choose(0)
    cue('tap')
  }})
  function render(){
    const stage=machine.stage
    panel.hidden=stage==='idle'
    card.hidden=stage!=='menu'
    card.querySelector('b')!.textContent='₹'+purse.balance
    rows.forEach((row,i)=>row.setAttribute('aria-pressed',String(i===selected)))
    next.disabled=stage==='waiting'
    next.querySelector('span')!.textContent=stage==='menu'?'Pay ₹'+menu[selected][1]:stage==='waiting'?'Preparing…':
      stage==='paying'?'Stand up':(selected?'Bite ':'Sip ')+machine.bitesTaken+'/'+machine.totalBites
  }
  function choose(i:number){
    selected=i
    short.hidden=true
    render()
  }
  function say(ml:string,en:string,recorded=true){
    line.textContent=ml
    const small=document.createElement('small')
    small.textContent=en
    line.append(small)
    line.hidden=!subtitles()
    if(recorded)void talk.say('hotel maker',ml,'kind',mouth)
  }
  function leave(){
    if(!machine.cancel())return
    holds.delete('coffee')
    look.heading=heading;look.pitch=pitch
    render()
  }
  function advance(){
    if(machine.stage==='menu'){
      const price=menu[selected][1]
      if(!purse.canAfford(price)){short.hidden=false;return}
      // The hotel machine supplies the single drink / plate timing. This counter charges its own price up front.
      machine.clearCart()
      machine.add(selected?'parippuvada':'chaya')
      if(!machine.submit(purse).ok||!purse.spend(price))return
      say(WAIT_LINE.ml,WAIT_LINE.en)
    }else if(machine.stage==='eating'){
      const bite=machine.consume()
      if(!bite.ok)return
      sip()
      if(bite.finished){
        const words=addressed('ശരി മോനേ, കാണാ. · Right, see you.',AVATAR_BODIES[game.person.avatar.body].female)
        const [ml,en]=words.split(' · ')
        say(ml,en,false)
      }
    }else if(machine.stage==='paying')leave()
    else return
    cue('tap')
    render()
  }
  rows.forEach((row,i)=>row.onclick=()=>choose(i))
  back.onclick=leave
  next.onclick=advance
  window.addEventListener('pagehide',leave)
  window.addEventListener('keydown',e=>{
    if(machine.stage==='idle'||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,[contenteditable=true]'))return
    if(!/^(Escape|Enter|Space|Key[EFGMV]|Digit[123])$/.test(e.code))return
    e.stopImmediatePropagation();e.preventDefault()
    if(e.repeat)return
    if(e.code==='Escape')leave()
    else if(machine.stage==='menu'&&e.code.startsWith('Digit'))choose(Number(e.code.slice(-1))-1)
    else if(['Enter','Space','KeyE'].includes(e.code))advance()
  },true)
  return {machine,purse,get item(){return selected},get offered(){return order.shown},
    update(dt:number,inside:boolean,canOrder:boolean){
      near=canOrder
      if(machine.stage!=='idle'){
        if(!inside||!allowed()||holds.size!==1||!holds.has('coffee'))leave()
        else{
          const before=machine.stage
          machine.tick(dt)
          if(before!==machine.stage){
            const made=ALL_LINES.find(l=>l.en==='Just made.')!
            say(made.ml,made.en)
            render()
          }
        }
      }
      order.show(near&&allowed()&&!holds.size?'Order':null)
      // Older touch controls read this label and send the same E to core/use.
      if(thumb!==order.shown){
        thumb=order.shown
        if(thumb)document.body.dataset.hotelAction='order'
        else delete document.body.dataset.hotelAction
      }
    }}
}
