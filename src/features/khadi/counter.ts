import type {Game} from '../../core/feature'
import {offer} from '../../core/use'
import {playerPurse} from '../hotel/purse'

const lengths=[['Red',120],['Orange',160],['Purple',200]] as const
export function counter(game:Game){
  const purse=playerPurse(),{holds}=game.input
  const panel=document.createElement('section')
  panel.id='khadi'
  panel.hidden=true
  panel.innerHTML=`<style>
    #khadi{position:fixed;z-index:18;right:max(10px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));
      box-sizing:border-box;width:min(216px,calc(33vw - max(10px,env(safe-area-inset-right))));padding:8px;
      border-radius:var(--corner);background:#101814ed;color:var(--cream);font:600 clamp(13px,2vw,17px)/1.35 var(--face)}
    #khadi button{width:100%;min-height:44px;border:none;border-radius:var(--corner);background:none;color:inherit;
      font:inherit;cursor:pointer;touch-action:manipulation}
    #khadi button:nth-of-type(2){background:var(--mango);color:var(--ink)}
    #khadi div{display:block;text-align:center;padding:5px}
    #khadi button:disabled{opacity:.55}
    .finger #khadi kbd,body:has(#khadi:not([hidden])) :is(#offers,#keys,#map-hud){display:none}
  </style><div role="status"></div><button>Next <kbd>E</kbd></button><button>Buy <kbd>↵</kbd></button><button>Leave <kbd>Esc</kbd></button>`
  document.body.append(panel)
  const [next,buy,back]=panel.querySelectorAll('button'),line=panel.querySelector('div')!
  let item=-1,bought=-1,spread=0,near=false
  const allowed=()=>game.state.ready&&!game.params.cam&&game.ride.phase==='foot'&&game.player.body.isEnabled()
  function show(i:number){
    item=i;spread=0
    panel.hidden=next.hidden=buy.hidden=false
    const [name,price]=lengths[i]
    buy.disabled=!purse.canAfford(price)
    line.textContent=`${name} · ₹${price} · Purse ₹${purse.balance}`+(buy.disabled?' · Not enough':'')
  }
  function leave(){
    panel.hidden=true
    item=-1
    holds.delete('khadi')
  }
  function advance(){if(item>=0)show((item+1)%3)}
  function purchase(){
    if(item<0||!near||!allowed()||!purse.spend(lengths[item][1]))return
    bought=item;item=-1
    next.hidden=buy.hidden=true
    line.textContent=lengths[bought][0]+' · Yours · ₹'+purse.balance+' left'
    back.focus()
  }
  const cloth=offer('khadi',{key:'E',order:3,short:'Cloth',act(){
    if(!near||!allowed()||holds.size)return
    cloth.show(null)
    const {x,y,z}=game.player.p
    game.player.place(x,y,z)
    holds.add('khadi')
    show(0)
  }})
  next.onclick=advance;buy.onclick=purchase;back.onclick=leave
  window.addEventListener('pagehide',leave)
  window.addEventListener('keydown',e=>{
    if(panel.hidden||!['KeyE','Space','Enter','Escape'].includes(e.code))return
    e.stopImmediatePropagation();e.preventDefault()
    if(e.repeat)return
    if(e.code==='Escape'||item<0)leave()
    else if(e.code==='Enter')purchase()
    else advance()
  },true)
  return {get open(){return !panel.hidden},get item(){return item},get bought(){return bought},get spread(){return spread},
    update(dt:number,at:boolean){
      near=at&&allowed()
      if(!panel.hidden&&(!near||holds.size!==1||!holds.has('khadi')))leave()
      spread=Math.min(1,spread+dt*1.7)
      cloth.show(near&&!holds.size?'See cloth':null)
    },
    read:()=>({offered:cloth.shown,open:!panel.hidden,item,spread,bought,purse:purse.balance})}
}
