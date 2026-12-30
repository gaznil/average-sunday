// Everything the player can set, in one place: the gear at the top right or Esc. The street itself stays free of buttons.
import {toBar} from './bar.ts'
import type {ClockMode} from './clock.ts'
import {design} from './design.ts'
import {cramped,light} from './device.ts'

const STYLE=`
#settings-btn{width:44px;height:44px;border:0;border-radius:50%;padding:10px;background:#14110e8c;color:#fff;cursor:pointer;transition:background .18s}
#settings-btn:hover{background:#14110ee0}
#settings-btn svg{display:block;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#settings-btn:focus-visible,#settings button:focus-visible{outline:3px solid #ffb02e;outline-offset:3px;border-radius:8px}
#settings{position:fixed;inset:0;z-index:30;color:var(--cream);font-family:var(--face);-webkit-font-smoothing:antialiased;
  background:linear-gradient(270deg,rgba(11,15,13,.93) 0,rgba(11,15,13,.88) min(540px,100vw),rgba(11,15,13,.34) calc(min(560px,100vw) + 180px),rgba(11,15,13,.1) 100%);opacity:1;transition:opacity .22s ease}
#settings[hidden]{display:none}
#settings .sheet{position:absolute;top:0;right:0;bottom:0;width:min(560px,100vw);box-sizing:border-box;overflow:auto;overscroll-behavior:contain;
  padding:max(clamp(24px,5vh,56px),env(safe-area-inset-top)) max(clamp(22px,3.4vw,64px),env(safe-area-inset-right)) max(24px,env(safe-area-inset-bottom)) clamp(22px,2.4vw,40px);
  display:flex;flex-direction:column;animation:settingsIn .34s cubic-bezier(.22,1,.36,1)}
@keyframes settingsIn{from{transform:translateX(32px)}}
#settings h2{margin:0 0 clamp(14px,3vh,32px);font-weight:800;font-size:clamp(34px,min(3.6vw,6.4vh),60px);line-height:.95}
#settings .row{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 20px;padding:clamp(5px,.9vh,10px) 0}
#settings .name{font-weight:600;font-size:clamp(18px,min(1.5vw,2.9vh),24px)}
#settings .note{flex:1 0 100%;order:3;font-size:15px;line-height:1.3;opacity:.72}
#settings .choices{display:flex;gap:2px;margin-right:-10px}
#settings button{appearance:none;background:none;border:0;color:rgba(255,236,186,.68);font:500 clamp(17px,min(1.2vw,2.4vh),20px)/1 var(--face);min-height:44px;min-width:44px;padding:0 10px;cursor:pointer;transition:color .16s}
#settings button:hover{color:#fff}
#settings .choices button{position:relative}
#settings .choices button::after{content:'';position:absolute;left:10px;right:10px;bottom:7px;height:2.5px;border-radius:2px;background:#ffb02e;transform:scaleX(0);transition:transform .22s cubic-bezier(.22,1,.36,1)}
#settings [aria-checked=true]{color:var(--mango);font-weight:800}
#settings .choices [aria-checked=true]::after{transform:scaleX(1)}
#settings dl{margin:clamp(12px,2.6vh,28px) 0 0;padding-top:clamp(12px,2.2vh,22px);border-top:1px solid rgba(255,236,186,.2);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 26px;font-size:15.5px}
#settings dl div{display:flex;justify-content:space-between;gap:12px}
#settings dt{opacity:.72}#settings dd{margin:0;font-weight:650;white-space:nowrap}
#settings .back{align-self:flex-start;margin:clamp(12px,2.6vh,28px) 0 0 -10px;color:var(--cream);font-weight:800;font-size:clamp(18px,min(1.5vw,2.9vh),23px)}
#settings .back:hover{color:#ffb02e}
#settings .legal{margin:auto 0 0;padding-top:28px;font-size:13px;color:rgba(255,236,186,.62)}#settings .legal a{color:inherit}
body.sunday-touch #settings dl{display:none}
@media (hover:none) and (pointer:coarse){#settings dl{display:none}}
body:has(#settings:not([hidden])) :is(#keys,#map-hud,#social,#use){visibility:hidden}
@media (max-width:560px){#settings{background:rgba(11,15,13,.93)}}
@media (prefers-reduced-motion:reduce){#settings,#settings *{animation:none!important;transition:none!important}}`

