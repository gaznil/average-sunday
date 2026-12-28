// The one row along the top of the screen. Every feature puts its button here instead of choosing a spot
// on the screen itself: then no two can lie on each other, also not on a phone, where the row simply breaks.
const STYLE=`
#bar{position:fixed;z-index:11;top:max(14px,env(safe-area-inset-top));left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));
  display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;pointer-events:none}
#bar>div{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}
#bar>.right{margin-left:auto;justify-content:flex-end}
#bar>div>*{position:relative;flex:none;pointer-events:auto}
#bar [hidden]{display:none!important}`
/** From left to right on each side. */
const PLACES={view:0,quality:1,effects:0,purse:1,wheel:2,company:3,sound:4}
const LEFT=['view','quality']
let sides:{left:HTMLElement,right:HTMLElement}|null=null

function build(){
  const style=document.createElement('style'),bar=document.createElement('div')
  style.textContent=STYLE
  bar.id='bar'
  const [left,right]=['left','right'].map(name=>{const side=document.createElement('div');side.className=name;bar.append(side);return side})
  document.head.append(style)
  document.body.append(bar)
  return {left,right}
}

export function toBar(place:keyof typeof PLACES,element:HTMLElement){
  sides??=build()
  element.style.order=String(PLACES[place])
  sides[LEFT.includes(place)?'left':'right'].append(element)
}
