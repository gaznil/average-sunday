// The one row along the top of the screen. Every feature puts its button here instead of choosing a spot
// on the screen itself: then no two can lie on each other, also not on a phone, where the row simply breaks.
const STYLE=`
#bar{position:fixed;z-index:11;top:max(14px,env(safe-area-inset-top));left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));
  display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;pointer-events:none}
#bar>div{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}
#bar>.right{margin-left:auto;justify-content:flex-end}
#bar>div>*{position:relative;flex:none;pointer-events:auto}
#bar [hidden]{display:none!important}
#clock-pill{height:30px;padding:0 9px;font-size:13px;background:rgba(20,17,14,.62);color:#ffecba;border-radius:999px;display:flex;align-items:center;font-family:var(--face,system-ui,sans-serif);font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
@media (orientation:landscape) and (max-height:340px){#clock-pill{display:none}}
@media (orientation:landscape) and (max-height:440px){#bar{top:max(8px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));right:max(10px,env(safe-area-inset-right));gap:6px}}`
/** From left to right. The left corner stays free: there the keys are shown once. */
const PLACES={clock:0,music:1,purse:2,wheel:3,company:4,settings:5}
let side:HTMLElement|null=null

function build(){
  const style=document.createElement('style'),bar=document.createElement('div')
  style.textContent=STYLE
  bar.id='bar'
  const right=document.createElement('div')
  right.className='right'
  bar.append(right)
  document.head.append(style)
  document.body.append(bar)
  return right
}

export function toBar(place:keyof typeof PLACES,element:HTMLElement){
  side??=build()
  element.style.order=String(PLACES[place])
  side.append(element)
}