const GEAR='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.1"/><path d="M12 2.8l1.1 2.7 2.2.9 2.7-1.1 1.7 1.7-1.1 2.7.9 2.2 2.7 1.1v0l-2.7 1.1-.9 2.2 1.1 2.7-1.7 1.7-2.7-1.1-2.2.9L12 21.2l-1.1-2.7-2.2-.9-2.7 1.1L4.3 17l1.1-2.7-.9-2.2L1.8 12l2.7-1.1.9-2.2L4.3 6 6 4.3l2.7 1.1 2.2-.9z"/></svg>'
const KEYS:[string,string][]=[['Walk, drive','W A S D'],['Run','Shift'],['Look round','Drag'],['Get in, get out','E'],['Talk','F'],['Push','G'],['Horn','H'],['Handbrake, drift','Space'],['First or third person','V'],['Map','M'],['Quick messages','C'],['Speed effects','B'],['Settings','Esc']]
/** From top to bottom. */
const PLACES={time:0,quality:1,effects:2,view:3,screen:4,driving:5,steering:6,mouse:7,finger:8,sound:9,music:10,speech:11,subtitles:12}

let rows:HTMLElement|null=null,root:HTMLElement|null=null,gear:HTMLButtonElement|null=null
let holds:Set<string>|null=null
const refresh=new Map<string,()=>void>()
let front=false

function build(){
  design()
  const style=document.createElement('style')
  style.textContent=STYLE
  gear=document.createElement('button')
  gear.id='settings-btn';gear.type='button';gear.title=document.documentElement.classList.contains('finger')?'Settings':'Settings (Esc)'
  gear.innerHTML=GEAR
  gear.setAttribute('aria-label','Settings');gear.setAttribute('aria-expanded','false');gear.setAttribute('aria-controls','settings')
  root=document.createElement('section')
  root.id='settings';root.hidden=true
  root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Settings')
  root.innerHTML=`<div class="sheet"><h2>Settings</h2><div class="rows"></div><dl>${KEYS.map(([what,key])=>`<div><dt>${what}</dt><dd>${key}</dd></div>`).join('')}</dl><button type="button" class="back">Back to the game</button><p class="legal">Map data <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="/credits.txt" target="_blank" rel="noopener">Credits</a></p></div>`
  rows=root.querySelector('.rows')
  if(cramped){
    const tip=document.createElement('p')
    tip.textContent='For the whole screen, tap Share, then Add to Home Screen and open the game there. Or choose Hide Toolbar in the page menu beside the address.'
    rows!.before(tip)
  }
  document.head.append(style);document.body.append(root)
  toBar('settings',gear)
  gear.addEventListener('click',()=>show(true))
  root.querySelector('.back')!.addEventListener('click',()=>show(false))
  root.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===root) show(false)})
  window.addEventListener('keydown',e=>{
    const open=!root!.hidden
    if(e.code==='Escape'&&!e.repeat){
      // Something else is open: Esc belongs to that.
      if(!open&&(!holds||holds.size||e.defaultPrevented||document.querySelector('#nearby:not([hidden]),#wave-wheel:not([hidden]),[data-offer=carol-stop]:not([hidden])'))) return
      e.preventDefault();e.stopImmediatePropagation()
      show(!open)
    }else if(open){
      // The street does not hear the keys now. Tab stays inside.
      e.stopImmediatePropagation()
      if(e.code!=='Tab') return
      const all=[...root!.querySelectorAll<HTMLElement>('button, a[href]')].filter(b=>b.checkVisibility()),i=all.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      all[(i+(e.shiftKey?-1:1)+all.length)%all.length]?.focus()
    }
  },true)
}
function show(on:boolean){
  if(!root||!gear||root.hidden!==on) return
  root.hidden=!on
  document.body.classList.toggle('settings-open',on)
  root.querySelector('.back')!.textContent=front?'Back':'Back to the game'
  gear.setAttribute('aria-expanded',String(on))
  if(on){
    holds?.add('settings')
    for(const f of refresh.values()) f()
    root.querySelector<HTMLElement>('[aria-checked=true]')?.focus({preventScroll:true})
  }else{holds?.delete('settings');gear.blur();(document.activeElement as HTMLElement|null)?.blur?.()}
}
/** From the start screen, which has no gear. */
export function openSettings(){if(!rows) build();show(true)}
export const settingsOpen=()=>!!root&&!root.hidden
/** The player stands still while the settings are open. */
export function settingsHold(set:Set<string>){holds=set}

