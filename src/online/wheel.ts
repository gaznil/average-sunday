import {choices,messages,type Choice} from './protocol'
import {toBar} from '../core/bar'
import {knows,learn} from '../core/settings'

export function wheel(select:(choice:Choice)=>void,push:()=>void,available:()=>boolean){
  const style=document.createElement('style')
  style.textContent=`
  #wave-wheel,#push-player,#my-line{position:fixed;z-index:12}
  #quick,#wave-wheel,#push-player,#my-line{color:white;background:#14110ef5;font:600 14px system-ui}
  #quick,#push-player,#wave-wheel button{cursor:pointer;border:none;border-radius:24px;min-height:44px;min-width:44px}
  #quick{background:#14110eeb;padding:10px}
  #quick svg{display:block}
  #quick kbd{position:absolute;bottom:-2px;right:0;background:#ffb02e;color:#14110e;border-radius:50%;width:16px;line-height:16px}
  #wave-wheel{inset:0;margin:auto;width:322px;height:322px;border-radius:50%;box-shadow:0 12px 46px #0007}
  #wave-wheel button{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#fff1;color:white;font:inherit;padding:0 9px}
  #wave-wheel .gesture{color:#ffb02e;background:#ffb02e18}
  #wave-wheel .dismiss{border:1px solid #fff4;font-size:22px}
  #wave-wheel button:is(:hover,:focus-visible),#quick:hover,#push-player:is(:hover,:focus-visible){background:#ffb02e;color:#14110e}
  #my-line,#push-player{left:50%;transform:translateX(-50%);padding:10px 16px}
  #my-line{top:18%;background:white;color:#14110e;border-radius:16px 16px 3px 16px}
  #push-player{bottom:16px}
  #push-player b{color:#ffb02e;margin-right:6px}
  .visitor.saying{background:white;color:#14110e;max-width:70vw;white-space:normal;border-bottom-left-radius:2px}
  body:is(.sunday-menu,.sunday-menu-fade) :is(#quick,#wave-wheel,#push-player,#my-line),
  #quick.known kbd,body.sunday-touch :is(#push-player,#quick kbd),body:has(#nearby:not([hidden])) #wave-wheel{display:none}
  @media(max-height:330px),(max-width:330px){#wave-wheel{width:min(98vw,348px);height:246px;border-radius:28px}}
  @media(prefers-reduced-motion:no-preference){
    #wave-wheel,#my-line{animation:hello .14s ease-out}
    #wave-wheel button,#quick{transition:background .15s,color .15s}
    @keyframes hello{from{opacity:0;scale:.93}}
  }`
  const open=document.createElement('button'),box=document.createElement('section')
  const shove=document.createElement('button'),line=document.createElement('span')
  open.id='quick';box.id='wave-wheel';shove.id='push-player';line.id='my-line'
  line.setAttribute('role','status')
  open.setAttribute('aria-controls',box.id)
  open.setAttribute('aria-label','Quick messages and gestures · C')
  open.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><path d="M5 18a9 9 0 1 1 4 2.5L4 22Z"/><path d="M8 13q4 5 8 0M9 8v2m6-2v2"/></svg><kbd>C</kbd>'
  shove.innerHTML='<b>G</b> Push player'
  shove.onclick=()=>{shove.blur();push()}
  box.setAttribute('aria-label','Quick messages and gestures')
  document.head.append(style);document.body.append(shove,box,line);toBar('wheel',open)
  open.classList.toggle('known',knows('C'))
  open.hidden=box.hidden=shove.hidden=line.hidden=true
  function close(){box.hidden=true;open.setAttribute('aria-expanded','false')}
  function toggle(){
    if(!box.hidden) return close()
    if(open.hidden||!available()) return
    const panel=document.getElementById('nearby')
    if(panel&&!panel.hidden) document.getElementById('company')?.click()
    box.hidden=false;open.setAttribute('aria-expanded','true')
    box.querySelector('button')?.focus()
  }
  open.onclick=toggle
  choices.forEach((choice,i)=>{
    const button=document.createElement('button'),outer=i<messages.length
    const a=(outer?i*Math.PI/4:(i-messages.length)*Math.PI/2)-Math.PI/2
    const r=outer?37:18
    button.style.left=50+Math.cos(a)*r+'%'
    button.style.top=50+Math.sin(a)*r+'%'
    if(!outer) button.className='gesture'
    button.textContent=choice
    button.onclick=()=>{close();select(choice)}
    box.append(button)
  })
  const cancel=document.createElement('button')
  cancel.className='dismiss';cancel.textContent='×';cancel.setAttribute('aria-label','Close')
  cancel.onclick=close;box.append(cancel)
  document.addEventListener('pointerdown',e=>{
    if(e.target instanceof Node&&!box.contains(e.target)&&!open.contains(e.target)) close()
  })
  window.addEventListener('keydown',e=>{
    if(e.code==='Escape') close()
    if(e.code==='KeyC'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&
      !(e.target instanceof HTMLElement&&e.target.closest('input,textarea,[contenteditable]'))){learn('C');open.classList.toggle('known',knows('C'));toggle()}
  })
  let timer=0
  return {
    show(on:boolean){
      open.hidden=!on
      if(!on){close();shove.hidden=line.hidden=true}
    },
    nearby(on:boolean){if(shove.hidden===on) shove.hidden=!on},
    say(text:string){
      line.textContent=text;line.hidden=false
      clearTimeout(timer);timer=window.setTimeout(()=>line.hidden=true,2300)
    }
  }
}
