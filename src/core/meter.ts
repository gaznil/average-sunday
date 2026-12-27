// The speedometer on the screen, for the view from behind, and the switch for blur and shake.
import {swing} from '../world/street/scooterFine'

const STYLE=`
#meter{position:fixed;right:26px;bottom:34px;z-index:8;width:154px;height:154px;pointer-events:none;transition:opacity .35s,transform .35s cubic-bezier(.2,.8,.2,1);filter:drop-shadow(0 4px 14px #0008)}
#meter.off{opacity:0;transform:translateY(14px) scale(.94)}
#meter text{font:700 40px/1 system-ui;fill:#fff;text-anchor:middle;font-variant-numeric:tabular-nums}
#meter .unit{font:600 12px/1 system-ui;fill:#ffffffb0}
#meter .n{font:600 11px/1 system-ui;fill:#ffffffb0}
#calm{position:fixed;top:14px;right:118px;z-index:10;height:44px;border:0;border-radius:22px;padding:0 16px;background:#14110ec9;color:#fff;font:600 14px/1 system-ui;cursor:pointer}
#calm:focus-visible{outline:3px solid #ffb02e;outline-offset:3px}
#calm[hidden]{display:none}
@media (max-width:620px){#meter{width:112px;height:112px;right:12px;bottom:92px}}
@media (prefers-reduced-motion:reduce){#meter{transition:none}}`
const KEY='sunday-calm'
const at=(v:number,r:number)=>{const a=-swing(v);return [80+Math.sin(a)*r,80-Math.cos(a)*r].map(n=>n.toFixed(1)).join(' ')}

export function createMeter(){
  const style=document.createElement('style')
  style.textContent=STYLE
  document.head.append(style)
  const box=document.createElement('div')
  box.id='meter';box.className='off';box.setAttribute('aria-hidden','true')
  const ticks=Array.from({length:21},(_,i)=>`<path d="M${at(i*5,72)}L${at(i*5,i%4?67:61)}" stroke="${i>=16?'#ff6a4a':'#fff'}" stroke-width="${i%4?1.4:2.6}" opacity="${i%4?.55:1}"/>`).join('')
  const names=[0,20,40,60,80,100].map(v=>{const [x,y]=at(v,50).split(' ');return `<text class="n" x="${x}" y="${Number(y)+4}">${v}</text>`}).join('')
  box.innerHTML=`<svg viewBox="0 0 160 160"><circle cx="80" cy="80" r="78" fill="#14110ed9"/>
    <path class="arc" d="M${at(0,76)}A76 76 0 1 1 ${at(100,76)}" pathLength="100" fill="none" stroke="#ffb02e" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 200"/>
    ${ticks}${names}<path class="hand" d="M78.6 90L80 14L81.4 90Z" fill="#ff5533"/><circle cx="80" cy="80" r="6" fill="#ff5533"/>
    <text class="v" x="80" y="124">0</text><text class="unit" x="80" y="140">km/h</text></svg>`
  const hand=box.querySelector('.hand')!,arc=box.querySelector('.arc')!,digits=box.querySelector('.v')!
  const button=document.createElement('button')
  button.id='calm';button.type='button';button.hidden=true
  document.body.append(box,button)
  let saved:string|null=null
  try{saved=localStorage.getItem(KEY)}catch{/* Private window: use the default. */}
  let calm=saved?saved==='1':matchMedia('(prefers-reduced-motion:reduce)').matches,shown=-1
  const label=()=>{button.textContent=calm?'Speed effects off':'Speed effects on';button.setAttribute('aria-pressed',String(!calm));button.title='Motion blur and camera shake (B)'}
  const toggle=()=>{calm=!calm;label();try{localStorage.setItem(KEY,calm?'1':'0')}catch{/* As above. */}}
  label()
  button.addEventListener('click',()=>{toggle();button.blur()})
  window.addEventListener('keydown',e=>{if(e.code==='KeyB'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!button.hidden) toggle()})
  return {
    /** No blur and no shake: some people feel sick from them. */
    get calm(){return calm},
    update(riding:boolean,behind:boolean,v:number){
      button.hidden=!riding
      box.classList.toggle('off',!riding||!behind)
      if(!riding||!behind) return
      const kmh=Math.abs(v)*3.6,whole=Math.round(kmh)
      hand.setAttribute('transform',`rotate(${(-swing(kmh)*180/Math.PI).toFixed(1)} 80 80)`)
      if(whole!==shown){shown=whole;digits.textContent=String(whole);arc.setAttribute('stroke-dasharray',`${Math.min(100,whole)} 200`)}
    },
  }
}