/** One line of the settings. `get` tells what is chosen now. Gives back a function that shows a change made elsewhere, for example by a key. */
export function choice<V extends string>(place:keyof typeof PLACES,name:string,note:string,options:readonly (readonly[V,string])[],get:()=>V,set:(value:V)=>void){
  if(!rows) build()
  // The start screen shows rows whose owner comes only with the street. He then puts his own in their place.
  rows!.querySelector('#set-'+place)?.closest('.row')?.remove()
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
  refresh.set(place,render)
  return render
}
export const onOff=[['on','On'],['off','Off']] as const

const read=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}}
const write=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{/* Private window: it holds until the page closes. */}}

/** What the street would show, before the street is there: each row only writes what its owner reads when he starts. */
export function waitingRows(){
  front=true
  const kept=<V extends string>(place:keyof typeof PLACES,name:string,note:string,options:readonly (readonly[V,string])[],key:string,from:(saved:string|null)=>V,to:(value:V)=>string)=>
    choice(place,name,note,options,()=>from(read(key)),v=>write(key,to(v)))
  kept('quality','Picture','Auto keeps the game smooth on this device.',light?[['auto','Auto'],...light===1?[['medium','Medium'] as const]:[],['low','Low']]:[['auto','Auto'],['high','High'],['medium','Medium'],['low','Low']],'sunday-quality',v=>v==='high'||v==='medium'||v==='low'?v:'auto',v=>v)
  kept('effects','Speed effects','Blur and shake while riding.',onOff,'sunday-calm',v=>(v?v==='1':matchMedia('(prefers-reduced-motion:reduce)').matches)?'off':'on',v=>v==='on'?'0':'1')
  if(matchMedia('(pointer:coarse)').matches) kept('driving','Driving','',[['pedals','Arrows and pedals'],['stick','Stick']],'sunday-pedals',v=>v==='0'?'stick':'pedals',v=>v==='pedals'?'1':'0')
  kept('sound','Sound','',onOff,'average-sunday.muted',v=>v==='1'?'off':'on',v=>v==='off'?'1':'0')
  senseChoice();speechChoice();subtitleChoice()
}
/** The street takes over. */
export function settingsRemote(){front=false;show(false)}

// Subtitles: off unless somebody wants them. The voices are enough for most.
const SUBTITLES='sunday-subtitles'
let subtitlesOn=read(SUBTITLES)==='1'
export const subtitles=()=>subtitlesOn
export function subtitleChoice(){
  choice('subtitles','Subtitles','Malayalam, with English small below.',onOff,()=>subtitlesOn?'on':'off',v=>{subtitlesOn=v==='on';write(SUBTITLES,subtitlesOn?'1':'0')})
}
export function timeChoice(get:()=>ClockMode,set:(value:ClockMode)=>void){
  return choice('time','Time of day','Auto follows the 48-minute town clock.',[['auto','Auto'],['morning','Morning'],['afternoon','Afternoon'],['dusk','Dusk'],['night','Night']],get,set)
}

// How loud the people of the street speak over its noise.
const SPEECH='sunday-speech',levels=['soft','normal','loud'] as const
type Speech=typeof levels[number]
let speechLevel:Speech=levels.find(l=>l===read(SPEECH))??'normal'
export const speech=()=>speechLevel
export function speechChoice(){
  choice('speech','Voices','',[['soft','Soft'],['normal','Normal'],['loud','Loud']],()=>speechLevel,v=>{speechLevel=v;write(SPEECH,v)})
}

// How strongly steering, mouse and finger answer, in five steps. 3 is what everybody had before there was a choice.
const SENSE='sunday-sense',STEPS=[.55,.78,1,1.35,1.8] as const
type Sense='steering'|'mouse'|'finger'
const felt:Record<Sense,number>={steering:3,mouse:3,finger:3}
try{const was=JSON.parse(read(SENSE)??'{}');for(const k of Object.keys(felt) as Sense[]) if(STEPS[was?.[k]-1]) felt[k]=was[k]}catch{/* Damaged: the middle. */}
export const sense=(what:Sense)=>STEPS[felt[what]-1]
export function senseChoice(){
  const five=['1','2','3','4','5'].map(n=>[n,n] as const),touch=matchMedia('(pointer:coarse)').matches
  const line=(what:Sense,name:string,note:string)=>choice(what,name,note,five,()=>String(felt[what]),v=>{felt[what]=Number(v);write(SENSE,JSON.stringify(felt))})
  line('steering','Steering','1 is calm, 5 is quick.')
  if(matchMedia('(any-pointer:fine)').matches||!touch) line('mouse','Looking, mouse','')
  if(touch) line('finger','Looking, finger','')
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
