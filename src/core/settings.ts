// Everything the player can set, in one place: the gear at the top right or Esc. The street itself stays free of buttons.
import {toBar} from './bar.ts'

const STYLE=`
#settings-btn{width:44px;height:44px;border:0;border-radius:50%;padding:10px;background:#14110e8c;color:#fff;cursor:pointer;transition:background .18s}
#settings-btn:hover{background:#14110ee0}
#settings-btn svg{display:block;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#settings-btn:focus-visible,#settings button:focus-visible{outline:3px solid #ffb02e;outline-offset:3px;border-radius:8px}
#settings{position:fixed;inset:0;z-index:30;color:#fff;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;
  background:linear-gradient(270deg,rgba(14,11,9,.94) 0%,rgba(14,11,9,.86) 34%,rgba(14,11,9,.4) 58%,rgba(14,11,9,.12) 100%);opacity:1;transition:opacity .22s ease}
#settings[hidden]{display:none}
#settings .sheet{position:absolute;top:0;right:0;bottom:0;width:min(560px,100vw);box-sizing:border-box;overflow:auto;overscroll-behavior:contain;
  padding:max(clamp(24px,5vh,56px),env(safe-area-inset-top)) max(clamp(22px,3.4vw,64px),env(safe-area-inset-right)) max(24px,env(safe-area-inset-bottom)) clamp(22px,2.4vw,40px);
  display:flex;flex-direction:column;animation:settingsIn .34s cubic-bezier(.22,1,.36,1)}
@keyframes settingsIn{from{transform:translateX(32px)}}
#settings h2{margin:0 0 clamp(14px,3vh,32px);font-weight:800;font-size:clamp(34px,min(3.6vw,6.4vh),60px);line-height:.95;letter-spacing:-.035em}
#settings .row{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 20px;padding:clamp(5px,.9vh,10px) 0}
#settings .name{font-weight:300;font-size:clamp(18px,min(1.5vw,2.9vh),23px);letter-spacing:-.012em}
#settings .note{flex:1 0 100%;order:3;font-size:13.5px;line-height:1.4;color:#ffffff94}
#settings .choices{display:flex;gap:2px;margin-right:-10px}
#settings button{appearance:none;background:none;border:0;color:#ffffff8f;font:500 clamp(15px,min(1.15vw,2.3vh),18px)/1 inherit;font-family:inherit;min-height:44px;min-width:44px;padding:0 10px;cursor:pointer;transition:color .16s}
#settings button:hover{color:#fff}
#settings .choices button{position:relative}
#settings .choices button::after{content:'';position:absolute;left:10px;right:10px;bottom:7px;height:2.5px;border-radius:2px;background:#ffb02e;transform:scaleX(0);transition:transform .22s cubic-bezier(.22,1,.36,1)}
#settings [aria-checked=true]{color:#ffb02e;font-weight:700}
#settings .choices [aria-checked=true]::after{transform:scaleX(1)}
#settings dl{margin:clamp(12px,2.6vh,28px) 0 0;padding-top:clamp(12px,2.2vh,22px);border-top:1px solid #ffffff24;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 26px;font-size:14.5px}
#settings dl div{display:flex;justify-content:space-between;gap:12px}
#settings dt{color:#ffffffa8}#settings dd{margin:0;font-weight:650;white-space:nowrap}
#settings .back{align-self:flex-start;margin:clamp(12px,2.6vh,28px) 0 0 -10px;color:#fff;font-weight:700;font-size:clamp(18px,min(1.5vw,2.9vh),23px)}
#settings .back:hover{color:#ffb02e}
#settings .legal{margin:auto 0 0;padding-top:28px;font-size:11.5px;color:#ffffff80}#settings .legal a{color:inherit}
body.sunday-touch #settings dl{display:none}
body:has(#settings:not([hidden])) :is(#keys,#map-hud,#social,#use){visibility:hidden}
@media (max-width:560px){#settings{background:rgba(14,11,9,.93)}}
@media (prefers-reduced-motion:reduce){#settings,#settings *{animation:none!important;transition:none!important}}`

const GEAR='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.1"/><path d="M12 2.8l1.1 2.7 2.2.9 2.7-1.1 1.7 1.7-1.1 2.7.9 2.2 2.7 1.1v0l-2.7 1.1-.9 2.2 1.1 2.7-1.7 1.7-2.7-1.1-2.2.9L12 21.2l-1.1-2.7-2.2-.9-2.7 1.1L4.3 17l1.1-2.7-.9-2.2L1.8 12l2.7-1.1.9-2.2L4.3 6 6 4.3l2.7 1.1 2.2-.9z"/></svg>'
const KEYS:[string,string][]=[['Walk, drive','W A S D'],['Run','Shift'],['Look round','Drag'],['Get in, get out','E'],['Talk','F'],['Push','G'],['Horn','H'],['Handbrake, drift','Space'],['First or third person','V'],['Map','M'],['Quick messages','C'],['Speed effects','B'],['Settings','Esc']]
/** From top to bottom. */
const PLACES={quality:0,effects:1,view:2,screen:3,driving:4,sound:5,speech:6,subtitles:7}

let rows:HTMLElement|null=null,root:HTMLElement|null=null,gear:HTMLButtonElement|null=null
let holds:Set<string>|null=null
const refresh:(()=>void)[]=[]

