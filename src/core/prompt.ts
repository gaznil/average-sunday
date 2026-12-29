// What the player can do now, in few words: a marker over a free scooter, the one key, and the controls when they are new.
import {Vector3,type Camera} from 'three/webgpu'
import type {Phase} from './ride'
import {knows,learn} from './settings'

const STYLE=`
#use{position:fixed;left:0;top:0;z-index:9;display:flex;align-items:center;gap:9px;border:0;border-radius:24px;padding:7px 16px 7px 7px;
  background:#14110ee0;color:#fff;font:600 16px/1 system-ui;cursor:pointer;white-space:nowrap;transition:opacity .18s}
#use kbd,#keys kbd{display:inline-grid;place-items:center;min-width:28px;height:28px;box-sizing:border-box;border-radius:14px;padding:0 9px;background:#ffb02e;color:#1d1303;font:700 14px/1 system-ui}
#use:focus-visible{outline:3px solid #ffb02e;outline-offset:3px}
#use.far{padding:0;width:12px;height:12px;gap:0;border-radius:50%;background:#ffb02e;box-shadow:0 0 0 4px #14110e80;pointer-events:none}
#use.far *{display:none}
#use[hidden],#keys[hidden]{display:none}
/* In the top left corner, the first time only: then the street is free. */
#keys{position:fixed;left:max(26px,env(safe-area-inset-left));top:max(24px,env(safe-area-inset-top));z-index:9;display:flex;flex-direction:column;gap:9px;max-width:min(320px,70vw);
  color:#fff;font:500 15px/1.35 system-ui;text-shadow:0 1px 3px #000c,0 0 14px #0009;transition:opacity .4s;pointer-events:none}
#keys span{display:flex;align-items:center;gap:10px}
#keys kbd{background:#14110eb3;color:#fff;min-width:26px;height:26px;font-size:12px;padding:0 8px;border-radius:7px;text-shadow:none}
@media (prefers-reduced-motion:reduce){#use,#keys{transition:none}}`

const list=(items:[string,string][])=>items.map(([k,what])=>`<span><kbd>${k}</kbd>${what}</span>`).join('')
const FOOT=list([['W A S D','Walk'],['Shift','Run'],['Drag','Look round'],['V','View'],['M','Map'],['Esc','Settings and all keys']])
const RIDE=list([['W','Go'],['S','Brake, back up'],['A D','Steer'],['Space','Handbrake, slide'],['Drag','Look round'],['H','Horn'],['E','Get off']])
const DRIVE=list([['W','Go'],['S','Brake, back up'],['A D','Steer'],['Space','Handbrake, drift'],['Drag','Look round'],['H','Horn'],['E','Get out']])

export function createPrompt(camera:Camera,use:()=>void){
  const style=document.createElement('style')
  style.textContent=STYLE
  document.head.append(style)
  const button=document.createElement('button')
  button.id='use';button.type='button';button.hidden=true
  button.innerHTML='<kbd>E</kbd><span></span>'
  button.addEventListener('click',()=>{use();button.blur()})
  const label=button.querySelector('span')!
  const keys=document.createElement('div')
  keys.id='keys';keys.hidden=true;keys.setAttribute('role','status')
  document.body.append(button,keys)
  const at=new Vector3()
  let shown='',left=0,before:Phase|'driving'='foot',teaching=''
  const hint=(html:string,seconds:number)=>{if(html!==shown){keys.innerHTML=html;shown=html}left=seconds}
  /** Shows a list of keys once in a lifetime of this browser. */
  const teach=(name:string,html:string)=>{if(knows(name,1)) return;teaching=name;hint(html,9)}
  return {update(dt:number,offer:{scooter:{x:number,y:number,z:number},range:number,ready:boolean}|null,phase:Phase,speed:number,note:string,driving=false){
    // Not while the start screen covers it: nobody would have seen it.
    const open=!document.body.classList.contains('sunday-menu')
    const now=driving?'driving':phase
    if(now!==before){
      if(teaching) left=Math.min(left,.1)
      if(now==='riding') teach('ride',RIDE)
      else if(now==='driving') teach('drive',DRIVE)
      before=now
    }else if(open&&now==='foot'&&!teaching) teach('foot',FOOT)
    if(note&&!teaching) hint(`<span>${note}</span>`,.3)
    if(open) left-=dt
    if(teaching&&left<=0){learn(teaching);teaching=''}
    keys.hidden=left<-.4
    keys.style.opacity=left>0?'1':'0'

    let x=0,y=0,show=false,far=false
    if(offer&&offer.range<26){
      at.set(offer.scooter.x,offer.scooter.y+1.5,offer.scooter.z).project(camera)
      show=at.z<=1&&at.z>=0&&Math.abs(at.x)<.95&&Math.abs(at.y)<.95
      x=(at.x*.5+.5)*innerWidth;y=(.5-at.y*.5)*innerHeight
      far=!offer.ready
      label.textContent='Ride'
    }else if(phase==='riding'&&Math.abs(speed)<1.2){
      // Standing still: the way off, until it has been used twice.
      show=left<=0&&!knows('E');x=Math.min(innerWidth/2+230,innerWidth-80);y=innerHeight-(innerWidth<700?150:56)
      label.textContent='Get off'
    }
    button.hidden=!show
    if(show){
      button.className=far?'far':''
      button.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`
      button.setAttribute('aria-label',label.textContent+' (E)')
    }
  }}
}
export type Prompt=ReturnType<typeof createPrompt>