function build(){
  const style=document.createElement('style')
  style.textContent=STYLE
  gear=document.createElement('button')
  gear.id='settings-btn';gear.type='button';gear.title='Settings (Esc)'
  gear.innerHTML=GEAR
  gear.setAttribute('aria-label','Settings');gear.setAttribute('aria-expanded','false');gear.setAttribute('aria-controls','settings')
  root=document.createElement('section')
  root.id='settings';root.hidden=true
  root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Settings')
  root.innerHTML=`<div class="sheet"><h2>Settings</h2><div class="rows"></div><dl>${KEYS.map(([what,key])=>`<div><dt>${what}</dt><dd>${key}</dd></div>`).join('')}</dl><button type="button" class="back">Back to the game</button><p class="legal">Map data <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="/credits.txt" target="_blank" rel="noopener">Credits</a></p></div>`
  rows=root.querySelector('.rows')
  document.head.append(style);document.body.append(root)
  toBar('settings',gear)
  gear.addEventListener('click',()=>show(true))
  root.querySelector('.back')!.addEventListener('click',()=>show(false))
  root.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===root) show(false)})
  window.addEventListener('keydown',e=>{
    const open=!root!.hidden
    if(e.code==='Escape'&&!e.repeat){
      // Something else is open: Esc belongs to that.
      if(!open&&(!holds||holds.size||e.defaultPrevented||document.querySelector('#nearby:not([hidden]),#wave-wheel:not([hidden])'))) return
      e.preventDefault();e.stopImmediatePropagation()
      show(!open)
    }else if(open){
      // The street does not hear the keys now. Tab stays inside.
      e.stopImmediatePropagation()
      if(e.code!=='Tab') return
      const all=[...root!.querySelectorAll('button')].filter(b=>b.checkVisibility()),i=all.indexOf(document.activeElement as HTMLButtonElement)
      e.preventDefault()
      all[(i+(e.shiftKey?-1:1)+all.length)%all.length]?.focus()
    }
  },true)
}
function show(on:boolean){
  if(!root||!gear||root.hidden!==on) return
  root.hidden=!on
  gear.setAttribute('aria-expanded',String(on))
  if(on){
    holds?.add('settings')
    for(const f of refresh) f()
    root.querySelector<HTMLElement>('[aria-checked=true]')?.focus({preventScroll:true})
  }else{holds?.delete('settings');gear.blur();(document.activeElement as HTMLElement|null)?.blur?.()}
}
/** The player stands still while the settings are open. */
export function settingsHold(set:Set<string>){holds=set}

/** One line of the settings. `get` tells what is chosen now. Gives back a function that shows a change made elsewhere, for example by a key. */
export function choice<V extends string>(place:keyof typeof PLACES,name:string,note:string,options:readonly (readonly[V,string])[],get:()=>V,set:(value:V)=>void){
  if(!rows) build()
  const row=document.createElement('div'),box=document.createElement('div')
  row.className='row';row.style.order=String(PLACES[place])
  row.innerHTML=`<span class="name">${name}</span>${note?`<span class="note">${note}</span>`:''}`
  box.id='set-'+place;box.className='choices'
  box.setAttribute('role','radiogroup');box.setAttribute('aria-label',name)
  const buttons=options.map(([value,label])=>{
    const b=document.createElement('button')
    b.type='button';b.textContent=label;b.dataset[place]=value
    b.setAttribute('role','radio')
    b.addEventListener('click',()=>{set(value);render()})
    box.append(b)
    return {b,value}
  })
  row.append(box)
  const at=[...rows!.children].find(r=>Number((r as HTMLElement).style.order)>PLACES[place])
  rows!.insertBefore(row,at??null)
  function render(){const now=get();for(const {b,value} of buttons) b.setAttribute('aria-checked',String(value===now))}
  render()
  refresh.push(render)
  return render
}
export const onOff=[['on','On'],['off','Off']] as const

const read=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}}
const write=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{/* Private window: it holds until the page closes. */}}

// Subtitles: off unless somebody wants them. The voices are enough for most.
const SUBTITLES='sunday-subtitles'
let subtitlesOn=read(SUBTITLES)==='1'
export const subtitles=()=>subtitlesOn
export function subtitleChoice(){
  choice('subtitles','Subtitles','Malayalam, with English small below.',onOff,()=>subtitlesOn?'on':'off',v=>{subtitlesOn=v==='on';write(SUBTITLES,subtitlesOn?'1':'0')})
}

// How loud the people of the street speak over its noise.
const SPEECH='sunday-speech',levels=['soft','normal','loud'] as const
type Speech=typeof levels[number]
let speechLevel:Speech=levels.find(l=>l===read(SPEECH))??'normal'
export const speech=()=>speechLevel
export function speechChoice(){
  choice('speech','Voices','',[['soft','Soft'],['normal','Normal'],['loud','Loud']],()=>speechLevel,v=>{speechLevel=v;write(SPEECH,v)})
}

// Key hints teach once. After somebody has used a key twice, its hint never comes back.
const HINTS='sunday-hints'
let counts:Record<string,number>={}
try{counts=JSON.parse(read(HINTS)??'{}')??{}}catch{/* Damaged: teach again. */}
export const knows=(key:string,times=2)=>(counts[key]??0)>=times
export function learn(key:string){
  if(knows(key)) return
  counts[key]=(counts[key]??0)+1
  write(HINTS,JSON.stringify(counts))
}
